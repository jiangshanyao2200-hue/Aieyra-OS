# @file-map:start
# 文件: link/office/service/office_extensions.py
# 位置: 二环·工位服务 | 本机控制、接入、凭据、工位与租约的HTTP服务。
# 约束: 服务绑定本机并核对所有者身份；凭据与工作正文不因短暂失联清空；关闭使用租约排空
# 下游: link/office/service/service_common.py
# 上游: link/office/service/main.py
# 链路: 目录 CODEMAP.md → docs/CODE-MAP.json
# 验证: python -X utf8 -B -m unittest discover -s link/office/tests/service
# 目录: <module> 为导入、状态与入口接线；以下为稳定区域锚点，调用名是静态线索。
#   require | function
#   digest | function
#   encode | function
#   save | function
#   NoRedirect | class
#   NoRedirect.redirect_request | function
#   OfficeExtensions | class
#   OfficeExtensions.__init__ | function
#   OfficeExtensions.guide | function
#   OfficeExtensions.read | function
#   OfficeExtensions.binding | function
#   OfficeExtensions.module | function
#   OfficeExtensions.invoke | function
#   OfficeExtensions.invoke.feed | function
#   OfficeExtensions.status | function
#   OfficeExtensions.agent | function
#   OfficeExtensions.send | function
#   OfficeExtensions.public_delivery | function
#   OfficeExtensions.ack | function
#   OfficeExtensions.record_check | function
#   OfficeExtensions.delivery_rows | function
#   OfficeExtensions.deliveries | function
#   OfficeExtensions.configure_cloud | function
#   OfficeExtensions.poll_cloud | function
#   OfficeExtensions.run | function
#   OfficeExtensions.archive | function
#   OfficeExtensions.verify_archive | function
#   OfficeExtensions.organize | function
# 维护: 修改接口/入口/约束后运行 scripts/code_map.py --write；具体经验写入本目录 CODEMAP.md 的经验区。
# @file-map:end
"""Local, user-owned host adapters and verifiable office maintenance.

Module code is deliberately supplied by the local agent, never by a browser or
remote message. It runs outside Control, against an immutable source revision.
"""

from __future__ import annotations

from collections import OrderedDict, deque
from contextlib import contextmanager, nullcontext
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import tempfile
import threading
import time
import uuid
import zipfile
from urllib.parse import urlsplit
from urllib.request import Request, build_opener, ProxyHandler, HTTPRedirectHandler

from service_common import ID, Problem


class StationWrites:
    """One rolling window per verified actor and operation, local to this office."""

    WINDOW = 10
    MAX_KEYS = 4096
    # Units and total UTF-8 request bytes. Count each direct recipient separately.
    LIMITS = {"report": (30, 128 * 1024), "message": (64, 1024 * 1024), "board": (30, 256 * 1024)}

    def __init__(self, clock=time.monotonic):
        self.clock = clock
        self.lock = threading.Lock()
        self.windows = OrderedDict()

    def charge(self, actor, kind, size, units=1):
        key = (actor, kind)
        max_units, max_bytes = self.LIMITS[kind]
        with self.lock:
            now = self.clock()
            cutoff = now - self.WINDOW
            while self.windows and next(iter(self.windows.values()))[-1][0] <= cutoff:
                self.windows.popitem(last=False)
            items = self.windows.get(key)
            if items is None:
                if len(self.windows) >= self.MAX_KEYS:
                    raise Problem("station_write_busy", "写入繁忙，请稍后再试。", 429)
                items = deque()
            while items and items[0][0] <= cutoff:
                items.popleft()
            if (units + sum(row[1] for row in items) > max_units or
                    size * units + sum(row[2] for row in items) > max_bytes):
                raise Problem("station_write_rate_limit",
                              f"{kind} 每工位 {self.WINDOW} 秒内最多 {max_units} 次、{max_bytes} 字节。", 429)
            items.append((now, units, size * units))
            self.windows[key] = items
            self.windows.move_to_end(key)

    def admit(self, actor, action, value, size):
        from os_agenda import PUBLIC_TITLE_LIMIT, public_title
        from project_board import WRITES

        if action == "heartbeat" and "work_report" in value:
            self.charge(actor, "report", size)
            report = value["work_report"]
            if isinstance(report, dict) and "public_title" in report:
                title = report["public_title"]
                if not public_title(title):
                    actual = f"{len(title)} 字" if isinstance(title, str) else "非文本"
                    raise Problem("invalid_public_title",
                                  f"public_title 当前为 {actual}，限 1 至 {PUBLIC_TITLE_LIMIT} 字的单行文本，不能含控制字符。")
        elif action in ("office/task-report", "office/task-checkpoint", "center/task-report"):
            self.charge(actor, "report", size)
        elif action in ("office/send", "office/send-many", "center/message"):
            targets = value.get("targets") if action == "office/send-many" else None
            units = len(targets) if isinstance(targets, list) and 1 <= len(targets) <= 32 else 1
            self.charge(actor, "message", size, units)
        elif action == "office/task-publish":
            self.charge(actor, "board", size)
            if "scope" in value:
                self.check_paths([value["scope"]], field="scope")
            self.check_paths(value.get("write_paths", []), field="write_paths")
        elif action == "office/board":
            op = value.get("action")
            if op in WRITES or op == "participation" or (op == "follow" and value.get("step") != "show"):
                self.charge(actor, "board", size)
            if op == "begin":
                self.check_paths(value.get("paths"))

    @staticmethod
    def check_paths(paths, *, field="paths"):
        from os_agenda import safe_label
        from project_board import normalize

        task = field != "paths"
        count, limit = (64, 240) if task else (32, 500)
        if not isinstance(paths, list) or len(paths) > count or (not task and not paths):
            raise Problem("invalid_task_write_paths" if task else "board_paths_required",
                          f"{field} 须为路径列表，最多 {count} 条。")
        total = 0
        for index, path in enumerate(paths):
            label = field if field == "scope" else f"{field}[{index}]"
            if not safe_label(path, limit) or path.startswith(("/", "\\")):
                length = f"{len(path)} 字" if isinstance(path, str) else "非文本"
                raise Problem("invalid_scope" if task else "board_path_invalid",
                              f"{label} 当前为 {length}，须为单行相对路径，最多 {limit} 字。")
            if not (task and path == "*"):
                try:
                    normalize(path)
                except Problem:
                    raise Problem("invalid_scope" if task else "board_path_invalid",
                                  f"{label} 含非法字符或无效目录段。") from None
            total += len(path.encode("utf-8"))
        if total > 16384:
            raise Problem("station_paths_limit", f"{field} 共 {total} 字节，最多 16384 字节。", 413)


# @chain-region require | calls: Problem
def require(ok, code):
    if not ok:
        raise Problem(code, code, 409)


# @chain-region digest | calls: hashlib.sha256, hashlib.sha256(data).hexdigest
def digest(data):
    return hashlib.sha256(data).hexdigest()


def message_priority(value):
    if "priority" not in value:
        return None
    if value["priority"] not in ("urgent", "normal", "silent"):
        raise Problem("invalid_message_priority", "消息优先级可选 urgent、normal 或 silent。")
    return value["priority"]


def optional_brief(value):
    if "brief" not in value:
        return None
    brief = value["brief"]
    if not isinstance(brief,str) or not brief.strip() or len(brief)>120:
        raise Problem("invalid_office_brief","工位公开简报须为一至一百二十字。")
    return brief.strip()


# @chain-region encode | calls: json.dumps, json.dumps(value, ensure_ascii=False, sort_keys=True, allow_nan=False).encode
def encode(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, allow_nan=False).encode("utf-8")


# @chain-region save | calls: encode, os.fsync, os.replace, out.fileno, out.flush, out.write, path.parent.mkdir, path.with_name …
def save(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + "." + uuid.uuid4().hex + ".tmp")
    try:
        with temporary.open("xb") as out:
            out.write(encode(value))
            out.flush()
            os.fsync(out.fileno())
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


# @chain-region NoRedirect
class NoRedirect(HTTPRedirectHandler):
    # @chain-region NoRedirect.redirect_request
    def redirect_request(self, *args, **kwargs):
        return None


# @chain-region OfficeExtensions | calls: (cached / name).read_bytes, (cached / name).resolve, (staged / name).write_bytes, (self.root / 'adapters').resolve, (self.root / 'deliveries').glob, ID.fullmatch, NoRedirect, Path …
class OfficeExtensions:
    # @chain-region OfficeExtensions.__init__ | calls: Path, self.read, threading.RLock
    def __init__(self, app, directory):
        self.app = app
        self.root = Path(directory) / "office"
        self.lock = threading.RLock()
        self.loaded = {}
        self.errors = {}
        self.cloud = {"state": "not_configured", "online": False, "authenticated": False}
        self.cloud_config = self.read("cloud.json", {})
        self.origin = ""
        if app.local_link:
            self.writes = StationWrites()
            self.shared_root = Path(os.environ.get("AIEYRA_LINK_SHARED_DIR") or self.root.parent.parent / "Link Shared")
            from local_switch import LocalSwitch
            from office_wait import OfficeWait
            self.switch = LocalSwitch(self)
            self.waiters = OfficeWait()

    # @chain-region OfficeExtensions.guide | calls: Path, Path(__file__).resolve, configured.get, dict, isinstance, item.get, projects.items, self.app.config.get …
    def guide(self, origin=""):
        from station_symbol import GUIDE
        app_root = Path(__file__).resolve().parents[1]
        origin = origin or self.origin
        configured = {item["id"]: item for item in self.app.config.get("local_projects", [])}
        projects = dict(configured)
        try:
            for item in self.app.registry().get("projects", []):
                if isinstance(item, dict) and isinstance(item.get("id"), str):
                    projects[item["id"]] = {**configured.get(item["id"], {}), **item}
        except Exception:
            # The local instructions remain usable while a remote center is down.
            pass
        return {
            "protocol": "aieyra-office/1",
            "name": "Link接入与私有适配",
            "origin": origin,
            "api_base": origin + "/api/agent/v1" if origin else "",
            "guide_url": origin + "/api/office/guide" if origin else "",
            **({"shared_office":{"root":str(self.shared_root),"awareness":"office/awareness",
                                 "paths_relative_to":"shared_folder"}} if self.app.local_link else {}),
            "port": urlsplit(origin).port if origin else None,
            **({"join_command": str(app_root.parents[1] / "aieyra-link.cmd"),
                **({"office_profile": str(self.shared_root.parent)}
                   if os.environ.get("AIEYRA_RESEARCH_LINK_PROJECT") else {}),
                "participation":"接入时由 Agent 本人在当前对话欢迎。自行判断当前任务，明确开发 Aieyra OS 才表态并按 ask_user 邀请一次。其他任务不问、不报。",
                "work_reporting":"开工前运行 aieyra-link.cmd status 核对相关工位。派工用 scope 或 write_paths 指明预计影响的代码。对话任务用 work-report --summary，正式报交用 task-report --brief，各写一句工作及影响的文件或模块。",
                "aidebug": bool(getattr(self.app, "debug_instance", ""))} if self.app.local_link else {}),
            "projects": [
                {"id": key, "name": item.get("name", key), "root": item.get("root", "")}
                for key, item in sorted(projects.items())
            ],
            "hosts": ["codex", "claude", "cursor", "os", "generic"],
            **({"project_board":{"route":"office/board","read":"sync","write":["begin","finish","share","issue","note","resolve"],
                "follow":{"refs":["MSG-序号","DM-投递编号"],"steps":["show","request","take","complete","recall"],
                          "instruction":"需执行时，relay 或 send 增加 --action-required。读原件并签收，再 follow --ref MSG-序号 --step take，完成时 --step complete --proof 交付依据。接手前原发件人可用 --step recall --proof 收回原因。"},
                "resume":"resume 复核共享变更和接手范围。begin 支持 --origin MSG-序号 或 TASK-工单编号。",
                "instruction":"开工前 sync 看共享区和占用范围，begin 登记项目相对路径。修改结束用 finish 交接，断开后原认领保留。issue 附公开排查信息，诊断用 diagnose。私聊、凭据、日志原文不得放入共享区。"},
                "station_channels":{
                "window_protocol":"aieyra-office-adapter/1",
                "silent_join":True,
                "compact":"默认返回本人、待办、未读与回执摘要。用 --full 查看原始详情。send、relay、quote-add 支持 --text-file 文件名或 -，publish 可用同一选项补入 request。",
                "quote_task_owner":True,
                "task_flow":"task-start --task <编号> --receipt-file - 同步在办。task-report --task <编号> --version <版本> --brief <结果> --evidence <依据> --request-id <编号> 可追加 --finish SCOPE-序号。原话默认由执行人归类，派单人可用 quote-add --owner 指定。",
                "running_ttl_seconds":[60,14400],
                "test":"接入只登记工位。默认按需查收。如需主动测试当前会话，使用 check-channel --request-id 新编号。",
                "commands":{"direct":"send --to <actor> --text <正文> --request-id <编号>","mentions":"relay --to <actor> --brief <摘要> --text <正文> --request-id <编号>","receive":"inbox --read-next 5","ack":"inbox --ack-file -","report":"work-report --state running --summary <任务> --ttl 1800"},
                "clients":{"agy":"turn_end","gemini":"manual","api":"manual","generic":"manual"},
                "modes":["auto","manual","turn_end","send_only"],
                "instruction":"接入使用本人当前会话。通用宿主可声明接收方式。回合结束或工作间隙用 inbox --read-next 5 查收，阅读后按原回执签收。仅主动发送的工位只保留留言，不保证对方会读。按原请求号查询，勿重复发送。"
            }} if self.app.local_link else {}),
            "group_chat": {"route":"center/message", "brief":"发言工位亲自写一两句给用户看，最多120字，说明具体进展、结果或卡点。",
                           "body":"给协作方的完整原文，可含工单、文件、复验条件和证据。折叠和气泡显示 brief，展开显示 body。"},
            **({"canvas_deliveries":{"route":"/api/canvas-deliveries","window_seconds":600,
                "brief":"office/send 和 office/send-many 可附本工位亲笔写的 brief（最多120字），或用 agent-adapter.py send/send-many --brief。正文留在投递通道。",
                "times":"sent_at 入账、accepted_at 宿主已接受、presented_at 本人从收件箱调取、acknowledged_at 本人原回执确认；时间为 Unix 秒。"}
               } if self.app.local_link else {}),
            **({"fixed_stations":{
                "local_owner_assignment":"本机所有者可通过 /api/management 的 fixed-duty-assign 操作交接固定岗位。payload 提供 duty、actor、version 和 request_id，沿用本机管理会话的 Origin 和 CSRF 校验。",
                "read":"office/status 的 parent_project 返回共同父项目、同事和交接目录。fixed_stations 返回 Link 工作区、负责人及本人待办。接待区 kind=quotes 读取用户原话与引用状态。office/centers/<duty> 分页读取，按 item 读详情。",
                "write":"office/center 接受 duty、action、request_id 和当前 session_id。接岗 join、离岗 leave、委派 assign 使用岗位 version。Link 负责人或核心领导可委派，actor 为接岗人，null 为空岗。空岗由 Link 负责人兼管，负责人空缺时由核心领导兼管。",
                "maintainer":"任意工位 submit，kind=issue，写明 title、body。负责人按记录 item 和 version 调用 start、note、finish，body 记录进展或结果。",
                "reception":"submit 的 kind 为 request、profile、consensus 或 document。接待员用 forward 的 body 写自己的理解并转交核心领导，reply 回复用户。文档用 revise 修订，consensus 需 quote 引用已登记原话。既有工作文档可按 document 相对路径读取。",
                "record-quote":"接待岗登记收到的转述时，用 action=record-quote，传 text（逐字引文）、delivery（本人签收的投递号）、delivery_body（完整正文）。转交正文指明上游投递时，可附 source_delivery 和 source_body 核验两级来源。返回 id 可用于共识或画像，office/quotes 按 id 可查转述出处。",
                "edit-document":"接待员修改既有 Link 项目文档时，用 action=edit-document，传 document 相对路径、读取时的 sha256 及完整新 body。",
                "archive":"submit 的 kind=file，提供来源 project、项目内相对 path、title、body。接岗人 catalog 用 collection、body 及可选 title 整理。按 search 查询，详情 attachment.path 指向留存的原件。",
                "center":"中枢负责人专管 OS 调试、训练、复验和地图。join --project os --duty center 接岗。knowledge --query 查询三席、共识原话编号和地图；office/send 沿工位 actor 投递，office/deliveries 读回签收。",
                "cli":"接任 Link 负责人用 aieyra-link.cmd join --project os --duty maintainer。负责人通过 center-read --duty maintainer、reception 或 archive 读取对应工作区，通过 center-write --body-file <JSON文件> 办理。CLI 自动加入本人 session_id。"
            }} if self.app.local_link else {}),
            "station_script": str(app_root / "scripts" / "agent-station.py"),
            "client_script": str(app_root / "scripts" / "agent-client.py"),
            "receipt_cli": {
                "script": str(app_root / "scripts" / "agent-adapter.py"),
                "arguments": ["--profile", "<own profile>", "ack", "--resume", "--receipt-file", "-"],
                "stdin": "received receipt JSON after reading",
            },
            "receipt_lookup": "office/deliveries?id=<delivery id> or office/deliveries?request_id=<own outgoing request id>",
            **({"task_contact":{"route":"office/send", "cli":"agent-adapter.py --profile <本人profile> send --task <工单号> --target <actor_id> --request-id <请求号> --body-file <文件>",
                                "use":"工单创建人、现执行人和承办人可互发消息，也可与有权管理该工单项目的领导联系。按工单和 actor_id 投递，原回执的 target_binding 记录工位、原生会话及绑定版本。"}
               } if self.app.local_link else {}),
            **({"task_checkpoint":{"route":"office/task-checkpoint",
                                    "cli":"aieyra-link.cmd task-checkpoint --task <工单号> [--body-file <JSON文件>]",
                                    "fields":["request_id","version","state","scope","work","plan","completed","evidence","remaining","blocker","next_step"],
                                    "states":["ready","paused","blocked"],
                                    "use":"join 和 status 的任务列表返回交接版本和状态。用原工单读回正文，写入使用已读取的版本，初版为 0。"}}
               if self.app.local_link else {}),
            **({"station_inbox":{"route":"office/receive", "cli":"aieyra-link.cmd inbox [--id <投递编号> | --read-next 5]",
                                "file_checkpoints":True,
                                "wait":"office/wait 只返回未读、待办、计划和文件范围计数，不签收或续约。默认等 30 秒，最长 60 秒。wait --events files 等本席工单和认领范围变化，可重复用 --watch-path 指定相对路径。--hook 或 0 秒查当前计划交集、占用和上次确认同步后的释放，写入前须重新核对。",
                                "use":"按编号或批量阅读后用 inbox --ack-all 签收当前本人已读原件。未读原件保留。原生推送须用 inbox --ack - 提交随附回执。",
                                "priority":{"urgent":"显式选择紧急提醒时尝试实时投递，窗口不可用时转入本人收件箱。",
                                            "normal":"默认进入本人收件箱，在当前工作间隙读取。", "silent":"回执、重复状态只留原账，无需阅读或签收。"},
                                "send":"office/send、office/send-many 默认按 normal 入箱。CLI send/send-many 可用 --priority urgent 主动请求实时提醒。"}}
               if self.app.local_link else {}),
            **({"routing_lookup":"office/routing?request_id=<own outgoing request id> for send-many, share, send or check; use items[].delivery_id for direct lookup"} if self.app.local_link else {}),
            "python_executable": sys.executable,
            "station_profile_dir": str(self.root.parent.parent / "agents" / "stations"),
            "join": "首次接入和恢复都用 aieyra-link.cmd join --project <项目>，使用本人当前会话。Codex 自动探测并安装适配器，读到自收消息后以随附回执签收，用 status 核对 self.communication 为 realtime。普通收件箱签收仅证明按需收件。未知宿主用 --host generic 并提供本人原生会话编号。",
            "adapter_directory": str(self.root / "adapters" / "<own actor_id>"),
            "manifest": {
                "protocol": "aieyra-office-adapter/1",
                "name": "My host",
                "host": "generic",
                "entry": "bridge.py",
                "files": ["bridge.py"],
                "capabilities": ["deliver"],
            },
            "adapter_contract": "Python以UTF-8 stdin接收单个JSON：protocol、operation=deliver、id、source、target={actor_id,native_session_id,binding_version}、body、receipt={endpoint,id,challenge,native_session_id}。向指定已有native会话投递正文和receipt，不偷偷创建模型会话。宿主实际接受才输出{protocol:aieyra-office-adapter/1,accepted:true}。限时8秒、stdout上限64KiB。本机自装代码不是沙箱。",
            "client": "从本人profile读取config_file，用agent-client.py --config <file> call <route> --body-file <JSON file>。不复制他人凭据。写入均包含当前transport session_id。",
            "actions": {
                **({"office/center":["session_id","duty","action","request_id"]} if self.app.local_link else {}),
                **({"office/self-test":["session_id","engineer","host","client","receive_mode","register_only"],
                    "office/send-many":["session_id","request_id","targets","body"]} if self.app.local_link else {}),
                "station/avatar": {"required":["request_id","session_id"],"appearance":["symbol","drawing","palette","icon","color","template","leader"],"legacy":["name","pixels"]},
                "office/reload": [],
                "office/check": ["request_id", "target"],
                "office/send": ["request_id", "target", "body"],
                "office/ack": ["id", "challenge", "native_session_id"],
                **({
                    "office/task-report":["session_id","request_id","id","state","brief","evidence","completed","remaining"],
                    "office/task-verify":["session_id","request_id","id","state","brief","evidence","completed","remaining"],
                    "office/task-publish": ["session_id", "request_id", "project", "assignee", "title", "scope", "request", "acceptance"],
                    "office/task-start": ["session_id", "task"],
                    "office/task-reference": ["task"],
                    "center/organization-set": ["request_id", "version", "id", "name", "core_actor", "domains"],
                } if self.app.local_link else {}),
                "office/archive": ["session_id", "request_id"],
                "office/verify-archive": ["session_id", "id"],
                "office/organize": [
                    "session_id",
                    "archive_id",
                    "task_id",
                    "version",
                    "replacement_ids",
                    "reason",
                ],
            },
            "station_symbol": GUIDE,
            "pixel_avatar": "appearance --body-file <JSON> 兼容像素作品。drawing 上限 64×64，icon 上限 16×16，各行等宽，点透明、0–9 为色号。palette 可填十个 #RRGGBB，color 控制名称颜色。矢量图放在 symbol，详见 station_symbol。负责人定制时加 leader:true，换绑恢复默认。空对象恢复默认。",
            "verification": "先自收，再与用户允许通信的工位双向测试。收件native Agent用自己令牌及投递的challenge确认。office/deliveries核对原账，unknown不得重发。源码修订或native绑定变化使旧验证失效。另用隔离测试任务验任务创建/领取/提交、memory CAS/冲突、inbox ACK、finish与恢复；通信通过不等于全部能力通过。",
            "remote": "127.0.0.1仅本机。异机先走Link设备配对。云服务由owner配置HTTPS base，GET /health返回protocol=aieyra-office/1、online=true、office_id。可达不等于已认证，私有适配封装所选云协议。",
        }

    # @chain-region OfficeExtensions.read | calls: Problem, json.loads, path.exists, path.read_text, path.stat, require
    def read(self, name, default):
        path = self.root / name
        if not path.exists():
            return default
        try:
            require(path.stat().st_size <= 2 * 1024 * 1024, "office_record_too_large")
            return json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            raise Problem("office_record_invalid", "原始记录已保留。", 409) from None

    # @chain-region OfficeExtensions.binding | calls: ID.fullmatch, binding.get, isinstance, require, self.app.agent_access.binding, self.app.agent_access.native_bindings, self.app.agent_access.native_bindings(include_versions=True).get
    def binding(self, actor):
        require(isinstance(actor, str) and ID.fullmatch(actor), "office_actor_invalid")
        binding = self.app.agent_access.binding(actor)
        require(binding and binding.get("native_session_id"), "office_native_binding_required")
        native = self.app.agent_access.native_bindings(include_versions=True).get(actor)
        require(
            native and native["native_session_id"] == binding["native_session_id"],
            "office_native_binding_changed",
        )
        return {**binding, "version": native["version"]}

    # @chain-region OfficeExtensions.module | calls: (cached / name).read_bytes, (cached / name).resolve, (staged / name).write_bytes, (self.root / 'adapters').resolve, ID.fullmatch, Path, all, cached.exists …
    def module(self, actor):
        """Re-read on use: changed code never inherits an old verified result."""
        require(isinstance(actor, str) and ID.fullmatch(actor), "office_actor_invalid")
        directory = self.root / "adapters" / actor
        try:
            base = directory.resolve()
            require(
                not directory.is_symlink()
                and base.name == actor
                and base.parent == (self.root / "adapters").resolve(),
                "adapter_directory_invalid",
            )
            manifest_path = base / "manifest.json"
            require(
                manifest_path.resolve().parent == base and manifest_path.stat().st_size <= 16384,
                "adapter_manifest_invalid",
            )
            raw = manifest_path.read_bytes()
            manifest = json.loads(raw)
            require(
                set(manifest) == {"protocol", "name", "host", "entry", "files", "capabilities"},
                "adapter_manifest_fields",
            )
            require(manifest["protocol"] == "aieyra-office-adapter/1", "adapter_protocol_invalid")
            require(
                all(
                    isinstance(manifest[k], str) and 0 < len(manifest[k]) <= 100
                    for k in ("name", "host", "entry")
                ),
                "adapter_label_invalid",
            )
            files = manifest["files"]
            require(
                isinstance(files, list)
                and 1 <= len(files) <= 12
                and all(isinstance(f, str) for f in files)
                and len(set(files)) == len(files)
                and manifest["entry"] in files,
                "adapter_files_invalid",
            )
            require(
                isinstance(manifest["capabilities"], list)
                and set(manifest["capabilities"]) <= {"inspect", "deliver", "cancel", "cloud"},
                "adapter_capabilities_invalid",
            )
            sources = {"manifest.json": raw}
            for name in files:
                require(
                    isinstance(name, str) and name.endswith(".py") and Path(name).name == name,
                    "adapter_source_invalid",
                )
                path = base / name
                require(
                    path.resolve().parent == base and path.stat().st_size <= 262144,
                    "adapter_source_invalid",
                )
                code = path.read_bytes()
                compile(code, name, "exec")
                sources[name] = code
            revision = digest(encode({k: digest(v) for k, v in sources.items()}))
            cached = self.root / "revisions" / actor / revision
            require(
                cached.resolve() == self.root.resolve() / "revisions" / actor / revision,
                "adapter_revision_path_invalid",
            )
            if not cached.exists():
                # Status and activation can race. Publish only a complete directory
                # and verify the winning revision below, even if another reader won.
                cached.parent.mkdir(parents=True, exist_ok=True)
                with tempfile.TemporaryDirectory(dir=cached.parent, prefix=".revision-") as tmp:
                    staged = Path(tmp)
                    for name, code in sources.items():
                        require((staged / name).write_bytes(code) == len(code), "adapter_revision_changed")
                    try:
                        staged.rename(cached)
                    except OSError:
                        if not cached.is_dir():
                            raise
                    require(
                        cached.resolve() == self.root.resolve() / "revisions" / actor / revision,
                        "adapter_revision_path_invalid",
                    )
            require(
                all(
                    (cached / name).resolve().parent == cached.resolve()
                    and (cached / name).read_bytes() == code
                    for name, code in sources.items()
                ),
                "adapter_revision_changed",
            )
            row = {
                "actor_id": actor,
                "revision": revision,
                "name": manifest["name"],
                "host": manifest["host"],
                "capabilities": manifest["capabilities"],
                "entry": str(cached / manifest["entry"]),
            }
            self.loaded[actor] = row
            self.errors.pop(actor, None)
            return row
        except (OSError, ValueError, SyntaxError, TypeError, KeyError, Problem):
            self.errors[actor] = "adapter_missing_or_invalid"
            return None

    # @chain-region OfficeExtensions.invoke | calls: Path, Problem, encode, isinstance, json.load, k.upper, len, os.environ.items …
    # AI-CHAIN: link.adapter -> link.channel | 窗口接受与本人签收分离，无法直投则按需收取 | link | link.channel
    def invoke(self, module, operation, value):
        require(operation in module["capabilities"], "adapter_capability_missing")
        request = encode({"protocol": "aieyra-office-adapter/1", "operation": operation, **value})
        require(len(request) <= 32768, "adapter_request_too_large")
        env = {
            k: v
            for k, v in os.environ.items()
            if k.upper() in {"SYSTEMROOT", "WINDIR", "PATH", "TEMP", "TMP", "LOCALAPPDATA"}
        }
        env["PYTHONDONTWRITEBYTECODE"] = "1"
        with tempfile.TemporaryFile() as output:
            process = subprocess.Popen(
                [sys.executable, "-X", "utf8", "-B", "-c",
                 "import sys,runpy,os; p=sys.argv[1]; sys.path.insert(0,os.path.dirname(p)); runpy.run_path(p,run_name='__main__')",
                 module["entry"]],
                cwd=str(Path(module["entry"]).parent),
                env=env,
                stdin=subprocess.PIPE,
                stdout=output,
                stderr=subprocess.DEVNULL,
                creationflags=(subprocess.CREATE_NO_WINDOW | subprocess.BELOW_NORMAL_PRIORITY_CLASS)
                if os.name == "nt"
                else 0,
            )

            # @chain-region OfficeExtensions.invoke.feed | calls: process.stdin.close, process.stdin.write
            def feed():
                try:
                    process.stdin.write(request)
                    process.stdin.close()
                except OSError:
                    pass

            # Windows communicate writes stdin synchronously. A host that never
            # reads must not block the timeout before it even starts.
            writer = threading.Thread(target=feed, daemon=True)
            writer.start()
            try:
                deadline = time.monotonic() + 8
                while process.poll() is None:
                    if (
                        time.monotonic() >= deadline
                        or os.fstat(output.fileno()).st_size > 65536
                        or self.app.stop.is_set()
                    ):
                        process.kill()
                        process.wait()
                        raise Problem(
                            "adapter_outcome_unknown", "请核对原投递，不能自动重发。", 409
                        )
                    self.app.stop.wait(0.025)
                require(
                    process.returncode == 0 and os.fstat(output.fileno()).st_size <= 65536,
                    "adapter_failed",
                )
                output.seek(0)
                result = json.load(output)
                require(
                    isinstance(result, dict)
                    and result.get("protocol") == "aieyra-office-adapter/1",
                    "adapter_response_invalid",
                )
                # Output is untrusted; never expose diagnostics, paths or secrets.
                return {"accepted": result.get("accepted") is True,
                        "station_inbox": result.get("accepted") is False and result.get("delivery_mode") == "station_inbox"}
            finally:
                if process.poll() is None:
                    process.kill()
                    process.wait()
                writer.join(1)
                if not process.stdin.closed:
                    process.stdin.close()

    # @chain-region OfficeExtensions.status | calls: ID.fullmatch, adapters.append, all, auto.get, binding.get, bool, checked.values, checks.get …
    def status(self, origin="", peer=None):
        if origin:
            self.origin = origin
        registry = self.app.registry()
        if peer:
            project = next((s["project"] for s in registry["seats"] if s["actor_id"] == peer["actor_id"]), peer["project"])
        seats = [
            s
            for s in registry.get("seats", [])
            if s.get("membership_state") == "active"
            and s.get("desired_state") not in ("removed", "retired", "archived")
            and (peer is None or s.get("project") == project)
        ]
        adapters = []
        with self.lock:
            for seat in seats:
                actor = seat.get("actor_id")
                if not actor or not ID.fullmatch(actor):
                    continue
                row = self.module(actor)
                checks = self.read("verified/" + actor + ".json", {})
                try:
                    binding = self.binding(actor)
                except Problem:
                    binding = {}
                current = bool(
                    row
                    and checks.get("revision") == row["revision"]
                    and binding
                    and checks.get("native_session_id") == binding.get("native_session_id")
                    and checks.get("binding_version") == binding.get("version")
                )
                checked = {
                    key: bool(current and checks.get(key))
                    for key in ("self", "peer_in", "peer_out")
                }
                verified = all(checked.values())
                adapters.append(
                    {
                        "actor_id": actor,
                        "name": seat.get("name", actor),
                        "host": row["host"] if row else binding.get("host", "generic"),
                        "state": "verified" if verified else "adapted" if row else "registered",
                        "revision": row["revision"] if row else None,
                        "capabilities": row["capabilities"] if row else [],
                        "error": self.errors.get(actor),
                        "checks": {
                            **checked,
                            "peer": checked["peer_in"] and checked["peer_out"],
                            "tasks_memory": "requires_agent_validation",
                        },
                    }
                )
        link = self.app.device_link.status()
        devices = link.get("connections", [])
        device_ids = (
            {str(x.get("device_id") or x.get("id")) for x in devices if isinstance(x, dict)}
            if isinstance(devices, list)
            else set(devices)
        )
        auto = link.get("auto_lan") or {}
        guide = self.origin + "/api/office/guide" if self.origin else "本地Link的 /api/office/guide"
        return {
            "protocol": "aieyra-office/1",
            "stations": len(seats),
            "devices": len(device_ids),
            "lan": {"state": auto.get("state", auto.get("status", "unknown"))},
            "cloud": dict(self.cloud),
            "adapters": adapters,
            "join": f"请读取“Link接入与私有适配”协议 {guide}，加入本人已有或新工位；保留真实native身份，安装本人适配后完成自收、双向跨工位及任务记忆验证。异机先走Link设备配对，不复用别人的凭据。",
        }

    # @chain-region OfficeExtensions.agent | calls: Problem, require, row.items, self.ack, self.app.agent_access.session, self.app.agent_access.validate_center, self.archive, self.binding …
    def agent(self, peer, action, value, *, disconnected=None):
        actor = peer["actor_id"]
        if action in ("archive", "verify-archive", "organize") and not value.get("session_id"):
            raise Problem("office_session_id_required", "归档操作须提供本工位当前连接的 session_id。")
        session = self.app.agent_access.session(peer, value.get("session_id"))
        seat = self.app.agent_access.validate_center(peer, session)
        binding = self.binding(actor)
        if self.app.local_link:
            if action == "wait":
                return self.waiters.wait(self, peer, value, session, seat, binding, disconnected)
            peer = {**peer, "project":seat.get("work_project", peer["project"])}
            if action == "receive":
                require(set(value) <= {"session_id", "native_session_id", "id"} and
                        value.get("native_session_id") == binding["native_session_id"], "office_receipt_binding_changed")
                return self.receive(actor, binding, value.get("id"))
            if action == "center":
                return self.app.fixed_stations.write(peer, {k:v for k,v in value.items() if k != "session_id"})
            if action == "task-publish":
                return self.switch.publish(peer, binding, {k: v for k, v in value.items() if k != "session_id"})
            if action == "task-start":
                return self.switch.start_task(peer, binding, value)
            if action == "task-checkpoint":
                return self.switch.checkpoint(actor, {k:v for k,v in value.items() if k != "session_id"}, binding)
            if action in ("task-report","task-verify"):
                return self.switch.report_task(peer, binding, value, verify=action=="task-verify")
            if action == "send-many":
                require("task" not in value, "office_task_contact_requires_direct_send")
                return self.switch.submit(peer,binding,value)
            if action == "self-test":
                return self.switch.self_test(peer,binding,value)
        if action == "reload":
            with self.lock:
                row = self.module(actor)
                require(row is not None, "adapter_missing_or_invalid")
                result = {k: v for k, v in row.items() if k != "entry"}
            if self.app.local_link:
                host = row["host"]
                identity={"host":host} if host in ("codex","claude","cursor","os") else {"host":"generic","receive_mode":"auto"}
                result["link_test"] = self.switch.self_test(peer,binding,{**identity,"register_only":True})
            return result
        if action == "ack":
            return self.ack(actor, binding, value)
        if action in ("send", "check"):
            return self.send(peer, binding, value, action == "check")
        if action == "archive":
            return self.archive(peer, value)
        if action == "verify-archive":
            return self.verify_archive(actor, value.get("id"))
        if action == "organize":
            return self.organize(peer, value)
        raise Problem("office_action_unknown", "未知工位操作。", 404)

    def save_delivery(self, row, db=None):
        path = self.root / "deliveries" / (row["id"] + ".json")
        save(path,row)
        if self.app.local_link:
            self.switch.index_delivery(row,path.stat().st_mtime_ns,db)
            if db is None and row.get("state") == "awaiting_read":
                self.waiters.notify(row["target"])

    @contextmanager
    def _delivery_transaction(self, target):
        # Assignment and task notices share the caller's transaction.
        # Wake the recipient only after a successful commit, including
        # when send() returns directly from within the context.
        with self.switch.db() as db:
            yield db
        if self.app.local_link:
            self.waiters.notify(target)

    def delivery_destination(self, peer, target, task, expected_target, registered_only, leader, *, allow_mail=False):
        deferred = False
        from local_switch import binding_stamp, project_leader_pair
        if registered_only:
            binding = self.app.agent_access.native_bindings(include_versions=True).get(target)
            require(binding, "office_native_binding_required")
        else:
            try:
                binding = self.binding(target)
            except Problem as error:
                if not allow_mail or error.code != "office_native_binding_required":
                    raise
                binding = self.app.agent_access.expired_mail_binding(target)
                if not binding:
                    raise
                deferred = True
        if expected_target is not None:
            require(binding_stamp(binding) == expected_target, "office_target_binding_changed")
        registry = self.app.registry()
        seat = next((s for s in registry["seats"] if s.get("actor_id") == target
                     and s.get("membership_state") == "active"), None)
        require(seat, "office_target_outside_project")
        actor, project = peer["actor_id"], peer["project"]
        if deferred:
            # Offline mail must not revive a seat, follow a handoff, cross projects
            # or grant access on the strength of an old conversation identifier.
            require(seat["project"] == project and seat.get("registered_project", project) == binding["project"]
                    and seat.get("ownership") == "external" and seat.get("desired_state") in ("registered", "active")
                    and not seat.get("runtime_ref") and not seat.get("pending_operation"),
                    "office_target_outside_project")
            require(seat["id"] == binding["seat_id"] and seat.get("epoch") == binding["seat_epoch"]
                    and binding_stamp(seat.get("station_binding") or {}) == binding_stamp(binding),
                    "office_target_binding_changed")
        if self.app.local_link:
            from os_scope import accepts, collaborates
            if not ((accepts(project) and accepts(seat["project"])) or
                    project==seat["project"] and collaborates(self.app,project)):
                raise Problem("project_scope_denied", "请选择本项目的工位。", 403)
        if task:
            require(seat.get("desired_state") not in ("removed","retired","archived"), "office_target_outside_project")
            require(binding_stamp(seat.get("station_binding") or {}) == binding_stamp(binding),
                    "office_target_binding_changed")
        else:
            require(seat["project"] == project or leader or
                    project_leader_pair(registry, actor, target, project, seat["project"]), "office_target_outside_project")
        return binding, seat["id"], deferred

    def send(self, peer, binding, value, check, expected_target=None, *, registered_only=False, leader=False,
             status_check=False, default_priority=None, assignment=None, self_probe=None):
        actor, target, rid = (
            peer["actor_id"],
            value.get("target", peer["actor_id"]),
            value.get("request_id"),
        )
        require(isinstance(rid, str) and ID.fullmatch(rid), "office_request_id_required")
        task = value.get("task")
        if "task" in value:
            require(self.app.local_link and not check and isinstance(task,str) and ID.fullmatch(task), "invalid_task_id")
        body = value.get("body", "Link通信自检")
        brief = optional_brief(value)
        priority = message_priority(value) or default_priority
        require(priority is None or self.app.local_link, "office_priority_not_supported")
        require(not check or priority in (None, "urgent"), "office_check_requires_delivery")
        # Only explicit urgency may interrupt a local conversation. Connectivity
        # checks still need to exercise the adapter, including on an empty inbox.
        inbox_default = "normal" if self.app.local_link and not check else None
        priority = priority or inbox_default
        require(isinstance(body, str) and 0 < len(body) <= 8000, "office_message_invalid")
        key = digest(encode([actor, rid]))
        path = self.root / "deliveries" / (key + ".json")
        intent = digest(encode([actor, target, body, check] + (["status"] if status_check else [])))
        with self.lock, (self._delivery_transaction(target) if task or assignment or status_check else nullcontext()) as db:
            if path.exists():
                row = self.read("deliveries/" + key + ".json", {})
                require(row["intent"] == intent, "office_request_conflict")
                if self_probe:
                    require(row.get("native_session_id")==binding.get("native_session_id") and
                            row.get("binding_version")==binding.get("version") and
                            row.get("revision")==((self.module(actor) or {}).get("revision")),
                            "office_probe_changed_use_new_request_id")
                require(row.get("task") == task, "office_request_conflict")
                # Handoff can change an outstanding item's default urgency; its existing receipt stays authoritative.
                if default_priority is None or "priority" in value:
                    # Older deliveries with no priority retain their original receipt.
                    require(row.get("priority", inbox_default) == priority, "office_request_conflict")
                # Pending leader notifications written before brief forwarding reuse the original receipt.
                if (leader and expected_target and rid.startswith("notice-") and brief and not row.get("brief")
                        and row["native_session_id"] == expected_target["native_session_id"]
                        and row["binding_version"] == expected_target["version"]):
                    row["brief"] = brief
                    self.save_delivery(row, db)
                require(row.get("brief") == brief, "office_request_conflict")
                return self.public_delivery(row, replayed=True)
            target_binding, target_seat, deferred = self.delivery_destination(
                peer, target, task, expected_target, registered_only, leader,
                allow_mail=(self.app.local_link and not check and not self_probe and not status_check
                            and not task and not assignment and actor != target and priority != "silent"))
            project = peer["project"]
            if task or assignment or status_check:
                # Registration, reassignment and receipt creation use the same ledger.
                db.execute("BEGIN IMMEDIATE")
            if status_check:
                # A station may finish native registration after the recovery
                # snapshot. Never enqueue a fallback probe on that stale route.
                native = db.execute(
                    "SELECT 1 FROM station_identity WHERE actor=? AND host='codex'", (target,)
                ).fetchone()
                require(not native, "office_native_probe_required")
            if assignment:
                active = db.execute("SELECT status,assignee FROM tasks WHERE id=?", (assignment,)).fetchone()
                require(active and active["status"] not in ("cancelled","superseded"), "task_closed")
                require(active["status"] == "planned" and active["assignee"] == target, "task_assignment_changed")
            if task:
                project = self.switch.task_contact(db, task, actor, target)
            channel = self.switch.channel(target,target_binding,db) if self.app.local_link else None
            if deferred:
                # A missing generic channel is not itself permission to deliver.
                # The existing Codex binding can take mail without reviving its lease.
                require((channel and channel.get("receive_mode") in ("turn_end", "manual"))
                        or (not channel and self.switch.codex_mailbox(target, target_binding, db)),
                        "office_native_binding_required")
            if status_check:
                require(not channel, "office_no_realtime_probe")
            request_window = not self.app.local_link or check or priority == "urgent"
            wake = (request_window and not self.app.foreground_only
                    and (self_probe=="window" or not channel and self_probe!="inbox"))
            module = self.module(target) if wake or check else None
            fallback = "awaiting_next_turn" if deferred else None
            if self.app.local_link and wake and not self_probe and not status_check:
                if ((deferred and module and module.get("host") != "codex")
                        or not self.switch.verified_window(target,target_binding,module,db)):
                    wake=False
                    fallback="window_receipt_required" if module else "window_adapter_missing"
            require(not wake or module is not None, "office_target_adapter_required")
            nonce = secrets.token_urlsafe(24)
            source_module = self.module(actor) if actor != "owner" else None
            row = {
                "id": key,
                "request_id": rid,
                "intent": intent,
                "source": actor,
                "source_native": binding["native_session_id"],
                "source_version": binding["version"],
                "source_revision": source_module["revision"] if source_module else None,
                "target": target,
                "project": project,
                "native_session_id": target_binding["native_session_id"],
                "binding_version": target_binding.get("version"),
                "revision": module["revision"] if module else None,
                "state": "submitting",
                "challenge_hash": digest(nonce.encode()),
                "check": check,
                "created": time.time(),
                **({"message_body":body} if self.app.local_link and not check and priority!="silent" and actor!=target else {}),
                **({"task":task, "target_seat":target_seat} if task else {}),
                **({"brief":brief} if brief else {}),
                **({"priority":priority} if priority else {}),
            }
            if status_check:
                row["status_check"] = True
            if self.app.local_link and wake and (self_probe=="window" or (not check and not status_check and actor==target)):
                row["window_body"]=body
            if not wake:
                row.pop("challenge_hash")
                if priority != "silent":
                    row.update(state="awaiting_read", delivery_mode="station_inbox", inbox_body=body)
                    if channel:
                        row["receive_mode"] = channel["receive_mode"]
                    if fallback:
                        row["reason"]=fallback
                else:
                    row.update(state="recorded", delivery_mode="ledger_only", ledger_body=body)
                self.save_delivery(row,db)
                return self.public_delivery(row, replayed=False)
            self.save_delivery(row,db)
        try:
            result = self.invoke(
                module,
                "deliver",
                {
                    "id": key,
                    "target": {
                        "actor_id": target,
                        "native_session_id": row["native_session_id"],
                        "binding_version": row["binding_version"],
                    },
                    "source": actor,
                    **({"task":task} if task else {}),
                    "body": body,
                    "receipt": {
                        "endpoint": "/api/agent/v1/office/ack",
                        "id": key,
                        "challenge": nonce,
                        "native_session_id": row["native_session_id"],
                    },
                },
            )
            if self.app.local_link and result.get("station_inbox"):
                state, reason = "awaiting_read", "native_subagent_direct_input_unavailable"
            else:
                state = "accepted" if result["accepted"] else "unknown"
                reason = None if result["accepted"] else "office_native_acceptance_unconfirmed"
        except Problem as error:
            state = "unknown"
            reason = error.code
        except Exception:
            state = "unknown"
            reason = "office_adapter_result_unavailable"
        with self.lock:
            row = self.read("deliveries/" + key + ".json", row)
            if state == "accepted":
                row["accepted_at"] = time.time()
            if row["state"] == "submitting":
                # An adapter timeout is not a rejection. Offer the same delivery
                # ID for manual reading, without starting another window send.
                if self.app.local_link and (not check or self_probe=="window") and state=="unknown":
                    row["window_challenge_hash"]=row["challenge_hash"]
                    state="awaiting_read"
                row["state"] = state
                if state == "awaiting_read":
                    row.pop("window_body",None)
                    row.update(delivery_mode="station_inbox", inbox_body=body)
                if reason:
                    row["reason"] = reason
                self.save_delivery(row)
            elif state == "accepted":
                self.save_delivery(row)
            if (self.app.local_link and not check and module and
                    row["state"] in ("unknown","awaiting_read")):
                self.switch.degrade_window(target,target_binding,module["revision"],reason,row["created"])
            if self.app.local_link and not check and row["state"] in ("accepted","acknowledged"):
                self.switch.record_contact(row)
            return self.public_delivery(row, replayed=False)

    # @chain-region OfficeExtensions.public_delivery | calls: row.get, {'unknown': 'office_adapter_result_unavailable', 'submitting': 'office_no_final_result_recorded'}.get
    @staticmethod
    def public_delivery(row, *, replayed=None):
        result = {
            k: row.get(k)
            for k in ("id", "request_id", "source", "target", "state", "created", "acknowledged", "revision")
        } | {k:row[k] for k in ("delivery_mode", "priority", "task", "receive_mode") if k in row} | {
            "reason": row.get("reason") or {
                "unknown": "office_adapter_result_unavailable",
                "submitting": "office_no_final_result_recorded",
            }.get(row.get("state")),
            "replay_allowed": False,
        }
        # This belongs to the current call, never to stored mail or a later lookup.
        # replay_allowed is a delivery policy, not proof of a new submission.
        if (replayed is not None and not row.get("check") and not row.get("status_check")
                and row["source"] != row["target"]):
            result["replayed"] = replayed
        if row.get("task"):
            result["target_binding"] = {"actor_id":row["target"], "seat_id":row["target_seat"],
                                        "native_session_id":row["native_session_id"], "version":row["binding_version"]}
        return result

    def receive(self, actor, binding, key):
        def available(row):
            return (row.get("target") == actor and row.get("delivery_mode") == "station_inbox"
                    and row.get("native_session_id") == binding["native_session_id"]
                    and row.get("binding_version") == binding["version"]
                    and row.get("state") in ("awaiting_read","presented"))

        with self.lock:
            if key is None:
                keys, total, counts = self.switch.inbox(actor,binding)
                rows = (self.read("deliveries/" + item + ".json", {}) for item in keys)
                return {"messages":[self.public_delivery(row) for row in rows if available(row)],
                        "total":total, "by_priority":counts}
            require(isinstance(key,str) and re.fullmatch(r"[a-f0-9]{64}",key), "office_delivery_invalid")
            row = self.read("deliveries/" + key + ".json", {})
            require(available(row), "office_inbox_message_unavailable")
            with self.switch.db() as db:
                db.execute("BEGIN IMMEDIATE")
                self.switch.require_current_delivery(db, key)
                now = time.time()
                if not row.get("inbox_challenge") or now - row["presented"] > 600:
                    challenge = secrets.token_urlsafe(24)
                    row.setdefault("first_presented",row.get("presented",now))
                    row.update(state="presented", inbox_challenge=challenge, challenge_hash=digest(challenge.encode()),
                               presented=now)
                    self.save_delivery(row, db)
            return {"id":key, "source":row["source"], "body":row["inbox_body"], **({"task":row["task"]} if row.get("task") else {}),
                    "receipt":{"id":key, "native_session_id":row["native_session_id"],
                               "endpoint":"/api/agent/v1/office/ack", "challenge":row["inbox_challenge"]}}

    def ack(self, actor, binding, value):
        key = value.get("id")
        require(
            isinstance(key, str) and len(key) == 64 and all(c in "0123456789abcdef" for c in key),
            "office_delivery_invalid",
        )
        with self.lock:
            row = self.read("deliveries/" + key + ".json", None)
            require(
                row
                and row["target"] == actor
                and row["native_session_id"]
                == binding["native_session_id"]
                == value.get("native_session_id")
                and row["binding_version"] == binding.get("version"),
                "office_receipt_binding_changed",
            )
            challenge = value.get("challenge")
            supplied=digest(challenge.encode()) if isinstance(challenge,str) else ""
            late_window=bool(supplied and row.get("window_challenge_hash") and
                              secrets.compare_digest(supplied,row["window_challenge_hash"]))
            require(
                late_window or (supplied and secrets.compare_digest(supplied,row.get("challenge_hash",""))),
                "office_receipt_challenge_invalid",
            )
            replayed = row["state"] == "acknowledged"
            if not replayed:
                with (self.switch.db() if self.app.local_link else nullcontext()) as db:
                    if db is not None:
                        db.execute("BEGIN IMMEDIATE")
                        self.switch.require_current_delivery(db, key)
                    if row.get("delivery_mode") == "station_inbox" and not late_window:
                        require(row["state"] == "presented", "office_inbox_read_required")
                    issued=row["created"] if late_window else row.get("presented",row["created"])
                    require(time.time() - issued <= 600, "office_receipt_expired")
                    row["state"] = "acknowledged"
                    row["acknowledged"] = time.time()
                    row.pop("reason", None)
                    row.pop("inbox_body", None)
                    row.pop("window_body", None)
                    row.pop("inbox_challenge", None)
                    self.save_delivery(row, db)
            if self.app.local_link:
                self.switch.record_contact(row)
            module = self.module(actor)
            if row["check"] and row.get("delivery_mode")!="station_inbox" and module and row["revision"] == module["revision"]:
                self.record_check(
                    actor, binding, module, "self" if actor == row["source"] else "peer_in", key
                )
                if actor != row["source"]:
                    try:
                        source_binding = self.binding(row["source"])
                    except Problem:
                        source_binding = {}
                    source_module = self.module(row["source"])
                    if (
                        source_module
                        and source_module["revision"] == row.get("source_revision")
                        and source_binding.get("native_session_id") == row.get("source_native")
                        and source_binding.get("version") == row.get("source_version")
                    ):
                        self.record_check(
                            row["source"], source_binding, source_module, "peer_out", key
                        )
            return self.public_delivery(row, replayed=replayed)

    # @chain-region OfficeExtensions.record_check | calls: any, prior.get, save, self.read, stamp.items
    def record_check(self, actor, binding, module, kind, key):
        stamp = {
            "revision": module["revision"],
            "native_session_id": binding["native_session_id"],
            "binding_version": binding["version"],
        }
        prior = self.read("verified/" + actor + ".json", {})
        if any(prior.get(k) != v for k, v in stamp.items()):
            prior = {}
        save(self.root / "verified" / (actor + ".json"), {**prior, **stamp, kind: key})

    # @chain-region OfficeExtensions.delivery_rows | calls: (self.root / 'deliveries').glob, row.get, self.read
    def delivery_rows(self, peer):
        for path in (self.root / "deliveries").glob("*.json"):
            row = self.read("deliveries/" + path.name, {})
            if peer["actor_id"] in (row.get("source"), row.get("target")):
                yield row

    # @chain-region OfficeExtensions.deliveries | calls: ID.fullmatch, Problem, digest, encode, len, re.fullmatch, row.get, self.delivery_rows …
    def deliveries(self, peer, query=None):
        if query:
            if set(query) == {"id"} and re.fullmatch(r"[0-9a-f]{64}", query["id"][0]):
                key = query["id"][0]
            elif set(query) == {"request_id"} and ID.fullmatch(query["request_id"][0]):
                key = digest(encode([peer["actor_id"], query["request_id"][0]]))
            else:
                raise Problem("office_delivery_filter_invalid", "投递查询须使用原编号。", 400)
            row = self.read("deliveries/" + key + ".json", {})
            if peer["actor_id"] not in (row.get("source"), row.get("target")):
                raise Problem("office_delivery_missing", "未找到该工位的投递。", 404)
            item = self.public_delivery(row)
            if row.get("delivery_mode") == "ledger_only" and "ledger_body" in row:
                binding = self.app.agent_access.native_bindings(include_versions=True).get(peer["actor_id"], {})
                native, version = (("native_session_id","binding_version") if peer["actor_id"]==row["target"] else
                                   ("source_native","source_version"))
                if binding.get("native_session_id") == row[native] and binding.get("version") == row[version]:
                    item["body"] = row["ledger_body"]
            return {"delivery": item}
        rows = sorted(self.delivery_rows(peer), key=lambda row: row["created"], reverse=True)
        return {
            "deliveries": [self.public_delivery(row) for row in rows[:200]],
            "limit": 200,
            "total": len(rows),
            "truncated": len(rows) > 200,
        }

    # @chain-region OfficeExtensions.configure_cloud | calls: base.rstrip, dict, isinstance, len, require, save, set, urlsplit
    def configure_cloud(self, value):
        require(set(value) == {"base_url"}, "office_cloud_fields")
        base = value["base_url"]
        require(isinstance(base, str) and len(base) <= 2048, "office_cloud_url_invalid")
        if base:
            parsed = urlsplit(base)
            require(
                parsed.hostname
                and not parsed.username
                and not parsed.password
                and not parsed.query
                and not parsed.fragment
                and (
                    parsed.scheme == "https"
                    or parsed.scheme == "http"
                    and parsed.hostname in ("127.0.0.1", "localhost")
                ),
                "office_cloud_https_required",
            )
        with self.lock:
            self.cloud_config = {"base_url": base.rstrip("/")}
            save(self.root / "cloud.json", self.cloud_config)
            self.cloud = {
                "state": "waiting" if base else "not_configured",
                "online": False,
                "authenticated": False,
            }
        return dict(self.cloud)

    # @chain-region OfficeExtensions.poll_cloud | calls: NoRedirect, ProxyHandler, Request, build_opener, build_opener(ProxyHandler({}), NoRedirect()).open, isinstance, json.loads, len …
    def poll_cloud(self):
        with self.lock:
            base = self.cloud_config.get("base_url", "")
        if not base:
            return
        state = {
            "state": "offline",
            "online": False,
            "authenticated": False,
            "checked_at": time.time(),
        }
        try:
            with build_opener(ProxyHandler({}), NoRedirect()).open(
                Request(base + "/health", headers={"Accept": "application/json"}), timeout=5
            ) as response:
                raw = response.read(16385)
                require(len(raw) <= 16384, "office_cloud_response_too_large")
                result = json.loads(raw)
            if (
                result.get("protocol") == "aieyra-office/1"
                and result.get("online") is True
                and isinstance(result.get("office_id"), str)
                and 0 < len(result["office_id"].strip()) <= 200
            ):
                state.update(state="online", online=True)
        except Exception:
            pass
        with self.lock:
            if base == self.cloud_config.get("base_url"):
                self.cloud = state

    # @chain-region OfficeExtensions.run | calls: self.app.stop.is_set, self.app.stop.wait, self.poll_cloud
    def run(self):
        while not self.app.stop.is_set():
            self.poll_cloud()
            if self.app.stop.wait(30):
                break

    # @chain-region OfficeExtensions.archive | calls: ID.fullmatch, Problem, access.center, archive.writestr, cursors.add, digest, directory.mkdir, docs.items …
    def archive(self, peer, value):
        """Capture a bounded, explicit API view. No database or source tree copy."""
        rid = value.get("request_id")
        require(isinstance(rid, str) and ID.fullmatch(rid), "office_request_id_required")
        actor = peer["actor_id"]
        key = digest(encode([actor, rid]))
        directory = self.root / "archives" / actor
        path = directory / (key + ".zip")
        with self.lock:
            if path.exists():
                return self.verify_archive(actor, key)
            access = self.app.agent_access
            tasks, cursors, cursor = {}, set(), None
            # Limit one history walk to 500 pages, even if a peer never ends it.
            for page in range(500):
                query = {"project": [peer["project"]], "limit": ["20"]}
                if cursor:
                    query["before"] = [cursor]
                result = access.center(peer, "task-history", query=query)
                require(isinstance(result.get("items"), list), "office_tasks_response_invalid")
                for row in result["items"]:
                    require(
                        row["id"] not in tasks or tasks[row["id"]] == row,
                        "office_tasks_changed_during_archive",
                    )
                    tasks[row["id"]] = row
                if not result.get("has_more"):
                    break
                cursor = result.get("next_cursor")
                require(
                    isinstance(cursor, str) and cursor and cursor not in cursors,
                    "office_task_cursor_invalid",
                )
                cursors.add(cursor)
            else:
                raise Problem(
                    "office_archive_task_limit", "任务超过本次归档上限，原始记录保留。", 409
                )
            docs = {
                "registry.json": access.center(peer, "registry"),
                "tasks.json": {"tasks": list(tasks.values()), "pages": page + 1, "complete": True},
                "history.json": access.center(peer, "history", query={"limit": ["100"]}),
                "memory.json": self.app.project_memory.read(peer["project"]),
                "deliveries.json": self.deliveries(peer),
            }
            payloads = {name: encode(doc) for name, doc in docs.items()}
            manifest = {
                "schema": 1,
                "actor": actor,
                "project": peer["project"],
                "created": time.time(),
                "scope": "API snapshot; latest 100 history records, current tasks and memory; historical source retained",
                "files": {
                    name: {"sha256": digest(raw), "bytes": len(raw)}
                    for name, raw in payloads.items()
                },
            }
            directory.mkdir(parents=True, exist_ok=True)
            temporary = path.with_suffix(".tmp")
            try:
                with zipfile.ZipFile(temporary, "x", zipfile.ZIP_DEFLATED) as archive:
                    for name, raw in payloads.items():
                        archive.writestr(name, raw)
                    archive.writestr("manifest.json", encode(manifest))
                os.replace(temporary, path)
            finally:
                temporary.unlink(missing_ok=True)
            return self.verify_archive(actor, key)

    # @chain-region OfficeExtensions.verify_archive | calls: all, archive.infolist, archive.namelist, archive.read, digest, isinstance, json.loads, len …
    def verify_archive(self, actor, key):
        require(
            isinstance(key, str) and len(key) == 64 and all(c in "0123456789abcdef" for c in key),
            "office_archive_invalid",
        )
        path = self.root / "archives" / actor / (key + ".zip")
        require(
            path.is_file() and path.stat().st_size <= 32 * 1024 * 1024,
            "office_archive_missing_or_oversized",
        )
        with zipfile.ZipFile(path) as archive:
            require(
                set(archive.namelist())
                == {
                    "manifest.json",
                    "registry.json",
                    "tasks.json",
                    "history.json",
                    "memory.json",
                    "deliveries.json",
                }
                and len(archive.namelist()) == 6
                and sum(info.file_size for info in archive.infolist()) <= 64 * 1024 * 1024,
                "office_archive_invalid",
            )
            manifest = json.loads(archive.read("manifest.json"))
            require(manifest["actor"] == actor, "office_archive_owner_mismatch")
            require(
                all(
                    digest(archive.read(name)) == meta["sha256"]
                    and len(archive.read(name)) == meta["bytes"]
                    for name, meta in manifest["files"].items()
                ),
                "office_archive_corrupt",
            )
        return {
            "id": key,
            "sha256": digest(path.read_bytes()),
            "verified": True,
            "scope": manifest["scope"],
            "source_retained": True,
        }

    # @chain-region OfficeExtensions.organize | calls: ID.fullmatch, all, any, archive.read, digest, encode, isinstance, json.loads …
    def organize(self, peer, value):
        """Retire an explicit archived plan through the existing CAS ledger.

        Completed and executing work is never deleted. Unknown delivery keeps
        its original task and receipt. Replacements use existing task IDs.
        """
        actor, key = peer["actor_id"], value.get("archive_id")
        receipt = self.verify_archive(actor, key)
        task_id, version = value.get("task_id"), value.get("version")
        require(
            isinstance(task_id, str) and ID.fullmatch(task_id) and type(version) is int,
            "office_task_reference_invalid",
        )
        path = self.root / "archives" / actor / (key + ".zip")
        with zipfile.ZipFile(path) as archive:
            tasks = json.loads(archive.read("tasks.json"))
        rows = tasks.get("tasks", []) if isinstance(tasks, dict) else tasks
        require(
            any(
                t.get("id") == task_id
                and t.get("version") == version
                and t.get("status") in ("planned", "blocked")
                and not t.get("owner")
                for t in rows
            ),
            "office_archive_does_not_cover_inactive_plan",
        )
        require(
            all(d["state"] == "acknowledged" for d in self.delivery_rows(peer)),
            "office_delivery_unresolved",
        )
        replacements = value.get("replacement_ids", [])
        require(
            isinstance(replacements, list)
            and len(replacements) <= 20
            and all(isinstance(x, str) and ID.fullmatch(x) for x in replacements),
            "office_replacements_invalid",
        )
        reason = value.get("reason")
        require(isinstance(reason, str) and 1 <= len(reason) <= 1500, "office_reason_required")
        return self.app.agent_access.center(
            peer,
            "task-retire",
            body={
                "request_id": "office-organize-" + digest(encode([actor, key, task_id, version])),
                "id": task_id,
                "version": version,
                "disposition": "superseded" if replacements else "cancelled",
                "replacement_ids": replacements,
                "reason": reason,
                "evidence_ref": str(path),
                "evidence_sha256": receipt["sha256"],
            },
        )

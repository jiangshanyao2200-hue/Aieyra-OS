#!/usr/bin/env python3
# @file-map:start
# 文件: link/office/scripts/agent-adapter.py
# 位置: 二环·工位CLI | 工位 Agent 接入、原编号投递回执、续接及本地工单工作区。
# 约束: 从当前响应读取身份与可用端点；日志脱敏且有界，不以命令返回替代实际工位状态
# 下游: link/office/scripts/agent-station.py
# 上游: 入口/动态加载；参阅链路与目录地图
# 链路: 目录 CODEMAP.md → docs/CODE-MAP.json
# 验证: python -X utf8 -B -m unittest discover -s link/office/tests/service -p test_agent_client.py
# 目录: <module> 为导入、状态与入口接线；以下为稳定区域锚点，调用名是静态线索。
#   station_at | function
#   probe | function
#   read_receipt | function
#   run | function
#   main | function
# 维护: 修改接口/入口/约束后运行 scripts/code_map.py --write；具体经验写入本目录 CODEMAP.md 的经验区。
# @file-map:end
"""Install, inspect and self-check one's own persistent Codex office adapter."""

import argparse
import ast
import hashlib
import stat
import importlib.util
import json
import os
from pathlib import Path
import re
import shutil
import sys
import uuid

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "service"))
from native_host import ReadOnlyCodexConnection as CodexConnection, writer_conflict
from native_wakeup import WakeError
from office_codex import connection_options, inspect_thread


# @chain-region station_at | calls: Path, Path(__file__).with_name, importlib.util.module_from_spec, importlib.util.spec_from_file_location, module.Station, spec.loader.exec_module
def _station_module():
    station_module = sys.modules.get("agent-station")
    if station_module and Path(station_module.__file__).resolve() == Path(__file__).with_name("agent-station.py").resolve():
        return station_module
    spec = importlib.util.spec_from_file_location(
        "adapter_station", Path(__file__).with_name("agent-station.py")
    )
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _write_private_bytes(target, data):
    target = Path(target)
    if target.is_symlink():
        raise ValueError("refusing_symlink_target")
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp = target.with_name(target.name + "." + uuid.uuid4().hex + ".tmp")
    flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_BINARY", 0)
    try:
        fd = os.open(tmp, flags, 0o600)
        with os.fdopen(fd, "wb") as stream:
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(tmp, target)
    finally:
        tmp.unlink(missing_ok=True)


def _read_binding_config(binding_path):
    binding_path = Path(binding_path)
    if binding_path.is_symlink():
        raise ValueError("invalid_adapter_binding_file")
    st = binding_path.lstat()
    if not stat.S_ISREG(st.st_mode) or st.st_size > 65536:
        raise ValueError("invalid_adapter_binding_file")
    with binding_path.open("rb") as stream:
        raw = stream.read(65537)
    if len(raw) > 65536:
        raise ValueError("invalid_adapter_binding_file")
    tree = ast.parse(raw.decode("utf-8"), filename=str(binding_path), mode="exec")
    if len(tree.body) != 1 or not isinstance(tree.body[0], ast.Assign):
        raise ValueError("invalid_adapter_binding_file")
    stmt = tree.body[0]
    if len(stmt.targets) != 1 or not isinstance(stmt.targets[0], ast.Name) or stmt.targets[0].id != "CONFIG":
        raise ValueError("invalid_adapter_binding_file")
    value = ast.literal_eval(stmt.value)
    if not isinstance(value, dict):
        raise ValueError("invalid_adapter_binding_file")
    return value


def _read_bounded_body_file(path, limit=65536):
    path = Path(path)
    if path.is_symlink():
        raise ValueError("office_message_invalid")
    st = path.lstat()
    if not stat.S_ISREG(st.st_mode) or st.st_size > limit:
        raise ValueError("office_message_invalid")
    with path.open("rb") as stream:
        raw = stream.read(limit + 1)
    if len(raw) > limit:
        raise ValueError("office_message_invalid")
    return raw.decode("utf-8-sig")


def station_at(profile):
    return _station_module().Station(profile)


# @chain-region probe | calls: CodexConnection, WakeError, client.close, connection_options, inspect_thread, writer_conflict
def probe(config):
    if config.get("window_directory"):
        import codex_window
        if not codex_window.live(config["window_directory"], config["binding"]["native_session_id"]):
            raise ValueError("codex_window_listener_required")
        return {"native_reachable": True, "state": "listening", "probe_is_read_only": True}
    executable, args, env = connection_options(config)
    client = CodexConnection(executable, timeout=2, proxy_args=args, env=env)
    try:
        state, _ = inspect_thread(client, config["binding"]["native_session_id"])
        return {"native_reachable": True, "state": state, "probe_is_read_only": True}
    except (WakeError, OSError, ValueError) as error:
        if writer_conflict(error):
            raise WakeError("codex_active_writer") from None
        raise
    finally:
        client.close()


# @chain-region read_receipt | calls: Path, ValueError, any, isinstance, json.loads, len, path.open, raw.decode …
def read_receipt(path, *, batch=False):
    if path == Path("-"):
        raw = sys.stdin.buffer.read(65537)
    else:
        with path.open("rb") as stream:
            raw = stream.read(65537)
    if len(raw) > 65536:
        raise ValueError("office_receipt_too_large")
    payload = json.loads(raw.decode("utf-8-sig"))
    values = payload if batch and isinstance(payload, list) else [payload]
    if not 1 <= len(values) <= 10:
        raise ValueError("office_receipt_batch_limit")
    receipts = [receipt_fields(value) for value in values]
    return receipts if batch else receipts[0]


def receipt_fields(receipt):
    fields = ("id", "challenge", "native_session_id")
    if not isinstance(receipt, dict) or any(
        not isinstance(receipt.get(key), str) or not receipt[key] for key in fields
    ):
        raise ValueError("office_receipt_invalid")
    if not re.fullmatch(r"[0-9a-f]{64}", receipt["id"]):
        raise ValueError("office_receipt_invalid")
    return {key: receipt[key] for key in fields}


# @chain-region run | calls: ('CONFIG = ' + repr(config) + '\n').encode, (ROOT / 'service/native_wakeup.py').read_bytes, (ROOT / 'service/office_codex.py').read_bytes, Path, ValueError, args.body_file.read_text, config.update, directory.exists …
# AI-CHAIN: link.adapter -> link.presence | 本人工位通过心跳报工，长回合附预计报工时间 | link | link.channel, link.presence
def report_work(station, session_id, state, summary, task, request_id, public_title=None, ttl=None):
    report = {"summary": summary}
    if ttl is not None:
        report["ttl"]=ttl
    if task:
        report["task"] = task
    if public_title:
        report["public_title"] = public_title
    reply = station.client.call("heartbeat", {"session_id": session_id, "request_id": request_id,
                                "runtime_state": state, "work_report": report})
    # Do not turn a marker failure into a retry of an already committed report.
    refresh = getattr(station, "note_work_report", None)
    session = reply["session"]
    if (refresh and not reply.get("replayed") and session.get("id") == session_id
            and session.get("state") == "connected"):
        try:
            refresh(session_id)
        except Exception:
            # The host class is loaded from the caller's own station module.
            # Its lock and helper errors do not invalidate a server receipt.
            reply["renewal_warning"] = "local_activity_refresh_failed"
    at = reply.get("work_report_at")
    if at is None and not reply.get("replayed"):
        at = reply["session"]["observed"]
    return {"session_id": reply["session"]["id"], "request_id": request_id,
            "observed": at, "replayed": bool(reply.get("replayed")), "runtime_state": state, "work_report": report,
            **({"renewal_warning": reply["renewal_warning"]} if reply.get("renewal_warning") else {})}


def run(args):
    station = station_at(args.profile)
    if args.action == "awareness":
        return station.client.call("office/awareness")
    if args.action == "routing":
        return station.client.call("office/routing",query={"request_id":args.request_id})
    if args.action == "deliveries":
        query = {
            name: value
            for name, value in (("id", args.delivery_id), ("request_id", args.request_id))
            if value is not None
        }
        result = station.client.call("office/deliveries", query=query)
        if query and "delivery" not in result:
            raise ValueError("office_delivery_lookup_not_supported")
        return result
    seat = station.seat()
    native = seat.get("station_binding") or {}
    binding = {
        "actor_id": station.p["actor_id"],
        "native_session_id": native.get("native_session_id"),
        "binding_version": native.get("version"),
    }
    state = station.state()
    if args.action == "receive":
        own_native = getattr(args, "native_session_id", None) or os.environ.get("CODEX_THREAD_ID")
        if not own_native or own_native != binding["native_session_id"]:
            raise ValueError("current_native_station_required")
        import station_mail
        station_mail.resume_expired(station, own_native, communication=True)
        live = station.require_live_binding(own_native)
        return station.client.call("office/receive", {
            "session_id":live["session_id"], "native_session_id":own_native,
            **({"id":args.delivery_id} if args.delivery_id else {}),
        })
    receipt = None
    if args.action == "ack" and getattr(args, "resume", False):
        receipt = read_receipt(args.receipt_file)
        if receipt["native_session_id"] != binding["native_session_id"]:
            raise ValueError("office_receipt_identity_mismatch")
        if (
            state.get("status") != "connected"
            or not state.get("session_id")
            or state.get("native_session_id") != receipt["native_session_id"]
            or state.get("session_id") != seat.get("session_id")
        ):
            import station_mail
            if not station_mail.resume_expired(station, receipt["native_session_id"], communication=True):
                raise ValueError("join_own_current_native_first")
            state = station.state()
    if not binding["native_session_id"] or (
        args.action != "doctor" and (
            state.get("status") != "connected"
            or state.get("native_session_id") != binding["native_session_id"]
        )
    ):
        raise ValueError("join_own_current_native_first")
    if args.action in ("install", "doctor"):
        guide = station.client.call("office/guide")
        directory = Path(guide["adapter_directory"].replace("<own actor_id>", station.p["actor_id"]))
        if not directory.is_absolute() or directory.name != station.p["actor_id"]:
            raise ValueError("adapter_directory_invalid")
    if args.action == "install":
        config = {
            "binding": binding,
            "transport": "wsl" if args.wsl_distro else "native",
            "executable": args.codex,
            "codex_home": args.codex_home,
        }
        if getattr(args, "codex_window", False):
            if args.wsl_distro:
                raise ValueError("codex_window_requires_local_tui")
            import codex_window
            config["window_directory"] = str(codex_window.directory(station.path, binding["native_session_id"]))
        if args.wsl_distro:
            config.update(
                distro=args.wsl_distro,
                user=args.wsl_user,
                wsl_executable=args.wsl_executable or shutil.which("wsl.exe"),
            )
            if not config["wsl_executable"]:
                raise ValueError("wsl_executable_required")
        result = probe(
            config
        )  # Read-only; do not overwrite a usable adapter with an untested route.
        if directory.exists() and not args.replace:
            raise ValueError("adapter_exists_inspect_or_explicitly_replace")
        directory.mkdir(parents=True, exist_ok=True)
        # Publish the manifest only after the complete revision is in place.
        sources = {
            "office_codex.py": (ROOT / "service/office_codex.py").read_bytes(),
            "native_wakeup.py": (ROOT / "service/native_wakeup.py").read_bytes(),
            "binding.py": ("CONFIG = " + repr(config) + "\n").encode("utf8"),
        }
        if config.get("window_directory"):
            sources["codex_window.py"] = (ROOT / "service/codex_window.py").read_bytes()
        with _station_module().lock(station.state_dir / "adapter-install.lock"):
            for name, data in sources.items():
                _write_private_bytes(directory / name, data)
            manifest = {
                "protocol": "aieyra-office-adapter/1",
                "name": "Codex " + config["transport"],
                "host": "codex",
                "entry": "office_codex.py",
                "files": list(sources),
                "capabilities": ["deliver"],
            }
            _write_private_bytes(directory / "manifest.json", json.dumps(manifest).encode("utf8"))
            # The live bounded watcher reads this route on its next probe. Installation
            # does not stop a watcher, disconnect a transport or start a native turn.
            profile = json.loads(station.path.read_text(encoding="utf-8-sig"))
            if profile.get("actor_id") != binding["actor_id"]:
                raise ValueError("profile_identity_changed")
            profile["native_status_connection"] = config
            _write_private_bytes(
                station.path,
                (json.dumps(profile, ensure_ascii=False, indent=2) + "\n").encode("utf8"),
            )
        return {
            **result,
            "native_status_saved": True,
            "native_status_activation": "next_native_probe",
            "adapter": station.client.call("office/reload", {"session_id": state["session_id"]}),
        }
    if args.action == "doctor":
        binding_config = _read_binding_config(directory / "binding.py")
        if binding_config.get("binding") != binding:
            raise ValueError("adapter_binding_changed_reinstall_and_recheck")
        native_result = probe(binding_config)
        office = station.client.call("office")
        own = next(
            (
                row
                for row in office.get("adapters", [])
                if row.get("actor_id") == binding["actor_id"]
            ),
            {},
        )
        return {
            **native_result,
            "office_state": "online",
            "transport_state": seat.get("transport_state", "connected" if seat.get("session_id") else "unobserved"),
            "native_session_id": binding["native_session_id"],
            "binding_version": binding["binding_version"],
            "receipt_verified": own.get("state") == "verified",
            "office": office,
        }
    if args.action == "check":
        return station.client.call(
            "office/check",
            {
                "session_id": state["session_id"],
                "request_id": args.request_id,
                "target": args.target or binding["actor_id"],
                "body": "Link通信自检：请确认实际读到本消息后，用本人工位回复回执。",
            },
        )
    if args.action == "report":
        return report_work(station, state["session_id"], args.state, args.summary, args.task, args.request_id)
    if args.action in ("share", "send", "send-many", "ack"):
        from station_mail import delivery
    if args.action == "share":
        info = station.client.call("office/awareness")
        folder = Path(info["shared_folder"]).resolve(strict=True)
        relative = args.file
        if relative.anchor or ".." in relative.parts or any(":" in part for part in relative.parts):
            raise ValueError("shared_relative_path_required")
        path = folder / relative
        if path.resolve() != path or not path.is_file():
            raise ValueError("shared_file_unavailable")
        with path.open("rb") as file:
            before = os.fstat(file.fileno())
            digest = hashlib.file_digest(file, "sha256").hexdigest()
            after = path.stat()
        if (before.st_ino, before.st_size, before.st_mtime_ns) != (after.st_ino, after.st_size, after.st_mtime_ns):
            raise ValueError("shared_file_changed")
        record = {"project":info["project"], "path":relative.as_posix(), "sha256":digest, "bytes":before.st_size}
        body = "Link 共享文件。请在本项目 shared_folder 下读取，核对 SHA-256 后回复。\n" + json.dumps(record,ensure_ascii=False)
        result = delivery(station, binding["native_session_id"], "office/send-many", {"session_id":state["session_id"],
            "request_id":args.request_id, "targets":args.target, "body":body})
        return {**result, "file":record}
    if args.action in ("send","send-many"):
        body = _read_bounded_body_file(args.body_file, 65536)
        if not 0 < len(body) <= 8000:
            raise ValueError("office_message_invalid")
        return delivery(station, binding["native_session_id"],
            "office/send-many" if args.action=="send-many" else "office/send",
            {
                "session_id": state["session_id"],
                "request_id": args.request_id,
                ("targets" if args.action=="send-many" else "target"): args.target,
                "body": body,
                **({"task":args.task} if getattr(args,"task",None) is not None else {}),
                **({"brief":args.brief} if getattr(args,"brief",None) is not None else {}),
                **({"priority":args.priority} if getattr(args,"priority",None) is not None else {}),
            },
        )
    if args.action == "ack":
        receipt = receipt or read_receipt(args.receipt_file)
        if receipt.get("native_session_id") != binding["native_session_id"]:
            raise ValueError("office_receipt_identity_mismatch")
        return delivery(station, binding["native_session_id"],
            "office/ack",
            {
                "session_id": state["session_id"],
                **receipt,
            },
        )
    raise ValueError("office_action_unknown")


# @chain-region main | calls: ack.add_argument, argparse.ArgumentParser, check.add_argument, commands.add_parser, deliveries.add_mutually_exclusive_group, getattr, install.add_argument, int …
def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--profile", type=Path, required=True)
    commands = parser.add_subparsers(dest="action", required=True)
    install = commands.add_parser("install")
    install.add_argument("--codex", required=True)
    install.add_argument("--codex-home", required=True)
    install.add_argument("--codex-window", action="store_true", help="Use this TUI's active in-turn receiver")
    install.add_argument("--wsl-distro")
    install.add_argument("--wsl-user")
    install.add_argument("--wsl-executable")
    install.add_argument("--replace", action="store_true")
    commands.add_parser("doctor")
    receive = commands.add_parser("receive", help="List messages for this native station, or read one before ACK")
    receive.add_argument("--id", dest="delivery_id")
    receive.add_argument("--native-session-id")
    commands.add_parser("awareness", help="Read live project stations, work and the shared folder")
    report = commands.add_parser("report", help="Publish this station's work summary")
    report.add_argument("--state", choices=("running","idle","waiting_user","paused"), required=True)
    report.add_argument("--summary", required=True)
    report.add_argument("--task", help="Current task ID, when assigned")
    report.add_argument("--request-id", required=True)
    share = commands.add_parser("share", help="Notify stations of an existing project file and its SHA-256")
    share.add_argument("--file", required=True, type=Path, help="Path relative to shared_folder")
    share.add_argument("--target", required=True, action="append")
    share.add_argument("--request-id", required=True)
    deliveries = commands.add_parser("deliveries")
    original = deliveries.add_mutually_exclusive_group()
    original.add_argument("--id", dest="delivery_id")
    original.add_argument("--request-id", help="Original outgoing request ID")
    check = commands.add_parser("check")
    check.add_argument(
        "--request-id",
        required=True,
        help="Retain this ID; unknown delivery must not be retried with a new ID",
    )
    check.add_argument("--target")
    send = commands.add_parser("send")
    send.add_argument("--request-id", required=True)
    send.add_argument("--target", required=True)
    send.add_argument("--task", help="以原工单编号联系本单相关工位，--target 填收件 actor_id")
    send.add_argument("--body-file", required=True, type=Path)
    many = commands.add_parser("send-many", help="Submit a local routed message for one or more actors")
    many.add_argument("--request-id",required=True)
    many.add_argument("--target",required=True,action="append")
    many.add_argument("--body-file",required=True,type=Path)
    for command in (send, many):
        command.add_argument("--brief", help="本工位撰写的画布公开简报，最多120字")
        command.add_argument("--priority", choices=("urgent","normal","silent"),
                             help="本地默认为 normal 入箱。urgent 请求实时提醒，silent 只留记录")
    routing = commands.add_parser("routing", help="Look up one's original send, send-many, share or check and its delivery IDs")
    routing.add_argument("--request-id",required=True)
    ack = commands.add_parser(
        "ack", help="Explicit acknowledgement only after receiving and reading the native message"
    )
    ack.add_argument("--receipt-file", required=True, type=Path, help="Received JSON file or - for stdin")
    ack.add_argument("--resume", action="store_true", help="Reconnect the receipt's existing native binding before acknowledging")
    args = parser.parse_args()
    try:
        result = run(args)
        print(json.dumps(result, ensure_ascii=False))
        return int(args.action == "ack" and result.get("state") != "acknowledged")
    except Exception as error:
        # No credentials, RPC payloads or native diagnostics on stdout.
        code = getattr(error, "code", None) or str(error)
        if not isinstance(code, str) or not re.fullmatch(r"[a-z][a-z0-9_]{1,100}", code):
            code = type(error).__name__
        print(json.dumps({"status": "failed", "code": code}))
        return 1


if __name__ == "__main__":
    raise SystemExit(main())

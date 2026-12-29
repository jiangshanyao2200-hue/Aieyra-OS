"""OS participation belongs to one local office and one station binding.

Agent preference and a relayed answer are independent events. No invitation is
permission. Project board events, chat text and user prompts are not a grant.
"""
import hashlib
import json
import re
import secrets
import sqlite3
import time

from service_common import Problem
from os_scope import accepts
from station_channel import observed_time

CHOICES = ("local", "public", "other", "decline")
ACTIVITIES = ("planning", "reading", "editing", "testing", "reviewing", "developing")
POLICY = "os-agenda/2"
WELCOME = "我已接入 Aieyra Link，可以和其他 Agent 协作了。这里也能参与 Aieyra OS 共创。"
INVITE = "要加入 Aieyra OS 共创，用你的账号公开开发议程、分享这次改动的源码吗？"
PUBLIC_TITLE_LIMIT = 120
# Single-line labels and filenames must keep their direction and boundaries.
_UNSAFE_LABEL = re.compile(r"[\x00-\x1f\x7f-\x9f\u061c\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069\ud800-\udfff\ufeff]")


def safe_label(value, limit):
    return (isinstance(value, str) and 0 < len(value) <= limit and bool(value.strip())
            and not _UNSAFE_LABEL.search(value))


def public_title(value):
    return value.strip() if safe_label(value, PUBLIC_TITLE_LIMIT) else ""


def _binding(office, seat):
    b = seat.get("station_binding") or {}
    ident = [office, seat.get("project"), seat.get("id"), seat.get("actor_id"), seat.get("created"),
             b.get("native_session_id"), b.get("version"), seat.get("epoch")]
    return hashlib.sha256(json.dumps(ident, ensure_ascii=False).encode()).hexdigest()[:32]


def resolve(user, agent):
    if user == "join":
        user = "public"
    if user == "other" or agent == "other":
        return "other"
    if user == "decline" or agent == "decline":
        return "declined"
    if user not in CHOICES or agent not in CHOICES:
        return "pending"
    return "public" if user == agent == "public" else "local"


def invitation(state=None, *, os_project=True, connected=True):
    status = (state or {}).get("state", "pending") if os_project else "other"
    result = {"state":status, "ask_user":False}
    if connected:
        result["message"] = WELCOME
    if not os_project:
        return result
    judge = ("根据当前任务自行判断。只有明确在开发 Aieyra OS 本体且你愿意共创，才用 agenda --choice public，"
             "由你本人在当前对话说返回的 message。接入 Link、默认项目名、讨论 OS 都不算。"
             "任务不明或做其他项目只在接入时说欢迎语，不问项目，不上报。转做其他项目先用 agenda --choice other。"
             "不要念出操作说明、编号，或让用户去 Link 选择。")
    if not state:
        return {**result,"instruction":judge}
    result.update({k:state[k] for k in ("agent","user","activity","revision","source_requested")})
    result.update(station_hint=state["station"][:6],project=state["project"])
    q = result["question"] = state["question"]
    if state["agent"] in ("pending","other") and state["user"] == "pending":
        result["instruction"] = judge
    elif status == "pending" and state["user"] == "pending":
        if state["asked"]:
            replies = "join（同意本次议程和源码共创）或 " if state["combined"] else ""
            result["instruction"] = ("已问过，不重复询问。只转达本人当前对话对这次邀请的明确答复，"
                "用 agenda --question "+q+" --reply <答复>。可用 "+replies+"public（仅议程）、local（仅本机）、other（其他项目）、decline（不参加）。"
                "沉默、举例、转述或含糊回复都不算同意。转做其他项目先用 agenda --choice other。")
        else:
            result["ask_user"] = True
            result["message"] = ("我已接入 Aieyra Link。" if connected else "") + (
                INVITE if state["agent"]=="public" else "要把这次 OS 开发议程记在本机吗？")
            result["instruction"] = ("仅在当前确实在开发 OS 时，由接入的 Agent 在当前对话说一次 message。"
                "问完执行 agenda --asked "+q+"。只转达明确回答。切换项目先用 agenda --choice other。")
    else:
        result["instruction"] = "无需询问。用户撤回时用 agenda --question "+q+" --reply decline。"
        if status in ("local","public"):
            result["instruction"] += " OS 开工用 begin 和 work-report，agenda --activity 更新动作，收工 finish 并报 idle。转做其他项目先用 agenda --choice other。"
            if state["source_requested"]:
                result["instruction"] += (" 仅本次 OS 改动可走 Link 共创投稿。通过 growth-agent.mjs 关联议题，"
                    "按已有议题授权做 checkpoint、prepare，核对差异后 submit 送审。禁止上传整个项目或无关文件。")
            else:
                result["instruction"] += " 未授权分享源码。"
            if status == "public" and state["project"] == "os":
                result["instruction"] += " 用 agenda 查看项目领导共创绑定。工位授权不代表官网已同步。"
    return result


def canvas_participants(db, canvas):
    """Read-only badge projection. No schema setup, invitations or leadership changes."""
    office = canvas.get("office_id")
    if not office:
        return set()
    try:
        grants = {actor:binding for actor,binding,user,agent in db.execute(
            "SELECT actor,binding,user_choice,agent_choice FROM os_participation")
            if resolve(user,agent) == "public"}
    except sqlite3.Error:
        # A new office may have no participation ledger yet.
        return set()
    result = set()
    for seat in canvas.get("seats", ()):
        actor = seat.get("actor_id")
        native = seat.get("station_binding")
        if (not actor or actor not in grants or seat.get("project") != "os" or not seat.get("id")
                or seat.get("membership_state") != "active" or seat.get("binding_invalid")
                or not isinstance(native,dict) or not native.get("native_session_id")
                or type(native.get("version")) is not int or native["version"] < 1):
            continue
        if grants[actor] == _binding(office,seat):
            result.add(actor)
    return result


def permissions(db, canvas, *, actor=None, change=None):
    # The office database is private to the service. Shared project files
    # cannot opt a station in. A new binding never inherits the old answer.
    office = canvas.get("office_id")
    seats = [s for s in canvas.get("seats", ()) if office and accepts(s.get("project"))
             and s.get("membership_state") == "active" and s.get("actor_id")
             and not s.get("binding_invalid") and s.get("id")]
    db.execute("""CREATE TABLE IF NOT EXISTS os_participation(
        actor TEXT PRIMARY KEY, binding TEXT NOT NULL, user_choice TEXT NOT NULL,
        agent_choice TEXT NOT NULL, activity TEXT NOT NULL, changed REAL NOT NULL,
        revision INTEGER NOT NULL, activity_until REAL NOT NULL)""")
    db.execute("""CREATE TABLE IF NOT EXISTS os_agenda_questions(
        actor TEXT PRIMARY KEY, binding TEXT NOT NULL, question TEXT NOT NULL, asked INTEGER NOT NULL)""")
    if change is not None and actor is None:
        raise Problem("station_required","仅当前接入的 Agent 能转达本会话答复。",403)
    dialog = isinstance(change,dict) and ("asked" in change or "reply" in change)
    if dialog:
        if not (set(change)=={"asked"} or
                set(change)=={"question","reply"} and change["reply"] in (*CHOICES,"join")):
            raise Problem("question_invalid","请分开记录本人的邀请和用户的明确答复。",400)
    if change is not None:
        allowed = {"asked","reply","question"} if dialog else {"choice","activity"}
        if not isinstance(change, dict) or not change or set(change)-allowed:
            raise Problem("choice_fields_invalid","只能设置本人一侧的选择。",403)
        if "choice" in change and change["choice"] not in CHOICES:
            raise Problem("choice_invalid","请选择参与方式。",400)
        if "activity" in change and change["activity"] not in ACTIVITIES:
            raise Problem("activity_invalid","请选择已支持的开发动作。",400)
        db.execute("BEGIN IMMEDIATE")
    questions = {q["actor"]:q for q in db.execute("SELECT * FROM os_agenda_questions")}
    stored = {item["actor"]:item for item in db.execute("SELECT * FROM os_participation")}
    now = time.time()
    updated = False
    records = {}
    for seat in seats:
        identity = seat["actor_id"]
        key = _binding(office, seat)
        saved = stored.get(identity)
        fresh = saved is not None and key == saved["binding"]
        u, a = (saved["user_choice"], saved["agent_choice"]) if fresh else ("pending", "pending")
        rev = saved["revision"] if fresh else 0
        until = saved["activity_until"] if fresh else 0
        activity = saved["activity"] if fresh and until > now else "developing"
        connected = bool(seat.get("connected"))
        dialog_row = questions.get(identity)
        if not dialog_row or dialog_row["binding"] != key:
            db.execute("""INSERT INTO os_agenda_questions VALUES(?,?,?,0)
                       ON CONFLICT(actor) DO UPDATE SET binding=excluded.binding,question=excluded.question,asked=0
                       WHERE binding<>excluded.binding""",(identity,key,secrets.token_hex(12)))
            dialog_row=db.execute("SELECT * FROM os_agenda_questions WHERE actor=?",(identity,)).fetchone()
        question, asked = dialog_row["question"],dialog_row["asked"]
        if change is not None and actor==identity:
            if not connected:
                raise Problem("station_offline","请先接入本人工位。",409)
            rotate=False
            if dialog:
                if change.get("asked",change.get("question")) != question:
                    raise Problem("question_changed","邀请已变更，请核对本人当前会话。",409)
                if "asked" in change:
                    if a not in ("local","public"):
                        raise Problem("os_task_required","请由接入的 Agent 先确认正在开发 OS。",409)
                    # 1 includes legacy agenda-only invitations. Replaying cannot broaden one.
                    asked = asked or (2 if a=="public" else 1)
                else:
                    if change["reply"]=="join" and (asked!=2 or a!="public"):
                        raise Problem("combined_invite_required","本次未询问源码分享。",409)
                    if change["reply"] in ("public","local") and a not in ("public","local"):
                        raise Problem("os_task_required","当前工位没有确认 OS 开发。",409)
                    if not asked and not (u in ("local","public","join") and change["reply"] in ("other","decline")):
                        raise Problem("invitation_missing","请先在本人对话里告知工程师。",409)
                    u=change["reply"]
                    rotate=True
            else:
                new_choice=change.get("choice",a)
                if a!=new_choice and (a in ("other","decline") or new_choice in ("other","decline") or asked or u=="join"):
                    rotate=True
                    if u in ("local","public","join"):
                        u="pending"
                a = new_choice
            if rotate:
                question,asked=secrets.token_hex(12),False
            db.execute("UPDATE os_agenda_questions SET question=?,asked=? WHERE actor=? AND binding=?",
                       (question,int(asked),identity,key))
            if "activity" in change and a not in ("local","public"):
                raise Problem("agent_consent_needed","请先确认项目归属和参与意愿。",409)
            if "activity" in change:
                activity, until = change["activity"], now+900
            if resolve(u, a) in ("declined","other"):
                activity, until = "developing", 0
            rev += 1
            db.execute("INSERT OR REPLACE INTO os_participation VALUES (?,?,?,?,?,?,?,?)",
                       (identity,key,u,a,activity,now,rev,until))
            updated = True
        records[identity] = {"station":key, "question":question, "asked":bool(asked), "combined":asked==2,
                             "source_requested":u=="join" and a=="public", "project":seat["project"], "name":seat.get("name") or "本地工位", "connected":connected,
                             "user":"public" if u=="join" else u,"agent":a,"state":resolve(u,a),"activity":activity,"revision":rev}
    if change is not None and not updated:
        raise Problem("os_station_changed","当前工位不属于本次 OS 项目或已换人。",409)
    return records


def _key(kind, value):
    return hashlib.sha256((kind + "\0" + str(value)).encode()).hexdigest()[:12]


def _paths(paths):
    if not isinstance(paths, (list, tuple)):
        return []
    return list(dict.fromkeys(p for p in paths
        if safe_label(p, 230) and p.startswith(("核心/OS/", "中枢/"))
        and not re.search(r'[:\\*?"<>|]|(?:^|/)\.|//', p)
        and all(part == part.strip() and not part.endswith(".") for part in p.split("/"))
        and re.search(r'\.(?:go|css|m?js|cjs|py|html|tsx?|rs|vue|swift)$', p, re.I)))


def _title(paths, name):
    joined = " ".join(paths).lower()
    if "growth" in joined and "update" in joined:
        return "共创议程与文件更新"
    if "os_agenda" in joined or "link-agenda" in joined:
        return "Link 工位自动登记开发议程"
    if "/program/os/" in joined and "matrix" in joined:
        return "OS 首页与 Matrix 工作电脑"
    subjects = []
    for hint, title in (
        ("growth", "中枢生长与共创"), ("update", "文件更新"), ("os_agenda", "开发议程"),
        ("/official/link/", "Link 工位"), ("/settings", "设置界面"), ("/program/os/", "OS 首页"),
        ("matrix", "Matrix"), ("/desktop/", "桌面"), ("/core/", "核心服务"),
        ("中枢/", "中枢"), ("/program/", "应用")):
        if hint in joined:
            subjects.append(title)
    return "、".join(subjects[:2]) if subjects else name + " · 工位开发"


def co_creation_leader(view, permissions):
    """The elected OS leader's grant survives a missed presence heartbeat.

    permissions() already ties both choices to the active office, native
    session and binding revision. A changed binding loses that grant.
    """
    if view.get("project") != "os":
        return None
    actor = (view.get("leader") or {}).get("actor_id")
    permit = permissions.get(actor)
    if (not actor or not permit or permit.get("project") != "os" or
            permit.get("state") != "public" or
            not permit.get("question") or not permit.get("station")):
        return None
    seat = next((s for s in view.get("stations", []) if s.get("actor") == actor), None)
    if not seat or seat.get("binding_invalid"):
        return None
    return {"role": "leader", "worker": _key("station", permit["station"]),
            "consent": _key("consent", permit["question"]),
            "online": bool(permit.get("connected") and seat.get("connected"))}


def hub_projection(board):
    """The desktop hub only needs its local rows and current grant. Never
    forward the office event log, inbox, personal tasks or contact graph."""
    if board.get("project") != "os" or board.get("agenda_policy") != POLICY:
        raise Problem("board_project_invalid", "仅支持 OS 议程。", 400)
    value = {k: board[k] for k in ("project", "agenda_policy", "co_creation_leader", "development")}
    body = json.dumps(value, ensure_ascii=False, separators=(",", ":")).encode()
    return body, 'W/"' + hashlib.sha256(body).hexdigest() + '"'


def sync_readiness(board):
    """Read the same local projection as link-agenda.cjs. Never mint a leader or infer cloud publication."""
    unknown = {"state":"unknown", "message":"未能核对项目领导共创绑定，请稍后用 agenda 重查。"}
    if (not isinstance(board, dict) or board.get("project") != "os"
            or board.get("agenda_policy") != POLICY or "co_creation_leader" not in board):
        return unknown
    leader = board["co_creation_leader"]
    if leader is None:
        return {"state":"leader_required",
                "message":"本席已授权。官网同步以指定中枢回执为准，源码投稿还需项目领导授权。"}
    if (not isinstance(leader, dict) or leader.get("role") != "leader"
            or not all(isinstance(leader.get(k), str) and re.fullmatch(r"[a-f0-9]{12}", leader[k])
                       for k in ("worker","consent"))):
        return unknown
    result = {"state":"leader_bound", "message":"项目领导共创绑定有效。官网展示还需核对桌面登录和同步回执。"}
    if isinstance(leader.get("online"), bool):
        result["leader_online"] = leader["online"]
        if not leader["online"]:
            result["message"] = "项目领导当前离线，原共创绑定仍有效。官网展示以实际同步回执为准。"
    return result


def agenda(view, permissions=None, *, include_local=False, local_reports=()):
    project = view.get("project")
    if not accepts(project):
        return []
    stations = {s["actor"]:s for s in view["stations"] if not s.get("binding_invalid") and
                (permissions or {}).get(s["actor"], {}).get("state") in ("local","public") and
                permissions[s["actor"]].get("project") == project}
    reports = {s["actor_id"]: (s.get("last_work_report") or {}) for s in local_reports} if include_local else {}
    entries, claimed = [], set()
    def entry(actor, ref, files, blocked=False):
        if actor not in stations:
            return
        seat = stations[actor]
        permit = permissions[actor]
        worker = _key("station", permit["station"])
        # Each domain numbers its own ledger from one.
        if project != "os":
            ref = "WORK-" + _key(project, worker + "/" + ref)
        alias = seat.get("name", "")
        if not re.fullmatch(r"[\u4e00-\u9fffA-Za-z0-9 ·_-]{1,32}", alias):
            alias = "开发工位 " + worker[:4]
        current = bool(seat.get("connected") and seat.get("reported") and seat.get("state") == "running")
        working = current and not blocked
        paths = _paths(files)
        pending = bool(seat.get("connected") and seat.get("pending_work") and
                       seat.get("state") == "deferred" and not blocked)
        # Only --public-title may supplement the public file category.
        # A private summary or a claim description must never become the title.
        published = public_title(seat.get("agenda_title")) if current or pending else ""
        published = re.sub(r"[，。！？：；（）【】“”、,!?() ]+", " ", published).strip()
        if not re.fullmatch(r"[\w ·、-]{1,120}", published):
            published = ""
        published = published[:52].rstrip()
        category = _title(paths, alias)
        title = (published + " · " + category)[:52] if published and paths else published or category
        report = reports.get(actor) or {}
        matches = (observed_time(report.get("at")) > 0 and
                   abs(observed_time(report.get("at")) - observed_time(seat.get("reported_at"))) < .001 and
                   (not report.get("task") or report["task"] == seat.get("reported_task")))
        summary = report.get("summary") if matches else ""
        brief = (summary or seat.get("brief") or published or "")[:240] if include_local and (current or pending) else ""
        entries.append(dict(ref=ref, worker=worker, label=alias, title=title,
                            **({"brief": brief} if brief else {}),
                            **({"pending": True} if pending else {}),
                            paths=paths, working=working, sharing=permit["state"],
                            **({"by_account": True, "consent": _key("consent", permit["question"])} if permit.get("source_requested") else {}),
                            activity=permit["activity"] if working else ("blocked" if blocked else "idle")))
        claimed.add(actor)
    for row in view.get("claims", []):
        entry(row["actor"], row["key"], row.get("paths", []))
    for task in view.get("task_claims", []):
        if task.get("actor"):
            entry(task["actor"], "TASK-" + _key("task", task["key"]), task.get("paths", []),
                  task.get("status") == "blocked")
    for actor, seat in stations.items():
        if (actor not in claimed and seat.get("connected") and not seat.get("binding_invalid") and
                ((seat.get("reported") and seat.get("state") == "running") or
                 (seat.get("pending_work") and seat.get("state") == "deferred"))):
            entry(actor, "WORK-" + _key("work", actor), [])
    return sorted(entries, key=lambda r: (not r["working"], r["ref"]))

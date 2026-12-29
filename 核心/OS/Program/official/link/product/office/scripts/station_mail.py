"""Shared station client behaviour. Only the owner supplies a window adapter."""
from hashlib import sha256
from pathlib import Path
import os
import re
import stat
import time


def ref_number(value,kind):
    match=re.fullmatch(r"(?:"+kind+r"-)?([1-9][0-9]{0,17})",value)
    if not match:
        raise ValueError("expected_"+kind+"_reference")
    return int(match[1])


def follow(station,native,ref,step="show",proof=None,*,session=None):
    return station.client.call("office/board",{"session_id":session or active_session(station,native),
        "action":"follow","ref":ref,"step":step,"proof":proof})


def changed_files(root,recovery):
    """Only local timestamps within declared project paths, never file contents."""
    root=Path(root).resolve()
    since=recovery.get("since")
    out={"files":[],"unavailable":[],"partial":bool(recovery.get("more")),"basis":"mtime"}
    if not since or not root.is_dir():
        return {**out,"partial":True,"basis":"no_baseline"}
    deadline=time.monotonic()+.45
    seen=set()
    skip={"node_modules","__pycache__","venv","dist","target"}
    def allowed(path):
        return (not path.name.startswith(".") and path.name not in skip and not path.is_symlink()
            and not getattr(path.lstat(),"st_file_attributes",0)&stat.FILE_ATTRIBUTE_REPARSE_POINT)
    def visit(path):
        if path in seen:
            return
        if len(seen)>=1800 or len(out["files"])>=40 or time.monotonic()>deadline:
            out["partial"]=True
            return
        seen.add(path)
        if not allowed(path) or not path.resolve().is_relative_to(root):
            out["partial"]=True
            return
        if path.is_file():
            if path.stat().st_mtime>since:
                out["files"].append(path.relative_to(root).as_posix())
        elif path.is_dir():
            with os.scandir(path) as entries:
                for child in entries:
                    visit(Path(child.path))
                    if len(seen)>=1800 or len(out["files"])>=40 or time.monotonic()>deadline:
                        out["partial"]=True
                        break
    paths=dict.fromkeys(p for k in ("handed_off","occupied","mine") for c in recovery.get(k,[]) for p in c["paths"])
    for relative in paths:
        parts=relative.replace("\\","/").split("/")
        if any(not p or p in (".","..") or ":" in p or "*" in p for p in parts):
            out["partial"]=True
            continue
        try:
            path=root
            for part in parts:
                path=path/part
                if not allowed(path):
                    out["partial"]=True
                    break
            else:
                visit(path)
        except (OSError,RuntimeError,ValueError):
            out["partial"]=True
            if len(out["unavailable"])<12:
                out["unavailable"].append(relative)
        if len(seen)>=1800 or len(out["files"])>=40 or time.monotonic()>deadline:
            out["partial"]=True
            break
    return out


def window_guide(guide,actor):
    entry=Path(__file__).with_name("window_adapter_example.py")
    return {"directory":guide.get("adapter_directory","").replace("<own actor_id>",actor),
            "manifest":{"protocol":"aieyra-office-adapter/1","host":"generic","name":"Window",
                        "entry":"window.py","files":["window.py"],"capabilities":["deliver"]},
            "example":str(entry),"implement":"在本人工位目录准备 manifest.json 和 window.py。实现 deliver_to_window，只向本工位当前窗口交付原件。不能立即接收就返回 False。不得自动替收件人签收。",
            "test":"check-channel --receive-mode auto --request-id <新编号>",
            "send":"send --to <actor> --text <正文> --request-id <唯一编号>",
            "receive":"inbox --read-next 5","receipt":"inbox --ack -",
            "report":"work-report --state running --summary <任务> --ttl 1800"}


def active_session(station,native):
    return station.require_live_binding(native)["session_id"]


def ack_presented(station, native, address):
    """Snapshot already presented IDs. Do not open unread messages or confirm native pushes."""
    page = station.client.call("office/receive", address)
    confirmed, failed = [], []
    for row in page["messages"]:
        if row.get("state") != "presented" or row.get("target") != station.p["actor_id"]:
            continue
        key = row["id"]
        try:
            item = station.client.call("office/receive", {**address, "id":key})
            receipt = item["receipt"]
            if receipt["native_session_id"] != native or receipt["id"] != key:
                raise ValueError("office_receipt_identity_mismatch")
            result = delivery(station, native, "office/ack", {**address, "id":key, "challenge":receipt["challenge"]})
            if result.get("state") != "acknowledged" or result.get("id") != key:
                raise ValueError("office_receipt_unconfirmed")
            confirmed.append(key)
        except Exception as error:
            # Keep committed receipts on partial failure. Never retry an uncertain write.
            failed.append({"id":key, "error":getattr(error, "code", type(error).__name__)})
    result = {"acknowledged":len(confirmed), "ids":confirmed, "remaining":page["total"]-len(confirmed)}
    if page["total"] > len(page["messages"]):
        result["more"] = True
    if failed:
        result.update(error="office_ack_partial", failed=failed)
    return result


def resume_expired(station,native, *, reporting=False, communication=False):
    """Recover a natural expiry only for the owner acting in the same native thread."""
    # Merely viewing status or passing a thread id on the command line is not activity.
    codex = station.p.get("host") == "codex"
    if codex and (not (reporting or communication) or not native or os.environ.get("CODEX_THREAD_ID") != native):
        return False
    if not codex and station.p.get("host")!="generic":
        return False
    state=station.state()
    if state.get("finish"):
        return False
    # The lease helper can observe expiry before this command, or lose the
    # office during shutdown. Only the server may confirm what happened.
    if state.get("status") != "connected" and not (
            codex and state.get("status") == "unconfirmed" or
            state.get("status") == "closed" and state.get("session_state") == "expired"):
        return False
    if state.get("native_session_id")!=native or not state.get("session_id"):
        return False
    seat=station.seat()
    if (seat.get("session_id") or not seat.get("selectable") or seat.get("id")!=station.p.get("seat_id")
            or (seat.get("station_binding") or {}).get("native_session_id")!=native):
        return False
    previous=station.client.call("sessions/"+state["session_id"])["session"]
    if (previous.get("state")!="expired" or previous.get("seat_id")!=seat["id"]
            or previous.get("native_session_id")!=native or previous.get("seat_epoch")!=seat.get("epoch")
            or previous.get("actor_id")!=station.p.get("actor_id")):
        return False
    # Recovering a Codex inbox proves contact, not an idle or active turn.
    outcome=station.ensure(native,coordination_read=False,require_existing_binding=True,
                           **({"working": None} if codex else {}))
    if outcome.get("status")!="connected":
        raise ValueError("station_resume_unconfirmed")
    active_session(station,native)
    return True


# AI-CHAIN: link.channel -> link.presence | 本人工位已提交的新操作只更新联络活动 | link | link.channel, link.presence
def note_commit(station, native, session, result):
    """Old offices omit replayed. Never infer activity from a successful readback."""
    if (result.get("replayed") is False and not result.get("error")
            and station.p.get("host") == "codex" and native and os.environ.get("CODEX_THREAD_ID") == native):
        try:
            station.note_activity(session, native=native)
        except Exception:
            # Preserve a committed receipt even if the local helper cannot restart.
            result["renewal_warning"] = "local_activity_refresh_failed"
    return result


def delivery(station, native, route, body):
    result = station.client.call(route, body)
    if result.get("replayed") is not False:
        return result
    actor = station.p["actor_id"]
    if route == "office/ack":
        confirmed = (result.get("state") == "acknowledged" and result.get("id") == body["id"]
                     and result.get("target") == actor and result.get("source") not in (None, actor))
    elif route == "office/send":
        confirmed = (result.get("request_id") == body["request_id"] and result.get("source") == actor
                     and result.get("target") == body["target"] != actor and result.get("id"))
    elif route == "office/send-many":
        confirmed = (result.get("request_id") == body["request_id"] and result.get("kind") == "routed"
                     and any(item.get("target") in body["targets"] and item["target"] != actor
                             and item.get("state") not in (None, "failed") for item in result.get("items", [])))
    else:
        confirmed = False
    if confirmed:
        note_commit(station, native, body["session_id"], result)
    return result


def send(station,native,target,text,request_id,brief=None,priority="normal"):
    body={"session_id":active_session(station,native),"target":target,"request_id":request_id,
          "body":text,"priority":priority}
    if brief:
        body["brief"]=brief
    return delivery(station, native, "office/send", body)


def recipient_status(station, target):
    rows = station.client.call("office/awareness").get("stations") or []
    return next((s for s in rows if s.get("actor_id") == target), {})


# AI-CHAIN: link.channel -> link.sharing | 点名原文持久化，实时通知和按需补读共用原序号 | link | link.channel, link.sharing
def notify_mention(station,native,original,target,error_type,*,member=None,realtime=False):
    # The durable, singly addressed mention is authoritative. Repeating a
    # command uses its original ID for the optional window notification.
    notice={"mode":"on_demand","state":"stored","sequence":original["seq"]}
    if not realtime:
        return notice
    try:
        if member is None:
            member=recipient_status(station,target)
        if (not member or member.get("channel") or member.get("inbound")!="acknowledged"
                or member.get("communication","realtime")!="realtime"):
            return notice
        rid="mention-"+sha256(original["id"].encode()).hexdigest()[:40]
        body="Link 协作区有新点名 MSG-"+str(original["seq"])+"。请用本人工位 inbox 阅读原文，读完后确认该条点名。"
        delivery=send(station,native,target,body,rid,priority="urgent")
        notice.update(state=delivery["state"],delivery=delivery["id"])
        if delivery["state"] in ("accepted","acknowledged"):
            notice["mode"]="realtime"
        elif delivery["state"]=="awaiting_read":
            notice["mode"]="on_demand"
    except (error_type,OSError,ValueError,KeyError) as error:
        notice.update(state="notification_unconfirmed",reason=getattr(error,"code",type(error).__name__))
    return notice


def self_test(station,native,guide,request_id=None,mode=None,engineer=None,client=None,register_only=False):
    host=station.p["host"]
    value={"host":host,"session_id":active_session(station,native)}
    if engineer:
        value["engineer"]=engineer
    if client and guide.get("station_channels"):
        value["client"]=client
    if request_id:
        value["request_id"]=request_id
    if mode and guide.get("station_channels"):
        value["receive_mode"]=mode.replace("-","_")
    if register_only:
        value["register_only"]=True
        return station.client.call("office/self-test",value)
    test=station.client.call("office/self-test",value)
    # Older offices report that a handshake was received even when no
    # test message exists. Send exactly one ordinary message to self.
    if not test.get("delivery_id") and not guide.get("station_channels",{}).get("window_protocol") and guide.get("station_inbox"):
        binding=station.seat().get("station_binding") or {}
        key=station.p["actor_id"]+native+str(binding.get("version"))+str(request_id or "")
        first=send(station,native,station.p["actor_id"],"Link 首发及按需自收测试。请阅读后用本人工位签收。",
                   "initial-"+sha256(key.encode()).hexdigest()[:40],priority="normal")
        test.update(delivery_id=first["id"],receipt=first["state"],communication="on_demand",
                    first_send="accepted",inbound="station_inbox")
    test.setdefault("receipt",test.get("inbound"))
    test.setdefault("communication","realtime" if test.get("inbound")=="acknowledged" else "on_demand")
    test.setdefault("first_send","accepted" if test.get("delivery_id") else "failed")
    return test


def inbox_hint(queue):
    """Counts from this binding's existing inbox snapshot. Never copy envelopes."""
    if not isinstance(queue,dict) or type(queue.get("total")) is not int or queue["total"] <= 0:
        return None
    counts = queue.get("by_priority") or {}
    hint = {"total":queue["total"],"read":"inbox --read-next 5"}
    if isinstance(counts,dict):
        for key in ("urgent","normal","legacy"):
            if type(counts.get(key)) is int and counts[key] >= 0:
                hint[key] = counts[key]
    return hint


def attention(view,mentions):
    queue=view.get("station_inbox") or {}
    self_row=view.get("self") or {}
    # Project status uses an actor ID. Regular status embeds the same row.
    if isinstance(self_row,str):
        self_row=next((row for row in view.get("stations",()) if row.get("actor_id")==self_row),{})
    channel=self_row.get("channel") or {}
    count=len(mentions.get("items",())) if mentions.get("status")=="available" else None
    mode=self_row.get("communication") or ("realtime" if self_row.get("inbound")=="acknowledged" and not channel else "on_demand")
    return {"direct":queue.get("total"),"mentions":count,"more_mentions":mentions.get("more_to_scan",False),
            "unread":queue["total"]+count if count is not None and "total" in queue else None,
            "communication":mode,"tasks":sum(t.get("status") not in ("delivered","done","completed","cancelled","accepted","closed")
                                               for t in view.get("tasks",[])),
            "awaiting_verification":len(view.get("pending_verifications",[])),
            "awaiting_acceptance":len(view.get("awaiting_self_report",[])),
            "unclassified_parts":(view.get("user_requirements") or {}).get("pending")}


def examples(guide,station,native):
    def quote(text):
        return "'"+str(text).replace("'","''")+"'"
    suffix=" --host "+station.p["host"]+" --profile "+quote(station.path)+" --native-session-id "+quote(native)
    if guide.get("office_profile"):
        suffix+=" --office-profile "+quote(guide["office_profile"])
    lead="& "+quote(guide["join_command"])+" "
    return {k:lead+k+suffix+options for k,options in (
        ("relay"," --to '<actor>' --brief '<公开摘要，最多 120 字>' --text '<详细正文>' --request-id '<唯一编号>'"),
        ("share"," --brief '<项目简报，最多 240 字>' --request-id '<唯一编号>'"),
        ("work-report"," --state idle --summary '<本轮结果>'"))}


def classify_requirement(view,quote_id,revision,index,kind,result):
    requirements=view.get("user_requirements") or {}
    row=next((r for r in requirements.get("items",[]) if r["id"]==quote_id),None)
    if not row or row.get("revision")!=revision or not 1<=index<=len(row["parts"]):
        raise ValueError("read_current_pending_requirement_and_revision_first")
    parts=[dict(part) for part in row["parts"]]
    part=parts[index-1]
    if part["owner"]!=requirements["actor"] or part["state"] not in ("pending","working"):
        raise ValueError("only_own_pending_part_can_be_classified")
    if not result.strip() or len(result)>1480:
        raise ValueError("provide_answer_or_receipt_reference_max_1480")
    if kind=="consultation":
        part.update(state="answered",result="咨询答复 · "+result.strip())
    else:
        part.update(state="done",result="交付回执 · "+result.strip())
    return {"id":quote_id,"revision":revision,"parts":parts}

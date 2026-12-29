"""Index successful Codex station-to-station sends in the local chat history."""

import hashlib
import json
import logging
import os
import re
import sqlite3
from datetime import datetime

import native_presence
from service_common import Problem


CHUNK = 4 << 20
MAX_LINE = 64 << 10
MAX_USER_LINE = 2 << 20


def confirmed_send(line, source, bindings):
    if b'send_message_to_thread' not in line or b'McpToolCall' not in line:
        return None
    record = json.loads(line)
    payload = record.get("payload") if isinstance(record, dict) else None
    if not isinstance(payload, dict) or record.get("type") != "event_msg" or payload.get("type") != "item_completed" or payload.get("thread_id") != source:
        return None
    item = payload.get("item")
    if not isinstance(item, dict) or (item.get("type"), item.get("server"), item.get("tool"), item.get("status")) != (
            "McpToolCall", "codex_tui", "send_message_to_thread", "completed"):
        return None
    args, result = item.get("arguments"), item.get("result")
    if not isinstance(args, dict) or not isinstance(result, dict) or result.get("isError") is not False:
        return None
    target, body, call_id = args.get("threadId"), args.get("prompt"), item.get("id")
    if (not isinstance(target, str) or target == source or target not in bindings or source not in bindings
            or not isinstance(body, str) or not body.strip() or len(body.encode("utf-8")) > 1000
            or not isinstance(call_id, str) or not re.fullmatch(r"[A-Za-z0-9_.:-]{1,128}", call_id)):
        return None
    content = result.get("content")
    if not isinstance(content, list) or not any(isinstance(c, dict) and c.get("type") == "text" and
            json.loads(c.get("text", "null")) == {"threadId": target} for c in content):
        return None
    at = datetime.fromisoformat(record["timestamp"]).timestamp()
    sender, recipient = bindings[source], bindings[target]
    if at < max(sender["updated"], recipient["updated"]):
        return None
    message_id = "native-" + hashlib.sha256((source + "\0" + call_id).encode()).hexdigest()
    first_line = body.strip().splitlines()[0]
    brief = re.split(r"(?<=[。！？])", first_line, 1)[0]
    if len(brief) > 96:
        brief = brief[:95] + "…"
    return message_id, sender["actor_id"], recipient["actor_id"], recipient["project"], at, body, brief, call_id


def read_chunk(path, source, bindings, position):
    """Resume at a complete line. Discard large tool outputs without decoding them."""
    messages = []
    with path.open("rb") as stream:
        stat = os.fstat(stream.fileno())
        file_id = f"{stat.st_dev}:{stat.st_ino}"
        offset = position[1] if position and position[0] == file_id and position[1] <= stat.st_size else 0
        stream.seek(offset)
        while stream.tell() < min(offset + CHUNK, stat.st_size):
            start = stream.tell()
            line = stream.readline(MAX_LINE)
            oversized = len(line) == MAX_LINE
            while line and not line.endswith(b"\n") and stream.tell() < stat.st_size:
                line = stream.readline(MAX_LINE)
            if not line.endswith(b"\n"):
                stream.seek(start)
                break
            if not oversized:
                try:
                    row = confirmed_send(line, source, bindings)
                except (ValueError, TypeError, KeyError, OverflowError, RecursionError):
                    continue
                if row:
                    messages.append(row)
        return (file_id, stream.tell()), messages


def is_office_delivery(body, received_at, native, actor, office):
    header, _, rest = body.partition("\n")
    if header != "[Link direct message]":
        return False
    envelope, separator, _ = rest.partition("\n")
    if not separator:
        return False
    try:
        message = json.loads(envelope)
    except ValueError:
        return False
    receipt = message.get("receipt") if isinstance(message, dict) else None
    if not isinstance(receipt, dict) or message.get("target") != actor:
        return False
    key, challenge = receipt.get("id"), receipt.get("challenge")
    if (receipt.get("endpoint") != "/api/agent/v1/office/ack" or receipt.get("native_session_id") != native
            or not isinstance(key, str) or not re.fullmatch(r"[a-f0-9]{64}", key)
            or not isinstance(challenge, str) or not re.fullmatch(r"[A-Za-z0-9_-]{32}", challenge)):
        return False
    try:
        delivery = office.read(f"deliveries/{key}.json", {})
    except Problem:
        return False
    if not isinstance(delivery, dict):
        return False
    created = delivery.get("created")
    if type(created) not in (int, float):
        return False
    acknowledged = delivery.get("acknowledged")
    deadline = min(acknowledged, created + 600) if type(acknowledged) in (int, float) else created + 600
    return (delivery.get("id") == key and delivery.get("source") == message.get("source")
            and delivery.get("target") == actor and delivery.get("native_session_id") == native
            and delivery.get("challenge_hash") == hashlib.sha256(challenge.encode()).hexdigest()
            and created <= received_at <= deadline)


def confirmed_rotation(db, office, native, ref, body, received_at):
    """Match one original queue notice. A quoted copy is still a user input."""
    if not office or not body.startswith("[Link local rotation "):
        return False
    header, _, text = body.partition("\n")
    if not text.strip() or not re.fullmatch(r"\[Link local rotation [0-9a-f]{32}\]", header):
        return False
    target = hashlib.sha256(native.encode()).hexdigest()
    digest = hashlib.sha256(body.encode()).hexdigest()
    # Keep a compact reference for re-indexing after the rolling receipt changes.
    db.execute("""CREATE TABLE IF NOT EXISTS link_rotation_seen(
        target TEXT NOT NULL, digest TEXT NOT NULL, message_ref TEXT NOT NULL, PRIMARY KEY(target,digest))""")
    known = db.execute("SELECT message_ref FROM link_rotation_seen WHERE target=? AND digest=?",
                       (target, digest)).fetchone()
    if known:
        return known[0] == ref
    try:
        receipt = office.read(f"rotations/{target}.json", None)
    except (Problem, OSError, ValueError):
        return False
    if (not isinstance(receipt, dict) or type(receipt.get("version")) is not int
            or receipt["version"] != 1 or receipt.get("target") != target):
        return False
    entries = receipt.get("entries")
    if not isinstance(entries, list) or not 1 <= len(entries) <= 8:
        return False
    for item in entries:
        if not isinstance(item, dict) or item.get("sha256") != digest:
            continue
        created = item.get("created")
        ttl = 86400 if item.get("deferred") is True else 600
        if type(created) in (int, float) and created <= received_at <= created + ttl:
            break
    else:
        return False
    db.execute("INSERT OR IGNORE INTO link_rotation_seen VALUES(?,?,?)", (target, digest, ref))
    return db.execute("SELECT message_ref FROM link_rotation_seen WHERE target=? AND digest=?",
                      (target, digest)).fetchone()[0] == ref


def collect_user_inputs(db, path, native, station, office):
    """Index original user texts separately from chat, preserving their immutable message IDs."""
    from shared_office import store_quote, track_quote
    position=db.execute("SELECT file_id,offset FROM user_input_offsets WHERE native=?",(native,)).fetchone()
    with path.open("rb") as stream:
        stat=os.fstat(stream.fileno())
        file_id=f"{stat.st_dev}:{stat.st_ino}"
        offset=position[1] if position and position[0]==file_id and position[1]<=stat.st_size else 0
        if offset==stat.st_size:
            return
        stream.seek(offset)
        while stream.tell()<min(stat.st_size,offset+CHUNK):
            start=stream.tell()
            line=stream.readline(MAX_LINE)
            user=b'"response_item"' in line[:160] and b'"role":"user"' in line[:420]
            oversized=False
            tail=line
            while tail and not tail.endswith(b"\n") and stream.tell()<stat.st_size:
                tail=stream.readline(1<<20)
                if user and not oversized:
                    if len(line)+len(tail)<=MAX_USER_LINE:
                        line+=tail
                    else:
                        oversized=True
            if not tail.endswith(b"\n"):
                stream.seek(start)
                break
            if not user or oversized:
                continue
            try:
                record=json.loads(line)
                if not isinstance(record,dict):
                    continue
                p=record.get("payload")
                if not isinstance(p,dict):
                    continue
                meta=p.get("internal_chat_message_metadata_passthrough")
                kinds=meta.get("content_item_kinds") if isinstance(meta,dict) else None
                if not isinstance(kinds,list) or p.get("role")!="user" or "user.text" not in kinds:
                    continue
                ts=record.get("timestamp")
                if not isinstance(ts,str):
                    continue
                received_at = datetime.fromisoformat(ts).timestamp()
                content=p.get("content")
                if not isinstance(content,list):
                    continue
                chunks=[x["text"] for x in content if isinstance(x,dict) and x.get("type")=="input_text" and isinstance(x.get("text"),str)]
            except (ValueError,TypeError,KeyError,AttributeError,OverflowError,RecursionError):
                continue
            if received_at < station["updated"]:
                continue
            # An image attachment also carries synthetic opening/closing tags. The original stays in its session.
            if "user.image" in kinds:
                chunks=[s for s in chunks if not s.startswith("<image name=") and s!="</image>"]
            body="\n".join(chunks); ref=p.get("id")
            if not isinstance(ref,str) or not body.strip() or not ref or body.startswith(("<codex_delegation>","<environment_context>","Another language model started to solve this problem and produced a summary")):
                continue
            if (station["project"] == "os" and kinds == ["user.text"] and len(content) == 1
                    and confirmed_rotation(db, office, native, ref, body, received_at)):
                continue
            if is_office_delivery(body, received_at, native, station["actor_id"], office):
                continue
            prior=db.execute("SELECT id FROM link_user_quotes WHERE source_session=? AND message_ref=?",(native,ref)).fetchone()
            ident=prior[0] if prior else "quote-"+hashlib.sha256(json.dumps([native,ref],ensure_ascii=False).encode()).hexdigest()[:32]
            if not prior:
                store_quote(db,{"id":ident,"project":station["project"],"source_session":native,"message_ref":ref,"text":body},native,ref)
            track_quote(db,ident,station["actor_id"],body)
        db.execute("INSERT OR REPLACE INTO user_input_offsets VALUES(?,?,?)",(native,file_id,stream.tell()))


def collect(switch):
    app = switch.office.app
    access = app.agent_access
    with access.store.db() as control:
        rows = control.execute("""SELECT b.* FROM agent_station_bindings b WHERE EXISTS
            (SELECT 1 FROM agent_credentials c WHERE c.actor_id=b.actor_id AND c.revoked=0)""").fetchall()
        roster = access.roster_members(control) if app.duty_roster else None
    with switch.db() as db:
        seats = {r["id"]: r for r in db.execute("""SELECT s.id,s.actor_id,coalesce(d.project,s.project) project
            FROM seats s JOIN actors a ON a.id=s.actor_id AND a.revoked=0
            LEFT JOIN project_domains d ON d.leader=s.actor_id
            LEFT JOIN station_identity i ON i.actor=s.actor_id WHERE coalesce(i.host,'codex')='codex'
            AND s.desired_state NOT IN ('removed','retired','archived')""")}
        positions = {r["native"]: (r["file_id"], r["offset"]) for r in db.execute("SELECT * FROM native_chat_offsets")}
    bindings = {}
    for row in rows:
        seat = seats.get(row["seat_id"])
        native = row["native_session_id"]
        if (seat and seat["actor_id"] == row["actor_id"] and native_presence.ID.fullmatch(native) and
                (roster is None or row["actor_id"] in roster)):
            bindings[native] = {**dict(row), "project": seat["project"]}
    for native in bindings:
        path, host = native_presence.locate(native)
        if host != "codex" or path is None:
            continue
        try:
            with switch.db() as db:
                collect_user_inputs(db,path,native,bindings[native],switch.office)
            position, messages = read_chunk(path, native, bindings, positions.get(native))
        except (OSError, sqlite3.Error, ValueError, TypeError, KeyError, Problem) as error:
            logging.getLogger(__name__).warning("Station chat collect failed for %s (%s)", native, type(error).__name__)
            continue
        if position == positions.get(native):
            continue
        with switch.db() as db:
            db.execute("BEGIN IMMEDIATE")
            db.executemany("""INSERT OR IGNORE INTO station_chat_deliveries
                (id,source,target,project,created,body,brief,request_id) VALUES(?,?,?,?,?,?,?,?)""", messages)
            db.execute("INSERT OR REPLACE INTO native_chat_offsets(native,file_id,offset) VALUES(?,?,?)", (native,*position))


def monitor(switch):
    stop = switch.office.app.stop
    while not stop.is_set():
        try:
            collect(switch)
        except (OSError, sqlite3.Error, ValueError, TypeError, KeyError, Problem) as error:
            logging.getLogger(__name__).warning("Station chat index unavailable (%s)", type(error).__name__)
        stop.wait(2)

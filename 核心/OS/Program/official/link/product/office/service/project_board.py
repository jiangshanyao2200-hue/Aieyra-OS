"""Project-local shared notices, diagnostic history and cooperative file reservations."""
from contextlib import closing, contextmanager
import hashlib
import json
from pathlib import Path
import re
import sqlite3
import time
import unicodedata

from service_common import Problem
from station_channel import observed_time
from build_queue import build_queue

CATEGORIES = ("connection", "delivery", "status", "layout", "conflict", "other")
WRITES = ("share", "begin", "finish", "issue", "note", "resolve")
SCHEMA = """
CREATE TABLE IF NOT EXISTS events(
 seq INTEGER PRIMARY KEY AUTOINCREMENT, actor TEXT NOT NULL, request_id TEXT NOT NULL,
 fingerprint TEXT NOT NULL, action TEXT NOT NULL, ref INTEGER, data TEXT NOT NULL,
 UNIQUE(actor,request_id));
CREATE INDEX IF NOT EXISTS events_by_ref ON events(ref,action);
CREATE INDEX IF NOT EXISTS events_by_action ON events(action,seq);
CREATE TABLE IF NOT EXISTS cursors(actor TEXT PRIMARY KEY, seen INTEGER NOT NULL, offered INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS observations(id INTEGER PRIMARY KEY, since REAL NOT NULL, sampled REAL NOT NULL, data TEXT NOT NULL);
"""


def require(ok, code, status=400):
    if not ok:
        raise Problem(code, "共享区请求未完成，请核对项目、范围和原记录。", status)


def normalize(value):
    require(isinstance(value, str) and 0 < len(value) <= 500, "board_path_invalid")
    value = unicodedata.normalize("NFC", value).replace("\\","/").rstrip("/")
    parts = value.split("/")
    require(all(p and p == p.strip() and not p.endswith(".") and
                not re.search(r'[\x00-\x1f:*?"<>|]', p) for p in parts), "board_path_invalid")
    return value


def overlaps(a, b):
    left, right = a.casefold()+"/", b.casefold()+"/"
    return a=="*" or b=="*" or left.startswith(right) or right.startswith(left)


def replay_advice(queue,actor,claims):
    # Only the member editing an affected path gets a targeted advisory.
    paths=[path for row in claims if row["actor"]==actor for path in row["paths"]]
    if not paths:
        return []
    advice=[]
    for run in queue.get("recent",[]):
        detail=run.get("observation") or {}
        if detail.get("phase")!="expired":
            continue
        for change in detail.get("changes",[]):
            if any(overlaps(path,change["file"]) for path in paths):
                advice.append({"file":change["file"],"scenes":change["scenes"],"seq":run["seq"]})
    return advice


def task_paths(task):
    # A formal task may reserve the whole project with the existing "*" scope.
    return [unicodedata.normalize("NFC", p).replace("\\","/").rstrip("/")
            for p in task.get("write_paths") or [task.get("scope") or "*"]]


def task_claims(view):
    names = {s["actor_id"]:s["name"] for s in view["stations"]}
    for task in view.get("tasks",[]):
        if task.get("status") in ("doing","blocked"):
            owner = task.get("owner") or task.get("assignee")
            yield {"task":task["id"], "key":"TASK-"+task["id"], "status":task["status"],
                   "actor":owner, "name":names.get(owner,"工单"),
                   "paths":task_paths(task), "at":task.get("updated"), "brief":task.get("title","")}


def facts(s):
    channel = s.get("channel") or {}
    mode = channel.get("receive_mode")
    return {"actor":s["actor_id"], "name":s["name"], "connected":bool(s.get("connected")),
            "state":s.get("runtime_state") or "unknown", "source":s.get("observed_source"),
            **({"binding_invalid":True} if s.get("binding_invalid") else {}),
            "last_seen":s.get("last_seen"), "reported":bool(s.get("work_report_current")),
            "receive_mode":mode, "inbound":s.get("inbound"), "transport":s.get("transport"),
            "communication":s.get("communication"),"first_send":s.get("first_send"),
            "receipt":s.get("receipt"),"expected_until":s.get("expected_until"),
            "reported_at":s.get("reported_at"), "joined":s.get("joined")}


def select_station(stations, target):
    by_id = [s for s in stations if s["actor_id"] == target]
    matches = by_id or [s for s in stations if s["name"] == target]
    require(len(matches)==1, "board_target_missing_or_ambiguous", 409)
    return matches[0]


def roster(stations, claims=()):
    # Compare every open ticket by owner, independent of display ordering.
    # A report about other work cannot disclose its task id or brief here.
    assigned = {}
    for claim in claims:
        assigned.setdefault(claim["actor"], set()).add(claim["task"])
    rows = []
    for s in stations:
        row = facts(s)
        if row.get("binding_invalid"):
            row.update(connected=False, reported=False, state="stale")
        else:
            work = s.get("last_work_report") or {}
            # An explicit work estimate keeps a card readable after a quiet
            # heartbeat. It must not extend the agent's running status.
            at = observed_time(work.get("at"))
            until = observed_time(work.get("expected_until"))
            pending = (row["connected"] and row["state"] == "deferred"
                       and row.get("transport") == "connected" and work.get("summary")
                       and abs(at - observed_time(row.get("reported_at"))) < .001
                       and until == observed_time(row.get("expected_until"))
                       and 0 < at <= time.time() < until <= at + 14400)
            if not pending and not (row["reported"] and row["state"] in ("running", "waiting_user")):
                rows.append(row)
                continue
            task = work.get("task")
            owned = assigned.get(row["actor"], set())
            if task and task not in owned:
                row.update(reported=False, state="deferred")
                if owned:
                    row["other_assignment"] = True
            else:
                if task:
                    row["reported_task"] = task
                if pending:
                    row["pending_work"] = True
                if work.get("public_title"):
                    row["agenda_title"] = work["public_title"][:120]
                if not pending:
                    row["brief"] = (work.get("public_title") or work.get("summary") or "")[:240]
        rows.append(row)
    return rows


def keyed(seq, row):
    kind = {"begin":"SCOPE","issue":"ISSUE"}.get(row["action"],"BOARD")
    item = {"seq":seq, "key":f"{kind}-{seq}", **row}
    if row.get("ref"):
        item["parent"]=("SCOPE-" if row["action"]=="finish" else "ISSUE-")+str(row["ref"])
    return item


def decode(row):
    return keyed(row[0],json.loads(row[1]))


def claim_groups(claims):
    # Group by explicit reference only. Legacy free-text "#12" can refer to
    # two different ledgers. Collapse those batches by member without guessing.
    groups={}
    for c in claims:
        origin=c.get("origin") or ("TASK-"+c["task"] if c.get("task") else None)
        group=groups.setdefault((c["actor"],origin),
            {"actor":c["actor"],"name":c["name"],"origin":origin,"refs":[],"paths":[],"briefs":[],"scopes":[]})
        key=c.get("key") or origin
        group["refs"].append(key)
        # Aggregated paths and deduplicated briefs cannot identify which
        # reservation to release. Keep each original reference with its paths.
        group["scopes"].append({"key":key,"paths":c["paths"],"brief":c["brief"],
                                **({"status":c["status"]} if "status" in c else {})})
        group["paths"].extend(p for p in c["paths"] if p not in group["paths"])
        if c["brief"] not in group["briefs"]:
            group["briefs"].append(c["brief"])
    return list(groups.values())


def active(db, kind):
    closed = "finish" if kind=="begin" else "resolve"
    if kind=="issue":
        # The latest follow-up may already have left the recent page.
        rows = db.execute("""SELECT e.seq,e.data,n.seq,n.data FROM events e
            LEFT JOIN events n ON n.seq=(SELECT max(seq) FROM events WHERE ref=e.seq AND action='note')
            WHERE e.action='issue' AND NOT EXISTS
            (SELECT 1 FROM events WHERE ref=e.seq AND action='resolve') ORDER BY e.seq""")
        result = []
        for row in rows:
            issue = decode(row)
            if row[2] is not None:
                issue["latest_note"] = decode(row[2:])
            result.append(issue)
        return result
    rows = db.execute("""SELECT seq,data FROM events e WHERE action=? AND NOT EXISTS
        (SELECT 1 FROM events WHERE ref=e.seq AND action=?) ORDER BY seq""", (kind, closed))
    return [decode(r) for r in rows]


def number(value):
    require(type(value) is int and 0 <= value < 2**63, "board_cursor_invalid")
    return value


def observe(folder, seats, deliveries, now):
    # Passive, bounded samples. There are no native identifiers, message
    # bodies, briefs or delivery IDs in this table. No reads are acknowledged.
    states = {s["actor_id"]:s["runtime_state"] for s in seats}
    waiting = {}
    for row in deliveries:
        target = row["target"]
        if (target in states and row["source"] in states and row["source"] != target
                and not row.get("acknowledged_at") and 60 <= now-row["sent_at"] <= 600):
            waiting[target] = waiting.get(target,0)+1
    data = json.dumps({"states":states,"awaiting":waiting},sort_keys=True)
    with transaction(folder) as db:
        old = db.execute("SELECT id,sampled,data FROM observations ORDER BY id DESC LIMIT 1").fetchone()
        if old and 0 <= now-old[1] < 20:
            return
        if old and old[2]==data and 0 <= now-old[1] < 90:
            db.execute("UPDATE observations SET sampled=?,since=max(since,?) WHERE id=?",(now,now-86400,old[0]))
        else:
            db.execute("INSERT INTO observations(since,sampled,data) VALUES(?,?,?)",(now,now,data))
        db.execute("""DELETE FROM observations WHERE sampled<? OR id<=(
            SELECT id FROM observations ORDER BY id DESC LIMIT 1 OFFSET 512)""",(now-86400,))


def trends(db, view, result):
    now = time.time()
    last = db.execute("SELECT sampled,data FROM observations ORDER BY id DESC LIMIT 1").fetchone()
    fresh = bool(last and 0 <= now-last[0] < 90)
    pending = json.loads(last[1])["awaiting"] if fresh else {}
    covered = {c["actor"] for c in result["claims"]+result["task_claims"]}
    members = {s["actor_id"] for s in view["stations"]}
    changes = []
    newer = None
    for since,sampled,data in db.execute("SELECT since,sampled,data FROM observations WHERE sampled>? ORDER BY id DESC LIMIT 64",(now-86400,)):
        current = json.loads(data)["states"]
        if newer and 0 <= newer[0]-sampled < 90:
            for actor,state in newer[1].items():
                if actor in members and state!=current.get(actor):
                    changes.append({"actor":actor,"from":current.get(actor),"to":state,"at":newer[0]})
            if len(changes)>=12:
                break
        newer = (since,current)
    return {"sampled":last[0] if last else None,"current":fresh,
            "changes":changes[:12],"awaiting_ack":{k:v for k,v in pending.items() if k in members},
            "unscoped":[s["actor_id"] for s in view["stations"] if s["runtime_state"]=="running" and s["actor_id"] not in covered]}


def snapshot(db, actor, params, preview=False):
    limit = number(params.get("limit", 30))
    require(1 <= limit <= 100, "board_limit_invalid")
    cursor = db.execute("SELECT seen,offered FROM cursors WHERE actor=?", (actor,)).fetchone() or (0,0)
    seen, offered = cursor
    last = db.execute("SELECT coalesce(max(seq),0) FROM events").fetchone()[0]
    if "through" in params:
        through = number(params["through"])
        require(through <= offered and through <= last, "board_read_before_ack", 409)
        seen = max(seen, through)
    after = max(0, last-limit) if preview else number(params.get("after", seen))
    require(after <= last, "board_cursor_ahead", 409)
    rows = [decode(r) for r in db.execute("SELECT seq,data FROM events WHERE seq>? ORDER BY seq LIMIT ?", (after,limit))]
    end = rows[-1]["seq"] if rows else after
    # Preview and jumps do not clear gaps. Only a contiguous read is confirmable.
    if not preview and (after <= offered or "through" in params):
        if after <= offered:
            offered = max(offered,end)
        db.execute("INSERT OR REPLACE INTO cursors VALUES(?,?,?)", (actor,seen,offered))
    return {"events":rows, "next":end, "latest":last, "more":end<last, "seen":seen,
            "unread":last-seen, "claims":active(db,"begin"), "issues":active(db,"issue")}


def recovery(db, actor, view, snapshot):
    # A preview must never offer or acknowledge a gap. Recovery starts at the
    # last contiguous acknowledgement even if the most recent page is empty.
    seen=snapshot["seen"]
    previous=db.execute("SELECT data FROM events WHERE seq=?",(seen,)).fetchone()
    member=next(s for s in view["stations"] if s["actor_id"]==actor)
    since=json.loads(previous[0])["at"] if previous else member.get("joined")
    # Resolve the reservation even if the opening event was on an older page
    # or a leader released it on behalf of a subsequently renamed station.
    source="""SELECT e.seq,e.data,b.actor,json_extract(b.data,'$.name')
            FROM events e LEFT JOIN events b
              ON e.action='finish' AND b.seq=e.ref AND b.action='begin'
            WHERE e.seq>? AND e.actor!=?"""

    def handoff(row):
        event=decode(row)
        event.update(owner=row[2],owner_name=row[3])
        return {k:event.get(k) for k in ("key","parent","actor","name","owner","owner_name",
                                         "paths","brief","origin")}

    rows=db.execute(source+" ORDER BY e.seq LIMIT 51",(seen,actor)).fetchall()
    events=[decode(r) for r in rows[:50]]
    changed=[handoff(r) for r,e in zip(rows,events) if e["action"]=="finish"]
    # Keep the first contiguous page intact. The indexed tail is a preview
    # only, never an offer to advance the reader past the intervening events.
    recent=list(reversed(changed[-3:]))
    if len(rows)>50:
        recent=[handoff(r) for r in db.execute(
            source+" AND e.action='finish' ORDER BY e.seq DESC LIMIT 3",(seen,actor))]
    existing=snapshot["claims"]+snapshot["task_claims"]
    owned=[c for c in existing if c["actor"]==actor]
    others=[c for c in existing if c["actor"]!=actor]
    return {"after":seen,"since":since,"more":len(rows)>50,"handed_off":changed,
            "handed_off_recent":recent,
            "notices":[{k:e[k] for k in ("key","name","action","brief")} for e in events[:50]
                       if e["action"] in ("resolve","issue","share","note")],
            "occupied":claim_groups(others),"mine":claim_groups(owned),
            "check_before_writing":bool(others or changed or len(rows)>50)}


def publish(db, view, value):
    actor, action = view["self"], value["action"]
    names = {s["actor_id"]:s["name"] for s in view["stations"]}
    rid, brief = value.get("request_id"), value.get("brief")
    require(isinstance(rid,str) and re.fullmatch(r"[\w.:-]{1,100}",rid), "board_request_id_required")
    require(isinstance(brief,str) and 0<len(brief.strip())<=240 and not re.search(r"[\x00-\x1f]",brief), "board_brief_invalid")
    fields = {"begin":{"paths","origin"}, "finish":{"ref"}, "issue":{"target","category"}, "note":{"ref"}, "resolve":{"ref"}}
    require(set(value) <= {"action","request_id","brief"}|fields.get(action,set()), "board_field_invalid")
    intent = hashlib.sha256(json.dumps(value,sort_keys=True).encode()).hexdigest()
    prior = db.execute("SELECT seq,data,fingerprint FROM events WHERE actor=? AND request_id=?", (actor,rid)).fetchone()
    if prior:
        require(prior[2]==intent, "board_request_conflict",409)
        reply = {"event":decode(prior), "replayed":True}
        if action=="begin":
            reply["acquired"] = not db.execute("SELECT 1 FROM events WHERE ref=? AND action='finish'",(prior[0],)).fetchone()
            if not reply["acquired"]:
                reply["error"] = "board_record_closed_or_missing"
        return reply
    row = {"actor":actor, "name":names.get(actor,"用户"), "action":action, "at":time.time(), "brief":brief.strip()}
    if action=="begin":
        if "origin" in value:
            require(isinstance(value["origin"],str) and re.fullmatch(r"MSG-[1-9][0-9]{0,17}|TASK-[\w.:-]{1,128}",value["origin"]),
                    "board_origin_invalid")
            row["origin"]=value["origin"]
        paths = value.get("paths")
        require(isinstance(paths,list) and 1<=len(paths)<=32, "board_paths_required")
        row["paths"] = list(dict.fromkeys(normalize(p) for p in paths))
        held = active(db,"begin")
        held.extend(c for c in task_claims(view) if c["actor"]!=actor)
        conflicts = []
        for claim in held:
            for path in claim["paths"]:
                if any(overlaps(p,path) for p in row["paths"]):
                    conflicts.append({k:claim[k] for k in ("key","seq","task","status","actor","name","paths") if k in claim})
                    break
        if conflicts:
            return {"error":"board_scope_conflict", "conflicts":conflicts, "acquired":False}
    if action in ("finish","note","resolve"):
        ref = row["ref"] = number(value.get("ref"))
        kind = "begin" if action=="finish" else "issue"
        parent = next((r for r in active(db,kind) if r["seq"]==ref),None)
        require(parent, "board_record_closed_or_missing",409)
        if action!="note":
            permitted = {parent["actor"], (view.get("leader") or {}).get("actor_id")}
            if action=="resolve":
                permitted.add(parent["diagnostic"]["actor"])
            require(actor in permitted, "board_owner_required",403)
        if action=="finish":
            row["paths"] = parent["paths"]
            if parent.get("origin"):
                row["origin"]=parent["origin"]
    if action=="issue":
        row["category"] = value.get("category","other")
        require(row["category"] in CATEGORIES, "board_category_invalid")
        row["diagnostic"] = facts(select_station(view["stations"],value.get("target") or actor))
    result = db.execute("INSERT INTO events(actor,request_id,fingerprint,action,ref,data) VALUES(?,?,?,?,?,?)",
        (actor,rid,intent,action,row.get("ref"),json.dumps(row,ensure_ascii=False)))
    return {"event":keyed(result.lastrowid,row), "replayed":False, **({"acquired":True} if action=="begin" else {})}


@contextmanager
def transaction(folder, readonly=False):
    folder = Path(folder)
    path = folder/"station-board.sqlite3"
    require(folder.is_absolute() and path.resolve()==path and
            (not path.exists() or path.is_file() and path.stat().st_nlink==1), "board_location_invalid")
    try:
        with closing(sqlite3.connect(path,timeout=5)) as db:
            db.executescript(SCHEMA)
            with db:
                db.execute("BEGIN" if readonly else "BEGIN IMMEDIATE")
                yield db
    except (sqlite3.Error,OSError) as exc:
        raise Problem("board_unavailable","共享区暂时不可用，请保留原请求编号重试。",503) from exc


@contextmanager
def check_task_claim(folder, actor, task):
    # Hold the project writer lock through the formal claim. Conversely a
    # reservation re-reads the task table only after acquiring this same lock.
    with transaction(folder) as db:
        paths = task_paths(task)
        for claim in active(db,"begin"):
            if claim["actor"] != actor and any(overlaps(a,b) for a in paths for b in claim["paths"]):
                raise Problem("board_scope_conflict","其他工位已经认领该范围，请先同步项目共享区。",409)
        yield


# AI-CHAIN: link.sharing -> link.canvas | 同项目按序补读、认领、异步跟进和交接 | link | link.sharing
def board(view, value, *, current_tasks=None):
    # Identity and storage location come from office/awareness. Never persist
    # station snapshots or private communication in the project ledger.
    actor, action = view["self"], value.get("action","sync")
    require(actor=="owner" or any(s["actor_id"]==actor for s in view["stations"]), "board_member_required",403)
    require(action in (*WRITES,"sync","preview","diagnose","lookup"), "board_action_invalid")
    with transaction(view["shared_folder"], action in ("preview","diagnose","lookup")) as db:
        if action=="lookup":
            key=value.get("ref")
            require(isinstance(key,str) and re.fullmatch(r"(?:ISSUE|SCOPE|BOARD)-[1-9][0-9]{0,17}",key),
                    "typed_board_reference_required")
            seq=int(key.split("-")[1])
            record=db.execute("SELECT seq,data FROM events WHERE seq=?",(seq,)).fetchone()
            require(record and decode(record)["key"]==key,"board_reference_missing",404)
            return {"project":view["project"],"event":decode(record),"related":[decode(r) for r in db.execute(
                "SELECT seq,data FROM events WHERE ref=? ORDER BY seq DESC LIMIT 30",(seq,))]}
        if action in WRITES:
            if action=="begin" and current_tasks:
                view = {**view,"tasks":current_tasks(view["project"])}
            result = publish(db,view,value)
        elif action=="diagnose":
            target = value.get("target")
            rows = [select_station(view["stations"],target)] if target else view["stations"]
            result = {"stations":[facts(s) for s in rows], "issues":active(db,"issue"),
                      "claims":active(db,"begin")}
        else:
            result = snapshot(db,actor,value,preview=action=="preview")
        if action not in WRITES:
            from project_plans import summary
            result["plans"]=summary(db,view)
            result["task_claims"] = list(task_claims(view))
            if action != "diagnose":
                result["stations"] = roster(view["stations"], result["task_claims"])
                # The service applies both permissions after the ledger lock.
                # A shared-folder reader cannot opt anyone in.
                if view["project"] == "os":
                    result["development"] = []
            result["groups"] = claim_groups(result["claims"]+result["task_claims"])
            if actor!="owner" and "seen" in result:
                result["recovery"]=recovery(db,actor,view,result)
            result["observation"] = trends(db,view,result)
    # A delayed queue read must never hold the project writer lock.
    if action not in WRITES:
        queue = build_queue(view)
        if queue is not None:
            result["build_queue"] = queue
            advice=replay_advice(queue,actor,result["claims"]+result["task_claims"])
            if advice:
                result["replay_advice"]=advice
    return {"project":view["project"],**result}

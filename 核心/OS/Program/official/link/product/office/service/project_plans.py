"""Versioned station plans in the existing per-project Link board.

The SQLite revision is authoritative. Markdown is a reproducible, atomic export.
Only quote IDs selected for this project are resolved, never whole conversations.
"""
# AI-CHAIN: link.sharing -> link.canvas | 工位按版本补读计划并反馈实际调整 | link | link.sharing
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
import time

from build_queue import build_queue
from project_board import active, normalize, overlaps, publish, require, task_claims, transaction


def schema(db):
    db.execute("""CREATE TABLE IF NOT EXISTS plans(
        name TEXT, version INTEGER, actor TEXT, request TEXT, intent TEXT, document TEXT,
        PRIMARY KEY(name,version), UNIQUE(actor,request))""")
    db.execute("""CREATE TABLE IF NOT EXISTS plan_reads(
        name TEXT, version INTEGER, actor TEXT, opened REAL, reply TEXT, replied REAL,
        PRIMARY KEY(name,version,actor))""")
    db.execute("""CREATE TABLE IF NOT EXISTS plan_handoffs(
        batch TEXT PRIMARY KEY, intent TEXT, result TEXT, restored_by TEXT)""")


def check_id(name):
    require(isinstance(name,str) and re.fullmatch(r"[a-z][a-z0-9_-]{0,63}", name),
            "plan_id_invalid")
    return name


def line(value, limit=240):
    require(isinstance(value,str) and 0<len(value.strip())<=limit
            and not re.search(r"[\x00-\x1f]",value), "plan_field_invalid")
    return value.strip()


def latest(db, name, version=None):
    row=db.execute("SELECT document FROM plans WHERE name=? AND (? IS NULL OR version=?) "
                   "ORDER BY version DESC LIMIT 1",(name,version,version)).fetchone()
    return json.loads(row[0]) if row else None


def coverage(entries, actor, linked):
    # A claim only establishes who is working. Never guess which user words
    # are relevant, or turn the current station brief into a quotation.
    missing=[{"ref":ref,"station":c.get("name"),"mine":c["actor"]==actor,
              "brief":c.get("brief","")[:160]} for ref,c in entries if ref not in linked]
    missing.sort(key=lambda c:not c["mine"])
    return {"missing":len(missing),"mine":sum(c["mine"] for c in missing),"items":missing[:32]}


def delivery(view, members, items, entries, gaps, issues):
    # A reservation is work in progress, not a conflict. Compare independent
    # writers using the same directory and wildcard rules as claim admission.
    pairs=0
    conflicts=[]
    for i,(ref,left) in enumerate(entries):
        for other,right in entries[:i]:
            if left["actor"] and left["actor"]==right["actor"]:
                continue
            hit=next(((a,b) for a in left["paths"] for b in right["paths"] if overlaps(a,b)),None)
            if hit:
                pairs+=1
                if len(conflicts)<32:
                    conflicts.append({"refs":[ref,other],"paths":list(hit)})
    awaiting=[{"key":p["key"],"version":p["version"],**recipient}
              for p in items for recipient in p.get("awaiting",[])]
    tasks=[*view.get("tasks",[]),*view.get("awaiting_self_report",[])]
    tasks={t["id"]:t for t in tasks}
    blocked_refs=["TASK-"+tid for tid,task in tasks.items() if task.get("status")=="blocked"]
    inactive=[ref for ref,c in entries if c["actor"] not in members]
    return {"stations":len(members),"scopes":sum(ref.startswith("SCOPE-") for ref,_ in entries),
            "tasks":len(tasks),"waiting_report":sum(t.get("status")=="delivered" for t in tasks.values()),
            "blocked_tasks":len(blocked_refs),"blocked_refs":blocked_refs[:32],
            "issues":len(issues),"unplanned":gaps["missing"],"unassigned":len(inactive),
            "unassigned_refs":inactive[:32],"conflict_count":pairs,"conflicts":conflicts,
            "pending":len(awaiting),"awaiting":awaiting[:32],
            "working":sum(p["state"]=="working" for p in items),
            "blocked":sum(p["state"]=="blocked" for p in items),
            "completed":sum(p["state"]=="completed" for p in items)}


def follow_counts(members, snapshot):
    # The office exposes public traffic counts. No participant's private
    # message references or proof are needed for project-level reconciliation.
    traffic={row.get("actor"):row.get("traffic") for row in snapshot.get("stations",[])}
    counts=dict(unread=0,awaiting_action=0,in_progress=0)
    items=[]
    for member in members:
        facts=traffic.get(member["actor_id"])
        if not isinstance(facts,dict) or any(type(facts.get(k)) is not int or facts[k]<0 for k in counts):
            return {"state":"unknown"}
        row={k:facts[k] for k in counts}
        if any(row.values()):
            items.append({"station":member["name"],**row})
        for k in counts:
            counts[k]+=row[k]
    return {"state":"observed",**counts,"items":items}


def check(view):
    # Never wait on the build queue while holding the project lock. An idle
    # queue does not certify a binary, even if its most recent replay passed.
    with transaction(view["shared_folder"],readonly=True) as db:
        plans=summary(db,view,limit=0)
    queue=build_queue(view) or {"state":"unknown","jobs":[]}
    recent=queue.get("recent") or []
    build=next((row for row in recent if row["kind"]=="build"),None)
    return {"project":view["project"],**plans["delivery"],"missing":plans["unplanned"]["items"],
            "queue":{"state":queue["state"],"jobs":len(queue["jobs"]),
                     "recent_build":{k:build.get(k) for k in ("seq","result","ended")} if build else None}}


def summary(db, view, limit=16, offset=0):
    # The board preview contains no user quotations or private session metadata.
    actor=view["self"]
    members={s["actor_id"]:s["name"] for s in view["stations"]}
    entries=[(c["key"],c) for c in active(db,"begin")]
    entries.extend(("TASK-"+c["task"],c) for c in task_claims(view))
    exists=db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='plans'").fetchone()
    rows=db.execute("""SELECT p.name,p.version,json_extract(p.document,'$.title'),
            json_extract(p.document,'$.owner'),json_extract(p.document,'$.state'),
            json_extract(p.document,'$.global'),p.actor,r.opened,r.reply,json_extract(p.document,'$.refs')
        FROM plans p JOIN (SELECT name,max(version) AS v FROM plans GROUP BY name) h
        ON h.name=p.name AND h.v=p.version
        LEFT JOIN plan_reads r ON r.name=p.name AND r.version=p.version AND r.actor=?
        ORDER BY p.rowid DESC""",(actor,)) if exists else ()
    items=[]
    linked=set()
    for name,version,title,owner,state,shared,author,opened,reply,refs in rows:
        linked.update(json.loads(refs or "[]"))
        pending=bool(shared and actor!=author and not reply and actor in members)
        items.append({"key":name,"version":version,"title":title,"owner":owner,
                      "station":members.get(owner),"state":state,"global":bool(shared),
                      "pending":pending,"opened":bool(opened),"mine":actor==owner})
        if shared:
            seen=dict(db.execute("SELECT actor,reply IS NOT NULL FROM plan_reads WHERE name=? AND version=?",
                                 (name,version)))
            recipients=[a for a in members if a!=author]
            waiting=[{"station":members[a],"opened":a in seen} for a in recipients if not seen.get(a)]
            items[-1].update(recipients=len(recipients),confirmed=len(recipients)-len(waiting),awaiting=waiting)
    items.sort(key=lambda row:(not row["pending"],not row["mine"]))
    page=items[offset:offset+limit]
    if actor=="owner":
        for item in page:
            doc=latest(db,item["key"])
            item.update({k:doc[k][:500] for k in ("work","criteria","evidence","next","document") if doc.get(k)})
    gaps=coverage(entries,actor,linked)
    return {"pending":sum(x["pending"] for x in items),"total":len(items),
            "items":page,"more":offset+limit<len(items),"unplanned":gaps,
            "delivery":delivery(view,members,items,entries,gaps,active(db,"issue"))}


def markdown(doc, names, replies):
    lines=["# "+doc["title"],"",f"第 {doc['version']} 版 · {names.get(doc['owner'],doc['owner'])} · "+
           {"working":"进行中","blocked":"受阻","completed":"已完成"}[doc["state"]],"",
           "## 用户原话",""]
    for q in doc["quotes"]:
        lines.extend([q["id"],""]+["> "+s for s in q["text"].split("\n")]+[""])
    lines.extend(["## 当前计划","",doc["work"],"","## 验收条件","",doc["criteria"],
                  "","## 验收证据","",doc["evidence"] or "待验证","","## 下一步","",
                  doc["next"] or "本项已完成",""])
    if doc.get("document"):
        lines.extend(["工程计划见 "+doc["document"],""])
    if doc.get("refs"):
        lines.extend(["关联工作 "+"、".join(doc["refs"]),""])
    lines.extend(["## 修订记录",""]+["- "+s for s in doc["changes"]]+[""])
    if doc["global"]:
        lines.extend(["## 本版工位反馈",""])
        for member,name in names.items():
            if member!=doc["author"]:
                lines.append("- "+name+"　"+replies.get(member,"待确认"))
    return "\n".join(lines)+"\n"


def export(folder, doc, text):
    folder=Path(folder)/"plans"
    require(folder.resolve()==folder, "plan_directory_invalid")
    folder.mkdir(exist_ok=True)
    target=folder/("plan-"+check_id(doc["key"])+".md")
    require(target.resolve()==target and not target.is_symlink(), "plan_path_invalid")
    tmp=None
    try:
        with tempfile.NamedTemporaryFile(mode="w",encoding="utf-8",dir=folder,delete=False) as f:
            tmp=Path(f.name)
            f.write(text)
        os.replace(tmp,target)
    finally:
        if tmp:
            tmp.unlink(missing_ok=True)
    return str(target)


def save(db,view,value,quotes):
    actor=view["self"]
    leader=(view.get("leader") or {}).get("actor_id")
    names={s["actor_id"]:s["name"] for s in view["stations"]}
    name=check_id(value.get("key"))
    rid=line(value.get("request_id"),100)
    require(re.fullmatch(r"[\w.:-]+",rid),"plan_request_invalid")
    intent=hashlib.sha256(json.dumps(value,sort_keys=True).encode()).hexdigest()
    old=db.execute("SELECT intent,document FROM plans WHERE actor=? AND request=?",(actor,rid)).fetchone()
    if old:
        require(old[0]==intent,"plan_request_conflict",409)
        return json.loads(old[1]),True
    last=latest(db,name)
    version=last["version"] if last else 0
    require(type(value.get("version")) is int and value["version"]==version,
            "plan_version_conflict",409)
    previous=last or {}
    owner=value.get("owner",previous.get("owner",actor))
    is_global=bool(value.get("global") or previous.get("global"))
    require(owner in names and (actor==leader or
            (not is_global and actor==owner==previous.get("owner",actor))),
            "plan_owner_required",403)
    doc={**previous,"key":name,"author":actor,"owner":owner,"version":version+1,
         "global":is_global,"updated":time.time()}
    for field in ("title","work","criteria","next","evidence","document","state"):
        if field in value:
            doc[field]=value[field]
    doc["title"]=line(doc.get("title"),100)
    doc["state"]=doc.get("state","working")
    require(doc["state"] in ("working","blocked","completed"),"plan_state_invalid")
    # Completing a plan supersedes its old next step. An explicitly supplied
    # nonempty next step still conflicts with completion.
    if doc["state"]=="completed" and "next" not in value:
        doc["next"]=""
    for field in ("work","criteria","next","evidence"):
        field_value=doc.setdefault(field,"")
        require(isinstance(field_value,str) and len(field_value)<=16000,"plan_field_invalid")
        if field in ("work","criteria") or (field=="next" and doc["state"]!="completed"):
            require(field_value.strip(),"plan_incomplete")
    if doc["state"]=="completed":
        require(value.get("evidence","").strip() and not doc["next"].strip(),"plan_evidence_required")
    if doc.get("document"):
        path=normalize(doc["document"])
        require(path.lower().endswith(".md"),"plan_document_invalid")
        doc["document"]=path
    refs=list(previous.get("refs",[]))
    for ref in value.get("refs",[]):
        require(isinstance(ref,str) and re.fullmatch(r"(?:SCOPE-[1-9][0-9]{0,17}|TASK-[\w.:-]{1,100})",ref),
                "plan_reference_invalid")
        if ref.startswith("SCOPE-"):
            row=db.execute("SELECT actor FROM events WHERE seq=? AND action='begin'",(int(ref[6:]),)).fetchone()
            require(row and row[0] in (actor,owner),"plan_scope_missing")
        else:
            require(any(t["id"]==ref[5:] and (t.get("owner") or t.get("assignee")) in (actor,owner)
                        for t in view.get("tasks",[])),"plan_task_missing")
        if ref not in refs:
            refs.append(ref)
    doc["refs"]=refs
    originals={q["id"]:q for q in previous.get("quotes",[])}
    for q in quotes:
        require(isinstance(q.get("text"),str) and q["text"].strip() and len(q["text"])<=16000,
                "plan_quote_invalid")
        originals[q["id"]]={"id":q["id"],"text":q["text"]}
    require(originals,"plan_user_quote_required")
    doc["quotes"]=list(originals.values())
    change=line(value.get("change"))
    doc["changes"]=previous.get("changes",[])+[f"第 {version+1} 版　{change}"]
    body=json.dumps(doc,ensure_ascii=False)
    require(len(body.encode())<=512*1024,"plan_too_long")
    db.execute("INSERT INTO plans VALUES(?,?,?,?,?,?)",(name,version+1,actor,rid,intent,body))
    notice=("全局变动" if is_global else "计划更新")+f" {name} v{version+1}　{change}"
    publish(db,view,{"action":"share","request_id":"plan-"+intent,"brief":notice[:240]})
    return doc,False


def handoff(view, action, value, names):
    """Move plan ownership together. Never change a native binding or a file lease."""
    actor=view["self"]
    require(actor==(view.get("leader") or {}).get("actor_id"),"plan_leader_required",403)
    batch=line(value.get("request_id"),80)
    require(re.fullmatch(r"[\w.:-]+",batch),"plan_request_invalid")
    change=line(value.get("change"),128)
    intent=hashlib.sha256(json.dumps([actor,action,value],sort_keys=True).encode()).hexdigest()
    with transaction(view["shared_folder"]) as db:
        schema(db)
        old=db.execute("SELECT intent,result FROM plan_handoffs WHERE batch=?",(batch,)).fetchone()
        if old:
            require(old[0]==intent,"plan_request_conflict",409)
            result=json.loads(old[1])
        else:
            rows=[]
            if action=="restore":
                require(not value.get("moves"),"plan_restore_invalid")
                source=line(value.get("batch"),80)
                record=db.execute("SELECT result,restored_by FROM plan_handoffs WHERE batch=?",(source,)).fetchone()
                require(record and not record[1] and json.loads(record[0])["action"]=="handoff",
                        "plan_handoff_unavailable",409)
                for item in json.loads(record[0])["moves"]:
                    key=item["key"]
                    doc=latest(db,key)
                    # A newer assignment, even away and back, invalidates the return.
                    changed=db.execute("""SELECT 1 FROM plans WHERE name=? AND version>=?
                        AND json_extract(document,'$.owner')<>? LIMIT 1""",
                        (key,item["version"],item["to"])).fetchone()
                    require(doc and not changed,"plan_owner_changed",409)
                    rows.append((doc,item["from"]))
                db.execute("UPDATE plan_handoffs SET restored_by=? WHERE batch=?",(batch,source))
            else:
                moves=value.get("moves")
                require(not value.get("batch") and isinstance(moves,list) and 1<=len(moves)<=64,"plan_moves_required")
                seen=set()
                for move in moves:
                    match=re.fullmatch(r"([a-z][a-z0-9_-]{0,63})@([1-9]\d{0,8})=([^\s=]{1,128})",move)
                    require(match,"plan_move_invalid")
                    key,revision,target=match.groups()
                    doc=latest(db,key)
                    require(doc and doc["version"]==int(revision),"plan_version_conflict",409)
                    require(key not in seen and doc["state"]!="completed","plan_move_invalid")
                    seen.add(key)
                    rows.append((doc,target))
            result={"batch":batch,"action":action,"moves":[]}
            for doc,target in rows:
                owner=doc["owner"]
                require(owner in names and target in names and target!=owner,"plan_owner_required")
                msg=("归还" if action=="restore" else "交接")+f" {names[owner]} → {names[target]}　{change}"
                update={"request_id":"move-"+hashlib.sha256((intent+doc["key"]).encode()).hexdigest(),
                        "key":doc["key"],"owner":target,"version":doc["version"],"change":msg[:240]}
                if doc["state"]=="completed":
                    update["evidence"]=doc["evidence"]
                saved,_=save(db,view,update,())
                result["moves"].append({"key":doc["key"],"version":saved["version"],"from":owner,"to":target})
            db.execute("INSERT INTO plan_handoffs VALUES(?,?,?,NULL)",(batch,intent,json.dumps(result)))
    # Export only committed owners. A retry repairs partial filesystem writes
    # without reverting further work or generating a second set of events.
    with transaction(view["shared_folder"]) as db:
        for item in result["moves"]:
            doc=latest(db,item["key"])
            replies=dict(db.execute("SELECT actor,reply FROM plan_reads WHERE name=? AND version=? AND reply IS NOT NULL",
                                    (doc["key"],doc["version"])))
            export(view["shared_folder"],doc,markdown(doc,names,replies))
    return {**result,"replayed":bool(old)}


def run(view, action, value, quotes=()):
    actor=view["self"]
    names={s["actor_id"]:s["name"] for s in view["stations"]}
    require(actor in names,"board_member_required",403)
    if action=="check":
        return check(view)
    if action in ("handoff","restore"):
        return handoff(view,action,value,names)
    with transaction(view["shared_folder"]) as db:
        schema(db)
        if action=="list":
            offset=value.get("offset",0)
            require(type(offset) is int and 0<=offset<=10**7,"plan_offset_invalid")
            return summary(db,view,50,offset)
        name=check_id(value.get("key"))
        version=value.get("version")
        require(version is None or type(version) is int and 0<=version<10**9,"plan_version_invalid")
        replayed=False
        if action=="save":
            doc,replayed=save(db,view,value,quotes)
        else:
            require(action in ("read","ack"),"plan_action_invalid")
            doc=latest(db,name,version)
            require(doc,"plan_missing",404)
        version=doc["version"]
        key=(name,version,actor)
        current=latest(db,name)["version"]==version
        if action=="read":
            db.execute("INSERT OR IGNORE INTO plan_reads VALUES(?,?,?,?,NULL,NULL)",(*key,time.time()))
        if action=="ack":
            require(value.get("version")==version and current,"plan_version_conflict",409)
            require(doc["global"] and doc["author"]!=actor,"plan_recipient_required")
            reply=line(value.get("adjustment"),600)
            seen=db.execute("SELECT reply FROM plan_reads WHERE name=? AND version=? AND actor=?",key).fetchone()
            require(seen,"plan_read_required",409)
            require(not seen[0] or seen[0]==reply,"plan_adjustment_conflict",409)
            if not seen[0]:
                db.execute("UPDATE plan_reads SET reply=?,replied=? WHERE name=? AND version=? AND actor=?",
                           (reply,time.time(),*key))
                publish(db,view,{"action":"share","request_id":f"adjust-{name}-{version}",
                                 "brief":f"已调整 {name} v{version}　{reply}"[:240]})
        replies={a:r for a,r in db.execute("SELECT actor,reply FROM plan_reads WHERE name=? AND version=? AND reply IS NOT NULL",
                                          (name,version))}
        text=markdown(doc,names,replies)
        result={"key":name,"version":version,"current":current,"replayed":replayed,
                "owner":doc["owner"],"state":doc["state"],"responses":replies}
        if current:
            result["path"]=export(view["shared_folder"],doc,text)
        if action=="read":
            result["markdown"]=text
        return result

"""Project communication facts derived from actual ledger entries and recipient receipts."""
from contextlib import closing
import re
import sqlite3
import time
from service_common import Problem

# AI-CHAIN: link.channel -> link.sharing | 仅本人签收算已读，接手与完成由收件人分别确认 | link | link.channel, link.sharing
SCHEMA = """
CREATE TABLE IF NOT EXISTS station_followups(
 original TEXT NOT NULL, sender TEXT NOT NULL, recipient TEXT NOT NULL,
 requested REAL NOT NULL, taken REAL, finished REAL, proof TEXT,
 PRIMARY KEY(original,sender,recipient));
CREATE TABLE IF NOT EXISTS station_recalls(
 original TEXT NOT NULL, sender TEXT NOT NULL, recipient TEXT NOT NULL,
 recalled REAL NOT NULL, reason TEXT NOT NULL,
 PRIMARY KEY(original,sender,recipient));
CREATE INDEX IF NOT EXISTS station_flow_mentions ON messages(created);
"""
# Notifications are just a doorbell for an existing mention. Never interpret
# that notification's receipt, or the sender's receipt, as the recipient reading it.
MESSAGES = """
SELECT 'MSG-'||m.seq AS reference, m.id AS original,m.sender AS sender,j.value AS recipient,
       m.created AS sent, r.read_at AS read_at, json_array_length(m.mentions) AS recipients
FROM messages m JOIN json_each(m.mentions) j
LEFT JOIN receipts r ON r.message_id=m.id AND r.actor_id=j.value
WHERE m.project='coordination' AND m.sender!=j.value
"""
DIRECT = """
SELECT 'DM-'||d.delivery_id AS reference,d.delivery_id AS original,d.source AS sender,
       d.target AS recipient,d.sent_at AS sent,d.acknowledged_at AS read_at,1 AS recipients
FROM office_delivery_index d
WHERE d.is_check=0 AND d.source!=d.target AND coalesce(d.priority,'')!='silent'
 AND d.task IS NULL AND coalesce(d.request_id,'') NOT GLOB 'mention-*'
 AND NOT EXISTS(SELECT 1 FROM inactive_office_deliveries i WHERE i.delivery_id=d.delivery_id)
"""
JOIN = """ LEFT JOIN station_followups f
 ON f.original=mail.original AND f.sender=mail.sender AND f.recipient=mail.recipient
 LEFT JOIN station_recalls c
 ON c.original=f.original AND c.sender=f.sender AND c.recipient=f.recipient """
FIELDS = "mail.*,f.requested,f.taken,f.finished,c.recalled"


def _need(ok, code, status=409):
    if not ok:
        raise Problem(code,"请核对消息编号、工位身份、签收与接手进度。",status)


def item(db, actor, ref):
    _need(isinstance(ref,str) and re.fullmatch(r"MSG-[1-9][0-9]{0,17}|DM-[a-f0-9]{64}",ref),
          "invalid_message_reference",400)
    select = MESSAGES+" AND m.seq=?" if ref.startswith("MSG-") else DIRECT+" AND d.delivery_id=?"
    key = int(ref[4:]) if ref.startswith("MSG-") else ref[3:]
    row=db.execute("SELECT "+FIELDS+",f.proof,c.reason FROM ("+select+") mail"+JOIN+
                   " WHERE mail.sender=? OR mail.recipient=?", (key,actor,actor)).fetchone()
    _need(row,"message_not_addressed_to_station",404)
    _need(row["recipients"]==1,"single_recipient_required")
    return dict(row)


def progress(row):
    state = ("recalled" if row["recalled"] else "completed" if row["finished"] else "taken" if row["taken"] else
             "read" if row["read_at"] else "inbox")
    return {**{k:v for k,v in dict(row).items() if k not in ("original","recipients") and v is not None},
            "state":state,"action_required":bool(row["requested"] and not row["finished"] and not row["recalled"])}


def advance(store, actor, ref, action, proof=None):
    """Advance a single-recipient request monotonically. Replays never reset it."""
    _need(action in ("show","request","take","complete","recall"),"invalid_message_transition",400)
    with store() as db:
        db.execute("BEGIN" if action=="show" else "BEGIN IMMEDIATE")
        row=item(db,actor,ref)
        keys=row["original"],row["sender"],row["recipient"]
        now=time.time()
        if action=="request":
            _need(actor==row["sender"],"sender_required",403)
            db.execute("INSERT OR IGNORE INTO station_followups(original,sender,recipient,requested) VALUES(?,?,?,?)",
                       (*keys,now))
        if action=="recall":
            # A sender taking work back does not sign for the recipient.
            # The original receipt and completion fields are never rewritten.
            _need(actor==row["sender"],"sender_required",403)
            _need(row["requested"],"message_is_informational")
            _need(not row["taken"] and not row["finished"],"message_already_taken")
            _need(isinstance(proof,str) and 0<len(proof.strip())<=240,"recall_reason_required",400)
            _need(not row["recalled"] or row["reason"]==proof.strip(),"recall_already_recorded")
            db.execute("INSERT OR IGNORE INTO station_recalls VALUES(?,?,?,?,?)",(*keys,now,proof.strip()))
        if action in ("take","complete"):
            _need(actor==row["recipient"],"recipient_required",403)
            _need(row["requested"],"message_is_informational")
            _need(not row["recalled"],"message_recalled")
            _need(row["read_at"],"read_message_before_taking")
            where=" WHERE original=? AND sender=? AND recipient=?"
            if action=="take":
                db.execute("UPDATE station_followups SET taken=coalesce(taken,?)"+where,(now,*keys))
            else:
                _need(row["taken"],"take_before_completion")
                _need(isinstance(proof,str) and 0<len(proof.strip())<=240,"completion_reference_required",400)
                _need(not row["finished"] or row["proof"]==proof.strip(),"completion_already_recorded")
                db.execute("UPDATE station_followups SET finished=coalesce(finished,?),proof=?"+where,
                           (now,proof.strip(),*keys))
        return progress(item(db,actor,ref))


def canvas_clearance(store, seats, root):
    """Only mark expired seats with no outstanding receipts or reserved files."""
    from shared_office import project_folder
    groups = {}
    for seat in seats:
        if (seat.get("actor_id") and seat.get("project") and not seat.get("connected")
                and (seat.get("runtime") or {}).get("session_state") == "expired"):
            groups.setdefault(seat["project"], []).append(seat)
    if not groups:
        return
    # Read in bulk. A failed or incomplete check must leave the desk visible.
    try:
        with store() as db:
            query = ("SELECT DISTINCT mail.recipient FROM (" + MESSAGES + " UNION ALL " + DIRECT
                     + ") mail" + JOIN + """ WHERE c.recalled IS NULL
                        AND (mail.read_at IS NULL OR (f.requested IS NOT NULL AND f.finished IS NULL))""")
            pending = {row[0] for row in db.execute(query)}
    except (sqlite3.Error, OSError, Problem):
        return
    for project, members in groups.items():
        try:
            folder = project_folder(root, project, create=False)
            path = folder / "station-board.sqlite3"
            if path.resolve() != path or not path.is_file() or path.stat().st_nlink != 1:
                continue
            with closing(sqlite3.connect(path.as_uri() + "?mode=ro", uri=True, timeout=0)) as db:
                busy = {row[0] for row in db.execute("""SELECT DISTINCT e.actor FROM events e
                    WHERE e.action='begin' AND NOT EXISTS
                    (SELECT 1 FROM events WHERE ref=e.seq AND action='finish')""")}
        except (sqlite3.Error, OSError, Problem):
            continue
        for seat in members:
            seat["canvas_clear"] = seat["actor_id"] not in pending and seat["actor_id"] not in busy


def summarize(store,view,result,*,binding=None):
    """Public board has counts only. Only participants get individual references."""
    actor=view["self"]
    stations={s["actor"]:s for s in result["stations"]}
    members={s["actor_id"] for s in view["stations"]}
    now=time.time()
    stats={a:dict(unread=0,awaiting_action=0,in_progress=0,sent_day=0,read_day=0,
                  last_sent=None,last_read=None,oldest_unread=None) for a in members}
    counts=dict(inbox=0,window_pending=0,binding_review=0,mention=0,read_action=0,unconfirmed=0)
    personal={"incoming":[],"outgoing":[],"pending_in":0,"pending_out":0,"recent_updates":[],
              "incoming_counts":counts}
    # Count unread originals regardless of handoff. Only the current recipient
    # can see which of those originals can actually be picked up here. Classify
    # in the same snapshot without returning any native id, version or challenge.
    route,delivery,params="'unconfirmed'","",()
    if (actor!="owner" and binding and binding.get("native_session_id")
            and type(binding.get("version")) is int and binding["version"]>0):
        route="""CASE WHEN coalesce(d.native,'')='' OR coalesce(d.binding_version,0)<=0 THEN 'unconfirmed'
                      WHEN d.native!=? OR d.binding_version!=? THEN 'binding_review'
                      WHEN d.pending=1 THEN 'inbox' WHEN d.pending=2 THEN 'window_pending'
                      ELSE 'unconfirmed' END"""
        delivery=""" LEFT JOIN office_delivery_index d ON d.delivery_id=mail.original
            AND mail.recipient=? AND mail.reference LIKE 'DM-%' AND mail.read_at IS NULL """
        params=(binding["native_session_id"],binding["version"],actor)
    with store() as db:
        query="SELECT "+FIELDS+","+route+" AS route FROM ("+MESSAGES+" UNION ALL "+DIRECT+") mail"+JOIN+delivery+"""
            WHERE mail.sent>=? OR mail.read_at IS NULL OR mail.read_at>=? OR f.finished>=? OR c.recalled>=?
              OR (f.requested IS NOT NULL AND f.finished IS NULL AND c.recalled IS NULL)
            ORDER BY mail.sent,mail.reference"""
        for row in db.execute(query,params+(now-86400,)*4):
            source,target=row["sender"],row["recipient"]
            sent,read=row["sent"],row["read_at"]
            if source in members and target in members:
                outbound,inbound=stats[source],stats[target]
                if sent>=now-86400:
                    outbound["sent_day"]+=1
                    outbound["last_sent"]=sent
                if read and read>=now-86400:
                    inbound["read_day"]+=1
                    inbound["last_read"]=max(read,inbound["last_read"] or 0)
                if not read:
                    inbound["unread"]+=1
                    inbound["oldest_unread"]=inbound["oldest_unread"] or sent
                elif row["requested"] and not row["finished"] and not row["recalled"]:
                    inbound["in_progress" if row["taken"] else "awaiting_action"]+=1
            if actor=="owner" or actor not in (source,target) or row["recipients"]!=1:
                continue
            row=dict(row)
            category=row.pop("route")
            if (row["recalled"] and row["recalled"]>=now-86400) or (
                    source==actor and read and (row["finished"] or row["taken"] or read)>=now-86400):
                personal["recent_updates"].append(progress(row))
            if read and (not row["requested"] or row["finished"] or row["recalled"]):
                continue
            incoming=target==actor
            personal["pending_in" if incoming else "pending_out"]+=1
            if incoming:
                category="read_action" if read else "mention" if row["reference"].startswith("MSG-") else category
                counts[category]+=1
                row["category"]=category
            entries=personal["incoming" if incoming else "outgoing"]
            if len(entries)<20:
                entries.append(progress(row))
    for who,s in stations.items():
        s["traffic"]=stats[who]
    if actor!="owner":
        personal["recent_updates"]=sorted(personal["recent_updates"],
            key=lambda r:r.get("recalled") or r.get("finished") or r.get("taken") or r["read_at"],reverse=True)[:10]
        result["followups"]=personal

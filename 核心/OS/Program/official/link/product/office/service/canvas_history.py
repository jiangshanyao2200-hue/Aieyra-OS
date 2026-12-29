"""Keep evidence for canvas edges in the same transaction that creates it."""

import math


def interactions(*sources):
    """Return the latest evidenced interaction for each unordered station pair."""
    latest = {}
    for rows in sources:
        for row in rows:
            # Work overlap and channel checks can be newer than an actual
            # exchange. Never let either compete for the pair's timestamp.
            if row.get("kind") not in ("定向消息", "群聊提及", "群聊回复", "handoff", "delivery"):
                continue
            source, target, at = row.get("source"), row.get("target"), row.get("at")
            if not source or not target or source == target:
                continue
            if type(at) not in (int, float) or not math.isfinite(at) or at <= 0:
                continue
            pair = (source, target) if source < target else (target, source)
            if pair not in latest or at > latest[pair]["at"]:
                latest[pair] = {**row, "interactionAt": at}
    return sorted(latest.values(), key=lambda row: row["at"], reverse=True)


def install(db):
    # The caller holds a write transaction. Concurrent clients see either the
    # complete migration (including the backfill) or none of it.
    if db.execute("SELECT 1 FROM sqlite_master WHERE name='canvas_history'").fetchone():
        return
    db.execute("""
        CREATE TABLE canvas_history(
            source TEXT, target TEXT, project TEXT, kind TEXT, reason TEXT NOT NULL, at REAL NOT NULL,
            PRIMARY KEY(source,target,project,kind))
    """)
    db.execute("""
        CREATE TABLE canvas_report(
            actor TEXT PRIMARY KEY, session TEXT NOT NULL, project TEXT NOT NULL,
            task TEXT NOT NULL, until REAL NOT NULL)
    """)
    db.execute("""
        CREATE VIEW canvas_current_work AS
        WITH tasks_open AS (
            SELECT * FROM tasks WHERE status IN ('planned','doing','blocked','delivered')
        ), participants(task,actor) AS (
            SELECT id,owner FROM tasks_open WHERE owner IS NOT NULL
            UNION SELECT id,assignee FROM tasks_open WHERE assignee IS NOT NULL
            UNION SELECT r.task,r.actor FROM canvas_report r JOIN tasks_open t
                ON t.id=r.task AND t.project=r.project WHERE r.until>unixepoch('subsec')
        ), work AS (
            SELECT t.id,t.title,t.scope,t.depends_on,t.project,p.actor FROM participants p
            JOIN tasks_open t ON t.id=p.task
        )
        SELECT a.id AS first_task,b.id AS second_task,a.actor AS source,b.actor AS target,a.project,
            CASE WHEN a.id=b.id THEN '共同任务 · '||a.title
                 WHEN b.id IN (SELECT value FROM json_each(a.depends_on))
                   OR a.id IN (SELECT value FROM json_each(b.depends_on))
                 THEN '任务依赖 · '||a.title||' / '||b.title
                 WHEN a.scope NOT IN ('','*') AND b.scope NOT IN ('','*') AND
                      (a.scope=b.scope OR instr(a.scope,b.scope||'/')=1 OR instr(b.scope,a.scope||'/')=1)
                 THEN '工作范围交集 · '||CASE WHEN length(a.scope)>=length(b.scope) THEN a.scope ELSE b.scope END
            END AS reason
        FROM work a JOIN work b ON a.project=b.project AND a.actor<b.actor
    """)
    db.execute("""
        CREATE VIEW canvas_message_links AS
        SELECT m.seq,m.sender AS source,j.value AS target,'群聊提及' AS reason,m.created AS at
            FROM messages m,json_each(m.mentions) j
        UNION ALL SELECT m.seq,m.sender,p.sender,'群聊回复',m.created
            FROM messages m JOIN messages p ON p.id=m.reply_to
        UNION ALL SELECT m.seq,m.sender,a.id,'定向消息',m.created FROM messages m
            JOIN actors a ON a.id=substr(m.body,6,instr(m.body,']'||char(10))-6)
            WHERE substr(m.body,1,5)='[发送给 ' AND instr(m.body,']'||char(10))>6
    """)

    save = "INSERT INTO canvas_history(source,target,project,kind,reason,at) "
    latest = """
        ON CONFLICT(source,target,project,kind) DO UPDATE SET reason=excluded.reason,at=excluded.at
        WHERE excluded.at>=canvas_history.at
    """
    work = save + """
        SELECT source,target,project,'work',reason,unixepoch('subsec') FROM canvas_current_work
        WHERE reason IS NOT NULL
    """
    message = save + """
        SELECT min(source,target),max(source,target),'',reason,reason,at FROM canvas_message_links
        WHERE source<>target
    """
    db.execute(work + latest)
    db.execute(message + latest)
    # A closed task with both workers recorded is direct evidence. Closed tasks
    # sharing a path alone cannot establish that the two assignments overlapped.
    db.execute(save + """
        SELECT min(owner,assignee),max(owner,assignee),project,'work','共同任务 · '||title,updated
        FROM tasks WHERE owner<>assignee
    """ + latest)

    def trigger(name, event, body):
        db.execute(f"CREATE TRIGGER {name} AFTER {event} BEGIN {body}; END")

    changed_task = work + " AND (first_task=NEW.id OR second_task=NEW.id)" + latest
    trigger("canvas_task_join", "INSERT ON tasks", changed_task)
    trigger("canvas_task_change", """
        UPDATE OF status,owner,assignee,depends_on,scope,project ON tasks
        WHEN (OLD.status,OLD.owner,OLD.assignee,OLD.depends_on,OLD.scope,OLD.project)
          IS NOT (NEW.status,NEW.owner,NEW.assignee,NEW.depends_on,NEW.scope,NEW.project)
    """, changed_task)
    trigger("canvas_task_handoff", "UPDATE OF assignee ON tasks WHEN OLD.assignee<>NEW.assignee", save + """
        SELECT min(OLD.assignee,NEW.assignee),max(OLD.assignee,NEW.assignee),NEW.project,
               'handoff','工单交接 · '||NEW.title,NEW.updated WHERE TRUE
    """ + latest)
    reported = work + " AND (source=NEW.actor OR target=NEW.actor) AND (first_task=NEW.task OR second_task=NEW.task)" + latest
    trigger("canvas_report_join", "INSERT ON canvas_report", reported)
    trigger("canvas_report_change", """
        UPDATE ON canvas_report WHEN OLD.task<>NEW.task OR OLD.project<>NEW.project
          OR OLD.until<=unixepoch('subsec') OR OLD.session<>NEW.session
    """, reported)
    trigger("canvas_message_contact", "INSERT ON messages", message + " AND seq=NEW.seq" + latest)


def sync_report(db, office_path, session_id):
    """Mirror only the current session's task and lease, without copying its text."""
    if not any(row[1] == "canvas_office" for row in db.execute("PRAGMA database_list")):
        db.execute("ATTACH DATABASE ? AS canvas_office", (str(office_path),))
    row = db.execute("""
        SELECT s.actor_id,s.id,c.project,w.task,min(s.lease_until,w.reported+180) AS until
        FROM agent_sessions s JOIN agent_work_reports w ON w.session_id=s.id
        JOIN agent_credentials c ON c.id=s.credential_id
        WHERE s.id=? AND s.state='connected' AND c.revoked=0 AND w.task<>''
          AND min(s.lease_until,w.reported+180)>unixepoch('subsec')
    """, (session_id,)).fetchone()
    if row:
        db.execute("""
            INSERT INTO canvas_office.canvas_report VALUES(?,?,?,?,?)
            ON CONFLICT(actor) DO UPDATE SET session=excluded.session,project=excluded.project,
                task=excluded.task,until=excluded.until
        """, tuple(row))
    else:
        db.execute("DELETE FROM canvas_office.canvas_report WHERE session=?", (session_id,))

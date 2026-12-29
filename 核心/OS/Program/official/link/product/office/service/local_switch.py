"""Durable per-recipient routing for the standalone office."""

from contextlib import nullcontext
import hashlib
import json
import math
import sqlite3
from pathlib import Path
import time
from threading import Event

from service_common import ID, Problem
from station_channel import observed_time
from coordination_core import task_policy
from coordination_core.core import Fault, ident, text


CHECKPOINT_FIELDS = ("scope", "work", "plan", "completed", "evidence", "remaining", "blocker", "next_step")


def project_leader_pair(registry, sender, target, source_project, target_project):
    grants = {g["actor_id"]: g for g in registry["governance"] if g["active"] and g["role"] == "leader"}
    return all(actor in grants and ("*" in grants[actor]["projects"] or project in grants[actor]["projects"])
               for actor, project in ((sender, source_project), (target, target_project)))


class LocalSwitch:
    def __init__(self, office):
        import station_flow
        self.office = office
        self.db = office.app.hub.client.store.db
        self.wake = Event()
        with self.db() as db:
            db.executescript(station_flow.SCHEMA)
            db.executescript("""
                CREATE TABLE IF NOT EXISTS switch_requests(
                  sender TEXT, request_id TEXT, fingerprint TEXT NOT NULL,
                  PRIMARY KEY(sender,request_id));
                CREATE TABLE IF NOT EXISTS switch_items(
                  id TEXT PRIMARY KEY, sender TEXT, request_id TEXT, target TEXT, project TEXT,
                  binding TEXT, body TEXT, state TEXT, reason TEXT, created REAL, updated REAL);
                CREATE INDEX IF NOT EXISTS switch_pending ON switch_items(state,created);
                CREATE INDEX IF NOT EXISTS switch_request ON switch_items(sender,request_id);
                CREATE TABLE IF NOT EXISTS station_identity(
                  actor TEXT PRIMARY KEY, engineer TEXT, host TEXT);
                CREATE TABLE IF NOT EXISTS station_task_activity(
                  seq INTEGER PRIMARY KEY, session TEXT NOT NULL, event TEXT NOT NULL, task TEXT NOT NULL,
                  summary TEXT NOT NULL, at REAL NOT NULL, UNIQUE(session,event));
                CREATE INDEX IF NOT EXISTS station_task_activity_latest ON station_task_activity(session,seq);
                CREATE INDEX IF NOT EXISTS station_task_activity_task ON station_task_activity(task,at DESC,seq DESC);
                CREATE TABLE IF NOT EXISTS station_link_test(
                  actor TEXT PRIMARY KEY, binding TEXT, revision TEXT, delivery TEXT, state TEXT, reason TEXT);
                CREATE TABLE IF NOT EXISTS station_channels(
                  actor TEXT PRIMARY KEY, binding TEXT NOT NULL, client TEXT NOT NULL, mode TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS switch_contact(
                  sender TEXT,target TEXT,at REAL,PRIMARY KEY(sender,target));
                CREATE TABLE IF NOT EXISTS task_publications(
                  sender TEXT, request_id TEXT, task_id TEXT NOT NULL UNIQUE REFERENCES tasks(id),
                  item_id TEXT NOT NULL, context TEXT NOT NULL, PRIMARY KEY(sender,request_id));
                CREATE INDEX IF NOT EXISTS task_publication_item ON task_publications(item_id);
                CREATE TABLE IF NOT EXISTS task_report_notices(
                    id TEXT PRIMARY KEY, task TEXT NOT NULL, actor TEXT NOT NULL, credential TEXT NOT NULL,
                    body TEXT NOT NULL, brief TEXT NOT NULL, priority TEXT NOT NULL, next_try REAL NOT NULL,
                    sequence INTEGER NOT NULL, notice TEXT, error TEXT);
                CREATE INDEX IF NOT EXISTS task_report_pending ON task_report_notices(next_try,sequence) WHERE notice IS NULL;
                CREATE TABLE IF NOT EXISTS task_verifiers(
                    task TEXT NOT NULL REFERENCES tasks(id), actor TEXT NOT NULL, finished INTEGER NOT NULL DEFAULT 0,
                    PRIMARY KEY(actor,task));
                CREATE TABLE IF NOT EXISTS task_checkpoints(
                    task TEXT NOT NULL REFERENCES tasks(id), version INTEGER NOT NULL, actor TEXT NOT NULL,
                    request_id TEXT NOT NULL, document TEXT NOT NULL, updated REAL NOT NULL,
                    PRIMARY KEY(task,version), UNIQUE(task,actor,request_id));
                CREATE TABLE IF NOT EXISTS switch_migrations(name TEXT PRIMARY KEY);
                CREATE TABLE IF NOT EXISTS station_chat_order(
                    seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE);
                CREATE TABLE IF NOT EXISTS station_chat_deliveries(
                    id TEXT PRIMARY KEY, source TEXT NOT NULL, target TEXT NOT NULL, project TEXT,
                    created REAL NOT NULL, body TEXT, brief TEXT, request_id TEXT);
                CREATE INDEX IF NOT EXISTS station_chat_recipient ON station_chat_deliveries(target,created);
                CREATE TABLE IF NOT EXISTS native_chat_offsets(
                    native TEXT PRIMARY KEY, file_id TEXT NOT NULL, offset INTEGER NOT NULL);
                CREATE TABLE IF NOT EXISTS office_delivery_index(
                    delivery_id TEXT PRIMARY KEY, source TEXT NOT NULL, target TEXT NOT NULL,
                    sent_at REAL NOT NULL, accepted_at REAL, presented_at REAL, acknowledged_at REAL, brief TEXT,
                    last_event REAL NOT NULL, native TEXT, binding_version INTEGER, pending INTEGER NOT NULL,
                    priority TEXT, is_check INTEGER NOT NULL, stamp INTEGER NOT NULL);
                CREATE INDEX IF NOT EXISTS office_delivery_recent ON office_delivery_index(last_event)
                    WHERE is_check=0;
                CREATE INDEX IF NOT EXISTS office_delivery_inbox ON office_delivery_index(target,native,binding_version)
                    WHERE pending=1;
            """)
            db.execute("BEGIN IMMEDIATE")
            if "request_id" not in {r["name"] for r in db.execute("PRAGMA table_info(office_delivery_index)")}:
                db.execute("ALTER TABLE office_delivery_index ADD COLUMN request_id TEXT")
                db.execute("ALTER TABLE office_delivery_index ADD COLUMN task TEXT")
                # Rebuild from original receipts, including supplements written by earlier releases.
                db.execute("UPDATE office_delivery_index SET stamp=-1")
            db.execute("CREATE INDEX IF NOT EXISTS office_delivery_task ON office_delivery_index(task) WHERE task IS NOT NULL")
            db.execute("CREATE INDEX IF NOT EXISTS office_delivery_request ON office_delivery_index(source,request_id)")
            if not db.execute("SELECT 1 FROM switch_migrations WHERE name='unread-window'").fetchone():
                db.execute("""UPDATE office_delivery_index SET stamp=-1 WHERE accepted_at IS NOT NULL
                    AND acknowledged_at IS NULL AND pending=0 AND is_check=0""")
                db.execute("INSERT INTO switch_migrations(name) VALUES('unread-window')")
            db.execute("CREATE INDEX IF NOT EXISTS office_window_expiry ON office_delivery_index(sent_at) WHERE pending=2")
            # Published assignments from older offices carry only the route request ID.
            db.execute("""CREATE VIEW IF NOT EXISTS inactive_office_deliveries AS
                SELECT d.delivery_id FROM office_delivery_index d JOIN tasks t ON t.id=d.task
                WHERE t.status IN ('cancelled','superseded')
                UNION ALL
                SELECT d.delivery_id FROM office_delivery_index d JOIN task_publications p
                    ON d.source=p.sender AND d.request_id='route-'||p.item_id JOIN tasks t ON t.id=p.task_id
                WHERE t.status NOT IN ('planned','doing','blocked') OR t.assignee IS NOT d.target""")
            db.execute("CREATE INDEX IF NOT EXISTS task_report_by_task ON task_report_notices(task)")
            if "brief" not in {r["name"] for r in db.execute("PRAGMA table_info(switch_requests)")}:
                db.execute("ALTER TABLE switch_requests ADD COLUMN brief TEXT")
            if "target_binding" not in {
                r["name"] for r in db.execute("PRAGMA table_info(switch_items)")
            }:
                db.execute("ALTER TABLE switch_items ADD COLUMN target_binding TEXT")
            if "priority" not in {r["name"] for r in db.execute("PRAGMA table_info(switch_items)")}:
                db.execute("ALTER TABLE switch_items ADD COLUMN priority TEXT")
            db.execute("""CREATE INDEX IF NOT EXISTS switch_pending_priority ON switch_items(
                CASE priority WHEN 'urgent' THEN 0 WHEN 'normal' THEN 2 WHEN 'silent' THEN 3 ELSE 1 END,created)
                WHERE state='queued'""")
            if not db.execute("SELECT 1 FROM sqlite_master WHERE name='switch_peer_contact'").fetchone():
                db.execute("CREATE TABLE switch_peer_contact(sender TEXT,target TEXT,at REAL,PRIMARY KEY(sender,target))")
                for file in (office.root / "deliveries").glob("*.json"):
                    try:
                        row = office.read("deliveries/" + file.name, {})
                    except Problem:
                        continue
                    if (isinstance(row, dict) and row.get("check") and row.get("state") == "acknowledged" and row.get("acknowledged")
                            and row.get("source") and row.get("target") and row["source"] != row["target"]):
                        db.execute("INSERT INTO switch_peer_contact VALUES(?,?,?) ON CONFLICT(sender,target) "
                                   "DO UPDATE SET at=max(at,excluded.at)", (row["source"],row["target"],row["acknowledged"]))
            self.migrate_queue(db)
            if not db.execute("SELECT 1 FROM switch_migrations WHERE name='station-chat'").fetchone():
                db.execute("UPDATE office_delivery_index SET stamp=-1")
            self.reconcile_deliveries(db)
            # Expire stale/self internal health probes so is_check=1 rows never linger as pending=1.
            if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='actors'").fetchone():
                db.execute("""UPDATE office_delivery_index SET pending=0
                    WHERE is_check=1 AND pending!=0 AND (source=target OR sent_at<? OR EXISTS(
                        SELECT 1 FROM actors a WHERE a.id=office_delivery_index.target AND a.revoked=1))""",
                    (time.time() - 600,))
            else:
                db.execute("""UPDATE office_delivery_index SET pending=0
                    WHERE is_check=1 AND pending!=0 AND (source=target OR sent_at<?)""",
                    (time.time() - 600,))
            db.execute("""INSERT OR IGNORE INTO station_chat_order(id) SELECT id FROM (
                SELECT id,created FROM messages UNION ALL SELECT id,created FROM station_chat_deliveries)
                ORDER BY created,id""")
            db.execute("INSERT OR IGNORE INTO switch_migrations VALUES('station-chat')")
            db.execute("""CREATE TRIGGER IF NOT EXISTS station_chat_message AFTER INSERT ON messages BEGIN
                INSERT OR IGNORE INTO station_chat_order(id) VALUES(NEW.id); END""")
            db.execute("""CREATE TRIGGER IF NOT EXISTS station_chat_delivery AFTER INSERT ON station_chat_deliveries BEGIN
                INSERT OR IGNORE INTO station_chat_order(id) VALUES(NEW.id); END""")
            # A process lost after invoking a host may already have delivered.
            db.execute(
                "UPDATE switch_items SET state='unknown',reason='interrupted_during_delivery',body=NULL WHERE state='routing'"
            )

    def reconcile_deliveries(self, db):
        # JSON is the receipt ledger. Reconcile interrupted writes and pre-index versions once at startup.
        known = dict(db.execute("SELECT delivery_id,stamp FROM office_delivery_index"))
        for file in (self.office.root / "deliveries").glob("*.json"):
            stamp = file.stat().st_mtime_ns
            previous = known.pop(file.stem,None)
            if previous == stamp:
                continue
            try:
                row = self.office.read("deliveries/" + file.name, {})
            except Problem:
                row = {}
            if previous is not None:
                db.execute("DELETE FROM office_delivery_index WHERE delivery_id=?", (file.stem,))
            if isinstance(row,dict) and row.get("id") == file.stem:
                self.index_delivery(row, stamp, db)
        db.executemany("DELETE FROM office_delivery_index WHERE delivery_id=?", ((key,) for key in known))

    def index_delivery(self, row, stamp, db=None):
        def timestamp(key):
            value = row.get(key)
            return value if type(value) in (int,float) and value > 0 and math.isfinite(value) else None

        sent = timestamp("created")
        if not sent or not row.get("source") or not row.get("target"):
            return
        # Older inbox receipts retain their last presentation; older direct receipts have no acceptance timestamp.
        accepted = timestamp("accepted_at")
        presented = timestamp("first_presented") or timestamp("presented")
        ack = timestamp("acknowledged") if row.get("state") == "acknowledged" else None
        is_check = bool(row.get("check") or row.get("status_check"))
        pending = row.get("delivery_mode") == "station_inbox" and row.get("state") in ("awaiting_read","presented")
        # 1 is visible in the inbox. 2 waits for a real receipt from a window.
        if (row.get("state") in ("submitting","accepted") and not row.get("status_check")
                and (row.get("message_body") or row.get("window_body"))):
            pending = 2
        if is_check and (row["source"] == row["target"] or sent < time.time() - 600):
            pending = 0
        with (nullcontext(db) if db is not None else self.db()) as conn:
            if is_check and pending == 1:
                conn.execute("""UPDATE office_delivery_index SET pending=0
                    WHERE target=? AND is_check=1 AND pending=1 AND delivery_id!=? AND sent_at<=?""",
                    (row["target"], row["id"], sent))
            conn.execute("""INSERT OR REPLACE INTO office_delivery_index
                (delivery_id,source,target,sent_at,accepted_at,presented_at,acknowledged_at,brief,last_event,
                 native,binding_version,pending,priority,is_check,stamp,request_id,task) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (row["id"],row["source"],row["target"],sent,accepted,presented,ack,row.get("brief"),max(sent,accepted or 0,presented or 0,ack or 0),
                 row.get("native_session_id"),row.get("binding_version"),pending,row.get("priority"),
                 is_check,stamp,row.get("request_id"),row.get("task")))
            if not (row.get("check") or row.get("status_check") or row.get("priority")=="silent" or
                    row["source"]==row["target"] or row.get("state") in ("failed","submitting")):
                body = row.get("message_body") or row.get("inbox_body") or row.get("ledger_body")
                conn.execute("""INSERT INTO station_chat_deliveries VALUES(?,?,?,?,?,?,?,?)
                    ON CONFLICT(id) DO UPDATE SET body=coalesce(excluded.body,body),brief=coalesce(excluded.brief,brief)""",
                    (row["id"],row["source"],row["target"],row.get("project"),sent,body,row.get("brief"),row.get("request_id")))

    def task_deliveries(self, task):
        with self.db() as db:
            if not db.execute("SELECT 1 FROM tasks WHERE id=?", (task,)).fetchone():
                raise Problem("task_missing", "未找到工单。", 404)
            rows = db.execute("""WITH events(kind,delivery_id) AS (
                SELECT 'dispatch',d.delivery_id FROM task_publications p JOIN office_delivery_index d
                    ON d.source=p.sender AND d.request_id='route-'||p.item_id WHERE p.task_id=?
                UNION ALL SELECT 'supplement',delivery_id FROM office_delivery_index WHERE task=?
                UNION ALL SELECT 'report',d.delivery_id FROM task_report_notices n JOIN office_delivery_index d
                    ON d.source=n.actor AND d.request_id=n.notice WHERE n.task=?
                ) SELECT e.kind,d.delivery_id,d.source,d.target,d.brief,d.sent_at,d.accepted_at,d.presented_at,d.acknowledged_at
                FROM events e JOIN office_delivery_index d USING(delivery_id)
                WHERE d.is_check=0 AND coalesce(d.priority,'')!='silent' ORDER BY d.sent_at,d.delivery_id""",
                (task,task,task))
            return {"deliveries":[dict(row) for row in rows]}

    def canvas_deliveries(self):
        now = time.time()
        with self.db() as db:
            rows = db.execute("""SELECT delivery_id,source,target,sent_at,accepted_at,presented_at,acknowledged_at,brief
                FROM office_delivery_index WHERE is_check=0 AND coalesce(priority,'')!='silent' AND last_event>? AND last_event<=?
                ORDER BY last_event,delivery_id""", (now-600,now))
            return {"deliveries":[dict(row) for row in rows], "as_of":now}

    def inbox(self, actor, binding):
        address = (actor,binding["native_session_id"],binding.get("version"),time.time()-600)
        where = """ FROM office_delivery_index d WHERE pending=1 AND target=? AND native=? AND binding_version=?
                    AND NOT (d.is_check=1 AND (d.source=d.target OR d.sent_at<?))
                    AND NOT EXISTS (SELECT 1 FROM inactive_office_deliveries i WHERE i.delivery_id=d.delivery_id)"""
        with self.db() as db:
            db.execute("BEGIN")
            # An older recovery request may predate the channel declaration.
            # Hide only that probe, without acknowledging it or hiding mail.
            if self.channel(actor, binding, db):
                where += " AND NOT (d.is_check=1 AND d.source='owner' AND coalesce(d.request_id,'') GLOB 'recover-*')"
            counts = {"urgent":0, "normal":0, "legacy":0}
            for priority,n in db.execute("SELECT priority,count(*)" + where + " GROUP BY priority", address):
                counts[priority or "legacy"] = n
            keys = [row[0] for row in db.execute("SELECT delivery_id" + where +
                " ORDER BY CASE priority WHEN 'urgent' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END,sent_at,delivery_id LIMIT 100",
                address)]
            return keys,sum(counts.values()),counts

    def last_station_probe(self, actor, native, version):
        with self.db() as db:
            row = db.execute("""SELECT delivery_id AS id,sent_at AS at,acknowledged_at AS received
                FROM office_delivery_index WHERE source='owner' AND target=? AND native=? AND binding_version=?
                    AND is_check=1 AND request_id GLOB 'recover-*' AND (pending=1 OR acknowledged_at IS NOT NULL)
                ORDER BY sent_at DESC LIMIT 1""", (actor, native, version)).fetchone()
        return dict(row) if row else None

    @staticmethod
    def require_current_delivery(db, key):
        if db.execute("SELECT 1 FROM inactive_office_deliveries WHERE delivery_id=?", (key,)).fetchone():
            raise Problem("task_delivery_inactive", "这份工单投递已失效。", 409)

    def migrate_queue(self, db):
        migration = "control-to-office"
        if db.execute("SELECT 1 FROM switch_migrations WHERE name=?", (migration,)).fetchone():
            return
        # Both stores are under the office instance lock during startup. Preserve the old tables for recovery.
        tables = ("switch_requests", "switch_items", "station_identity", "station_link_test",
                  "switch_contact", "switch_peer_contact")
        with self.office.app.store.db() as legacy:
            for table in tables:
                fields = [row["name"] for row in legacy.execute(f"PRAGMA table_info({table})")]
                if not fields:
                    continue
                columns = ",".join(fields)
                placeholders = ",".join("?" for _ in fields)
                db.executemany(f"INSERT OR IGNORE INTO {table}({columns}) VALUES({placeholders})",
                               legacy.execute(f"SELECT {columns} FROM {table}"))
        db.execute("INSERT INTO switch_migrations VALUES(?)", (migration,))

    def record_contact(self, row):
        if row.get("status_check"):
            return
        check = row.get("check", False)
        if row["source"] != row["target"] and (not check or row.get("state") == "acknowledged"):
            table = "switch_peer_contact" if check else "switch_contact"
            with self.db() as db:
                db.execute(
                    f"INSERT INTO {table} VALUES(?,?,?) ON CONFLICT(sender,target) DO UPDATE SET at=max(at,excluded.at)",
                    (
                        row["source"],
                        row["target"],
                        row.get("acknowledged") or row["created"],
                    ),
                )

    def channels(self, db=None, actor=None):
        # Resolve per binding, including earlier generic registrations without
        # an adapter. Never inherit a predecessor's preference on handoff.
        sql = """SELECT t.actor,t.binding,t.revision,t.state,i.engineer,c.client,c.mode
                 FROM station_link_test t JOIN station_identity i ON i.actor=t.actor
                 LEFT JOIN station_channels c ON c.actor=t.actor AND c.binding=t.binding
                 WHERE i.host='generic'"""
        if actor is not None:
            sql += " AND t.actor=?"
        result = {}
        with (nullcontext(db) if db is not None else self.db()) as conn:
            for row in conn.execute(sql, (actor,) if actor is not None else ()):
                mode, client = row["mode"], row["client"]
                if not mode and not row["revision"] and row["state"] == "needs_adapter":
                    client = {"antigravity":"agy","agy":"agy","gemini":"gemini"}.get(
                        (row["engineer"] or "").strip().lower(), "generic")
                    mode = "turn_end" if client == "agy" else "manual"
                if mode not in ("manual", "turn_end", "send_only"):
                    continue
                stamp = json.loads(row["binding"])
                key = (row["actor"], stamp["native_session_id"], stamp["version"])
                result[key] = {"client":client or "generic", "receive_mode":mode}
        return result

    def channel(self, actor, binding, db=None):
        return self.channels(db, actor).get((actor, binding.get("native_session_id"), binding.get("version")))

    def codex_mailbox(self, actor, binding, db=None):
        """A Codex inbox belongs to its tested native binding even without a live transport."""
        with (nullcontext(db) if db is not None else self.db()) as conn:
            row = conn.execute("""SELECT t.binding FROM station_link_test t
                JOIN station_identity i ON i.actor=t.actor WHERE t.actor=? AND i.host='codex'""",
                               (actor,)).fetchone()
        return bool(row and json.loads(row["binding"]) == binding_stamp(binding))

    # AI-CHAIN: link.channel -> link.adapter | 按当前工位、窗口绑定和模块版本核对发送及自收回执 | link | link.channel
    def verified_window(self, actor, binding, module, db=None):
        """Only a receipt from this adapter version and binding permits window delivery."""
        if not module or self.office.app.foreground_only:
            return False
        with (nullcontext(db) if db is not None else self.db()) as conn:
            test=conn.execute("SELECT * FROM station_link_test WHERE actor=?",(actor,)).fetchone()
        if (not test or not test["delivery"] or test["state"]=="degraded" or
                json.loads(test["binding"])!=binding_stamp(binding) or test["revision"]!=module["revision"]):
            return False
        verified=self.office.read("verified/"+actor+".json",{})
        if (verified.get("self")!=test["delivery"] or verified.get("revision")!=module["revision"] or
                verified.get("native_session_id")!=binding.get("native_session_id") or
                verified.get("binding_version")!=binding.get("version")):
            return False
        delivery=self.office.read("deliveries/"+test["delivery"]+".json",{})
        return (delivery.get("state")=="acknowledged" and delivery.get("source")==actor and
                delivery.get("target")==actor and delivery.get("delivery_mode")!="station_inbox")

    def degrade_window(self, actor, binding, revision, reason, sent, db=None):
        with (nullcontext(db) if db is not None else self.db()) as conn:
            conn.execute("""UPDATE station_link_test SET state='degraded',reason=?
                WHERE actor=? AND binding=? AND revision=? AND delivery IN
                (SELECT delivery_id FROM office_delivery_index WHERE delivery_id=station_link_test.delivery AND sent_at<=?)""",
                (reason,actor,json.dumps(binding_stamp(binding),sort_keys=True),revision,sent))

    def recover_unread(self, now):
        """An adapter's acceptance alone cannot prove that the agent read the packet."""
        with self.db() as db:
            keys = [r[0] for r in db.execute("""SELECT delivery_id FROM office_delivery_index d
                WHERE pending=2 AND sent_at<? AND NOT EXISTS
                (SELECT 1 FROM inactive_office_deliveries i WHERE i.delivery_id=d.delivery_id)
                ORDER BY sent_at LIMIT 48""", (now-600,))]
        for key in keys:
            with self.office.lock, self.db() as db:
                db.execute("BEGIN IMMEDIATE")
                row = self.office.read("deliveries/"+key+".json", {})
                body = row.get("message_body") or row.get("window_body")
                if (not body or row.get("state") not in ("accepted","submitting") or
                        now-row["created"]<=600 or row.get("status_check")):
                    continue
                self.require_current_delivery(db,key)
                row.update(state="awaiting_read",delivery_mode="station_inbox",inbox_body=body,reason="receipt_expired")
                row.pop("challenge_hash",None)
                row.pop("window_body",None)
                if not row["check"]:
                    self.degrade_window(row["target"],dict(native_session_id=row["native_session_id"],
                        version=row["binding_version"]),row["revision"],row["reason"],row["created"],db)
                self.office.save_delivery(row,db)

    def self_test(self, peer, binding, value):
        actor = peer["actor_id"]
        registry = self.office.app.registry()
        visible = [
            {"id": s["id"], "actor_id": s["actor_id"], "name": s["name"]}
            for s in registry["seats"]
            if s.get("membership_state") == "active" and s["project"] == peer["project"]
        ]
        module = self.office.module(actor)
        stamp = json.dumps(binding_stamp(binding), sort_keys=True)
        revision = module["revision"] if module else ""
        state, reason, delivery = "needs_adapter", "adapter_missing_or_invalid", None
        engineer = value.get("engineer")
        host = value.get("host")
        if (
            engineer is not None
            and (
                not isinstance(engineer, str)
                or not 1 <= len(engineer.strip()) <= 80
                or any(ord(c) < 32 for c in engineer)
            )
        ) or host not in (None, "codex", "claude", "cursor", "os", "generic"):
            raise Problem("invalid_station_identity", "工程师名称或宿主无效。")
        mode, client = value.get("receive_mode"), value.get("client")
        if mode is not None or client is not None:
            if (host != "generic" or mode not in (None, "auto", "turn_end", "manual", "send_only")
                    or client not in (None, "generic", "agy", "gemini", "api")):
                raise Problem("invalid_station_channel", "工位接收方式无效。")
        existing = self.channel(actor, binding) if host == "generic" else None
        previous = existing or {}
        if not client and host == "generic" and engineer:
            client = {"antigravity":"agy","agy":"agy","gemini":"gemini"}.get(engineer.strip().lower())
        client = client or previous.get("client", "generic")
        if mode is None:
            mode = previous.get("receive_mode") if previous.get("client")==client else None
            if not mode and host == "generic" and not module:
                mode = "turn_end" if client == "agy" else "manual"
        if mode == "auto":
            mode = None if module else ("turn_end" if client == "agy" else "manual")
        manual=bool(mode or not module or self.office.app.foreground_only)
        codex = host == "codex"
        # Updating station metadata never needs a delivery. In particular,
        # don't replace a verified receipt on a reconnect of the same window.
        registration = value.get("register_only") is True
        if registration:
            state, reason = "not_requested", None
        elif codex and manual:
            state = "adapter_required"
            reason = "foreground_only" if self.office.app.foreground_only else "adapter_missing_or_invalid"
        elif self.office.app.local_link:
            # The same join reuses the same message. Changing route or explicitly
            # asking to retest creates a new challenge without fabricating a read.
            request = (
                "self-"
                + hashlib.sha256((actor + stamp + revision + ("-inbox" if manual else "")).encode()).hexdigest()
            )
            attempt = value.get("request_id")
            if attempt is not None:
                if not isinstance(attempt, str) or not ID.fullmatch(attempt):
                    raise Problem("invalid_request_id", "自检需要有效请求编号。")
                request = attempt
            try:
                receipt = self.office.send(
                    peer,
                    binding,
                    {
                        "request_id": request,
                        "target": actor,
                        "body": "Link 自收测试。读到此消息后，用本人工位提交随消息到达的回执。",
                    },
                    True, self_probe="inbox" if manual else "window",
                )
                state, reason, delivery = (
                    receipt["state"],
                    receipt["reason"],
                    receipt["id"],
                )
            except Problem as error:
                state, reason = "failed", error.code
        with self.db() as db:
            if mode:
                db.execute("INSERT OR REPLACE INTO station_channels VALUES(?,?,?,?)", (actor,stamp,client,mode))
            elif host:
                db.execute("DELETE FROM station_channels WHERE actor=?", (actor,))
            if not registration:
                previous=db.execute("SELECT delivery,state,reason FROM station_link_test WHERE actor=?",(actor,)).fetchone()
                if previous and previous["delivery"]==delivery and previous["state"]=="degraded":
                    state,reason="degraded",previous["reason"]
                db.execute(
                    "INSERT OR REPLACE INTO station_link_test VALUES(?,?,?,?,?,?)",
                    (actor, stamp, revision, delivery, state, reason),
                )
            if engineer or host:
                db.execute(
                    """INSERT INTO station_identity VALUES(?,?,?) ON CONFLICT(actor) DO UPDATE SET
                              engineer=coalesce(excluded.engineer,engineer),host=coalesce(excluded.host,host)""",
                    (actor, engineer.strip() if engineer else None, host),
                )
        if registration:
            return {"visible_stations":visible, "communication":"on_demand",
                    "first_send":"not_requested", "receipt":"not_requested", "inbound":"station_inbox",
                    **({"channel":{"client":client,"receive_mode":mode}} if mode else {})}
        realtime = bool(delivery and not manual and state=="acknowledged" and
                        self.verified_window(actor,binding,module))
        repair = {}
        if codex and not realtime:
            waiting = state in ("accepted","submitting")
            reason = reason or ("window_receipt_pending" if waiting else "window_receipt_unverified")
            repair = {"adapter_required":True, "repair_command":
                      ("aieyra-link.cmd inbox --ack -" if waiting else
                       f"aieyra-link.cmd join --project {peer['project']} --host codex --repair-adapter")}
        return {
            "visible_stations": visible,
            "outbound": "received" if delivery else "failed",
            "communication": "realtime" if realtime else "on_demand",
            **repair,
            "first_send": "accepted" if delivery else "failed",
            "receipt":state,
            **({"channel":{"client":client, "receive_mode":mode}} if mode else {}),
            "inbound": "station_inbox" if mode and delivery else state,
            "reason": reason,
            "delivery_id": delivery,
        }

    def station_identities(self, db=None):
        with (nullcontext(db) if db is not None else self.db()) as connection:
            return {row["actor"]: dict(row) for row in connection.execute("SELECT * FROM station_identity")}

    def canvas(self, seats, *, include_link_tests=True):
        with self.db() as db:
            people = self.station_identities(db)
            channels = self.channels(db)
            tests = {
                r["actor"]: dict(r)
                for r in db.execute("SELECT * FROM station_link_test")
            } if include_link_tests else {}
            # switch_peer_contact contains acknowledged link checks only.
            # Keep that diagnostic history out of the interaction graph.
            contacts = [
                {
                    "source": r["sender"],
                    "target": r["target"],
                    "kind": "delivery",
                    "reason": "原生投递",
                    "at": r["at"],
                }
                for r in db.execute("SELECT sender,target,at FROM switch_contact")
            ]
        for s in seats:
            actor = s.get("actor_id")
            s["identity"] = people.get(actor, {})
            binding = s.get("station_binding") or {}
            channel = channels.get((actor,binding.get("native_session_id"),binding.get("version")))
            if channel:
                s["channel"] = channel
            test = tests.get(actor)
            if not test:
                continue
            stamp = json.loads(test["binding"])
            binding = s.get("station_binding") or {}
            state = test["state"]
            reason = test["reason"]
            if stamp != binding_stamp(binding):
                state, reason = "stale", "binding_changed"
            else:
                module = self.office.module(actor)
                if (module or {}).get("revision", "") != test["revision"]:
                    state, reason = "stale", "adapter_changed"
                elif test["delivery"] and state!="degraded":
                    row = self.office.read(
                        "deliveries/" + test["delivery"] + ".json", {}
                    )
                    state = row.get("state", state)
                    if row:
                        reason = row.get("reason")
                    if (
                        state in ("accepted", "submitting")
                        and time.time() - row.get("created", 0) > 600
                    ):
                        state, reason = "expired", "receipt_expired"
            checks = self.office.read("verified/" + actor + ".json", {})
            current = (
                state != "stale"
                and bool(test["revision"])
                and checks.get("revision") == test["revision"]
                and checks.get("native_session_id") == stamp["native_session_id"]
                and checks.get("binding_version") == stamp["version"]
            )
            s["link_test"] = {
                "inbound": "station_inbox" if channel else state,
                "reason": reason,
                "receipt":state,
                "communication":"realtime" if current and not channel and state=="acknowledged"
                    and self.verified_window(actor,binding,module) else "on_demand",
                "outbound": ("stale" if state=="stale" else "received" if test["delivery"] else
                             "unverified" if state=="needs_adapter" else "failed"),
                "peer_in": bool(current and checks.get("peer_in")),
                "peer_out": bool(current and checks.get("peer_out")),
            }
        return contacts

    def submit(self, peer, binding, value):
        from office_extensions import message_priority
        priority = message_priority(value)
        from office_extensions import optional_brief
        brief = optional_brief(value)
        rid, body = value.get("request_id"), value.get("body")
        targets = value.get("targets")
        if (
            not isinstance(rid, str)
            or not ID.fullmatch(rid)
            or not isinstance(body, str)
            or not body.strip()
            or len(body) > 8000
            or not isinstance(targets, list)
            or not 1 <= len(targets) <= 32
            or not all(isinstance(t, str) and ID.fullmatch(t) for t in targets)
            or len(set(targets)) != len(targets)
        ):
            raise Problem("invalid_switch_message", "收件工位、正文或请求编号无效。")
        targets = sorted(targets)
        sender = peer["actor_id"]
        fingerprint = hashlib.sha256(
            json.dumps([body, targets] + ([["priority",priority]] if priority else []), ensure_ascii=False).encode()
        ).hexdigest()
        now = time.time()
        registry = self.office.app.registry()
        current = {
            s["actor_id"]: s.get("station_binding")
            for s in registry["seats"]
            if s.get("membership_state") == "active" and (s["project"] == peer["project"]
               or (s["actor_id"] in targets and project_leader_pair(registry, sender, s["actor_id"], peer["project"], s["project"])))
        }
        with self.db() as db:
            db.execute("BEGIN IMMEDIATE")
            prior = db.execute(
                "SELECT fingerprint,brief FROM switch_requests WHERE sender=? AND request_id=?",
                (sender, rid),
            ).fetchone()
            if prior and (prior["fingerprint"] != fingerprint or prior["brief"] != brief):
                raise Problem(
                    "office_request_conflict", "该请求编号已用于另一条消息。", 409
                )
            if not prior:
                db.execute(
                    "INSERT INTO switch_requests(sender,request_id,fingerprint,brief) VALUES(?,?,?,?)",
                    (sender, rid, fingerprint, brief),
                )
                for target in targets:
                    key = hashlib.sha256(
                        json.dumps([sender, rid, target]).encode()
                    ).hexdigest()
                    destination = current.get(target)
                    state = "queued" if destination else "failed"
                    reason = (
                        None
                        if destination
                        else "office_target_unbound_or_outside_project"
                    )
                    db.execute(
                        """INSERT INTO switch_items(id,sender,request_id,target,project,binding,body,state,reason,
                               created,updated,target_binding,priority) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                        (
                            key,
                            sender,
                            rid,
                            target,
                            peer["project"],
                            json.dumps(binding_stamp(binding)),
                            body if destination else None,
                            state,
                            reason,
                            now,
                            now,
                            json.dumps(binding_stamp(destination))
                            if destination
                            else None,
                            priority or "normal",
                        ),
                    )
        self.wake.set()
        return {**self.receipt(sender, rid), "replayed": prior is not None}

    @staticmethod
    def task_contact(db, task_id, sender, target):
        task = db.execute("SELECT project,creator,owner,assignee,status FROM tasks WHERE id=?", (task_id,)).fetchone()
        if not task:
            raise Problem("task_missing", "未找到工单。", 404)
        participants = {task["creator"], task["owner"], task["assignee"]}
        endpoints = {sender, target}
        leaders = {r[0] for r in db.execute("""SELECT g.actor_id FROM governance g JOIN actors a ON a.id=g.actor_id
                   WHERE g.actor_id IN (?,?) AND a.revoked=0 AND g.role='leader' AND (g.expires_at=0 OR g.expires_at>?)
                   AND EXISTS (SELECT 1 FROM json_each(g.projects_json) WHERE value IN ('*',?))""",
                   (sender,target,time.time(),task["project"]))}
        if not endpoints.intersection(participants) or not endpoints.issubset(participants | leaders):
            raise Problem("office_task_contact_denied", "仅可按此工单联系其创建人、执行人、承办人或项目领导。", 403)
        if task["status"] in task_policy.RETIRED:
            raise Problem("task_closed", "工单已失效。", 409)
        return task["project"]

    def publish(self, peer, source_binding, value):
        from office_extensions import optional_brief
        from shared_office import store_quote, track_quote, validate_quote

        app = self.office.app
        required = {"request_id", "project", "assignee", "title", "scope", "request", "acceptance"}
        options = {"sheet", "write_paths", "depends_on", "references", "user_quote", "brief"}
        if not required <= value.keys() or value.keys() - required - options:
            raise Problem("invalid_task_fields", "填写工单目标、范围、负责人和验收。")
        sender = peer["actor_id"] if peer else "owner"
        brief = optional_brief(value)
        identity = peer["identity"] if peer else "owner"
        user_quote = value.get("user_quote")
        if user_quote is not None:
            if peer:
                raise Problem("quote_source_required", "外部会话原话须先按来源登记。")
            validate_quote(user_quote)
        try:
            rid, project, target = (ident(value[key]) for key in ("request_id", "project", "assignee"))
            text(value["request"], 400)
            text(value["acceptance"], 600)
            context = {"references": value.get("references", [])}
            if not isinstance(context["references"], list) or len(context["references"]) > 32:
                raise Fault("invalid_task_references")
            context["references"] = list(dict.fromkeys(ident(ref) for ref in context["references"]))
            if "sheet" in value:
                context["sheet"] = text(value["sheet"], 400)
            paths = task_policy.write_paths(value.get("write_paths", []))
        except Fault as error:
            raise Problem(error.code, "检查工单字段后重试。", error.status) from None

        if peer and not app.agent_access.is_leader(peer, project):
            raise Problem("task_dispatch_leader_required", "由项目负责人发布工单。", 403)
        from os_scope import accepts, collaborates
        if not collaborates(app,project) or (peer and project!=peer["project"] and
                not (accepts(project) and accepts(peer["project"]))):
            raise Problem("project_scope_denied", "请在本人已登记的项目内协作。", 403)
        registry = app.registry()
        project_entry = next((row for row in registry["projects"] if row["id"] == project), None)
        if not project_entry:
            raise Problem("project_missing", "未登记该项目。", 404)
        from task_worktree import git, WorkspaceError
        try:
            context["baseline"] = git(Path(project_entry["root"]), "rev-parse", "HEAD") if project_entry["root"] else None
        except WorkspaceError:
            context["baseline"] = None
        target_seat = next((seat for seat in registry["seats"] if seat["actor_id"] == target
                            and seat["project"] == project and seat.get("membership_state") == "active"), None)
        destination = (target_seat or {}).get("station_binding")
        item_id = hashlib.sha256(json.dumps([sender, rid, target]).encode()).hexdigest()
        source = binding_stamp(source_binding or {})

        def enqueue(db, actor, payload, created, now):
            from coordination_core.organization import work_project
            seat = db.execute("SELECT s.project FROM seats s JOIN actors a ON a.id=s.actor_id "
                              "WHERE s.id=? AND a.id=? AND a.revoked=0", ((target_seat or {}).get("id"), target)).fetchone()
            if not seat or work_project(db, target, seat[0]) != project:
                raise Fault("office_target_outside_project", 409)
            task = created["id"]
            row = db.execute("SELECT * FROM tasks WHERE id=?", (task,)).fetchone()
            dependencies = task_policy.dependencies(db, row, payload.get("depends_on", []))
            if user_quote is not None:
                ref = "quote-" + item_id[:32]
                source_session = app.hub.client.office_id
                store_quote(db, {"id":ref, "project":project, "source_session":source_session,
                                 "message_ref":rid, "text":user_quote}, source_session, rid)
                track_quote(db,ref,target,user_quote)
                context["references"].append(ref)
            for ref in context["references"]:
                if not db.execute("SELECT 1 FROM link_user_quotes WHERE id=?", (ref,)).fetchone():
                    raise Fault("task_reference_missing", 404)
                db.execute("INSERT INTO link_task_quotes VALUES(?,?)", (task, ref))
            db.execute("UPDATE tasks SET write_paths=?,depends_on=? WHERE id=?",
                       (json.dumps(paths), json.dumps(dependencies), task))
            project_root = db.execute("SELECT root FROM registered_projects WHERE id=?", (project,)).fetchone()[0]
            launcher = str(Path(__file__).resolve().parents[3] / "aieyra-link.cmd").replace("'", "''")
            # The assignment is a short preview. The worker's status carries the full write_paths list.
            impact = "、".join(paths[:3]) or row["scope"]
            if len(paths) > 3:
                impact += f" 等 {len(paths)} 处"
            body = "\n".join((
                f"Link 工单 {task} 已指派给当前工位。请读取随消息送达的回执并用 task-start 接手，随后按工单执行。",
                f"项目 {project} · {payload['title']}",
                payload["request"],
                f"预计影响：{impact}",
                "验收：" + payload["acceptance"],
                *([f"已对账计划及证据：{context['sheet']}"] if context.get("sheet") else []),
                *([f"需求原话：& '{launcher}' task-quotes --task {task}"] if context["references"] else []),
                f"权威目录：{project_root}",
                f"接手：& '{launcher}' task-start --task {task} --receipt-file -（传入收到的回执 JSON）",
                "报交时在简报中写清实际改动及所在文件或模块。",
            ))
            state = "queued" if destination and destination.get("native_session_id") else "failed"
            reason = "office_target_unbound" if state == "failed" else None
            db.execute("INSERT INTO switch_requests(sender,request_id,fingerprint,brief) VALUES(?,?,?,?)", (sender, rid, "task-publish", brief))
            db.execute("""INSERT INTO switch_items(id,sender,request_id,target,project,binding,body,state,reason,
                created,updated,target_binding,priority) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,'normal')""", (
                item_id, sender, rid, target, project, json.dumps(source), body, state, reason, now, now,
                json.dumps(binding_stamp(destination)) if destination else None,
            ))
            db.execute("INSERT INTO task_publications VALUES(?,?,?,?,?)",
                       (sender, rid, task, item_id, json.dumps(context, ensure_ascii=False)))

        try:
            result = app.hub.client.call(identity, "/v1/task-publish", value, publish=enqueue)
        except ValueError as error:
            status, _, code = str(error).partition(":")
            if not status.isdecimal():
                raise
            raise Problem(code, "工单发布失败。", int(status)) from None
        self.wake.set()
        return self.publication(sender, rid, result["id"])

    def publication(self, sender, rid, task_id=None):
        with self.db() as db:
            published = db.execute("SELECT task_id,context FROM task_publications WHERE sender=? AND request_id=?",
                                   (sender, rid)).fetchone()
            if not published or task_id and published["task_id"] != task_id:
                raise Problem("task_publication_missing", "未找到工单发布记录。", 404)
            task = db.execute("SELECT id,status,owner,assignee,version,accepted_by,completion FROM tasks WHERE id=?",
                              (published["task_id"],)).fetchone()
        delivery = self.receipt(sender, rid)["items"][0]
        state = (task["status"] if task["status"] in ("accepted", "cancelled", "superseded") else
                 "awaiting_self_report" if task["status"] == "delivered" else
                 "started" if task["owner"] and task["status"] in ("doing", "blocked") else
                 "delivered" if delivery["state"] in ("accepted", "acknowledged") else "assigned")
        return {"task": {**dict(task),"completion":json.loads(task["completion"]) if task["completion"] else None},
                "phase": state, "delivery": delivery, **json.loads(published["context"])}

    @staticmethod
    def checkpoint_head(db, task_id):
        row = db.execute("SELECT * FROM task_checkpoints WHERE task=? ORDER BY version DESC LIMIT 1", (task_id,)).fetchone()
        if not row:
            return None
        result = dict(row)
        document = json.loads(result.pop("document"))
        return {**result, **document}

    @staticmethod
    def record_task_activity(db, binding, event, task, summary):
        db.execute("""INSERT INTO station_task_activity(session,event,task,summary,at) VALUES(?,?,?,?,?)
                      ON CONFLICT(session,event) DO NOTHING""",
                   (binding["session"]["id"], event, task, summary, time.time()))

    def overlay_task_activity(self, runtimes):
        with self.db() as db:
            db.execute("BEGIN")
            for entry in runtimes.values():
                runtime = entry["runtime"]
                session = runtime["thread_id"].removeprefix("bridge:")
                row = db.execute("""SELECT a.task,a.summary,a.at,a.event AS request_id,
                                    json_extract(c.document,'$.state') AS checkpoint_state,
                                    (SELECT status FROM tasks WHERE id=a.task) AS task_state
                                    FROM station_task_activity a
                                    LEFT JOIN task_checkpoints c ON a.task=c.task
                                      AND c.version=CAST(substr(a.event,length(a.task)+13) AS INTEGER)
                                      AND a.event='checkpoint/' || c.task || '/' || c.version
                                    WHERE a.session=? ORDER BY a.seq DESC LIMIT 1""", (session,)).fetchone()
                report = runtime.get("work_report") or {}
                reported = observed_time(report.get("at"))
                if row and row["at"] > reported:
                    state = row["checkpoint_state"]
                    # A progress checkpoint for this same live turn does not
                    # replace the execution report, extend it, or erase its ETA.
                    same_turn = (state == "ready" and row["task_state"] == "doing"
                                 and report.get("task") == row["task"] and report.get("summary")
                                 and runtime.get("last_reported_state") in ("running", "waiting_user")
                                 and reported > 0
                                 and abs(reported - observed_time(runtime.get("runtime_reported_at"))) < .001)
                    if row["task_state"] == "delivered" and state in ("paused", "blocked"):
                        # Awaiting self-check. Retain the pause, never expose the
                        # private blocker or count the delivery as active work.
                        if not report.get("task") or report.get("task") == row["task"]:
                            runtime.pop("work_report", None)
                            runtime["task_activity"] = {"at":row["at"], "checkpoint":state}
                            continue
                    elif not same_turn and row["task_state"] in ("doing", "blocked"):
                        runtime["work_report"] = {k:row[k] for k in ("task","summary","at","request_id")}
                        runtime["task_activity"] = {"at":row["at"], "checkpoint":state}
                report = runtime.get("work_report") or {}
                if report.get("task") and db.execute("SELECT 1 FROM tasks WHERE id=? AND status NOT IN ('doing','blocked')",
                                                      (report["task"],)).fetchone():
                    runtime.pop("work_report",None)
                    runtime.pop("task_activity",None)

    def checkpoint(self, actor, value, binding=None):
        try:
            task_id = ident(value.get("task"))
            if binding is None:
                if set(value) != {"task"}:
                    raise Fault("invalid_checkpoint_fields")
            else:
                required = {"task", "request_id", "version", "state", *CHECKPOINT_FIELDS}
                if set(value) != required or type(value["version"]) is not int or value["version"] < 0:
                    raise Fault("invalid_checkpoint_fields")
                request_id = ident(value["request_id"])
                state = value["state"]
                if state not in ("ready", "paused", "blocked"):
                    raise Fault("invalid_checkpoint_state")
                document = {key: text(value[key], 2000, empty=key in ("completed", "evidence", "blocker"))
                            for key in CHECKPOINT_FIELDS}
                if state in ("paused", "blocked") and not document["blocker"]:
                    raise Fault("checkpoint_recovery_condition_required")
                document["state"] = state
        except Fault as error:
            raise Problem(error.code, "检查工单交接字段与版本。", error.status) from None
        with self.db() as db:
            db.execute("BEGIN IMMEDIATE" if binding else "BEGIN")
            task = db.execute("SELECT owner,assignee,status FROM tasks WHERE id=?", (task_id,)).fetchone()
            if not task or actor not in (task["owner"], task["assignee"]):
                raise Problem("task_checkpoint_access_denied", "工单交接记录由当前执行工位维护。", 403)
            head = self.checkpoint_head(db, task_id)
            if binding is None:
                return {"checkpoint":head}
            if task["owner"] != actor:
                raise Problem("current_task_owner_required", "请先接手原工单。", 403)
            previous = db.execute("SELECT * FROM task_checkpoints WHERE task=? AND actor=? AND request_id=?",
                                  (task_id, actor, request_id)).fetchone()
            if previous:
                saved = json.loads(previous["document"])
                if any(saved[key] != item for key, item in document.items()) or previous["version"] != value["version"] + 1:
                    raise Problem("office_request_conflict", "该请求编号已用于另一份交接记录。", 409)
                replay = dict(previous)
                del replay["document"]
                return {"checkpoint":{**replay, **saved}, "replayed": True}
            if task["status"] not in ("doing", "blocked", "delivered"):
                raise Problem("task_not_reportable", "交接记录适用于进行中或待补自验的工单。", 409)
            version = head["version"] if head else 0
            if version != value["version"]:
                raise Problem("version_conflict", "先读取现有交接记录，再提交新版。", 409)
            signed = {**document, "binding_version":binding["version"], "native_session_id":binding["native_session_id"]}
            db.execute("INSERT INTO task_checkpoints VALUES(?,?,?,?,?,?)",
                       (task_id, version + 1, actor, request_id, json.dumps(signed, ensure_ascii=False), time.time()))
            summary = {"ready": document["next_step"], "paused": "已暂停 · " + document["blocker"],
                       "blocked": "受阻 · " + document["blocker"]}[state]
            self.record_task_activity(db, binding, f"checkpoint/{task_id}/{version+1}", task_id, summary)
            return {"checkpoint":self.checkpoint_head(db, task_id), "replayed": False}

    @staticmethod
    def require_checkpoint_ready(db, task_id):
        row = LocalSwitch.checkpoint_head(db, task_id)
        if row and row["state"] != "ready":
            raise Problem("task_checkpoint_" + row["state"], "先核对原工单交接记录中的恢复条件。", 409)

    def report_task(self, peer, binding, value, verify=False):
        body = {k:v for k,v in value.items() if k!="session_id"}
        allowed = {"id","version","request_id","state","evidence","brief","completed","remaining","related_actors","related_tasks"}
        if set(body)-allowed or body.get("state") not in (("verified",) if verify else ("completed","blocked")):
            raise Problem("invalid_task_report","请核对任务、报告状态及字段。")
        try:
            brief = text(body.get("brief"),120)
            task_id, rid = ident(body.get("id")),ident(body.get("request_id"))
        except Fault as error:
            raise Problem(error.code,"请核对工单和简报。",error.status) from None
        notice_key = "report-" + hashlib.sha256(json.dumps([peer["actor_id"],rid]).encode()).hexdigest()[:40]
        # A pre-upgrade task-report may already have used rid for center/task-update on the same task.
        body["request_id"] = notice_key

        # The hub invokes this transaction callback only on a new task write.
        # Notification retries and a successful readback do not prove a new report.
        recorded = False
        def persist_notice(db, actor, payload, task, now):
            nonlocal recorded
            if verify:
                db.execute("UPDATE task_verifiers SET finished=1 WHERE task=? AND actor=?", (task_id,actor["id"]))
                label = "联动执行方已自验"
                signed = next(p["verification"] for p in task["completion"]["participants"] if p["actor"]==actor["id"])
            elif task["status"]=="accepted":
                self.require_checkpoint_ready(db, task_id)
                if db.execute("""SELECT 1 FROM link_task_quotes l JOIN link_quote_progress p ON p.quote=l.quote
                                 WHERE l.task=? AND p.pending>0 LIMIT 1""",(task_id,)).fetchone():
                    raise Problem("task_requirements_pending","工单关联的用户原话仍有待落实分项，请更新对应结果。",409)
                label = "执行工位已自验完工"
                signed = task["completion"]
                db.executemany("INSERT INTO task_verifiers(task,actor) VALUES(?,?)",
                               ((task_id,p["actor"]) for p in signed["participants"]))
            else:
                label, signed = "阻塞", None
            self.record_task_activity(db, binding, notice_key, task_id, f"{label} · {brief}")
            description = f"工单 {task_id} · {label}\n{brief}"
            if signed:
                description += f"\n完成范围：{signed['completed']}\n遗留：{signed['remaining']}"
                pending = [p["actor"] for p in task["completion"]["participants"] if not p["verification"]]
                if pending:
                    description += "\n待联动工位自验：" + "、".join(pending)
            else:
                description += "\n" + payload["evidence"]
            # Evidence and the full report remain available on the task, even for a long description.
            reference = f"\n原工单：{task_id}"
            description = description[:2000-len(reference)] + reference
            db.execute("""INSERT INTO task_report_notices(id,task,actor,credential,body,brief,priority,next_try,sequence)
                          VALUES(?,?,?,?,?,?,?,0,?)""", (notice_key,task_id,actor["id"],peer["id"],description,brief,
                          "normal",task["version"]))
            recorded = True
        try:
            task = self.office.app.hub.client.call(peer["identity"], "/v1/task-verify" if verify else "/v1/task-report",
                        body, report_origin=binding_stamp(binding), on_report=persist_notice)
        except ValueError as error:
            status,_,code = str(error).partition(":")
            if not status.isdecimal():
                raise
            raise Problem(code,"工单自验未登记。",int(status)) from None
        self.dispatch_report_notice(notice_key)
        self.office.app.sync_wake.set()
        with self.db() as db:
            row = db.execute("SELECT notice,error FROM task_report_notices WHERE id=?", (notice_key,)).fetchone()
        return {"task":task,"report_request":notice_key,"replayed":not recorded,"notification":row["notice"],
                "notification_state":"queued" if row["notice"] else "awaiting_leader","notification_error":row["error"]}

    def dispatch_report_notice(self, key=None):
        """Retry the exact durable report until the leader notification ledger accepts it."""
        from agent_access import AgentError
        now = time.time()
        with self.db() as db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("""SELECT * FROM task_report_notices WHERE notice IS NULL AND next_try<=?
                       AND (? IS NULL OR id=?) ORDER BY (priority='urgent') DESC,next_try,sequence LIMIT 1""",
                       (now,key,key)).fetchone()
            if not row:
                return False
            db.execute("UPDATE task_report_notices SET next_try=? WHERE id=?", (now+30,row["id"]))
        app = self.office.app
        with app.store.db() as db:
            sender = db.execute("SELECT id,actor_id,identity,project FROM agent_credentials WHERE id=? AND revoked=0",
                                (row["credential"],)).fetchone()
        try:
            if sender is None:
                raise AgentError("report_sender_unavailable",409)
            result = app.station_notifications.submit(dict(sender), {"request_id":row["id"],"body":row["body"],
                        "brief":row["brief"],"priority":row["priority"]})
            notice,error = result["notification"]["id"],None
        except (AgentError,Problem) as failure:
            notice,error = None,failure.code
        with self.db() as db:
            db.execute("UPDATE task_report_notices SET notice=?,error=? WHERE id=? AND notice IS NULL",(notice,error,row["id"]))
        return True

    def start_task(self, peer, binding, value):
        actor, task_id, key = peer["actor_id"], value.get("task"), value.get("id")
        if not isinstance(task_id, str) or not ID.fullmatch(task_id):
            raise Problem("invalid_task_id", "请填写原工单编号。")
        if key:
            with self.db() as db:
                published = db.execute("SELECT sender,item_id FROM task_publications WHERE task_id=?", (task_id,)).fetchone()
        task = self.office.app.agent_access.center(peer, "task", query={"id": [task_id]})
        if actor != task["assignee"]:
            raise Problem("task_assigned_elsewhere", "工单已指派给其他工位。", 409)
        if task["status"] not in task_policy.ACTIVE:
            raise Problem("task_not_claimable", "工单已结束。", 409)
        with self.db() as db:
            self.require_checkpoint_ready(db, task_id)
        if key and (not published or key != self.delivery_id(published["sender"], published["item_id"])):
            raise Problem("task_receipt_mismatch", "工单与原投递回执不匹配。", 409)
        receipt = self.office.ack(actor, binding, value) if key else None
        if task["status"] == "planned" or (
            task["status"] in ("doing", "blocked") and task["owner"] == actor and task["lease_until"] <= time.time()
        ):
            start_key = hashlib.sha256(f"{actor}/{task_id}/{task['version']}".encode()).hexdigest()
            task = self.office.app.agent_access.center(peer, "task-claim", {
                "id": task_id, "version": task["version"], "ttl": 1800,
                "request_id": "task-start-" + start_key,
            })
        _, project = self.office.app.project_context.project(peer, task["project"])
        with self.db() as db:
            db.execute("BEGIN IMMEDIATE")
            current = db.execute("SELECT version,status,owner FROM tasks WHERE id=?", (task_id,)).fetchone()
            if current["status"] not in task_policy.ACTIVE:
                raise Problem("task_not_claimable", "工单已结束。", 409)
            if current["version"] != task["version"] or current["owner"] != actor:
                raise Problem("task_assignment_changed", "请重新核对原工单。", 409)
            self.require_checkpoint_ready(db, task_id)
            if current["status"] == "doing":
                self.record_task_activity(db, binding, f"start/{task_id}/{task['version']}", task_id, task["title"])
        return {"task": task, "receipt": receipt, "workspace": project["root"]}

    def receipt(self, sender, rid):
        with self.db() as db:
            rows = db.execute(
                "SELECT id,target,state,reason,created,priority FROM switch_items WHERE sender=? AND request_id=? ORDER BY target",
                (sender, rid),
            ).fetchall()
        if not rows:
            delivery = self.office.deliveries({"actor_id": sender}, {"request_id": [rid]})["delivery"]
            item = {key: delivery[key] for key in ("id", "target", "state", "reason", "created", "acknowledged")}
            item["delivery_id"] = delivery["id"]
            if delivery.get("receive_mode"):
                item["receive_mode"] = delivery["receive_mode"]
            return {"request_id": rid, "kind": "direct", "items": [item]}
        items = []
        for row in rows:
            item = dict(row)
            item.update(delivery_id=None, acknowledged=None)
            if item["state"] in ("accepted", "acknowledged", "routing", "unknown", "awaiting_read", "presented", "recorded"):
                key = self.delivery_id(sender, item["id"])
                with self.office.lock:
                    doc = self.office.read("deliveries/" + key + ".json", {})
                if doc:
                    item.update(delivery_id=key, acknowledged=doc.get("acknowledged"))
                    if doc.get("receive_mode"):
                        item["receive_mode"] = doc["receive_mode"]
                    if doc["state"] != "submitting" or item["state"] == "routing":
                        item.update(state=doc["state"], reason=doc.get("reason"))
            items.append(item)
        return {"request_id": rid, "kind": "routed", "items": items}

    @staticmethod
    def delivery_id(sender, item_id):
        from office_extensions import digest, encode

        return digest(encode([sender, "route-" + item_id]))

    def run(self):
        app = self.office.app
        next_expiry = 0
        while not app.stop.is_set():
            self.wake.clear()
            if time.monotonic() >= next_expiry:
                next_expiry = time.monotonic()+15
                try:
                    self.recover_unread(time.time())
                except (Problem, OSError, ValueError, sqlite3.Error):
                    # Retry on the next sweep without blocking fresh deliveries.
                    pass
            with self.db() as db:
                db.execute("BEGIN IMMEDIATE")
                row = db.execute(
                    "SELECT s.*,p.task_id,r.brief FROM switch_items s LEFT JOIN task_publications p ON p.item_id=s.id "
                    "LEFT JOIN switch_requests r ON r.sender=s.sender AND r.request_id=s.request_id "
                    "WHERE s.state='queued' ORDER BY CASE s.priority WHEN 'urgent' THEN 0 WHEN 'normal' THEN 2 "
                    "WHEN 'silent' THEN 3 ELSE 1 END,s.created,s.rowid LIMIT 1"
                ).fetchone()
                if row:
                    db.execute(
                        "UPDATE switch_items SET state='routing' WHERE id=?",
                        (row["id"],),
                    )
            if not row:
                self.wake.wait(0.4)
                continue
            try:
                result = self.office.send(
                    {"actor_id": row["sender"], "project": row["project"]},
                    json.loads(row["binding"]),
                    {
                        "request_id": "route-" + row["id"],
                        "target": row["target"],
                        "body": row["body"],
                        **({"brief":row["brief"]} if row["brief"] else {}),
                        **({"priority":row["priority"]} if row["priority"] and not row["task_id"] else {}),
                    },
                    False,
                    expected_target=json.loads(row["target_binding"])
                    if row["target_binding"]
                    else {},
                    registered_only=True,
                    # Old assignment rows were marked urgent automatically. A retry
                    # must respect any original receipt without initiating a wakeup.
                    default_priority="normal" if row["task_id"] else None,
                    assignment=row["task_id"],
                )
                state, reason = result["state"], result.get("reason")
            except Problem as error:
                state, reason = ("cancelled" if error.code == "task_closed" else "failed"), error.code
            except Exception:
                state, reason = "unknown", "office_routing_unconfirmed"
            with self.db() as db:
                db.execute(
                    "UPDATE switch_items SET state=?,reason=?,updated=?,body=NULL WHERE id=?",
                    (state, reason, time.time(), row["id"]),
                )


def binding_stamp(binding):
    return {
        "native_session_id": binding.get("native_session_id"),
        "version": binding.get("version"),
    }

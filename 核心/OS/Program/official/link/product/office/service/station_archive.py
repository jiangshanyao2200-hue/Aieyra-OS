"""Local office archive. A retirement keeps the seat, source records and their IDs."""
import hashlib
import json
import time
import re

from coordination_core import collaboration, workorders
from coordination_core.core import Fault
from service_common import Problem
from station_channel import channel_status, paired_work_report


def _awaiting_report(seat, runtime, presence, now):
    """A declared report window can outlast its transport lease, never prove work."""
    binding = seat.get("station_binding") or {}
    if (runtime.get("session_state") != "expired" or seat.get("membership_state") != "active"
            or seat.get("desired_state") in ("removed","retired","archived","revoked")
            or (seat.get("lifecycle") or {}).get("state") == "offline"
            or not binding.get("native_session_id") or runtime.get("native_session_id") != binding["native_session_id"]
            or not seat.get("id") or runtime.get("seat_id") != seat["id"]
            or runtime.get("binding_version",binding.get("version")) != binding.get("version")
            or runtime.get("binding_invalid") or presence.get("binding_invalid")
            or presence.get("state") not in (None,"deferred") or not paired_work_report(runtime)):
        return False
    # The shared channel policy verifies the running stamp, ETA bounds and any
    # later checkpoint. A grace period by itself has no expected_until.
    status = channel_status(runtime, now)
    return status["state"] == "deferred" and bool(status.get("expected_until"))


def waiting_for_review(seat, *, now=None):
    """Project an ended external lease without changing the seat or its work."""
    actor = seat.get("actor_id") or ""
    if (not actor or actor.startswith("team-") or seat.get("project") == "eyra-team"
            or seat.get("id","").startswith(("program:", "team-", "fixed:"))):
        return False
    runtime = seat.get("runtime") or {}
    presence = seat.get("presence") or {}
    if seat.get("connected") or runtime.get("bound") or seat.get("binding_invalid"):
        return False
    if presence.get("source") == "native_host" and presence.get("state") == "running":
        return False
    if seat.get("membership_state") == "standby":
        return True
    if runtime.get("session_state") == "expired" and _awaiting_report(
            seat, runtime, presence, time.time() if now is None else now):
        return False
    # Absence of an observation, an idle turn or a failed poll is not a disconnect.
    return (runtime.get("adapter") == "aieyra-agent/1" and
            runtime.get("session_state") in ("expired","disconnected","closed","revoked","invalidated","offline"))


def station_roster(seats, reviewable, now, since=None):
    """Lino receives a separate rotation of pending seats on its regular roster reads."""
    current, pending = [], []
    for seat in seats:
        if seat.get("project") != "os" or not seat["id"].startswith("ext-seat-"):
            continue
        if seat.get("membership_state") in ("removed","archived","retired"):
            continue
        waiting = waiting_for_review(seat, now=now)
        (pending if waiting else current).append({
            "seat":seat["id"], "name":seat["name"], "reviewable":waiting and seat["id"] in reviewable})
    # A long-lived active roster must never occupy the slots for review.
    since = since if isinstance(since, dict) else {}
    pending.sort(key=lambda row:(not row["reviewable"],since.get(row["seat"],now),row["seat"]))
    start = (int(now // 300) % max(1,(len(pending)+31)//32))*32
    return {"total":len(current), "stations":current[:32],
            "recycle_bin":{"total":len(pending),"stations":pending[start:start+32]}}


class StationArchive:
    def __init__(self, app):
        self.app = app
        self.db = app.hub.client.store.db
        with self.db() as db:
            db.execute("""CREATE TABLE IF NOT EXISTS link_station_archives(
                seat TEXT PRIMARY KEY, actor TEXT NOT NULL, summary TEXT NOT NULL,
                snapshot TEXT NOT NULL, successor TEXT, created REAL NOT NULL)""")
            db.execute("""CREATE TABLE IF NOT EXISTS link_insights(
                key TEXT PRIMARY KEY, project TEXT NOT NULL, kind TEXT NOT NULL, fact TEXT NOT NULL)""")
            db.execute("""CREATE TABLE IF NOT EXISTS link_insight_sources(
                key TEXT REFERENCES link_insights(key), seat TEXT NOT NULL, ref TEXT NOT NULL,
                rev INTEGER NOT NULL, created REAL NOT NULL, PRIMARY KEY(key,seat,ref,rev))""")
            db.execute("CREATE INDEX IF NOT EXISTS link_insight_project ON link_insights(project,kind)")
            archived = list(db.execute("SELECT actor,seat FROM link_station_archives"))
            if archived:
                db.execute("ATTACH DATABASE ? AS control", (str(app.store.path),))
                db.execute("BEGIN IMMEDIATE")
                for actor, seat in archived:
                    self.retire_access(db, actor, seat)

    @staticmethod
    def retire_access(db, actor, seat):
        # Reconcile older archives too. Never release another seat or a live lease.
        now = time.time()
        db.execute("UPDATE control.agent_credentials SET revoked=1 WHERE actor_id=? AND revoked=0", (actor,))
        row = db.execute("""UPDATE control.agent_station_bindings
            SET native_session_id='',version=version+1,updated=?
            WHERE actor_id=? AND seat_id=? AND native_session_id!=''
            AND EXISTS(SELECT 1 FROM actors WHERE id=? AND revoked=1)
            AND NOT EXISTS(SELECT 1 FROM control.agent_sessions
                WHERE actor_id=? AND state='connected' AND lease_until>?)
            RETURNING version""", (now, actor, seat, actor, actor, now)).fetchone()
        if row:
            db.execute("""INSERT INTO control.agent_station_audit(actor_id,action,document,created)
                VALUES(?,'archive_release',?,?)""",
                (actor, json.dumps({"seat":seat, "version":row[0]}), now))

    def index(self):
        registry = self.app.registry()
        with self.db() as db:
            archived = {r["seat"]: dict(r) for r in db.execute(
                "SELECT seat,summary,successor,created FROM link_station_archives")}
        with self.app.store.db() as db:
            offline = {r["actor_id"] for r in db.execute("SELECT DISTINCT actor_id FROM agent_sessions")}
            offline.difference_update(r["actor_id"] for r in db.execute(
                "SELECT actor_id FROM agent_sessions WHERE state='connected' AND lease_until>?",(time.time(),)))
        protected = set(self.app.duty_roster) | {g["core_actor"] for g in registry["organizations"]}
        protected.update(d["leader"] for g in registry["organizations"] for d in g["domains"])
        return [{"seat": s["id"], "actor": s["actor_id"], "name": s["name"],
                 "membership": s.get("membership_state"), "archive": archived.get(s["id"])}
                for s in registry["seats"] if s.get("membership_state") in ("standby", "removed") or
                (s.get("membership_state")=="active" and s["actor_id"] in offline-protected)]

    @staticmethod
    def sources(db, station):
        actor = station["actor_id"]
        native = (station.get("station_binding") or {}).get("native_session_id")
        def rows(query, args):
            return [dict(r) for r in db.execute(query, args)]
        tasks = rows("""SELECT id,title,project,status,version,owner,assignee,creator,handoff_by,
                handoff_note,evidence,acceptance FROM tasks WHERE ? IN (owner,assignee,creator,handoff_by)
                OR id IN (SELECT task FROM task_checkpoints WHERE actor=?) ORDER BY id""", (actor, actor))
        ids = {t["id"] for t in tasks}
        records = rows("""SELECT id,title,kind,duty,state,version,body,attachment FROM link_fixed_items WHERE sender=?
                    OR id IN (SELECT item FROM link_fixed_notes WHERE actor=?) ORDER BY id""", (actor, actor))
        for record in records:
            attachment = json.loads(record.pop("attachment") or "{}")
            record["file"] = {k:attachment[k] for k in ("name","source","sha256","collection") if k in attachment}
            record["notes"] = rows("SELECT version,action,body FROM link_fixed_notes WHERE item=? ORDER BY version",
                                   (record["id"],))
        record_ids = {r["id"] for r in records}
        quotes = {r["quote"] for r in db.execute("SELECT task,quote FROM link_task_quotes") if r["task"] in ids}
        quotes.update(r["quote"] for r in db.execute("SELECT item,quote FROM link_fixed_revision_sources")
                      if r["item"] in record_ids and r["quote"])
        quotes.update(r["quote"] for r in db.execute("SELECT item,quote FROM link_fixed_supporting_quotes")
                      if r["item"] in record_ids)
        quotes.update(r[0] for r in db.execute("SELECT quote FROM link_quote_relays WHERE ? IN (source_actor,recorder)", (actor,)))
        originals = [json.loads(r["document"]) for r in db.execute(
            "SELECT id,document,source_session FROM link_user_quotes ORDER BY seq")
            if r["id"] in quotes or (native and r["source_session"] == native)]
        quote_ids = {q["id"] for q in originals}
        agreements = [json.loads(r[0]) for r in db.execute("SELECT document FROM link_user_consensus ORDER BY id,revision")]
        return {"station": station["name"], "actor": actor, "seat": station["id"],
                "binding": station.get("station_binding"), "tasks": tasks, "quotes": originals,
                "agreements": [a for a in agreements if a.get("quote") in quote_ids],
                "documents": records,
                "plans": [dict(r) for r in db.execute("SELECT * FROM link_task_context ORDER BY task") if r["task"] in ids],
                "checkpoints": [dict(r) for r in db.execute("SELECT * FROM task_checkpoints ORDER BY task,version") if r["task"] in ids],
                "messages": rows("SELECT id,project,kind,brief,body FROM messages WHERE sender=? ORDER BY seq", (actor,)),
                "memories": rows("SELECT id,project,kind,body,source FROM memories WHERE actor=? ORDER BY seq", (actor,))}

    # AI-NODE: link.retirement | 外部工位回收与项目要点 | StationArchive.review | link.retirement
    # Store a digest and references. The originating tables keep their own retention policy.
    @staticmethod
    def digest_sources(sources, revision, project):
        categories = ("quotes", "agreements", "messages", "tasks", "documents", "plans", "checkpoints", "memories")
        counts = {k: len(sources[k]) for k in categories}
        return {"format": 2, "revision": revision, "station": sources["station"],
                "project": project, "counts": counts}

    @staticmethod
    def checked_note(note, sources):
        note = " ".join(note.split())
        if (not note or len(note) > 480 or re.search(
                r"(?i)https?://|[a-z]:[\\/]|\\\\|[\w.+-]+@[\w.-]+|(?:api[_ -]?key|bearer|cookie|token|password|密钥|密码)\s*[:=： ]\s*\S+|[a-z0-9_+/=-]{32,}|sk-[\w-]{10,}", note)
                or any(" ".join(str(row.get(k) or "").split()) in note
                       for group in ("quotes","messages","documents","memories","agreements")
                       for row in sources[group] for k in ("text","body","brief")
                       if len(" ".join(str(row.get(k) or "").split())) >= 12)):
            raise Problem("archive_digest_required", "请只写去标识的结论与待验证项，最多 480 字。")
        return note

    @staticmethod
    def distill(db, project, sources, note, now):
        """A quote alone is evidence, never an approved rule. Recheck revisions at query time."""
        seat = sources["seat"]
        def add(kind, fact, ref, rev=0):
            key = hashlib.sha256(json.dumps([project, kind, " ".join(fact.split())], ensure_ascii=False).encode()).hexdigest()
            db.execute("INSERT OR IGNORE INTO link_insights VALUES(?,?,?,?)", (key, project, kind, fact))
            db.execute("INSERT OR IGNORE INTO link_insight_sources VALUES(?,?,?,?,?)", (key,seat,ref,rev,now))
        add("review", note, seat)
        # Never copy free-form messages, quotes, or potentially sensitive values.
        topics = (
            (r"不要.{0,6}滚动条|讨厌滚动条|滚动条厌恶", "界面偏好 · 隐藏滚动条并保留滚动能力"),
            (r"尽可能.{0,10}图标|讨厌纯文字|可视化.{0,6}图标", "界面偏好 · 用图形与短标签表达状态"),
            (r"缓存命中|前缀稳定", "性能关注 · 复核请求前缀与缓存命中"),
            (r"上下文.{0,12}(精简|压缩|占用)|节省.{0,6}token", "效率关注 · 按需取用上下文"),
            (r"不.{0,4}(覆盖|删除|写入).{0,8}(日常|历史|用户)", "数据边界 · 保护历史与日常资料"),
        )
        for q in sources["quotes"]:
            if q.get("project") != project:
                continue
            for pattern, topic in topics:
                if re.search(pattern, q.get("text",""), re.I):
                    add("preference", topic, q["id"])
        for item in sources["agreements"]:
            if project not in item["projects"] and "*" not in item["projects"]:
                continue
            # Approved text stays in the consensus table. A newer revision invalidates this reference.
            add("agreement", "协约 " + item["id"], item["id"], item["revision"])
        for msg in sources["messages"]:
            if msg["kind"] == "handoff":
                add("handoff", "交接依据", msg["id"])
        for task in sources["tasks"]:
            if task["project"] == project:
                add("task", "任务依据", task["id"], task["version"])

    def recall(self, query):
        if not isinstance(query, str) or len(query) > 80:
            raise Problem("query_invalid", "关键词最多 80 字。")
        with self.db() as db:
            rows = db.execute("""SELECT i.kind,i.fact,COUNT(DISTINCT s.seat) AS stations,
                COUNT(*) AS evidence,MAX(s.created) AS at,MIN(s.ref) AS ref,MAX(s.rev) AS revision
                FROM link_insights i JOIN link_insight_sources s USING(key)
                WHERE i.project='os' AND i.kind IN ('review','preference','agreement')
                AND instr(lower(i.fact),lower(?))>0
                AND (i.kind!='agreement' OR s.rev=(SELECT MAX(revision) FROM link_user_consensus WHERE id=s.ref))
                AND (i.kind!='preference' OR NOT EXISTS (SELECT 1 FROM link_user_quotes q
                    WHERE json_extract(q.document,'$.supersedes')=s.ref))
                GROUP BY i.key ORDER BY at DESC,i.key LIMIT 12""", (query.strip(),))
            return [dict(row) for row in rows]

    def review(self, seat, *, summary=None, expected=None):
        with self.app.agent_access.lock:
            registry = self.app.registry()
            station = next((s for s in registry["seats"] if s["id"] == seat), None)
            if not station:
                raise Problem("station_missing", "找不到登记工位。", 404)
            with self.db() as db:
                db.execute("ATTACH DATABASE ? AS control", (str(self.app.store.path),))
                db.execute("BEGIN IMMEDIATE" if summary is not None else "BEGIN")
                old = db.execute("SELECT * FROM link_station_archives WHERE seat=?", (seat,)).fetchone()
                if old:
                    saved = json.loads(old["snapshot"])
                    rev = saved["revision"] if saved.get("format")==2 else self.revision(old["snapshot"])
                    if summary is not None and (not isinstance(summary,str) or " ".join(summary.split()) != old["summary"] or expected != rev):
                        raise Problem("archive_changed", "已有不同的整理记录，请重新读取。", 409)
                    if summary is not None:
                        self.retire_access(db, old["actor"], seat)
                    db.commit()
                    return {"archived": True, "summary": old["summary"], "successor": old["successor"],
                            "sources": saved, "revision": rev}
                actor = station["actor_id"]
                if any(s["actor_id"] == actor and s["id"] != seat and s.get("membership_state") == "active"
                       for s in registry["seats"]):
                    raise Problem("station_still_active", "同一身份仍有现役工位。", 409)
                if actor in self.app.duty_roster or (station.get("membership_state") not in ("standby", "removed") and
                    not db.execute("SELECT 1 FROM control.agent_sessions WHERE actor_id=?", (actor,)).fetchone()) or db.execute(
                        """SELECT 1 FROM control.agent_sessions WHERE actor_id=? AND state='connected'
                           AND lease_until>?""", (actor, time.time())).fetchone():
                    raise Problem("station_still_active", "值班或已连接的工位继续保留。", 409)
                project = station.get("project")
                if not project or project == "eyra-team" or seat.startswith(("program:", "team-", "fixed:")) or actor.startswith("team-"):
                    raise Problem("fixed_station", "团队工位不可回收。", 403)
                sources = self.sources(db, station)
                sources["project"] = project
                from shared_office import project_folder
                board = project_folder(self.app.office.shared_root, project) / "station-board.sqlite3"
                scopes = []
                if board.exists():
                    if board.resolve()!=board or not board.is_file() or board.stat().st_nlink!=1:
                        raise Problem("invalid_board", "共享范围来源无效。", 409)
                    db.execute("ATTACH DATABASE ? AS reservation", (str(board),))
                    scopes = [r[0] for r in db.execute("""SELECT seq FROM reservation.events e
                        WHERE actor=? AND action='begin' AND NOT EXISTS
                        (SELECT 1 FROM reservation.events WHERE ref=e.seq AND action='finish') ORDER BY seq""", (actor,))]
                sources["scopes"] = scopes
                raw = json.dumps(sources, ensure_ascii=False, sort_keys=True)
                revision = self.revision(raw)
                open_tasks = [t for t in sources["tasks"] if actor in (t["owner"], t["assignee"])
                              and t["status"] in workorders.OPEN]
                if summary is None:
                    return {"archived": False, "sources": sources, "revision": revision,
                            "scopes":scopes, "open_tasks": [t["id"] for t in open_tasks]}
                if scopes:
                    raise Problem("archive_active_scope", "仍有修改范围，请先核对并交接。",409)
                if expected != revision:
                    raise Problem("archive_changed", "工位资料已更新，请重新核对。", 409)
                if not isinstance(summary, str) or not summary.strip() or len(summary) > 6000:
                    raise Problem("archive_summary_required", "请记录原话、协约、交付或资料缺口。")
                if db.execute("""SELECT 1 FROM link_fixed_duties WHERE actor=?
                        UNION SELECT 1 FROM project_domains WHERE leader=?
                        UNION SELECT 1 FROM project_groups WHERE core_actor=?""", (actor,actor,actor)).fetchone():
                    raise Problem("station_holds_duty", "请先交接负责人职责。", 409)
                cores = {g["core_actor"] for g in registry["organizations"]}
                candidates = {s["actor_id"] for s in registry["seats"] if s.get("membership_state")=="active"} & cores
                successor = next(iter(candidates)) if open_tasks and len(candidates)==1 else None
                if open_tasks and (not successor or any(t["status"]=="delivered" or
                        t["owner"] not in (None, actor) or t["assignee"] not in (None, actor) for t in open_tasks)):
                    raise Problem("archive_needs_handoff", "请先交接或验收在途工单。", 409)
                now = time.time()
                summary = self.checked_note(summary, sources)
                self.distill(db, project, sources, summary, now)
                stored = json.dumps(self.digest_sources(sources, revision, project), ensure_ascii=False)
                db.execute("UPDATE actors SET revoked=1 WHERE id=?", (actor,))
                self.retire_access(db, actor, seat)
                try:
                    for t in open_tasks:
                        workorders.write(db, {"role":"owner","id":"owner"}, "task-assign",
                            {"id":t["id"],"version":t["version"],"assignee":successor,"note":"原工位已归档，核心领导接续原单。"}, now)
                        collaboration.event(db, "owner", "task-assign", t["id"], t["project"], "task", now)
                except Fault as error:
                    raise Problem(error.code, "工单仍有在途交接，请处理后再整理。", 409) from None
                db.execute("INSERT INTO link_station_archives VALUES(?,?,?,?,?,?)",
                           (seat, actor, summary, stored, successor, now))
                # Archive, assignments and binding release share this transaction.
                db.commit()
                return {"archived": True, "summary":summary,"revision":revision,"successor":successor,
                        "transferred_tasks":[t["id"] for t in open_tasks]}

    @staticmethod
    def revision(raw):
        return hashlib.sha256(raw.encode()).hexdigest()

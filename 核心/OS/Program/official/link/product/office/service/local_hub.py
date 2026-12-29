# @file-map:start
# 文件: link/office/service/local_hub.py
# 位置: 二环·工位服务 | 本机控制、接入、凭据、工位与租约的HTTP服务。
# 约束: 服务绑定本机并核对所有者身份；凭据与工作正文不因短暂失联清空；关闭使用租约排空
# 下游: 无已解析的项目内静态导入
# 上游: link/office/service/main.py
# 链路: 目录 CODEMAP.md → docs/CODE-MAP.json
# 验证: python -X utf8 -B -m unittest discover -s link/office/tests/service
# 目录: <module> 为导入、状态与入口接线；以下为稳定区域锚点，调用名是静态线索。
#   LocalClient | class
#   LocalClient.__init__ | function
#   LocalClient.load | function
#   LocalClient.save | function
#   LocalClient.call | function
#   LocalClient.start | function
#   LocalClient.chat_history | function
#   create_local_hub | function
# 维护: 修改接口/入口/约束后运行 scripts/code_map.py --write；具体经验写入本目录 CODEMAP.md 的经验区。
# @file-map:end
"""Local transport for the pinned coordination engine. No sockets or cloud calls."""

from __future__ import annotations

import json
import os
import secrets
import time
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
from coordination_core import hub as engine
from coordination_core.core import Fault
import canvas_history
from coordination_core.task_policy import public
from coordination_core.organization import work_project
from os_scope import accepts, local_root
from paths import relocated_os_root


ACTIVITY_LABELS = {
    "task-create": "创建任务", "task-publish": "分派任务", "task-assign": "重新分派",
    "task-claim": "开始工作", "task-release": "移交任务", "task-accept": "验收完成",
    "task-report": "执行工位上报", "task-verify": "联动工位自验",
    "task-return": "继续完善", "task-close": "关闭任务", "task-merge": "合并任务",
}
UPDATES = {"doing": "更新进度", "blocked": "遇到阻塞", "delivered": "提交验收"}


# @chain-region LocalClient | calls: Fault, FileNotFoundError, ValueError, db.execute, db.execute("SELECT id,name,role,project FROM actors WHERE id='owner' AND revoked=0").fetchone, db.execute('SELECT actor_id FROM local_identities WHERE alias=?', (identity,)).fetchone, db.execute('SELECT id,name,role,project FROM actors WHERE id=? AND revoked=0', (aid,)).fetchone, db.execute('SELECT version FROM registered_projects WHERE id=?', (project['id'],)).fetchone …
class LocalClient:
    # @chain-region LocalClient.__init__ | calls: db.execute, db.execute('SELECT version FROM registered_projects WHERE id=?', (project['id'],)).fetchone, engine.Store, secrets.token_hex, secrets.token_urlsafe, self.call, self.store.db, self.store.init
    def __init__(self, data_dir, projects, *, os_only=False):
        self.os_only = os_only
        self.project_roots = {p["id"]:root for p in projects if os_only and (root:=local_root(p))}
        self.store = engine.Store(data_dir / "office.sqlite")
        try:
            self.store.init(secrets.token_urlsafe(32))
        except Fault as error:
            if error.code != "already_initialized":
                raise
        with self.store.db() as db:
            db.execute("BEGIN IMMEDIATE")
            db.execute("CREATE TABLE IF NOT EXISTS link_office_identity(id INTEGER PRIMARY KEY CHECK(id=1), value TEXT NOT NULL)")
            db.execute("INSERT OR IGNORE INTO link_office_identity VALUES(1,?)", (secrets.token_hex(16),))
            self.office_id = db.execute("SELECT value FROM link_office_identity WHERE id=1").fetchone()[0]
            canvas_history.install(db)
            # canvas_work looks up both timestamps for each task. Keep unrelated
            # station events out of these indexes, including on an existing office.
            db.execute("CREATE INDEX IF NOT EXISTS canvas_task_activity ON events(object_id,created DESC) "
                       "WHERE topic='task' AND action!='task-claim'")
            db.execute("CREATE INDEX IF NOT EXISTS canvas_task_claim ON events(actor,object_id,created) "
                       "WHERE topic='task' AND action='task-claim'")
            db.execute(
                "CREATE TABLE IF NOT EXISTS local_identities(alias TEXT PRIMARY KEY,actor_id TEXT NOT NULL REFERENCES actors(id))"
            )
            db.execute("INSERT OR IGNORE INTO local_identities VALUES('owner','owner')")
            db.execute("CREATE INDEX IF NOT EXISTS canvas_message_reply ON messages(reply_to)")
            db.execute(
                "CREATE INDEX IF NOT EXISTS control_message_created ON messages(created,seq)"
            )
            db.execute(
                "CREATE TABLE IF NOT EXISTS control_message_stream("
                "id INTEGER PRIMARY KEY CHECK(id=1), epoch TEXT NOT NULL)"
            )
            db.execute(
                "INSERT OR IGNORE INTO control_message_stream VALUES(1,?)",
                (secrets.token_hex(32),),
            )
        for project in [
            {"id": "coordination", "name": "本地群聊", "root": "", "source": ""},
            *(p for p in projects if not os_only or accepts(p["id"]) or p["id"] in self.project_roots),
        ]:
            with self.store.db() as db:
                old = db.execute(
                    "SELECT id,name,root,source,version FROM registered_projects WHERE id=?", (project["id"],)
                ).fetchone()
            # A registry entry takes precedence over the initial control.json.
            # Migrate only the untouched research default, through the normal versioned action.
            row = dict(old) if old else project
            current = None
            if (os_only and (not old or old["version"] == 1) and row.get("name") == "Aieyra OS 研发"
                    and row.get("source") == "AGENTS.md"):
                current = relocated_os_root(row["id"], row.get("root"))
            if current and current == Path(os.environ.get("AIEYRA_RESEARCH_LINK_PROJECT", "")):
                project = {**row, "name": current.name, "root": str(current)}
            elif old:
                continue
            self.call("owner", "/v1/project-register", {
                **project, "version": old["version"] if old else 0,
                "request_id": "local-project-os-relocate-v1" if old else "local-project-" + project["id"],
            })

    # @chain-region LocalClient.load | calls: FileNotFoundError, db.execute, db.execute('SELECT actor_id FROM local_identities WHERE alias=?', (identity,)).fetchone, self.store.db
    def local_project(self, key):
        if not isinstance(key,str) or key not in self.project_roots:
            return False
        with self.store.db() as db:
            row = db.execute("SELECT id,root FROM registered_projects WHERE id=?",(key,)).fetchone()
        return bool(row and local_root(dict(row))==self.project_roots[key])

    def load(self, identity):
        with self.store.db() as db:
            row = db.execute(
                "SELECT actor_id FROM local_identities WHERE alias=?", (identity,)
            ).fetchone()
        if not row:
            raise FileNotFoundError(identity)
        return {"id": row["actor_id"]}

    # @chain-region LocalClient.save | calls: db.execute, self.store.db
    def save(self, identity, result):
        with self.store.db() as db:
            db.execute("INSERT INTO local_identities VALUES(?,?)", (identity, result["id"]))

    # @chain-region LocalClient.call | calls: Fault, ValueError, db.execute, db.execute('SELECT id,name,role,project FROM actors WHERE id=? AND revoked=0', (aid,)).fetchone, dict, parse_qs, parsed.path.removeprefix, self.load …
    def call(self, identity, path, body=None, *, publish=None, require_brief=False, on_seat_created=None,
             report_origin=None,on_report=None):
        try:
            aid = self.load(identity)["id"]
            with self.store.db() as db:
                actor = db.execute(
                    "SELECT id,name,role,project FROM actors WHERE id=? AND revoked=0", (aid,)
                ).fetchone()
            if not actor:
                raise Fault("unauthorized", 401)
            parsed = urlsplit(path)
            if self.os_only and body is not None:
                action = parsed.path.removeprefix("/v1/")
                if action in ("seat-create","seat-update","seat-control","register"):
                    # OS seats are host projections, never aliases for office actors.
                    for key in ("id","seat","seat_id","actor_id","project","work_project","project_id"):
                        value = body.get(key)
                        if isinstance(value,str) and (value=="eyra-team" or value.startswith(("program:","team-"))):
                            raise Fault("reserved_team_identity",403)
                if action in ("task-create", "task-publish", "register", "seat-create"):
                    if not (accepts(body.get("project")) or self.local_project(body.get("project"))):
                        raise Fault("project_scope_denied", 403)
                if action == "project-register" and not (accepts(body.get("id")) or body.get("id") == "coordination"
                        or isinstance(body.get("id"),str) and body["id"] in self.project_roots
                        and local_root(body)==self.project_roots[body["id"]]):
                    raise Fault("project_scope_denied", 403)
            return (
                self.store.read(
                    dict(actor), parsed.path, parse_qs(parsed.query, keep_blank_values=True)
                )
                if body is None
                else self.store.write(dict(actor), parsed.path.removeprefix("/v1/"), body, publish=publish,
                                      require_brief=require_brief, on_seat_created=on_seat_created,
                                      report_origin=report_origin,on_report=on_report)
            )
        except Fault as error:
            raise ValueError(f"{error.status}:{error.code}") from None

    # @chain-region LocalClient.start
    def start(self):
        return {"local": True}

    def canvas_work(self, *, include_contacts=True):
        with self.store.db() as db:
            db.execute("BEGIN")
            rows = db.execute(
                "WITH completed AS (SELECT id,owner,assignee,creator,updated FROM tasks "
                "WHERE status='accepted' AND completion IS NOT NULL), participants AS ("
                "SELECT id,owner AS actor,updated FROM completed UNION "
                "SELECT id,assignee,updated FROM completed UNION SELECT id,creator,updated FROM completed), "
                "recent AS (SELECT id,row_number() OVER (PARTITION BY actor ORDER BY updated DESC,id DESC) AS rank "
                "FROM participants WHERE actor IS NOT NULL) "
                "SELECT t.id,t.title,t.project,t.scope,t.status,t.owner,t.assignee,t.depends_on,t.version, "
                "t.request,t.acceptance,t.evidence,t.completion,t.accepted_by,t.creator,t.write_paths,t.created,t.updated, "
                "max(t.created,coalesce((SELECT max(e.created) FROM events e WHERE e.topic='task' "
                "AND e.object_id=t.id AND e.action!='task-claim'),0),coalesce((SELECT min(e.created) "
                "FROM events e WHERE e.topic='task' AND e.object_id=t.id AND e.actor=t.owner "
                "AND e.action='task-claim'),0)) AS activity_at, "
                "coalesce(c.sheet,json_extract(p.context,'$.sheet')) AS sheet, "
                "(SELECT count(*) FROM link_task_quotes q WHERE q.task=t.id) AS quote_count, "
                "(SELECT json_group_array(json_array(at,summary)) FROM (SELECT a.at,a.summary FROM station_task_activity a WHERE a.task=t.id "
                "AND (a.event LIKE 'checkpoint/%' OR (a.event LIKE 'report-%' AND t.completion IS NULL)) "
                "ORDER BY a.at DESC,a.seq DESC LIMIT 2)) AS handoff, "
                "(SELECT json_group_array(json_array(sent_at,brief)) FROM (SELECT d.sent_at,d.brief FROM office_delivery_index d WHERE d.task=t.id "
                "AND d.is_check=0 AND coalesce(d.priority,'')!='silent' AND trim(d.brief)!='' "
                "ORDER BY d.sent_at DESC,d.delivery_id DESC LIMIT 2)) AS supplement, "
                "(SELECT json_array(d.sent_at,d.brief) FROM office_delivery_index d WHERE d.source=p.sender "
                "AND d.request_id='route-'||p.item_id AND d.is_check=0 AND coalesce(d.priority,'')!='silent' "
                "AND trim(d.brief)!='' ORDER BY d.sent_at DESC,d.delivery_id DESC LIMIT 1) AS dispatch FROM tasks t "
                "LEFT JOIN link_task_context c ON c.task=t.id LEFT JOIN task_publications p ON p.task_id=t.id "
                "WHERE t.status IN ('planned','doing','blocked','delivered') OR t.id IN ("
                "SELECT id FROM recent WHERE rank<=5) ORDER BY t.id"
            )
            tasks = [public(row) for row in rows]
            for task in tasks:
                events = []
                report = task.get("completion") or {}
                if report.get("completed"):
                    events.append((report.get("reported_at") or task["updated"], report["completed"], "result"))
                for source in ("handoff", "supplement"):
                    events.extend((at, summary, source) for at, summary in json.loads(task.pop(source)))
                dispatch = task.pop("dispatch")
                if dispatch:
                    events.append((*json.loads(dispatch), "dispatch"))
                if events:
                    # Stable order keeps the report first on a tie, then the newest source record.
                    events.sort(key=lambda event: event[0], reverse=True)
                    for key, (at, summary, kind) in zip(("latest_progress","previous_progress"), events):
                        task[key] = {"at": at, "summary": summary, "kind": kind}
            contacts = [dict(row) for row in db.execute(
                "SELECT source,target,project,kind,reason,at FROM canvas_history WHERE kind<>'work' ORDER BY at DESC"
            )] if include_contacts else []
            # Keep the last change of assignment even after its task leaves the open board.
            starts = dict(db.execute("""
                SELECT actor,max(at) FROM (
                    SELECT assignee AS actor,created AS at FROM tasks
                    UNION ALL SELECT owner,created FROM tasks
                    UNION ALL SELECT actor,min(created) FROM events
                        WHERE topic='task' AND action='task-claim' GROUP BY actor,object_id
                    UNION ALL SELECT target,min(updated) FROM task_dispatches GROUP BY target,task_id
                ) WHERE actor IS NOT NULL GROUP BY actor
            """))
            return tasks, contacts, starts

    def canvas_activity(self, seat_id, before=None, recent=False):
        """Show task events with user-facing labels and omit internal dialogue."""
        now = time.time()
        scope = "all"
        params = {"before": before or 9223372036854775807, "since": now-15 if recent else 0,
                  "now": now, "limit": 13 if recent else 41}
        clauses = ["e.topic='task'", "e.seq<:before", "e.created>=:since"]
        with self.store.db() as db:
            if seat_id:
                seat = db.execute("SELECT actor_id,project FROM seats WHERE id=?", (seat_id,)).fetchone()
                if not seat:
                    raise ValueError("seat_missing")
                project = work_project(db, seat["actor_id"], seat["project"])
                params.update(actor=seat["actor_id"], project=project)
                leader = db.execute(
                    "SELECT g.projects_json FROM governance g JOIN actors a ON a.id=g.actor_id "
                    "WHERE g.actor_id=:actor AND g.role='leader' AND a.revoked=0 "
                    "AND (g.expires_at=0 OR g.expires_at>:now)", params
                ).fetchone()
                projects = json.loads(leader[0]) if leader else []
                if "*" not in projects:
                    scope = "project" if project in projects else "related"
                    clauses.append("(t.project=:project OR :actor IN (t.creator,t.owner,t.assignee))"
                                   if scope == "project" else ":actor IN (e.actor,t.creator,t.owner,t.assignee)")
            actions = ",".join("'" + action + "'" for action in ACTIVITY_LABELS)
            rows = db.execute(f"""
                SELECT e.seq,e.actor AS sender,e.action,e.created,t.title,coalesce(s.status,t.status) AS status,
                       a.name AS sender_name,p.name AS project_name
                FROM events e JOIN tasks t ON t.id=e.object_id
                LEFT JOIN task_event_states s ON s.seq=e.seq
                LEFT JOIN actors a ON a.id=e.actor
                LEFT JOIN registered_projects p ON p.id=t.project
                WHERE {" AND ".join(clauses)}
                AND (e.action IN ({actions}) OR (e.action='task-update' AND (s.status IS NOT NULL OR e.created=t.updated)))
                AND (e.action!='task-claim' OR NOT EXISTS (
                    SELECT 1 FROM events prior WHERE prior.topic='task' AND prior.object_id=e.object_id
                      AND prior.actor=e.actor AND prior.action='task-claim' AND prior.seq<e.seq
                      AND prior.seq>coalesce((
                        SELECT max(handoff.seq) FROM events handoff WHERE handoff.object_id=e.object_id
                          AND handoff.action IN ('task-release','task-return') AND handoff.seq<e.seq
                      ),0)
                ))
                ORDER BY e.seq DESC LIMIT :limit
            """, params).fetchall()
        entries = [
            {"id": "task-" + str(row["seq"]), "seq": row["seq"], "sender": row["sender"],
             "sender_name": row["sender_name"], "created": row["created"], "project": row["project_name"],
             "label": ACTIVITY_LABELS.get(row["action"]) or UPDATES.get(row["status"], "更新任务"),
             "title": row["title"]}
            for row in reversed(rows[:-1] if len(rows) == params["limit"] else rows)
        ]
        return {"scope": scope, "messages": entries,
                "before": entries[0]["seq"] if len(rows) == params["limit"] else None}

    def canvas_chat(self, seat_id, before=None, recent=False, speakers=False, summaries=False):
        """Select conversations before paging, including reply chains across pages."""
        with self.store.db() as db:
            db.execute("BEGIN")
            now = time.time()
            limit = 12 if recent else 40
            params = {"before": before or 9223372036854775807, "now": now,
                      "since": now-86400 if speakers else now-15 if recent else 0, "limit": limit+1}
            # A confirmed station delivery can be indexed after a newer conversation.
            # The public cursor identifies a row; its timestamp and sequence break ties.
            if before is not None:
                anchor = db.execute("""SELECT coalesce(m.created,d.created) FROM station_chat_order o
                    LEFT JOIN messages m ON m.id=o.id LEFT JOIN station_chat_deliveries d ON d.id=o.id
                    WHERE o.seq=?""", (before,)).fetchone()
                if anchor and anchor[0] is not None:
                    params["now"] = min(now, anchor[0])
                else:
                    params["now"] = -1
            scope, membership, direct = "all", "", ""
            if seat_id:
                seat = db.execute("SELECT actor_id FROM seats WHERE id=?", (seat_id,)).fetchone()
                if not seat:
                    raise ValueError("seat_missing")
                scope = "related"
                params["actor"] = seat["actor_id"]
                membership = """AND (m.sender=:actor OR p.sender=:actor
                    OR :actor IN (SELECT value FROM json_each(m.mentions))
                    OR instr(m.body,'[发送给 ' || :actor || ']' || char(10))=1
                    OR instr(m.body,'[发送给 ' || :actor || ']' || char(13) || char(10))=1)"""
                direct = "AND :actor IN (d.source,d.target)"
            query = """
                SELECT o.seq,m.id,m.sender,a.name AS sender_name,m.body,m.brief,m.kind,m.created,m.mentions,m.reply_to,
                       pa.name AS reply_name,rp.name AS project_name,1 AS original_available,p.sender AS reply_actor
                FROM messages m JOIN actors a ON a.id=m.sender JOIN station_chat_order o ON o.id=m.id
                LEFT JOIN registered_projects rp ON rp.id=m.project
                LEFT JOIN messages p ON p.id=m.reply_to LEFT JOIN actors pa ON pa.id=p.sender
                WHERE m.created BETWEEN :since AND :now AND (m.created<:now OR o.seq<:before)
                  AND CASE WHEN json_valid(m.body) THEN COALESCE(json_extract(m.body,'$.state'),'')!='dispatch_intent' ELSE 1 END
                  AND NOT EXISTS (SELECT 1 FROM station_chat_deliveries n WHERE n.source=m.sender
                    AND n.request_id LIKE 'notice-%' AND instr(m.body,'[leader-notification:'||n.request_id||'] ')=1)
            """ + membership + """
                UNION ALL SELECT o.seq,d.id,d.source,a.name,
                    coalesce(d.body,substr(n.body,length('[leader-notification:'||d.request_id||'] ')+1),''),
                    coalesce(d.brief,n.brief,''),'direct',d.created,json_array(d.target),NULL,NULL,rp.name,
                    (d.body IS NOT NULL OR n.body IS NOT NULL),NULL
                FROM station_chat_deliveries d JOIN station_chat_order o ON o.id=d.id
                JOIN actors a ON a.id=d.source LEFT JOIN registered_projects rp ON rp.id=d.project
                LEFT JOIN messages n ON n.sender=d.source AND d.request_id LIKE 'notice-%'
                    AND instr(n.body,'[leader-notification:'||d.request_id||'] ')=1
                WHERE d.created BETWEEN :since AND :now AND (d.created<:now OR o.seq<:before)
            """ + direct
            if summaries:
                # Never return private deliveries, message bodies, or station credentials to the canvas.
                # Filter before ranking so direct messages cannot displace a public update.
                rows = db.execute("""
                    SELECT seq,id,sender,brief,created,mentions,reply_name,project_name FROM (
                      SELECT m.*,row_number() OVER
                        (PARTITION BY sender ORDER BY created DESC,seq DESC) AS rank
                      FROM (""" + query + """) m
                      WHERE m.kind!='direct' AND trim(coalesce(m.brief,''))!=''
                        AND instr(m.body,'[发送给 ')!=1 AND instr(m.body,'[leader-notification:')!=1
                    ) WHERE rank<=4 ORDER BY created,seq
                """, params).fetchall()
                return {"scope":"bubbles", "messages":[{**dict(r),"mentions":json.loads(r["mentions"])}
                                                        for r in rows]}
            if speakers:
                # Supply the canvas queue in one poll, including messages sent while it was hidden.
                rows = db.execute("SELECT * FROM (SELECT m.*,row_number() OVER "
                                  "(PARTITION BY sender ORDER BY created DESC,seq DESC) AS rank FROM (" +
                                  query + ") m WHERE trim(coalesce(m.brief,''))<>'' OR "
                                  "(m.original_available AND trim(m.body)<>'')) "
                                  "WHERE rank<=4 ORDER BY created DESC,seq DESC", params).fetchall()
                limit = len(rows)
            else:
                rows = db.execute("SELECT * FROM (" + query + ") ORDER BY created DESC,seq DESC LIMIT :limit", params).fetchall()
            return {"scope": scope, "messages": [{**dict(r), "mentions": json.loads(r["mentions"]),
                                                  "original_available":bool(r["original_available"])}
                                                 for r in reversed(rows[:limit])],
                    "before": rows[limit-1]["seq"] if len(rows) > limit else None}

    # @chain-region LocalClient.chat_history | calls: db.execute, db.execute("SELECT id,name,role,project FROM actors WHERE id='owner' AND revoked=0").fetchone, dict, len, list, reversed, self.store.db, self.store.messages …
    def chat_history(self, before=None):
        end = time.time()
        start = None
        # Display window only: old messages remain in the local office database.
        with self.store.db() as db:
            actor = dict(
                db.execute(
                    "SELECT id,name,role,project FROM actors WHERE id='owner' AND revoked=0"
                ).fetchone()
            )
            rows = self.store.messages(
                db,
                actor,
                "m.created<=? AND m.seq<?",
                (end, before or 9223372036854775807),
                True,
                101,
            )
        return {
            "messages": list(reversed(rows[:100])),
            "has_more": len(rows) > 100,
            "next_before": rows[99]["seq"] if len(rows) > 100 else None,
            "window_start": start,
            "window_end": end,
            "retention_hours": None,
        }


# @chain-region create_local_hub | calls: LocalClient, config.get, hub_type.__new__
def create_local_hub(config, data_dir, hub_type, *, os_only=False):
    value = hub_type.__new__(hub_type)
    value.config = {
        **config,
        "hub_read_identity": "owner",
        "hub_user_identity": "owner",
        "hub_management_identity": "owner",
        "hub_registry_identity": "owner",
        "hub_operations_identity": "owner",
    }
    value.client = LocalClient(data_dir, config.get("local_projects", []), os_only=os_only)
    value.is_local = True
    return value

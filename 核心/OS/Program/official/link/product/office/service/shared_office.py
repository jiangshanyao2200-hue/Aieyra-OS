"""ProjectContext supplies the station CLI with its assigned work, source root and applicable AGENTS.md."""

import hashlib
import json
import os
from pathlib import Path
import re
import time

from coordination_core import task_policy
from coordination_core.core import Fault, ident, overlaps, text
from coordination_core.registry import manager, project_leaders
from coordination_core.organization import work_project
from os_agenda import public_title
from service_common import Problem
from station_channel import observed_time


def project_folder(root, project, *, create=True):
    # Project IDs are case-sensitive and can contain Windows reserved characters.
    # Local station tools may use Python 3.11. Keep the same Windows-safe
    # directory names as the embedded interpreter for the allowed ASCII subset.
    reserved = getattr(os.path, "isreserved", None)
    plain = re.fullmatch(r"[a-z0-9][a-z0-9_-]{0,99}", project) and not (
        reserved(project) if reserved else re.fullmatch(r"con|prn|aux|nul|(?:com|lpt)[1-9]", project)
    )
    name = project if plain else "~" + hashlib.sha256(project.encode()).hexdigest()
    base = root.resolve()
    folder = base / "projects" / name
    handoffs = folder / "handoffs"
    if handoffs.resolve() != handoffs:
        raise Problem("shared_directory_redirected", "共享目录位置已改变。", 409)
    if not create:
        return folder
    try:
        handoffs.mkdir(parents=True, exist_ok=True)
    except OSError:
        raise Problem("shared_directory_unavailable", "无法使用本项目的共享目录。", 503) from None
    return folder


def station_names(seats):
    return {s["actor_id"]: s["name"] for s in seats
            if s.get("membership_state") in ("active", "standby")}


def task_reference(app, peer, task_id):
    """Describe cross-project task access without granting task writes."""
    task_id = ident(task_id)
    names = station_names(app.registry()["seats"])
    with app.hub.client.store.db() as db:
        row = db.execute("SELECT * FROM tasks WHERE id=?", (task_id,)).fetchone()
        if not row:
            raise Problem("task_missing", "未找到工单。", 404)
        task_project = row["project"]
        viewer_project = work_project(db, peer["actor_id"], peer["project"])
        owner_id = row["owner"] or row["assignee"] or row["creator"]
        owner = db.execute(
            "SELECT id,name,project FROM actors WHERE id=?", (owner_id,)
        ).fetchone()
        group = db.execute(
            "SELECT g.id,g.name,g.core_actor FROM project_groups g "
            "JOIN project_domains d ON d.group_id=g.id WHERE d.project=?",
            (task_project,),
        ).fetchone()
        viewer_domain = db.execute(
            "SELECT 1 FROM project_domains WHERE group_id=? AND project=? AND leader=?",
            (group["id"], viewer_project, peer["actor_id"]),
        ).fetchone() if group else None
        authorized = task_project == viewer_project or bool(
            group and (peer["actor_id"] == group["core_actor"] or viewer_domain)
        )
        if not authorized:
            viewer = db.execute("SELECT id,role FROM actors WHERE id=?", (peer["actor_id"],)).fetchone()
            authorized = bool(viewer and manager(db, viewer, task_project))
        core_actor = group["core_actor"] if group else None
        required_actor = core_actor or owner_id
        result = {
            "authorized": authorized,
            "mode": "read_only",
            "task": task_id,
            "permitted_project": viewer_project,
            "task_project": task_project,
            "current_owner": {**dict(owner), "name": names.get(owner_id, owner["name"])} if owner else {"id": owner_id},
            "required_actor": required_actor,
            "core_actor": core_actor,
            "next_command": (
                "只读引用已允许；提交证据或接手仍需原项目负责人或核心领导明确授权。"
                if authorized else
                "请由 required_actor 确认后，再请求转交或验收。"
            ),
        }
        if authorized:
            result["task_view"] = task_policy.public(row)
            result["organization"] = (
                {"id": group["id"], "name": group["name"], "core_actor": core_actor}
                if group else None
            )
        return result


def work_status(seat, now):
    report = (seat.get("runtime") or {}).get("work_report")
    if report and "public_title" in report and not public_title(report["public_title"]):
        # Old rows predate validation. Do not change the underlying report.
        report = {key: value for key, value in report.items() if key != "public_title"}
    current = seat.get("work_report_current")
    if current is None:
        # A fresh report may simply say "idle". Never infer work from a timestamp.
        state = (seat.get("presence") or {}).get("state") or (seat.get("runtime") or {}).get("state")
        current = bool(state in ("running", "waiting_user") and seat.get("connected")
                       and report and report.get("summary") and -60 <= now-observed_time(report.get("at")) <= 180)
    if report and "expected_until" in report:
        facts = public_presence(seat)
        if (not facts["expected_until"] or facts["expected_until"] != report["expected_until"]
                or abs(observed_time(report.get("at")) - observed_time(facts["reported_at"])) >= .001):
            report = {k:v for k,v in report.items() if k != "expected_until"}
    return {"last_work_report": report, "work_report_current": current}


def active_tasks_by_actor(tasks):
    assigned = {}
    for task in tasks:
        if task["status"] in task_policy.ACTIVE:
            summary = {key: task[key] for key in ("id", "title", "status", "scope", "write_paths")}
            for actor in {task["owner"], task["assignee"]} - {None}:
                assigned.setdefault(actor, []).append(summary)
    return assigned


def public_presence(source, *, in_progress=False):
    # Project and leader views expose the same public evidence as awareness.
    # Never use an open task or an unexpired heartbeat to manufacture "running".
    runtime = source.get("runtime") or {}
    presence = source.get("presence") or {}
    link = source.get("link_test") or {}
    state = presence.get("state") or source.get("runtime_state") or runtime.get("state") or "unknown"
    transport = source.get("transport") or runtime.get("session_state")
    # A worker may start a different turn after returning idle. Once contact
    # expires, an outstanding ticket needs a new report, not a standby badge.
    inbox = (source.get("channel") or {}).get("receive_mode") in ("manual", "turn_end")
    pending = in_progress and inbox and transport == "expired" and state == "idle"
    invalid = source.get("binding_invalid") or presence.get("binding_invalid")
    reported_at = source.get("reported_at") or runtime.get("runtime_reported_at")
    expected = source.get("expected_until") or presence.get("expected_until")
    since, until = observed_time(reported_at), observed_time(expected)
    if (state not in ("running", "deferred") or invalid
            or transport not in ("connected", "expired")
            or not (0 < since < until <= since + 14400)):
        expected = None
    return {
        "connected": bool(source.get("connected")),
        "runtime_state": "deferred" if pending else state,
        **({"binding_invalid": True} if invalid else {}),
        **({"last_observed_state": "idle"} if pending or (state == "deferred" and
             source.get("last_observed_state") == "idle" and transport == "expired") else {}),
        "transport": transport,
        "communication": source.get("communication") or link.get("communication") or "on_demand",
        "reported_at": reported_at,
        "expected_until": expected,
    }


def station_activity(work, tasks, seat=None):
    report = work["last_work_report"]
    facts = public_presence(seat if seat is not None else work,
                            in_progress=any(t.get("status") in ("doing", "blocked") for t in tasks))
    public = {k:report[k] for k in ("summary","at") if k in report} if report else None
    if (public and facts["expected_until"] and report.get("expected_until") == facts["expected_until"]
            and abs(observed_time(report.get("at")) - observed_time(facts["reported_at"])) < .001):
        public["expected_until"] = facts["expected_until"]
    return {
        **facts,
        "last_work_report": public,
        "work_report_current": work["work_report_current"],
        "active_tasks": tasks,
    }


def awareness(canvas, peer, root, project=None, include_handoffs=True):
    project = project or next((s["project"] for s in canvas["seats"] if s["actor_id"] == peer["actor_id"]), peer["project"])
    folder = project_folder(root, project)
    grants = {g["actor_id"]:g for g in canvas["governance"] if g["active"]}
    stations = []
    now = time.time()
    in_progress = {actor for t in canvas["tasks"]
                   if t["project"] == project and t["status"] in ("doing", "blocked")
                   for actor in (t.get("owner"), t.get("assignee")) if actor}
    for seat in canvas["seats"]:
        if seat["project"] != project or seat.get("membership_state") != "active":
            continue
        actor = seat["actor_id"]
        grant = grants.get(actor, {})
        scopes = grant.get("projects", [])
        role = grant["role"] if project in scopes or "*" in scopes else "member"
        if role == "leader" and "*" in scopes:
            role = "core"
        runtime = seat.get("runtime", {})
        presence = seat.get("presence") or {}
        stations.append({
            "id":seat["id"], "actor_id":actor, "name":seat["name"], "role":role,
            **({"responsibility": seat["responsibility"]} if seat.get("responsibility") else {}),
            "native_session_id":(seat.get("station_binding") or {}).get("native_session_id"),
            "engineer":(seat.get("identity") or {}).get("engineer"),
            "channel":seat.get("channel"),
            **public_presence(seat, in_progress=actor in in_progress),
            "joined":seat.get("created"),
            "last_seen":seat.get("last_contact"), **work_status(seat, now),
            "inbound":(seat.get("link_test") or {}).get("inbound", "unverified"),
            "first_send":(seat.get("link_test") or {}).get("outbound","unverified"),
            "receipt":(seat.get("link_test") or {}).get("receipt","unverified"),
            "receive_reason":(seat.get("link_test") or {}).get("reason"),
            "observed_source":presence.get("source", "agent_report" if runtime else None),
        })
    # Metadata only. The files themselves stay on the local filesystem.
    recent = []
    for file in (folder / "handoffs").iterdir() if include_handoffs else ():
        try:
            if file.name.startswith(".") or file.resolve() != file or not file.is_file():
                continue
            stat = file.stat()
        except (FileNotFoundError, PermissionError):
            continue
        recent.append({"path":file.relative_to(folder).as_posix(), "bytes":stat.st_size, "updated":stat.st_mtime})
    recent.sort(key=lambda f: (-f["updated"],f["path"]))
    actors = {s["actor_id"] for s in stations}
    contacts = [c for c in canvas["contacts"] if c["source"] in actors and c["target"] in actors
                and (not c.get("project") or c["project"] == project)]
    leaders = project_leaders(canvas["governance"], project)
    names = station_names(canvas["seats"])
    parent = next((g for g in canvas.get("organizations",[]) if any(d["project"]==project for d in g["domains"])
                   or g["core_actor"]==peer["actor_id"] and project==peer["project"]), None)
    team = None
    if parent:
        domains = {d["project"] for d in parent["domains"]}
        team = {"id":parent["id"],"name":parent["name"],"core_actor":parent["core_actor"],
                "shared_folder":str(project_folder(root,parent["id"])),
                "stations":[{"actor_id":s["actor_id"],"name":s["name"],"work_domain":s["project"]}
                            for s in canvas["seats"] if s.get("membership_state")=="active"
                            and (s["actor_id"]==parent["core_actor"] or s["project"] in domains)]}
    return {
        "as_of":now, "project":project, "self":peer["actor_id"], "stations":stations,
        "parent_project":team,
        "leader": (next(({"actor_id":g["actor_id"], "name":names.get(g["actor_id"], g["name"])}
                         for g in canvas["governance"] if g["actor_id"] == leaders[0]), None)
                   if len(leaders) == 1 else None),
        "tasks":[t for t in canvas["tasks"] if t["project"] == project and t["status"] in task_policy.ACTIVE],
        "awaiting_self_report":[t for t in canvas["tasks"] if t["project"] == project and t["status"] == "delivered"],
        "contacts":contacts,
        "shared_folder":str(folder), "handoffs":recent[:32], "more_handoffs":len(recent)>32,
    }


def attach_own_checkpoints(db, actor, tasks):
    """Expose only the signed revision of this assignee's checkpoint, never its document."""
    mine = {t["id"]:t for t in tasks if t.get("owner") == actor or t.get("assignee") == actor}
    if not mine:
        return
    for row in db.execute("""SELECT t.id AS task, c.version, c.updated, c.actor,
                    json_extract(c.document,'$.state') AS state,
                    json_extract(c.document,'$.binding_version') AS revision,
                    json_type(c.document,'$.binding_version') AS revision_type
                FROM tasks t JOIN task_checkpoints c
                  ON c.task=t.id AND c.version=(SELECT max(version) FROM task_checkpoints WHERE task=t.id)
                WHERE t.owner=? OR t.assignee=?""", (actor, actor)):
        if row["task"] not in mine:
            continue
        head = {k:row[k] for k in ("version","state","updated")}
        if row["actor"] != actor:
            head["binding_invalid"] = True
        elif row["revision_type"] == "integer" and row["revision"] > 0:
            head["binding_version"] = row["revision"]
        elif row["revision_type"] is not None:
            head["binding_invalid"] = True
        mine[row["task"]]["checkpoint"] = head


class ProjectContext:
    def __init__(self, app):
        self.app = app
        self.db = app.hub.client.store.db
        with self.db() as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS link_user_quotes(
                  seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, document TEXT NOT NULL,
                  source_session TEXT NOT NULL, message_ref TEXT NOT NULL, UNIQUE(source_session, message_ref));
                CREATE TABLE IF NOT EXISTS link_quote_relays(
                  quote TEXT NOT NULL REFERENCES link_user_quotes(id), source_delivery TEXT NOT NULL,
                  received_delivery TEXT NOT NULL, source_actor TEXT NOT NULL, recorder TEXT NOT NULL,
                  PRIMARY KEY(quote,source_delivery,received_delivery));
                CREATE TABLE IF NOT EXISTS link_task_quotes(
                  task TEXT REFERENCES tasks(id), quote TEXT REFERENCES link_user_quotes(id), PRIMARY KEY(task,quote));
                CREATE TABLE IF NOT EXISTS link_quote_progress(
                  quote TEXT PRIMARY KEY REFERENCES link_user_quotes(id), actor TEXT NOT NULL,
                  revision INTEGER NOT NULL, pending INTEGER NOT NULL, parts TEXT NOT NULL);
                CREATE INDEX IF NOT EXISTS link_quote_progress_actor ON link_quote_progress(actor,pending);
                CREATE TABLE IF NOT EXISTS user_input_offsets(native TEXT PRIMARY KEY,file_id TEXT,offset INTEGER);
                CREATE TABLE IF NOT EXISTS link_task_context(
                  task TEXT PRIMARY KEY REFERENCES tasks(id), sheet TEXT, baseline TEXT);
                CREATE TABLE IF NOT EXISTS link_user_consensus(
                  id TEXT NOT NULL, revision INTEGER NOT NULL, document TEXT NOT NULL, PRIMARY KEY(id,revision));
            """)

    def project(self, peer, project=None, write=False):
        registry = self.app.registry()
        default = (next((s["project"] for s in registry["seats"] if s["actor_id"] == peer["actor_id"]),
                        peer["project"]) if peer else None)
        chosen = project or default
        if write and self.app.local_link:
            from os_scope import accepts, collaborates
            if not collaborates(self.app,chosen) or (peer and peer["project"]!=chosen and
                    not (accepts(chosen) and accepts(peer["project"]))):
                raise Problem("project_scope_denied", "请选择本人已登记的项目。", 403)
        item = next((row for row in registry["projects"] if row["id"] == chosen), None)
        if not item:
            raise Problem("project_missing", "未登记该项目。", 404)
        if peer and (write or peer["project"] != chosen):
            if not self.app.agent_access.is_leader(peer, chosen):
                raise Problem("project_scope_denied", "请使用项目负责人或总领导工位。", 403)
        return registry, item

    def status(self, canvas, peer, query):
        if set(query) - {"project", "view", "since"}:
            raise Problem("invalid_status_query", "可查询项目、视图和上次游标。")
        actor = peer["actor_id"]
        def pending_inputs(own):
            return self.requirements(own, limit=5, pending_only=True) if own else {"items":[],"pending":0}
        duties = self.app.fixed_stations.for_agent(canvas["fixed_stations"], actor)
        with self.db() as db:
            verifications = [dict(r) for r in db.execute("""SELECT t.id,t.project,t.title,t.owner,
                json_extract(t.completion,'$.completed') AS completed,json_extract(t.completion,'$.remaining') AS remaining,
                t.acceptance,t.version FROM task_verifiers v JOIN tasks t ON t.id=v.task
                WHERE v.actor=? AND v.finished=0 ORDER BY t.updated,t.id""",(actor,))]
        actor_seat = next((s for s in canvas["seats"] if s.get("actor_id")==actor
                           and s.get("membership_state") == "active" and s.get("project") == peer["project"]), None)
        binding = (actor_seat or {}).get("station_binding") or {}
        revision = binding.get("version")
        own_revision = ({"binding_version":revision} if type(revision) is int and revision > 0
                        and binding.get("native_session_id") else {})
        pending = {"total":0,"by_priority":{"urgent":0,"normal":0,"legacy":0}}
        if binding and binding.get("native_session_id"):
            keys, total, counts = self.app.office.switch.inbox(actor, binding)
            pending = {"total":total,"by_priority":counts,"next_id":keys[0] if keys else None}
        owned = [g for g in canvas.get("organizations", []) if g["core_actor"] == actor]
        group = next((g for g in owned if g["id"] == query.get("project")), None)
        if not query.get("project") and len(owned) == 1:
            group = owned[0]
        if group:
            projects = {d["project"] for d in group["domains"]}
            stations = [s for s in canvas["seats"] if s.get("membership_state") == "active" and
                        (s["actor_id"] == actor or s["project"] in projects)]
            own = next((s for s in stations if s["actor_id"] == actor), {})
            now = time.time()
            work = work_status(own, now)
            # join asks for assigned work even when this actor leads the whole project.
            assigned = query.get("view") == "assigned"
            domain_tasks = [t for t in canvas["tasks"] if t["project"] in projects or actor in (t["owner"], t["assignee"])]
            station_tasks = active_tasks_by_actor(domain_tasks)
            tasks = [t for t in domain_tasks if actor in (t["owner"], t["assignee"])] if assigned else domain_tasks
            station_project = own.get("project") or peer["project"]
            workspace = next(p for p in canvas["projects"] if p["id"] == station_project)
            result = {"project": group["id"], "organizations": [group], "fixed_stations": duties, "station_inbox":pending,
                      "workspace": workspace["root"], "consensus": self.consensus(workspace),
                      "parent_project":{"id":group["id"],"name":group["name"],"core_actor":actor,
                          "shared_folder":str(project_folder(self.app.office.shared_root,group["id"])),
                          "stations":[{"actor_id":s["actor_id"],"name":s["name"],"work_domain":s["project"]} for s in stations]},
                      "pending_verifications":verifications,
                      "self": {"actor_id":actor, "name":own.get("name"), "role":"core", **own_revision,
                               "inbound":(own.get("link_test") or {}).get("inbound"),
                               **public_presence(own, in_progress=any(t["status"] in ("doing", "blocked")
                                                for t in station_tasks.get(actor, []))),
                               "channel":own.get("channel"),
                               "work_report_current":work["work_report_current"],
                               **({"work":work["last_work_report"]["summary"]} if work["work_report_current"] else {})},
                      "leader": {"actor_id":actor, "name":own.get("name")},
                      "stations":[{**{k:s[k] for k in ("id","actor_id","name","project","connected")},"channel":s.get("channel"),
                                   **station_activity(work_status(s, now), station_tasks.get(s["actor_id"], []), s)} for s in stations],
                      "tasks":[dict(t) for t in tasks if t["status"] in task_policy.ACTIVE],
                      "awaiting_self_report":[dict(t) for t in tasks if t["status"]=="delivered" and (not assigned or t["owner"]==actor)]}
            with self.db() as db:
                attach_own_checkpoints(db, actor, result["tasks"] + result["awaiting_self_report"])
            if "duty_roster" in canvas:
                result["duty_roster"] = canvas["duty_roster"]
            result["user_requirements"]=pending_inputs(own.get("id"))
            cursor = hashlib.sha256(json.dumps(result, sort_keys=True).encode()).hexdigest()[:20]
            if query.get("since") == cursor:
                return {"cursor":cursor, "unchanged":True, "as_of":time.time()}
            return {**result, "cursor":cursor, "as_of":time.time()}
        # The office entry also serves the assigned view of a fixed-duty operator from another project.
        office_entry = (query.get("project") == "os" and peer["project"] != "os"
                        and query.get("view") != "project" and any(r["assigned"] == actor for r in duties))
        _, project = self.project(peer, None if office_entry else query.get("project"))
        view = awareness(canvas, peer, self.app.office.shared_root, project["id"],
                         include_handoffs=query.get("view") == "project")
        if query.get("view") == "project":
            if "duty_roster" in canvas:
                view["duty_roster"] = canvas["duty_roster"]
            return {**view, "fixed_stations": duties, "station_inbox":pending,"pending_verifications":verifications}
        own = next((row for row in view["stations"] if row["actor_id"] == actor), None)
        if own is None and peer["project"] != project["id"] and actor_seat:
            seat = actor_seat
            own = {"actor_id": actor, "name": seat["name"], "project": seat["project"],
                        "connected": seat["connected"], "inbound": (seat.get("link_test") or {}).get("inbound"), "channel":seat.get("channel"),
                        **public_presence(seat),
                        **({"responsibility": seat["responsibility"]} if seat.get("responsibility") else {}),
                        **work_status(seat, view["as_of"])}
        task_rows = view["tasks"] if query.get("project") and query.get("view") != "assigned" and not office_entry else canvas["tasks"]
        mine = [row for row in task_rows
                if row["status"] in task_policy.ACTIVE and actor in (row["owner"], row["assignee"])]
        related = {other for row in view["contacts"] if actor in (row["source"], row["target"])
                   for other in (row["source"], row["target"]) if other != actor}
        leaders = project_leaders(canvas["governance"], project["id"])
        related.update(leaders)
        if actor in leaders:
            related.update(seat["actor_id"] for seat in view["stations"])
        local_tasks = [task for task in mine if task["project"] == project["id"]]
        my_ids = {task["id"] for task in local_tasks}
        dependencies = {item for task in local_tasks for item in task["depends_on"]}
        my_paths = {path for task in local_tasks for path in (task["write_paths"] or [task["scope"]])}
        # Discover peers before a claim. Only the existing lease/ownership check below creates blockers.
        for task in view["tasks"]:
            if task["id"] in my_ids:
                related.update((task["creator"], task["owner"], task["assignee"]))
            elif (task["id"] in dependencies or my_ids.intersection(task["depends_on"])
                  or any(overlaps(path, other) for path in my_paths for other in (task["write_paths"] or [task["scope"]]))):
                related.update((task["owner"], task["assignee"]))
        related.discard(actor)
        if own:
            own = {**own, **own_revision}
            own.pop("last_seen", None)
            report = own.pop("last_work_report", None)
            if report and own["work_report_current"]:
                own["work"] = report["summary"]
        work = [{k:t[k] for k in ("id", "project", "title", "status", "scope", "write_paths",
                                  "version", "depends_on", "quote_count")} for t in mine]
        # Ownership and permission are distinct. Publish only the requester's
        # own role, never infer authority from a task appearing in this list.
        for task, item in zip(mine, work):
            for role in ("owner", "assignee"):
                if task.get(role) == actor:
                    item[role] = actor
        awaiting = [dict(t) for t in canvas["tasks"] if t["status"] == "delivered" and t["owner"] == actor]
        with self.db() as db:
            attach_own_checkpoints(db, actor, work + awaiting)
            conflicts = [{**conflict, "for": row["id"]} for row in mine if row["status"] in task_policy.ACTIVE
                         for conflict in task_policy.scope_conflicts(db, {
                             **row, "write_paths": json.dumps(row["write_paths"]),
                         }, time.time())]
        seat_id=(actor_seat or {}).get("id")
        station_tasks = active_tasks_by_actor(view["tasks"])
        result = {"project": project["id"], "parent_project":view["parent_project"],"self": own, "leader": view["leader"], "tasks": work,
                  "user_requirements":pending_inputs(seat_id),
                  "blockers": conflicts, "related": [{"actor_id":s["actor_id"], "name":s["name"], "connected":s["connected"],
                       "channel":s.get("channel"), **station_activity(s, station_tasks.get(s["actor_id"], []))}
                       for s in view["stations"] if s["actor_id"] in related],
                  "workspace": project["root"], "consensus": self.consensus(project), "fixed_stations": duties,
                  "station_inbox":pending,"pending_verifications":verifications,
                  "awaiting_self_report":awaiting}
        result["organizations"] = [group for group in canvas.get("organizations", []) if group["core_actor"] == actor
                                   or any(d["project"] == project["id"] for d in group["domains"])]
        if "duty_roster" in canvas:
            result["duty_roster"] = canvas["duty_roster"]
        if result["organizations"] and view["leader"] and view["leader"]["actor_id"] == actor:
            core = result["organizations"][0]["core_actor"]
            result["reports_to"] = next(({"actor_id":core, "name":s["name"]} for s in canvas["seats"]
                                         if s["actor_id"] == core), None)
        cursor = hashlib.sha256(json.dumps(result, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:20]
        if query.get("since") == cursor:
            return {"cursor": cursor, "as_of": view["as_of"], "unchanged": True}
        return {**result, "cursor": cursor, "as_of": view["as_of"]}

    def bind_task(self, peer, value):
        if value.keys() != {"task", "project", "sheet", "baseline", "references"}:
            raise Problem("invalid_task_context", "填写工单、计划和原话编号。")
        _, project = self.project(peer, value["project"], write=True)
        try:
            task = ident(value["task"])
            sheet = text(value["sheet"], 400)
            baseline = value["baseline"]
            if not isinstance(baseline, str) or not re.fullmatch(r"[a-f0-9]{40}(?:[a-f0-9]{24})?", baseline):
                raise Fault("invalid_workspace_baseline")
            refs = list(dict.fromkeys(ident(ref) for ref in value["references"]))
        except (Fault, TypeError) as error:
            raise Problem(getattr(error, "code", "invalid_task_references"), "核对工单资料。") from None
        with self.db() as db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT project FROM tasks WHERE id=?", (task,)).fetchone()
            if not row or row["project"] != project["id"]:
                raise Problem("task_missing", "项目中找不到工单。", 404)
            for ref in refs:
                if not db.execute("SELECT 1 FROM link_user_quotes WHERE id=?", (ref,)).fetchone():
                    raise Problem("quote_reference_missing", "先登记原话。", 404)
                db.execute("INSERT OR IGNORE INTO link_task_quotes VALUES(?,?)", (task, ref))
            db.execute("INSERT INTO link_task_context VALUES(?,?,?) ON CONFLICT(task) DO UPDATE SET "
                       "sheet=excluded.sheet,baseline=excluded.baseline", (task, sheet, baseline))
        return {"task":task, "sheet":sheet, "baseline":baseline, "references":refs}

    def quotes(self, peer, query, value=None):
        _, project = self.project(peer, (value or query).get("project"), write=value is not None)
        project_id = project["id"]
        if value is None:
            with self.db() as db:
                rows = db.execute("""SELECT q.document FROM link_user_quotes q
                    WHERE (json_extract(q.document,'$.project')=? OR q.id IN (
                    SELECT l.quote FROM link_task_quotes l JOIN tasks t ON t.id=l.task WHERE t.project=?))
                    AND (? IS NULL OR q.id=?) ORDER BY q.seq LIMIT 100""",
                    (project_id, project_id, query.get("id"), query.get("id")))
                quotes = [json.loads(row[0]) for row in rows]
                if quotes:
                    by_id = {q["id"]:q for q in quotes}
                    placeholders = ",".join("?" for _ in by_id)
                    for relay in db.execute(f"""SELECT * FROM link_quote_relays WHERE quote IN ({placeholders})
                            ORDER BY rowid""",tuple(by_id)):
                        evidence = dict(relay)
                        by_id[evidence.pop("quote")].setdefault("relays",[]).append(evidence)
                return {"project": project_id, "quotes": quotes}
        required = {"id", "project", "source_session", "message_ref", "text"}
        if not required <= value.keys() or value.keys() - required - {"supersedes", "task", "owner"}:
            raise Problem("invalid_quote_fields", "填写原话编号、来源、项目及原文。")
        try:
            quote_id = ident(value["id"])
            session = text(value["source_session"], 150)
            ref = text(value["message_ref"], 240)
            task_id = ident(value["task"]) if "task" in value else None
            requested = ident(value["owner"]) if "owner" in value else None
            if requested and not task_id:
                raise Problem("quote_owner_requires_task", "指定负责人须关联工单。")
        except Fault as error:
            raise Problem(error.code, "核对原话编号和来源。") from None
        validate_quote(value["text"])
        quote = {k:v for k,v in value.items() if k not in ("task", "owner")}
        actor = peer["actor_id"] if peer else "owner"
        owner = actor
        document = json.dumps(quote, sort_keys=True, ensure_ascii=False)
        with self.db() as db:
            db.execute("BEGIN IMMEDIATE")
            if task_id:
                task = db.execute("SELECT assignee,owner FROM tasks WHERE id=? AND project=?",
                                  (task_id, project_id)).fetchone()
                if not task:
                    raise Problem("task_missing", "项目中找不到工单。", 404)
                owner = requested or task["assignee"] or task["owner"] or actor
                if owner != actor and not db.execute("SELECT 1 FROM actors WHERE id=? AND revoked=0", (owner,)).fetchone():
                    raise Problem("unknown_station", "负责工位不存在。")
            if value.get("supersedes") and not db.execute("SELECT 1 FROM link_user_quotes WHERE id=?",
                                                          (value["supersedes"],)).fetchone():
                raise Problem("quote_reference_missing", "原话修订须引用已有编号。", 404)
            existing = db.execute("SELECT document FROM link_user_quotes WHERE id=? OR (source_session=? AND message_ref=?)",
                                  (quote_id, session, ref)).fetchone()
            if existing:
                if existing[0] != document:
                    raise Problem("quote_source_conflict", "已登记该来源，请核对原文或登记修订。", 409)
            else:
                store_quote(db, quote, session, ref)
            track_quote(db,quote_id,actor,quote["text"],owner=owner)
            if task_id:
                # Reusing a source must never overwrite a review or a split.
                saved = db.execute("SELECT parts FROM link_quote_progress WHERE quote=?", (quote_id,)).fetchone()
                owners = {p["owner"] for p in json.loads(saved[0])}
                if requested and owners != {requested}:
                    raise Problem("quote_owner_conflict", "已有分项归属不同，请查阅原话后按版本调整。", 409)
                db.execute("INSERT OR IGNORE INTO link_task_quotes(task,quote) VALUES(?,?)", (task_id, quote_id))
        result = {"id": quote_id, "project": project_id, "reused": bool(existing)}
        if task_id:
            result.update(task=task_id, owners=sorted(owners))
        return result

    def consensus(self, project, directory=None, include_body=False):
        root = Path(project["root"]) if project["root"] else None
        link_root = Path(__file__).resolve().parents[3]
        paths = {"link": link_root / "AGENTS.md"}
        if root:
            guide = root / "AGENTS.md"
            if not guide.is_file():
                guide = root / "Aieyra Link" / "项目共识.md"
            if guide.resolve() != paths["link"] and guide.resolve().is_relative_to(root.resolve()):
                paths["project"] = guide
            if directory:
                repository = root.resolve()
                target = (repository / directory).resolve()
                if not target.is_relative_to(repository):
                    raise Problem("directory_outside_project", "使用项目内相对目录。")
                for folder in (target, *target.parents):
                    if not folder.is_relative_to(repository):
                        break
                    link = folder / "AGENTS.md"
                    if not link.is_file():
                        link = folder / "LINK.md"
                    if link.is_file() and link.resolve().is_relative_to(repository):
                        if link not in paths.values():
                            paths["directory"] = link
                        break
        view = {}
        for level, path in paths.items():
            if path.is_file():
                body = path.read_bytes()
                view[level] = {"path": str(path), "version": hashlib.sha256(body).hexdigest()[:12]}
                if include_body:
                    view[level]["text"] = body.decode("utf-8-sig")
        if root and root.resolve() == link_root and "link" in view:
            # A status lookup needs only the path. Explicit full-text readers
            # retain both existing scopes, supplied by the same file read.
            view["project"] = view["link"]
        with self.db() as db:
            rows = db.execute("""SELECT c.document FROM link_user_consensus c
                WHERE revision=(SELECT max(revision) FROM link_user_consensus WHERE id=c.id) ORDER BY id""")
            preferences = [json.loads(r[0]) for r in rows]
        view["user"] = [{"id": i["id"], "revision": i["revision"], **({"text":i["text"], "quote":i["quote"]} if include_body else {})}
                        for i in preferences if "*" in i["projects"] or project["id"] in i["projects"]]
        return view

    def update_consensus(self, peer, value):
        registry, project = self.project(peer, value.get("project"), write=True)
        if not {"id", "revision", "project", "projects", "text", "quote"} == value.keys():
            raise Problem("invalid_consensus_fields", "填写条目版本、确认原话及项目范围。")
        try:
            ident(value["id"])
            ident(value["quote"])
            text(value["text"], 1200)
        except Fault as error:
            raise Problem(error.code, "核对共识字段。") from None
        projects = value["projects"]
        allowed = {row["id"] for row in registry["projects"]} | {"*"}
        if not isinstance(projects, list) or not projects or any(not isinstance(p, str) or p not in allowed for p in projects):
            raise Problem("invalid_consensus_scope", "按用户确认的范围登记项目。")
        if peer and any(p != project["id"] for p in projects):
            if not any(g["active"] and g["role"] == "leader" and g["actor_id"] == peer["actor_id"]
                       and "*" in g["projects"] for g in registry["governance"]):
                raise Problem("core_leader_required", "跨项目用户共识由总领导登记。", 403)
        with self.db() as db:
            db.execute("BEGIN IMMEDIATE")
            return store_consensus(db, value)

    def requirements(self, seat, limit=10, before=None, pending_only=False):
        with self.db() as db:
            db.execute("BEGIN")
            row=db.execute("SELECT actor_id FROM seats WHERE id=?",(seat,)).fetchone()
            if not row:
                raise Problem("seat_missing","工位不存在。",404)
            actor=row[0]
            # The origin tracks the whole requirement. An assignee tracks only their own parts.
            visible="""WITH visible AS (
                SELECT p.*, CASE WHEN p.actor=:actor THEN p.pending ELSE (
                    SELECT count(*) FILTER (WHERE json_extract(x.value,'$.state') IN ('pending','working'))
                    FROM json_each(p.parts) x WHERE json_extract(x.value,'$.owner')=:actor HAVING count(*)>0
                ) END AS seat_pending FROM link_quote_progress p
            )"""
            args={"actor":actor,"before":before or 2**63-1,"limit":limit+1}
            total,pending=db.execute(visible+" SELECT count(seat_pending),coalesce(sum(seat_pending),0) FROM visible",args).fetchone()
            rows=db.execute(visible+" SELECT q.id,q.seq,q.document,p.revision,p.parts,p.seat_pending,p.actor FROM visible p "
                            "JOIN link_user_quotes q ON q.id=p.quote WHERE p.seat_pending IS NOT NULL"+
                            (" AND p.seat_pending>0" if pending_only else "")+
                            " AND q.seq<:before ORDER BY q.seq DESC LIMIT :limit",args).fetchall()
            items=[]
            for r in rows[:limit]:
                quote=json.loads(r["document"])
                items.append(dict(id=r["id"],seq=r["seq"],message_ref=quote["message_ref"],text=quote["text"],
                                  parts=json.loads(r["parts"]),pending=r["seat_pending"],revision=r["revision"],origin=r["actor"]))
            return {"items":items,"total":total,"pending":pending,"actor":actor,"before":items[-1]["seq"] if len(rows)>limit else None}

    # AI-CHAIN: link.sharing -> link.channel | 工单、待验收和待归类原话独立统计，逐项确认咨询或回执 | link | link.channel
    def review_requirement(self,peer,value):
        if set(value)!={"id","revision","parts"} or type(value["revision"]) is not int or not isinstance(value["parts"],list):
            raise Problem("invalid_requirement","请提供原话编号、已读版本及逐项结果。")
        try:
            quote_id = ident(value["id"])
        except Fault as error:
            raise Problem(error.code, "原话编号无效。") from None
        with self.db() as db:
            meta = db.execute(
                "SELECT q.document FROM link_quote_progress p JOIN link_user_quotes q ON q.id=p.quote WHERE q.id=?",
                (quote_id,),
            ).fetchone()
        if not meta:
            raise Problem("quote_missing", "未找到登记原话。", 404)
        meta_quote = json.loads(meta["document"])
        if self.app.local_link:
            from os_scope import accepts, collaborates
            target = meta_quote["project"]
            if not collaborates(self.app,target) or (peer and peer["project"]!=target and
                    not (accepts(target) and accepts(peer["project"]))):
                raise Problem("project_scope_denied", "项目不在当前允许范围内。", 403)
        # Same-project assignees can acknowledge only their own existing parts.
        # Cross-project access still requires leadership in the target project.
        self.project(peer, meta_quote["project"])
        with self.db() as db:
            db.execute("BEGIN IMMEDIATE")
            row=db.execute("SELECT q.document,p.* FROM link_quote_progress p JOIN link_user_quotes q ON q.id=p.quote WHERE q.id=?",
                           (quote_id,)).fetchone()
            if not row:
                raise Problem("quote_missing","未找到登记原话。",404)
            quote=json.loads(row["document"])
            leader=self.app.agent_access.is_leader(peer,quote["project"])
            actor=peer["actor_id"]; original=json.loads(row["parts"]); parts=value["parts"]
            if not 1<=len(parts)<=128:
                raise Problem("invalid_requirement","每段原话至少保留一项。")
            for index,part in enumerate(parts):
                if not isinstance(part,dict) or set(part)!={"text","owner","state","result"} or not all(isinstance(v,str) for v in part.values()):
                    raise Problem("invalid_requirement_part","每项包括原文、负责人、状态和结果。")
                if not part["text"].strip() or len(part["result"])>1500 or part["state"] not in ("pending","working","done","superseded","answered"):
                    raise Problem("invalid_requirement_part","逐项状态或依据无效。")
                terminal=part["state"] in ("done","superseded","answered")
                if terminal and not part["result"].strip():
                    raise Problem("result_required","请写明实际结果或变更依据。",409)
                # An archived station's unchanged completed item is history.
                # New assignments and edits must still name a current actor.
                preserved=terminal and index<len(original) and part==original[index]
                if not db.execute("SELECT 1 FROM actors WHERE id=? AND (revoked=0 OR (revoked=1 AND ?))",
                                  (part["owner"],preserved)).fetchone():
                    raise Problem("unknown_station","负责工位不存在。")
            if "".join(p["text"] for p in parts)!=quote["text"]:
                raise Problem("incomplete_source","拆项后须逐字覆盖完整原话。",409)
            if not leader:
                if len(parts)!=len(original) or any(a!=b and (a["owner"]!=actor or a["owner"]!=b["owner"] or a["text"]!=b["text"])
                                                     for a,b in zip(original,parts)):
                    raise Problem("requirement_owner","只能更新自己负责的条目。",403)
            if parts==original:
                return {"id":row["quote"],"revision":row["revision"],"pending":row["pending"]}
            if value["revision"]!=row["revision"]:
                raise Problem("requirement_changed","原话条目已更新，请读取最新版本。",409)
            pending=sum(p["state"] in ("pending","working") for p in parts)
            db.execute("UPDATE link_quote_progress SET revision=revision+1,pending=?,parts=? WHERE quote=?",
                       (pending,json.dumps(parts,ensure_ascii=False),row["quote"]))
            return {"id":row["quote"],"revision":row["revision"]+1,"pending":pending}

    def task_quotes(self, task_id, peer=None):
        with self.db() as db:
            task = db.execute("SELECT project FROM tasks WHERE id=?", (task_id,)).fetchone()
            if not task:
                raise Problem("task_missing", "未找到工单。", 404)
            if peer:
                self.project(peer, task["project"])
            rows = db.execute("""
                SELECT q.id,json_extract(q.document,'$.text') AS text,p.revision,p.parts,p.pending
                FROM link_task_quotes t JOIN link_user_quotes q ON q.id=t.quote
                LEFT JOIN link_quote_progress p ON p.quote=q.id
                WHERE t.task=? ORDER BY q.seq DESC
            """, (task_id,))
            return {"task":task_id, "quotes":[{"id":row["id"],"text":row["text"],
                    **({"revision":row["revision"],"parts":json.loads(row["parts"]),"pending":row["pending"]} if row["parts"] else {})} for row in rows]}

    def detail(self, task_id, *, plan=False):
        local = self.app.hub.client
        try:
            task = local.call("owner", "/v1/task?id=" + task_id)
        except ValueError as error:
            status, _, code = str(error).partition(":")
            raise Problem(code, "未找到工单。", int(status)) from None
        _, project = self.project(None, task["project"])
        with self.db() as db:
            published = db.execute("SELECT sender,request_id,context FROM task_publications WHERE task_id=?", (task_id,)).fetchone()
            attached = db.execute("SELECT sheet,baseline FROM link_task_context WHERE task=?", (task_id,)).fetchone()
            context = {**(json.loads(published["context"]) if published else {}), **(dict(attached) if attached else {})}
            if plan:
                return read_plan(project, context.get("sheet"))
            refs = [r[0] for r in db.execute("SELECT q.id FROM link_task_quotes t JOIN link_user_quotes q ON q.id=t.quote "
                                            "WHERE t.task=? ORDER BY q.seq", (task_id,))]
            conflicts = task_policy.scope_conflicts(db, {**task, "write_paths":json.dumps(task["write_paths"])},
                                                  time.time()) if task["status"] in task_policy.ACTIVE else []
        publication = self.app.office.switch.publication(published["sender"], published["request_id"]) if published else None
        return {"task": task, "references": refs, "overlap":conflicts, "sheet":context.get("sheet"),
                "publication": publication, "workspace": workspace_evidence(
                    project, task, self.app.office.origin, context.get("baseline"))}


def read_plan(project, reference):
    if reference and project["root"]:
        root = Path(project["root"]).resolve()
        file = (root / reference).resolve()
        if file.is_relative_to(root) and file.suffix.lower() in (".md", ".markdown"):
            try:
                with file.open("rb") as source:
                    body = source.read(262145)
                if len(body) <= 262144:
                    return {"path": file.relative_to(root).as_posix(), "text": body.decode("utf-8-sig")}
            except (OSError, UnicodeError):
                pass
    raise Problem("plan_unavailable", "该工单的计划正文暂不可读。", 404)


def validate_quote(body):
    if not isinstance(body, str) or not body.strip() or len(body) > 16000:
        raise Problem("invalid_quote_text", "原话正文为空或过长。")


def store_quote(db, value, source_session, message_ref):
    db.execute("INSERT INTO link_user_quotes(id,document,source_session,message_ref) VALUES(?,?,?,?)",
               (value["id"], json.dumps(value, ensure_ascii=False, sort_keys=True), source_session, message_ref))

def track_quote(db,quote_id,actor,body,*,owner=None):
    parts=[{"text":body,"owner":owner or actor,"state":"pending","result":""}]
    db.execute("INSERT OR IGNORE INTO link_quote_progress VALUES(?,?,1,1,?)",(quote_id,actor,json.dumps(parts,ensure_ascii=False)))


def store_consensus(db, value):
    if not db.execute("SELECT 1 FROM link_user_quotes WHERE id=?", (value["quote"],)).fetchone():
        raise Problem("quote_reference_missing", "先登记用户确认原话。", 404)
    revision = db.execute("SELECT coalesce(max(revision),0) FROM link_user_consensus WHERE id=?",
                          (value["id"],)).fetchone()[0]
    if type(value["revision"]) is not int or value["revision"] != revision:
        raise Problem("version_conflict", "共识版本已更新。", 409)
    document = {**value, "revision": revision + 1}
    db.execute("INSERT INTO link_user_consensus VALUES(?,?,?)",
               (value["id"], revision + 1, json.dumps(document, ensure_ascii=False)))
    return document


def workspace_evidence(project, task, origin, baseline=None):
    from task_worktree import git, run_git, common_directory, workspace_key, WorkspaceError
    if not project["root"]:
        return {"state":"unknown"}
    root = Path(project["root"]).resolve()
    current = root
    deadline = time.monotonic() + 4

    def git_time():
        remaining = deadline-time.monotonic()
        if remaining <= 0:
            raise WorkspaceError("git_worktree_operation_timed_out")
        return remaining

    def read_git(directory, *args):
        return git(directory, *args, timeout=git_time())

    try:
        common = common_directory(root, timeout=git_time())
        key = workspace_key(origin, task["project"], task["id"])
        path = common / "aieyra-task-workspaces" / (key + ".json")
        record = json.loads(path.read_bytes()) if path.is_file() else {}
        if record.get("registered"):
            candidate = Path(record["path"])
            if candidate.is_dir() and common_directory(candidate, timeout=git_time()) == common:
                head = read_git(candidate, "rev-parse", "HEAD")
                merged = run_git(root, "merge-base", "--is-ancestor", head, "HEAD", timeout=git_time()).returncode == 0
                if not merged or read_git(candidate, "status", "--porcelain", "--untracked-files=normal"):
                    current = candidate
        baseline = record.get("base") or baseline
        revision = read_git(current, "rev-parse", "HEAD")
        fields = task["write_paths"] or ([task["scope"]] if task["scope"] != "*" else [])
        spec = ["--", *(f":(icase,literal){name}" for name in fields)] if fields else []
        visible = read_git(current, "status", "--short", "-z",
                      "--no-renames", "--untracked-files=all", *spec)
        changes = [entry[3:] for entry in visible.split("\0") if len(entry) > 3]
        if baseline and baseline != revision:
            changed = read_git(current, "diff", "--name-only", "-z", baseline, revision, *spec)
            changes.extend(name for name in changed.split("\0") if name)
        regions = {}
        if baseline:
            diff = read_git(current, "-c", "core.quotepath=false", "diff", "--no-ext-diff", "--no-textconv",
                       "--unified=0", baseline, *spec)
            path = None
            for line in diff.splitlines():
                if line.startswith("+++ b/"):
                    path = line[6:].rstrip("\t")
                elif line == "+++ /dev/null":
                    path = None
                elif path and line.startswith("@@ "):
                    regions.setdefault(path, []).append({"path": path, "range": line, "base": baseline})
        ordered = sorted(regions, key=lambda path: Path(path).suffix.lower() in (".md", ".markdown", ".txt"))[:12]
        locations = [regions[path][0] for path in ordered]
        if len(locations) < 12:
            locations.extend(location for path in ordered for location in regions[path][1:])
        return {"state":"ready", "path":str(current), "revision":revision, "baseline":baseline,
                "files":list(dict.fromkeys(changes))[:32], "regions":locations[:12], "source":"git"}
    except (OSError, WorkspaceError, ValueError):
        return {"state":"unknown", "path":str(current)}

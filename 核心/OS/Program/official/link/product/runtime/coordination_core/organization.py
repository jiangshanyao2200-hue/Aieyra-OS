"""A parent project groups existing work repositories and their responsible stations."""
import json

from .core import Fault, ident, text


def migrate(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS project_groups(
            id TEXT PRIMARY KEY, name TEXT NOT NULL, core_actor TEXT NOT NULL REFERENCES actors(id),
            version INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS project_domains(
            project TEXT PRIMARY KEY REFERENCES registered_projects(id),
            group_id TEXT NOT NULL REFERENCES project_groups(id),
            leader TEXT NOT NULL UNIQUE REFERENCES actors(id));
    """)


def groups(db):
    rows = {r["id"]: {**dict(r), "domains": []} for r in db.execute("SELECT * FROM project_groups ORDER BY id")}
    for row in db.execute("SELECT * FROM project_domains ORDER BY project"):
        rows[row["group_id"]]["domains"].append({"project": row["project"], "leader": row["leader"]})
    return list(rows.values())


def work_project(db, actor, fallback):
    domain = db.execute("SELECT project FROM project_domains WHERE leader=?", (actor,)).fetchone()
    return domain[0] if domain else fallback


def station_projects(seats, organizations, slots):
    """Keep repository routing separate from the project and branch shown on a desk."""
    cores = {g["core_actor"]: g["id"] for g in organizations}
    domains = {d["project"]: g["id"] for g in organizations for d in g["domains"]}
    home = {}
    for seat in seats:
        if seat["actor_id"] in cores:
            home.setdefault(seat["project"], set()).add(cores[seat["actor_id"]])
    for seat in seats:
        domain = seat["project"]
        homes = home.get(domain, set())
        parent = cores.get(seat["actor_id"]) or domains.get(domain) or (next(iter(homes)) if len(homes)==1 else domain)
        seat.update(project_id=parent, branch_id=domain if domain in domains and domain not in home else None)
    core = next((s["actor"] for s in slots if s["id"]=="core"), None)
    parent = cores.get(core) or domains.get("os", "os")
    for slot in slots:
        slot.update(project_id=parent, branch_id=None)


def apply(db, actor, body, now):
    from . import registry
    if set(body) != {"id", "name", "core_actor", "domains", "version", "request_id"}:
        raise Fault("invalid_project_organization")
    key, name = ident(body["id"]), text(body["name"], 100)
    core = registry.active_actor(db, body["core_actor"])
    old = db.execute("SELECT * FROM project_groups WHERE id=?", (key,)).fetchone()
    def core_leader(aid):
        row = db.execute("SELECT * FROM governance WHERE actor_id=?", (aid,)).fetchone()
        return (row and row["role"] == "leader" and "*" in json.loads(row["projects_json"])
                and (not row["expires_at"] or row["expires_at"] > now))
    if actor["role"] != "owner" and (actor["id"] != core or old and old["core_actor"] != core or not core_leader(core)):
        raise Fault("core_leader_required", 403)
    if not core_leader(core):
        raise Fault("active_core_leader_required", 409)
    registry.version(body, old)
    if db.execute("SELECT 1 FROM registered_projects WHERE id=?", (key,)).fetchone():
        raise Fault("group_id_is_work_project", 409)
    domains = body["domains"]
    if not isinstance(domains, list) or len(domains) > 64:
        raise Fault("invalid_project_domains")
    wanted = {}
    for domain in domains:
        if not isinstance(domain, dict) or set(domain) != {"project", "leader"}:
            raise Fault("invalid_project_domain")
        project, lead = ident(domain["project"]), registry.active_actor(db, domain["leader"])
        registry.row(db, "registered_projects", project)
        if project == "coordination" or project in wanted or lead in wanted.values() or core_leader(lead):
            raise Fault("conflicting_project_domain", 409)
        if db.execute("SELECT 1 FROM project_domains WHERE group_id!=? AND (leader=? OR project=?)",
                      (key, lead, project)).fetchone():
            raise Fault("domain_already_assigned", 409)
        wanted[project] = lead
    for aid in {core, *wanted.values()}:
        if not db.execute("SELECT 1 FROM seats WHERE actor_id=?", (aid,)).fetchone():
            raise Fault("organization_station_required", 409)
    previous = dict(db.execute("SELECT project,leader FROM project_domains WHERE group_id=?", (key,)))
    if old and (name, core, wanted) == (old["name"], old["core_actor"], previous):
        return next(group for group in groups(db) if group["id"] == key)

    # Hand over the named domains only. Preserve every unrelated governance scope.
    affected = set(previous) | set(wanted)
    grants = {r["actor_id"]: r for r in db.execute("SELECT * FROM governance")}
    for aid in set(grants) | set(wanted.values()):
        grant = grants.get(aid)
        scopes = set(json.loads(grant["projects_json"])) if grant else set()
        desired = {project for project, leader in wanted.items() if leader == aid}
        if "*" in scopes and grant["role"] == "leader" and aid not in wanted.values():
            continue
        if grant and grant["role"] == "leader":
            remove = scopes & affected
        else:
            remove = set()
        if not desired and not remove:
            continue
        remaining = scopes - remove if grant and grant["role"] != "revoked" else set()
        if desired and "*" in remaining:
            raise Fault("incompatible_existing_governance", 409)
        if desired and remaining - desired and (grant["role"] != "leader" or grant["expires_at"]):
            raise Fault("incompatible_existing_governance", 409)
        result = sorted(remaining | desired)
        role = "leader" if result else "revoked"
        expires = 0 if desired or not result else grant["expires_at"]
        if grant and (set(result), role, expires) == (scopes, grant["role"], grant["expires_at"]):
            continue
        db.execute("""INSERT INTO governance VALUES(?,?,?,?,1,?,?,?)
            ON CONFLICT(actor_id) DO UPDATE SET role=excluded.role,projects_json=excluded.projects_json,
            expires_at=excluded.expires_at,version=governance.version+1,reason=excluded.reason,
            granted_by=excluded.granted_by,updated=excluded.updated""",
            (aid, role, json.dumps(result), expires, name, actor["id"], now))
    for project, lead in previous.items():
        if wanted.get(project) == lead:
            continue
        # A worker must be able to finish an existing order after an appointment changes.
        active = db.execute("""SELECT id FROM tasks WHERE project=? AND (owner=? OR assignee=?)
            AND status IN ('planned','doing','blocked','delivered') ORDER BY id""", (project, lead, lead)).fetchall()
        if active and not db.execute("SELECT 1 FROM actors WHERE id=? AND project IN (?, 'coordination')",
                                     (lead, project)).fetchone():
            raise Fault("domain_handoff_required", 409)
    db.execute("""INSERT INTO project_groups VALUES(?,?,?,1) ON CONFLICT(id) DO UPDATE SET
        name=excluded.name, core_actor=excluded.core_actor, version=project_groups.version+1""", (key, name, core))
    db.execute("DELETE FROM project_domains WHERE group_id=?", (key,))
    db.executemany("INSERT INTO project_domains VALUES(?,?,?)", ((p, key, aid) for p, aid in wanted.items()))
    return next(group for group in groups(db) if group["id"] == key)

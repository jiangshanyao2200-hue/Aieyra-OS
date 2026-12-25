"""Permanent Link duties, their occupants and durable work records."""
from collections import defaultdict
from contextlib import ExitStack, contextmanager
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
import threading
import time

from office_extensions import encode, save
from service_common import ID, Problem
from shared_office import store_consensus, store_quote


DUTIES = {
    "maintainer": ("Link 负责人", "问题与改进", ("issue",)),
    "reception": ("Link 接待员", "接待与文档", ("request", "profile", "consensus", "document")),
    "archive": ("Link 数据库", "项目档案", ("file",)),
    "center": ("中枢负责人", "调试、训练与代码地图", ("issue",)),
}
SLUG = re.compile(r"[a-f0-9]{32}")
DOCUMENTS = ("profile", "consensus", "document")
PENDING = ("open", "doing", "forwarded")


def field(value, key, limit):
    item = value.get(key)
    if not isinstance(item, str) or not item.strip() or len(item) > limit:
        raise Problem("invalid_center_" + key, "请核对 " + key + " 字段。")
    return item


class FixedStations:
    def __init__(self, app):
        self.app = app
        self.db = app.hub.client.store.db
        self.root = app.office.shared_root.resolve() / "固定工位"
        self.wake = threading.Event()
        for name, _, _ in DUTIES.values():
            self.folder(name)
        with self.db() as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS link_fixed_duties(
                    duty TEXT PRIMARY KEY, actor TEXT, version INTEGER NOT NULL);
                CREATE TABLE IF NOT EXISTS link_fixed_items(
                    id TEXT PRIMARY KEY, duty TEXT NOT NULL, kind TEXT NOT NULL, project TEXT NOT NULL,
                    title TEXT NOT NULL, body TEXT NOT NULL, sender TEXT NOT NULL, state TEXT NOT NULL,
                    version INTEGER NOT NULL, created REAL NOT NULL, updated REAL NOT NULL, attachment TEXT);
                CREATE INDEX IF NOT EXISTS link_fixed_queue ON link_fixed_items(duty,state,updated);
                CREATE TABLE IF NOT EXISTS link_fixed_notes(
                    item TEXT NOT NULL, version INTEGER NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL,
                    body TEXT NOT NULL, created REAL NOT NULL, PRIMARY KEY(item,version));
                CREATE INDEX IF NOT EXISTS link_fixed_recent_notes ON link_fixed_notes(action,created DESC);
                CREATE TABLE IF NOT EXISTS link_fixed_requests(
                    actor TEXT NOT NULL, rid TEXT NOT NULL, digest TEXT NOT NULL, result TEXT NOT NULL,
                    PRIMARY KEY(actor,rid));
                CREATE TABLE IF NOT EXISTS link_fixed_notices(
                    item TEXT NOT NULL, version INTEGER NOT NULL, audience TEXT NOT NULL,
                    next_try REAL NOT NULL DEFAULT 0, receipt TEXT, PRIMARY KEY(item,version));
                CREATE TABLE IF NOT EXISTS link_fixed_projection(item TEXT PRIMARY KEY);
                CREATE TABLE IF NOT EXISTS link_fixed_revision_sources(
                    item TEXT NOT NULL,version INTEGER NOT NULL,quote TEXT REFERENCES link_user_quotes(id),
                    PRIMARY KEY(item,version));
                CREATE TABLE IF NOT EXISTS link_fixed_supporting_quotes(
                    item TEXT NOT NULL,version INTEGER NOT NULL,quote TEXT NOT NULL,
                    PRIMARY KEY(item,version,quote));
                CREATE TABLE IF NOT EXISTS link_fixed_routes(
                    duty TEXT PRIMARY KEY, actor TEXT, core TEXT);
                CREATE TABLE IF NOT EXISTS link_duty_handoffs(
                    seq INTEGER PRIMARY KEY, duty TEXT NOT NULL, target TEXT NOT NULL, joining INTEGER NOT NULL,
                    next_try REAL NOT NULL DEFAULT 0, receipt TEXT);
            """)
            if "priority" not in {r["name"] for r in db.execute("PRAGMA table_info(link_fixed_notices)")}:
                db.execute("ALTER TABLE link_fixed_notices ADD COLUMN priority TEXT")
            db.executemany("INSERT OR IGNORE INTO link_fixed_duties VALUES(?,NULL,0)", [(k,) for k in DUTIES])
            db.execute("""UPDATE link_fixed_duties SET actor=(SELECT actor FROM link_fixed_duties WHERE duty='maintainer'),
                        version=version+1 WHERE duty IN ('reception','archive')
                        AND actor IS NOT (SELECT actor FROM link_fixed_duties WHERE duty='maintainer')""")
            self.restore_revision_sources(db)
            # Rebuild missing on-disk records from the office ledger after a restart.
            for row in db.execute("SELECT id,duty FROM link_fixed_items"):
                if not (self.root / DUTIES[row["duty"]][0] / (row["id"] + ".json")).is_file():
                    db.execute("INSERT OR IGNORE INTO link_fixed_projection VALUES(?)", (row["id"],))

    @staticmethod
    def restore_revision_sources(db):
        legacy = {r["id"]:r for r in db.execute("""SELECT id,kind,project,sender,body,attachment,version
            FROM link_fixed_items i WHERE kind IN ('profile','consensus') AND NOT EXISTS
            (SELECT 1 FROM link_fixed_revision_sources s WHERE s.item=i.id AND s.version=1)""")}
        if not legacy:
            return
        revisions = {(item,1):(r["body"],r["sender"]) for item,r in legacy.items()}
        for r in db.execute("SELECT item,version,body,actor FROM link_fixed_notes WHERE action='revise'"):
            if r["item"] in legacy:
                revisions[r["item"],r["version"]] = (r["body"],r["actor"])
        candidates = defaultdict(set)
        for item,r in legacy.items():
            candidates[item,r["version"]].add(json.loads(r["attachment"] or "{}").get("quote"))
        # A replay is the response at that write, even after its item has been revised.
        for row in db.execute("""SELECT actor,result FROM link_fixed_requests
                WHERE json_extract(result,'$.kind') IN ('profile','consensus')"""):
            snapshot = json.loads(row["result"])
            item = snapshot["id"]
            if item not in legacy or (snapshot["kind"],snapshot["project"]) != (legacy[item]["kind"],legacy[item]["project"]):
                continue
            version = snapshot["version"]
            notes = snapshot.get("notes") or []
            body = snapshot["body"] if version==1 else next(
                (n["body"] for n in notes if n["version"]==version and n["action"]=='revise'), None)
            if (body,row["actor"]) == revisions.get((item,version)):
                candidates[item,version].add((snapshot.get("attachment") or {}).get("quote"))
        for row in db.execute("SELECT id,revision,document FROM link_user_consensus WHERE id LIKE 'fixed-%'"):
            item, version = row["id"][6:], row["revision"]
            if item in legacy and legacy[item]["kind"]=="consensus":
                doc = json.loads(row["document"])
                revision = revisions.get((item,version))
                if (revision and doc.get("id")==row["id"] and doc.get("project")==legacy[item]["project"]
                        and doc.get("revision")==version and doc.get("text")==revision[0]):
                    candidates[item,version].add(doc.get("quote"))
        # Missing or contradictory evidence cannot establish which source the author cited.
        for item,version in revisions:
            refs = candidates[item,version]
            quote = next(iter(refs)) if len(refs)==1 else None
            db.execute("""INSERT OR IGNORE INTO link_fixed_revision_sources VALUES(?,?,
                (SELECT id FROM link_user_quotes WHERE id=?))""", (item,version,quote))
        db.executemany("INSERT OR IGNORE INTO link_fixed_projection VALUES(?)", [(item,) for item in legacy])

    def project_record(self, item):
        with self.db() as db:
            db.execute("BEGIN IMMEDIATE")
            if not db.execute("SELECT 1 FROM link_fixed_projection WHERE item=?", (item,)).fetchone():
                return
            record = self.record(db, item)
            folder = self.folder(DUTIES[record["duty"]][0])
            save(folder / (item + ".json"), record)
            db.execute("DELETE FROM link_fixed_projection WHERE item=?", (item,))

    def folder(self, name):
        folder = self.root / name
        if folder.resolve() != folder:
            raise Problem("center_folder_redirected", "岗位目录已改变位置。", 409)
        folder.mkdir(parents=True, exist_ok=True)
        return folder

    def roles(self, db, registry):
        seats = {s["actor_id"]: s for s in registry["seats"] if s.get("actor_id")
                 and s.get("membership_state") == "active" and s.get("desired_state") not in ("removed", "retired", "archived")}
        group = next((g for g in registry.get("organizations",[]) if any(d["project"]=="os" for d in g["domains"])), {})
        leaders = [g["actor_id"] for g in registry["governance"] if g.get("active") and g["role"]=="leader"
                   and "*" in g["projects"] and g["actor_id"] in seats]
        core = group.get("core_actor") if group.get("core_actor") in leaders else (leaders[0] if len(leaders)==1 else None)
        counts = {r[0]: (r[1], r[2], r[3]) for r in db.execute(
            "SELECT duty,count(*),sum(state IN ('open','doing','forwarded')),max(updated) FROM link_fixed_items GROUP BY duty")}
        result = {}
        for row in db.execute("SELECT * FROM link_fixed_duties ORDER BY rowid"):
            key, actor, version = row["duty"],row["actor"],row["version"]
            if key == "maintainer" and version == 0:
                legacy = [a for a,s in seats.items() if s["name"] == "Link 本体" and s["project"] == "os"]
                if len(legacy) == 1:
                    db.execute("UPDATE link_fixed_duties SET actor=?,version=1 WHERE duty=? AND version=0",
                               (legacy[0], key))
                    db.execute("UPDATE link_fixed_duties SET actor=?,version=version+1 WHERE duty IN ('reception','archive') AND actor IS NOT ?",
                               (legacy[0],legacy[0]))
                    actor, version = db.execute("SELECT actor,version FROM link_fixed_duties WHERE duty=?", (key,)).fetchone()
            occupant = seats.get(actor)
            if actor and not occupant:
                # A registry response can predate a concurrent first join. Only a verified removal releases a duty.
                current = db.execute("""SELECT a.name,a.revoked,s.desired_state FROM actors a
                    LEFT JOIN seats s ON s.actor_id=a.id WHERE a.id=? ORDER BY s.updated DESC LIMIT 1""",(actor,)).fetchone()
                with self.app.store.db() as control:
                    credentials = control.execute("SELECT min(revoked) FROM agent_credentials WHERE actor_id=?",(actor,)).fetchone()[0]
                if not current or current["revoked"] or credentials == 1 or current["desired_state"] in ("retired","archived","removed"):
                    db.execute("UPDATE link_fixed_duties SET actor=NULL,version=version+1 WHERE duty=? AND actor=? AND version=?",
                               (key,actor,version))
                    actor, version = db.execute("SELECT actor,version FROM link_fixed_duties WHERE duty=?",(key,)).fetchone()
                if actor:
                    occupant = {"actor_id":actor, "name":current["name"] if current else actor}
            effective = occupant or ({} if key == "center" else seats.get(core)) or {}
            total, pending, updated = counts.get(key,(0,0,None))
            result[key] = {"id":key, "name":DUTIES[key][0], "section":DUTIES[key][1], "version":version,
                "assigned":occupant.get("actor_id") if occupant else None, "actor":effective.get("actor_id"),
                "actor_name":effective.get("name"), "core":core, "pending":pending, "total":total}
            focus = db.execute("""SELECT id,title,version,state FROM link_fixed_items WHERE duty=?
                AND state IN ('open','doing','forwarded') ORDER BY state='doing' DESC,updated DESC,id LIMIT 1""",
                               (key,)).fetchone()
            result[key]["focus"] = dict(focus) if focus else None
            result[key]["updated"] = updated
            if key == "reception":
                reply = db.execute("""SELECT n.item,n.version,n.body,n.created,n.actor AS sender FROM link_fixed_notes n
                    JOIN link_fixed_items i ON i.id=n.item WHERE n.action='reply' AND n.created>?
                    AND i.duty='reception' AND i.sender='owner' ORDER BY n.created DESC LIMIT 1""",
                                   (time.time()-600,)).fetchone()
                result[key]["speech"] = dict(reply) if reply else None
        maintainer = result["maintainer"]["assigned"]
        for key, role in result.items():
            role["maintainer"] = maintainer
            role["coverage"] = "assigned" if role["assigned"] else "core" if role["actor"] else "vacant"
            if key != "center" and not role["assigned"] and maintainer:
                role.update(actor=maintainer, actor_name=result["maintainer"]["actor_name"], coverage="maintainer")
            self.route_changes(db, key, role["actor"], core)
        return result

    @staticmethod
    def route_changes(db, duty, actor, core):
        previous = db.execute("SELECT actor,core FROM link_fixed_routes WHERE duty=?", (duty,)).fetchone()
        if previous and tuple(previous) == (actor,core):
            return
        if previous and previous["actor"] != actor:
            for target, joining in ((previous["actor"], 0), (actor, 1)):
                if target:
                    # A later change to the same duty supersedes any unsent instruction to this actor.
                    db.execute("UPDATE link_duty_handoffs SET receipt='superseded' "
                               "WHERE duty=? AND target=? AND receipt IS NULL", (duty, target))
                    db.execute("INSERT INTO link_duty_handoffs(duty,target,joining) VALUES(?,?,?)",
                               (duty, target, joining))
        for index, (audience, target) in enumerate((("duty",actor),("core",core))):
            if previous and previous[index] == target:
                continue
            # Hand over the latest pending notice per item, including work already seen by the old recipient.
            db.execute("""UPDATE link_fixed_notices SET receipt=NULL,next_try=0,priority='normal' WHERE (item,version) IN (
                SELECT n.item,max(n.version) FROM link_fixed_notices n JOIN link_fixed_items i ON i.id=n.item
                WHERE i.duty=? AND i.state IN ('open','doing','forwarded') AND n.audience=?
                AND (?='duty' OR i.state='forwarded') GROUP BY n.item)""",(duty,audience,audience))
        db.execute("""INSERT INTO link_fixed_routes VALUES(?,?,?) ON CONFLICT(duty)
            DO UPDATE SET actor=excluded.actor,core=excluded.core""",(duty,actor,core))

    def overview(self, registry):
        with self.db() as db:
            return list(self.roles(db,registry).values())

    @staticmethod
    def for_agent(roles, actor):
        return [{**{k:r[k] for k in ("id","name","version","assigned","actor","maintainer","coverage")},
                 **({"pending":r["pending"], "next_item":r["focus"],
                     "queue":"office/centers/" + r["id"]} if actor in (r["actor"],r["maintainer"],r["core"]) else {})}
                for r in roles]

    def record(self, db, item):
        row = db.execute("SELECT * FROM link_fixed_items WHERE id=?", (item,)).fetchone()
        if not row:
            raise Problem("center_item_missing", "找不到岗位记录。", 404)
        value = dict(row)
        value["attachment"] = json.loads(value["attachment"]) if value["attachment"] else None
        quote = (value["attachment"] or {}).get("quote")
        value["notes"] = [dict(n) for n in db.execute(
            "SELECT version,actor,action,body,created FROM link_fixed_notes WHERE item=? ORDER BY version", (item,))]
        if value["kind"] in DOCUMENTS:
            value["revision_sources"] = {str(r["version"]):json.loads(r["document"]) if r["document"] else None
                for r in db.execute("""SELECT s.version,q.document FROM link_fixed_revision_sources s
                    LEFT JOIN link_user_quotes q ON q.id=s.quote WHERE s.item=? ORDER BY s.version""", (item,))}
            latest = value["revision_sources"].get(str(value["version"]))
            if latest:
                value["source_quote"] = latest
            value["supporting_quotes"] = {}
            for row in db.execute("""SELECT s.version,q.document FROM link_fixed_supporting_quotes s
                    JOIN link_user_quotes q ON q.id=s.quote WHERE s.item=? ORDER BY s.version,q.seq""", (item,)):
                value["supporting_quotes"].setdefault(str(row["version"]), []).append(json.loads(row["document"]))
        if quote and value["kind"] == "document" and not value.get("source_quote"):
            ref = db.execute("SELECT document FROM link_user_quotes WHERE id=?", (quote,)).fetchone()
            if ref:
                value["source_quote"] = json.loads(ref[0])
        return value

    def read(self, duty, query, peer=None):
        item, page = query.get("item"), query.get("page", "0")
        if (duty not in DUTIES or set(query) - {"item","page","kind","search","document","project","collection"}
                or not str(page).isascii() or not str(page).isdecimal() or len(str(page))>7
                or item is not None and not SLUG.fullmatch(item)
                or any(not isinstance(query.get(key), str) or len(query[key]) > limit
                       for key,limit in (("search",300),("project",100),("collection",160)) if key in query)
                or query.get("project") and not ID.fullmatch(query["project"])
                or duty != "archive" and any(key in query for key in ("project","collection"))):
            raise Problem("invalid_center_query", "岗位或页码无效。")
        registry = self.app.registry()
        if peer and not any(s.get("actor_id")==peer["actor_id"] and s.get("membership_state")=="active"
                and s.get("desired_state") not in ("removed","retired","archived") for s in registry["seats"]):
            raise Problem("center_operator_required","请使用已登记的有效工位读取资料。",403)
        with self.db() as db:
            roles = self.roles(db,registry)
            role = roles[duty]
            operator = peer is None or peer["actor_id"] in (role["actor"],role["maintainer"],role["core"])
            if not operator and not item:
                raise Problem("center_operator_required", "由接岗 Agent 或核心领导读取岗位资料。",403)
            if item:
                value = self.record(db,item)
                if value["duty"]!=duty:
                    raise Problem("center_item_missing","找不到岗位记录。",404)
                if not operator and value["sender"] != peer["actor_id"]:
                    raise Problem("center_operator_required","只可读取本人提交的记录。",403)
                return value
            if "document" in query:
                if duty != "reception":
                    raise Problem("invalid_center_query", "工作文档由接待员管理。")
                return self.link_document(registry, query["document"])
            kind = query.get("kind")
            if duty == "reception" and kind == "quotes":
                rows = db.execute("""SELECT q.document, EXISTS(
                        SELECT 1 FROM link_fixed_revision_sources r WHERE r.quote=q.id
                        UNION ALL SELECT 1 FROM link_fixed_supporting_quotes s WHERE s.quote=q.id
                        UNION ALL SELECT 1 FROM link_user_consensus c WHERE json_extract(c.document,'$.quote')=q.id
                    ) AS cited FROM link_user_quotes q ORDER BY cited,q.seq DESC LIMIT 31 OFFSET ?""",
                    (int(page)*30,)).fetchall()
                return {**role,"folder":str(self.folder(role["name"])),"has_more":len(rows)>30,
                        "items":[{**json.loads(row["document"]),"cited":bool(row["cited"])} for row in rows[:30]]}
            if kind and kind not in DUTIES[duty][2]:
                raise Problem("invalid_center_kind", "该岗位没有此分类。")
            search = query.get("search", "").strip()
            project = query.get("project", "").strip()
            collection = query.get("collection", "").strip()
            filters = {
                "duty":duty, "kind":kind, "search":search, "source":search.replace("\\","/"),
                "project":project, "collection":collection, "offset":int(page)*30,
            }
            where = """i.duty=:duty AND (:kind IS NULL OR i.kind=:kind)
                AND (:project='' OR i.project=:project)
                AND (:collection='' OR coalesce(nullif(json_extract(i.attachment,'$.collection'),''),'未分类')=:collection)
                AND (:search='' OR instr(lower(i.title),lower(:search)) OR instr(lower(i.project),lower(:search))
                    OR instr(lower(p.name),lower(:search)) OR instr(lower(json_extract(i.attachment,'$.collection')),lower(:search))
                    OR instr(lower(json_extract(i.attachment,'$.name')),lower(:search))
                    OR instr(lower(json_extract(i.attachment,'$.source')),lower(:source)))"""
            rows = db.execute("""SELECT i.id,i.kind,i.project,i.title,i.sender,i.state,i.version,i.updated,
                    json_extract(i.attachment,'$.collection') AS collection,
                    json_extract(i.attachment,'$.name') AS filename,
                    json_extract(i.attachment,'$.source') AS source,
                    json_extract(i.attachment,'$.bytes') AS bytes
                FROM link_fixed_items i LEFT JOIN registered_projects p ON p.id=i.project
                WHERE """ + where + """
                ORDER BY i.state IN ('done','filed'), i.updated DESC,i.id LIMIT 31 OFFSET :offset""", filters).fetchall()
            filtered_items = db.execute("""SELECT count(*) FROM link_fixed_items i
                LEFT JOIN registered_projects p ON p.id=i.project WHERE """ + where, filters).fetchone()[0]
            docs = {}
            if duty == "reception" and int(page) == 0 and kind in (None,"document","consensus"):
                library = self.document_root(registry)
                docs["documents"] = sorted(p.relative_to(library).as_posix() for p in library.rglob("*.md")
                                           if p.is_file() and p.resolve().is_relative_to(library)) if library else []
            summary = {}
            if duty == "archive":
                total = db.execute("""SELECT count(*),coalesce(sum(json_extract(attachment,'$.bytes')),0)
                    FROM link_fixed_items WHERE duty='archive'""").fetchone()
                summary = {
                    "summary": {
                        "items": total[0],
                        "bytes": total[1],
                        "projects": [dict(r) for r in db.execute("""SELECT i.project AS id,
                            coalesce(p.name,i.project) AS name,count(*) AS count
                            FROM link_fixed_items i LEFT JOIN registered_projects p ON p.id=i.project
                            WHERE i.duty='archive' GROUP BY i.project ORDER BY name""")],
                        "collections": [dict(r) for r in db.execute("""SELECT
                            coalesce(nullif(json_extract(attachment,'$.collection'),''),'未分类') AS name,count(*) AS count
                            FROM link_fixed_items WHERE duty='archive' GROUP BY name ORDER BY name""")],
                    }
                }
            return {**role,"folder":str(self.folder(role["name"])), "items":[dict(r) for r in rows[:30]],
                    "filtered_items":filtered_items,"page":int(page),"page_size":30,"has_more":len(rows)>30,**docs,**summary}

    @staticmethod
    def document_root(registry):
        project = next((p for p in registry["projects"] if p["id"] == "os" and p.get("root")), None)
        if project:
            root = Path(project["root"]).resolve() / "Aieyra Link"
            if root.resolve() == root and root.is_dir():
                return root
        return None

    def document_path(self, registry, name):
        root = self.document_root(registry)
        rel = Path(name)
        path = (root / rel).resolve() if root else None
        if (not path or rel.anchor or ".." in rel.parts or rel.suffix.lower() != ".md"
                or not path.is_relative_to(root) or not path.is_file()):
            raise Problem("document_missing","找不到 Link 工作文档。",404)
        return path

    def link_document(self, registry, name):
        path = self.document_path(registry,name)
        if path.stat().st_size > 2**20:
            raise Problem("document_too_large","请由接岗工位在项目目录读取该文档。",413)
        data = path.read_bytes()
        return {"name":Path(name).as_posix(), "path":str(path), "body":data.decode("utf-8-sig"),
                "sha256":hashlib.sha256(data).hexdigest()}

    def edit_document(self, db, registry, value, actor):
        name = field(value,"document",550)
        body = field(value,"body",24000)
        path = self.document_path(registry,name)
        relative = path.relative_to(self.document_root(registry)).as_posix()
        expected = field(value,"sha256",64)
        target = hashlib.sha256(encode(["link-document",os.path.normcase(str(path))])).hexdigest()[:32]
        before = self.link_document(registry,name)
        content = body.encode("utf-8")
        checksum = hashlib.sha256(content).hexdigest()
        # If the office stopped between replacing the file and committing its journal, finish the same write.
        if before["sha256"] not in (expected,checksum):
            raise Problem("version_conflict","工作文档已更新，请重新读取。",409)
        if before["sha256"] != checksum:
            with tempfile.NamedTemporaryFile(dir=path.parent,delete=False) as stream:
                temp = Path(stream.name)
            try:
                with temp.open("wb") as stream:
                    stream.write(content)
                    stream.flush()
                    os.fsync(stream.fileno())
                if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
                    raise Problem("version_conflict","工作文档已更新，请重新读取。",409)
                os.replace(temp,path)
            finally:
                temp.unlink(missing_ok=True)
        meta = json.dumps({"document":relative, "sha256":checksum},ensure_ascii=False)
        now = time.time()
        row = db.execute("SELECT version FROM link_fixed_items WHERE id=?", (target,)).fetchone()
        if row:
            version = row[0]+1
            db.execute("UPDATE link_fixed_items SET attachment=?,version=?,updated=? WHERE id=?", (meta,version,now,target))
            db.execute("INSERT INTO link_fixed_notes VALUES(?,?,?,?,?,?)", (target,version,actor,"revise",body,now))
        else:
            db.execute("INSERT INTO link_fixed_items VALUES(?, 'reception','document','os',?,?,?,'filed',1,?,?,?)",
                       (target,relative,body,actor,now,now,meta))
        return self.record(db,target)

    def prepare_file(self, registry, value, stack):
        project = next((p for p in registry["projects"] if p["id"]==value["project"] and p.get("root")),None)
        if not project:
            raise Problem("archive_project_required","请指定已登记的来源项目。")
        rel = Path(field(value,"path",550))
        root = Path(project["root"]).resolve()
        source = (root / rel).resolve()
        if (rel.anchor or ".." in rel.parts or not source.is_relative_to(root) or source.is_relative_to(self.root)
                or not source.is_file()):
            raise Problem("archive_source_missing","请提供项目内可读取的文件。")
        folder = self.folder(DUTIES["archive"][0])
        with source.open("rb") as original, tempfile.NamedTemporaryFile(dir=folder, delete=False) as tmp:
            temp = Path(tmp.name)
            stack.callback(temp.unlink, missing_ok=True)
            before = os.fstat(original.fileno())
            checksum = hashlib.sha256()
            while chunk := original.read(1024 * 1024):
                tmp.write(chunk)
                checksum.update(chunk)
            after = os.fstat(original.fileno())
            if (before.st_size,before.st_mtime_ns) != (after.st_size,after.st_mtime_ns):
                raise Problem("archive_source_changed","复制期间来源文件发生变化，请重试。",409)
            tmp.flush()
            os.fsync(tmp.fileno())
        return temp, {"name":source.name, "source":rel.as_posix(), "bytes":after.st_size,
                      "sha256":checksum.hexdigest(), "collection":""}

    def archive_path(self, item, name):
        folder = self.folder(DUTIES["archive"][0]) / item
        path = folder / name
        if not SLUG.fullmatch(item) or Path(name).name != name or path.resolve() != path:
            raise Problem("archive_folder_redirected","档案目录已改变位置。",409)
        return path

    @contextmanager
    def open_attachment(self, item):
        with self.db() as db:
            record = self.record(db, item)
        if record["kind"] != "file":
            raise Problem("archive_file_missing","此记录没有附件。",404)
        attachment = record["attachment"]
        path = self.archive_path(item, attachment["name"])
        mismatch = Problem("archive_integrity_mismatch","存档内容与登记的大小或摘要不符，请档案工位核对。",409)
        # Serve the verified bytes even if the shared file changes during the download.
        with tempfile.SpooledTemporaryFile(max_size=2 * 1024 * 1024) as snapshot:
            try:
                digest = hashlib.sha256()
                with path.open("rb") as source:
                    if os.fstat(source.fileno()).st_size != attachment["bytes"]:
                        raise mismatch
                    while chunk := source.read(1024 * 1024):
                        digest.update(chunk)
                        snapshot.write(chunk)
                if snapshot.tell() != attachment["bytes"] or digest.hexdigest() != attachment["sha256"]:
                    raise mismatch
                snapshot.seek(0)
            except FileNotFoundError:
                raise Problem("archive_file_missing","找不到存档文件。",404) from None
            except OSError:
                raise Problem("archive_unreadable","暂时无法读取并校验存档文件。",503) from None
            yield snapshot, attachment["name"], attachment["bytes"]

    @staticmethod
    def replay(db, actor, rid, digest):
        row = db.execute("SELECT digest,result FROM link_fixed_requests WHERE actor=? AND rid=?", (actor,rid)).fetchone()
        if row and row["digest"] != digest:
            raise Problem("center_request_conflict","该请求编号已用于其他内容。",409)
        return json.loads(row["result"]) if row else None

    @staticmethod
    def user_quote(db, project, item, rid, body):
        quote_id = "quote-" + hashlib.sha256(encode(["owner",rid])).hexdigest()[:32]
        session = "link-reception-" + item
        store_quote(db, {"id":quote_id, "project":project, "source_session":session, "message_ref":rid,
                         "text":body}, session, rid)
        return quote_id

    def relay_quote(self, db, role, value, peer):
        actor, project = peer["actor_id"], peer["project"]
        if role["id"] != "reception" or actor != role["actor"]:
            raise Problem("center_operator_required","由当前接待岗登记收到的转述。",403)
        text = field(value,"text",8000)

        def verified(key, body_key, target):
            key_value, body = field(value,key,64), field(value,body_key,8000)
            if not re.fullmatch(r"[a-f0-9]{64}",key_value):
                raise Problem("quote_relay_unverified","请核对已签收的原投递、完整正文及引用文字。")
            delivery = self.app.office.read("deliveries/"+key_value+".json",{})
            if (delivery.get("id")!=key_value or delivery.get("target")!=target or delivery.get("source")==target
                    or delivery.get("project")!=project or delivery.get("check") or not delivery.get("source_native")
                    or delivery.get("state")!="acknowledged" or text not in body
                    or delivery.get("intent")!=hashlib.sha256(encode([delivery.get("source"),target,body,False])).hexdigest()):
                raise Problem("quote_relay_unverified","请核对已签收的原投递、完整正文及引用文字。")
            return delivery

        received = verified("delivery","delivery_body",actor)
        source = received
        if "source_delivery" in value or "source_body" in value:
            source = verified("source_delivery","source_body",received["source"])
            if source["id"] not in value["delivery_body"]:
                raise Problem("quote_relay_unverified","转交正文须指明上游原投递。")

        # An identical quote may have been recorded through the user conversation or by another shift.
        existing = db.execute("""SELECT id FROM link_user_quotes WHERE json_extract(document,'$.project')=?
                AND json_extract(document,'$.text')=? ORDER BY seq LIMIT 1""",(project,text)).fetchone()
        if existing:
            quote_id = existing["id"]
        else:
            excerpt = hashlib.sha256(text.encode()).hexdigest()[:32]
            ref = source["id"] + ":" + excerpt
            quote_id = "quote-" + hashlib.sha256(encode([source["source_native"],ref])).hexdigest()[:32]
            quote = {"id":quote_id,"project":project,"source_session":source["source_native"],"message_ref":ref,
                     "source_kind":"station-relay","source_actor":source["source"],"source_delivery":source["id"],"text":text}
            store_quote(db,quote,source["source_native"],ref)
        db.execute("INSERT OR IGNORE INTO link_quote_relays VALUES(?,?,?,?,?)",
                   (quote_id,source["id"],received["id"],source["source"],actor))
        return {"id":quote_id,"project":project,"source_delivery":source["id"],"received_delivery":received["id"],
                "reused":existing is not None}

    @staticmethod
    def document_source(db, value, item, project, revision):
        quote = value.get("quote")
        if quote is not None:
            if not isinstance(quote,str) or not db.execute("SELECT 1 FROM link_user_quotes WHERE id=?", (quote,)).fetchone():
                raise Problem("quote_reference_missing","找不到引用的用户原话。",404)
        if value.get("kind") == "consensus":
            if not quote:
                raise Problem("quote_reference_missing","共识须引用用户确认的原话。")
            body = field(value, "body", 1200)
            store_consensus(db, {"id":"fixed-"+item, "revision":revision, "project":project, "projects":[project],
                                 "text":body, "quote":quote})
        if value.get("kind") in DOCUMENTS:
            extra = value.get("supporting_quotes", [])
            if (not isinstance(extra,list) or len(extra)>30 or any(not isinstance(q,str) or not db.execute(
                    "SELECT 1 FROM link_user_quotes WHERE id=?", (q,)).fetchone() for q in extra)):
                raise Problem("quote_reference_missing","请引用已登记的用户原话。")
            db.executemany("INSERT INTO link_fixed_supporting_quotes VALUES(?,?,?)",
                           ((item,revision+1,q) for q in sorted(set(extra)-{quote})))
            db.execute("INSERT INTO link_fixed_revision_sources VALUES(?,?,?)",(item,revision+1,quote))
        return {"quote":quote} if quote else {}

    def assign(self, db, registry, role, value, actor):
        duty, action = role["id"], value["action"]
        if duty not in ("maintainer", "center"):
            raise Problem("maintainer_owns_office_sections","接待与档案随 Link 负责人交接。",409)
        if action == "assign":
            if actor not in ("owner", role["maintainer"], role["core"]) or "actor" not in value:
                raise Problem("center_assignment_denied","请由 Link 负责人或核心领导指定接岗工位。",403)
            target = value["actor"]
        elif action == "join":
            if role["assigned"] and role["assigned"] != actor:
                raise Problem("center_assignment_denied","已委派的岗位由 Link 负责人或核心领导交接。",403)
            target = actor
        else:
            if actor != role["assigned"]:
                raise Problem("center_assignment_denied","只有已接岗工位能离岗。",403)
            target = None
        if type(value.get("version")) is not int or value["version"] != role["version"]:
            raise Problem("version_conflict","岗位已变更，请重新读取。",409)
        from os_scope import accepts
        if target is not None and not any(s.get("actor_id")==target and s.get("membership_state")=="active" and accepts(s.get("project"))
                and (duty != "center" or s.get("project") in ("os","aieyra-central","aieyra-os-product"))
                and s.get("desired_state") not in ("removed","retired","archived") for s in registry["seats"]):
            raise Problem("center_actor_missing","请选择已登记的工位。",404)
        if target != role["assigned"]:
            db.execute("""UPDATE link_fixed_duties SET actor=?,version=version+1 WHERE actor IS NOT ?
                       AND (duty=? OR (?='maintainer' AND duty IN ('reception','archive')))""",
                       (target,target,duty,duty))
        return self.roles(db,registry)[duty]

    def submit(self, db, registry, role, value, actor, operator, human, prepared):
        duty, kind, project = role["id"], value.get("kind"), value["project"]
        if kind not in DUTIES[duty][2] or human and kind != "request":
            raise Problem("invalid_center_kind","资料类型与岗位不符。")
        if kind in DOCUMENTS and not operator:
            raise Problem("center_operator_required","由接待员或核心领导维护工作文档。",403)
        if not any(p["id"] == project for p in registry["projects"]):
            raise Problem("project_missing","请选择已登记的项目。",404)
        body = field(value,"body",16000)
        title = field(value,"title",160) if "title" in value else body.strip().splitlines()[0][:100]
        item = hashlib.sha256(encode([actor,value["request_id"]])).hexdigest()[:32]
        now = time.time()
        meta = {}
        if kind == "file":
            temp, meta = prepared
            path = self.archive_path(item, meta["name"])
            path.parent.mkdir(exist_ok=True)
            os.replace(temp, path)
            meta["path"] = str(path)
        elif human:
            meta["quote"] = self.user_quote(db,project,item,value["request_id"],body)
        elif kind in DOCUMENTS:
            meta = self.document_source(db,value,item,project,0)
        state = "filed" if kind in DOCUMENTS else "open"
        db.execute("INSERT INTO link_fixed_items VALUES(?,?,?,?,?,?,?,?,1,?,?,?)",
                   (item,duty,kind,project,title,body,actor,state,now,now,json.dumps(meta,ensure_ascii=False)))
        if state == "open":
            priority = "urgent" if human else value.get("priority", "normal")
            if priority not in ("urgent", "normal"):
                raise Problem("invalid_center_priority","岗位待办可选 urgent 或 normal。")
            db.execute("INSERT INTO link_fixed_notices(item,version,audience,priority) VALUES(?,1,'duty',?)",
                       (item,priority))
        return self.record(db,item)

    def update_item(self, db, role, value, actor, operator, human):
        item = field(value,"item",32)
        current = self.record(db,item)
        action, kind = value["action"], current["kind"]
        if current["duty"] != role["id"] or not (operator or human and kind=="request" and current["sender"]=="owner"):
            raise Problem("center_operator_required","该岗位记录需要对应的处理权限。",403)
        if type(value.get("version")) is not int or value["version"] != current["version"]:
            raise Problem("version_conflict","记录已更新，请读取后继续。",409)
        body = field(value,"body",16000)
        state, title, meta = current["state"], current["title"], current["attachment"] or {}
        if action=="revise" and meta.get("document"):
            raise Problem("document_hash_required","请用 edit-document 和当前文件摘要修订这份项目文档。",409)
        now, version = time.time(), current["version"]+1
        allowed = {"user-message":kind=="request" and human, "reply":kind=="request" and not human,
                   "forward":kind=="request" and state in ("open","doing","forwarded"),
                   "start":kind in ("issue","file","request") and state=="open",
                   "finish":kind not in DOCUMENTS and state in PENDING,
                   "revise":kind in DOCUMENTS, "catalog":kind=="file",
                   "note":kind=="issue" and state in (*PENDING,"done")}
        if not allowed.get(action):
            raise Problem("center_state_conflict","当前记录不能执行此操作。",409)
        notice = None
        if action == "user-message":
            quote = self.user_quote(db,current["project"],item,value["request_id"],body)
            meta.setdefault("followup_quotes", {})[str(version)] = quote
            state, notice = "open", "duty"
        elif action == "forward":
            state, notice = "forwarded", "core"
        elif action == "catalog":
            meta["collection"] = field(value,"collection",160)
            title = field(value,"title",160) if "title" in value else title
            state = "filed"
        elif action == "revise":
            meta = self.document_source(db,{**value,"kind":kind},item,current["project"],current["version"])
            title = field(value,"title",160) if "title" in value else title
        elif action in ("start","finish"):
            state = "doing" if action=="start" else "done"
        db.execute("UPDATE link_fixed_items SET state=?,title=?,attachment=?,version=?,updated=? WHERE id=?",
                   (state,title,json.dumps(meta,ensure_ascii=False),version,now,item))
        db.execute("INSERT INTO link_fixed_notes VALUES(?,?,?,?,?,?)", (item,version,actor,action,body,now))
        if notice:
            db.execute("INSERT INTO link_fixed_notices(item,version,audience,priority) VALUES(?,?,?,'urgent')",
                       (item,version,notice))
        return self.record(db,item)

    def write(self, peer, value, human=False):
        actor = "owner" if peer is None else peer["actor_id"]
        rid = field(value, "request_id", 100)
        if not ID.fullmatch(rid):
            raise Problem("invalid_center_request", "请使用稳定的请求编号。")
        duty, action = field(value,"duty",30), field(value,"action",30)
        if (duty not in DUTIES or peer is None and not human and (not self.app.local_link or action != "assign")
                or human and (duty != "reception" or action not in ("submit","user-message"))):
            raise Problem("invalid_center_action","岗位操作无效。")
        if action == "submit" and (not isinstance(value.get("kind"), str) or value["kind"] not in DUTIES[duty][2]):
            raise Problem("invalid_center_kind","资料类型与岗位不符。")
        digest = hashlib.sha256(encode(value)).hexdigest()
        registry = self.app.registry()
        if action == "submit":
            value = {**value, "project":value.get("project") or (peer or {}).get("project") or "os"}
            from os_scope import accepts
            if not accepts(value["project"]):
                raise Problem("project_scope_denied", "请选择本项目的领域。", 403)
        with ExitStack() as cleanup:
            with self.db() as db:
                result = self.replay(db,actor,rid,digest)
            if not result:
                prepared = None
                if action == "submit" and value["kind"] == "file":
                    with self.db() as db:
                        role = self.roles(db,registry)[duty]
                    if peer["project"] != value["project"] and actor not in (role["actor"],role["maintainer"],role["core"]):
                        raise Problem("project_scope_denied","请从本项目提交档案。",403)
                    prepared = self.prepare_file(registry,value,cleanup)
                with self.db() as db:
                    db.execute("BEGIN IMMEDIATE")
                    result = self.replay(db,actor,rid,digest)
                    if not result:
                        role = self.roles(db,registry)[duty]
                        operator = actor in (role["actor"],role["maintainer"],role["core"])
                        if prepared and peer["project"] != value["project"] and not operator:
                            raise Problem("project_scope_denied","当前接岗工位已变更。",403)
                        if action in ("assign","join","leave"):
                            result = self.assign(db,registry,role,value,actor)
                        elif action == "record-quote":
                            result = self.relay_quote(db,role,value,peer)
                        elif action == "edit-document":
                            if duty != "reception" or not operator:
                                raise Problem("center_operator_required","工作文档由接待员或核心领导维护。",403)
                            result = self.edit_document(db,registry,value,actor)
                        elif action == "submit":
                            result = self.submit(db,registry,role,value,actor,operator,human,prepared)
                        else:
                            result = self.update_item(db,role,value,actor,operator,human)
                        if "kind" in result:
                            db.execute("INSERT OR IGNORE INTO link_fixed_projection VALUES(?)",(result["id"],))
                        db.execute("INSERT INTO link_fixed_requests VALUES(?,?,?,?)",
                                   (actor,rid,digest,json.dumps(result,ensure_ascii=False)))
        self.wake.set()
        if "kind" in result:
            self.project_record(result["id"])
        return result

    def notify_handoff(self):
        with self.db() as db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("""SELECT h.*,r.actor FROM link_duty_handoffs h JOIN link_fixed_routes r USING(duty)
                WHERE receipt IS NULL AND next_try<=? ORDER BY seq LIMIT 1""",(time.time(),)).fetchone()
            if not row:
                return False
            if bool(row["joining"]) != (row["actor"] == row["target"]):
                db.execute("UPDATE link_duty_handoffs SET receipt='superseded' WHERE seq=?", (row["seq"],))
                return True
            db.execute("UPDATE link_duty_handoffs SET next_try=? WHERE seq=?",(time.time()+30,row["seq"]))
        duty = row["duty"]
        body = f"你已接管{DUTIES[duty][0]}，可用 office/centers/{duty} 查看当前待办。" if row["joining"] else (
            f"{DUTIES[duty][0]}已交接，请以 office/status 显示的当前负责人为准。")
        try:
            result = self.app.office.send({"actor_id":"owner","project":"os"},{"native_session_id":None,"version":0},
                {"target":row["target"], "request_id":"duty-handoff-" + str(row["seq"]), "body":body}, False,
                registered_only=True, leader=True, default_priority="urgent")
        except Problem as error:
            if error.code != "office_target_outside_project":
                return True
            result = {"id":"superseded"}
        with self.db() as db:
            db.execute("UPDATE link_duty_handoffs SET receipt=? WHERE seq=? AND receipt IS NULL",
                       (result["id"],row["seq"]))
        return True

    def notify(self):
        if self.notify_handoff():
            return True
        with self.db() as db:
            row = db.execute("""SELECT n.*,i.duty,i.title,i.sender,i.state,i.kind FROM link_fixed_notices n
                JOIN link_fixed_items i ON i.id=n.item WHERE n.receipt IS NULL AND n.next_try<=?
                ORDER BY CASE WHEN n.priority='urgent' OR (n.priority IS NULL AND i.kind='request')
                              THEN 0 ELSE 1 END,n.next_try,n.rowid LIMIT 1""",(time.time(),)).fetchone()
            if not row:
                return False
        role = next(r for r in self.overview(self.app.registry()) if r["id"]==row["duty"])
        target = role["core"] if row["audience"]=="core" else role["actor"]
        retry_at = time.time()+30
        with self.db() as db:
            if not db.execute("""UPDATE link_fixed_notices SET next_try=? WHERE item=? AND version=?
                    AND receipt IS NULL AND next_try<=?""",(retry_at,row["item"],row["version"],time.time())).rowcount:
                return True
        if not target:
            return True
        rid = "fixed-" + hashlib.sha256(encode([row["item"],row["version"],target])).hexdigest()[:40]
        if row["state"] not in PENDING:
            receipt = "closed"
        elif target == row["sender"] and row["version"] == 1:
            receipt = "own"
        else:
            body = f"【{role['name']}】请查阅 {row['item']} 的第 {row['version']} 版。" + (
                "接待员已整理用户要求，待核心领导处理。" if row["audience"]=="core" else "该岗位有待处理的记录。")
            body += f" 用本人工位读取 office/centers/{role['id']}?item={row['item']}。"
            try:
                delivery = self.app.office.send({"actor_id":"owner","project":"os"},{"native_session_id":None,"version":0},
                    {"target":target,"request_id":rid,"body":body},False,registered_only=True,leader=True,
                    default_priority=row["priority"] or ("urgent" if row["kind"]=="request" else "normal"))
                receipt = delivery["id"]
            except Problem:
                return True
        with self.db() as db:
            db.execute("""UPDATE link_fixed_notices SET receipt=? WHERE item=? AND version=? AND next_try=?
                AND EXISTS (SELECT 1 FROM link_fixed_routes WHERE duty=? AND
                    CASE WHEN ?='core' THEN core ELSE actor END=?)""",
                       (receipt,row["item"],row["version"],retry_at,row["duty"],row["audience"],target))
        return True

    def run(self):
        while not self.app.stop.is_set():
            self.wake.clear()
            try:
                with self.db() as db:
                    row = db.execute("SELECT item FROM link_fixed_projection LIMIT 1").fetchone()
                if row:
                    self.project_record(row[0])
                if self.notify() or row:
                    continue
            except (Problem, OSError):
                pass
            self.wake.wait(15)

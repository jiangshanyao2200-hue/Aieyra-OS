"""One local OS development projection shared by the Center UI and enrolled agents."""
import hashlib
import os
from pathlib import Path
import sqlite3
import sys

from service_common import Problem
from os_scope import accepts


def development_paths():
    link = Path(__file__).resolve().parents[3]
    return link, link / "文档"


def development_documents(directory, name=None):
    if directory.resolve() != directory or not (directory / "INDEX.md").is_file():
        raise Problem("documents_unavailable", "本机项目文档暂不可用。", 503)
    files = {}
    for parent, folders, names in os.walk(directory, followlinks=False):
        base = Path(parent)
        folders[:] = [d for d in folders if (base / d).resolve() == base / d]
        for filename in names:
            path = base / filename
            if path.suffix.lower() == ".md" and path.resolve() == path and path.is_file():
                files[path.relative_to(directory).as_posix()] = path
    if name is None:
        return {"documents": sorted(files)}
    path = files.get(name)
    if path is None:
        raise Problem("document_missing", "项目文档目录中没有这份文件。", 404)
    with path.open("rb") as stream:
        data = stream.read(2**20 + 1)
    if len(data) > 2**20:
        raise Problem("document_too_large", "请从项目目录打开这份文档。", 413)
    return {"document": {"path": name, "sha256": hashlib.sha256(data).hexdigest(), "body": data.decode("utf-8-sig")}}


def read(app, query, peer=None):
    if (len(query) > 1 or set(query) - {"q", "documents", "document"} or
            any(len(values) != 1 for values in query.values()) or "documents" in query and query["documents"] != ["1"]):
        raise Problem("invalid_knowledge_query", "请输入一项查询。")
    term = query.get("q", [""])[0].strip()
    if len(term) > 250:
        raise Problem("invalid_knowledge_query", "查询最多 250 字。")
    if peer and not accepts(peer["project"]):
        raise Problem("project_scope_denied", "此入口属于 Aieyra OS 工位。", 403)
    context = app.project_context
    registry = app.registry()
    project = next((p for p in registry["projects"] if p["id"] == "os"), None)
    if project is None:
        raise Problem("project_missing", "办公室尚未登记 OS。", 404)
    core, directory = development_paths()
    identity = {"project": "os", "office_id": app.runtime_identity["office_id"]}
    if "documents" in query or "document" in query:
        return {**identity, **development_documents(directory, query.get("document", [None])[0])}
    roles = {r["id"]: r for r in app.fixed_stations.overview(registry)}
    lead = roles["maintainer"]["core"]
    seats = [{"id": "core", "name": "系统负责人", "actor": lead}]
    seats.extend({"id": k, "name": roles[k]["name"], "actor": roles[k]["assigned"]} for k in ("maintainer", "center"))
    result = {**identity, "stations": seats, "decisions": context.consensus(project, include_body=True)["user"]}
    if term:
        try:
            # The two programs each own a catalog.py. A qualified import keeps
            # the map reader in its installed package and uses Python's import lock.
            if not (core / "Program/development/center/project_map.py").is_file():
                raise FileNotFoundError("project_map")
            if str(core) not in sys.path:
                sys.path.append(str(core))
            from Program.development.center.project_map import lookup
            result["map"] = lookup(core.resolve(), term)
        except (ImportError, OSError, ValueError, sqlite3.Error):
            result["map"] = {"state": "unavailable", "revision": None, "files": [], "surfaces": []}
    return result

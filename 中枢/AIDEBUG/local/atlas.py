"""Persist source snapshots, reverse imports, and outstanding reevaluations."""
import ast
import hashlib
import json
from pathlib import Path
import posixpath
import re
import sqlite3
import time
from collections import defaultdict, deque

if __package__:
    from .catalog import discover, files, matching
else:
    from catalog import discover, files, matching

DECL = re.compile(r"(?m)^[ \t]*(?:export (?:default )?)?(?:async )?(?:function\s*\*?|class|func(?:\s*\([^)\n]*\))?|type|def)\s+([\w$]+)")
JS_IMPORT = re.compile(r"""(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*|\b(?:src|href)=)["']([^"'\n]+)["']""")
GO_IMPORT = re.compile(r'(?ms)^import\s*\((.*?)^\)|^import\s+([^\n]+)')
SUFFIXES = ("", ".mjs", ".cjs", ".js", ".ts", ".tsx", ".py", "/index.js", "/index.ts", "/index.tsx", "/__init__.py")
CSS_IMPORT = re.compile(
    r"""(?:^|;)\s*@import\s+(?:url\(\s*)?(?:"([^"\n]+)"|'([^'\n]+)'|([^'"\s);]+))""", re.I | re.M)
EDGE_FORMAT = "3"
HEADER = re.compile(rb"(?m)^[ \t]*(?://|/\*|\#|--|<!--)\s*<AI-CHAIN v1>\s*$")
CHAIN_CONTRACTS = ("Contracts/code-chains.json", "核心/OS/Contracts/code-chains.json")
ASCII_TOKEN = re.compile(r"(?:\.\./)*[A-Za-z0-9_$][A-Za-z0-9_$./-]*\.[A-Za-z0-9]{1,8}|[A-Za-z_$][A-Za-z0-9_$-]{2,}")


def _is_chain_contract(name):
    return name in CHAIN_CONTRACTS


def digest(data):
    return hashlib.sha256(data).hexdigest()


def connect(state, root):
    state.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(state / "map.db", timeout=60)
    con.row_factory = sqlite3.Row
    con.executescript("""
        pragma journal_mode=wal;
        create table if not exists meta(key text primary key,value text);
        create table if not exists files(path text primary key, stamp integer, size integer, hash text, symbols text, imports text);
        create table if not exists source_edges(caller text, dependency text, primary key(caller,dependency)) without rowid;
        create index if not exists source_callers on source_edges(dependency,caller);
        create table if not exists source_terms(term text, path text, primary key(term,path)) without rowid;
        create table if not exists changes(id integer primary key, at real, revision text, data text);
        create table if not exists jobs(id integer primary key, batch integer, scene text, revision text, reason text, state text, output text);
        create table if not exists job_receipts(job integer primary key,digests text not null);
        create table if not exists source_headers(path text primary key, fields text not null);
        create table if not exists source_chain_contract(id integer primary key check(id=1), document text not null);
    """)
    try:
        with con:
            con.execute("insert or ignore into meta values('root',?)", (str(root),))
            saved = con.execute("select value from meta where key='root'").fetchone()[0]
            if Path(saved) != root:
                raise ValueError("This state directory belongs to " + saved)
    except Exception:
        con.close()
        raise
    return con


def extract(name, raw):
    text = raw.decode("utf-8-sig", "replace")
    suffix = Path(name).suffix
    if suffix == ".py":
        try:
            tree = ast.parse(text)
        except SyntaxError as exc:
            return [], ["?syntax:" + str(exc.lineno)]
        symbols = [[n.name, n.lineno] for n in ast.walk(tree) if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef))]
        imports = []
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                imports.extend(n.name for n in node.names)
            elif isinstance(node, ast.ImportFrom):
                if node.module:
                    imports.append("." * node.level + node.module)
                else:
                    imports.extend("." * node.level + n.name for n in node.names if n.name != "*")
        return symbols, sorted(set(imports))
    symbols = [[m[1], text.count("\n", 0, m.start()) + 1] for m in DECL.finditer(text)] if suffix in {".go", ".mjs", ".cjs", ".js", ".ts", ".tsx"} else []
    if suffix == ".go":
        imports = [s for m in GO_IMPORT.finditer(text) for s in re.findall(r'"([^"\n]+)"', m[1] or m[2])]
    elif suffix == ".mod" and name.endswith("go.mod"):
        imports = re.findall(r"(?m)^module\s+(\S+)", text)
    elif suffix == ".css":
        # A background URL does not import another stylesheet. Ignore comments,
        # media qualifiers and off-site URLs without opening any resource.
        css = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
        imports = [s for match in CSS_IMPORT.findall(css) for s in match
                   if s and not re.match(r"^(?:[a-z][a-z0-9+.-]*:|/)", s, re.I)]
    elif suffix in {".html", ".mjs", ".cjs", ".js", ".ts", ".tsx"}:
        cleaned = re.sub(r"/\*.*?\*/", "", text, flags=re.S) if suffix != ".html" else text
        if suffix != ".html":
            cleaned = re.sub(r"(?m)^[ \t]*//[^\n]*$", "", cleaned)
        imports = JS_IMPORT.findall(cleaned)
    else:
        imports = []
    return symbols, sorted(set(imports))


def header_fields(raw):
    """Cache declarations from a real comment preamble; never run embedded commands."""
    prefix = raw[:32768]
    start = HEADER.search(prefix[:2048])
    if not start:
        return None
    body, sep, _ = prefix[start.end():].partition(b"</AI-CHAIN>")
    if not sep:
        return {}
    return dict(re.findall(r"(?m)^[ \t]*(?://|\*|\#|--)\s*(Map|Owner|Impact):[ \t]*(.*?)\s*$",
                           body.decode("utf-8-sig", "replace")))


def graph(rows):
    """Bounded static edges. Dynamic bindings remain outside this graph."""
    packages = defaultdict(list)
    mods = {}
    for path, row in rows.items():
        if path.endswith(".go") and not path.endswith("_test.go"):
            packages[posixpath.dirname(path)].append(path)
        if path.endswith("go.mod"):
            for module in json.loads(row["imports"]):
                mods[module] = posixpath.dirname(path)
    reverse = defaultdict(set)
    for path, row in rows.items():
        parent = posixpath.dirname(path)
        for spec in json.loads(row["imports"]):
            if path.endswith(".go"):
                for module, base in mods.items():
                    if spec == module or spec.startswith(module + "/"):
                        rel = spec[len(module):].lstrip("/")
                        target_pkg = posixpath.normpath(posixpath.join(base, rel)) if rel else base
                        if target_pkg == ".":
                            target_pkg = ""
                        for dest in packages[target_pkg]:
                            reverse[dest].add(path)
                continue
            if path.endswith(".py"):
                prefix = len(spec) - len(spec.lstrip("."))
                name = spec.lstrip(".").replace(".", "/")
                candidate = posixpath.join(parent, "../" * max(0, prefix-1), name)
            elif spec.startswith(".") or path.endswith((".html", ".css")):
                local = spec.partition("#")[0].partition("?")[0]
                if not local or local.startswith("/"):
                    continue
                candidate = posixpath.join(parent, local)
            else:
                continue
            for ext in SUFFIXES:
                dest = posixpath.normpath(candidate + ext)
                if dest in rows:
                    reverse[dest].add(path)
                    break
    return reverse


def affected(paths, old, new):
    queue = deque(paths)
    reasons = {p: [p] for p in paths}
    while queue:
        path = queue.popleft()
        for caller in sorted(old.get(path, set()) | new.get(path, set())):
            if caller not in reasons:
                reasons[caller] = reasons[path] + [caller]
                queue.append(caller)
    return reasons


def edge_index_state(db):
    versions = dict(db.execute("select key,value from meta where key in ('revision','sourceEdgesRevision','sourceEdgesFormat')"))
    revision = versions.get("revision")
    # Older workers still write sourceEdgesRevision. Tie the resolver version
    # to the same revision so an older rebuild cannot qualify a stale graph.
    current = bool(revision and versions.get("sourceEdgesRevision") == revision
                   and versions.get("sourceEdgesFormat") == EDGE_FORMAT + "/" + revision)
    return revision, current


def source_context(db, query, limit=4):
    """Resolve local file and symbol mentions against one committed atlas revision."""
    # Indexed project documents use ../文档 paths beside the core source root.
    cleaned = query.replace("\\", "/")[:1000]
    tokens = re.findall(r"(?:\.\./)*[\w$][\w$./-]*", cleaned)
    # Also extract ASCII filenames/identifiers embedded inside CJK natural-language queries
    # (e.g., "分析runtime-health.mjs和synthesizeHealPlan的调用链").
    ascii_tokens = ASCII_TOKEN.findall(cleaned)
    terms = list(dict.fromkeys(t.rstrip(".") for t in (*ascii_tokens, *tokens) if t.rstrip(".")))[:32]
    limit = max(0, min(limit, 8))
    with db:
        db.execute("begin")
        revision, current = edge_index_state(db)
        result = {"source": "atlas.static-imports", "revision": revision, "files": [],
                  "state": "indexed" if current else "unindexed"}
        if result["state"] == "unindexed" or not terms or not limit:
            return result
        encoded = json.dumps(terms)
        matches = db.execute("""
            with terms(term) as (select value from json_each(?))
            select path,hash from files where path in (
                select path from source_terms where term in (select term from terms))
            order by (path in (select term from terms)) desc,path limit ?""", (encoded, limit))
        for path, sha in matches:
            dependencies = db.execute("select dependency from source_edges where caller=? order by dependency limit 8", (path,))
            callers = db.execute("select caller from source_edges where dependency=? order by caller limit 8", (path,))
            result["files"].append({"path": path, "sha256": sha, "dependencies": [r[0] for r in dependencies],
                                    "callers": [r[0] for r in callers]})
        return result


def scan(root, state, full=False):
    start = time.perf_counter()
    con = connect(state, root)
    try:
        con.execute("begin immediate")
        old = {r["path"]: r for r in con.execute("select * from files")}
        initialized = con.execute("select value from meta where key='revision'").fetchone()
        headers_ready = con.execute("select 1 from meta where key='sourceHeaderFormat' and value='1'").fetchone()
        # A parser upgrade can change edges without a change in source bytes.
        # Refresh affected import lists, keeping the revision and edit history.
        rebuild_styles = not edge_index_state(con)[1]
        contract_ready = con.execute("select 1 from source_chain_contract where id=1").fetchone()
        seen, changed, deleted = set(), {}, {}
        for name, path in files(root):
            try:
                stat = path.stat()
                previous = old.get(name)
                need_contract = _is_chain_contract(name) and not contract_ready
                needs_extract = rebuild_styles and name.endswith(".css")
                if headers_ready and not needs_extract and not need_contract and not full and previous and (stat.st_mtime_ns, stat.st_size) == (previous["stamp"], previous["size"]):
                    seen.add(name)
                    continue
                raw = path.read_bytes()
            except FileNotFoundError:
                continue
            seen.add(name)
            sha = digest(raw)
            if _is_chain_contract(name) and (not contract_ready or not previous or previous["hash"] != sha):
                con.execute("insert or replace into source_chain_contract values(1,?)", (raw.decode("utf-8-sig","replace"),))
            if not headers_ready or not previous or previous["hash"] != sha:
                fields = header_fields(raw)
                if fields is None:
                    con.execute("delete from source_headers where path=?", (name,))
                else:
                    con.execute("insert or replace into source_headers values(?,?)", (name,json.dumps(fields)))
            if previous and previous["hash"] == sha:
                if needs_extract:
                    con.execute("update files set imports=? where path=?", (json.dumps(extract(name, raw)[1]), name))
                con.execute("update files set stamp=?,size=? where path=?", (stat.st_mtime_ns, len(raw), name))
                continue
            symbols, imports = extract(name, raw)
            changed[name] = "modify" if previous else "add"
            con.execute("insert or replace into files values(?,?,?,?,?,?)", (name, stat.st_mtime_ns, len(raw), sha, json.dumps(symbols), json.dumps(imports)))
        for name in sorted(old.keys() - seen):
            changed[name] = "delete"
            deleted.setdefault(old[name]["hash"], []).append(name)
            con.execute("delete from files where path=?", (name,))
            con.execute("delete from source_headers where path=?", (name,))
        if not any(contract in seen for contract in CHAIN_CONTRACTS):
            con.execute("delete from source_chain_contract")
        con.execute("insert or replace into meta values('sourceHeaderFormat','1')")
        if not changed and initialized and edge_index_state(con)[1]:
            con.commit()
            return {"revision": initialized[0], "changes": 0, "files": len(seen), "elapsedMs": round((time.perf_counter()-start)*1000, 2)}
        new = {r["path"]: r for r in con.execute("select * from files order by path")}
        revision = digest(json.dumps([(p,r["hash"]) for p,r in new.items()], ensure_ascii=False).encode())
        reverse = graph(new)
        con.execute("delete from source_edges")
        con.executemany("insert into source_edges values(?,?)",
                        ((caller, dest) for dest, callers in reverse.items() for caller in callers))
        con.execute("delete from source_terms")
        for name, row in new.items():
            terms = {name, posixpath.basename(name)}
            terms.update(symbol for symbol, _ in json.loads(row["symbols"]))
            con.executemany("insert into source_terms values(?,?)", ((term,name) for term in terms))
        con.execute("insert or replace into meta values('sourceEdgesRevision',?)", (revision,))
        con.execute("insert or replace into meta values('sourceEdgesFormat',?)", (EDGE_FORMAT + "/" + revision,))
        if not changed and initialized:
            con.commit()
            return {"revision": revision, "changes": 0, "files": len(seen), "elapsedMs": round((time.perf_counter()-start)*1000, 2)}
        renames = {}
        additions = defaultdict(list)
        for path, kind in changed.items():
            if kind == "add":
                additions[new[path]["hash"]].append(path)
        for sha, sources in deleted.items():
            if len(sources) == len(additions[sha]) == 1:
                renames[sources[0]] = additions[sha][0]
        details = {"changes": changed if initialized else {}, "baseline": not initialized, "renames": renames}
        paths = affected(changed, graph(old), reverse) if initialized else {}
        details["affected"] = paths
        batch = con.execute("insert into changes(at,revision,data) values(?,?,?)", (time.time(), revision, json.dumps(details, ensure_ascii=False))).lastrowid
        scheduled = []
        outstanding = {r["scene"]: json.loads(r["reason"]) for r in con.execute(
            "select scene,reason from jobs where state in ('pending','running') order by id")}
        con.execute("update jobs set state='superseded' where state='pending'")
        for key, scene in discover(root, new).items():
            matches = matching(paths, scene)
            if not matches and not (scene["automatic"] and key in outstanding):
                continue
            reason = [paths[p] for p in matches]
            previous = outstanding.get(key)
            if isinstance(previous, list):
                reason.extend(chain for chain in previous if chain not in reason)
            elif not reason:
                reason = [["source changed during previous run"]]
            status = "pending" if scene["automatic"] else "available"
            con.execute("insert into jobs(batch,scene,revision,reason,state) values(?,?,?,?,?)", (batch, key, revision, json.dumps(reason, ensure_ascii=False), status))
            if status == "pending":
                scheduled.append(key)
        con.execute("insert or replace into meta values('revision',?)", (revision,))
        con.commit()
        return {"batch": batch, "revision": revision, "files": len(new), "changes": len(changed), "renames": renames, "scheduled": scheduled, "elapsedMs": round((time.perf_counter()-start)*1000, 2)}
    finally:
        con.close()


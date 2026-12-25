"""Resolve existing AI-CHAIN show commands with the current AIDEBUG source reader."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import sys

OS_ROOT = Path(__file__).resolve().parents[1]
ROOT = OS_ROOT.parents[1]
sys.path.insert(0, str(ROOT / "中枢/AIDEBUG/local"))

import atlas
import catalog


def inventory():
    # Only include the checked-in source trees. The scanner excludes symlinks,
    # reparse points, dependencies, generated output and user profiles.
    for base in (OS_ROOT, ROOT / "中枢/Core", ROOT / "中枢/UI", ROOT / "中枢/AIDEBUG"):
        for name, file in catalog.files(base):
            if ".." in Path(name).parts or file.suffix.lower() not in catalog.CODE | {".mod"}:
                continue
            if "vendor" in file.parts or file.suffix.lower() in {".svg", ".wasm"}:
                continue
            yield file.relative_to(ROOT).as_posix(), file


def old_name(header):
    # Treat legacy comments as inert path hints, never as executable commands.
    value = header.get("Impact", "")
    match = re.fullmatch(r"python -B scripts/code-atlas\.py show (.+)", value)
    return match[1].strip("\"'").replace("\\", "/") if match else None


def declarations(name, raw, symbols):
    """Readable landmarks for CODEMAP. Never execute indexed source."""
    if name.endswith(".py"):
        return list(dict.fromkeys(n for n, _ in sorted(symbols, key=lambda pair: pair[1])))
    if not name.endswith((".go", ".js", ".mjs", ".cjs", ".ts", ".tsx")):
        return None
    # The shared impact analysis includes nested declarations. Prefer module
    # level declarations and exported bindings for a short navigation list.
    text = raw.decode("utf-8-sig", "replace")
    items = re.findall(r"(?m)^(?:export (?:default )?)?(?:async )?"
                       r"(?:function\s*\*?|class|func(?:\s*\([^\n)]*\))?|type|(?:const|let|var))"
                       r"\s+([\w$]+)", text)
    return list(dict.fromkeys(items or (n for n, _ in symbols)))


def relations(rows):
    """Project paths only. Reuse show/impact edges, with no runtime inference."""
    reverse = atlas.graph(rows)
    forward = {}
    for target, consumers in reverse.items():
        for source in consumers:
            forward.setdefault(source, set()).add(target)
    return {
        name: {"imports": sorted(forward.get(name, ())),
               "consumers": sorted(reverse.get(name, ())),
               "declarations": row["declarations"]}
        for name, row in rows.items() if name.startswith("核心/OS/")
    }


def collect(*, landmarks=False):
    rows, headers, aliases = {}, {}, {}
    revision = hashlib.sha256()
    for name, file in sorted(inventory()):
        raw = file.read_bytes()
        symbols, imports = atlas.extract(name, raw)
        digest = atlas.digest(raw)
        revision.update((digest + "  " + name + "\n").encode())
        rows[name] = {"hash": digest, "symbols": symbols, "imports": json.dumps(imports)}
        if landmarks:
            rows[name]["declarations"] = declarations(name, raw, symbols)
        header = atlas.header_fields(raw) or {}
        headers[name] = header
        hint = old_name(header)
        if hint:
            aliases.setdefault(hint, []).append(name)
    return rows, headers, aliases, revision.hexdigest()


def resolve(name, rows, aliases):
    name = name.replace("\\", "/")
    if Path(name).is_absolute() or Path(name).drive or ".." in Path(name).parts:
        raise ValueError("请提供当前工程中的相对源码路径")
    name = Path(name).as_posix()
    for candidate in ("核心/OS/" + name, name):
        if candidate in rows:
            return candidate
    matches = aliases.get(name, [])
    if len(matches) == 1:
        return matches[0]
    raise ValueError("路径未登记或有重名，请指定现行文件路径")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    show = commands.add_parser("show")
    show.add_argument("file")
    commands.add_parser("check")
    commands.add_parser("relations")
    args = parser.parse_args()
    rows, headers, aliases, revision = collect(landmarks=args.command == "relations")
    if args.command == "relations":
        print(json.dumps({"schema": 1, "files": relations(rows)}, ensure_ascii=False, separators=(",", ":")))
        return 0
    if args.command == "check":
        moved, unresolved = [], []
        for hint, owners in aliases.items():
            try:
                actual = resolve(hint, rows, aliases)
            except ValueError:
                actual = None
            if owners != [actual]:
                unresolved.append({"hint": hint, "owners": owners})
            elif actual != "核心/OS/" + hint:
                moved.append({"from": hint, "to": actual})
        result = {"files": len(rows), "headers": sum(map(len, aliases.values())),
                  "relocated": moved, "unresolved": unresolved}
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return int(bool(unresolved))
    try:
        name = resolve(args.file, rows, aliases)
    except ValueError as exc:
        parser.error(str(exc))
    reverse = atlas.graph(rows)
    row = rows[name]
    print(json.dumps({
        "file": name.removeprefix("核心/OS/"), "projectPath": name, "sha256": row["hash"],
        "revision": revision, "header": headers[name], "symbols": row["symbols"],
        "staticDependencies": sorted(target for target, sources in reverse.items() if name in sources),
        "staticConsumers": sorted(reverse.get(name, ())),
        "scope": "project-relative imports and Go packages only, no dynamic or runtime evidence",
    }, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    sys.exit(main())

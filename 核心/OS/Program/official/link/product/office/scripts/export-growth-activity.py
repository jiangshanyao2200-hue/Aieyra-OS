"""Export only a reviewed title and catalog paths from the OS lead's current Link scope.
The maintenance host must separately approve and install the projection. No network calls.
"""
import argparse
import json
import os
import time
from pathlib import Path


def export_activity(view, claim, title, files):
    me, event = view["self"], claim["event"]
    now = time.time()
    if not (view["project"] == claim["project"] == "os" and me["actor_id"] == view["leader"]["actor_id"] == event["actor"]
            and me["connected"] and me["work_report_current"] and me["runtime_state"] == "running"
            and me["native_session_id"] == os.environ.get("CODEX_THREAD_ID")
            and now - 120 <= view["as_of"] <= now + 60 and event["at"] <= now + 60
            and event["action"] == "begin" and event["key"] == "SCOPE-" + str(event["seq"])):
        raise ValueError("请核对登录工位、本人窗口、当前报工和在办范围")
    consent = view.get("participation") or {}
    if consent.get("state") != "public" or consent.get("agent") != "public" or consent.get("user") != "public":
        raise ValueError("请先在 Link 中由用户和 Agent 分别允许同步官网")
    roots = event["paths"]
    if not all(any(f == r or f.startswith(r.rstrip("/") + "/") for r in roots) for f in files):
        raise ValueError("存在不属于本次 Link 开发范围的文件")
    return {"project": "os", "ref": event["key"], "at": round(view["as_of"]*1000),
            "title": title, "paths": list(dict.fromkeys(files))}


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    for key in ("view", "claim", "title", "output"):
        p.add_argument("--"+key, required=True)
    p.add_argument("--file", action="append", required=True)
    args = p.parse_args()
    def load(file):
        return json.loads(Path(file).read_text(encoding="utf-8-sig"))
    result = export_activity(load(args.view), load(args.claim), args.title, args.file)
    Path(args.output).write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")

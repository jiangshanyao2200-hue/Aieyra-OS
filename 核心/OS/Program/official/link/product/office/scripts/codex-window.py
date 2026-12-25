"""Owner-only callback for a Codex TUI with an in-turn message tool."""
import argparse
import importlib
import json
import os
import sys

cli = importlib.import_module("link-office")
import codex_window as window


def run(args):
    native = os.environ.get("CODEX_THREAD_ID")
    if not native or not cli.station_cli.ID.fullmatch(native):
        raise ValueError("current_native_station_required")
    _, health, guide = cli.discover(False, None)
    profile = cli.existing_profile(guide, health["office_id"], args.project, "codex", native, office_entry=True)
    root = window.directory(profile, native)
    if args.action == "listen":
        key = window.listen(root, native, min(max(args.seconds, 1), 60))
        return {"thread": native, "id": key}
    if not args.id:
        raise ValueError("window_id_required")
    station = cli.station_cli.Station(profile)
    if (station.client.url != guide["origin"] or station.p["host"] != "codex"
            or args.project not in (station.p["project"], "os", station.seat().get("work_project"))):
        raise ValueError("profile_office_mismatch")
    active = station.seat().get("station_binding") or {}
    if active.get("native_session_id") != native:
        raise ValueError("window_binding_changed")
    binding = {"native_session_id": native, "actor_id": station.p["actor_id"],
               "binding_version": active.get("version")}

    # AI-CHAIN: link.adapter -> link.channel | 本人签收后按原工位回执更新联络 | link | link.channel
    def acknowledge(receipt):
        cli.station_mail.resume_expired(station, native, communication=True)
        live = station.require_live_binding(native)
        row = cli.station_mail.delivery(station, native, "office/ack", {
            "session_id": live["session_id"], **cli.adapter_cli.receipt_fields(receipt)})
        if row.get("state") != "acknowledged" or row.get("id") != args.id:
            raise ValueError("window_ack_unconfirmed")
        return {"state": row.get("state"), "id": args.id,
                **({"renewal_warning": row["renewal_warning"]} if row.get("renewal_warning") else {})}

    return window.handle(root, args.id, args.action, binding, acknowledge)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("listen", "accepted", "rejected", "read", "ack"))
    parser.add_argument("--project", default="os")
    parser.add_argument("--seconds", default=25, type=int)
    parser.add_argument("--id")
    try:
        print(json.dumps(run(parser.parse_args()), ensure_ascii=True))
    except (ValueError, OSError, cli.Error) as error:
        print(json.dumps({"error": getattr(error, "code", type(error).__name__)}))
        sys.exit(1)

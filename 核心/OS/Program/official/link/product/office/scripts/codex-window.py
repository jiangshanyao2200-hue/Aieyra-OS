"""Owner-only callback for a Codex TUI with an in-turn message tool."""
import argparse
import importlib
import json
import os
import secrets
import time
import sys

cli = importlib.import_module("link-office")
import codex_window as window


# Delivery can time out in a gap between TUI turns. An inbox read never
# certifies the route. Only the same original listener may ask for a new
# self-test, and a human/agent must still open and acknowledge that packet.
TRANSIENT = {"office_native_acceptance_unconfirmed", "adapter_outcome_unknown",
             "office_adapter_result_unavailable", "receipt_expired"}


def window_route(station, root, native):
    if station is None:
        return False
    config = station.p.get("native_status_connection") or {}
    target = config.get("binding") or {}
    return (station.p.get("host") == "codex" and config.get("transport") == "native"
            and config.get("window_directory") == str(root)
            and target.get("actor_id") == station.p.get("actor_id")
            and target.get("native_session_id") == native and target.get("binding_version") is not None)


def recovery_ticket(station, root, native):
    if not window_route(station, root, native):
        return None
    # No body, delivery ID, receipt or user text enters the recovery signal.
    # Limit status checks even when two callbacks are briefly overlapping.
    marker = root / "last-window-check"
    try:
        with cli.station_cli.lock(root / "window-check.lock", seconds=0):
            if marker.is_file() and 0 <= time.time() - marker.stat().st_mtime < 30:
                return None
            key = secrets.token_hex(32)
            window.write(marker, {"request": key})
            return key
    except (cli.Error, OSError):
        return None


def recheck(station, root, native, key, guide):
    if (not window_route(station, root, native) or not window.KEY.fullmatch(key or "")
            or not window.live(root, native)):
        return {"result": "skipped"}
    marker = root / "last-window-check"
    with cli.station_cli.lock(root / "window-check.lock", seconds=0):
        if (not marker.is_file() or not 0 <= time.time() - marker.stat().st_mtime < 10
                or json.loads(marker.read_text(encoding="utf8")) != {"request": key}):
            return {"result": "skipped"}
        window.write(marker, {"started": True})
    config = station.p["native_status_connection"]
    seat = station.require_live_binding(native)
    binding = seat.get("station_binding") or {}
    if (seat.get("id") != station.p.get("seat_id")
            or binding.get("version") != config["binding"]["binding_version"]):
        raise ValueError("window_binding_changed")
    own = next((s for s in station.client.call("office/awareness").get("stations", [])
                if s.get("actor_id") == station.p["actor_id"] and s.get("id") == seat["id"]
                and s.get("native_session_id") == native), None)
    # A late self-test read can be acknowledged in the inbox while the
    # original adapter still lacks a matching native proof.
    if (not own or not own.get("connected") or own.get("channel") or own.get("binding_invalid")
            or own.get("communication") != "on_demand"
            or not (own.get("inbound") == "degraded" and own.get("receive_reason") in TRANSIENT
                    or own.get("inbound") == "acknowledged" and not own.get("receive_reason"))
            or not guide.get("station_channels", {}).get("window_protocol")
            or not window.live(root, native)):
        return {"result": "skipped"}
    # Never replay the original send or use an old inbox receipt as evidence.
    result = cli.station_mail.self_test(station, native, guide, request_id="restore-" + key[:40])
    return {"result": "requested", "receipt": result.get("receipt")}


def run(args):
    native = os.environ.get("CODEX_THREAD_ID")
    if not native or not cli.station_cli.ID.fullmatch(native):
        raise ValueError("current_native_station_required")
    _, health, guide = cli.discover(False, None)
    profile = cli.existing_profile(guide, health["office_id"], args.project, "codex", native, office_entry=True)
    root = window.directory(profile, native)
    if args.action == "listen":
        # A resumed callback first drains a waiting delivery. After an idle
        # gap provide an early opportunity for the host to check its channel.
        seconds = min(max(args.seconds, 1), 60)
        # The host can start listening before join creates the profile.
        station = cli.station_cli.Station(profile) if profile.is_file() else None
        if window_route(station, root, native) and not window.live(root, native):
            seconds = min(seconds, 2)
        key = window.listen(root, native, seconds)
        ticket = recovery_ticket(station,root,native) if not key and getattr(args,"auto_recheck",False) else None
        return {"thread": native, "id": key, **({"recheck": ticket} if ticket else {})}
    if not args.id:
        raise ValueError("window_id_required")
    station = cli.station_cli.Station(profile)
    if (station.client.url != guide["origin"] or station.p["host"] != "codex"
            or args.project not in (station.p["project"], "os", station.seat().get("work_project"))):
        raise ValueError("profile_office_mismatch")
    active = station.seat().get("station_binding") or {}
    if active.get("native_session_id") != native:
        raise ValueError("window_binding_changed")
    if args.action == "recheck":
        return recheck(station, root, native, args.id, guide)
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
    parser.add_argument("action", choices=("listen", "recheck", "accepted", "rejected", "read", "ack"))
    parser.add_argument("--project", default="os")
    parser.add_argument("--seconds", default=25, type=int)
    parser.add_argument("--auto-recheck", action="store_true", help="显式启用窗口自收复测")
    parser.add_argument("--id")
    try:
        print(json.dumps(run(parser.parse_args()), ensure_ascii=True))
    except (ValueError, OSError, cli.Error) as error:
        print(json.dumps({"error": getattr(error, "code", type(error).__name__)}))
        sys.exit(1)

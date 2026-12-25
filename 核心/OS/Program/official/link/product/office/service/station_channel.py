"""Shared inbox presence rules for the office and resident-version clients."""
from datetime import datetime

MAIL_REPORT_TTL = 180
TURN_GRACE = 900


def station_runtime(seat, runtime):
    """Drop foreign evidence. Share the mismatch without either session id."""
    if not runtime:
        return {}, False
    expected = (seat.get("station_binding") or {}).get("native_session_id")
    wrong_seat = runtime.get("seat_id") != seat["id"]
    wrong_window = expected and runtime.get("native_session_id") != expected
    if wrong_seat or wrong_window:
        return {}, True
    return runtime, False


def observed_time(value):
    if isinstance(value, (int, float)):
        return value
    try:
        return datetime.fromisoformat(value).timestamp()
    except (TypeError, ValueError):
        return 0


def paired_work_report(runtime):
    """A later state-only receipt must not refresh an earlier task summary."""
    report = runtime.get("work_report") or {}
    at = observed_time(report.get("at"))
    return bool(report.get("summary") and at > 0
                and abs(at - observed_time(runtime.get("runtime_reported_at"))) < .001)


# AI-CHAIN: link.presence -> link.sharing | 工位收件能力和报工时效提供公开诊断 | link | link.sharing
def channel_status(runtime, now):
    # Reading an inbox and reporting work are independent. A queued host
    # can be between turns and unable to answer an immediate status probe.
    at = observed_time(runtime.get("runtime_reported_at"))
    seen = max(at, observed_time(runtime.get("observed_at")))
    session = runtime.get("session_state")
    work=runtime.get("work_report") or {}
    until = observed_time(work.get("expected_until"))
    work_at = observed_time(work.get("at"))
    # Both timestamps come from the same accepted heartbeat. A later turn
    # cannot inherit an old ETA, even if the old deadline is still in the future.
    long_turn = (runtime.get("last_reported_state") == "running" and work_at > 0
                 and abs(work_at - at) < .001 and work_at <= now < until <= work_at + 14400)
    activity = runtime.get("task_activity") or {}
    changed = observed_time(activity.get("at"))
    state = "stale"
    if session in ("revoked", "disconnected", "invalidated", "closed"):
        state = "offline"
    elif session in ("connected", "expired") and at < changed <= now + 60:
        # A new checkpoint supersedes the initial idle stamp. Only a real
        # execution report can say running. Do not promote a plan to work.
        paused = activity.get("checkpoint") in ("paused", "blocked")
        return {"source":"station_channel", "state":"paused" if paused else "deferred", "at":changed}
    elif (session in ("connected","expired") and 0 < at <= now+60 and
          runtime.get("last_reported_state") in ("idle","waiting_user","paused")):
        # Expiry suspends transport. A completed turn owes no more heartbeats.
        state = runtime["last_reported_state"]
    elif runtime.get("bound") and session == "connected":
        reported = runtime.get("last_reported_state") or runtime.get("state")
        state = reported if reported in ("running", "waiting_user", "idle", "paused") and -60 <= now-at <= MAIL_REPORT_TTL else "deferred"
    elif session in ("connected", "expired") and seen and (long_turn or -60 <= now-seen <= TURN_GRACE):
        state = "deferred"
    return {"source":"station_channel", "state":state, "at":at or seen or None,
            **({"expected_until":until} if long_turn and state in ("running", "deferred") else {})}


def enrich_legacy(view, seats):
    # Match the actor, seat and binding before using transport evidence from
    # an older canvas. Keep our authenticated awareness as the member list.
    by_id = {s["id"]:s for s in seats}
    now = view["as_of"]
    for station in view["stations"]:
        seat = by_id.get(station["id"]) or {}
        native = station.get("native_session_id")
        if (seat.get("actor_id") != station["actor_id"] or seat.get("project") != view["project"]
                or not native or (seat.get("station_binding") or {}).get("native_session_id") != native):
            continue
        station["joined"] = seat.get("created")
        runtime = seat.get("runtime") or {}
        if runtime.get("native_session_id") != native or runtime.get("seat_id") != station["id"]:
            continue
        station.update(transport=runtime.get("session_state"), reported_at=runtime.get("runtime_reported_at"))
        if (station.get("inbound") != "needs_adapter" or (seat.get("identity") or {}).get("host") != "generic"
                or station.get("observed_source") not in ("station_inbox","agent_report")):
            continue
        name = (station.get("engineer") or "").strip().lower()
        station["channel"] = {"receive_mode":"turn_end" if name in ("agy","antigravity") else "manual"}
        presence = channel_status(runtime, now)
        report = runtime.get("work_report") or {}
        current = bool(presence["state"] in ("running","waiting_user") and runtime.get("bound")
                       and paired_work_report(runtime) and -60 <= now-observed_time(report.get("at")) <= MAIL_REPORT_TTL)
        station.update(runtime_state=presence["state"], observed_source=presence["source"],
                       work_report_current=current, last_seen=presence["at"], last_work_report=report)

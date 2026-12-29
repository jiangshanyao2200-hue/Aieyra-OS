"""Hardware and frame readings and their clocks within a Center telemetry event."""
import math
from datetime import datetime


UNITS = {"cpu_percent": "percent", "memory_percent": "percent", "disk_free_percent": "percent",
         "app_processes": "count"}
MAX_AGE_SECONDS = 90
FRAME_UNITS = {"center_frame_p95_ms": "ms", "center_raf_hz": "Hz"}
FRAME_MAX_AGE_SECONDS = 18  # Center service.cjs FRAME_OBSERVATION_MAX_AGE_MS
AGENT_COUNTS = {"agents_queued": {"queued"}, "agents_waiting": {"waiting", "waiting_user"}}
AGENT_STATES = {"idle", "running", "waiting", "waiting_user", "queued", "completed", "failed",
                "timed_out", "interrupted", "interrupted_unknown", "persistence_failed", "cancelling",
                "cancelled", "unopened"}


def seconds(value):
    try:
        instant = datetime.fromisoformat(value.replace("Z", "+00:00"))
        return instant.timestamp() if instant.tzinfo else None
    except (AttributeError, ValueError, OverflowError, OSError):
        return None


def _number(value):
    return type(value) is int or (type(value) is float and math.isfinite(value))


def _field(obj, *path):
    for key in path:
        if not isinstance(obj, dict):
            return None
        obj = obj.get(key)
    return obj


def read_frames(telemetry, event_at, received_at):
    frame = _field(telemetry, "frames", "center")
    sampled_at = seconds(_field(frame, "observedAt"))
    mode = _field(frame, "mode")
    if frame is None:
        state = "missing"
    elif sampled_at is None or event_at is None or sampled_at > event_at:
        state = "invalid-clock"
    elif event_at - sampled_at > FRAME_MAX_AGE_SECONDS:
        state = "stale"
    elif mode in ("paused", "reduced-motion", "unavailable"):
        state = mode
    elif mode != "live":
        state = "invalid-mode"
    else:
        state = "observed"
    window = _field(frame, "windowMs")
    fields = {}
    current = {}
    for name, key, limit in (("center_frame_p95_ms", "frameP95Ms", window),
                             ("center_raf_hz", "rafHz", 1000)):
        quality = state
        value = _field(frame, key)
        if quality == "observed":
            if value is None:
                quality = "missing"
            elif (not _number(window) or not 2000 <= window <= 20000
                  or not _number(value) or not 0 <= value <= limit):
                quality = "invalid-value"
            else:
                current[name] = value
        fields[name] = {"unit": FRAME_UNITS[name], "state": quality}
    return current, {"source": "telemetry.frames.center", "mode": mode, "sampledAt": sampled_at,
                     "eventAt": event_at, "receivedAt": received_at,
                     "maxAgeSeconds": FRAME_MAX_AGE_SECONDS, "fields": fields}


def read_agent_queue(telemetry, event_at, received_at):
    system = _field(telemetry, "system")
    agents = _field(system, "agents")
    sampled_at = seconds(_field(system, "observedAt"))
    counts = {}
    if not isinstance(system, dict) or system.get("agentsObserved") is not True or agents is None:
        state = "missing"
    elif sampled_at is None or event_at is None or sampled_at > event_at:
        state = "invalid-clock"
    elif event_at - sampled_at > MAX_AGE_SECONDS:
        state = "stale"
    elif not isinstance(agents, list):
        state = "invalid-value"
    else:
        states = [_field(row, "state") for row in agents]
        if all(isinstance(value, str) and value in AGENT_STATES for value in states):
            state = "observed"
            counts = {name: sum(value in included for value in states) for name, included in AGENT_COUNTS.items()}
        else:
            state = "incomplete"
    return counts, {"source": "telemetry.system.agents", "sampledAt": sampled_at,
                    "eventAt": event_at, "receivedAt": received_at, "maxAgeSeconds": MAX_AGE_SECONDS,
                    "fields": {key: {"state": state, "unit": "count"} for key in AGENT_COUNTS}}


def read(telemetry, event_at, received_at):
    host = _field(telemetry, "host")
    raw_clock = _field(host, "observedAt")
    clock = "host" if isinstance(host, dict) and "observedAt" in host else "telemetry"
    sampled_at = seconds(raw_clock) if clock == "host" and isinstance(raw_clock, str) else None
    if clock == "telemetry":
        sampled_at = event_at
    age = event_at - sampled_at if sampled_at is not None and event_at is not None else None
    values = {
        "cpu_percent": _field(host, "hardware", "cpu", "utilizationPercent"),
        "memory_percent": _field(host, "hardware", "memory", "usedPercent"),
        "app_processes": _field(host, "processCount"),
    }
    free = _field(host, "hardware", "disk", "availableBytes")
    total = _field(host, "hardware", "disk", "totalBytes")
    free_invalid = free is not None and (not _number(free) or free < 0)
    total_invalid = total is not None and (not _number(total) or total <= 0)
    disk_invalid = free_invalid or total_invalid or (
        free is not None and total is not None and free > total)
    values["disk_free_percent"] = (free / total * 100 if free is not None and total is not None
                                   and not disk_invalid else None)
    fields = {}
    current = {}
    for name, value in values.items():
        if age is None or age < -.001:
            state = "invalid-clock" if host is not None else "missing"
        elif age > MAX_AGE_SECONDS:
            state = "stale"
        elif name == "disk_free_percent" and disk_invalid:
            state = "invalid-value"
        elif value is None:
            state = "missing"
        elif not _number(value) or value < 0 or (UNITS[name] == "percent" and value > 100) or (
                name == "app_processes" and (type(value) is not int or value > 2**53 - 1)):
            state = "invalid-value"
        else:
            state = "observed"
            current[name] = value
        fields[name] = {"unit": UNITS[name], "state": state}
    return current, {"source": "telemetry.host", "clock": clock if host is not None else None,
                     "sampledAt": sampled_at if host is not None else None, "eventAt": event_at,
                     "receivedAt": received_at, "maxAgeSeconds": MAX_AGE_SECONDS, "fields": fields}

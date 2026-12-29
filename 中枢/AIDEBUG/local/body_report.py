"""Bounded factual observations for the current profile's situation report."""
import json
import os
import re
import stat
import time

import catalog
from host_observations import read_agent_queue, seconds


def read_power():
    try:
        from psutil import sensors_battery
        battery = sensors_battery()
        if battery is not None and isinstance(battery.power_plugged, bool):
            return {"state":"ac" if battery.power_plugged else "battery", "at":time.time()}
    except (ImportError, AttributeError, OSError, NotImplementedError):
        pass
    return {"state":"unknown", "at":None}


def perception_fields(sample):
    if not isinstance(sample, dict) or sample.get("source") != "aidebug.headless":
        return None
    targets, failed, stamp = (sample.get(key) for key in ("targets", "failed", "observedAt"))
    if type(targets) is not int or not 0 < targets <= 256 or type(failed) is not int or not 0 <= failed <= targets:
        return None
    if type(stamp) not in (float, int) or not 0 < stamp <= time.time() + .001:
        return None
    return {key: sample[key] for key in ("targets", "failed", "source", "observedAt")}


def latest_check(center):
    try:
        inv_path = center / "investigation.json"
        if not catalog.unlinked(center) or not catalog.unlinked_within(inv_path, center):
            return None
        lst = os.lstat(inv_path)
        if not stat.S_ISREG(lst.st_mode) or lst.st_size > 1048576:
            return None
        flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_BINARY", 0)
        fd = os.open(inv_path, flags)
        try:
            fst = os.fstat(fd)
            if not stat.S_ISREG(fst.st_mode) or fst.st_size > 1048576:
                return None
            if lst.st_ino and fst.st_ino and (lst.st_ino != fst.st_ino or lst.st_dev != fst.st_dev):
                return None
            chunks = []
            total = 0
            while True:
                chunk = os.read(fd, min(65536, 1048577 - total))
                if not chunk:
                    break
                total += len(chunk)
                if total > 1048576:
                    return None
                chunks.append(chunk)
            data = b"".join(chunks)
        finally:
            os.close(fd)
        report = json.loads(data)
        if report.get("schema") != "aieyra.center-investigation/1":
            return None
        for row in report["scenes"]:
            if row["scene"] != "center-perception" or row["state"] not in ("passed","failed"):
                continue
            sample = perception_fields(row.get("perception"))
            if not (sample and row["revision"] == report["revision"]
                    and re.fullmatch(r"[a-f0-9]{64}", row["revision"])
                    and type(row["job"]) is int and row["job"] > 0
                    and bool(sample["failed"]) == (row["state"] == "failed")):
                continue
            return {k:row[k] for k in ("job","scene","state","revision")} | sample
    except (OSError, ValueError, TypeError, KeyError, AttributeError):
        pass
    return None


def build(payload, captured, center):
    runtime = payload.get("runtimeTelemetry") or {}
    system = runtime.get("system")
    if not isinstance(system, dict):
        system = {}
    core = next((row for row in system.get("items") or [] if isinstance(row,dict) and row.get("id")=="core"),{})
    core_sample = core.get("sample") or {}
    clock = {"Core 快照实收":"received","Core 快照采样":"sampled"}.get(core_sample.get("source"),"unknown")
    # Older observations also carry the source roster and clock in the raw telemetry.
    counts, _ = read_agent_queue(runtime, captured, captured)
    power = payload.get("power") or {}
    result = {"schema":"aieyra.body/1","observedAt":captured,
              "core":{"online":"ready","attention":"model_pending"}.get(core.get("state"),"unknown"),
              "coreClock":clock,"coreAt":seconds(core_sample.get("at")),
              "power":power.get("state","unknown"),"powerAt":power.get("at"),
              "waitingAgents":counts.get("agents_waiting")}
    changes = runtime.get("local_changes")
    if isinstance(changes, dict):
        result["localChanges"] = {
            source: {field: value for field, value in reading.items()
                     if field in {"retained", "files", "directories"} and type(value) is int and value >= 0}
            for source, reading in changes.items()
            if source in {"agreement", "flow", "appearance", "config", "companion-profile", "logs", "reports", "desktop_diagnostics"}
            and isinstance(reading, dict)
        }
    check = latest_check(center)
    if check:
        result["uiCheck"] = check
    return result

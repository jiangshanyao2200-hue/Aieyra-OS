"""Local structured subconscious runtime.

The first version deliberately operates on structured records instead of
free-form generation.  It is useful without a model file, can be trained on
the local machine, and keeps every prediction tied to its source records.
"""
from __future__ import annotations

import hashlib
import json
import math
import os
import random
import re
from bisect import bisect_right
from datetime import datetime
from pathlib import Path
import tempfile
import time
import uuid
import body_report
import host_observations
from atlas import source_context


COMMANDS = {
    "observe", "observe-os", "situation", "memory", "dream", "programs", "agents", "health",
    "context-tail", "training-status", "train", "train-loop", "evaluate", "checkpoint", "resume",
    "example", "memory-access",
}


def _now() -> float:
    return time.time()


def _json(value) -> str:
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def _loads(value, default):
    try:
        return json.loads(value)
    except (TypeError, ValueError):
        return default


def _db_path(db) -> Path | None:
    row = db.execute("pragma database_list").fetchone()
    if not row or not row[2]:
        return None
    return Path(row[2])


def _model_dir(db) -> Path:
    path = _db_path(db)
    directory = (path.parent if path else Path.cwd()) / "subconscious"
    directory.mkdir(parents=True, exist_ok=True)
    (directory / "checkpoints").mkdir(exist_ok=True)
    return directory


def setup(db):
    """Create the append-only subconscious stores in the existing map DB."""
    db.executescript(
        """
        create table if not exists sc_observations(
          id text primary key, kind text not null, source text not null,
          at real not null, revision text, payload text not null,
          provenance text not null, quality real not null default 1.0);
        create index if not exists sc_observations_at on sc_observations(at desc);
        create index if not exists sc_os_stream on sc_observations(json_extract(provenance,'$.dataRoot'), at desc)
            where kind='os-runtime';
        create table if not exists sc_memories(
          id text primary key, memory_key text not null, value text not null,
          memory_kind text not null, confidence real not null, source text not null,
          version integer not null, supersedes text, active integer not null,
          created_at real not null, updated_at real not null);
        create index if not exists sc_memories_key on sc_memories(memory_key, active);
        create index if not exists sc_active_memory_key_nocase on sc_memories(memory_key collate nocase)
            where active=1;
        create table if not exists sc_memory_terms(
          term text not null, memory_id text not null, weight integer not null,
          primary key(term,memory_id)) without rowid;
        create index if not exists sc_terms_by_memory on sc_memory_terms(memory_id);
        create table if not exists sc_memory_access(
          session text not null, memory_id text not null,
          primary key(session,memory_id)) without rowid;
        create table if not exists sc_dreams(
          id text primary key, at real not null, trigger text not null,
          content text not null, status text not null, provenance text not null);
        create index if not exists sc_recovery_stream on sc_dreams(json_extract(provenance,'$.dataRoot'),at desc)
            where trigger='observed-recovery' and status='hypothesis';
        create table if not exists sc_situations(
          id text primary key, at real not null, freshness text not null,
          payload text not null, model_version text, source_ids text not null);
        create table if not exists sc_examples(
          id text primary key, at real not null, features text not null,
          target text not null, source text not null, split text, observation_id text);
        create index if not exists sc_examples_at on sc_examples(at);
        create index if not exists sc_example_target_time on sc_examples(target,at,id);
        create table if not exists sc_models(
          version text primary key, algorithm text not null, trained_at real not null,
          document text not null, metrics text not null, state text not null,
          checkpoint text);
        create table if not exists sc_training_runs(
          id text primary key, started_at real not null, ended_at real,
          state text not null, model_version text, resumed_from text,
          metrics text not null, resources text not null, error text);
        create table if not exists sc_inference_metrics(
          id integer primary key, at real not null, operation text not null, duration_ms real not null);
        create index if not exists sc_inference_metrics_operation on sc_inference_metrics(operation, at desc);
        """
    )
    # A writable owner upgrades existing indexes. A one-shot session reader
    # may open the profile first and must still answer without writing to it.
    if not _has_current_memory_index(db):
        with db:
            db.execute("begin immediate")
            if not _has_current_memory_index(db):
                db.execute("delete from sc_memory_terms")
                for row in db.execute("select id,memory_key,value from sc_memories where active=1"):
                    _index_memory(db, *row)
                db.execute("insert or replace into meta values('scMemoryTermsV2','1')")


def _root(db) -> Path | None:
    row = db.execute("select value from meta where key='root'").fetchone()
    return Path(row[0]) if row else None


def _record_id(prefix: str) -> str:
    return prefix + "-" + uuid.uuid4().hex


def _normalize_payload(payload):
    if isinstance(payload, str):
        parsed = _loads(payload, None)
        return parsed if isinstance(parsed, dict) else {"text": payload}
    return payload if isinstance(payload, dict) else {"value": payload}


def observe(db, kind="runtime", source="local", payload=None, revision="", provenance=None, quality=1.0, at=None,
            *, capture_stream=None):
    setup(db)
    at = float(at if at is not None else _now())
    payload = _normalize_payload(payload or {})
    provenance = provenance or {"source": source, "mode": "local", "capturedAt": at}
    observation_id = _record_id("obs")
    with db:
        if capture_stream is not None:
            # Reconnects and overlapping readers can sample the same telemetry
            # file. Serialize lookup and insert and reuse even pre-upgrade IDs.
            db.execute("begin immediate")
            previous = db.execute("""select id,payload from sc_observations where kind='os-runtime'
                                     and source=? and at=? and revision=? and json_extract(provenance,'$.dataRoot')=?
                                     order by rowid limit 1""", (source, at, revision, capture_stream)).fetchone()
            if previous:
                return {"id": previous["id"], "kind": kind, "source": source, "at": at, "revision": revision,
                        "payload": json.loads(previous["payload"])}
        db.execute(
            "insert into sc_observations values(?,?,?,?,?,?,?,?)",
            (observation_id, kind, source, at, revision, _json(payload), _json(provenance), max(0.0, min(1.0, float(quality))))
        )
    target = payload.get("label", payload.get("target"))
    if target is not None:
        add_example(db, {k: v for k, v in payload.items() if k not in {"label", "target"}}, target, source, observation_id, at)
    return {"id": observation_id, "kind": kind, "source": source, "at": at, "revision": revision, "payload": payload}


def _metric_trends(db, stream, at, metrics, build_id=None, host_source=None, frame_source=None, queue_source=None):
    rows = db.execute("""select at, json_extract(payload,'$.health.metrics'),
                                json_extract(payload,'$.health.hostSource'),
                                json_extract(payload,'$.health.frameSource'),
                                json_extract(payload,'$.health.queueSource') from sc_observations
                         where kind='os-runtime' and json_extract(provenance,'$.dataRoot')=? and at<?
                         and json_extract(payload,'$.health.buildId') is ?
                         group by at order by at desc limit 32""", (stream, at, build_id))
    history = [(stamp, _loads(raw, {}), _loads(host, {}), _loads(frame, {}), _loads(queue, {}))
               for stamp, raw, host, frame, queue in rows]
    trends = {}
    for name, value in _features(metrics).items():
        if type(value) not in (int, float) or not math.isfinite(value):
            continue
        current_source = (host_source if name in host_observations.UNITS else
                          frame_source if name in host_observations.FRAME_UNITS else
                          queue_source if name in host_observations.AGENT_COUNTS else None)
        current_at = current_source["sampledAt"] if current_source else at
        series = []
        for stamp, values, host, frame, queue in history:
            if current_source:
                source = queue if name in host_observations.AGENT_COUNTS else frame if name in host_observations.FRAME_UNITS else host
                if source.get("fields", {}).get(name, {}).get("state") != "observed":
                    continue
                stamp = source.get("sampledAt")
            if stamp is None or stamp >= current_at or not isinstance(values, dict):
                continue
            if type(values.get(name)) in (int, float) and math.isfinite(values[name]):
                series.append((stamp, values[name]))
        if series:
            series = sorted(dict(series).items(), reverse=True)
            previous_at, previous = series[0]
            oldest_at, oldest = series[-1]
            trends[name] = {"previousAt": previous_at, "windowStart": oldest_at, "samples": len(series) + 1,
                            "delta": value - previous, "perMinute": 60 * (value - oldest) / (current_at - oldest_at)}
    return trends


def _health_features(health):
    features = _features(health.get("metrics"))
    # Count currently observed subsystems with an alert. Unknown and missing
    # readings cannot establish an all-clear; individual readings stay available.
    readings = [features.get(key) for key in ("link_attention", "integrity_attention", "browser_attention", "updates_attention")]
    present = [value for value in readings if type(value) in (int, float) and math.isfinite(value) and value >= 0]
    count = sum(value > 0 for value in present)
    if count or len(present) == len(readings):
        features["alerted_subsystems"] = count
    if health.get("buildId"):
        features["_build"] = health["buildId"]
    for name, trend in health.get("trends", {}).items():
        features[name + ".perMinute"] = trend["perMinute"]
        features[name + ".direction"] = "up" if trend["delta"] > 0 else "down" if trend["delta"] < 0 else "flat"
    return features


def observation_stream(db, profile):
    # Keep the identity of earlier samples across an OS-confirmed data move.
    # Source file paths in new evidence still refer to the actual profile.
    if _db_path(db) == profile / "center" / "local-model" / "map.db":
        row = db.execute("select value from meta where key='scObservationStream'").fetchone()
        if row:
            return row[0]
    return str(profile)


def observe_os(db, root=None, telemetry=None, data_root=None, learn=False, sample_device=False):
    """Ingest the OS health files, manifests and current process resources."""
    setup(db)
    root = Path(root) if root else _root(db)
    if not root or not root.is_dir():
        raise ValueError("OS root is unavailable")
    data_root = Path(data_root) if data_root else root / "Data"
    if data_root.name.lower() == "center":
        data_root = data_root.parent
    health_path = data_root / "center" / "health-model.json"
    status_path = data_root / "center" / "status-log.json"
    health_data = _loads(health_path.read_text(encoding="utf-8"), {}) if health_path.is_file() else {}
    status_data = _loads(status_path.read_text(encoding="utf-8"), {}) if status_path.is_file() else {}
    runtime_telemetry = {}
    telemetry_path = Path(telemetry) if telemetry else data_root / "center" / "telemetry.json"
    telemetry_state = "missing"
    if telemetry_path.is_file():
        value = _loads(telemetry_path.read_text(encoding="utf-8"), {})
        if isinstance(value, dict) and value.get("schema") == "aieyra.center-telemetry/1":
            try:
                stamp = datetime.fromisoformat(value["observedAt"].replace("Z", "+00:00"))
                if stamp.utcoffset() is None:
                    raise ValueError("timezone missing")
                telemetry_at = stamp.timestamp()
            except (KeyError, AttributeError, ValueError, OverflowError, OSError):
                telemetry_state = "invalid"
            else:
                runtime_telemetry, telemetry_state = value, "present"
        else:
            telemetry_state = "invalid"
    elif telemetry:
        raise ValueError("Center telemetry file is unavailable")
    entries = status_data.get("entries", []) if isinstance(status_data, dict) else []
    unresolved = [entry for entry in entries if isinstance(entry, dict) and not entry.get("resolvedAt")]
    features = health_data.get("features", {}) if isinstance(health_data, dict) else {}
    metrics = {name: row.get("last") for name, row in features.items() if isinstance(row, dict) and row.get("last") is not None}
    for name in (*host_observations.UNITS, *host_observations.FRAME_UNITS, *host_observations.AGENT_COUNTS,
                 "link_attention", "integrity_attention", "browser_attention", "updates_attention"):
        metrics.pop(name, None)
    event_at = telemetry_at if telemetry_state == "present" else None
    received_at = _now()
    dynamic_metrics, host_source = host_observations.read(runtime_telemetry, event_at, received_at)
    frame_metrics, frame_source = host_observations.read_frames(runtime_telemetry, event_at, received_at)
    queue_metrics, queue_source = host_observations.read_agent_queue(runtime_telemetry, event_at, received_at)
    dynamic_metrics.update(queue_metrics)
    dynamic_metrics.update(frame_metrics)
    metrics.update({name: value for name, value in dynamic_metrics.items() if isinstance(value, (int, float)) and math.isfinite(value)})
    agents = []
    agent_root = root / "Agent" / "official"
    for manifest in sorted(agent_root.glob("*/manifest.json")):
        data = _loads(manifest.read_text(encoding="utf-8"), {})
        if data.get("kind") == "agent":
            agents.append({"id": data.get("id"), "name": data.get("name"), "version": data.get("version"), "state": "registered", "path": manifest.parent.relative_to(root).as_posix()})
    runtime_agents = runtime_telemetry.get("system", {}).get("agents") if isinstance(runtime_telemetry.get("system"), dict) else None
    runtime_items = runtime_telemetry.get("system", {}).get("items") if isinstance(runtime_telemetry.get("system"), dict) else None
    runtime_items = runtime_items if isinstance(runtime_items, list) else []
    runtime_attention = sum(1 for item in runtime_items if isinstance(item, dict) and item.get("state") == "attention")
    if runtime_items:
        links = {item["id"]: item.get("state") for item in runtime_items
                 if isinstance(item, dict) and item.get("id") in {"internal_link", "external_link"}}
        faults = sum(state == "attention" for state in links.values())
        if faults or len(links) == 2 and all(state in {"online", "idle"} for state in links.values()):
            dynamic_metrics["link_attention"] = faults
        for item in runtime_items:
            if isinstance(item, dict) and item.get("id") in {"integrity", "browser", "updates"} and item.get("state") in {"online", "idle", "attention"}:
                dynamic_metrics[item["id"] + "_attention"] = int(item["state"] == "attention")
        metrics.update({name: value for name, value in dynamic_metrics.items() if isinstance(value, (int, float)) and math.isfinite(value)})
    if isinstance(runtime_agents, list):
        for item in runtime_agents:
            if not isinstance(item, dict) or not item.get("name"):
                continue
            generation = item.get("generation")
            agents.append({"id": item.get("id") or "runtime:" + str(item["name"]), "name": item["name"],
                           "state": item.get("state", "unknown"), "scope": item.get("scope"),
                           "generation": generation if type(generation) is int and 0 <= generation < 2**53 else None,
                           "waitReason": "user-input" if item.get("state") == "waiting_user" else None,
                           "source": "center-telemetry"})
    programs = []
    try:
        programs = [{"id": item.get("id") or item.get("path"), "name": item.get("name") or item.get("id") or item.get("path"), "state": "indexed", "path": item.get("path"), "version": item.get("version")} for item in _catalog(db).values()]
    except (OSError, ValueError):
        pass
    aidebug_rows = db.execute("select id,scene,revision,state,output from jobs order by id desc limit 50").fetchall()
    aidebug = [{"id": row["id"], "scene": row["scene"], "revision": row["revision"], "state": row["state"], "output": row["output"]} for row in aidebug_rows]
    assessments = aidebug_health(db)
    investigation = None
    if _db_path(db) == data_root.resolve() / "center/local-model/map.db":
        from profile_store import published_assessments
        investigation = published_assessments(data_root.resolve())
        if investigation["state"] == "available":
            assessments = investigation["scenes"]
    failed_aidebug = any(item["state"] == "failed" for item in assessments)
    needs_retest = (bool(investigation and investigation["state"] == "invalid")
                    or any(item["state"] == "unverified" and item["lastKnownState"] == "failed" for item in assessments))
    process = {}
    try:
        import psutil
        current = psutil.Process(os.getpid())
        process = {"pid": current.pid, "rssMiB": round(current.memory_info().rss / 1048576, 2), "processCount": len(psutil.pids())}
    except ImportError:
        process = {"pid": os.getpid(), "processCount": None}
    source_files = [path for path in (health_path, status_path, telemetry_path) if path.is_file()]
    observed_at = telemetry_at if telemetry_state == "present" else _now()
    stream = observation_stream(db, data_root.resolve())
    runtime = runtime_telemetry.get("runtime")
    build = runtime.get("build") if isinstance(runtime, dict) else None
    build_id = build.get("build_id") if isinstance(build, dict) else None
    if not isinstance(build_id, str) or not re.fullmatch(r"[a-f0-9]{8,64}", build_id):
        build_id = None
    trends = _metric_trends(db, stream, observed_at, metrics, build_id, host_source, frame_source, queue_source) if telemetry_state == "present" else {}
    quality = 1.0 if health_path.is_file() and status_path.is_file() else 0.5
    status = "unverified" if needs_retest else "passed"
    if unresolved or failed_aidebug or runtime_attention or telemetry_state != "present":
        status = "degraded"
    payload = {
        "status": status,
        "observedAt": observed_at,
        "health": {"modelState": health_data.get("state"), "features": features, "metrics": metrics, "trends": trends, "systemItems": runtime_items, "unresolved": unresolved, "runtimeTelemetryState": telemetry_state},
        "programs": programs, "agents": agents, "process": process, "aidebug": aidebug, "assessments": assessments,
        "runtimeTelemetry": runtime_telemetry, "runtimeTelemetryState": telemetry_state,
        "sourceFiles": [str(path) for path in source_files],
    }
    if investigation and investigation["state"] != "missing":
        payload["investigation"] = {key: investigation[key] for key in ("state", "revision") if key in investigation}
    if sample_device and telemetry_state == "present" and 0 <= _now() - observed_at <= 90:
        payload["power"] = body_report.read_power()
    payload["health"]["hostSource"] = host_source
    payload["health"]["frameSource"] = frame_source
    payload["health"]["queueSource"] = queue_source
    if build_id:
        payload["health"]["buildId"] = build_id
    revision_input = {"health": health_data, "status": status_data, "programs": programs, "agents": agents,
                      "aidebug": aidebug, "runtimeTelemetry": runtime_telemetry, "runtimeTelemetryState": telemetry_state}
    if "investigation" in payload:
        revision_input.update(investigation=payload["investigation"], assessments=assessments)
    revision = hashlib.sha256(_json(revision_input).encode()).hexdigest()[:20]
    result = observe(db, "os-runtime", "eyra.os.bridge", payload, revision,
                     {"source": "eyra.os.bridge", "mode": "local-file", "dataRoot": stream,
                      "files": [str(path) for path in source_files]}, quality, observed_at,
                     capture_stream=stream if telemetry_state == "present" else None)
    if telemetry_state == "present" and payload["status"] == "passed":
        result["recoveryDream"] = _reflect_on_recovery(db, result, stream)
    if learn and telemetry_state == "present":
        result["learning"] = learn_os_observation(db, result, stream)
    elif learn:
        result["learning"] = {"state": "skipped", "reason": "telemetry-" + telemetry_state}
    result["sourceFiles"] = payload["sourceFiles"]
    result["programs"] = len(programs)
    result["agents"] = len(agents)
    result["unresolved"] = len(unresolved)
    return result


def learn_os_observation(db, result, stream):
    payload = result["payload"]
    if payload["status"] == "unverified":
        return {"state": "skipped", "reason": "awaiting-retest"}
    target_state = "degraded" if payload["status"] == "degraded" else "nominal"
    target = {"state": target_state, "tone": "alert" if target_state == "degraded" else "calm",
              "program": "investigate" if target_state == "degraded" else "continue"}
    source = "eyra.os.bridge:health-rule"
    with db:
        added = db.execute("""insert into sc_examples select ?,?,?,?,?,null,? where not exists(
                              select 1 from sc_examples e join sc_observations o on e.observation_id=o.id
                              where e.at=? and e.source=? and json_extract(o.provenance,'$.dataRoot')=?)""",
                           (_record_id("ex"), result["at"], _json(_health_features(payload["health"])),
                            _json(target), source, result["id"], result["at"], source, stream)).rowcount
    return {"state": "example-recorded" if added else "already-recorded", "target": target, "source": source}


def add_example(db, features, target, source="local", observation_id=None, at=None):
    setup(db)
    row_id = _record_id("ex")
    with db:
        db.execute("insert into sc_examples values(?,?,?,?,?,?,?)", (
            row_id, _now() if at is None else at, _json(_normalize_payload(features)), _json(target), source, None, observation_id
        ))
    return {"id": row_id, "features": _normalize_payload(features), "target": target}


def memory(db, key=None, value=None, *, kind="fact", confidence=1.0, source="local", corrects=None):
    setup(db)
    if value is None and key is None:
        rows = db.execute("select * from sc_memories where active=1 order by updated_at desc").fetchall()
        return [_memory_row(row) for row in rows]
    if value is None:
        rows = db.execute("select * from sc_memories where memory_key=? and active=1 order by version desc", (key,)).fetchall()
        return [_memory_row(row) for row in rows]
    now = _now()
    row_id = _record_id("mem")
    encoded = _json(value) if not isinstance(value, str) else value
    with db:
        db.execute("begin immediate")
        previous = db.execute("select * from sc_memories where memory_key=? and active=1 order by version desc limit 1", (key,)).fetchone()
        if corrects:
            target = db.execute("select * from sc_memories where id=? and active=1", (corrects,)).fetchone()
            if target is None or (previous and previous["id"] != corrects):
                raise ValueError("Memory correction targets an outdated or conflicting record")
            previous = target
        version = int(previous["version"] + 1) if previous else 1
        if previous:
            db.execute("update sc_memories set active=0,updated_at=? where id=?", (now, previous["id"]))
            db.execute("delete from sc_memory_terms where memory_id=?", (previous["id"],))
            corrects = corrects or previous["id"]
        db.execute("insert into sc_memories values(?,?,?,?,?,?,?,?,?,?,?)", (
            row_id, str(key), encoded,
            kind, max(0.0, min(1.0, float(confidence))), source, version, corrects,
            1, now, now
        ))
        _index_memory(db, row_id, str(key), encoded)
    return _memory_row(db.execute("select * from sc_memories where id=?", (row_id,)).fetchone())


def _memory_row(row):
    result = dict(row)
    result["active"] = bool(result["active"])
    result["value"] = _loads(result["value"], result["value"])
    return result


_WORDS = re.compile(r"[\u3400-\u9fff]+|(?:(?![\u3400-\u9fff])[^\W_])+", re.UNICODE)
_STOP_WORDS = {"a","an","the","what","how","should","is","are","to","in","of","for","and","can","please",
               "应该","什么","怎么","如何","可以","是否","我们","请问","一下"}


def _memory_terms(text, limit):
    terms = {}
    for match in _WORDS.finditer(text.casefold()):
        word = match.group()
        if "\u3400" <= word[0] <= "\u9fff":
            pieces = (word[i:i+2] for i in range(max(1,len(word)-1)))
        else:
            pieces = (word,)
        for term in pieces:
            if term not in _STOP_WORDS:
                terms[term] = None
                if len(terms) == limit:
                    return terms
    return terms


def _has_current_memory_index(db):
    return db.execute("select 1 from meta where key='scMemoryTermsV2'").fetchone() is not None


def _record_terms(key, value):
    terms = dict.fromkeys(_memory_terms(value, 512), 1)
    terms.update(dict.fromkeys(_memory_terms(key, 128), 4))
    return terms


def _index_memory(db, memory_id, key, value):
    db.executemany("insert or ignore into sc_memory_terms values(?,?,?)",
                   ((term, memory_id, weight) for term, weight in _record_terms(key, value).items()))


def valid_session(session):
    return (isinstance(session, str) and 0 < len(session) <= 200 and
            session == session.strip() and session.isprintable())


def memory_access(db, session, memory_id, *, revoke=False):
    """A local operator grants one immutable version to one Eyra session."""
    if not valid_session(session):
        raise ValueError("Invalid session identity")
    setup(db)
    with db:
        db.execute("begin immediate")
        if revoke:
            db.execute("delete from sc_memory_access where session=? and memory_id=?", (session, memory_id))
        else:
            row = db.execute("select memory_key,value from sc_memories where id=? and active=1 and memory_kind='fact'",
                             (memory_id,)).fetchone()
            if row is None:
                raise ValueError("Only an active fact version can be shared")
            _index_memory(db, memory_id, *row)
            db.execute("insert or ignore into sc_memory_access values(?,?)", (session, memory_id))
    return {"session": session, "id": memory_id, "granted": not revoke}


def session_recall(db, session, query, limit=5):
    """Read-only projection used by the desktop worker's one-shot IPC."""
    if (not valid_session(session) or not isinstance(query, str) or
        not 0 < len(query.strip()) <= 256 or type(limit) is not int or not 1 <= limit <= 5):
        raise ValueError("Invalid fact lookup")
    query = query.strip()
    terms = list(_memory_terms(query, 64))
    if not db.execute("select 1 from sqlite_master where type='table' and name='sc_memory_access'").fetchone():
        return []
    # Looking one row beyond a small grant set bounds the cost of choosing
    # the query plan. An empty session never needs to touch the term index.
    grants = db.execute("select 1 from sc_memory_access where session=? limit 9", (session,)).fetchall()
    if not grants:
        return []
    current_index = _has_current_memory_index(db)
    if current_index and len(grants) == 9:
        # Look up words first for larger sessions, then check the grant on
        # each match before ranking or limiting results.
        ranking = """
            with matches(id,exact_match,weight) as (
                select id,1,0 from sc_memories where active=1 and memory_key=:query collate nocase
                union all
                select t.memory_id,0,t.weight from json_each(:terms) q join sc_memory_terms t on t.term=q.value
            )
            select m.id, m.memory_key, m.value, m.version, m.confidence, m.updated_at,
                   max(matches.exact_match) as exact_match, sum(matches.weight) as relevance
            from matches join sc_memories m on m.id=matches.id
            where m.active=1 and m.memory_kind='fact' and exists (
                select 1 from sc_memory_access where session=:session and memory_id=matches.id
            )
            group by m.id
        """
    else:
        if current_index:
            relevance = """(select coalesce(sum(t.weight),0) from sc_memory_terms t
                            where t.memory_id=m.id and t.term in (select value from json_each(:terms)))"""
        else:
            # A read-only caller may arrive before a writer reindexes mixed
            # scripts. Compute identical weights only for its active grants.
            def score(key, value):
                weights = _record_terms(key, value)
                return sum(weights.get(term, 0) for term in terms)
            db.create_function("recall_relevance", 2, score, deterministic=True)
            relevance = "recall_relevance(m.memory_key,m.value)"
        ranking = f"""
            select m.id,m.memory_key,m.value,m.version,m.confidence,m.updated_at,
                   m.memory_key=:query collate nocase as exact_match,{relevance} as relevance
            from sc_memory_access a join sc_memories m on m.id=a.memory_id
            where a.session=:session and m.active=1 and m.memory_kind='fact'
        """
    rows = db.execute(f"""
        select id,substr(memory_key,1,128) as key,substr(value,1,1024) as value,version,confidence
        from ({ranking}) where exact_match or relevance>0
        order by exact_match desc,relevance desc,confidence desc,updated_at desc,id limit :limit
    """, dict(session=session, query=query, terms=_json(terms), limit=limit))
    return [dict(row) for row in rows]


def _recall_memory(db, query, limit):
    if not query.strip():
        rows = db.execute("select * from sc_memories where active=1 order by updated_at desc,rowid desc limit ?", (limit,))
        return [_memory_row(row) for row in rows]
    query = query.strip()
    terms = list(_memory_terms(query, 64))
    rows = db.execute("""
        with matches as (
            select id,1 as exact_match,0 as weight from sc_memories
            where active=1 and memory_key=:query collate nocase
            union all
            select t.memory_id,0,t.weight from json_each(:terms) q join sc_memory_terms t on t.term=q.value
        )
        select m.*,sum(matches.weight) as relevance from matches join sc_memories m on m.id=matches.id
        where m.active=1 group by m.id order by max(matches.exact_match) desc,
        relevance desc,m.confidence desc,m.updated_at desc,m.id limit :limit
    """, dict(query=query, terms=_json(terms), limit=limit)).fetchall()
    if not rows:
        rows = db.execute("""select * from sc_memories where active=1 and
                          instr(lower(memory_key || ' ' || value),lower(?))>0
                          order by (memory_key = ? collate nocase) desc,updated_at desc,id limit ?""",
                          (query,query,limit))
    return [_memory_row(row) for row in rows]


def dream(db, content=None, trigger="scheduled", status="recorded", provenance=None, *, query="", limit=50):
    setup(db)
    if content is None:
        query = query.strip().lower()
        rows = db.execute("""select * from sc_dreams where instr(lower(content),?)>0 or exists(
                             select 1 from json_each(sc_dreams.provenance,'$.terms') where lower(value)=?)
                             order by at desc,rowid desc limit ?""", (query, query, max(0, min(limit, 50)))).fetchall()
        return [{**dict(row), "provenance": _loads(row["provenance"], {})} for row in rows]
    at = _now()
    row_id = _record_id("dream")
    provenance = provenance or {"source": "local", "mode": "synthetic"}
    with db:
        db.execute("insert into sc_dreams values(?,?,?,?,?,?)", (row_id, at, trigger, str(content), status, _json(provenance)))
    return {"id": row_id, "at": at, "trigger": trigger, "content": str(content), "status": status, "provenance": provenance}


def _reflect_on_recovery(db, current, stream):
    previous = db.execute("""select id, at, revision, payload from sc_observations where kind='os-runtime'
                             and json_extract(provenance,'$.dataRoot')=? and at<?
                             order by at desc,rowid desc limit 1""", (stream, current["at"])).fetchone()
    if previous is None:
        return None
    payload = _loads(previous["payload"], {})
    if payload.get("runtimeTelemetryState") != "present" or payload.get("status") != "degraded":
        return None
    watched = {"integrity", "browser", "updates", "external_link", "internal_link", "core"}
    faults = {item["id"] for item in payload.get("health", {}).get("systemItems", [])
              if isinstance(item, dict) and item.get("id") in watched and item.get("state") == "attention"}
    healthy = {item["id"] for item in current["payload"]["health"]["systemItems"]
               if isinstance(item, dict) and item.get("id") in watched and item.get("state") in {"online", "idle"}}
    recovered = sorted(faults & healthy)
    if not recovered:
        return None
    # Identity uses the capture clock so rereading one telemetry file across
    # worker restarts cannot create extra hypotheses or inflate term counts.
    identity = hashlib.sha256(_json([stream, previous["at"], current["at"], recovered]).encode()).hexdigest()[:32]
    dream_id = "dream-" + identity
    provenance = {"source": "eyra.os.bridge", "mode": "recovery-reflection", "dataRoot": stream,
                  "terms": recovered, "epistemic": "non-factual",
                  "from": {"id": previous["id"], "at": previous["at"], "revision": previous["revision"]},
                  "to": {"id": current["id"], "at": current["at"], "revision": current["revision"]}}
    content = "复盘假设：再次出现相似告警时，可核对这些节点随后是否恢复：" + "、".join(recovered) + "。"
    with db:
        db.execute("insert or ignore into sc_dreams values(?,?,?,?,?,?)",
                   (dream_id, current["at"], "observed-recovery", content, "hypothesis", _json(provenance)))
    return dream_id


def _recent_observations(db, limit=100):
    rows = db.execute("select * from sc_observations order by at desc, rowid desc limit ?", (limit,)).fetchall()
    return rows


def _softmax(scores):
    if not scores:
        return {}
    peak = max(scores.values())
    exps = {k: math.exp(max(-60.0, v - peak)) for k, v in scores.items()}
    total = sum(exps.values()) or 1.0
    return {k: v / total for k, v in exps.items()}


def _score_eb_table(table, features, all_labels, global_priors=None, collect_drivers=False):
    alpha = 1.0
    total_rows = sum(table.get("labelCounts", {}).values())
    priors = global_priors or {lbl: 1.0 / max(1, len(all_labels)) for lbl in all_labels}
    prior_strength = 8.0
    prior_scores = {}
    ll_scores = {lbl: 0.0 for lbl in all_labels}
    drivers = []
    for lbl in all_labels:
        c = table.get("labelCounts", {}).get(lbl, 0)
        p_prior = max(1e-3, float(priors.get(lbl, 1.0 / max(1, len(all_labels)))))
        prior_scores[lbl] = math.log((c + prior_strength * p_prior) / (total_rows + prior_strength))
    cuts = table.get("numericCuts", {})
    weights = table.get("featureWeights", {})
    vocab = table.get("featureVocabulary", {})
    f_counts = table.get("featureCounts", {})
    f_totals = table.get("featureTotals", {})
    buckets = {}
    temp = max(0.35, float(table.get("temperature", 1.0)))
    for key, value in features.items():
        if key == "_build":
            continue
        buckets[key] = _bucket(cuts, key, value)
        v_size = vocab.get(key)
        if not v_size:
            continue
        w = weights.get(key, 1.0)
        b_counts = f_counts.get(buckets[key], {})
        k_totals = f_totals.get(key, {})
        per_lbl = {}
        for lbl in all_labels:
            num = b_counts.get(lbl, 0) + alpha
            den = k_totals.get(lbl, 0) + alpha * v_size
            term = w * math.log(num / den)
            ll_scores[lbl] += term
            if collect_drivers:
                per_lbl[lbl] = term / temp
        if collect_drivers:
            drivers.append((key, buckets[key], per_lbl))
    for pair in table.get("interactions", []):
        k1, k2 = pair["keys"]
        if k1 not in buckets or k2 not in buckets:
            continue
        joint_key = f"{k1}&{k2}"
        v_size = vocab.get(joint_key)
        if not v_size:
            continue
        w = pair.get("weight", 0.5)
        jb = f"{joint_key}:{buckets[k1]}|{buckets[k2]}"
        b_counts = f_counts.get(jb, {})
        k_totals = f_totals.get(joint_key, {})
        per_lbl = {}
        for lbl in all_labels:
            num = b_counts.get(lbl, 0) + alpha
            den = k_totals.get(lbl, 0) + alpha * v_size
            term = w * math.log(num / den)
            ll_scores[lbl] += term
            if collect_drivers:
                per_lbl[lbl] = term / temp
        if collect_drivers:
            drivers.append((joint_key, jb, per_lbl))
    totals_out = {lbl: prior_scores[lbl] + ll_scores[lbl] / temp for lbl in all_labels}
    if collect_drivers:
        return totals_out, drivers
    return totals_out


def _predict(document, features):
    algo = document.get("algorithm")
    build_id = features.get("_build")
    if algo == "structured-hierarchical-eb/4":
        global_table = document.get("global") or {}
        all_labels = list(global_table.get("labels", {}).keys())
        if len(all_labels) < 2:
            return {"abstained": "single-class-training"}
        g_total = max(1, sum(global_table["labelCounts"].values()))
        g_priors = {lbl: global_table["labelCounts"].get(lbl, 0) / g_total for lbl in all_labels}
        g_scores, g_drivers = _score_eb_table(global_table, features, all_labels, g_priors, collect_drivers=True)
        g_probs = _softmax(g_scores)
        build_table = document.get("byBuild", {}).get(build_id) if build_id else None
        source = "cross-build-prior" if build_id else "global"
        probs = g_probs
        scores = g_scores
        lam = 0.0
        b_driver_map = {}
        if build_table and sum(build_table.get("labelCounts", {}).values()) > 0:
            n_b = sum(build_table["labelCounts"].values())
            tau = float(document.get("shrinkageTau", 8.0))
            lam = n_b / (n_b + tau)
            b_scores, b_drivers = _score_eb_table(build_table, features, all_labels, g_priors, collect_drivers=True)
            b_driver_map = {feat: per_lbl for feat, _, per_lbl in b_drivers}
            b_probs = _softmax(b_scores)
            blended = {lbl: math.log(max(1e-12, (1.0 - lam) * g_probs[lbl] + lam * b_probs[lbl])) for lbl in all_labels}
            probs = _softmax(blended)
            scores = blended
            source = "hierarchical-build"
        ranked = sorted(all_labels, key=lambda item: (probs[item], item), reverse=True)
        best = ranked[0]
        runner_up = ranked[1]
        second = probs[runner_up]
        driver_rows = []
        for feat, bucket, g_per in g_drivers:
            g_diff = g_per.get(best, 0.0) - g_per.get(runner_up, 0.0)
            if feat in b_driver_map:
                b_per = b_driver_map[feat]
                b_diff = b_per.get(best, 0.0) - b_per.get(runner_up, 0.0)
                diff = (1.0 - lam) * g_diff + lam * b_diff
            else:
                diff = g_diff
            driver_rows.append({"feature": feat, "bucket": bucket, "logOdds": round(diff, 4)})
        driver_rows.sort(key=lambda r: (-abs(r["logOdds"]), r["feature"]))
        return {
            "label": _loads(best, best),
            "confidence": round(probs[best], 4),
            "margin": round(probs[best] - second, 4),
            "source": source,
            "topDrivers": driver_rows[:4],
            "probabilities": {k: round(v, 6) for k, v in probs.items()},
            "scores": {k: round(v, 6) for k, v in scores.items()},
        }
    if algo == "structured-naive-bayes/3":
        document = document.get("byBuild", {}).get(build_id) if build_id else document.get("unattributed")
        if not document or len(document.get("labels", {})) < 2:
            return {"abstained": "build-training-unavailable"}
    elif build_id:
        return {"abstained": "build-training-unavailable"}
    labels = document.get("labels", {})
    if not labels:
        return {}
    scores = {label: math.log(count + 1) for label, count in document.get("labelCounts", {}).items()}
    if document.get("algorithm") == "structured-naive-bayes/2":
        for key, value in features.items():
            vocabulary = document["featureVocabulary"].get(key)
            if vocabulary is None:
                continue
            bucket = _bucket(document["numericCuts"], key, value)
            counts = document["featureCounts"].get(bucket, {})
            totals = document["featureTotals"][key]
            for label in scores:
                scores[label] += math.log((counts.get(label, 0) + 1) / (totals.get(label, 0) + vocabulary + 1))
        label = max(scores, key=lambda item: (scores[item], item))
        probs = _softmax(scores)
        return {"label": _loads(label, label), "confidence": round(probs[label], 4), "probabilities": probs, "scores": scores}
    for key, value in features.items():
        bucket = _bucket(document.get("numericCuts", {}), key, value)
        for label, count in document.get("featureCounts", {}).get(bucket, {}).items():
            scores[label] = scores.get(label, 0.0) + math.log(count + 1)
    if not scores:
        return {}
    label = max(scores, key=lambda item: (scores[item], item))
    return {"label": _loads(label, label), "confidence": round(1 / (1 + math.exp(-scores[label] / 4)), 4), "scores": scores}


def _features(features):
    result = {}
    for key, value in (features or {}).items():
        if isinstance(value, (str, int, float, bool)) or value is None:
            result[str(key)] = value
    return result


def _situation_payload(db, max_age=300, rows=None):
    if rows is None:
        rows = _recent_observations(db)
    now = _now()
    if not rows:
        return {
            "state": "unknown", "freshness": "unknown", "ageSeconds": None,
            "tone": "neutral", "program": "observe", "summary": "No local observations are available.",
            "evidence": [], "model": {"adapter": "structured-local-v1", "state": "fallback"},
        }, []
    latest = rows[0]
    age = max(0.0, now - latest["at"])
    payloads = [_loads(row["payload"], {}) for row in rows]
    latest_sources = {}
    for row, payload in zip(rows, payloads):
        latest_sources.setdefault((row["kind"], row["source"]), (row["at"], payload))
    failures = any(str(payload.get("status", "")).lower() in {"failed", "failure", "error", "degraded"}
                   for at, payload in latest_sources.values() if 0 <= now - at <= max_age)
    state = "degraded" if failures else "nominal"
    awaiting_retest = not failures and payloads[0].get("status") == "unverified"
    if awaiting_retest:
        state = "unknown"
    freshness = "fresh" if 0 <= now - latest["at"] <= max_age else "stale"
    if freshness == "stale":
        state = "unknown"
    tone = "alert" if state == "degraded" else "cautious" if state == "unknown" else "calm"
    program = "investigate" if state == "degraded" or awaiting_retest else "refresh-observation" if state == "unknown" else "continue"
    features = _features({"state": state, "freshness": freshness, "kind": latest["kind"], "source": latest["source"]})
    features.update(_features(payloads[0]))
    health_payload = payloads[0].get("health")
    if isinstance(health_payload, dict) and isinstance(health_payload.get("metrics"), dict):
        features.update(_health_features(health_payload))
    model_row = db.execute("select * from sc_models where state='active' order by trained_at desc limit 1").fetchone()
    model_info = {"adapter": "structured-local-v1", "state": "fallback"}
    prediction = {}
    if model_row:
        document = _loads(model_row["document"], {})
        model_info = {"adapter": document.get("algorithm", "structured-local-v1"), "state": "active", "version": model_row["version"]}
        evaluated_through = _loads(model_row["metrics"], {}).get("split", {}).get("validateThrough")
        if awaiting_retest:
            model_info["abstained"] = "awaiting-retest"
        elif len(document.get("labels", {})) < 2:
            model_info["abstained"] = "single-class-training"
        elif latest["kind"] == "os-runtime" and evaluated_through is not None and evaluated_through >= latest["at"]:
            model_info["abstained"] = "observation-in-model-window"
        elif freshness == "fresh":
            prediction = _predict(document, features)
            if prediction.get("abstained"):
                model_info["abstained"] = prediction["abstained"]
                prediction = {}
        if not failures and isinstance(prediction.get("label"), dict):
            state = prediction["label"].get("state", state)
            tone = prediction["label"].get("tone", tone)
            program = prediction["label"].get("program", program)
    result = {
        "state": state, "freshness": freshness, "ageSeconds": round(age, 3), "tone": tone,
        "program": program, "summary": f"Local observations are {freshness}; health state is {state}.",
        "evidence": [{"id": row["id"], "kind": row["kind"], "source": row["source"], "at": row["at"]} for row in rows[:8]],
        "model": model_info,
    }
    if prediction:
        result["prediction"] = prediction
    if isinstance(health_payload, dict) and health_payload.get("trends"):
        result["trends"] = health_payload["trends"]
    return result, [row["id"] for row in rows[:8]]


def situation(db, max_age=300):
    setup(db)
    payload, source_ids = _situation_payload(db, max_age)
    at = _now()
    row_id = _record_id("sit")
    with db:
        db.execute("insert into sc_situations values(?,?,?,?,?,?)", (
            row_id, at, payload["freshness"], _json(payload), payload["model"].get("version"), _json(source_ids)
        ))
    return {"id": row_id, "at": at, **payload, "sourceIds": source_ids}


def publish_os_situation(db, data_root):
    """Publish only the health advice derived from this OS profile's observations."""
    setup(db)
    root = Path(data_root).resolve()
    if root.name.lower() == "center":
        root = root.parent
    # The desktop and watch can publish together. Select the latest observation
    # and replace its advisory under the same writer lock as the sample ledger.
    with db:
        db.execute("begin immediate")
        return _publish_latest_advisory(db, root)


def _publish_latest_advisory(db, root):
    stream = observation_stream(db, root)
    rows = db.execute("""select * from sc_observations where kind='os-runtime'
                         and json_extract(provenance,'$.dataRoot')=? order by at desc,rowid desc limit 1""",
                      (stream,)).fetchall()
    current, _ = _situation_payload(db, 90, rows)
    row = rows[0] if rows else None
    observation = _loads(row["payload"], {}) if row else {}
    captured = row["at"] if row else 0
    result = {"schema": "aieyra.center-advisory/1", "source": "aieyra.central", "observedAt": captured,
              "available": current["freshness"] == "fresh" and observation.get("runtimeTelemetryState") == "present",
              "state": current["state"], "tone": current["tone"], "program": current["program"],
              "modelVersion": current["model"].get("version", ""), "revision": row["revision"] if row else ""}
    if result["available"]:
        result["body"] = body_report.build(observation, captured, root / "center")
        result["state"] = {"degraded":"degraded","passed":"nominal"}.get(observation["status"],"unknown")
        predicted = current.get("prediction", {}).get("label")
        if isinstance(predicted, dict) and predicted.get("state") in {"nominal", "degraded", "unknown"}:
            result["predictedState"] = predicted["state"]
        recent = db.execute("""with recent as (
                                 select at,provenance from sc_dreams where trigger='observed-recovery'
                                 and status='hypothesis' and json_extract(provenance,'$.dataRoot')=?
                                 and at between ? and ? order by at desc limit 32)
                               select t.value as term, count(*) as occurrences, max(at) as latest from recent,
                               json_each(recent.provenance,'$.terms') as t group by t.value
                               order by occurrences desc,latest desc,term limit 3""",
                            (stream, captured - 7 * 86400, captured))
        themes = [{"node": r["term"], "occurrences": r["occurrences"], "lastObservedAt": r["latest"]} for r in recent]
        if themes:
            result["recoveryReflection"] = {"epistemic": "non-factual", "themes": themes}
    directory = root / "center"
    directory.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(mode="w", encoding="utf-8", delete=False, dir=directory) as stream:
        path = Path(stream.name)
        try:
            stream.write(_json(result))
            stream.flush()
            os.fsync(stream.fileno())
        except BaseException:
            stream.close()
            path.unlink(missing_ok=True)
            raise
    try:
        path.replace(directory / "advisory.json")
    finally:
        path.unlink(missing_ok=True)
    return result


def _catalog(db):
    root = _root(db)
    if not root or not root.exists():
        return {}
    try:
        from catalog import modules
        names = [row[0] for row in db.execute("select path from files order by path")]
        return modules(root, names)
    except (OSError, ValueError, ImportError):
        return {}


def programs(db):
    result = _catalog(db)
    return {"count": len(result), "items": list(result.values()), "at": _now()}


def agents(db):
    rows = _recent_observations(db)
    items = {}
    runtime_streams = set()
    for row in rows:
        payload = _loads(row["payload"], {})
        os_runtime = row["kind"] == "os-runtime"
        stream = _loads(row["provenance"], {}).get("dataRoot") if os_runtime else None
        for index, agent in enumerate(payload.get("agents", []) if isinstance(payload.get("agents"), list) else []):
            if not isinstance(agent, dict) or not agent.get("id"):
                continue
            key = agent["id"]
            if os_runtime and agent.get("source") == "center-telemetry":
                # A missing seat in the next OS snapshot cannot keep its old wait state alive.
                if stream in runtime_streams:
                    continue
                key = (stream, key, index)
            if key not in items:
                items[key] = {**agent, "observedAt": row["at"], "observationId": row["id"]}
        if os_runtime:
            runtime_streams.add(stream)
    return {"count": len(items), "items": list(items.values()), "at": _now()}


def aidebug_health(db):
    rows = db.execute("""select j.*,(select value from meta where key='revision') as current_revision from jobs j join (
                         select scene,max(id) as latest from jobs
                         where state in ('passed','failed','unverified') group by scene
                         ) s on j.id=s.latest order by j.scene""")
    assessments = []
    for row in rows:
        reason = _loads(row["reason"], {})
        previous = None
        if isinstance(reason, dict) and isinstance(reason.get("retestOf"), int):
            previous = db.execute("select id,revision,state,output from jobs where id=? and scene=?",
                                  (reason["retestOf"], row["scene"])).fetchone()
        last_known = row["state"]
        if last_known == "unverified":
            known = db.execute("select state from jobs where scene=? and state in ('passed','failed') order by id desc limit 1",
                               (row["scene"],)).fetchone()
            last_known = known[0] if known else "unknown"
        state = row["state"]
        if row["current_revision"] and row["revision"] != row["current_revision"]:
            state = "unverified"
        assessments.append({"scene": row["scene"], "state": state, "job": row["id"],
                            "lastKnownState": last_known,
                            "revision": row["revision"], "evidence": row["output"],
                            "retestOf": dict(previous) if previous else None})
    return assessments


def _engineering_quality(db, root_path):
    try:
        from quality import current_context
        return current_context(db, root_path)
    except ImportError:
        pass
    summary = {"state": "local-summary", "nodes": 0, "edges": 0, "checks": 0, "specs": 0}
    candidates = []
    if root_path:
        candidates.extend([
            Path(root_path) / "中枢" / "AIDEBUG" / "network.json",
            Path(root_path).parent.parent / "中枢" / "AIDEBUG" / "network.json",
        ])
    candidates.append(Path(__file__).resolve().parents[1] / "network.json")
    for net_file in candidates:
        if net_file.is_file():
            net = _loads(net_file.read_text(encoding="utf-8"), {})
            if isinstance(net, dict) and isinstance(net.get("nodes"), list):
                all_cids = set()
                for n in net.get("nodes", []):
                    if isinstance(n, dict):
                        all_cids.update(n.get("checkIds") or n.get("checks") or [])
                for e in net.get("edges", []):
                    if isinstance(e, dict):
                        all_cids.update(e.get("checks") or [])
                summary.update(
                    state="available",
                    nodes=len(net.get("nodes", [])),
                    edges=len(net.get("edges", [])),
                    checks=len(all_cids),
                    modules=len(net.get("modules", [])),
                )
                break
    replay_stats = db.execute(
        """select json_extract(payload,'$.status') as st, count(*) as n
           from sc_observations where kind='aidebug-replay' group by st"""
    ).fetchall()
    if replay_stats:
        summary["observedReplays"] = {row["st"]: row["n"] for row in replay_stats if row["st"]}
    return summary


def learning_summary(db):
    """Keep rejected candidates and execution failures separate from live alerts."""
    runs = db.execute("select state, metrics from sc_training_runs order by started_at desc limit 20").fetchall()
    states = {}
    for row in runs:
        states[row["state"]] = states.get(row["state"], 0) + 1
    reasons = _loads(runs[0]["metrics"], {}).get("reasons", []) if runs else []
    latest = runs[0]["state"] if runs else "empty"
    if latest == "rejected" and "no-holdout-improvement" in reasons:
        outcome = "新候选未改善留出验证结果，保留原模型"
    elif latest == "rejected" and "insufficient-cold-start-validation" in reasons:
        outcome = "首次验证未达标，候选未启用"
    else:
        outcome = {"completed": "候选通过验证", "failed": "本次训练执行失败",
                   "rejected": "本次候选未通过验证", "running": "训练进行中",
                   "warming": "继续积累样本", "empty": "暂无训练记录"}.get(latest, "状态待核实")
    forecasts, verified = 0, 0
    if db.execute("select 1 from sqlite_master where type='table' and name='sc_replay_forecasts'").fetchone():
        forecasts, verified = db.execute("select count(*), count(feedback) from sc_replay_forecasts").fetchone()
    return {"recent": len(runs), "states": states, "latest": latest, "outcome": outcome,
            "forecasts": forecasts, "withFeedback": verified}


def health(db):
    setup(db)
    source_root = db.execute("select value from meta where key='root'").fetchone()
    rows = db.execute("select state,count(*) as count from jobs group by state").fetchall()
    latest = db.execute("select * from sc_situations order by at desc limit 1").fetchone()
    model = db.execute("select version,algorithm,trained_at,metrics,state from sc_models where state='active' order by trained_at desc limit 1").fetchone()
    return {"jobs": {row["state"]: row["count"] for row in rows}, "assessments": aidebug_health(db),
            "learning": learning_summary(db),
            "engineeringQuality": _engineering_quality(db, Path(source_root[0]) if source_root else None),
            "situation": _loads(latest["payload"], {}) if latest else None,
            "model": dict(model) if model else {"state": "fallback"},
            "observations": db.execute("select count(*) from sc_observations").fetchone()[0],
            "memories": db.execute("select count(*) from sc_memories where active=1").fetchone()[0],
            "at": _now()}


def context_tail(db, query="", max_items=12):
    started = time.perf_counter()
    current = situation(db)
    memories = _recall_memory(db, query, max(0,min(max_items,100)))
    # Dreams are deliberately marked as non-factual context and never merged
    # into the factual memory list.
    dreams = dream(db, query=query, limit=3)
    result = {"schema": "aieyra.central.context-tail/1", "position": "tail", "generatedAt": _now(),
            "fixedPromptBoundary": "user-authored-prompt-and-schema-above",
            "situation": current, "memories": memories,
            "dreams": [{**item, "epistemic": "non-factual"} for item in dreams],
            "dynamic": [{"key": "tone", "value": current["tone"]}, {"key": "program", "value": current["program"]},
                        {"key": "healthState", "value": current["state"]}]}
    if query:
        result["sourceContext"] = source_context(db, query, max_items)
        if re.search(r"质量|链路|工程健康|自愈|quality", query, re.IGNORECASE):
            owner = db.execute("select value from meta where key='root'").fetchone()
            result["engineeringQuality"] = _engineering_quality(db, Path(owner[0]) if owner else None)
        if re.search(r"风险|优先|回放|预测|risk|工程健康", query, re.IGNORECASE):
            ranking = risk_ranking(db)
            result["riskSummary"] = {
                "modelVersion": ranking["modelVersion"],
                "topScenes": ranking["scenes"][:3],
            }
    duration_ms = round((time.perf_counter() - started) * 1000, 4)
    with db:
        db.execute("insert into sc_inference_metrics(at,operation,duration_ms) values(?,?,?)", (_now(), "context-tail", duration_ms))
    result["latencyMs"] = duration_ms
    return result


def _split_examples(db):
    rows = db.execute("select * from sc_examples order by at, id").fetchall()
    boundaries = [i for i in range(1, len(rows)) if rows[i]["at"] != rows[i - 1]["at"]]
    cut = min(boundaries, key=lambda i: abs(i - int(len(rows) * 0.8))) if boundaries else len(rows)
    result = []
    with db:
        for index, row in enumerate(rows):
            split = "train" if index < cut else "validation"
            db.execute("update sc_examples set split=? where id=?", (split, row["id"]))
            result.append((row, split))
    return result


def _automatic_training_rows(db):
    """Bound payload reads. Keep recent examples and sample older chronological ranks."""
    history_slots, recent_slots, validation_slots = 2048, 1536, 512
    with db:
        db.execute("begin")
        count = db.execute("select count(*) from sc_examples").fetchone()[0]
        if count <= history_slots + recent_slots + validation_slots:
            return None
        newest = db.execute("select * from sc_examples order by at desc,id desc limit ?",
                            (validation_slots,)).fetchall()[::-1]
        cutoff = newest[0]["at"]
        # Examples at the boundary can only occur in validation, even if many share a clock tick.
        recent = db.execute("select * from sc_examples where at<? order by at desc,id desc limit ?",
                            (cutoff, recent_slots)).fetchall()[::-1]
        historical = []
        population = 0
        protected_count = 0
        if len(recent) == recent_slots:
            frontier = (recent[0]["at"], recent[0]["id"])
            population = db.execute("select count(*) from sc_examples where (at,id)<(?,?)", frontier).fetchone()[0]
            # Preserve scarce previous outcomes that a time-only sample could omit entirely.
            scarce = db.execute("""
                select target,count(*) as n from sc_examples where (at,id)<(?,?)
                group by target having count(*)<=? order by n,target limit 8
            """, (*frontier, max(1, population//400))).fetchall()
            protected = []
            for group in scarce:
                protected.extend(db.execute("""
                    select * from sc_examples where target=? and (at,id)<(?,?)
                    order by at desc,id desc limit 32
                """, (group["target"], *frontier)))
            protected_count = len(protected)
            slots = min(history_slots, population)
            rng = random.Random(20261125)
            ranks = [rng.randrange(i*population//slots+1, (i+1)*population//slots+1) for i in range(slots)]
            # Rank only row identifiers. Joining after the sample avoids fetching historical payloads.
            historical = db.execute("""
                with ranked as (
                    select rowid as rid,row_number() over(order by at,id) as rank
                    from sc_examples where (at,id)<(?,?)
                )
                select e.* from ranked join sc_examples e on e.rowid=ranked.rid
                where ranked.rank in (select value from json_each(?)) order by ranked.rank
            """, (*frontier, _json(ranks))).fetchall()
            if protected:
                protected_ids = {row["id"] for row in protected}
                candidates = [row for row in historical if row["id"] not in protected_ids]
                keep = slots - protected_count
                # Spread substitutions across time rather than dropping the oldest strata.
                retained = [candidates[i*len(candidates)//keep] for i in range(keep)]
                historical = sorted(protected + retained, key=lambda row:(row["at"],row["id"]))
        train_rows = historical + recent
        selection = {"policy":"chronological-strata/2", "available":count, "historyAvailable":population,
                     "rareLabelsProtected":protected_count,
                     "historySelected":len(historical), "recentSelected":len(recent), "validationSelected":len(newest),
                     "boundaryTiesOmitted":count-population-len(recent)-len(newest),
                     "idsSha256": hashlib.sha256(_json([row["id"] for row in train_rows + newest]).encode()).hexdigest()}
        return train_rows, newest, selection


def _label_key(target):
    return _json(target)


def _bucket(cuts, key, value):
    if key in cuts and type(value) in (int, float) and math.isfinite(value):
        return f"{key}#q{bisect_right(cuts[key], value)}"
    return f"{key}={str(value).lower()}"


def _mutual_information(bucket_label_counts, label_counts, n_total):
    if n_total <= 0 or len(label_counts) < 2:
        return 0.0
    mi = 0.0
    for b_counts in bucket_label_counts.values():
        b_total = sum(b_counts.values())
        if b_total <= 0:
            continue
        for lbl, c in b_counts.items():
            if c <= 0:
                continue
            p_by = c / n_total
            p_b = b_total / n_total
            p_y = label_counts.get(lbl, 0) / n_total
            if p_b > 0 and p_y > 0:
                mi += p_by * math.log(p_by / (p_b * p_y))
    return max(0.0, mi)


def _fit_eb_table(rows, include_interactions=True, calibrate_temp=True):
    labels, feature_counts, totals, vocabulary = {}, {}, {}, {}
    by_feature_buckets = {}
    numeric = {}
    parsed_rows = []
    prelim_labels = {}
    for row in rows:
        feats = _features(_loads(row["features"], {}))
        target = _loads(row["target"], row["target"])
        label = _label_key(target)
        prelim_labels[label] = prelim_labels.get(label, 0) + 1
        parsed_rows.append((feats, label))
        for key, value in feats.items():
            if key == "_build":
                continue
            if type(value) in (int, float) and math.isfinite(value):
                numeric.setdefault(key, []).append(value)
    min_class = min(prelim_labels.values()) if prelim_labels else 0
    n_bins = min(8, max(3, int(math.sqrt(min_class + 2))))
    cuts = {}
    for key, values in numeric.items():
        values.sort()
        cuts[key] = sorted({values[len(values) * i // n_bins] for i in range(1, n_bins)} - {values[0]})
        if not cuts[key] and values[-1] != values[0]:
            cuts[key] = [next(value for value in values if value > values[0])]
    row_buckets = []
    for feats, label in parsed_rows:
        labels[label] = labels.get(label, 0) + 1
        b_map = {}
        for key, value in feats.items():
            if key == "_build":
                continue
            bucket = _bucket(cuts, key, value)
            b_map[key] = bucket
            vocabulary.setdefault(key, set()).add(bucket)
            total = totals.setdefault(key, {})
            total[label] = total.get(label, 0) + 1
            fc = feature_counts.setdefault(bucket, {})
            fc[label] = fc.get(label, 0) + 1
            fb = by_feature_buckets.setdefault(key, {}).setdefault(bucket, {})
            fb[label] = fb.get(label, 0) + 1
        row_buckets.append((b_map, label))
    n_total = len(parsed_rows)
    active_vocab = {key: len(values) for key, values in vocabulary.items() if len(values) > 1}
    mi_scores = {
        key: _mutual_information(by_feature_buckets.get(key, {}), labels, n_total)
        for key in active_vocab
    }
    peak_mi = max(mi_scores.values(), default=0.0)
    # Sparse Empirical-Bayes feature weighting: suppress low-MI noise covariates.
    feature_weights = {}
    for key, mi in mi_scores.items():
        if peak_mi <= 1e-6:
            feature_weights[key] = 1.0
        elif mi < 0.015:
            feature_weights[key] = 0.05
        else:
            feature_weights[key] = round(0.15 + 1.45 * (mi / peak_mi), 4)
    interactions = []
    max_joint_buckets = max(10, min(36, n_total // 5))
    if include_interactions and len(labels) >= 2 and min_class >= 10 and len(active_vocab) >= 2 and n_total >= 24:
        top_keys = [k for k in sorted(active_vocab, key=lambda k: (-mi_scores.get(k, 0.0), k)) if mi_scores.get(k, 0.0) >= 0.015][:6]
        candidates = []
        for i in range(len(top_keys)):
            for j in range(i + 1, len(top_keys)):
                k1, k2 = top_keys[i], top_keys[j]
                joint_key = f"{k1}&{k2}"
                j_buckets = {}
                j_totals = {}
                for b_map, label in row_buckets:
                    if k1 in b_map and k2 in b_map:
                        jb = f"{joint_key}:{b_map[k1]}|{b_map[k2]}"
                        bc = j_buckets.setdefault(jb, {})
                        bc[label] = bc.get(label, 0) + 1
                        j_totals[label] = j_totals.get(label, 0) + 1
                if len(j_buckets) <= 1 or len(j_buckets) > max_joint_buckets:
                    continue
                joint_mi = _mutual_information(j_buckets, labels, n_total)
                synergy = joint_mi - max(mi_scores.get(k1, 0.0), mi_scores.get(k2, 0.0))
                if synergy > 0.025:
                    candidates.append((synergy, k1, k2, joint_key, j_buckets, j_totals))
        candidates.sort(key=lambda item: (-item[0], item[1], item[2]))
        for synergy, k1, k2, joint_key, j_buckets, j_totals in candidates[:4]:
            active_vocab[joint_key] = len(j_buckets)
            totals[joint_key] = j_totals
            for jb, bc in j_buckets.items():
                feature_counts[jb] = bc
            w = round(min(0.75, 0.20 + synergy / (peak_mi + 1e-6)), 4)
            interactions.append({"keys": [k1, k2], "weight": w, "synergy": round(synergy, 5)})
    default_temp = 1.0
    table = {
        "numericCuts": cuts,
        "labelCounts": labels,
        "featureCounts": feature_counts,
        "featureTotals": totals,
        "featureVocabulary": active_vocab,
        "featureWeights": feature_weights,
        "interactions": interactions,
        "temperature": round(default_temp, 4),
        "labels": labels,
    }
    if calibrate_temp and len(labels) >= 2 and n_total >= 16:
        cut = max(8, int(n_total * 0.75))
        sub_train = list(rows)[:cut]
        sub_val = parsed_rows[cut:]
        sub_counts = {}
        for _, lbl in sub_val:
            sub_counts[lbl] = sub_counts.get(lbl, 0) + 1
        if sub_val and len(sub_counts) >= 1:
            sub_table = _fit_eb_table(sub_train, include_interactions=include_interactions, calibrate_temp=False)
            all_lbls = list(labels.keys())
            sub_tot = max(1, sum(sub_table["labelCounts"].values()))
            priors = {lbl: sub_table["labelCounts"].get(lbl, 0) / sub_tot for lbl in all_lbls}
            best_temp, best_loss = default_temp, float("inf")
            for cand_t in (0.65, 0.85, 1.0, 1.25, 1.6, 2.0):
                sub_table["temperature"] = cand_t
                loss = 0.0
                for feats, label in sub_val:
                    probs = _softmax(_score_eb_table(sub_table, feats, all_lbls, priors))
                    cls_w = len(sub_val) / (len(sub_counts) * max(1, sub_counts.get(label, 1)))
                    loss -= cls_w * math.log(max(1e-9, probs.get(label, 1e-9)))
                if loss < best_loss:
                    best_loss, best_temp = loss, cand_t
            table["temperature"] = best_temp
    return table


def _fit(rows):
    by_build = {}
    for row in rows:
        build = _loads(row["features"], {}).get("_build")
        if isinstance(build, str) and re.fullmatch(r"[a-f0-9]{8,64}", build):
            by_build.setdefault(build, []).append(row)
    global_table = _fit_eb_table(rows, include_interactions=True)
    counts = dict(global_table["labelCounts"])
    recent_builds = sorted(by_build, key=lambda b: (by_build[b][-1]["at"], b), reverse=True)[:16]
    return {
        "algorithm": "structured-hierarchical-eb/4",
        "shrinkageTau": 8.0,
        "labels": counts,
        "labelCounts": counts,
        "global": global_table,
        "byBuild": {build: _fit_eb_table(by_build[build], include_interactions=False, calibrate_temp=False) for build in recent_builds},
    }


def _fit_class_counts(rows):
    labels, feature_counts, totals, vocabulary = {}, {}, {}, {}
    numeric = {}
    for row in rows:
        for key, value in _features(_loads(row["features"], {})).items():
            if type(value) in (int, float) and math.isfinite(value):
                numeric.setdefault(key, []).append(value)
    cuts = {}
    for key, values in numeric.items():
        values.sort()
        cuts[key] = sorted({values[len(values)*i//4] for i in (1, 2, 3)} - {values[0]})
        if not cuts[key] and values[-1] != values[0]:
            # Keep sparse nonzero readings distinguishable from their baseline.
            cuts[key] = [next(value for value in values if value > values[0])]
    for row in rows:
        target = _loads(row["target"], row["target"])
        label = _label_key(target)
        labels[label] = labels.get(label, 0) + 1
        for key, value in _features(_loads(row["features"], {})).items():
            if key == "_build":
                continue
            bucket = _bucket(cuts, key, value)
            vocabulary.setdefault(key, set()).add(bucket)
            total = totals.setdefault(key, {})
            total[label] = total.get(label, 0) + 1
            feature_counts.setdefault(bucket, {})[label] = feature_counts.setdefault(bucket, {}).get(label, 0) + 1
    return {"algorithm": "structured-naive-bayes/2", "numericCuts": cuts, "labelCounts": labels,
            "featureCounts": feature_counts, "featureTotals": totals,
            # A constant bucket carries no class information. Smoothing its
            # count would introduce a class-frequency bias for every such input.
            "featureVocabulary": {key: len(values) for key, values in vocabulary.items() if len(values) > 1},
            "labels": labels}


def _score(document, rows):
    if not rows:
        return {"samples": 0, "accuracy": None, "correct": 0, "incorrect": 0, "abstained": 0,
                "coverage": None, "accuracyWhenDecided": None, "macroF1": None, "brierScore": None,
                "ece": None, "abstentionReasons": {}}
    correct, decided = 0, 0
    targets, reasons = {}, {}
    tp, fp, fn = {}, {}, {}
    brier_sum = 0.0
    bins = [[0, 0.0, 0.0] for _ in range(10)]
    known_labels = list((document.get("labelCounts") or document.get("labels") or {}).keys())
    for row in rows:
        result = _predict(document, _features(_loads(row["features"], {})))
        label = _label_key(_loads(row["target"], row["target"]))
        targets[label] = targets.get(label, 0) + 1
        if "label" in result:
            decided += 1
            pred = _label_key(result["label"])
            hit = int(pred == label)
            correct += hit
            if hit:
                tp[label] = tp.get(label, 0) + 1
            else:
                fp[pred] = fp.get(pred, 0) + 1
                fn[label] = fn.get(label, 0) + 1
            conf = float(result.get("confidence", 0.5))
            probs = result.get("probabilities")
            all_classes = set(known_labels) | {label, pred}
            if isinstance(probs, dict) and probs:
                brier_sum += sum((float(probs.get(c, 0.0)) - (1.0 if c == label else 0.0)) ** 2 for c in all_classes)
            else:
                brier_sum += (conf - hit) ** 2
            b_idx = min(9, max(0, int(conf * 10)))
            bins[b_idx][0] += 1
            bins[b_idx][1] += conf
            bins[b_idx][2] += hit
        else:
            reason = result.get("abstained", "no-prediction")
            reasons[reason] = reasons.get(reason, 0) + 1
    eval_classes = sorted(set(targets.keys()))
    f1s = []
    for c in eval_classes:
        c_tp, c_fp, c_fn = tp.get(c, 0), fp.get(c, 0), fn.get(c, 0)
        denom = 2 * c_tp + c_fp + c_fn
        f1s.append((2 * c_tp / denom) if denom > 0 else 0.0)
    ece = None
    brier = None
    if decided:
        ece = round(sum((cnt / decided) * abs((acc_s / cnt) - (conf_s / cnt)) for cnt, conf_s, acc_s in bins if cnt > 0), 4)
        brier = round(brier_sum / decided, 4)
    return {
        "samples": len(rows),
        "accuracy": round(correct / len(rows), 4),
        "targets": targets,
        "correct": correct,
        "incorrect": decided - correct,
        "abstained": len(rows) - decided,
        "coverage": round(decided / len(rows), 4),
        "accuracyWhenDecided": round(correct / decided, 4) if decided else None,
        "macroF1": round(sum(f1s) / len(f1s), 4) if (decided and f1s) else None,
        "brierScore": brier,
        "ece": ece,
        "abstentionReasons": reasons,
    }


def _active(db):
    return db.execute("select * from sc_models where state='active' order by trained_at desc limit 1").fetchone()


def train_on_sample(db):
    """Amortize automatic refits while leaving the full history available."""
    count = db.execute("select count(*) from sc_examples").fetchone()[0]
    previous = db.execute("select value from meta where key='scAutoFitSamples'").fetchone()
    last = int(previous[0]) if previous else 0
    batch = 1 if count <= 32 else min(256, max(8, count // 16))
    if 0 <= count - last < batch:
        return {"state": "collecting", "newSamples": count - last, "batch": batch}
    result = train(db, automatic=True)
    with db:
        db.execute("insert or replace into meta values('scAutoFitSamples',?)", (str(count),))
    return result


def train(db, epochs=1, resume_from=None, *, max_duration_ms=None, max_rss_mib=None, automatic=False):
    setup(db)
    for ceiling in (max_duration_ms, max_rss_mib):
        if ceiling is not None and (not math.isfinite(ceiling) or ceiling <= 0):
            raise ValueError("training resource ceilings must be finite and positive")
    started = _now()
    timer = time.perf_counter()
    cpu_started = _cpu_seconds()
    run_id = _record_id("train")
    with db:
        db.execute("insert into sc_training_runs values(?,?,?,?,?,?,?,?,?)", (run_id, started, None, "running", None, resume_from, "{}", "{}", None))
    try:
        sample = _automatic_training_rows(db) if automatic else None
        if sample is None:
            split = _split_examples(db)
            train_rows = [row for row, part in split if part == "train"]
            validation_rows = [row for row, part in split if part == "validation"]
        else:
            train_rows, validation_rows, selection = sample
        if len(train_rows) < 2 or not validation_rows:
            result = {"state": "warming", "samples": len(train_rows), "minimum": 2, "validationSamples": len(validation_rows), "runId": run_id}
            with db:
                db.execute("update sc_training_runs set ended_at=?,state='warming',metrics=?,resources=? where id=?", (_now(), _json(result), _json({}), run_id))
            return result
        document = _fit(train_rows)
        document["epochs"] = max(1, int(epochs))
        metrics = {"train": _score(document, train_rows), "validation": _score(document, validation_rows),
                   "split": {"train": len(train_rows), "validation": len(validation_rows),
                             "trainThrough": train_rows[-1]["at"], "validateFrom": validation_rows[0]["at"],
                             "validateThrough": validation_rows[-1]["at"]}}
        if sample is not None:
            metrics["selection"] = selection
        data = _json(document)
        version = _model_version(document, metrics)
        with db:
            db.execute("begin immediate")
            active = _active(db)
            comparison = None
            reasons = []
            if active:
                comparison = {"version": active["version"], "validation": _score(_loads(active["document"], {}), validation_rows)}
                if version != active["version"] and metrics["validation"]["accuracy"] <= comparison["validation"]["accuracy"]:
                    reasons.append("no-holdout-improvement")
            else:
                # The first candidate must at least match a constant decision
                # chosen on training data, and get some held-out labels right.
                majority = max(document["labelCounts"], key=lambda key: (document["labelCounts"][key], key))
                baseline_score = round(metrics["validation"]["targets"].get(majority, 0) / len(validation_rows), 4)
                comparison = {"version": None, "baseline": "training-majority", "validation": {"accuracy": baseline_score}}
                if metrics["validation"]["accuracy"] <= 0 or metrics["validation"]["accuracy"] < baseline_score:
                    reasons.append("insufficient-cold-start-validation")
            elapsed_ms = (time.perf_counter() - timer) * 1000
            cpu_ended = _cpu_seconds()
            resources = {"durationMs": round(elapsed_ms, 3), "cpuTimeSeconds": round(cpu_ended - cpu_started, 6),
                         "rssMiB": _rss_mib(), "maxDurationMs": max_duration_ms, "maxRssMiB": max_rss_mib}
            if max_duration_ms is not None and elapsed_ms > max_duration_ms:
                reasons.append("duration-budget")
            if max_rss_mib is not None and (resources["rssMiB"] is None or resources["rssMiB"] > max_rss_mib):
                reasons.append("rss-budget")
            accepted = not reasons
            saved_path = None
            if accepted:
                saved_path = _save_checkpoint(db, version, document, metrics)
                db.execute("update sc_models set state='superseded' where state='active' and version<>?", (version,))
            if accepted or not active or version != active["version"]:
                db.execute("""insert into sc_models values(?,?,?,?,?,?,?) on conflict(version) do update set
                              state=excluded.state, checkpoint=coalesce(excluded.checkpoint,sc_models.checkpoint)""",
                           (version, document["algorithm"], _now(), data, _json(metrics), "active" if accepted else "rejected", saved_path))
            run_metrics = {**metrics, "comparedWith": comparison, "reasons": reasons}
            db.execute("update sc_training_runs set ended_at=?,state=?,model_version=?,metrics=?,resources=? where id=?", (_now(), "completed" if accepted else "rejected", version, _json(run_metrics), _json(resources), run_id))
        return {"state": "completed" if accepted else "rejected", "runId": run_id, "version": version, "accepted": accepted, "metrics": run_metrics, "resources": resources}
    except Exception as error:
        with db:
            db.execute("update sc_training_runs set ended_at=?,state='failed',error=? where id=?", (_now(), str(error), run_id))
        raise


def train_loop(db, iterations=1, interval=0.0, epochs=1, *, max_duration_ms=None, max_rss_mib=None):
    """Run bounded local training cycles and checkpoint accepted versions."""
    if not isinstance(iterations, int) or iterations < 1 or iterations > 1000:
        raise ValueError("iterations must be between 1 and 1000")
    if not isinstance(interval, (int, float)) or interval < 0 or interval > 86400:
        raise ValueError("interval must be between 0 and 86400 seconds")
    results = []
    resumed_from = None
    for index in range(iterations):
        result = train(db, epochs, resumed_from, max_duration_ms=max_duration_ms, max_rss_mib=max_rss_mib)
        if result.get("version") and result.get("accepted"):
            path = db.execute("select checkpoint from sc_models where version=?", (result["version"],)).fetchone()[0]
            saved = {"state": "saved", "version": result["version"], "path": path}
            result = {**result, "checkpoint": saved}
            resumed_from = saved["path"]
        results.append(result)
        if index + 1 < iterations and interval:
            time.sleep(interval)
    return {"state": "completed", "iterations": iterations, "results": results, "last": results[-1]}


def _rss_mib():
    try:
        import psutil
        return round(psutil.Process(os.getpid()).memory_info().rss / 1048576, 2)
    except (ImportError, OSError):
        return None


def _cpu_seconds():
    return time.process_time()


def evaluate(db, version=None):
    setup(db)
    row = db.execute("select * from sc_models where version=?", (version,)).fetchone() if version else _active(db)
    if not row:
        return {"state": "unavailable", "reason": "No trained local model"}
    split = _split_examples(db)
    document = _loads(row["document"], {})
    return {"state": row["state"], "version": row["version"], "train": _score(document, [r for r, p in split if p == "train"]), "validation": _score(document, [r for r, p in split if p == "validation"])}


def _model_version(document, metrics):
    return hashlib.sha256((_json(document) + _json(metrics)).encode()).hexdigest()[:20]


def _save_checkpoint(db, version, document, metrics):
    directory = _model_dir(db) / "checkpoints"
    path = directory / f"{version}.json"
    content = {"schema": "aieyra.central.checkpoint/1", "version": version, "algorithm": document["algorithm"],
               "document": document, "metrics": metrics, "createdAt": _now()}
    with tempfile.NamedTemporaryFile(dir=directory, delete=False) as stream:
        tmp = Path(stream.name)
    try:
        with tmp.open("wb") as stream:
            stream.write(_json(content).encode())
            stream.flush()
            os.fsync(stream.fileno())
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)
    return str(path)


def checkpoint(db, version=None):
    setup(db)
    row = db.execute("select * from sc_models where version=?", (version,)).fetchone() if version else _active(db)
    if not row:
        return {"state": "unavailable", "reason": "No model to checkpoint"}
    path = _save_checkpoint(db, row["version"], json.loads(row["document"]), json.loads(row["metrics"]))
    with db:
        db.execute("update sc_models set checkpoint=? where version=?", (str(path), row["version"]))
    return {"state": "saved", "version": row["version"], "path": str(path)}


def resume(db, path):
    setup(db)
    data = _loads(Path(path).read_text(encoding="utf-8"), {})
    if not isinstance(data, dict) or data.get("schema") != "aieyra.central.checkpoint/1":
        raise ValueError("Unsupported subconscious checkpoint")
    document = data.get("document", {})
    version = data.get("version")
    metrics = data.get("metrics", {})
    if not isinstance(document, dict) or document.get("algorithm") not in {"structured-naive-bayes/1", "structured-naive-bayes/2", "structured-naive-bayes/3", "structured-hierarchical-eb/4"} or version != _model_version(document, metrics):
        raise ValueError("Invalid subconscious checkpoint content or version")
    with db:
        db.execute("insert or replace into sc_models values(?,?,?,?,?,?,?)", (version, document.get("algorithm", "structured-local-v1"), _now(), _json(document), _json(metrics), "active", str(path)))
        db.execute("update sc_models set state='superseded' where state='active' and version<>?", (version,))
    return {"state": "active", "version": version, "path": str(path), "resumed": True}


def training_status(db):
    setup(db)
    models = [dict(row) for row in db.execute("select version,algorithm,trained_at,metrics,state,checkpoint from sc_models order by trained_at desc limit 20")]
    runs = [dict(row) for row in db.execute("select * from sc_training_runs order by started_at desc limit 20")]
    for row in models:
        row["metrics"] = _loads(row["metrics"], {})
    for row in runs:
        row["metrics"] = _loads(row["metrics"], {})
        row["resources"] = _loads(row["resources"], {})
    durations = [row[0] for row in db.execute("select duration_ms from sc_inference_metrics where operation='context-tail' order by at desc limit 100")]
    p95 = None
    if durations:
        ordered = sorted(durations)
        p95 = ordered[min(len(ordered) - 1, max(0, math.ceil(len(ordered) * .95) - 1))]
    return {"adapter": "structured-local-v1", "models": models, "runs": runs, "examples": db.execute("select count(*) from sc_examples").fetchone()[0], "inferenceP95Ms": p95, "inferenceSamples": len(durations)}


def risk_ranking(db, build_id=None, *, before_build=None, planned_checks=None, exclude_receipts=()):
    """Rank replay scenes by calibrated Empirical-Bayes degradation risk and telemetry drift."""
    setup(db)
    owner = db.execute("select value from meta where key='root'").fetchone()
    root_path = Path(owner[0]) if owner else None
    target_build = build_id
    if not target_build and root_path:
        receipt_file = root_path / "Aieyra OS.exe.build.json"
        if receipt_file.is_file():
            try:
                target_build = json.loads(receipt_file.read_text(encoding="utf-8")).get("build", {}).get("build_id")
            except (OSError, ValueError, TypeError):
                target_build = None
    known_scenes = set()
    if root_path:
        net_file = root_path / "中枢" / "AIDEBUG" / "network.json"
        if net_file.is_file():
            try:
                net = json.loads(net_file.read_text(encoding="utf-8"))
                for edge in net.get("edges", []):
                    if isinstance(edge, dict):
                        known_scenes.update(s for s in (edge.get("scenes") or []) if isinstance(s, str))
                for node in net.get("nodes", []):
                    if isinstance(node, dict):
                        for cid in (node.get("checkIds") or []):
                            if isinstance(cid, str) and "." in cid:
                                known_scenes.add(cid.split(".")[0])
            except (OSError, ValueError, TypeError):
                pass
    # The ordinary ranking describes what already ran. A prospective estimate
    # uses only older builds and only features available before launching.
    query = "select id, at, revision, payload from sc_observations where kind='aidebug-replay'"
    params = ()
    if before_build is not None:
        query += """ and at < ? and revision <> ? and source='aidebug' and quality=1
                     and id='replay-' || json_extract(provenance,'$.receiptSHA256')
                     and json_extract(provenance,'$.source')='isolated-replay'
                     and json_extract(payload,'$._build')=revision
                     and json_extract(payload,'$.status') in ('pass','fail')"""
        params = (before_build, target_build)
    rows = db.execute(query + " order by at asc, id asc", params).fetchall()
    by_scene = {}
    for row in rows:
        if row["id"] in exclude_receipts:
            continue
        payload = _loads(row["payload"], {})
        sc = payload.get("replay_scene")
        if not isinstance(sc, str) or not sc:
            continue
        known_scenes.add(sc)
        by_scene.setdefault(sc, []).append((float(row["at"]), row["revision"], payload))
    model_row = _active(db)
    if before_build is not None and model_row and model_row["trained_at"] >= before_build:
        model_row = None
    doc = _loads(model_row["document"], {}) if model_row else {}
    if before_build is not None and target_build in doc.get("byBuild", {}):
        model_row, doc = None, {}
    model_version = model_row["version"] if model_row else ""
    degraded_keys = set()
    if doc.get("algorithm") == "structured-hierarchical-eb/4":
        for lbl_key in (doc.get("global", {}).get("labels") or {}):
            parsed_lbl = _loads(lbl_key, {})
            if isinstance(parsed_lbl, dict) and parsed_lbl.get("state") == "degraded":
                degraded_keys.add(lbl_key)
    scenes_out = []
    for sc in sorted(known_scenes):
        history = by_scene.get(sc, [])
        runs = len(history)
        fails = sum(1 for _, _, p in history if p.get("status") == "fail")
        # Empirical-Bayes Beta(0.5, 3.5) shrinkage prior on historical scene failure rate
        hist_rate = (fails + 0.5) / (runs + 4.0)
        if not history:
            scenes_out.append({
                "scene": sc,
                "riskScore": round(0.35 + 0.4 * hist_rate, 4),
                "modelDegradedProb": None,
                "historicalFailRate": round(hist_rate, 4),
                "runs": 0,
                "failures": 0,
                "buildState": "unobserved",
                "durationDrift": 1.0,
                "latestVerdict": "unknown",
                "topDrivers": [],
            })
            continue
        latest_at, latest_build, latest_payload = history[-1]
        latest_verdict = latest_payload.get("status", "unknown")
        passing_durs = sorted(
            float(p.get("total_duration_ms", 0.0))
            for _, _, p in history
            if p.get("status") == "pass" and float(p.get("total_duration_ms", 0.0)) > 0
        )
        latest_dur = float(latest_payload.get("total_duration_ms", 0.0))
        median_dur = passing_durs[len(passing_durs) // 2] if passing_durs else max(1.0, latest_dur)
        dur_drift = round(max(0.5, min(3.0, latest_dur / max(1.0, median_dur))), 3) if latest_dur > 0 else 1.0
        build_state = "same-build" if (target_build and latest_build == target_build) else ("observed" if not target_build else "stale-build")
        if before_build is not None:
            feats = {"replay_scene": sc, "part": "ui-probe"}
            if sc in (planned_checks or {}):
                feats["expected_checks"] = planned_checks[sc]
        else:
            feats = {k: v for k, v in latest_payload.items() if k != "status"}
        if target_build:
            feats["_build"] = target_build
        model_prob = None
        drivers = []
        if doc.get("algorithm") == "structured-hierarchical-eb/4" and degraded_keys:
            pred = _predict(doc, feats)
            if not pred.get("abstained"):
                probs = pred.get("probabilities") or {}
                model_prob = round(sum(float(probs.get(k, 0.0)) for k in degraded_keys), 4)
                drivers = pred.get("topDrivers") or []
        p_model = model_prob if model_prob is not None else hist_rate
        stale_bonus = 0.14 if build_state == "stale-build" else 0.0
        fail_bonus = 0.32 if (latest_verdict == "fail" and build_state != "stale-build") else (0.18 if latest_verdict == "fail" else 0.0)
        drift_bonus = max(0.0, min(0.12, (dur_drift - 1.15) * 0.12))
        risk = min(0.9999, 0.45 * p_model + 0.25 * hist_rate + stale_bonus + fail_bonus + drift_bonus)
        scenes_out.append({
            "scene": sc,
            "riskScore": round(risk, 4),
            "modelDegradedProb": model_prob,
            "historicalFailRate": round(hist_rate, 4),
            "runs": runs,
            "failures": fails,
            "buildState": build_state,
            "latestBuild": latest_build,
            "latestAt": latest_at,
            "latestVerdict": latest_verdict,
            "durationDrift": dur_drift,
            "topDrivers": drivers[:3],
        })
    scenes_out.sort(key=lambda r: (-r["riskScore"], -r["failures"], r["scene"]))
    return {
        "schema": "aieyra.central.risk-ranking/1",
        "generatedAt": _now(),
        "targetBuild": target_build,
        "modelVersion": model_version,
        "sceneCount": len(scenes_out),
        "scenes": scenes_out,
    }


def commands(sub):
    cmd = sub.add_parser("observe-os")
    cmd.add_argument("--telemetry")
    cmd.add_argument("--data-root")
    cmd.add_argument("--learn", action="store_true")
    cmd = sub.add_parser("observe")
    cmd.add_argument("--kind", default="runtime")
    cmd.add_argument("--source", default="local")
    cmd.add_argument("--payload", default="{}")
    cmd.add_argument("--revision", default="")
    cmd.add_argument("--provenance", default="{}")
    cmd.add_argument("--quality", type=float, default=1.0)
    cmd = sub.add_parser("situation")
    cmd.add_argument("--max-age", type=float, default=300)
    cmd = sub.add_parser("memory")
    cmd.add_argument("key", nargs="?")
    cmd.add_argument("value", nargs="?")
    cmd.add_argument("--kind", default="fact")
    cmd.add_argument("--confidence", type=float, default=1.0)
    cmd.add_argument("--source", default="local")
    cmd.add_argument("--corrects")
    cmd = sub.add_parser("memory-access")
    cmd.add_argument("session")
    cmd.add_argument("memory_id")
    cmd.add_argument("--revoke", action="store_true")
    cmd = sub.add_parser("dream")
    cmd.add_argument("content", nargs="?")
    cmd.add_argument("--trigger", default="scheduled")
    cmd.add_argument("--status", default="recorded")
    cmd.add_argument("--query", default="")
    for name in ("programs", "agents", "health", "training-status"):
        sub.add_parser(name)
    cmd = sub.add_parser("context-tail")
    cmd.add_argument("--query", default="")
    cmd.add_argument("--max-items", type=int, default=12)
    cmd = sub.add_parser("example")
    cmd.add_argument("--features", required=True)
    cmd.add_argument("--target", required=True)
    cmd.add_argument("--source", default="local")
    cmd = sub.add_parser("train")
    cmd.add_argument("scene", nargs="?")
    cmd.add_argument("--epochs", type=int, default=1)
    cmd.add_argument("--resume-from")
    cmd.add_argument("--max-duration-ms", type=float)
    cmd.add_argument("--max-rss-mib", type=float)
    cmd = sub.add_parser("train-loop")
    cmd.add_argument("--iterations", type=int, default=1)
    cmd.add_argument("--interval", type=float, default=0.0)
    cmd.add_argument("--epochs", type=int, default=1)
    cmd.add_argument("--max-duration-ms", type=float)
    cmd.add_argument("--max-rss-mib", type=float)
    cmd = sub.add_parser("evaluate")
    cmd.add_argument("--version")
    cmd = sub.add_parser("checkpoint")
    cmd.add_argument("--version")
    cmd = sub.add_parser("resume")
    cmd.add_argument("path")
    cmd = sub.add_parser("risk-ranking")
    cmd.add_argument("--build")


def execute(db, args):
    setup(db)
    if args.command == "observe":
        return observe(db, args.kind, args.source, args.payload, args.revision, _loads(args.provenance, {}), args.quality)
    if args.command == "observe-os":
        return observe_os(db, telemetry=args.telemetry, data_root=args.data_root, learn=args.learn)
    if args.command == "situation":
        return situation(db, args.max_age)
    if args.command == "memory":
        return memory(db, args.key, args.value, kind=args.kind, confidence=args.confidence, source=args.source, corrects=args.corrects)
    if args.command == "memory-access":
        return memory_access(db, args.session, args.memory_id, revoke=args.revoke)
    if args.command == "dream":
        return dream(db, args.content, args.trigger, args.status, query=args.query)
    if args.command == "programs":
        return programs(db)
    if args.command == "agents":
        return agents(db)
    if args.command == "health":
        return health(db)
    if args.command == "context-tail":
        return context_tail(db, args.query, args.max_items)
    if args.command == "training-status":
        return training_status(db)
    if args.command == "example":
        return add_example(db, _loads(args.features, {}), _loads(args.target, args.target), args.source)
    if args.command == "train":
        if args.scene:
            import learning
            learning.setup(db)
            return learning.train(db, args.scene)
        return train(db, args.epochs, args.resume_from, max_duration_ms=args.max_duration_ms, max_rss_mib=args.max_rss_mib)
    if args.command == "train-loop":
        return train_loop(db, args.iterations, args.interval, args.epochs, max_duration_ms=args.max_duration_ms, max_rss_mib=args.max_rss_mib)
    if args.command == "evaluate":
        return evaluate(db, args.version)
    if args.command == "checkpoint":
        return checkpoint(db, args.version)
    if args.command == "resume":
        return resume(db, args.path)
    if args.command == "risk-ranking":
        return risk_ranking(db, args.build)
    raise ValueError("Unknown subconscious command: " + args.command)

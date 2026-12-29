"""Confirm the current binding when a station has no fresh work report."""

import ast
import logging
import sqlite3
from station_channel import MAIL_REPORT_TTL, channel_status, observed_time, paired_work_report, station_runtime
from station_archive import waiting_for_review
from pathlib import Path
import time

from agent_access import AgentError
from local_switch import binding_stamp
from native_host import NativeHostObserver, PROBE_TIMEOUT, read_codex_state
from native_wakeup import WakeError
from office_extensions import digest, encode
from service_common import Problem
from station_keepalive import codex_executable


STATUS_REQUEST = "Link 正在核对工位状态。请用本人档案提交随消息到达的回执。"
STATE_TTL = 45
UNCHECKED = object()


def observation_key(seat):
    binding = seat.get("station_binding") or {}
    if (seat.get("membership_state") == "active"
            and seat.get("desired_state") in ("registered", "active")
            and binding.get("native_session_id")):
        return (seat["actor_id"], binding["native_session_id"], binding["version"])
    return None


def fresh_work(runtime, now, *, after=None):
    report = runtime.get("work_report") or {}
    at = observed_time(report.get("at"))
    execution = observed_time(runtime.get("runtime_reported_at"))
    return (runtime.get("bound") and runtime.get("state") in ("running", "waiting_user")
            and at > observed_time(after) and -60 <= now - at <= 180 and -60 <= now - execution <= STATE_TTL
            and paired_work_report(runtime))


def current_work(runtime, presence, now):
    if not presence or presence["state"] not in ("running", "waiting_user"):
        return False
    started = presence.get("turn_started_at")
    report = runtime.get("work_report") or {}
    if presence.get("source") == "station_channel":
        return bool(runtime.get("bound") and paired_work_report(runtime)
                    and -60 <= now - observed_time(report.get("at")) <= MAIL_REPORT_TTL)
    if started:
        return bool(report.get("summary") and started <= observed_time(report.get("at")) <= now
                    and runtime.get("last_reported_state") not in ("paused", "stopped", "idle"))
    return fresh_work(runtime, now)


class StationRecovery:
    def __init__(self, app):
        self.app = app
        self.attempts = {}
        self.last_check = None
        self.next_sample = 0
        self.inbox_probes = app.config.get("station_inbox_probes") is True
        self.recycle_since = {}
        self.executable = codex_executable({"executable": app.config.get("codex_executable")})
        self.native = NativeHostObserver(self.executable, app.stop, interval=15, binding_probe=self.probe_codex)

    def probe_codex(self, actor, native, version):
        office = self.app.office
        with office.lock:
            module = office.module(actor)
        config = None
        if module and module["host"] == "codex":
            file = Path(module["entry"]).with_name("binding.py")
            if file.is_file():
                statement, = ast.parse(file.read_bytes()).body
                config = ast.literal_eval(statement.value)
                binding = config["binding"]
                if (binding["actor_id"], binding["native_session_id"], binding["binding_version"]) != (actor, native, version):
                    raise WakeError("native_binding_configuration_changed")
        return read_codex_state(self.executable, native, connection_config=config, include_turn=True)

    @staticmethod
    def is_codex(identity):
        return (identity or {}).get("host") == "codex"

    @staticmethod
    def report_status(runtime):
        return {"source": "agent_report", "state": runtime["state"], "at": runtime["runtime_reported_at"]}

    @staticmethod
    def bound_report(runtime, now):
        # Only an explicit report and its own state, accepted together. A
        # later receipt, host state or new session must not reuse its ETA.
        report = runtime.get("work_report") or {}
        at = observed_time(report.get("at"))
        if (runtime.get("session_state") not in ("connected", "expired")
                or runtime.get("last_reported_state") not in ("running", "waiting_user", "idle", "paused")
                or not paired_work_report(runtime) or at > now + 60):
            return None
        return channel_status(runtime, now)

    @staticmethod
    def current_transport(seat, runtime, native, now):
        """A valid lease can contradict loss of contact, never prove execution."""
        observed = observed_time(runtime.get("observed_at"))
        lease = observed_time(runtime.get("lease_until"))
        return (runtime.get("bound") is True and runtime.get("session_state") == "connected"
                and not any(obj.get("binding_invalid") for obj in (seat, runtime))
                and not runtime.get("stale") and runtime.get("seat_id") == seat["id"]
                and runtime.get("native_session_id") == native
                and 0 < observed <= now + 60 and lease > now)

    def status(self, seat, runtime):
        key = observation_key(seat)
        if not key:
            return None
        now = time.time()
        if seat.get("channel"):
            return channel_status(runtime, now)
        if self.is_codex(seat.get("identity")):
            probe = self.native.observe(key[1], key[0], key[2])
            if not probe or probe["state"] in ("checking", "stale", "unknown"):
                reason = (probe or {}).get("reason")
                if (reason == "native_identity_mismatch" or seat.get("binding_invalid")
                        or runtime.get("binding_invalid") or
                        runtime.get("seat_id") not in (None, seat["id"]) or
                        runtime.get("native_session_id") not in (None, key[1])):
                    return {**(probe or {}), "source": "native_host", "state": "stale",
                            "binding_invalid": True}
                # A listener outage cannot confirm that a previous turn is still
                # the last one. Keep explicit stops and a fresh paired work report.
                if (reason == "codex_window_listener_unavailable"
                        and runtime.get("last_reported_state") == "idle"
                        and runtime.get("session_state") in ("connected", "expired")
                        and observed_time(runtime.get("runtime_reported_at")) < observed_time(probe.get("at"))):
                    return {"source": "station_channel", "at": probe["at"],
                            "state": "deferred" if runtime.get("session_state") == "connected" else "expired",
                            "reason": reason}
                # An obsolete wake adapter is not the current station. Never
                # use its route. Check the current transport independently.
                if reason == "native_binding_configuration_changed":
                    if runtime.get("seat_id") == seat["id"] and runtime.get("native_session_id") == key[1]:
                        confirmed = self.bound_report(runtime, now)
                        if confirmed:
                            return confirmed
                    return {**probe, "binding_invalid": True}
                # A failed read has no execution timestamp of its own. Reuse
                # the bounded inbox rules, including expiry and checkpoints.
                confirmed = self.bound_report(runtime, now)
                if confirmed:
                    return confirmed
                if fresh_work(runtime, now, after=(probe or {}).get("at")):
                    return self.report_status(runtime)
                # A window may be between callbacks or available only on demand.
                # A timeout is about observation, not a transport disconnect.
                # Preserve a new checkpoint, but never infer "running" from
                # listening, the lease, a planned ticket, or a previous turn.
                if self.current_transport(seat, runtime, key[1], now):
                    activity = runtime.get("task_activity") or {}
                    changed = observed_time(activity.get("at"))
                    if observed_time(runtime.get("runtime_reported_at")) < changed <= now + 60:
                        return channel_status(runtime, now)
                    return {"source": "station_channel", "state": "deferred",
                            "at": runtime["observed_at"], "reason": "execution_unconfirmed"}
            return probe
        if not self.inbox_probes:
            # A missing adapter is not permission to inject a turn into its host.
            checked, mismatch = station_runtime(seat, runtime)
            if mismatch or seat.get("binding_invalid"):
                return {"source": "station_channel", "state": "stale", "binding_invalid": True}
            return channel_status(checked, now)
        attempt = self.attempts.get(key, UNCHECKED)
        if attempt is UNCHECKED:
            return {"source": "station_inbox", "state": "checking"}
        if fresh_work(runtime, now, after=(attempt or {}).get("at")):
            return self.report_status(runtime)
        if attempt:
            received = attempt.get("received")
            if received and now - received <= STATE_TTL:
                return {"source": "station_inbox", "state": "idle", "at": received}
            if now - attempt["at"] >= PROBE_TIMEOUT:
                return {"source": "station_inbox", "state": "stale", "at": attempt["at"]}
        return {"source": "station_inbox", "state": "checking"}

    def run(self):
        while not self.app.stop.is_set():
            try:
                self.check_stations()
                self.last_check = time.time()
            except (Problem, AgentError, sqlite3.Error, OSError, ValueError) as error:
                logging.getLogger(__name__).warning("Station recovery tick failed (%s)", type(error).__name__)
            self.app.stop.wait(5)

    def check_stations(self):
        seats = self.app.registry()["seats"]
        runtimes = self.app.agent_access.runtimes()
        switch = self.app.office.switch
        identities = switch.station_identities()
        channels = switch.channels()
        switch.overlay_task_activity(runtimes)
        current = set()
        for seat in seats:
            if self.app.stop.is_set():
                return
            key = observation_key(seat)
            if not key:
                continue
            if key in channels:
                continue
            current.add(key)
            if self.is_codex(identities.get(key[0])):
                self.native.observe(key[1], key[0], key[2])
                continue
            if not self.inbox_probes:
                continue
            runtime = runtimes.get(key[0], {}).get("runtime", {})
            if runtime.get("seat_id") != seat["id"] or runtime.get("native_session_id") != key[1]:
                runtime = {}
            if key not in self.attempts:
                self.attempts[key] = switch.last_station_probe(*key)
            attempt = self.attempts[key]
            if fresh_work(runtime, time.time(), after=(attempt or {}).get("at")):
                if attempt and not attempt.get("renewed"):
                    self.attempts[key] = {**attempt, "renewed": True}
                continue
            if attempt and not attempt.get("received") and attempt.get("id"):
                with self.app.office.lock:
                    row = self.app.office.read("deliveries/" + attempt["id"] + ".json", {})
                if row.get("state") == "acknowledged":
                    attempt = self.attempts[key] = {**attempt, "received": row["acknowledged"]}
            now = time.time()
            if (not attempt or not attempt.get("id") and now - attempt["at"] > STATE_TTL
                    or attempt.get("received") and (attempt.get("renewed") or now - attempt["received"] > STATE_TTL)):
                self.attempts[key] = self.request_status(seat, key)
        for key in self.attempts.keys() - current:
            self.attempts.pop(key, None)
        if time.monotonic() >= self.next_sample:
            self.next_sample = time.monotonic()+30
            self.sample(seats,runtimes,identities,channels)

    def sample(self, seats, runtimes, identities, channels):
        from project_board import observe
        from shared_office import project_folder
        projects = {}
        pending = {}
        now = time.time()
        for seat in seats:
            key = observation_key(seat)
            actor = seat.get("actor_id")
            runtime, mismatch = station_runtime(seat,runtimes.get(actor,{}).get("runtime",{}))
            evidence = None
            if key:
                evidence = self.status({**seat,"identity":identities.get(actor),"channel":channels.get(key)},runtime)
                projects.setdefault(seat["project"],[]).append({"actor_id":actor,"runtime_state":evidence["state"]})
            if (seat.get("project") == "os" and seat["id"].startswith("ext-seat-")
                    and seat.get("membership_state") in ("active","standby") and not mismatch
                    and seat.get("desired_state") not in ("removed","retired","archived")
                    and waiting_for_review({**seat,"runtime":runtime,"presence":evidence})):
                pending[seat["id"]] = self.recycle_since.get(seat["id"], now)
        # Only an in-memory sort key. Roster reads always recheck current leases and duties.
        self.recycle_since = pending
        if projects:
            recent = self.app.office.switch.canvas_deliveries()
            for project, group in projects.items():
                try:
                    folder = project_folder(self.app.office.shared_root,project)
                    observe(folder,group,recent["deliveries"],recent["as_of"])
                except (Problem, AgentError, sqlite3.Error, OSError, ValueError):
                    continue  # Observations must never block status recovery.

    def request_status(self, seat, key):
        binding = binding_stamp(seat["station_binding"])
        at = time.time()
        request_id = "recover-" + digest(encode([*key, at]))
        try:
            reply = self.app.office.send(
                {"actor_id": "owner", "project": seat["project"]}, binding_stamp({}),
                {"request_id": request_id, "target": key[0], "body": STATUS_REQUEST, "priority": "normal"}, False,
                expected_target=binding, registered_only=True, status_check=True,
            )
            return {"id": reply["id"], "at": reply["created"]}
        except Problem:
            return {"at": at}

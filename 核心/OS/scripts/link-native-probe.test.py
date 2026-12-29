"""Offline native presence probes. No executable, real binding, listener or service is started."""
from pathlib import Path
import sys
import threading
import time
import unittest
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[1] / "Program" / "official" / "link" / "product"
sys.path[:0] = [str(ROOT / name) for name in ("office/service", "office/scripts", "runtime")]
import codex_window
from native_host import NativeHostObserver, read_codex_state
from native_wakeup import WakeError


class NativeProbes(unittest.TestCase):
    native = "fixture-thread-01"

    def host(self, *, kind="active", status=None, turns=None, identity=None, include_turn=True, archived=False):
        thread = {"id": identity or self.native, "status": status if status is not None else {"type": kind}}
        if archived:
            thread["path"] = "sample/archived_sessions/fixture"
        proxy = Mock()
        proxy.call.side_effect = [{"thread":thread}, turns if turns is not None else {"data":[]}]
        self.addCleanup(proxy.close.assert_called_once_with)
        self.proxy = proxy
        return read_codex_state(str(Path(__file__).resolve()), self.native, connection=lambda *a, **k: proxy,
                                include_turn=include_turn)

    def cycle(self, probe, *, observer=None, actor="worker"):
        # Step one real queue iteration synchronously, including the binding/cache checks.
        if observer is None:
            observer = NativeHostObserver(None, threading.Event(), binding_probe=probe)
            observer.worker = object()
        observer.binding_probe = probe
        self.assertEqual(observer.observe(self.native, actor, 1)["state"], "checking")
        with patch.object(observer.stop, "is_set", side_effect=[False, False, True]):
            observer._run()
        self.assertFalse(observer.pending)
        self.assertEqual(observer.queue.unfinished_tasks, 0)
        return observer.observe(self.native, actor, 1), observer

    def test_live_window_knows_reachability_only(self):
        cfg = dict(binding={"native_session_id":self.native}, window_directory="synthetic-window")
        no_proxy = Mock(side_effect=AssertionError("A callback never opens the daemon"))
        def probe(*args):
            return read_codex_state(None, self.native, no_proxy, connection_config=cfg, include_turn=True)
        with patch.object(codex_window, "live", return_value=True):
            result, _ = self.cycle(probe)
        self.assertEqual(result["state"], "unknown")
        self.assertEqual(result["reason"], "codex_window_execution_unobserved")
        self.assertNotIn("turn_started_at", result)
        with patch.object(codex_window, "live", return_value=False):
            missing, _ = self.cycle(probe)
        self.assertEqual(missing["state"], "stale")
        self.assertEqual(missing["reason"], "codex_window_listener_unavailable")
        no_proxy.assert_not_called()

    def test_long_active_turn_uses_most_recent_turn_start(self):
        start = time.time() - 7200
        row = self.host(turns={"data":[{"status":"inProgress", "startedAt":start}]})
        self.assertEqual((row["state"], row["turn_started_at"]), ("running", start))
        self.assertEqual([c.args for c in self.proxy.call.call_args_list], [
            ("thread/read", {"threadId":self.native, "includeTurns":False}),
            ("thread/turns/list", {"threadId":self.native, "limit":1, "itemsView":"notLoaded"}),
        ])

    def test_unavailable_optional_metadata_keeps_confirmed_activity_only(self):
        for error in (WakeError("native_timeout"), WakeError("native_rpc_rejected"), OSError("fixture"),
                      {"data":"invalid"}, {"data":[None]}, {"missing":[]}):
            with self.subTest(error=repr(error)):
                result, _ = self.cycle(lambda *a: self.host(turns=error))
                self.assertEqual(result["state"], "running")
                self.assertEqual(result["reason"], "native_turn_metadata_unavailable")
                self.assertNotIn("turn_started_at", result)

    def test_invalid_start_time_is_not_used_as_work_evidence(self):
        for start in (-1, True, float("nan"), time.time()+86400):
            result = self.host(turns={"data":[{"status":"inProgress", "startedAt":start}]})
            self.assertEqual(result["state"], "running")
            self.assertNotIn("turn_started_at", result)

    def test_dead_listener_cannot_confirm_an_old_finish(self):
        from station_recovery import StationRecovery
        recovery = StationRecovery.__new__(StationRecovery)
        now = time.time()
        seat = dict(id="desk", actor_id="lead", membership_state="active", desired_state="active",
                    identity={"host":"codex"}, station_binding={"native_session_id": self.native, "version":1})
        runtime = dict(bound=True, seat_id="desk", native_session_id=self.native, session_state="connected",
                       runtime_reported_at=now-4, work_report={"at":now-4,"summary":"task"}, last_reported_state="idle")
        recovery.native = Mock()
        recovery.native.observe.return_value = {"state":"stale", "reason":"codex_window_listener_unavailable","at":now}
        self.assertEqual(recovery.status(seat, runtime)["state"], "deferred")
        runtime["last_reported_state"] = "running"
        self.assertEqual(recovery.status(seat, runtime)["state"], "running")
        runtime["last_reported_state"] = "idle"
        recovery.native.observe.return_value = {"state":"unknown","reason":"codex_window_execution_unobserved","at":now}
        self.assertEqual(recovery.status(seat, runtime)["state"], "idle")

    def test_not_loaded_never_promoted_to_running(self):
        for turns, expected in (({"data":[{"status":"inProgress", "startedAt":1000}]}, "stale"),
                                (WakeError("native_timeout"), "stale"), ({"data":[{"status":"completed"}]}, "idle")):
            result, _ = self.cycle(lambda *a: self.host(kind="notLoaded", turns=turns))
            self.assertEqual(result["state"], expected)

    def test_mismatch_archive_and_wait_flags_still_take_precedence(self):
        for params, state in ((dict(identity="different"),"stale"), (dict(archived=True),"offline"),
                              (dict(status={"type":"active","activeFlags":["waitingOnApproval"]}),"waiting_user")):
            result, _ = self.cycle(lambda *a: self.host(**params))
            self.assertEqual(result["state"], state)
            self.assertEqual(self.proxy.call.call_count, 1)
        result, _ = self.cycle(lambda *a: self.host(turns=WakeError("native_identity_mismatch")))
        self.assertEqual((result["state"], result["reason"]), ("stale", "native_identity_mismatch"))

    def test_bad_probe_does_not_break_the_next_binding(self):
        for probe in (lambda *a: self.host(status="bad"), Mock(side_effect=AttributeError("fixture")),
                      Mock(side_effect=IndexError("fixture")), Mock(return_value=None)):
            bad, observer = self.cycle(probe)
            self.assertEqual(bad["state"], "stale")
            good, _ = self.cycle(lambda *a: self.host(include_turn=False), observer=observer, actor="next")
            self.assertEqual(good["state"], "running")
            self.assertEqual(self.proxy.call.call_count, 1)


if __name__ == "__main__":
    unittest.main()

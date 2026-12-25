"""Offline: the transport, the task report and the native observer are independent."""
from pathlib import Path
import sys
import unittest
from types import SimpleNamespace as NS
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1] / "Program/official/link/product"
sys.path[:0] = [str(ROOT / n) for n in ("office/service", "office/scripts", "runtime")]
from station_recovery import StationRecovery, current_work
from shared_office import public_presence
from project_board import facts


class Continuity(unittest.TestCase):
    def setUp(self):
        self.now = 1800000000
        self.seat = dict(actor_id="member", id="seat", identity={"host":"codex"},
                         station_binding=dict(native_session_id="native", version=2),
                         membership_state="active", desired_state="registered")
        self.runtime = dict(bound=True, state="unknown", last_reported_state="unknown",
                            observed_at=self.now-11, runtime_reported_at=self.now-11,
                            lease_until=self.now+79, session_state="connected", stale=False,
                            seat_id="seat", native_session_id="native")
        self.recovery = StationRecovery.__new__(StationRecovery)

    def observe(self, state="stale", reason="codex_window_listener_unavailable"):
        probe = dict(state=state, source="native_host", at=self.now-10, reason=reason)
        self.recovery.native = NS(observe=lambda *args:probe)
        with patch("station_recovery.time.time", return_value=self.now):
            return self.recovery.status(self.seat, self.runtime)

    def test_connected_sample_without_work_stays_reachable_no_busy_or_eta(self):
        for probe, reason in [("stale","codex_window_listener_unavailable"),
                              ("unknown","codex_window_execution_unobserved"),
                              ("stale","native_probe_timeout"), ("checking",None)]:
            with self.subTest(reason=reason):
                state = self.observe(probe, reason)
                self.assertEqual((state["source"],state["state"]), ("station_channel","deferred"))
                self.assertEqual(state["at"], self.now-11)
                self.assertFalse(current_work(self.runtime, state, self.now))
                row = public_presence({"presence":state, "runtime":self.runtime, "connected":True})
                self.assertTrue(row["connected"])
                self.assertIsNone(row["expected_until"])
                self.assertEqual(row["runtime_state"], "deferred")
                self.assertNotIn("native_session_id", row)

    def test_connection_alone_never_recovers_a_stale_observation(self):
        for changed in [dict(bound=False), dict(stale=True), dict(session_state="expired"),
                        dict(session_state="revoked"), dict(session_state="disconnected"),
                        dict(observed_at=self.now+61), dict(lease_until=self.now),
                        dict(lease_until=None), dict(observed_at=0)]:
            with self.subTest(changed=changed),patch.dict(self.runtime,changed):
                self.assertNotIn(self.observe()["state"], ("running","deferred"))

    def test_native_mismatch_persists_across_the_public_projection(self):
        for changed,reason in [({}, "native_identity_mismatch"),
                               ({},"native_binding_configuration_changed"),
                               (dict(native_session_id="old"),"native_probe_timeout"),
                               (dict(seat_id="other"),"native_probe_timeout")]:
            with self.subTest(changed=changed),patch.dict(self.runtime,changed):
                obs = self.observe(reason=reason)
                self.assertTrue(obs["binding_invalid"])
                public = public_presence(dict(runtime=self.runtime,presence=obs,connected=True))
                self.assertTrue(public["binding_invalid"])
                self.assertTrue(facts(dict(actor_id="a",name="Test",**public))["binding_invalid"])

    def test_proven_native_states_do_not_fall_back_to_transport(self):
        for state in ("running", "idle", "offline", "error", "waiting_user"):
            observed = self.observe(state, None)
            self.assertEqual(observed["state"],state)
            self.assertEqual(observed["source"],"native_host")

    def test_report_expires_independently_of_transport_and_window(self):
        self.runtime.update(last_reported_state="running", state="running",
                            work_report=dict(summary="actual work", at=self.now-11))
        obs = self.observe()
        self.assertEqual(obs["state"],"running")
        self.assertTrue(current_work(self.runtime,obs,self.now))
        self.runtime["work_report"]["at"] = self.runtime["runtime_reported_at"] = self.now-240
        obs = self.observe()
        self.assertEqual(obs["state"],"deferred")
        self.assertFalse(current_work(self.runtime,obs,self.now))
        self.runtime.update(last_reported_state="idle",state="idle",runtime_reported_at=self.now-4)
        self.assertEqual(self.observe()["state"],"deferred")
        self.runtime["work_report"]["at"] = self.now-4
        self.assertEqual(self.observe()["state"],"idle")

    def test_confirmed_pause_is_preserved(self):
        self.runtime["task_activity"] = {"at":self.now-2, "checkpoint":"paused"}
        self.assertEqual(self.observe()["state"],"paused")


if __name__ == "__main__":
    unittest.main()


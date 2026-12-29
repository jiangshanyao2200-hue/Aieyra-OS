"""Offline invariants for the original Codex window only."""
import importlib
import os
from pathlib import Path
import sys
import tempfile
import time
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "scripts"), str(ROOT / "service"), str(ROOT.parent / "runtime")]
cb = importlib.import_module("codex-window")


# AI-CHAIN: link.adapter -> link.channel | 核实原窗口补测只发新自检且保留本人签收 | link | link.channel
class Recovery(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.native = "thread-1"
        cb.window.write(self.root / "listening", {"thread":self.native,"at":time.time()})
        self.guide = {"station_channels":{"window_protocol":True}}
        binding = {"actor_id":"agent", "native_session_id":self.native, "binding_version":5}
        route = {"transport":"native", "window_directory":str(self.root), "binding":binding}
        self.station = Mock(p={"actor_id":"agent","seat_id":"seat","host":"codex","native_status_connection":route})
        self.station.require_live_binding.return_value = {"id":"seat","station_binding":{"version":5}}
        self.own = {"actor_id":"agent","id":"seat","native_session_id":self.native,"connected":True,
                    "inbound":"degraded","receive_reason":"office_native_acceptance_unconfirmed",
                    "communication":"on_demand"}
        self.station.client.call.return_value = {"stations":[self.own]}
        self.probe = self.enterContext(patch.object(cb.cli.station_mail, "self_test", return_value={"receipt":"accepted"}))

    def ticket(self):
        return cb.recovery_ticket(self.station, self.root, self.native)

    def check(self, key):
        return cb.recheck(self.station, self.root, self.native, key, self.guide)["result"]

    def test_early_listener_before_first_join(self):
        args = SimpleNamespace(action="listen", seconds=15, project="os")
        with (patch.dict(os.environ, CODEX_THREAD_ID=self.native),
              patch.object(cb.cli, "discover", return_value=(None, {"office_id":"local"}, {})),
              patch.object(cb.cli, "existing_profile", return_value=self.root/"missing.json"),
              patch.object(cb.window, "listen", return_value=None)):
            self.assertEqual(cb.run(args), {"thread":self.native, "id":None})

    def test_one_time_recovery_cooldown_and_no_original_replay(self):
        key = self.ticket()
        self.assertRegex(key, r"^[0-9a-f]{64}$")
        self.assertIsNone(self.ticket())
        self.assertEqual(self.check("0"*64), "skipped")
        self.assertEqual(self.check(key), "requested")
        self.assertEqual(self.check(key), "skipped")
        self.probe.assert_called_once_with(self.station, self.native, self.guide, request_id="restore-" + key[:40])
        self.station.client.call.assert_called_once_with("office/awareness")

    def test_late_read_requires_a_fresh_native_check(self):
        self.own.update(inbound="acknowledged", receive_reason=None)
        self.assertEqual(self.check(self.ticket()), "requested")
        self.probe.assert_called_once()

    def test_no_probe_for_other_routes_and_unconfirmed_ownership(self):
        for change in ({"connected":False}, {"communication":"realtime"}, {"channel":"manual"},
                       {"binding_invalid":True}, {"inbound":"presented"}, {"receive_reason":"owner_disabled"},
                       {"native_session_id":"other"}, {"id":"different"}, {"actor_id":"other"}):
            with self.subTest(change=change), patch.dict(self.own, change):
                self.assertEqual(self.check(self.ticket()), "skipped")
                (self.root / "last-window-check").unlink()
        self.probe.assert_not_called()

    def test_expired_or_changed_binding_cannot_request_recovery(self):
        self.assertIsNone(cb.recovery_ticket(self.station, self.root, "other-thread"))
        key = self.ticket()
        marker = self.root / "last-window-check"
        past = time.time()-32
        os.utime(marker, (past,past))
        self.assertEqual(self.check(key), "skipped")
        self.station.require_live_binding.return_value["station_binding"]["version"] += 1
        with self.assertRaisesRegex(ValueError, "window_binding_changed"):
            self.check(self.ticket())
        self.probe.assert_not_called()

    def test_no_listener_no_probe(self):
        key = self.ticket()
        (self.root / "listening").unlink()
        self.assertEqual(self.check(key), "skipped")
        self.station.require_live_binding.assert_not_called()
        self.probe.assert_not_called()

"""Offline checks for the isolated peer client. No office or desktop is launched."""

import importlib
import json
from pathlib import Path
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

bridge = importlib.import_module("link-peer")
Error = bridge.cli.Error


class DesktopScope(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix="aieyra-agent-sandbox-")
        self.addCleanup(temp.cleanup)
        self.scratch = Path(temp.name).resolve()
        self.folder = self.scratch / "aieyra-foreground-123456"
        self.root = self.folder / "Programs/Link Office"
        (self.root / "runtime").mkdir(parents=True)
        (self.folder / "Project").mkdir()
        (self.folder / "settings.json").touch()
        self.identity = {"runtime_id": "a" * 32, "office_id": "b" * 32}
        self.info = dict(scratch=str(self.scratch), root=str(self.root),
                         origin="http://127.0.0.1:51044", **self.identity)
        self.record = dict(port=51044, runtime_id=self.identity["runtime_id"], state="ready")
        self.guide = dict(origin=self.info["origin"], port=self.record["port"],
                          station_profile_dir=str(self.root / "agents/stations"),
                          projects=[dict(id="os", root=str(self.folder / "Project"))])
        self.write()

    def write(self, **changes):
        (self.scratch / "agent-session.json").write_text(json.dumps({**self.info, **changes}), encoding="utf8")
        (self.root / "runtime/office.json").write_text(json.dumps(self.record), encoding="utf8")

    def test_only_the_named_desktop_office(self):
        with patch.object(bridge.cli, "discover", return_value=(self.record, self.identity, self.guide)) as discover:
            self.assertEqual(bridge.session(self.scratch)[1:], (self.root, self.folder / "Project", 51044))
            discover.assert_called_once_with(False, profile=self.root)
            for field in ("office_id", "runtime_id"):
                with self.subTest(field=field), self.assertRaisesRegex(Error, "office_identity_mismatch"):
                    discover.return_value = (self.record, {**self.identity, field: "c" * 32}, self.guide)
                    bridge.session(self.scratch)
            discover.return_value = (self.record, self.identity, self.guide)
            self.guide["projects"][0]["root"] = str(self.scratch)
            with self.assertRaisesRegex(Error, "office_identity_mismatch"):
                bridge.session(self.scratch)

    def test_foreign_paths_origins_and_stale_instances_fail_before_discovery(self):
        with patch.object(bridge.cli, "discover") as discover:
            with self.assertRaisesRegex(Error, "isolated_desktop_required"):
                bridge.session(self.folder)
            for changes in (dict(root=str(self.scratch)), dict(scratch=str(self.folder)),
                            dict(origin="http://localhost:51044"), dict(origin="http://127.0.0.1:51044/"),
                            dict(origin="https://example.invalid"), dict(runtime_id="4" * 32)):
                self.write(**changes)
                with self.subTest(changes=changes), self.assertRaises(Error):
                    bridge.session(self.scratch)
            self.record["port"] = 17936
            self.write(origin="http://127.0.0.1:17936")
            with self.assertRaisesRegex(Error, "isolated_origin_required"):
                bridge.session(self.scratch)
            discover.assert_not_called()

    def test_wrong_credential_location_rejected_before_opening_station(self):
        folder = self.root / "agents/stations"
        folder.mkdir(parents=True)
        profile = folder / ("bridge-link-" + self.info["runtime_id"] + ".json")
        profile.write_text(json.dumps(dict(project="os", host="generic", lease=False,
                                          root=str(self.folder / "Project"),
                                          config_file=str(self.scratch / "other.json"))), encoding="utf8")
        with patch.object(bridge.cli, "discover", return_value=(self.record, self.identity, self.guide)), \
                patch.object(bridge.cli.station_cli, "Station") as station:
            with self.assertRaisesRegex(Error, "station_profile_mismatch"):
                bridge.Peer(self.scratch, "link")
            station.assert_not_called()


class PeerProtocol(unittest.TestCase):
    def setUp(self):
        self.peer = peer = bridge.Peer.__new__(bridge.Peer)
        peer.data = dict(runtime_id="f" * 32, office_id="e" * 32, origin="http://127.0.0.1:51044")
        peer.peer, peer.actor, peer.seat = "link", "a-link", "s-link"
        peer.native = peer.identity(peer.peer)
        self.seats = [dict(id="s-" + p, actor_id="a-" + p, project="os", name=name,
                           ownership="external", membership_state="active",
                           station_binding=dict(native_session_id=peer.identity(p)),
                           presence=dict(state="running"), runtime=dict(work_report=dict(summary="测试已开始")))
                      for p, name in bridge.NAMES.items()]
        self.seats.append(dict(id="unrelated", name="other"))
        self.fixed = []
        canvas = patch.object(bridge.cli, "get", return_value=dict(**peer.data, seats=self.seats,
                                                                   permanent_stations=self.fixed))
        canvas.start()
        self.addCleanup(canvas.stop)
        self.item = dict(source="a-root", target=peer.actor, state="awaiting_read",
                         id="1" * 64, request_id="trial")
        self.receipt = dict(id=self.item["id"], native_session_id=peer.native, challenge="private")
        self.packet = dict(id=self.item["id"], source=self.item["source"], body="核对真实工位", receipt=self.receipt)

    def test_observation_only_exposes_bound_participants(self):
        result = self.peer.observe()
        self.assertEqual(result["count"], 3)
        self.assertNotIn("native_session_id", str(result))
        self.assertNotIn("unrelated", str(result))
        self.seats[1]["actor_id"] = "replaced"
        with self.assertRaisesRegex(Error, "own_seat_unconfirmed"):
            self.peer.observe()

    def test_foreign_or_unread_mail_cannot_be_acknowledged(self):
        for changes, error in (({}, "read_before_acknowledging"),
                               (dict(source="third"), "no_pending_peer_delivery"),
                               (dict(target="a-center"), "no_pending_peer_delivery")):
            self.peer.call = Mock(return_value=dict(messages=[{**self.item, **changes}]))
            with self.subTest(changes=changes), self.assertRaisesRegex(Error, error):
                self.peer.inbox(self.item["id"], acknowledge=True)
            self.peer.call.assert_called_once_with("receive", native_session_id=self.peer.native)

    def test_a_fixed_duty_cannot_be_a_peer(self):
        self.fixed.append(dict(id="center", actor="a-center"))
        with self.assertRaisesRegex(Error, "station_identity_mismatch"):
            self.peer.observe()

    def test_read_and_ack_are_distinct_and_receipt_is_not_exported(self):
        key = self.item["id"]
        self.peer.call = Mock(side_effect=[dict(messages=[self.item]), self.packet])
        read = self.peer.inbox(key)
        self.assertEqual(read["body"], self.packet["body"])
        self.assertNotIn("private", str(read))
        self.assertEqual([c.args[0] for c in self.peer.call.call_args_list], ["receive", "receive"])
        self.peer.call = Mock(side_effect=[dict(messages=[dict(self.item, state="presented")]), self.packet,
                                          dict(self.item, state="acknowledged")])
        self.assertEqual(self.peer.inbox(key, acknowledge=True), {"id": key, "state": "acknowledged"})
        self.peer.call.assert_called_with("ack", **self.receipt)

    def test_self_test_will_not_sign_another_message(self):
        self.peer.call = Mock(side_effect=[dict(inbound="station_inbox", communication="on_demand",
                                                receipt="awaiting_read", first_send="accepted",
                                                delivery_id=self.item["id"]), self.packet])
        with self.assertRaisesRegex(Error, "unexpected_inbox_item"):
            self.peer.join()
        self.assertEqual(self.peer.call.call_count, 2)

    def test_rejoin_does_not_repeat_a_receipt(self):
        self.peer.call = Mock(return_value=dict(inbound="station_inbox", communication="on_demand",
                                               receipt="acknowledged", first_send="accepted"))
        self.assertEqual(self.peer.join()["state"], "connected")
        self.peer.call.assert_called_once_with("self-test", host="generic", client="api", receive_mode="manual")

    def test_wait_reopens_only_its_own_expired_transport(self):
        peer = self.peer
        peer.station = Mock()
        peer.station.require_live_binding.return_value = dict(session_id="new-session")
        peer.call = Mock(side_effect=[Error("agent_session_expired"), dict(messages=[self.item]), self.packet])
        with patch.object(bridge.cli.station_mail, "resume_expired", return_value=True) as resume:
            self.assertEqual(peer.inbox(self.item["id"], wait=1)["body"], self.packet["body"])
            resume.assert_called_once_with(peer.station, peer.native)
            self.assertEqual(peer.sid, "new-session")

    def test_send_and_follow_reference_the_same_delivery(self):
        message = dict(self.item, source=self.peer.actor, target="a-center", delivery_mode="station_inbox")
        ref = "DM-" + message["id"]
        self.peer.call = Mock(side_effect=[message, dict(reference=ref, sender=message["source"],
                                                         recipient=message["target"], state="inbox")])
        result = self.peer.send(SimpleNamespace(to="center", request_id="trial", text="确认", action_required=True))
        self.assertEqual(result["id"], message["id"])
        self.peer.call.assert_called_with("board", action="follow", ref=ref, step="request", proof=None)
        self.assertNotIn("body", result)


if __name__ == "__main__":
    unittest.main()

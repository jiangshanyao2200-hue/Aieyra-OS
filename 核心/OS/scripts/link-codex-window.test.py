"""Offline Codex callback and CLI checks. Use disposable stations and a temporary mailbox."""
# AI-CHAIN: hub.replays -> link.channel | 隔离收件、过期恢复与本人签收，不连接真实窗口 | link | link.channel
from concurrent.futures import ThreadPoolExecutor
from contextlib import ExitStack, redirect_stdout
import importlib
import importlib.util
from io import StringIO
import json
import os
from pathlib import Path
import sys
import time
from types import SimpleNamespace as NS
import unittest
from unittest.mock import Mock, patch

spec = importlib.util.spec_from_file_location("lease", Path(__file__).with_name("link-lease.test.py"))
lease = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lease)
cli, adapter = lease.cli, lease.adapter
callback = importlib.import_module("codex-window")
import codex_window as window
import native_host
import office_codex
from native_wakeup import WakeError


class Window(unittest.TestCase):
    native = "native-worker"

    def setUp(self):
        # Use real Station, AgentAccess, LocalSwitch and OfficeExtensions from the
        # lease tests. Only path discovery, native I/O and other services are replaced.
        self.fixture = lease.CodexLease()
        self.addCleanup(self.fixture.doCleanups)
        self.fixture.setUp()
        station = self.worker = self.fixture.worker
        self.profile = station.path = self.fixture.root / "worker.json"
        station.root = self.fixture.root
        self.profile.write_text(json.dumps(station.p), encoding="utf8")
        station.client.url = "http://127.0.0.1:1"
        original = station.client.call
        def exchange(route, *args, **kwargs):
            if route == "office/awareness":
                return {"stations": []}
            return original(route, *args, **kwargs)
        station.client.call = exchange
        self.guide = dict(origin=station.client.url, projects=[dict(id="os", root=str(station.root))],
                          station_channels={"window_protocol": True}, station_inbox=True, join_command="link")
        self.health = {"office_id": "fixture"}
        stack = ExitStack()
        self.addCleanup(stack.close)
        stack.enter_context(patch.dict(os.environ, {"CODEX_THREAD_ID": self.native, "CODEX_HOME": str(station.root)}))
        stack.enter_context(patch.object(cli, "discover", return_value=({}, self.health, self.guide)))
        stack.enter_context(patch.object(cli, "existing_profile", return_value=self.profile))
        stack.enter_context(patch.object(cli.station_cli, "Station", return_value=station))
        stack.enter_context(patch.object(adapter, "station_at", return_value=station))
        stack.enter_context(patch.object(cli, "get", side_effect=AssertionError("no network")))
        stack.enter_context(patch.object(cli, "inbox_mentions", return_value={"status": "available", "items": []}))
        stack.enter_context(patch.object(cli, "shared_view", side_effect=ValueError("no project ledger")))
        self.proxy = Mock(side_effect=AssertionError("no second native transport"))
        for module in (cli, adapter):
            stack.enter_context(patch.object(module, "CodexConnection", self.proxy))
        self.root = window.directory(self.profile, self.native)
        self.root.mkdir(parents=True)
        self.binding = dict(actor_id="worker", native_session_id=self.native,
                            binding_version=station.seat()["station_binding"]["version"])
        self.config = dict(binding=self.binding, window_directory=str(self.root))

    def listening(self, age=0, thread=None):
        window.write(self.root / "listening", {"thread": thread or self.native, "at": time.time() - age})

    def action(self, name, key=None):
        return callback.run(NS(action=name, id=key, project="os", seconds=2))

    def expire_again(self):
        with self.fixture.db as db:
            db.execute("UPDATE agent_sessions SET lease_until=0 WHERE actor_id='worker' AND state='connected'")
        self.assertEqual(self.worker.seat()["transport_state"], "expired")

    def deliver(self, packet):
        request = dict(packet, protocol=office_codex.PROTOCOL, operation="deliver")
        return office_codex.deliver(request, self.config, self.proxy)

    def window_message(self, response="accepted"):
        self.fixture.expire(verified=True)
        self.listening()
        replies = []
        def invoke(module, operation, packet):
            self.assertEqual(operation, "deliver")
            with ThreadPoolExecutor(max_workers=1) as pool:
                result = pool.submit(self.deliver, packet)
                claim = self.action("listen")
                self.assertEqual(claim, {"thread": self.native, "id": packet["id"]})
                self.action(response, claim["id"])
                replies.append(result.result(timeout=3))
                return replies[-1]
        self.fixture.office.invoke.side_effect = invoke
        sent = self.fixture.send()
        self.assertEqual([r["accepted"] for r in replies], [response == "accepted"])
        return sent

    def test_window_acceptance_is_not_a_read_or_an_ack(self):
        sent = self.window_message()
        self.assertEqual(sent["state"], "accepted")
        key = sent["id"]
        with self.assertRaisesRegex(ValueError, "read_before_ack"):
            self.action("ack", key)
        self.assertIsNone(self.worker.seat()["session_id"])
        message = self.action("read", key)
        self.assertEqual(message, {"id": key, "source": "sender", "body": "message"})
        self.assertEqual(self.fixture.send()["state"], "accepted")
        self.assertEqual(self.action("ack", key), {"state": "acknowledged", "id": key})
        self.assertEqual(self.fixture.send()["state"], "acknowledged")
        self.assertFalse((self.root / (key + ".read")).exists())
        self.fixture.office.invoke.assert_called_once()
        self.proxy.assert_not_called()

    def test_only_owner_ack_not_callback_acceptance_counts_as_contact(self):
        key = self.window_message()["id"]
        self.assertTrue(self.fixture.resume())
        self.worker.p["lease"] = True
        self.worker.start_lease = Mock()
        marker = self.worker.state_dir / (self.worker.state()["session_id"] + ".active")
        os.utime(marker, (1000, 1000))
        self.action("read", key)
        self.assertEqual(marker.stat().st_mtime, 1000)
        self.assertEqual(self.action("ack", key), {"id":key, "state":"acknowledged"})
        self.worker.start_lease.assert_called_once()
        self.assertGreater(marker.stat().st_mtime, 1000)
        self.assertIsNone(self.fixture.access.runtimes()["worker"]["runtime"]["runtime_reported_at"])

    def test_adapter_direct_and_routed_mail_count_only_new_peer_deliveries(self):
        self.fixture.sender.client.call("office/self-test",
            dict(session_id=self.fixture.sender.state()["session_id"], host="codex"))
        self.worker.p["lease"] = True
        self.worker.start_lease = Mock()
        body = self.fixture.root / "body.txt"
        body.write_text("new", encoding="utf8")
        for action, target in (("send","sender"), ("send-many",["sender"])):
            with self.subTest(action=action):
                args = NS(profile=self.profile, action=action, body_file=body, request_id="test-"+action,
                          target=target, priority="normal")
                self.worker.start_lease.reset_mock()
                self.assertIs(adapter.run(args)["replayed"], False)
                self.assertIs(adapter.run(args)["replayed"], True)
                self.worker.start_lease.assert_called_once()
        self.worker.start_lease.reset_mock()
        args.target = ["not-in-project"]
        args.request_id = "no-peer"
        result = adapter.run(args)
        self.assertEqual(result["items"][0]["state"], "failed")
        self.worker.start_lease.assert_not_called()

    def test_unconfirmed_ack_keeps_the_read_receipt(self):
        key = self.window_message()["id"]
        self.action("read", key)
        original = self.worker.client.call
        def lost(route, *args, **kwargs):
            if route == "office/ack":
                return {"state": "acknowledged", "id": "other"}
            return original(route, *args, **kwargs)
        with patch.object(self.worker.client, "call", side_effect=lost):
            with self.assertRaisesRegex(ValueError, "window_ack_unconfirmed"):
                self.action("ack", key)
        self.assertTrue((self.root / (key + ".read")).exists())
        self.assertEqual(self.action("ack", key)["state"], "acknowledged")

    def test_rejected_or_lost_window_preserves_one_inbox_original(self):
        sent = self.window_message("rejected")
        self.assertEqual((sent["state"], sent["delivery_mode"]), ("awaiting_read", "station_inbox"))
        self.assertFalse((self.root / (sent["id"] + ".claimed")).exists())
        self.assertEqual(self.fixture.send()["id"], sent["id"])
        self.fixture.office.invoke.assert_called_once()

    def test_listener_times_out_without_submitting_to_the_native_daemon(self):
        self.fixture.expire(verified=True)
        self.listening()
        self.fixture.office.invoke.side_effect = lambda module, op, packet: self.deliver(packet)
        with patch.object(window, "MAX_WAIT", 0.025):
            sent = self.fixture.send()
        self.assertEqual(sent["state"], "awaiting_read")
        self.assertFalse(list(self.root.glob("*.pending")))
        self.proxy.assert_not_called()
        received = adapter.run(NS(action="receive", profile=self.profile, delivery_id=sent["id"]))
        self.assertEqual((received["body"], received["receipt"]["id"]), ("message", sent["id"]))
        self.expire_again()
        path = self.fixture.root / "receipt.json"
        path.write_text(json.dumps(received["receipt"]), encoding="utf8")
        args = NS(action="ack", profile=self.profile, receipt_file=path, resume=True)
        with patch.dict(os.environ, {"CODEX_THREAD_ID": "other"}):
            with self.assertRaisesRegex(ValueError, "join_own_current_native_first"):
                adapter.run(args)
        self.assertEqual(adapter.run(args)["state"], "acknowledged")
        self.fixture.office.invoke.assert_called_once()

    def test_binding_exchange_prevents_reading_or_signing_a_stale_envelope(self):
        key = self.window_message()["id"]
        with self.fixture.db as db:
            db.execute("UPDATE agent_station_bindings SET version=version+1 WHERE actor_id='worker'")
        with self.assertRaisesRegex(ValueError, "window_delivery_mismatch"):
            self.action("read", key)
        with self.fixture.db as db:
            db.execute("UPDATE agent_station_bindings SET native_session_id='other' WHERE actor_id='worker'")
        with self.assertRaisesRegex(ValueError, "window_binding_changed"):
            self.action("ack", key)
        self.assertIsNone(self.worker.seat()["session_id"])

    def test_old_adapter_configuration_cannot_redirect_a_packet(self):
        self.listening()
        for field, value in (("native_session_id", "other"), ("actor_id", "different"), ("binding_version", 8)):
            target = dict(self.binding, **{field: value})
            with self.subTest(field=field), self.assertRaisesRegex(WakeError, "native_binding_configuration_changed"):
                self.deliver({"target": target})
        self.proxy.assert_not_called()
        self.assertFalse(list(self.root.glob("*.pending")))

    def test_wrong_listener_or_unrelated_receipt_cannot_receive_the_envelope(self):
        self.listening(thread="other")
        key = "a" * 64
        receipt = dict(id=key, challenge="test", native_session_id=self.native)
        packet = dict(id=key, receipt=receipt, source="sender", body="text", target=self.binding)
        self.assertFalse(self.deliver(packet)["accepted"])
        self.listening()
        for changed in ({"id": "b" * 64}, {"native_session_id": "other"}):
            with self.subTest(changed=changed), self.assertRaisesRegex(WakeError, "office_receipt_invalid"):
                self.deliver(dict(packet, receipt=dict(receipt, **changed)))
        self.assertFalse(list(self.root.glob("*.pending")))
        self.proxy.assert_not_called()

    def test_old_acceptance_cannot_confirm_another_attempt_with_the_same_id(self):
        self.listening()
        key = "a" * 64
        stale = self.root / (key + ".accepted")
        receipt = dict(id=key, challenge="new", native_session_id=self.native)
        packet = dict(id=key, receipt=receipt, source="sender", body="new", target=self.binding)
        for previous in ({}, {"attempt": "0" * 32}):
            with self.subTest(previous=previous), patch.object(window, "MAX_WAIT", 0.025):
                window.write(stale, previous)
                self.assertFalse(self.deliver(packet)["accepted"])
                self.assertFalse(stale.exists())
                self.assertFalse((self.root / (key + ".pending")).exists())
        self.proxy.assert_not_called()

    def test_expired_claim_cannot_write_a_late_acceptance(self):
        key = self.window_message()["id"]
        claim = self.root / (key + ".claimed")
        old = time.time() - window.MAX_WAIT - 1
        os.utime(claim, (old, old))
        with self.assertRaisesRegex(ValueError, "window_callback_expired"):
            self.action("accepted", key)
        self.assertFalse((self.root / (key + ".accepted")).exists())
        self.assertEqual(self.action("read", key)["body"], "message")
        self.assertEqual(self.action("ack", key)["state"], "acknowledged")

    def test_observing_a_callback_never_claims_an_executing_turn(self):
        def observe():
            return native_host.read_codex_state(None, self.native, self.proxy, connection_config=self.config)
        self.listening()
        self.assertEqual(observe()["state"], "unknown")
        for age, thread in ((10, self.native), (-5, self.native), (0, "other")):
            self.listening(age, thread)
            with self.assertRaisesRegex(WakeError, "codex_window_listener_unavailable"):
                observe()
            with self.assertRaisesRegex(ValueError, "codex_window_listener_required"):
                adapter.probe(self.config)
        self.proxy.assert_not_called()

    def command(self, *args):
        out = StringIO()
        with redirect_stdout(out), patch.object(sys, "argv", ["link-office.py", *args, "--full"]):
            code = cli.main()
        self.assertEqual(code, 0, out.getvalue())
        return json.loads(out.getvalue())

    def test_cli_inbox_ack_and_send_restore_only_the_owner(self):
        self.fixture.expire(verified=True)
        sent = self.fixture.send("normal")
        out = StringIO()
        with patch.dict(os.environ, {"CODEX_THREAD_ID": "other"}), redirect_stdout(out), patch.object(
                sys, "argv", ["link-office.py", "inbox", "--read-next", "1", "--native-session-id", self.native]):
            self.assertEqual(cli.main(), 1)
        self.assertEqual(json.loads(out.getvalue())["error"], "join_own_current_native_first")
        self.assertIsNone(self.worker.seat()["session_id"])
        result = self.command("inbox", "--read-next", "1")
        self.assertTrue(result["resumed_after_expiry"])
        message = result["messages"][0]
        self.assertEqual((message["body"], message["id"]), ("message", sent["id"]))
        self.assertNotEqual(self.fixture.send("normal")["state"], "acknowledged")
        receipt = self.fixture.root / "receipt.json"
        receipt.write_text(json.dumps(message["receipt"]), encoding="utf8")
        self.expire_again()
        signed = self.command("inbox", "--ack", str(receipt))
        self.assertTrue(signed["resumed_after_expiry"])
        self.assertEqual(signed["deliveries"][0]["state"], "acknowledged")
        self.expire_again()
        reply = self.command("send", "--to", "sender", "--text", "received", "--request-id", "reply",
                             "--priority", "normal")
        self.assertTrue(reply["resumed_after_expiry"])
        self.assertEqual((reply["source"], reply["target"]), ("worker", "sender"))

    def test_window_rejoin_preserves_the_original_work_report_and_timestamp(self):
        sid = self.worker.state()["session_id"]
        for state, flags in (("running", []), ("paused", ["--codex-window"])):
            with self.subTest(state=state):
                self.listening()
                adapter.report_work(self.worker, sid, state, "synthetic", None, "prior-" + state,
                                    ttl=1800 if state == "running" else None)
                before = self.fixture.access.runtimes()["worker"]["runtime"]
                args = cli.command_parser().parse_args(["join", *flags])
                with patch.object(cli, "codex_binary", return_value="unused"), patch.object(
                        adapter, "run"), patch.object(cli.station_mail, "self_test"), patch.object(
                        self.worker.client, "call", wraps=self.worker.client.call) as call:
                    cli.connect(args, {}, self.health, self.guide)
                beats = [c.args[1] for c in call.call_args_list if c.args[0] == "heartbeat"]
                self.assertEqual(len(beats), 1)
                self.assertNotIn("runtime_state", beats[0])
                after = self.fixture.access.runtimes()["worker"]["runtime"]
                self.assertTrue(after["bound"])
                for key in ("last_reported_state", "runtime_reported_at", "work_report"):
                    self.assertEqual(after[key], before[key])
        self.proxy.assert_not_called()

    def test_window_first_join_renews_transport_without_reporting_execution(self):
        # Exercise create_station and ensure against the disposable local office.
        # Replace only bootstrap I/O and reuse the fixture's enrolled test actor.
        self.expire_again()
        profile = self.fixture.root / "fresh.json"
        root = window.directory(profile, self.native)
        root.mkdir(parents=True)
        window.write(root / "listening", {"thread": self.native, "at": time.time()})
        def enroll(name, project, output, **kwargs):
            self.assertTrue(output.is_relative_to(self.fixture.root))
            output.write_text("{}", encoding="utf8")
            return {"state":"ready", "credential":{"actor_id":"worker", "project":project}}
        args = cli.command_parser().parse_args(["join", "--codex-window"])
        with patch.object(cli, "existing_profile", return_value=profile), patch.object(
                cli, "codex_binary", return_value="unused"), patch.object(adapter, "run"), patch.object(
                cli.station_mail, "self_test"), patch.object(cli.station_cli.ENROLL, "enroll", side_effect=enroll), patch.object(
                cli.station_cli.CLIENT, "AgentClient", return_value=self.worker.client), patch.object(
                self.worker.client, "call", wraps=self.worker.client.call) as call:
            cli.connect(args, {"port":1}, self.health, self.guide)
        self.assertTrue(profile.is_file())
        beats = [c.args[1] for c in call.call_args_list if c.args[0] == "heartbeat"]
        self.assertEqual(len(beats), 1)
        self.assertNotIn("runtime_state", beats[0])
        runtime = self.fixture.access.runtimes()["worker"]["runtime"]
        self.assertTrue(runtime["bound"])
        self.assertIsNone(runtime["last_reported_state"])
        self.proxy.assert_not_called()

    def test_native_join_still_uses_confirmed_execution_state(self):
        for kind, expected in (("active", "running"), ("idle", "idle")):
            with self.subTest(kind=kind):
                args = cli.command_parser().parse_args(["join"])
                native = Mock()
                native.call.side_effect = [
                    {"thread":{"id":self.native, "status":{"type":kind}}},
                    {"data":[{"id":"turn", "status":"inProgress" if kind == "active" else "completed"}]},
                ]
                with patch.object(cli, "codex_binary", return_value="unused"), patch.object(
                        cli, "connection_options", return_value=("unused", [], {})), patch.object(
                        cli, "CodexConnection", return_value=native), patch.object(adapter, "run"), patch.object(
                        cli.station_mail, "self_test"):
                    cli.connect(args, {}, self.health, self.guide)
                self.assertEqual(self.fixture.access.runtimes()["worker"]["runtime"]["last_reported_state"], expected)
                native.close.assert_called_once()

    def test_join_requires_live_owner_callback_and_checks_saved_configuration(self):
        args = cli.command_parser().parse_args(["join", "--codex-window"])
        with self.assertRaises(cli.Error) as error:
            cli.connect(args, {}, self.health, self.guide)
        self.assertEqual(error.exception.code, "codex_window_listener_required")
        self.listening()
        original = self.worker.client.call
        directory = self.fixture.root / "adapters" / "worker"
        def call(route, *args, **kwargs):
            if route == "office/guide":
                return {"adapter_directory": str(directory)}
            if route == "office/reload":
                return {"host": "codex"}
            return original(route, *args, **kwargs)
        with patch.object(self.worker.client, "call", side_effect=call), patch.object(
                cli, "codex_binary", return_value=str(self.fixture.root / "unused.exe")):
            _, installed = cli.connect(args, {}, self.health, self.guide)
            self.assertEqual(installed, "installed")
            manifest = json.loads((directory / "manifest.json").read_text("utf8"))
            self.assertIn("codex_window.py", manifest["files"])
            saved = json.loads(self.profile.read_text("utf8"))["native_status_connection"]
            self.assertEqual((saved["binding"], saved["window_directory"]), (self.binding, str(self.root)))
            with self.fixture.db as db:
                db.execute("UPDATE agent_station_bindings SET version=version+1 WHERE actor_id='worker'")
            with self.assertRaisesRegex(ValueError, "adapter_binding_changed_reinstall_and_recheck"):
                adapter.run(NS(profile=self.profile, action="doctor"))
        self.proxy.assert_not_called()


if __name__ == "__main__":
    unittest.main(verbosity=2)

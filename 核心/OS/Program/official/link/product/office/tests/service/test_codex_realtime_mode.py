"""Exercise the public join path with real private adapter files in a temporary office."""
import importlib
import io
import json
import os
from pathlib import Path
import sqlite3
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import MagicMock, patch

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "scripts"), str(ROOT / "service"), str(ROOT.parent / "runtime")]
cli = importlib.import_module("link-office")
from local_switch import LocalSwitch
from native_host import ReadOnlyCodexConnection, read_codex_state
from native_wakeup import CodexConnection, WakeError
from office_extensions import OfficeExtensions

NATIVE = "test-thread-12345"
ACTOR = "agent-test-codex"
BINDING = {"native_session_id":NATIVE, "version":4}


class Join(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.profile = self.root / "my.json"
        self.exe = self.root / "packages/app-server-daemon/current/bin/codex.exe"
        self.exe.parent.mkdir(parents=True)
        self.exe.touch()
        self.directory = self.root / "adapters" / ACTOR
        self.enterContext(patch.dict(os.environ, CODEX_HOME=str(self.root), CODEX_THREAD_ID=NATIVE))
        self.guide = {"origin":"http://127.0.0.1:1", "projects":[{"id":"os","root":str(self.root)}],
                      "adapter_directory":str(self.directory.parent / "<own actor_id>")}
        self.args = SimpleNamespace(duty=None, project="os", host="codex", native_session_id=NATIVE,
                                    repair_adapter=False, codex_window=False, codex=None, engineer=None,
                                    name=None, office_profile=None, aidebug=False)
        self.saved = {"transport":"native", "codex_home":str(self.root), "executable":str(self.exe),
                      "binding":{"actor_id":ACTOR,"native_session_id":NATIVE,"binding_version":4}}
        self.station = MagicMock(root=self.root, path=self.profile, state_dir=self.profile.with_suffix(".state"))
        self.station.state_dir.mkdir()
        self.station.client.url = self.guide["origin"]
        self.station.client.call.side_effect = lambda route,*args: self.guide if route=="office/guide" else {}
        self.station.seat.return_value = {"station_binding":BINDING}
        self.station.state.return_value = {"status":"connected","session_id":"test","native_session_id":NATIVE}
        self.station.ensure.return_value = self.station.state.return_value
        self.enterContext(patch.object(cli,"existing_profile",return_value=self.profile))
        self.enterContext(patch.object(cli.station_cli,"Station",return_value=self.station))
        self.test_channel = self.enterContext(patch.object(cli.station_mail,"self_test",
            return_value={"communication":"on_demand","receipt":"accepted"}))
        self.native = self.enterContext(patch.object(cli,"ReadOnlyCodexConnection")).return_value
        self.enterContext(patch.object(cli.adapter_cli,"CodexConnection",return_value=self.native))
        def read(method, params):
            self.assertEqual(params["threadId"],NATIVE)
            if method=="thread/read":
                self.assertFalse(params["includeTurns"])
                return {"thread":{"id":NATIVE,"status":{"type":"active"}}}
            self.assertEqual(method,"thread/turns/list")
            return {"data":[{"id":"last","status":"inProgress"}]}
        self.native.call.side_effect = read

    def save(self, route):
        self.station.p = {"actor_id":ACTOR,"host":"codex","project":"os"}
        if route is not None:
            self.station.p["native_status_connection"] = route
        self.profile.write_text(json.dumps(self.station.p),encoding="utf8")

    def join(self):
        return cli.connect(self.args,{},{"office_id":"office"},self.guide)[1]

    def test_expired_window_reinstalls_native_then_reuses_without_restarting(self):
        self.save({**self.saved,"window_directory":str(self.root / "gone")})
        self.directory.mkdir(parents=True)
        (self.directory/"binding.py").write_text("CONFIG = "+repr(self.station.p["native_status_connection"]))
        self.assertEqual(self.join(),"reinstalled")
        self.assertEqual(cli.adapter_cli._read_binding_config(self.directory/"binding.py"),self.saved)
        self.assertEqual(json.loads(self.profile.read_text())["native_status_connection"],self.saved)
        self.assertNotIn("codex_window.py",json.loads((self.directory/"manifest.json").read_text())["files"])
        self.assertTrue(self.test_channel.call_args.kwargs["request_id"].startswith("repair-"))
        self.assertEqual(self.args.channel_test["reason"],"window_receipt_pending")
        self.assertEqual(self.native.call.call_count,6)  # preflight, install and doctor
        self.save(self.saved)
        self.assertEqual(self.join(),"reused")

    def test_missing_adapter_directory_is_rebuilt(self):
        self.save(self.saved)
        self.assertEqual(self.join(),"reinstalled")
        self.assertTrue((self.directory / "manifest.json").is_file())
        self.test_channel.assert_called_once()

    def test_missing_profile_route_is_installed_and_rechecked(self):
        self.save(None)
        self.assertEqual(self.join(),"installed")
        self.assertEqual(self.native.call.call_count,6)
        self.assertTrue(self.args.channel_test["adapter_required"])

    def test_explicit_window_requires_a_live_listener(self):
        self.save(self.saved)
        self.args.codex_window=True
        with self.assertRaises(cli.Error) as caught:
            self.join()
        self.assertEqual(caught.exception.code,"codex_window_listener_required")
        self.native.call.assert_not_called()

    def test_writer_refusal_does_not_overwrite_or_send(self):
        self.save({**self.saved,"window_directory":"gone"})
        original=self.profile.read_bytes()
        self.native.call.side_effect=WakeError("thread already has an active writer (codex-tui)")
        with self.assertRaises(cli.Error) as caught:
            self.join()
        self.assertEqual(caught.exception.code,"codex_active_writer")
        self.native.close.assert_called_once()
        self.assertEqual(self.profile.read_bytes(),original)
        self.station.ensure.assert_not_called()
        self.test_channel.assert_not_called()

    def test_standalone_doctor_redacts_writer_refusal_without_rejoining(self):
        self.save(self.saved)
        self.directory.mkdir(parents=True)
        binding = self.directory / "binding.py"
        binding.write_text("CONFIG = " + repr(self.saved), encoding="utf8")
        original = (self.profile.read_bytes(), binding.read_bytes())
        self.native.call.side_effect = WakeError("private thread already has an active writer (codex-tui)")
        with patch.object(sys, "argv", ["agent-adapter.py", "--profile", str(self.profile), "doctor"]), \
                patch.object(sys, "stdout", new_callable=io.StringIO) as output:
            self.assertEqual(cli.adapter_cli.main(), 1)
        self.assertEqual(json.loads(output.getvalue()), {"status":"failed", "code":"codex_active_writer"})
        self.assertEqual((self.profile.read_bytes(), binding.read_bytes()), original)
        self.native.close.assert_called_once()
        self.station.ensure.assert_not_called()
        self.test_channel.assert_not_called()

    def test_another_session_is_not_repaired(self):
        self.save(self.saved)
        self.station.seat.return_value={"station_binding":{"native_session_id":"someone-else"}}
        with self.assertRaises(cli.Error):
            self.join()
        self.native.call.assert_not_called()

    def test_only_reads_and_sanitized_writer_error(self):
        client=object.__new__(ReadOnlyCodexConnection)
        client.sequence=4
        for action in ("thread/resume","turn/start","turn/steer"):
            with self.assertRaisesRegex(WakeError,"native_read_only_probe"):
                client.call(action,{})
        with patch.object(CodexConnection,"receive",return_value={
                "id":4,"error":{"message":"private thread already has an active writer: codex-tui"}}):
            with self.assertRaisesRegex(WakeError,"^codex_active_writer$"):
                client.receive(1)
        self.native.call.side_effect=WakeError("already has an active writer")
        with self.assertRaisesRegex(WakeError,"^codex_active_writer$"):
            read_codex_state(str(self.exe),NATIVE,connection=lambda *a,**k:self.native)

    def test_unloaded_active_tui_is_not_misreported_as_a_confirmed_lock(self):
        client=object.__new__(ReadOnlyCodexConnection)
        thread={"id":NATIVE,"originator":"codex-tui","status":{"type":"notLoaded"}}
        with patch.object(CodexConnection,"call",side_effect=[
                {"thread":thread},{"data":[{"status":"inProgress"}]}]):
            with self.assertRaisesRegex(WakeError,"^codex_tui_writer_unconfirmed$"):
                cli.inspect_thread(client,NATIVE)


class DoctorProbe(unittest.TestCase):
    def setUp(self):
        self.config = {"binding":{"native_session_id":NATIVE}}
        self.options = self.enterContext(patch.object(cli.adapter_cli, "connection_options",
                                                      return_value=("offline", [], {})))
        # Keep the native RPC reader and its request matching, replacing only the transport.
        def offline(client, *args, **kwargs):
            client.sequence, client.timeout = 0, 2
        self.enterContext(patch.object(CodexConnection, "__init__", new=offline))
        self.send = self.enterContext(patch.object(CodexConnection, "send"))
        self.receive = self.enterContext(patch.object(CodexConnection, "receive"))
        self.close = self.enterContext(patch.object(CodexConnection, "close"))

    def test_unloaded_in_progress_is_only_a_tui_hint(self):
        for origin, reason in (("codex-tui", "codex_tui_writer_unconfirmed"),
                               ("Codex Desktop", "native_handoff_or_user_resume_required")):
            with self.subTest(origin=origin):
                self.send.reset_mock()
                self.close.reset_mock()
                thread = {"id":NATIVE, "originator":origin, "status":{"type":"notLoaded"}}
                self.receive.side_effect = [
                    {"id":1, "result":{"thread":thread}},
                    {"id":2, "result":{"data":[{"id":"last", "status":"inProgress"}]}}]
                with self.assertRaisesRegex(WakeError, "^" + reason + "$"):
                    cli.adapter_cli.probe(self.config)
                self.assertEqual([call.args[0] for call in self.send.call_args_list], [
                    {"id":1, "method":"thread/read", "params":{"threadId":NATIVE, "includeTurns":False}},
                    {"id":2, "method":"thread/turns/list",
                     "params":{"threadId":NATIVE, "limit":1, "itemsView":"notLoaded"}}])
                self.close.assert_called_once()

    def test_explicit_writer_error_is_recognized_before_rpc_redaction(self):
        self.receive.return_value = {"id":1, "error":{"message":"private thread already has an active writer"}}
        with self.assertRaisesRegex(WakeError, "^codex_active_writer$"):
            cli.adapter_cli.probe(self.config)
        self.send.assert_called_once()
        self.close.assert_called_once()

    def test_loaded_tui_remains_readable_despite_unrelated_error(self):
        thread = {"id":NATIVE, "originator":"codex-tui", "status":{"type":"active"}}
        self.receive.side_effect = [
            {"id":99, "error":{"message":"other thread already has an active writer"}},
            {"id":1, "result":{"thread":thread}},
            {"id":2, "result":{"data":[{"id":"last", "status":"inProgress"}]}}]
        self.assertEqual(cli.adapter_cli.probe(self.config),
                         {"native_reachable":True, "state":"active", "probe_is_read_only":True})
        self.close.assert_called_once()

    def test_window_probe_does_not_fall_back_to_daemon(self):
        config = {**self.config, "window_directory":"offline"}
        with patch("codex_window.live", side_effect=[True, False]):
            self.assertEqual(cli.adapter_cli.probe(config)["state"], "listening")
            with self.assertRaisesRegex(ValueError, "^codex_window_listener_required$"):
                cli.adapter_cli.probe(config)
        self.options.assert_not_called()
        self.send.assert_not_called()


class Handshake(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.row_factory=sqlite3.Row
        self.db.executescript("""
          CREATE TABLE station_link_test(actor PRIMARY KEY,binding,revision,delivery,state,reason);
          CREATE TABLE station_identity(actor PRIMARY KEY,engineer,host);
          CREATE TABLE station_channels(actor PRIMARY KEY,binding,client,mode);
        """)
        self.switch=object.__new__(LocalSwitch)
        self.switch.db=lambda:self.db
        self.office=self.switch.office=MagicMock()
        self.office.app.local_link=True
        self.office.app.foreground_only=False
        self.office.app.registry.return_value={"seats":[]}
        self.office.module.return_value={"revision":"v1","host":"codex"}
        self.office.send.return_value={"state":"acknowledged","id":"self","reason":None}
        self.records={"verified/"+ACTOR+".json":{"self":"self","revision":"v1","native_session_id":NATIVE,"binding_version":4},
                      "deliveries/self.json":{"source":ACTOR,"target":ACTOR,"state":"acknowledged","delivery_mode":"station_inbox"}}
        self.office.read.side_effect=lambda name,default:self.records.get(name,default)

    def check(self,host="codex"):
        return self.switch.self_test({"actor_id":ACTOR,"project":"os"},BINDING,{"host":host})

    def test_registration_does_not_send_or_replace_receipt(self):
        self.db.execute("INSERT INTO station_link_test VALUES(?,?,?,?,?,?)",
                        (ACTOR,"previous","v1","existing","acknowledged",None))
        result=self.switch.self_test({"actor_id":ACTOR,"project":"os"},BINDING,
                                     {"host":"codex","engineer":"UI","register_only":True})
        self.assertEqual(result["first_send"],"not_requested")
        self.assertEqual(result["communication"],"on_demand")
        self.assertEqual(self.db.execute("SELECT engineer FROM station_identity").fetchone()[0],"UI")
        self.assertEqual(self.db.execute("SELECT delivery FROM station_link_test").fetchone()[0],"existing")
        self.office.send.assert_not_called()

    def test_no_adapter_is_not_an_inbox_success(self):
        self.office.module.return_value=None
        result=self.check()
        self.assertEqual(result["receipt"],"adapter_required")
        self.assertEqual(result["reason"],"adapter_missing_or_invalid")
        self.assertIn("--repair-adapter",result["repair_command"])
        self.office.send.assert_not_called()
        generic=self.check("generic")
        self.assertEqual(generic["communication"],"on_demand")
        self.assertEqual(self.office.send.call_args.kwargs["self_probe"],"inbox")

    def test_inbox_receipt_never_certifies_window(self):
        answer=self.check()
        self.assertTrue(answer["adapter_required"])
        self.assertEqual(answer["reason"],"window_receipt_unverified")
        self.assertEqual(answer["communication"],"on_demand")
        self.records["deliveries/self.json"]["delivery_mode"]="window"
        self.assertEqual(self.check()["communication"],"realtime")
        self.records["verified/"+ACTOR+".json"]["binding_version"]=3
        self.assertTrue(self.check()["adapter_required"])

    def test_failed_delivery_retains_reason(self):
        self.office.send.return_value.update(state="failed",reason="native_rpc_rejected")
        self.assertEqual(self.check()["reason"],"native_rpc_rejected")

    def test_pending_delivery_must_be_read_before_verification(self):
        self.office.send.return_value.update(state="accepted")
        result=self.check()
        self.assertEqual(result["communication"],"on_demand")
        self.assertEqual(result["reason"],"window_receipt_pending")
        self.assertEqual(result["repair_command"],"aieyra-link.cmd inbox --ack -")

    def test_join_guide_uses_the_full_installer(self):
        obj=SimpleNamespace(app=self.office.app,root=ROOT,shared_root=ROOT,origin="")
        obj.app.config={}
        guide=OfficeExtensions.guide(obj)
        self.assertIn("aieyra-link.cmd join",guide["join"])
        self.assertNotIn("create",guide["join"])

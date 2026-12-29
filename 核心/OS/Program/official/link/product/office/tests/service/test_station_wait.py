"""Run the station CLI against an isolated HTTP office and a test-only identity."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import redirect_stderr, redirect_stdout
import importlib
import io
import json
import logging
from pathlib import Path
import sys
import threading
import time
import unittest
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "scripts"), str(ROOT / "service"), str(ROOT.parent / "runtime")]
import test_office_wait as fixture
import station_wait
cli = importlib.import_module("link-office")
AgentClient = cli.station_cli.CLIENT.AgentClient
ACTOR, NATIVE, SESSION = fixture.ACTOR, fixture.NATIVE, fixture.SESSION


def parse(*args):
    return cli.command_parser().parse_args(["wait","--host","agy","--native-session-id",NATIVE,*args])


# AI-CHAIN: link.channel -> link.sharing | 用通用宿主真实命令和 HTTP 回执核实等待不续期、不签收 | link | link.sharing
class StationWait(unittest.TestCase):
    def setUp(self):
        self.seat = {"session_id":SESSION, "station_binding":{"version":2, "native_session_id":NATIVE}}
        self.station = Mock(p={"host":"generic"})
        self.station.require_live_binding.return_value = self.seat

    def test_options_reject_unbounded_or_ambiguous_wait(self):
        for option in (("--timeout","-1"),("--timeout","61"),("--timeout","5.5"),("--timeout","1e2"),
                       ("--events","task,task"),("--events","inbox,"),("--events","all")):
            with self.subTest(option=option), redirect_stderr(io.StringIO()), self.assertRaises(SystemExit):
                parse(*option)
        with self.assertRaisesRegex(ValueError, "turn_hook_requires_zero_timeout"):
            station_wait.wait(self.station, NATIVE, parse("--timeout","1","--hook"))
        self.station.client.call.assert_not_called()

    def test_hook_only_emits_known_categories_and_nonnegative_counts(self):
        self.station.client.call.return_value = {
            "events":["inbox","task","private"], "body":"private",
            "counts":{"inbox":2,"mentions":1,"task":False,"plan":-1,"other":1}}
        data = station_wait.wait(self.station, NATIVE, parse("--hook","--events","inbox"))
        self.assertEqual(data, {"events":["inbox"], "counts":{"inbox":2,"mentions":1}})
        self.station.client.call.assert_called_once_with("office/wait",
            {"session_id":SESSION, "events":["inbox"], "timeout":0})

    def test_binding_checked_again_on_return(self):
        for change in ({"session_id":"another"}, {"station_binding":{"version":3}}):
            self.station.require_live_binding.side_effect = [self.seat, {**self.seat, **change}]
            with self.assertRaisesRegex(ValueError, "wait_station_changed"):
                station_wait.wait(self.station, NATIVE, parse())
        self.assertEqual(self.station.client.call.call_args.args[1]["timeout"], 30)

    def test_files_hook_restricts_watch_to_the_requested_project_paths(self):
        office = fixture.Wait()
        self.addCleanup(office.doCleanups)
        office.setUp()
        server = office.http_server()
        self.station.client = AgentClient({"url":server.origin,"token":fixture.TOKEN})
        office.reserve("peer", "first", paths=["private/a"])
        office.reserve("peer", "second", paths=["private/b"])
        office.reserve("peer", "third", paths=["private/c"])
        result = self.run_cli("agy", "--hook", "--events", "files", "--watch-path", "PRIVATE/a",
                              "--watch-path", "private/b")
        self.assertEqual(result["events"], ["files"])
        self.assertEqual(result["counts"]["conflicts"], 2)
        self.assertEqual(result["counts"]["files"], 2)
        self.assertNotIn("private", json.dumps(result).lower())
        self.assertTrue(all(type(n) is int and n >= 0 for n in result["counts"].values()))
        self.assertEqual(set(result), {"events","counts"})
        office.app.wake_workers.assert_not_called()
        with self.assertRaisesRegex(ValueError, "watch_path_requires_files"):
            station_wait.wait(self.station, NATIVE, parse("--events","task","--watch-path","private/a"))

    def test_only_wait_gets_extra_transport_time(self):
        client = AgentClient({"token":fixture.TOKEN})
        client.timeout = 3
        client.opener = Mock()
        client.opener.open.return_value = io.BytesIO()
        with patch.object(client, "read_response", return_value={}):
            for route,body,expected in (("office/wait",{},35),("office/wait",{"timeout":60},65),
                                         ("office/wait",{"timeout":True},3),("office/receive",{"timeout":60},3)):
                client.opener.open.return_value = io.BytesIO()
                client.call(route, body)
                self.assertEqual(client.opener.open.call_args.kwargs["timeout"], expected)

    def run_cli(self, host, *args):
        output = io.StringIO()
        commands = ["wait","--project","os","--host",host,"--native-session-id",NATIVE,*args]
        guide = {"origin":self.station.client.url, "station_inbox":True}
        with (patch.object(cli,"command_args",return_value=commands),
              patch.object(cli,"discover",return_value=(None, {}, guide)),
              patch.object(cli,"own_profile",return_value=self.station),
              patch.object(cli,"resume_generic_session",side_effect=AssertionError("must not renew")),
              redirect_stdout(output)):
            status = cli.main()
        data = json.loads(output.getvalue())
        self.assertEqual(status, 0, data)
        return data

    def test_cli_real_http_wait_and_turn_hook_never_present_or_sign(self):
        office_case = fixture.Wait()
        self.addCleanup(office_case.doCleanups)
        office_case.setUp()
        server = office_case.http_server()
        self.station.client = AgentClient({"url":server.origin,"token":fixture.TOKEN})
        self.station.client.timeout = 3
        sleeping = threading.Event()
        def watch(seconds, original):
            sleeping.set()
            return original(seconds)
        office = office_case.office
        destination = ({"native_session_id":NATIVE,"version":2}, "test-seat", False)
        with (office_case.on_sleep(watch), ThreadPoolExecutor(1) as pool,
              patch.object(office,"delivery_destination",return_value=destination)):
            future = pool.submit(self.run_cli,"agy","--events","inbox","--timeout","4")
            self.assertTrue(sleeping.wait(2))
            started = time.perf_counter()
            row = office.send({"actor_id":"owner","project":"os"},{"native_session_id":"sender","version":1},
                {"target":ACTOR, "request_id":"test-message", "priority":"normal", "body":"private"}, False)
            data = future.result(timeout=5)
            elapsed = (time.perf_counter() - started)*1000
        logging.getLogger(__name__).info("Office send to AGY CLI return %.3f ms", elapsed)
        self.assertEqual(row["state"], "awaiting_read")
        self.assertEqual(data["events"], ["inbox"])
        self.assertNotIn("private", json.dumps(data))
        for host in ("agy","api","generic","gemini"):
            hook = self.run_cli(host, "--hook")
            self.assertEqual(hook, {"events":["inbox"],"counts":{"inbox":1,"mentions":0,"task":0,"plan":0}})
        with office_case.db() as db:
            self.assertEqual(tuple(db.execute("SELECT pending,presented_at,acknowledged_at FROM office_delivery_index")
                                   .fetchone()), (1, None, None))
            self.assertEqual(db.execute("SELECT count(*) FROM receipts").fetchone()[0], 0)
        self.assertFalse(office.waiters.active)
        office_case.app.wake_workers.assert_not_called()

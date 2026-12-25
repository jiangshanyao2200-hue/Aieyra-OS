"""Offline task writes keep transport alive without manufacturing a work report."""
# AI-CHAIN: hub.replays -> link.channel | 合成工单检查点、报交、自验和自然过期恢复 | link | link.presence
from contextlib import redirect_stdout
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

from coordination_core.hub import Store
from local_hub import LocalClient
from local_switch import LocalSwitch
from shared_office import ProjectContext
from station_channel import channel_status


class TaskActivity(unittest.TestCase):
    """Same local CLI and SQLite ledgers. No worker process or external delivery."""

    def setUp(self):
        self.now = 1800000000
        self.enterContext(patch.object(time, "time", lambda: self.now))
        self.enterContext(patch.dict(os.environ, CODEX_THREAD_ID="native-worker"))
        f = self.fixture = lease.CodexLease()
        self.addCleanup(f.doCleanups)
        f.setUp()
        app = f.office.app
        client = app.hub.client = LocalClient.__new__(LocalClient)
        client.load = lambda name: {"id": name}
        client.os_only = True
        client.store = self.store = Store(f.root / "hub.sqlite")
        self.store.init("fixture")
        with self.store.db() as db:
            db.execute("INSERT INTO registered_projects VALUES('os','Test',?,'fixture',1,?)", (str(f.root), self.now))
            for name in ("sender", "worker"):
                db.execute("INSERT INTO actors(id,name,role,project,token_hash,created) VALUES(?,?,'agent','os',?,?)",
                           (name, name, "fixture-" + name, self.now))
            db.execute("""INSERT INTO tasks(id,project,title,scope,status,owner,assignee,lease_until,created,updated)
                          VALUES('job','os','Test','fixture','doing','worker','worker',?,?,?)""",
                       (self.now + 1800, self.now, self.now))
        app.sync_wake = Mock()
        app.station_notifications = NS(submit=Mock(return_value={"notification": {"id": "notice"}}))
        f.office.switch = LocalSwitch(f.office)
        app.project_context = ProjectContext(app)
        station = self.station = f.worker
        station.client.url = "fixture"
        station.start_lease = Mock()
        station.p["lease"] = True
        self.sid = station.state()["session_id"]
        self.marker = station.state_dir / (self.sid + ".active")
        original = station.client.call

        def exchange(route, value=None, query=None):
            if route == "office/task-checkpoint" and query:
                return f.office.switch.checkpoint("worker", query)
            return original(route, value, query)

        station.client.call = exchange
        self.enterContext(patch.object(lease.cli, "discover", return_value=(None, {}, {"origin": "fixture"})))
        self.enterContext(patch.object(lease.cli, "own_profile", return_value=station))
        lease.adapter.report_work(station, self.sid, "running", "Synthetic work", None, "report-0", ttl=1800)
        self.reported = self.runtime()["runtime_reported_at"]
        self.advance(240)

    def advance(self, seconds):
        # Keep only the transport lease renewed, with no new execution state.
        for n in range(60, seconds, 60):
            self.now += 60
            self.station.client.call("heartbeat", {"session_id": self.sid, "request_id": "tick-" + str(n)})
        self.now += 60
        os.utime(self.marker, (1000, 1000))
        self.station.start_lease.reset_mock()

    def runtime(self):
        return self.fixture.access.runtimes()["worker"]["runtime"]

    def call(self, *args, success=True):
        output = StringIO()
        with patch.object(sys, "argv", ["link-office.py", *args, "--host", "codex"]), redirect_stdout(output):
            status = lease.cli.main()
        result = json.loads(output.getvalue())
        self.assertEqual(status, 0 if success else 1, result.get("error"))
        return result

    checkpoint = ("task-checkpoint", "--task", "job", "--request-id", "cp", "--version", "0",
                  "--state", "ready", "--scope", "test", "--work", "work", "--plan", "plan",
                  "--remaining", "next", "--next-step", "check")
    report = ("task-report", "--task", "job", "--request-id", "done", "--state", "completed",
              "--brief", "tested", "--evidence", "result")
    verify = ("task-verify", "--task", "job", "--request-id", "verify", "--brief", "tested",
              "--completed", "tested", "--remaining", "none", "--evidence", "result")

    def check_write(self, args):
        self.assertIs(self.call(*args).get("replayed"), False)
        self.assertNotEqual(self.marker.stat().st_mtime, 1000)
        self.station.start_lease.assert_called_once()
        runtime = self.runtime()
        self.assertEqual(runtime["runtime_reported_at"], self.reported)
        self.assertEqual(channel_status(runtime, self.now)["state"], "deferred")
        os.utime(self.marker, (1000, 1000))
        self.station.start_lease.reset_mock()
        self.assertIs(self.call(*args).get("replayed"), True)
        error = self.call(*args[:-1], "different", success=False)
        self.assertIn(error["error"], ("office_request_conflict", "idempotency_conflict"))
        self.assertEqual(self.marker.stat().st_mtime, 1000)
        self.station.start_lease.assert_not_called()
        with self.store.db() as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM station_task_activity WHERE session=?",
                                        (self.sid,)).fetchone()[0], 1)

    def test_checkpoint(self):
        self.check_write(self.checkpoint)

    def test_report(self):
        self.check_write(self.report)
        self.fixture.office.app.station_notifications.submit.assert_called_once()

    def test_verify(self):
        # The peer completed the task before this station was asked to verify.
        with self.store.db() as db:
            db.execute("UPDATE tasks SET owner='sender',assignee='sender' WHERE id='job'")
        sender = self.fixture.sender
        sender.ensure("native-sender", coordination_read=False, require_existing_binding=True)
        sender.client.call("office/task-report", dict(id="job", session_id=sender.state()["session_id"],
                           request_id="peer", state="completed", brief="done", completed="done",
                           remaining="none", evidence="test", related_actors=["worker"]))
        self.check_write(self.verify)

    def test_expired_read_is_passive_then_checkpoint_resumes_without_a_turn(self):
        self.now += 219
        self.assertIsNone(self.call("task-checkpoint", "--task", "job")["checkpoint"])
        self.assertEqual(self.runtime()["session_state"], "expired")
        self.station.start_lease.assert_not_called()
        self.check_resume(self.checkpoint)

    def test_expired_report_resumes_without_a_turn(self):
        self.now += 219
        self.check_resume(self.report)

    def check_resume(self, args):
        result = self.call(*args)
        self.assertIs(result.get("resumed_after_expiry"), True)
        self.assertIs(result.get("replayed"), False)
        runtime = self.runtime()
        self.assertEqual(runtime["session_state"], "connected")
        self.assertIsNone(runtime["runtime_reported_at"])
        self.assertIsNone(runtime["work_report"])


if __name__ == "__main__":
    unittest.main(verbosity=2)

"""Temporary local Link office, real SQLite stores and HTTP agent handler."""
from concurrent.futures import ThreadPoolExecutor
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
import json
import logging
from pathlib import Path
import sqlite3
import sys
import tempfile
import threading
import time
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "service"), str(ROOT / "scripts"), str(ROOT.parent / "runtime")]
from agent_access import AgentAccess, digest
from agent_protocol import openapi
from coordination_core.hub import Store
from main import Handler
from office_extensions import OfficeExtensions
import office_wait
import project_board
from os_scope import allows_project_action
from service_common import Problem
from shared_office import project_folder


ACTOR, NATIVE, SESSION = "test-actor", "test-native", "test-session"
TOKEN = "test-only-" * 5
ROUTE = "/api/agent/v1/office/wait"


# AI-CHAIN: link.sharing -> link.canvas | 核实投递提交唤醒、项目变化和客户端断开释放等待 | link | link.sharing
class Wait(unittest.TestCase):
    def setUp(self):
        root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        store = Store(root / "hub.db")
        store.init("test-only")
        client = SimpleNamespace(store=store, local_project=lambda key: key == "example")
        app = self.app = SimpleNamespace(local_link=True, stop=threading.Event(), duty_roster=False,
            hub=SimpleNamespace(client=client), store=Store(root / "control.db"), wake_workers=Mock())
        access = app.agent_access = AgentAccess(app)
        self.seat = {"id":"test-seat", "epoch":9, "actor_id":ACTOR, "ownership":"external", "work_project":"os"}
        access.remote = Mock(side_effect=lambda identity, route: {
            "status":{"actor":{"id":ACTOR, "role":"agent"}}, "registry":{"seats":[self.seat]}}[route])
        self.lease = time.time() + 180
        with app.store.db() as db:
            db.execute("INSERT INTO agent_credentials VALUES('test',?,'identity',?,'Name','os',0,1)",
                       (digest(TOKEN), ACTOR))
            db.execute("INSERT INTO agent_sessions VALUES(?,'test',?,'test-seat',9,?,'connected',1,'idle',1)",
                       (SESSION, ACTOR, self.lease))
            db.execute("INSERT INTO agent_session_native VALUES(?,?)", (SESSION, NATIVE))
            db.execute("INSERT INTO agent_station_bindings VALUES(?,'test-seat',?,2,1)", (ACTOR, NATIVE))
        self.peer = access.authenticate(TOKEN)
        self.office = app.office = OfficeExtensions(app, root / "office_data")
        self.office.shared_root = root / "shared"
        self.db = self.office.switch.db
        with self.db() as db:
            db.execute("INSERT INTO actors(id,name,role,project,token_hash,created) VALUES(?,'a','agent','os','test',1)", (ACTOR,))

    def wait(self, timeout=0, **kwargs):
        return self.office.agent(self.peer, "wait", {"session_id":SESSION, "timeout":timeout, **kwargs})

    def mail(self, key="delivery", *, db=None, **overrides):
        row = dict(id=key, source="owner", target=ACTOR, project="os", created=1, delivery_mode="station_inbox",
                   state="awaiting_read", native_session_id=NATIVE, binding_version=2, priority="normal",
                   message_body="private body", brief="private brief")
        self.office.switch.index_delivery({**row, **overrides}, 123, db=db)

    def http_server(self):
        class ObservedServer(ThreadingHTTPServer):
            def finish_request(self, request, client_address):
                try:
                    super().finish_request(request, client_address)
                finally:
                    # Observe after Handler.do_POST's finally block, not just the HTTP reply.
                    self.finished.set()

        server = self.enterContext(ObservedServer(("127.0.0.1", 0), Handler))
        server.finished = threading.Event()
        server.app = self.app
        server.origin = f"http://127.0.0.1:{server.server_port}"
        worker = threading.Thread(target=server.serve_forever, args=(0.02,))
        worker.start()
        self.addCleanup(worker.join, 2)
        self.addCleanup(server.shutdown)
        self.addCleanup(self.app.stop.set)
        return server

    def http_wait(self, server, timeout):
        server.finished.clear()
        conn = HTTPConnection("127.0.0.1", server.server_port, timeout=4)
        self.addCleanup(conn.close)
        conn.request("POST", ROUTE, json.dumps({"session_id":SESSION,"timeout":timeout,"events":["inbox"]}),
                     {"Content-Type":"application/json", "Authorization":"Bearer " + TOKEN})
        return conn

    def on_sleep(self, callback):
        # Observe the actual per-station event, without patching any of the
        # HTTP server's other threading.Event objects or creating new timers.
        original = threading.Event
        def new_signal():
            signal = original()
            before = signal.wait
            signal.wait = lambda seconds: callback(seconds, before)
            return signal
        return patch.object(office_wait, "Event", side_effect=new_signal)

    def sleeping_http_wait(self, server):
        sleeping = threading.Event()
        def notify(seconds, original):
            sleeping.set()
            return original(seconds)
        with self.on_sleep(notify):
            conn = self.http_wait(server, 10)
            self.assertTrue(sleeping.wait(2), "HTTP wait did not reach its first sleep")
        self.assertIn(ACTOR, self.office.waiters.active)
        return conn

    def test_http_disconnect_releases_slot_and_same_station_can_wait_again(self):
        server = self.http_server()
        conn = self.sleeping_http_wait(server)
        started = time.perf_counter()
        conn.close()
        self.assertTrue(server.finished.wait(2.5), "client disconnected but handler is still waiting")
        elapsed = time.perf_counter() - started
        logging.getLogger(__name__).info("Disconnected client to handler completion %.3f ms", elapsed * 1000)
        self.assertLess(elapsed, 2.5)
        self.assertNotIn(ACTOR, self.office.waiters.active)
        self.app.wake_workers.assert_not_called()
        response = self.http_wait(server, 0).getresponse()
        self.assertEqual(response.status, 200)
        self.assertTrue(json.loads(response.read())["timed_out"])
        self.assertTrue(server.finished.wait(1))
        self.app.wake_workers.assert_not_called()

    def test_http_new_mail_wakes_reader_without_waking_workers(self):
        server = self.http_server()
        with patch.object(office_wait, "POLL_SECONDS", 3):
            conn = self.sleeping_http_wait(server)
            with self.office._delivery_transaction(ACTOR) as db:
                self.mail(db=db, created=time.time())
                db.commit()
                committed = time.perf_counter_ns()
            response = conn.getresponse()
            raw = response.read()
            received = time.perf_counter_ns()
        self.assertLess(received - committed, 2_000_000_000, "wake must precede fallback")
        self.assertEqual(response.status, 200)
        result = json.loads(raw)
        self.assertEqual(result["events"], ["inbox"])
        self.assertEqual(result["counts"]["inbox"], 1)
        self.assertFalse(result["timed_out"])
        logging.getLogger(__name__).info("SQLite inbox commit to complete HTTP response %.3f ms",
                                         (received - committed) / 1_000_000)
        self.assertTrue(server.finished.wait(1))
        self.app.wake_workers.assert_not_called()

    def test_http_route_and_read_only_contract(self):
        self.mail()
        server = self.http_server()

        def call(data, authenticated=True):
            conn = HTTPConnection("127.0.0.1", server.server_port, timeout=3)
            try:
                headers = {"Content-Type":"application/json"}
                if authenticated:
                    headers["Authorization"] = "Bearer " + TOKEN
                conn.request("POST", ROUTE, json.dumps(data), headers)
                response = conn.getresponse()
                return response.status, json.loads(response.read())
            finally:
                conn.close()

        query = {"session_id":SESSION, "timeout":0, "events":["inbox"]}
        self.assertEqual(call(query, False)[0], 401)
        self.assertEqual(call({**query, "session_id":"unknown"})[0], 404)
        self.assertEqual(call({**query, "project":"example"})[0], 400)
        status, result = call(query)
        self.assertEqual(status, 200, result)
        self.assertEqual(set(result), {"events","timed_out","counts","reason"})
        self.assertEqual(result["events"], ["inbox"])
        self.assertEqual(result["counts"], {"inbox":1,"mentions":0,"task":0,"plan":0})
        self.assertFalse(result["timed_out"])
        self.assertNotIn("private", json.dumps(result))
        operation = openapi(local_link=True)["paths"][ROUTE]["post"]
        schema = operation["responses"]["200"]["content"]["application/json"]["schema"]
        self.assertEqual(set(schema["required"]), set(result))
        self.assertEqual(set(schema["properties"]["counts"]["required"]), set(result["counts"]))
        self.assertNotIn(ROUTE, openapi()["paths"])
        self.assertEqual(self.wait()["counts"], result["counts"])
        with self.db() as db:
            self.assertEqual(tuple(db.execute("""SELECT pending,presented_at,acknowledged_at
                FROM office_delivery_index""").fetchone()), (1, None, None))
            self.assertEqual(db.execute("SELECT count(*) FROM receipts").fetchone()[0], 0)
        with self.app.store.db() as db:
            self.assertEqual(db.execute("SELECT lease_until FROM agent_sessions").fetchone()[0], self.lease)

    def test_input_and_project_policy(self):
        for value in ({"timeout":-1}, {"timeout":61}, {"timeout":True}, {"timeout":"0"}, {"timeout":0.1},
                      {"events":"inbox"}, {"events":[]}, {"events":["task","task"]}, {"events":[[]]},
                      {"events":["any"]}, {"native_session_id":NATIVE}, {"ack":True}, {"body":"x"}):
            with self.subTest(value=value), self.assertRaises(Problem) as caught:
                self.wait(**value)
            self.assertEqual(caught.exception.status, 400)
        self.assertTrue(allows_project_action(self.app, "example", "office/wait", {}))
        self.assertFalse(allows_project_action(self.app, "example", "office/wait", {"project":"os"}))
        self.assertFalse(allows_project_action(self.app, "unknown", "office/wait", {}))
        self.seat["work_project"] = "unknown"
        with self.assertRaises(Problem) as caught:
            self.wait()
        self.assertEqual(caught.exception.status, 403)

    def test_only_current_binding_project_and_own_unread_mentions(self):
        for key, changes in (("other", {"target":"other"}), ("foreign", {"project":"other"}),
                             ("old", {"binding_version":1}), ("native", {"native_session_id":"old"}),
                             ("probe", {"check":True}), ("silent", {"priority":"silent"}),
                             ("window", {"state":"accepted"}), ("read", {"state":"acknowledged"})):
            self.mail(key, **changes)
        self.assertTrue(self.wait()["timed_out"])
        with self.db() as db:
            for key, project, sender, who in (
                    ("unread", "coordination", "owner", ACTOR), ("read", "coordination", "owner", ACTOR),
                    ("self", "coordination", ACTOR, ACTOR), ("other", "coordination", "owner", "other"),
                    ("foreign", "other", "owner", ACTOR)):
                db.execute("""INSERT INTO messages(id,sender,project,kind,body,created,mentions)
                    VALUES(?,?,?,'note','private message',1,?)""", (key, sender, project, json.dumps([who])))
            db.execute("INSERT INTO receipts VALUES('read',?,1)", (ACTOR,))
        self.assertTrue(self.wait(events=["task"])["timed_out"])
        result = self.wait()
        self.assertEqual(result["events"], ["inbox"])
        self.assertEqual(result["counts"], {"inbox":0,"mentions":1,"task":0,"plan":0})
        with self.db() as db:
            self.assertEqual(db.execute("SELECT count(*) FROM receipts").fetchone()[0], 1)

    def task(self, key, project="os", assignee=ACTOR, status="doing"):
        with self.db() as db:
            db.execute("""INSERT INTO tasks(id,project,title,scope,status,assignee,created,updated)
                VALUES(?,?,'private task','private scope',?,?,1,1)""", (key, project, status, assignee))

    def reserve(self, actor, request, project="os", **fields):
        folder = project_folder(self.office.shared_root, project)
        view = {"self":actor, "stations":[{"actor_id":actor, "name":"private name"}],
                "leader":{"actor_id":"lead"}}
        with project_board.transaction(folder) as db:
            result = project_board.publish(db, view, {
                "request_id":request, "brief":"private brief", **fields,
                "action":"finish" if "ref" in fields else "begin"})
        return result["event"]["seq"]

    def test_file_hook_uses_own_scopes_and_separates_plans_from_held_ranges(self):
        self.reserve(ACTOR, "own", paths=["Private/Web"])
        self.reserve("other", "irrelevant", paths=["private/website"])
        self.reserve("other", "foreign", project="example", paths=["private/web/file"])
        self.task("planned", assignee="owner", status="planned")
        self.task("held", assignee="owner")
        self.task("own")
        with self.db() as db:
            db.execute("UPDATE tasks SET write_paths=? WHERE id!='own'",
                       (json.dumps(["PRIVATE\\web\\file", "Private/Web/Other"]),))
        result = self.wait()
        self.assertEqual(result["events"], ["files"])
        self.assertEqual(result["counts"]["intersections"], 1)
        self.assertEqual(result["counts"]["conflicts"], 1)
        self.assertEqual(result["counts"]["files"], 2)
        self.assertNotIn("private", json.dumps(result).lower())
        self.assertTrue(self.wait(events=["files"], watch_paths=["private/sibling"])["timed_out"])
        self.assertEqual(self.wait(events=["files"], watch_paths=["private/web/file"])["counts"]["files"], 2)
        self.assertFalse(self.office.waiters.active)

    def test_files_wait_release_then_reclaim_and_no_implicit_cursor_advance(self):
        self.task("mine", status="planned")
        first = self.reserve("old", "acquire", paths=["private scope/file"])
        def swap(*_):
            self.reserve("old", "release", ref=first)
            self.reserve("new", "acquire", paths=["PRIVATE SCOPE"])
        with self.on_sleep(swap):
            wake = self.wait(timeout=2, events=["files"])
        self.assertEqual(wake["events"], ["files"])
        self.assertEqual(wake["counts"]["conflicts"], 1)
        self.assertEqual(wake["counts"]["handoffs"], 1)
        self.assertEqual(wake["counts"]["files"], 2)
        self.assertEqual(self.wait(events=["files"]), wake)
        self.assertEqual(self.wait(events=["files"]), wake)
        folder = project_folder(self.office.shared_root, "os")
        with project_board.transaction(folder) as db:
            self.assertIsNone(db.execute("SELECT * FROM cursors").fetchone())
            offered = project_board.snapshot(db, ACTOR, {})
            project_board.snapshot(db, ACTOR, {"through":offered["next"]})
        result = self.wait(events=["files"])
        self.assertEqual(result["counts"]["handoffs"], 0)
        self.assertEqual(result["counts"]["conflicts"], 1)
        self.assertNotIn("private", json.dumps(result).lower())

    def test_files_wait_includes_transient_claim_between_two_polls(self):
        def brief(*_):
            ref = self.reserve("peer", "claim", paths=["private/web"])
            self.reserve("peer", "return", ref=ref)
        with self.on_sleep(brief):
            wake = self.wait(timeout=2, events=["files"], watch_paths=["private/web/file"])
        self.assertEqual(wake["events"], ["files"])
        self.assertEqual(wake["counts"]["handoffs"], 1)
        self.assertEqual(wake["counts"]["conflicts"], 0)
        self.assertEqual(wake["counts"]["files"], 1)

    def test_file_wait_follows_task_scope_through_release(self):
        self.task("mine", status="planned")
        self.task("peer", assignee="owner")
        def release(*_):
            with self.db() as db:
                db.execute("UPDATE tasks SET status='delivered' WHERE id='peer'")
        with self.on_sleep(release):
            result = self.wait(timeout=2, events=["files"])
        self.assertEqual(result["events"], ["files"])
        self.assertEqual(result["counts"]["handoffs"], 1)
        self.assertEqual(result["counts"]["conflicts"], 0)
        self.assertFalse(self.office.shared_root.exists())

    def test_files_detect_closure_of_own_last_scope_by_lead(self):
        ref = self.reserve(ACTOR, "own", paths=["private/file"])
        with self.on_sleep(lambda *_: self.reserve("lead", "release", ref=ref)):
            result = self.wait(timeout=2)
        self.assertEqual(result["events"], ["files"])
        self.assertEqual(result["counts"]["handoffs"], 1)
        self.assertEqual(result["counts"]["conflicts"], 0)

    def test_file_projection_matches_board_for_wildcards_parents_case_and_siblings(self):
        sample = ["*", "web", "Web", "web/#", "web/a", "web/a/b", "web/a-more",
                  "webb", "Straße", "STRASSE/入口", "src", "src/doc/a", "src/test"]
        for watched in (set(), {"*"}, {"web/a","web/#","web"}, {"src/doc/a","src/test"},
                        {"src", "web", "Straße"}, set(sample[2:])):
            related = office_wait._path_filter(watched)
            for path in sample:
                with self.subTest(watched=watched, path=path):
                    self.assertEqual(related([path]), any(project_board.overlaps(p, path) for p in watched))

    def test_watch_paths_require_valid_local_relative_scopes(self):
        for paths in (None, [], ["a"]*33, ["*"], ["../escape"], ["C:/absolute"], ["/root"], [False]):
            with self.subTest(paths=paths), self.assertRaises(Problem):
                self.wait(events=["files"], watch_paths=paths)
        with self.assertRaises(Problem):
            self.wait(events=["inbox"], watch_paths=["x"])
        self.assertFalse(self.office.waiters.active)
        self.assertFalse(self.office.shared_root.exists())

    def plan(self, version, project="os"):
        path = project_folder(self.office.shared_root, project) / "station-board.sqlite3"
        db = sqlite3.connect(path)
        try:
            with db:
                db.execute("CREATE TABLE IF NOT EXISTS plans(name TEXT,version INTEGER,document TEXT)")
                db.execute("INSERT INTO plans VALUES('A',?,'private plan')", (version,))
        finally:
            db.close()

    def test_pending_tasks_and_changes(self):
        self.task("owned")
        self.task("foreign", "other", status="planned")
        self.task("not mine", assignee="owner", status="planned")
        self.assertTrue(self.wait(events=["task"])["timed_out"])
        def publish(_):
            with self.db() as db:
                db.execute("UPDATE tasks SET version=version+1 WHERE id='owned'")
                db.execute("UPDATE tasks SET version=version+1 WHERE id='foreign'")
        with self.on_sleep(lambda seconds, _: publish(seconds)):
            changed = self.wait(timeout=2, events=["task"])
        self.assertEqual(changed["events"], ["task"])
        self.assertEqual(changed["counts"]["task"], 1)
        self.task("new", status="planned")
        with self.db() as db:
            db.execute("INSERT INTO task_verifiers(task,actor) VALUES('not mine',?)", (ACTOR,))
        self.assertEqual(self.wait()["counts"]["task"], 2)

    def test_plan_is_edge_triggered_including_first_publication(self):
        self.assertTrue(self.wait(events=["plan"])["timed_out"])
        self.assertFalse(self.office.shared_root.exists())
        for version in (1, 2):
            with self.on_sleep(lambda *_: self.plan(version)):
                result = self.wait(timeout=2, events=["plan"])
            self.assertEqual(result["events"], ["plan"])
            self.assertEqual(result["counts"]["plan"], 1)
            self.assertNotIn("private", json.dumps(result))
            self.plan(version, "other")
            self.assertTrue(self.wait(events=["plan"])["timed_out"])

    def test_wait_no_service_lock_new_mail_and_bounded_concurrency(self):
        sleeping = threading.Event()
        def notify(seconds, original):
            sleeping.set()
            return original(seconds)
        with self.on_sleep(notify), ThreadPoolExecutor(1) as pool:
            future = pool.submit(self.wait, 3)
            self.assertTrue(sleeping.wait(1))
            with self.assertRaises(Problem) as caught:
                self.wait()
            self.assertEqual(caught.exception.status, 429)
            self.assertTrue(self.office.lock.acquire(timeout=0.2))
            try:
                self.mail()
            finally:
                self.office.lock.release()
            self.assertEqual(future.result(timeout=2)["events"], ["inbox"])
        self.assertFalse(self.office.waiters.active)
        with patch.object(office_wait, "MAX_WAITERS", 0), self.assertRaises(Problem) as caught:
            self.wait()
        self.assertEqual(caught.exception.status, 429)

    def test_changed_binding_before_release_and_stop(self):
        def change(_):
            self.mail()
            with self.app.store.db() as db:
                db.execute("UPDATE agent_station_bindings SET version=3")
        with self.on_sleep(lambda seconds, _: change(seconds)), self.assertRaises(Problem) as caught:
            self.wait(timeout=2)
        self.assertEqual(caught.exception.code, "office_wait_changed")
        self.assertFalse(self.office.waiters.active)
        self.assertTrue(self.wait()["timed_out"])
        with self.assertRaises(Problem) as caught:
            self.office.agent(self.peer, "wait", {"session_id":SESSION, "timeout":60}, disconnected=lambda: True)
        self.assertEqual(caught.exception.code, "office_wait_interrupted")
        self.app.stop.set()
        with self.assertRaises(Problem) as caught:
            self.wait(timeout=60)
        self.assertEqual(caught.exception.code, "office_wait_interrupted")
        self.assertFalse(self.office.waiters.active)

    def test_idle_timeout_does_not_rescan_unchanged_store(self):
        self.reserve(ACTOR, "own", paths=["private"])
        watcher = Mock(wraps=office_wait._FileWatch(ACTOR, "os", set()))
        with (patch.object(office_wait, "_unread", wraps=office_wait._unread) as scan,
              patch.object(office_wait, "_FileWatch", return_value=watcher)):
            start = time.monotonic()
            result = self.wait(timeout=1)
            self.assertGreaterEqual(time.monotonic() - start, 0.95)
        self.assertTrue(result["timed_out"])
        self.assertEqual(result["events"], [])
        self.assertEqual(scan.call_count, 1)
        watcher.read_tasks.assert_called_once()
        watcher.read_board.assert_called_once()
        self.assertFalse(self.office.waiters.active)

    def test_idle_wait_rechecks_project_and_stops_during_sleep(self):
        def move(_):
            self.seat["work_project"] = "example"
        with patch.object(office_wait, "RECHECK_SECONDS", 0), self.on_sleep(lambda seconds, _: move(seconds)):
            with self.assertRaises(Problem) as caught:
                self.wait(timeout=2)
            self.assertEqual(caught.exception.code, "office_wait_changed")
        sleeping = threading.Event()
        def notify(seconds, original):
            sleeping.set()
            return original(seconds)
        with self.on_sleep(notify), ThreadPoolExecutor(1) as pool:
            future = pool.submit(self.wait, 3)
            try:
                self.assertTrue(sleeping.wait(1))
            finally:
                self.app.stop.set()
            with self.assertRaises(Problem) as caught:
                future.result(timeout=1)
        self.assertEqual(caught.exception.code, "office_wait_interrupted")
        self.assertFalse(self.office.waiters.active)


if __name__ == "__main__":
    unittest.main()

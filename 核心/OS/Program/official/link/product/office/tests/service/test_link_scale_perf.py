"""Link board & canvas. Generated data only. Run with --bench for 50/100/200 stations."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from hashlib import sha256
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from pathlib import Path
from statistics import median
from unittest.mock import patch
import cProfile
import gzip
import json
import os
import pstats
import sys
import tempfile
import threading
import time
import tracemalloc
import unittest

OFFICE = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(OFFICE / "service"), str(OFFICE / "scripts"), str(OFFICE.parent / "runtime")]
from agent_access import digest
from main import Application, Handler
from service_common import Problem


BOARD = "/api/station-board?project=os"
CANVAS = "/api/local-stations?view=canvas"


def fixture_identity(index):
    return sha256(f"temporary-scale-fixture-{index}".encode()).hexdigest()


def seed(app, count, events):
    now = time.time()
    with app.office.switch.db() as db:
        db.execute("BEGIN")
        db.execute("""INSERT INTO registered_hosts(id,name,actor_id,projects_json,max_active,max_seats,version,updated)
                      VALUES('host','Local','owner','["os"]',256,256,1,?)""", (now,))
        db.execute("""INSERT INTO registered_adapters(id,host_id,name,kind,version_label,actions_json,availability,version,observed_at)
                      VALUES('sim','host','Simulator','external','1','[]','ready',1,?)""", (now,))
        for i in range(count):
            a, name = f"dev-{i}", f"开发者 {i}"
            db.execute("INSERT INTO actors(id,name,role,project,token_hash,created) VALUES(?,?,'agent','os',?,?)",
                       (a, name, f"sample-{i}", now))
            db.execute("INSERT INTO local_identities VALUES(?,?)", (a, a))
            db.execute("""INSERT INTO seats(id,name,project,scope,actor_id,host_id,adapter_id,ownership,desired_state,
                       observed_state,version,epoch,created,updated) VALUES(?,?,'os','os',?,'host','sim','external',
                       'active','online',1,1,?,?)""", (f"seat-{i}", name, a, now, now))
            db.execute("""INSERT INTO tasks(id,project,title,scope,owner,status,creator,assignee,created,updated)
                          VALUES(?,'os',?,'src',?,'doing','owner',?,?,?)""", (f"work-{i}", f"检查模块 {i}", a, a, now, now))
        db.executemany("""INSERT INTO events(actor,action,object_id,created,topic,project)
                          VALUES(?,?,?,?,?,'os')""",
                       ((f"dev-{i%count}", "task-claim" if i%31==0 else "task-report",
                         f"work-{i%count}", now-events+i, "task" if i%5==0 else "station") for i in range(events)))
    with app.store.db() as db:
        db.execute("BEGIN")
        for i in range(count):
            a, seat, sid, native = f"dev-{i}", f"seat-{i}", f"session-{i}", f"native-{i}"
            db.execute("INSERT INTO agent_credentials VALUES(?,?,?,?,?,'os',0,?)",
                       (a, digest(fixture_identity(i)), a, a, f"开发者 {i}", now))
            db.execute("INSERT INTO agent_sessions VALUES(?,?,?,?,1,?,'connected',?,'running',?)",
                       (sid,a,a,seat,now+3600,now,now))
            db.execute("INSERT INTO agent_session_native VALUES(?,?)",(sid,native))
            db.execute("INSERT INTO agent_station_bindings VALUES(?,?,?,1,?)",(a,seat,native,now))
            db.execute("""INSERT INTO agent_work_reports(session_id,request_id,summary,task,reported,public_title)
                          VALUES(?,?,?,?,?,?)""",(sid,f"report-{i}",f"检查模块 {i}",f"work-{i}",now,f"核对进展 {i}"))


@contextmanager
def temporary_office(count, events):
    with tempfile.TemporaryDirectory() as directory, patch.dict(os.environ, {
        "AIEYRA_LINK_SHARED_DIR": str(Path(directory)/"shared-projects"),
        "AIEYRA_RESEARCH_LINK_PROJECT": "",
    }):
        root = Path(directory)
        app = Application({"local_projects":[{"id":"os","name":"Sample","root":str(root),"source":""}]},
                          root, local_link=True)
        app.runtime_identity = {"office_id":app.hub.client.office_id,"runtime_id":"scale"}
        seed(app, count, events)
        with ThreadingHTTPServer(("127.0.0.1",0),Handler) as server:
            server.app = app
            server.origin = "http://127.0.0.1:" + str(server.server_port)
            server.canvas_revision = "sample"
            thread = threading.Thread(target=server.serve_forever, args=(0.02,), daemon=True)
            thread.start()
            try:
                yield server
            finally:
                server.shutdown()
                thread.join()
                app.stop.set()


def request(server, path, headers=None, data=None):
    c = HTTPConnection(*server.server_address, timeout=30)
    try:
        c.request("GET" if data is None else "POST", path, body=data, headers=headers or {})
        r = c.getresponse()
        return r.status, r.headers, r.read()
    finally:
        c.close()


def fetch(server, path, headers=None):
    status, _, raw = request(server, path, headers)
    if status != 200:
        raise AssertionError((status, raw[:160]))
    return raw


def post(server, index, action, body):
    data = json.dumps({"session_id":f"session-{index}", **body}, ensure_ascii=False).encode()
    headers = {"Authorization": "Bearer " + fixture_identity(index), "Content-Type": "application/json"}
    status, _, raw = request(server, "/api/agent/v1/" + action, headers, data)
    return status, json.loads(raw)


def report(index, request_id="same-id", **changes):
    return {"request_id": request_id, "runtime_state": "running",
            "work_report": {"summary": f"独立记录 {index}", "public_title": f"当前工作 {index}", **changes}}


def check_concurrent_sessions(server, count):
    # A bounded set of simultaneous HTTP connections against distinct live leases.
    # Request IDs intentionally coincide across actors.
    def submit(index):
        start = time.perf_counter()
        status, answer = post(server, index, "heartbeat", report(index))
        assert status == 200, (index, status, answer.get("code"))
        assert answer["session"]["actor_id"] == f"dev-{index}"
        assert answer["session"]["seat_id"] == f"seat-{index}"
        assert answer["session"]["id"] == f"session-{index}"
        other = (index + 1) % count
        status, answer = post(server, index, "heartbeat", {
            **report(index, "wrong-session"), "session_id": f"session-{other}"})
        assert status == 404 and answer["code"] == "agent_session_missing", (index, status)
        return round((time.perf_counter() - start) * 1000, 2)

    with ThreadPoolExecutor(max_workers=4) as pool:
        timings = sorted(pool.map(submit, range(count)))
    rows = json.loads(fetch(server, CANVAS))["seats"]
    assert len(rows) == count
    for seat in rows:
        index = int(seat["actor_id"].split("-")[-1])
        assert seat["station_binding"]["native_session_id"] == f"native-{index}"
        assert seat["runtime"]["work_report"]["summary"] == f"独立记录 {index}"
    return timings


def concurrent_bench(server, count):
    def read(route):
        start = time.perf_counter()
        view = json.loads(fetch(server, route))
        assert len(view["stations" if route == BOARD else "seats"]) == count
        return round((time.perf_counter() - start) * 1000, 2)

    with ThreadPoolExecutor(max_workers=4) as pool:
        reads = list(pool.map(read, [BOARD, CANVAS] * 4))
    tracemalloc.start()
    try:
        read(BOARD)
        read(CANVAS)
        peak = tracemalloc.get_traced_memory()[1]
        tracemalloc.reset_peak()
        with ThreadPoolExecutor(max_workers=4) as pool:
            list(pool.map(read, [BOARD, CANVAS] * 2))
        parallel_peak = tracemalloc.get_traced_memory()[1]
    finally:
        tracemalloc.stop()
    print(json.dumps(dict(count=count, workers=4, board_ms=reads[::2], canvas_ms=reads[1::2],
                          sequential_python_peak_bytes=peak, parallel_python_peak_bytes=parallel_peak)), flush=True)
    timings = check_concurrent_sessions(server, count)
    print(json.dumps(dict(count=count, workers=4, own_reports=len(timings), foreign_denied=len(timings),
                          pair_median_ms=median(timings), pair_max_ms=max(timings))), flush=True)


def bench(count, events=72000, repeats=3):
    with temporary_office(count,events) as server:
        for route in (BOARD,CANVAS):
            samples=[]
            for i in range(repeats+1):
                start = time.perf_counter()
                raw = fetch(server,route)
                samples.append(round((time.perf_counter()-start)*1000,2))
                view = json.loads(raw)
                assert len(view["stations" if route==BOARD else "seats"])==count
            start = time.perf_counter()
            status, headers, packed = request(server, route, {"Accept-Encoding":"gzip"})
            gzip_ms = round((time.perf_counter()-start)*1000, 2)
            assert status == 200 and headers.get("Content-Encoding") == "gzip"
            assert len(json.loads(gzip.decompress(packed))["stations" if route == BOARD else "seats"]) == count
            print(json.dumps(dict(count=count, events=events, route=route, first=samples[0],
                                  ms=samples[1:], median=median(samples[1:]), bytes=len(raw),
                                  gzip_bytes=len(packed), gzip_ms=gzip_ms, contacts=len(view.get("contacts", [])))),
                  flush=True)
        if "--profile" in sys.argv:
            handler=Handler.__new__(Handler)
            handler.server=server
            with cProfile.Profile() as p:
                handler.project_board(None,{"action":"preview","limit":30},"os")
                handler.canvas_membership(handler.local_stations(overview=True))
            pstats.Stats(p).strip_dirs().sort_stats("cumulative").print_stats(22)
        if "--concurrent" in sys.argv:
            concurrent_bench(server, count)


class ReadProjections(unittest.TestCase):
    def setUp(self):
        self.server = self.enterContext(temporary_office(4, 250))
        self.app = self.server.app
        self.client = self.app.hub.client
        self.handler = Handler.__new__(Handler)
        self.handler.server = self.server

    def test_existing_office_indexes_preserve_history_and_task_times(self):
        from local_hub import LocalClient
        # Simulate a populated office from before the first upgrade, including
        # duplicate claims and events belonging to a different topic or owner.
        with self.client.store.db() as db:
            db.execute("DROP INDEX canvas_task_activity")
            db.execute("DROP INDEX canvas_task_claim")
            db.execute("UPDATE tasks SET created=1")
            db.executemany("INSERT INTO events(actor,action,object_id,created,topic,project) "
                           "VALUES(?,?,'work-1',?,?,'os')", [
                               ("dev-1","task-claim",2,"task"), ("dev-1","task-claim",8,"task"),
                               ("dev-2","task-claim",9,"task"), ("dev-1","task-report",10,"station")])
        before = self.client.canvas_work()
        self.assertEqual(before[2]["dev-1"], 2)
        for _ in range(2):
            upgraded = LocalClient(self.client.store.path.parent, [], os_only=True)
            self.assertEqual(upgraded.office_id, self.client.office_id)
            self.assertEqual(before, upgraded.canvas_work())
        queries = []
        db_open = self.client.store.db

        @contextmanager
        def trace():
            with db_open() as db:
                db.set_trace_callback(queries.append)
                yield db

        with patch.object(self.client.store, "db", trace):
            fast = self.client.canvas_work(include_contacts=False)
        self.assertEqual(fast, (before[0], [], before[2]))
        self.assertFalse(any("FROM canvas_history" in q for q in queries))
        with db_open() as db:
            plans = [row[3] for q in queries if "FROM events" in q
                     for row in db.execute("EXPLAIN QUERY PLAN " + q)]
        for index in ("canvas_task_activity", "canvas_task_claim"):
            self.assertTrue(any("SEARCH e " in line and index in line for line in plans), plans)
        self.assertNotIn("SCAN events", plans)

    def test_only_owner_preview_skips_history(self):
        from shared_office import awareness
        peer = self.app.agent_access.authenticate(fixture_identity(0))
        with patch.object(self.client, "canvas_work", wraps=self.client.canvas_work) as work:
            preview = json.loads(fetch(self.server, BOARD))
            work.assert_called_once_with(include_contacts=False)
            canvas = json.loads(fetch(self.server, CANVAS))
            work.assert_called_with(include_contacts=True)
            self.handler.project_board(peer, {"action":"preview", "limit":30})
            work.assert_called_with(include_contacts=True)
        self.assertEqual({s["actor"] for s in preview["stations"]}, {s["actor_id"] for s in canvas["seats"]})
        # All four stations use src. These six overlaps remain work context,
        # not evidence of any messages or handoffs between the stations.
        self.assertEqual(canvas["contacts"], [])
        with self.client.store.db() as db:
            self.assertEqual(db.execute("SELECT count(*) FROM canvas_history WHERE kind='work'").fetchone()[0], 6)
        self.assertEqual(len(canvas["last_task_start"]), 4)
        full = self.handler.local_stations()
        with patch.object(self.handler, "local_stations", return_value=full):
            expected = self.handler.project_board(None, {"action":"preview","limit":30}, "os")
        self.assertEqual(set(preview), set(expected))
        for key in ("stations","claims","task_claims","plans","development","co_creation_leader","events"):
            self.assertEqual(preview[key], expected[key], key)
        # Remove other reasons to display a peer. Keep one project contact and
        # an unrelated contact from a different project.
        full["tasks"] = []
        full["contacts"] = [dict(source="dev-0", target="dev-1", project="os"),
                            dict(source="dev-0", target="dev-2", project="other")]
        view = awareness(full, peer, self.app.office.shared_root)
        self.assertEqual(view["contacts"], full["contacts"][:1])
        result = self.app.project_context.status(full, peer, {"project":"os"})
        self.assertEqual([s["actor_id"] for s in result["related"]], ["dev-1"])
        self.assertEqual(result["self"]["actor_id"], "dev-0")

    def test_gzip_is_explicit_and_responses_are_fresh(self):
        for path in (BOARD, CANVAS):
            for encoding in ("identity", "gzip;q=0", "gzip;q=0.000, br", "*", "gzip;q=invalid"):
                status, headers, raw = request(self.server, path, {"Accept-Encoding":encoding})
                self.assertEqual(status, 200)
                self.assertIsNone(headers.get("Content-Encoding"))
                self.assertEqual(headers.get("Vary"), "Accept-Encoding")
                self.assertEqual(headers.get("Cache-Control"), "no-store")
                self.assertEqual(int(headers["Content-Length"]), len(raw))
            status, headers, packed = request(self.server, path, {"Accept-Encoding":"br, GZip; q=0.9"})
            self.assertEqual(status, 200)
            self.assertEqual(headers.get("Content-Encoding"), "gzip")
            self.assertEqual(int(headers["Content-Length"]), len(packed))
            self.assertLess(len(packed), len(raw))
            decoded = json.loads(gzip.decompress(packed))
            key = "stations" if path == BOARD else "seats"
            self.assertEqual(decoded[key], json.loads(raw)[key])
        self.assertEqual(post(self.server, 2, "heartbeat", report(2))[0], 200)
        current = json.loads(fetch(self.server, CANVAS))
        changes = {s["actor_id"]:s["runtime"]["work_report"]["summary"] for s in current["seats"]}
        self.assertEqual(changes["dev-2"], "独立记录 2")
        self.assertEqual(changes["dev-3"], "检查模块 3")


class StationWriteTests(unittest.TestCase):
    def setUp(self):
        from office_extensions import StationWrites
        self.now = 1000
        self.writes = StationWrites(clock=lambda: self.now)

    def test_concurrent_report_quota_is_atomic_and_expires(self):
        def attempt(_):
            try:
                self.writes.admit("dev-0", "heartbeat", report(0), 100)
                return 200
            except Problem as error:
                return error.status

        with ThreadPoolExecutor(max_workers=4) as pool:
            results = list(pool.map(attempt, range(45)))
        self.assertEqual(results.count(200), 30)
        self.assertEqual(results.count(429), 15)
        self.writes.admit("dev-1", "heartbeat", report(1), 100)
        self.writes.admit("dev-0", "office/board", {"action":"share"}, 150)
        self.now += self.writes.WINDOW
        self.assertEqual(attempt(None), 200)
        self.assertEqual(len(self.writes.windows), 1)

    def test_bytes_fanout_and_key_bound(self):
        for _ in range(8):
            self.writes.admit("dev-0", "office/board", {"action":"share"}, 32768)
        with self.assertRaises(Problem) as limit:
            self.writes.admit("dev-0", "office/board", {"action":"note"}, 90)
        self.assertEqual(limit.exception.status, 429)
        for _ in range(2):
            self.writes.admit("dev-0", "office/send-many", {"targets":list(range(32))}, 256)
        for action in ("office/send", "center/message"):
            with self.assertRaises(Problem) as limit:
                self.writes.admit("dev-0", action, {}, 90)
            self.assertEqual(limit.exception.status, 429)
        self.writes.MAX_KEYS = 2
        with self.assertRaises(Problem) as full:
            self.writes.admit("dev-1", "office/send", {}, 90)
        self.assertEqual(full.exception.code, "station_write_busy")
        self.now += self.writes.WINDOW
        self.writes.admit("dev-1", "office/send", {}, 90)

    def test_http_limits_leave_heartbeats_reads_and_other_stations_available(self):
        with temporary_office(3, 10) as server:
            server.app.office.writes = self.writes
            self.writes.LIMITS = {"board":(1,32768), "report":(1,32768), "message":(1,32768)}
            actions = [
                ("heartbeat", report(0)),
                ("office/send", dict(request_id="mail", target="dev-2", body="第一行\n第二行", priority="silent")),
                ("office/board", dict(request_id="board", action="share", brief="进展"))]
            for action, body in actions:
                with self.subTest(action=action):
                    self.assertEqual(post(server, 0, action, body)[0], 200)
                    status, error = post(server, 0, action, {**body,"request_id":"second"})
                    self.assertEqual((status,error["code"]), (429,"station_write_rate_limit"))
                    self.assertEqual(post(server, 1, action, body)[0], 200)
            self.assertEqual(post(server, 0, "heartbeat", {"request_id":"alive"})[0], 200)
            self.assertEqual(post(server, 0, "office/board", {"action":"preview"})[0], 200)
            for action in ("office/ack", "office/receive", "office/wait", "receipt", "disconnect"):
                self.writes.admit("dev-0", action, {}, 16)
            board = json.loads(fetch(server, BOARD))
            self.assertEqual(sorted(e["actor"] for e in board["events"]), ["dev-0", "dev-1"])
            self.now += self.writes.WINDOW
            status, replay = post(server, 0, "office/board", actions[2][1])
            self.assertEqual(status, 200)
            self.assertTrue(replay["replayed"])
            self.assertEqual(len(json.loads(fetch(server, BOARD))["events"]), 2)

    def test_titles_paths_and_message_boundaries(self):
        with temporary_office(3, 30) as server:
            for title in (" " * 5, "x" * 121, "前\n后", "前\u202e后", "\x00", ["x"], 2):
                with self.subTest(title=title):
                    status, error = post(server, 0, "heartbeat", report(0, public_title=title))
                    self.assertEqual((status,error["code"]), (400,"invalid_public_title"))
                    self.assertIn("120", error["error"])
            self.assertEqual(post(server, 0, "heartbeat", report(0, public_title="中"*120))[0], 200)
            claim = dict(action="begin", request_id="begin", brief="检查")
            for path in ("/abs", "a/../b", "c:\\temp", "p//q", "a/\u202eb", "a/ b", "a"*501, 14, {}):
                with self.subTest(path=path):
                    status, error = post(server, 0, "office/board", {**claim,"paths":[path]})
                    self.assertEqual((status,error["code"]), (400,"board_path_invalid"))
                    self.assertIn("paths[0]", error["error"])
            status, error = post(server, 0, "office/board", {**claim,"paths":["文"*480]*12})
            self.assertEqual((status,error["code"]), (413,"station_paths_limit"))
            self.assertFalse(json.loads(fetch(server, BOARD))["claims"])
            status, claim_result = post(server, 0, "office/board", {**claim,"paths":["中枢\\UI\\a.py"]})
            self.assertEqual(status, 200)
            self.assertEqual(claim_result["event"]["paths"], ["中枢/UI/a.py"])
            status, error = post(server, 0, "office/send", dict(request_id="big",target="dev-1",body="a"*8001))
            self.assertEqual(error["code"], "office_message_invalid")
            status, error = post(server, 0, "office/send", dict(request_id="big",target="dev-1",body="a"*32768))
            self.assertEqual((status,error["code"]), (413,"body_limit"))
            for paths in (["foo/\u200bbar"], ["./x"], ["a"*241], ["x"]*65):
                with self.assertRaises(Problem):
                    self.writes.admit("dev-0", "office/task-publish", {"write_paths":paths}, 150)
            with self.assertRaisesRegex(Problem, "scope"):
                self.writes.admit("dev-0", "office/task-publish", {"scope":"bad\u202epath"}, 150)
            self.writes.admit("dev-0", "office/task-publish", {"scope":"*","write_paths":["核心/OS"]}, 150)

    def test_legacy_public_fields_are_filtered_without_rewriting_reports(self):
        from os_agenda import _paths, public_title
        from shared_office import work_status
        legacy = {"public_title": ["wrong"], "summary":"保留本人记录"}
        work = work_status({"runtime":{"work_report":legacy}}, time.time())
        self.assertNotIn("public_title", work["last_work_report"])
        self.assertEqual(legacy["public_title"], ["wrong"])
        self.assertFalse(public_title("a\ud800"))
        good = "中枢/UI/a.py"
        self.assertEqual(_paths([good, good, None, "中枢/../x.py", "中枢/a\u2069.py", "中枢/a./b.py"]), [good])
        self.assertEqual(_paths(None), [])

    def test_parallel_sessions_and_reservation_have_one_owner(self):
        with temporary_office(8, 240) as server:
            self.assertEqual(len(check_concurrent_sessions(server, 8)), 8)
            claim = dict(action="begin", request_id="shared", brief="并发认领", paths=["unclaimed/code.py"])
            with ThreadPoolExecutor(max_workers=4) as pool:
                replies = list(pool.map(lambda i: post(server, i, "office/board", claim), range(4)))
            self.assertEqual([code for code, _ in replies], [200]*4)
            winner, = [i for i, (_, reply) in enumerate(replies) if reply["acquired"]]
            self.assertEqual(replies[winner][1]["event"]["actor"], f"dev-{winner}")
            for i, (_, reply) in enumerate(replies):
                if i != winner:
                    self.assertEqual(reply["error"], "board_scope_conflict")
            with server.app.store.db() as db:
                db.execute("UPDATE agent_sessions SET lease_until=0 WHERE id='session-5'")
                db.execute("UPDATE agent_credentials SET revoked=1 WHERE id='dev-6'")
            for index, expected in ((5,409),(6,401)):
                self.assertEqual(post(server, index, "office/board", claim)[0], expected)
            self.assertEqual(post(server, 7, "office/board", {"action":"preview"})[0], 200)


if __name__=="__main__":
    if "--smoke" in sys.argv:
        bench(3,100,1)
    elif "--bench" in sys.argv:
        for scale in (50,100,200):
            bench(scale)
    else:
        unittest.main()

"""Exercise project reservations and plan handoffs offline with fictional stations."""
# AI-CHAIN: hub.replays -> link.sharing | 临时项目校验认领、交接、反馈及阻塞工单 | link | link.sharing
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import sqlite3
import sys
from tempfile import TemporaryDirectory
from types import SimpleNamespace as NS
import unittest

ROOT = Path(__file__).resolve().parents[1] / "Program/official/link/product"
sys.path[:0] = [str(ROOT / name) for name in ("office/service", "office/scripts", "runtime")]
from project_board import board, check_task_claim
from project_plans import run
from service_common import Problem
from shared_office import ProjectContext, store_quote, track_quote
from station_mail import classify_requirement


class SharedHandoff(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.view = {
            "project": "fixture", "shared_folder": str(Path(folder.name).resolve()),
            "leader": {"actor_id": "lead"}, "self": "a",
            "stations": [{"actor_id": key, "name": label, "runtime_state": "idle"}
                         for key, label in [("a", "甲"), ("b", "乙"), ("lead", "负责人")]],
            "tasks": [],
        }

    def write(self, actor, action, rid, **fields):
        return board({**self.view, "self": actor}, {
            "action": action, "request_id": rid, "brief": "公开进度", **fields,
        })

    def test_same_source_preserves_each_scope_and_only_leader_or_owner_can_release(self):
        first = self.write("a", "begin", "start1", paths=["ui/a.py", "ui/b.py"], origin="MSG-8")
        second = self.write("a", "begin", "start2", paths=["tests/a.py"], origin="MSG-8")
        public = board(self.view, {"action": "preview"})
        expected = [{"key": first["event"]["key"], "paths": ["ui/a.py", "ui/b.py"], "brief": "公开进度"},
                    {"key": second["event"]["key"], "paths": ["tests/a.py"], "brief": "公开进度"}]
        group = public["groups"][0]
        self.assertEqual(group["briefs"], ["公开进度"])
        self.assertEqual(group["scopes"], expected)
        self.assertEqual(public["recovery"]["mine"][0]["scopes"], expected)
        other = board({**self.view, "self": "b"}, {"action": "preview"})
        self.assertEqual(other["recovery"]["occupied"][0]["scopes"], expected)
        with self.assertRaises(Problem) as caught:
            self.write("b", "finish", "not-owner", ref=first["event"]["seq"])
        self.assertEqual(caught.exception.code, "board_owner_required")
        self.write("lead", "finish", "override", ref=first["event"]["seq"])
        self.assertEqual(board(self.view, {"action": "preview"})["groups"][0]["scopes"], expected[1:])
        conflict = self.write("b", "begin", "other", paths=["UI", "TESTS"])
        self.assertFalse(conflict["acquired"])
        self.assertEqual(conflict["conflicts"][0]["key"], second["event"]["key"])
        self.assertTrue(self.write("b", "begin", "free", paths=["UI"])["acquired"])

    def test_finish_links_to_original_reservation_after_rename(self):
        begin = self.write("a", "begin", "orig", paths=["ui"], origin="MSG-8")
        self.view["stations"][0]["name"] = "新名"
        end = self.write("lead", "finish", "release", ref=begin["event"]["seq"])
        self.assertTrue(self.write("lead", "finish", "release", ref=begin["event"]["seq"])["replayed"])
        replay = self.write("a", "begin", "orig", paths=["ui"], origin="MSG-8")
        self.assertFalse(replay["acquired"])
        self.assertEqual(replay["error"], "board_record_closed_or_missing")
        data = board(self.view, {"action": "preview"})
        handoff, = data["recovery"]["handed_off"]
        self.assertEqual(handoff["key"], end["event"]["key"])
        self.assertEqual(handoff["parent"], begin["event"]["key"])
        self.assertEqual((handoff["owner"], handoff["owner_name"]), ("a", "甲"))
        self.assertEqual((handoff["actor"], handoff["name"]), ("lead", "负责人"))
        self.assertEqual(handoff["origin"], "MSG-8")
        self.assertFalse(data["claims"])
        self.assertEqual(data["seen"], 0)
        with self.assertRaises(Problem):
            board(self.view, {"action": "sync", "through": data["latest"]})

    def test_recent_handoffs_remain_current_beyond_the_first_unread_page(self):
        for n in range(51):
            self.write("b", "share", "public-"+str(n))
        finishes = []
        for n in range(4):
            start = self.write("b", "begin", "take"+str(n), paths=["lib/"+str(n)])
            end = self.write("lead", "finish", "end"+str(n), ref=start["event"]["seq"])
            finishes.append(end["event"]["key"])
        data = board(self.view, {"action":"preview"})
        recovery = data["recovery"]
        self.assertTrue(recovery["more"])
        self.assertEqual(len(recovery["notices"]), 50)
        self.assertEqual(recovery["handed_off"], [])
        latest = recovery["handed_off_recent"]
        self.assertEqual([row["key"] for row in latest], finishes[::-1][:3])
        self.assertEqual([(r["actor"],r["owner"]) for r in latest], [("lead","b")]*3)
        self.assertEqual(data["seen"], 0)
        with self.assertRaises(Problem):
            board(self.view, {"action":"sync","through":data["latest"]})

    def test_blocked_formal_task_retains_its_scope_and_uses_separate_counts(self):
        task = {"id": "deliver:8", "owner": "a", "write_paths": ["Code/src"], "status": "blocked",
                "title": "正式任务", "private": "NOT-PUBLIC"}
        self.view["tasks"] = [task]
        self.write("a", "begin", "part", paths=["tests"], origin="TASK-deliver:8")
        view = {**self.view, "self": "b"}
        packet = board(view, {"action": "sync"})
        scopes = packet["recovery"]["occupied"][0]["scopes"]
        self.assertEqual([row["key"] for row in scopes], ["SCOPE-1", "TASK-deliver:8"])
        self.assertEqual(scopes[1]["status"], "blocked")
        self.assertNotIn("NOT-PUBLIC", str(packet))
        failed = self.write("b", "begin", "denied", paths=["code/src/main.go"])
        conflict, = failed["conflicts"]
        self.assertEqual((conflict["key"], conflict["status"]), ("TASK-deliver:8", "blocked"))
        self.write("a", "finish", "part-done", ref=1)
        self.assertFalse(self.write("b", "begin", "denied", paths=["code/src/main.go"])["acquired"])
        facts = run(view, "check", {})
        self.assertEqual((facts["blocked_tasks"], facts["blocked_refs"], facts["blocked"]), (1, ["TASK-deliver:8"], 0))
        task["status"] = "doing"
        self.assertEqual(run(view, "check", {})["blocked_tasks"], 0)
        self.assertFalse(self.write("b", "begin", "denied", paths=["code/src/main.go"])["acquired"])
        task["status"] = "accepted"
        self.assertTrue(self.write("b", "begin", "denied", paths=["code/src/main.go"])["acquired"])

    def test_blocked_count_is_complete_but_preview_bounded(self):
        self.view["tasks"] = [{"id": f"test:{i}", "status": "blocked", "owner": "a", "scope": "x"}
                              for i in range(37)]
        delivery = run(self.view, "list", {})["delivery"]
        self.assertEqual(delivery["blocked_tasks"], 37)
        self.assertEqual(len(delivery["blocked_refs"]), 32)
        self.assertEqual(delivery["conflict_count"], 0)

    def test_resolving_an_issue_or_confirming_a_plan_never_releases_files(self):
        held = self.write("a", "begin", "start", paths=["src"])["event"]
        issue = self.write("b", "issue", "conflict", category="conflict", target="a")["event"]
        self.write("a", "resolve", "resolved", ref=issue["seq"])
        self.assertFalse(board(self.view, {"action": "preview"})["issues"])
        lead = {**self.view, "self": "lead"}
        other = {**self.view, "self": "b"}
        initial = {"key": "global", "title": "计划", "work": "核对", "criteria": "测试", "next": "复查",
                   "version": 0, "global": True, "request_id": "global", "change": "发布", "quote_ids": ["q"]}
        run(lead, "save", initial, [{"id": "q", "text": "核对变更"}])
        ack = {"key": "global", "version": 1, "adjustment": "本轮不改该模块"}
        with self.assertRaises(Problem) as caught:
            run(other, "ack", ack)
        self.assertEqual(caught.exception.code, "plan_read_required")
        run(other, "read", {"key": "global"})
        self.assertEqual(run(other, "list", {})["pending"], 1)
        run(other, "ack", ack)
        run(lead, "save", {"key": "global", "version": 1, "change": "修订", "request_id": "v2"})
        with self.assertRaises(Problem) as caught:
            run(other, "ack", ack)
        self.assertEqual(caught.exception.code, "plan_version_conflict")
        self.assertEqual(run(other, "check", {})["pending"], 2)
        self.assertFalse(self.write("b", "begin", "retry", paths=["src/lib.py"])["acquired"])
        self.write("a", "finish", "done", ref=held["seq"])
        self.assertTrue(self.write("b", "begin", "retry", paths=["src/lib.py"])["acquired"])

    def test_failed_batch_preserves_owner_and_old_restore_cannot_override_later_handoffs(self):
        lead = {**self.view, "self": "lead"}
        for key in ("one", "two"):
            run(self.view, "save", {"key": key, "title": key, "work": "核对", "criteria": "测试",
                "next": "复查", "version": 0, "request_id": key, "change": "发布", "quote_ids": ["q"]},
                [{"id": "q", "text": "核对两项计划"}])
        moves = {"moves": ["one@1=b", "two@1=gone"], "request_id": "batch", "change": "交接"}
        with self.assertRaises(Problem) as caught:
            run(lead, "handoff", moves)
        self.assertEqual(caught.exception.code, "plan_owner_required")
        plans = run(self.view, "list", {})["items"]
        self.assertTrue(all((p["version"], p["owner"]) == (1, "a") for p in plans))
        for version, target in [(1, "b"), (2, "a"), (3, "b")]:
            run(lead, "handoff", {"moves": [f"one@{version}={target}"], "request_id": f"r{version}", "change": "交接"})
        with self.assertRaises(Problem) as caught:
            run(lead, "restore", {"batch": "r1", "request_id": "restore", "change": "归还"})
        self.assertEqual(caught.exception.code, "plan_owner_changed")
        self.assertEqual(run(lead, "read", {"key": "one"})["owner"], "b")

    def test_task_identifier_and_quotes_survive_plan_handoff_without_transferring_scope(self):
        self.view["tasks"] = [{"id": "build:03", "owner": "a", "status": "blocked", "scope": "src"}]
        claim = self.write("a", "begin", "start", paths=["tests"])["event"]
        doc = {"key": "release", "title": "本轮复核", "work": "复查", "criteria": "隔离通过",
               "version": 0, "state": "blocked", "change": "登记原话", "next": "等待依赖",
               "refs": ["TASK-build:03", claim["key"]], "request_id": "create", "quote_ids": ["q1"]}
        quote = {"id": "q1", "text": "验证交接"}
        run(self.view, "save", doc, [quote])
        self.assertTrue(run(self.view, "save", doc, [quote])["replayed"])
        result = run(self.view, "check", {})
        self.assertEqual((result["unplanned"], result["blocked"], result["blocked_tasks"]), (0, 1, 1))
        lead = {**self.view, "self": "lead"}
        move = {"moves": ["release@1=b"], "request_id": "move", "change": "移交"}
        run(lead, "handoff", move)
        self.assertTrue(run(lead, "handoff", move)["replayed"])
        recipient = {**self.view, "self": "b"}
        self.assertFalse(self.write("b", "begin", "blocked", paths=["tests"])["acquired"])
        self.assertEqual(self.view["tasks"][0]["owner"], "a")
        run(recipient, "save", {"key": "release", "version": 2, "state": "completed",
                               "evidence": "新的验证", "request_id": "result", "change": "验证",
                               "quote_ids": ["q2"]}, [{"id": "q2", "text": "补充原话"}])
        run(lead, "restore", {"batch": "move", "request_id": "undo", "change": "归还"})
        latest = run(self.view, "read", {"key": "release"})
        self.assertEqual((latest["state"], latest["owner"], latest["version"]), ("completed", "a", 4))
        for part in ["验证交接", "补充原话", "新的验证", "TASK-build:03", claim["key"]]:
            self.assertIn(part, latest["markdown"])
        self.assertNotIn("等待依赖", latest["markdown"])
        with self.assertRaises(Problem) as caught:
            run(recipient, "save", {**doc, "key": "notmine", "request_id": "wrong"}, [quote])
        self.assertEqual(caught.exception.code, "plan_task_missing")

    def test_simultaneous_claims_and_formal_interlock(self):
        board(self.view, {"action": "preview"})
        with ThreadPoolExecutor(2) as pool:
            jobs = [pool.submit(self.write, actor, "begin", "ticket", paths=[scope])
                    for actor, scope in [("a", "Ui"), ("b", "ui/widgets")]]
        results = [job.result() for job in jobs]
        self.assertEqual(sum(r["acquired"] for r in results), 1)
        owner = next(r["event"]["actor"] for r in results if r["acquired"])
        other = "a" if owner == "b" else "b"
        with self.assertRaises(Problem) as caught:
            with check_task_claim(self.view["shared_folder"], other, {"scope": "*"}):
                self.fail("formal task should not acquire another station's reservation")
        self.assertEqual(caught.exception.code, "board_scope_conflict")


class ArchivedRequirement(unittest.TestCase):
    def setUp(self):
        db = sqlite3.connect(":memory:")
        db.row_factory = sqlite3.Row
        self.addCleanup(db.close)
        self.db = db
        self.context = ProjectContext(NS(local_link=True, registry=lambda: {"projects":[{"id":"os"}],"seats":[]},
                                         hub=NS(client=NS(store=NS(db=lambda: db))),
                                         agent_access=NS(is_leader=lambda peer, project: peer["actor_id"] == "lead")))
        db.executescript("""
            CREATE TABLE actors (id TEXT PRIMARY KEY, revoked INTEGER);
            INSERT INTO actors VALUES ('retired',0),('peer',0),('lead',0);
            CREATE TABLE seats (id TEXT PRIMARY KEY, actor_id TEXT);
            INSERT INTO seats VALUES ('desk','peer');
        """)
        q = {"id": "words:1", "message_ref": "original", "project": "os", "text": "核对文件。核对界面。"}
        with db:
            store_quote(db, q, "os", q["message_ref"])
            track_quote(db, q["id"], "lead", q["text"])
        self.lead = {"actor_id": "lead","project":"os"}
        self.peer = {"actor_id": "peer","project":"os"}

    def divide(self, state="done"):
        parts = [{"owner": "retired", "state": state, "result": "回执-1" if state != "pending" else "", "text": "核对文件。"},
                 {"owner": "peer", "state": "pending", "result": "", "text": "核对界面。"}]
        self.context.review_requirement(self.lead, {"id": "words:1", "revision": 1, "parts": parts})
        with self.db:
            self.db.execute("UPDATE actors SET revoked=1 WHERE id='retired'")
        packet = {"user_requirements": self.context.requirements("desk")}
        return classify_requirement(packet, "words:1", 2, 2, "receipt", "已核对界面")

    def test_peer_cannot_review_other_projects(self):
        payload = self.divide()
        with self.assertRaises(Problem) as denied:
            self.context.review_requirement(dict(self.peer,project="aieyra-ui"),payload)
        self.assertEqual(denied.exception.code, "project_scope_denied")

    def test_peer_may_finish_only_their_part_after_archive(self):
        payload = self.divide()
        result = self.context.review_requirement(self.peer, payload)
        self.assertEqual((result["pending"], result["revision"]), (0, 3))
        self.assertEqual(self.context.review_requirement(self.peer, payload), result)
        row = self.context.requirements("desk")["items"][0]
        self.assertEqual(row["parts"], payload["parts"])
        self.assertEqual(row["text"], "核对文件。核对界面。")
        self.assertEqual(self.context.requirements("desk", pending_only=True)["items"], [])
        payload["parts"][1]["result"] = "并发提交"
        with self.assertRaises(Problem) as caught:
            self.context.review_requirement(self.peer, payload)
        self.assertEqual(caught.exception.code, "requirement_changed")

    def test_archived_actor_cannot_receive_or_change_assignments(self):
        payload = self.divide("answered")
        for index, edit in [(0, {"result": "改旧回执"}), (0, {"state": "working"}),
                            (1, {"owner": "retired"}), (0, {"owner": "missing"})]:
            parts = [dict(p) for p in payload["parts"]]
            parts[index].update(edit)
            with self.assertRaises(Problem) as caught:
                self.context.review_requirement(self.lead, {**payload, "parts": parts})
            self.assertEqual(caught.exception.code, "unknown_station")
        payload["parts"][0]["owner"] = "peer"
        with self.assertRaises(Problem) as caught:
            self.context.review_requirement(self.peer, payload)
        self.assertEqual((caught.exception.status, caught.exception.code), (403, "requirement_owner"))

    def test_retired_pending_work_still_needs_manual_reassignment(self):
        payload = self.divide("pending")
        with self.assertRaises(Problem) as caught:
            self.context.review_requirement(self.peer, payload)
        self.assertEqual(caught.exception.code, "unknown_station")
        self.assertEqual(self.context.requirements("desk")["items"][0]["revision"], 2)


if __name__ == "__main__":
    unittest.main()

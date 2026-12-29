"""Offline archive contract against the local Link coordination engine."""
import json
import os
from pathlib import Path
import sqlite3
import sys
from tempfile import TemporaryDirectory
import time
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import zipfile

ROOT = Path(__file__).resolve().parents[1] / "Program" / "official" / "link" / "product"
sys.path[:0] = [str(ROOT / name) for name in ("office/service", "runtime")]
from agent_access import AgentAccess, AgentError
from hub_client import Hub
from local_hub import create_local_hub
from office_extensions import OfficeExtensions, Problem
from project_memory import ProjectMemory, SECTIONS


class ArchiveContract(unittest.TestCase):
    def setUp(self):
        directory = TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        root = Path(directory.name)
        projects = [{"id": "os", "name": "Fixture"}, {"id": "aieyra-ui", "name": "Other"}]
        self.local = root/"ordinary"
        self.local.mkdir()
        projects.append({"id":"ordinary","name":"独立项目","root":str(self.local),"source":"AGENTS.md"})
        config = {"local_projects": projects}
        hub = create_local_hub(config, root, Hub, os_only=True)
        self.center = hub.client.store
        self.control = sqlite3.connect(":memory:")
        self.control.row_factory = sqlite3.Row
        self.addCleanup(self.control.close)
        self.control.execute("CREATE TABLE audit(action TEXT, project TEXT)")

        def event(db, action, project):
            db.execute("INSERT INTO audit VALUES(?,?)", (action, project))

        app = SimpleNamespace(
            config=config, hub=hub, local_link=True, duty_roster=(), duty_projects=(), foreground_only=True, registry=hub.registry,
            store=SimpleNamespace(db=lambda: self.control, event=event),
        )
        app.project_memory = ProjectMemory(app.store, projects)
        app.agent_access = AgentAccess(app)
        with patch.dict(os.environ, {"AIEYRA_LINK_SHARED_DIR": str(root / "shared")}):
            self.office = OfficeExtensions(app, root)
        self.peer = self.station("one")
        self.body = {"session_id": "live-one", "request_id": "backup-01"}

    def station(self, name, project="os"):
        seat = self.office.app.hub.agent_provision({
            "local_identity": "", "name": name, "project": project, "request_id": "fixture-" + name,
        })
        actor = seat["actor_id"]
        native, sid = "native-" + name, "live-" + name
        now = time.time()
        with self.control as db:
            db.execute("INSERT INTO agent_credentials VALUES(?,?,?,?,?,?,0,?)",
                       (name, "fake-" + name, seat["identity"], actor, name, project, now))
            db.execute("INSERT INTO agent_sessions VALUES(?,?,?,?,1,?,'connected',?,'idle',?)",
                       (sid, name, actor, seat["seat_id"], now + 900, now, now))
            db.execute("INSERT INTO agent_session_native VALUES(?,?)", (sid, native))
            db.execute("INSERT INTO agent_station_bindings VALUES(?,?,?,1,?)",
                       (actor, seat["seat_id"], native, now))
            db.execute("INSERT INTO agent_station_audit(actor_id,action,document,created) VALUES(?,?,?,?)",
                       (actor, "fixture", "{}", now))
        return {**seat, "id": name, "name": name, "project": project}

    def test_registered_project_conversation_is_not_os_development(self):
        from os_scope import allows_project_action, accepts
        from os_agenda import permissions, invitation
        app=self.office.app
        a=self.station("writer","ordinary")
        b=self.station("reviewer","ordinary")
        self.assertFalse(accepts("ordinary"))
        self.assertTrue(allows_project_action(app,"ordinary","office/send",{}))
        self.assertFalse(allows_project_action(app,"ordinary","office/send",{"project":"os"}))
        self.assertFalse(allows_project_action(app,"ordinary","station/remote-binding",{}))
        self.assertNotIn("？",invitation(os_project=False)["message"])
        app.registry=lambda: app.agent_access.station_registry(app.hub.registry())
        registry=app.registry()
        registry["office_id"]="demo"
        with self.control:
            self.assertNotIn(a["actor_id"],permissions(self.control,registry))
        self.assertEqual(self.office.delivery_destination(a,b["actor_id"],None,None,False,False)[1],b["seat_id"])
        message=self.office.agent(a,"send",{"target":b["actor_id"],"session_id":"live-writer","request_id":"project-message-1","body":"本项目进度"})
        mail=self.office.agent(b,"receive",{"id":message["id"],"native_session_id":"native-reviewer","session_id":"live-reviewer"})
        self.assertEqual(mail["body"],"本项目进度")
        self.assertEqual(mail["source"],a["actor_id"])
        for source,target in ((a,self.peer),(self.peer,a)):
            with self.assertRaises(Problem):
                self.office.delivery_destination(source,target["actor_id"],None,None,False,True)
        self.local.rmdir()
        self.assertFalse(allows_project_action(app,"ordinary","office/send",{}))

    def archive(self):
        return self.office.agent(self.peer, "archive", self.body)

    def snapshot(self, result):
        self.assertTrue(result["verified"] and result["source_retained"])
        folder = self.office.root / "archives" / self.peer["actor_id"]
        with zipfile.ZipFile(folder / (result["id"] + ".zip")) as archive:
            return {name: json.loads(archive.read(name)) for name in archive.namelist()}

    def test_guide_includes_current_transport_session(self):
        actions = self.office.guide()["actions"]
        self.assertEqual(set(actions["office/archive"]), {"request_id", "session_id"})
        for action in ("office/verify-archive", "office/organize"):
            self.assertIn("session_id", actions[action])

    def test_request_id_alone_reports_missing_session_before_reading_center(self):
        with patch.object(self.office.app.hub, "agent_call") as access:
            for action in ("archive", "verify-archive", "organize"):
                with self.assertRaises(Problem) as raised:
                    self.office.agent(self.peer, action, {"request_id": "backup-01"})
                self.assertEqual((raised.exception.status, raised.exception.code),
                                 (400, "office_session_id_required"))
            access.assert_not_called()
        self.assertFalse((self.office.root / "archives").exists())

    def test_session_credential_liveness_and_native_binding_still_required(self):
        self.station("two")
        with self.assertRaises(AgentError) as raised:
            self.office.agent(self.peer, "archive", {**self.body, "session_id": "live-two"})
        self.assertEqual(raised.exception.code, "agent_session_missing")
        with self.control as db:
            db.execute("UPDATE agent_sessions SET state='expired' WHERE id='live-one'")
        with self.assertRaises(AgentError) as raised:
            self.archive()
        self.assertEqual(raised.exception.code, "agent_session_expired")
        with self.control as db:
            db.execute("UPDATE agent_sessions SET state='connected' WHERE id='live-one'")
            db.execute("UPDATE agent_station_bindings SET native_session_id='new-native'")
        with self.assertRaises(Problem) as raised:
            self.archive()
        self.assertEqual(raised.exception.code, "office_native_binding_changed")
        self.assertFalse((self.office.root / "archives").exists())

    def test_empty_project_counts_one_page_and_other_station_cannot_verify(self):
        other = self.station("two")
        result = self.archive()
        self.assertEqual(self.snapshot(result)["tasks.json"],
                         {"tasks": [], "pages": 1, "complete": True})
        with self.assertRaises(Problem) as raised:
            self.office.agent(other, "verify-archive", {"session_id": "live-two", "id": result["id"]})
        self.assertEqual(raised.exception.code, "office_archive_missing_or_oversized")

    def test_real_pages_include_retired_tasks_and_preserve_ledgers_on_replay(self):
        actor = self.peer["actor_id"]
        with self.center.db() as db:
            # Tied update times force the engine's second cursor key to be used.
            db.executemany("""INSERT INTO tasks(id,project,title,scope,status,created,updated)
                              VALUES(?,?,'fixture','src',?,1,2)""",
                           [(f"item:{i:02}", "os", status) for i, status in enumerate(
                               ["cancelled", "superseded", "blocked"] + ["planned"] * 38)]
                           + [("unrelated", "aieyra-ui", "planned")])
            db.executemany("""INSERT INTO messages(id,sender,project,kind,body,created)
                              VALUES(?,?,'os','note','sample',1)""",
                           [(f"note-{i}", actor) for i in range(103)])
        self.office.app.project_memory.save({
            "request_id": "memory-01", "project": "os", "version": 0,
            "sections": {key: "sample" for key in SECTIONS}, "summary": "example",
        }, actor, "live-one")
        receipts = self.office.root / "deliveries"
        receipts.mkdir(parents=True, exist_ok=True)
        for source in (actor, "someone-else"):
            (receipts / (source + ".json")).write_text(json.dumps({
                "id": source, "source": source, "target": "target", "state": "unknown",
                "created": 1, "ledger_body": "internal",
            }), encoding="utf-8")

        def evidence():
            with self.center.db() as db:
                return (list(db.iterdump()), list(self.control.iterdump()),
                        {p.name: p.read_bytes() for p in receipts.glob("*.json")})

        original = evidence()
        # The live seat's project must win over a stale profile project.
        self.peer["project"] = "aieyra-ui"
        result = self.archive()
        docs = self.snapshot(result)
        tasks = docs["tasks.json"]
        self.assertEqual((tasks["pages"], tasks["complete"]), (3, True))
        self.assertEqual([row["id"] for row in tasks["tasks"]],
                         [f"item:{i:02}" for i in reversed(range(41))])
        self.assertEqual([row["status"] for row in tasks["tasks"][-3:]],
                         ["blocked", "superseded", "cancelled"])
        self.assertEqual(docs["manifest.json"]["actor"], actor)
        self.assertEqual(docs["manifest.json"]["project"], "os")
        self.assertEqual(docs["registry.json"]["seats"][0]["actor_id"], actor)
        self.assertEqual(len(docs["history.json"]["messages"]), 100)
        self.assertTrue(docs["history.json"]["has_more"])
        self.assertEqual(docs["memory.json"]["memory"]["summary"], "example")
        deliveries = docs["deliveries.json"]["deliveries"]
        self.assertEqual([row["id"] for row in deliveries], [actor])
        self.assertNotIn("ledger_body", deliveries[0])
        self.assertEqual(result, self.archive())
        self.assertEqual(result, self.office.agent(self.peer, "verify-archive",
                                                  {"id": result["id"], "session_id": "live-one"}))
        # An archive receipt alone cannot retire a cancelled task or bypass uncertain delivery.
        for task, code in [("item:00", "office_archive_does_not_cover_inactive_plan"),
                           ("item:03", "office_delivery_unresolved")]:
            with self.assertRaises(Problem) as raised:
                self.office.agent(self.peer, "organize", {
                    "session_id": "live-one", "archive_id": result["id"], "task_id": task,
                    "version": 1, "replacement_ids": [], "reason": "fixture",
                })
            self.assertEqual(raised.exception.code, code)
        self.assertEqual(evidence(), original)

    def test_inconsistent_pages_never_publish_partial_backups(self):
        first = {"items": [{"id": "item", "version": 1}], "has_more": True, "next_cursor": "cursor"}
        for second, code in [
            (first, "office_task_cursor_invalid"),
            ({"items": [{"id": "item", "version": 2}]}, "office_tasks_changed_during_archive"),
        ]:
            with self.subTest(code=code), patch.object(
                self.office.app.agent_access, "center", side_effect=[first, second]
            ):
                with self.assertRaises(Problem) as raised:
                    self.archive()
                self.assertEqual(raised.exception.code, code)
                self.assertFalse((self.office.root / "archives").exists())


if __name__ == "__main__":
    unittest.main()

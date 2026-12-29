"""Verify heartbeats never bloat SQLite logs/requests and stale/self probes never linger pending."""
from pathlib import Path
import json
import sys
import tempfile
import time
import unittest

PRODUCT = Path(__file__).resolve().parents[3]
for folder in (PRODUCT / "runtime", PRODUCT / "office" / "service"):
    if str(folder) not in sys.path:
        sys.path.insert(0, str(folder))

from coordination_core.hub import Store, Fault
from local_switch import LocalSwitch


class HeartbeatAndProbeHygieneTest(unittest.TestCase):
    def test_agent_reports_and_legacy_events_survive_two_reopens(self):
        if __package__:
            from .test_link_scale_perf import temporary_office, post, report
        else:
            from test_link_scale_perf import temporary_office, post, report
        from agent_access import AgentAccess
        from delivery_store import Store as DeliveryStore

        with temporary_office(1, 0) as server:
            app = server.app
            with app.store.db() as db:
                app.store.event(db, "agent.connect", "session-0")
                # Old writers used this kind for both plain pulses and work.
                app.store.event(db, "agent.heartbeat", "session-0")
                db.execute("INSERT INTO agent_requests VALUES(?,?,?,?)",
                           ("dev-0", "legacy", "old", '{"session":{"state":"connected"}}'))
            for i in range(25):
                status, response = post(server, 0, "heartbeat", {"request_id": f"pulse-{i}"})
                self.assertEqual(status, 200, response)
                if i in (5, 20):
                    data = report(i, f"work-{i}")
                    status, receipt = post(server, 0, "heartbeat", data)
                    self.assertEqual(status, 200, receipt)
                    self.assertIn("work_report_at", receipt)
                    replay_status, replay = post(server, 0, "heartbeat", data)
                    self.assertEqual(replay_status, 200)
                    self.assertTrue(replay["replayed"])
                    self.assertEqual(replay["work_report_at"], receipt["work_report_at"])
            app.store.submit("message-1", "dev-0", "普通消息")
            status, response = post(server, 0, "disconnect", {"request_id": "bye"})
            self.assertEqual(status, 200, response)

            def snapshot():
                with app.store.db() as db:
                    return {table: [tuple(row) for row in db.execute(f"SELECT * FROM {table} ORDER BY rowid")]
                            for table in ("events", "agent_requests", "agent_heartbeat_requests", "deliveries")}

            first = snapshot()
            self.assertEqual([row[1] for row in first["agent_heartbeat_requests"]], ["pulse-24"])
            self.assertEqual([row[1] for row in first["events"] if row[1].startswith("agent.")],
                             ["agent.connect", "agent.heartbeat", "agent.work_report",
                              "agent.work_report", "agent.disconnected", "agent.disconnect"])
            self.assertEqual([row[1] for row in first["agent_requests"] if "work_report_at" in json.loads(row[3])],
                             ["work-5", "work-20"])
            self.assertEqual(first["deliveries"][0][2], "普通消息")
            for _ in range(2):
                app.store = DeliveryStore(app.store.path)
                app.agent_access = AgentAccess(app)
                self.assertEqual(snapshot(), first)

    def test_hub_heartbeats_are_bounded_and_idempotent(self):
        with tempfile.TemporaryDirectory() as tmp:
            store = Store(Path(tmp) / "office.sqlite")
            store.init("owner-secret-token")
            owner = store.authenticate("owner-secret-token")
            store.write(owner, "project-register", {"request_id": "reg-p1", "id": "os", "name": "OS", "version": 0})
            reg = store.write(owner, "register", {"request_id": "reg-a1", "name": "Seat1", "project": "os"})
            actor = store.authenticate(reg["token"])

            # Simulate 25 consecutive heartbeats + 1 exact replay + 1 digest conflict.
            first = store.write(actor, "heartbeat", {"request_id": "bridge-hb-0"})
            self.assertIn("seen_at", first)
            replay = store.write(actor, "heartbeat", {"request_id": "bridge-hb-0"})
            self.assertEqual(replay, first)
            for i in range(1, 25):
                store.write(actor, "heartbeat", {"request_id": f"bridge-hb-{i}"})
            # Replaying latest heartbeat must succeed; mismatched digest on latest must raise 409.
            latest = store.write(actor, "heartbeat", {"request_id": "bridge-hb-24"})
            self.assertIn("seen_at", latest)
            with self.assertRaises(Fault) as ctx:
                store.write(actor, "heartbeat", {"request_id": "bridge-hb-24", "extra": 1})
            self.assertEqual(ctx.exception.status, 409)

            with store.db() as db:
                self.assertEqual(db.execute("SELECT count(*) FROM events WHERE action='heartbeat'").fetchone()[0], 0)
                self.assertEqual(db.execute("SELECT count(*) FROM heartbeat_requests").fetchone()[0], 1)
                self.assertEqual(
                    db.execute("SELECT count(*) FROM requests WHERE request_id GLOB 'bridge-hb-*'").fetchone()[0], 0
                )

    def test_hub_startup_prunes_legacy_heartbeat_bloat_without_touching_messages(self):
        with tempfile.TemporaryDirectory() as tmp:
            db_path = Path(tmp) / "office.sqlite"
            store = Store(db_path)
            store.init("owner-secret-token")
            owner = store.authenticate("owner-secret-token")
            store.write(owner, "project-register", {"request_id": "reg-p1", "id": "os", "name": "OS", "version": 0})
            msg = store.write(owner, "message", {
                "request_id": "msg-keep-1", "project": "os", "kind": "progress", "body": "keep me"
            })
            with store.db() as db:
                for i in range(20):
                    db.execute(
                        "INSERT INTO events(actor,action,object_id,created,project,topic) VALUES('owner','heartbeat',NULL,100,'','legacy')"
                    )
                    db.execute(
                        "INSERT INTO requests VALUES('owner',?,?,?)",
                        (f"bridge-old-{i}", "d", json.dumps({"seen_at": 100 + i})),
                    )
                db.commit()

            # Re-open store: schema migration must purge legacy heartbeat rows and keep real messages/requests.
            reopened = Store(db_path)
            with reopened.db() as db:
                self.assertEqual(db.execute("SELECT count(*) FROM events WHERE action='heartbeat'").fetchone()[0], 0)
                self.assertEqual(db.execute("SELECT count(*) FROM requests WHERE request_id GLOB 'bridge-old-*'").fetchone()[0], 0)
                self.assertEqual(db.execute("SELECT count(*) FROM messages WHERE id=?", (msg["id"],)).fetchone()[0], 1)
                self.assertEqual(db.execute("SELECT count(*) FROM requests WHERE request_id='msg-keep-1'").fetchone()[0], 1)

    def test_is_check_self_and_expired_probes_never_stay_pending(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "deliveries").mkdir()
            store = Store(root / "office.sqlite")
            store.init("owner-secret-token")

            class FakeApp:
                class FakeControl:
                    def db(self_inner):
                        import sqlite3
                        c = sqlite3.connect(":memory:")
                        c.row_factory = sqlite3.Row
                        return c
                store = FakeControl()
                hub = type("H", (), {"client": type("C", (), {"store": store})()})()

            class FakeOffice:
                def __init__(self):
                    self.root = root
                    self.app = FakeApp()
                    self.app.hub = type("H", (), {"client": type("C", (), {"store": store})()})()

            sw = LocalSwitch(FakeOffice())
            now = time.time()
            binding = {"native_session_id": "nat-1", "version": 1}
            # 1. Self-probe (source==target, is_check=1) must index with pending=0.
            sw.index_delivery({
                "id": "a" * 64, "source": "agent-1", "target": "agent-1",
                "created": now - 5, "delivery_mode": "station_inbox", "state": "awaiting_read",
                "native_session_id": "nat-1", "binding_version": 1, "check": True, "request_id": "self-1",
            }, 1)
            # 2. Expired recover probe (>600s old, is_check=1) must index with pending=0.
            sw.index_delivery({
                "id": "b" * 64, "source": "owner", "target": "agent-1",
                "created": now - 900, "delivery_mode": "station_inbox", "state": "awaiting_read",
                "native_session_id": "nat-1", "binding_version": 1, "check": True, "request_id": "recover-old",
            }, 1)
            # 3. Real normal message (>600s old, is_check=0) MUST stay pending=1.
            sw.index_delivery({
                "id": "c" * 64, "source": "owner", "target": "agent-1",
                "created": now - 900, "delivery_mode": "station_inbox", "state": "awaiting_read",
                "native_session_id": "nat-1", "binding_version": 1, "check": False, "priority": "normal", "request_id": "real-1",
            }, 1)
            with sw.db() as db:
                rows = dict(db.execute("SELECT delivery_id, pending FROM office_delivery_index").fetchall())
            self.assertEqual(rows["a" * 64], 0)
            self.assertEqual(rows["b" * 64], 0)
            self.assertEqual(rows["c" * 64], 1)
            keys, total, _ = sw.inbox("agent-1", binding)
            self.assertEqual(keys, ["c" * 64])
            self.assertEqual(total, 1)


if __name__ == "__main__":
    unittest.main()

"""Offline regression for station deliveries, follow-up receipts and work reports."""
from datetime import datetime, timezone
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import threading
import time
from types import SimpleNamespace as NS
import unittest
from unittest.mock import Mock

ROOT = Path(__file__).resolve().parents[1] / "Program" / "official" / "link" / "product"
sys.path[:0] = [str(ROOT / name) for name in ("office/service", "office/scripts", "runtime")]
from agent_access import AgentError
from delivery_store import Store
from native_wakeup import WakeError
from service_common import Problem
from station_channel import channel_status, enrich_legacy
import station_flow
from station_notifications import StationNotifications
from station_recovery import StationRecovery, current_work, fresh_work


class LocalStore(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.store = Store(Path(folder.name) / "delivery.db")


class Notifications(LocalStore):
    def setUp(self):
        super().setUp()
        with self.store.db() as db:
            db.executescript("""
                CREATE TABLE agent_credentials(id TEXT PRIMARY KEY, actor_id TEXT, identity TEXT, revoked INTEGER);
                INSERT INTO agent_credentials VALUES ('id-a','worker','fake-a',0), ('id-b','leader','fake-b',0);
                CREATE TABLE agent_station_bindings(actor_id TEXT, native_session_id TEXT, seat_id TEXT, version INTEGER);
                INSERT INTO agent_station_bindings VALUES ('leader','window-b','seat-b',1);
            """)
        self.registry = dict(seats=[dict(actor_id="worker", project="demo")],
                             governance=[dict(actor_id="leader", active=True, role="leader", projects=["demo"])])
        self.peer = dict(id="id-a", actor_id="worker", project="demo", identity="fake-a")
        self.leader = dict(actor_id="leader")
        access = NS(lock=threading.RLock(), remote=self.remote, is_leader=lambda peer, project: True,
                    native_bindings=lambda **kw: {"worker": dict(native_session_id="window-a", version=1)},
                    validate_center=lambda *args: None,
                    session=lambda *args: dict(id="session-b", native_session_id="window-b", seat_id="seat-b"))
        self.app = NS(store=self.store, agent_access=access, local_link=False, sync_wake=threading.Event(),
                      hub=NS(registry=lambda: self.registry), office=NS(send=Mock(return_value={"state":"awaiting_read"})),
                      config={"leader_wakeup": {"enabled": True, "actors":["leader"]}})
        self.wakes, self.publications = [], []
        self.failed = set()
        self.notice = StationNotifications(self.app, NS(notify=self.wake), lambda: True)

    def remote(self, identity, route, body=None):
        if route == "registry":
            return self.registry
        self.assertEqual(route, "message")
        nid = body["request_id"]
        self.publications.append(nid)
        if nid in self.failed:
            raise AgentError("agent_center_unavailable", 503)
        return {"id": "public-" + nid}

    def wake(self, target, prompt, nid, before_send):
        before_send()
        self.wakes.append((nid, prompt))
        return {"turn_id": "fake-turn"}

    def submit(self, request, **kw):
        return self.notice.submit(self.peer, dict(request_id=request, body="独立验收", **kw))["notification"]["id"]

    def get(self, nid):
        return self.notice.read(self.leader, nid)["notification"]

    def ack(self, nid, state="read"):
        return self.notice.acknowledge(self.leader, dict(session_id="session-b", id=nid, state=state))["notification"]

    def batch(self, **kw):
        self.submit("one", **kw)
        self.submit("two", **kw)
        return [row["id"] for row in self.notice.read(self.leader)["notifications"]]

    def test_local_read_while_sending_previous_does_not_notify_again(self):
        self.app.local_link = True
        first, second = self.batch()

        def send(peer, binding, value, check, **kw):
            if value["request_id"] == first:
                self.ack(second)
            return {"state":"awaiting_read"}

        self.app.office.send.side_effect = send
        self.notice.tick()
        self.notice.tick()
        self.assertEqual([c.args[2]["request_id"] for c in self.app.office.send.call_args_list], [first])
        self.assertEqual(self.get(first)["state"], "awaiting_read")
        self.assertIsNone(self.get(first)["read_at"])
        self.assertEqual(self.get(second)["read_receipt"]["actor_id"], "leader")
        self.assertIsNone(self.get(second)["handled_at"])

    def test_read_during_resource_check_leaves_one_unread_to_wake(self):
        first, second = self.batch()
        self.notice.resources = lambda: bool(self.ack(first))
        self.notice.tick()
        self.notice.tick()
        self.assertEqual([w[0] for w in self.wakes], [second])
        self.assertIn("有1条", self.wakes[0][1])
        self.assertNotIn(first, self.wakes[0][1])
        self.assertEqual(self.get(second)["state"], "notified")
        self.assertIsNone(self.get(second)["read_at"])
        self.assertEqual(self.notice.summary(self.leader), {"pending":2, "unread":1})

    def test_mixed_sender_revocation_excludes_only_the_revoked_request(self):
        revoked = self.submit("revoked")
        with self.store.db() as db:
            db.execute("INSERT INTO agent_credentials VALUES ('id-alt','worker','fake-alt',0)")
        self.peer.update(id="id-alt", identity="fake-alt")
        active = self.submit("active")

        def revoke_sender():
            with self.store.db() as db:
                db.execute("UPDATE agent_credentials SET revoked=1 WHERE id='id-a'")
            return True

        self.notice.resources = revoke_sender
        self.notice.tick()
        self.assertEqual([w[0] for w in self.wakes], [active])
        self.assertEqual(self.get(revoked)["state"], "superseded")
        self.assertIsNone(self.get(revoked)["read_at"])
        self.assertEqual(self.get(active)["state"], "notified")

    def test_combined_wake_and_cooldown_do_not_implicitly_ack(self):
        first, second = self.batch()
        self.notice.tick()
        self.assertEqual([w[0] for w in self.wakes], [first])
        self.assertIn("有2条", self.wakes[0][1])
        self.assertEqual(self.get(second)["native_receipt"], self.get(first)["native_receipt"])
        third = self.submit("new")
        self.notice.tick()
        self.assertEqual(self.get(third)["state"], "cooldown")
        self.assertEqual(len(self.wakes), 1)
        self.assertEqual(self.notice.summary(self.leader), {"pending":3, "unread":3})

    def test_all_read_before_dispatch_uses_no_wake_quota(self):
        old = self.submit("old")
        self.notice.resources = lambda: bool(self.ack(old, "handled"))
        self.notice.tick()
        self.assertFalse(self.wakes)
        with self.store.db() as db:
            self.assertEqual(db.execute("SELECT count(*) FROM station_wakeup_attempts").fetchone()[0], 0)
        new = self.submit("new")
        self.notice.tick()
        self.assertEqual([w[0] for w in self.wakes], [new])

    def test_change_at_native_boundary_does_not_quarantine_unrelated_item(self):
        first, second = self.batch()

        def late_read(*args):
            self.ack(first)
            return self.wake(*args)

        self.notice.adapter.notify = late_read
        self.notice.tick()
        self.assertFalse(self.wakes)
        self.assertNotEqual(self.get(second)["state"], "needs_attention")
        self.notice.adapter.notify = self.wake
        with self.store.db() as db:
            db.execute("UPDATE station_wakeup_attempts SET created=created-61")
        self.notice.tick()
        self.assertEqual([w[0] for w in self.wakes], [second])

    def test_publication_retry_keeps_original_id_and_does_not_block_other_rows(self):
        self.app.local_link = True
        first, second = self.batch(brief="简报")
        self.failed.add(first)
        self.notice.tick()
        self.assertEqual(self.get(second)["state"], "awaiting_read")
        self.assertGreater(self.get(first)["next_attempt"], time.time())
        self.notice.tick()
        self.assertEqual(self.publications, [first, second])
        self.failed.clear()
        with self.store.db() as db:
            db.execute("UPDATE station_notifications SET next_attempt=0 WHERE id=?", (first,))
        self.notice.tick()
        self.notice.tick()
        self.assertEqual(self.publications, [first, second, first])
        self.assertEqual([c.args[2]["request_id"] for c in self.app.office.send.call_args_list], [second, first])

    def test_quiet_local_row_does_not_wake_when_transport_changes(self):
        self.app.local_link = True
        nid = self.submit("quiet", priority="silent")
        self.app.local_link = False
        self.notice.tick()
        self.assertFalse(self.wakes)
        self.assertFalse(self.publications)
        self.assertEqual(self.get(nid)["state"], "recorded")
        self.assertIsNone(self.get(nid)["read_at"])

    def test_uncertain_turn_is_never_replayed_or_auto_read(self):
        nid = self.submit("same")
        self.assertEqual(self.submit("same"), nid)

        def lost_receipt(*args):
            self.wake(*args)
            raise WakeError("native_timeout")

        self.notice.adapter.notify = lost_receipt
        self.notice.tick()
        self.notice.tick()
        self.assertEqual(len(self.wakes), 1)
        self.assertEqual(self.get(nid)["state"], "unknown")
        self.assertIsNone(self.get(nid)["read_receipt"])

    def test_binding_change_blocks_both_delivery_and_ordinary_ack(self):
        nid = self.submit("binding")

        def rebind():
            with self.store.db() as db:
                db.execute("UPDATE agent_station_bindings SET version=2")
            return True

        self.notice.resources = rebind
        self.notice.tick()
        self.assertFalse(self.wakes)
        self.assertEqual(self.get(nid)["state"], "superseded")
        with self.assertRaises(AgentError) as error:
            self.ack(nid)
        self.assertEqual(error.exception.code, "notification_binding_changed")
        self.assertIsNone(self.get(nid)["read_at"])


class Followups(LocalStore):
    def setUp(self):
        super().setUp()
        with self.store.db() as db:
            db.executescript("""
                CREATE TABLE messages(id TEXT, seq INTEGER, sender TEXT, project TEXT, mentions TEXT, created REAL);
                CREATE TABLE receipts(message_id TEXT, actor_id TEXT, read_at REAL);
                CREATE TABLE office_delivery_index(delivery_id TEXT, source TEXT, target TEXT, sent_at REAL,
                    acknowledged_at REAL, is_check INTEGER, priority TEXT, task TEXT, request_id TEXT);
                CREATE TABLE inactive_office_deliveries(delivery_id TEXT);
            """ + station_flow.SCHEMA)
            db.execute("""INSERT INTO messages VALUES ('m',1,'worker','coordination','["leader"]',?)""", (time.time(),))

    def advance(self, action, proof=None):
        actor = "worker" if action in ("request", "recall") else "leader"
        return station_flow.advance(self.store.db, actor, "MSG-1", action, proof)

    def test_canvas_clearance_checks_mail_and_reservations_without_disclosing_them(self):
        from project_board import transaction
        from shared_office import project_folder
        with TemporaryDirectory() as folder:
            root = Path(folder).resolve()
            def check():
                people = [{"actor_id": actor, "project": "os", "runtime": {"session_state": "expired"}}
                          for actor in ("worker", "leader", "quiet", "live")]
                people[-1]["connected"] = True
                station_flow.canvas_clearance(self.store.db, people, root)
                for row in people:
                    self.assertFalse(set(row) - {"actor_id","project","runtime","connected","canvas_clear"})
                return [row.get("canvas_clear") for row in people]

            self.assertEqual(check(), [None]*4)
            self.assertFalse((root / "projects").exists())
            project = project_folder(root, "os")
            with transaction(project) as db:
                db.execute("INSERT INTO events VALUES (1,'worker','r1','f','begin',NULL,'{}')")
            self.assertEqual(check(), [False, False, True, None])
            self.advance("request")
            with self.store.db() as db:
                db.execute("INSERT INTO receipts VALUES ('m','leader',?)", (time.time(),))
                db.execute("INSERT INTO office_delivery_index VALUES ('d','worker','quiet',1,NULL,0,NULL,NULL,'direct')")
            self.assertEqual(check(), [False, False, False, None])
            self.advance("take")
            self.assertEqual(check(), [False, False, False, None])
            self.advance("complete", "verified")
            with self.store.db() as db:
                db.execute("UPDATE office_delivery_index SET acknowledged_at=2 WHERE delivery_id='d'")
            with transaction(project) as db:
                db.execute("INSERT INTO events VALUES (2,'worker','r2','f','finish',1,'{}')")
            self.assertEqual(check(), [True, True, True, None])

    def test_completed_request_is_not_actionable_in_detail_or_updates(self):
        self.assertTrue(self.advance("request")["action_required"])
        with self.assertRaises(Problem):
            self.advance("take")
        with self.store.db() as db:
            db.execute("INSERT INTO receipts VALUES ('m','leader',?)", (time.time(),))
        self.assertTrue(self.advance("take")["action_required"])
        complete = self.advance("complete", "sample-proof")
        self.assertEqual(complete, self.advance("complete", "sample-proof"))
        with self.assertRaises(Problem):
            self.advance("complete", "other-proof")
        self.assertEqual(complete["state"], "completed")
        self.assertFalse(complete["action_required"])
        view = {"self":"worker", "stations":[{"actor_id":"worker"}, {"actor_id":"leader"}]}
        result = {"stations":[{"actor":"worker"}, {"actor":"leader"}]}
        station_flow.summarize(self.store.db, view, result)
        self.assertEqual(result["followups"]["pending_out"], 0)
        update, = result["followups"]["recent_updates"]
        self.assertFalse(update["action_required"])
        self.assertNotIn("proof", update)

    def test_recall_does_not_create_a_read_receipt(self):
        self.advance("request")
        recalled = self.advance("recall", "撤销")
        self.assertFalse(recalled["action_required"])
        self.assertNotIn("read_at", recalled)


class ReportPairing(unittest.TestCase):
    now = 1700000000

    def runtime(self, offset):
        stamp = datetime.fromtimestamp(self.now-3, timezone.utc).isoformat()
        return dict(state="running", last_reported_state="running", bound=True, session_state="connected",
                    native_session_id="window", seat_id="seat", runtime_reported_at=stamp,
                    work_report=dict(at=self.now-offset, summary="先前报告", expected_until=self.now+600))

    def test_new_state_without_new_summary_does_not_revive_an_old_report(self):
        for offset, valid in ((3, True), (50, False), (181, False)):
            with self.subTest(offset=offset):
                runtime = self.runtime(offset)
                presence = channel_status(runtime, self.now)
                self.assertEqual(presence["state"], "running")
                self.assertEqual("expected_until" in presence, valid)
                self.assertEqual(bool(StationRecovery.bound_report(runtime, self.now)), valid)
                self.assertEqual(fresh_work(runtime, self.now), valid)
                self.assertEqual(current_work(runtime, presence, self.now), valid)

    def test_native_turn_uses_its_own_start_evidence(self):
        runtime = self.runtime(50)
        presence = dict(source="native_host", state="running", turn_started_at=self.now-60)
        self.assertTrue(current_work(runtime, presence, self.now))
        presence["turn_started_at"] = self.now-20
        self.assertFalse(current_work(runtime, presence, self.now))

    def test_legacy_inbox_requires_the_same_report_pair(self):
        for offset, valid in ((3, True), (50, False)):
            row = dict(id="seat", actor_id="worker", native_session_id="window",
                       inbound="needs_adapter", observed_source="station_inbox")
            seat = dict(id="seat", actor_id="worker", project="demo", identity={"host":"generic"},
                        station_binding={"native_session_id":"window"}, runtime=self.runtime(offset))
            enrich_legacy(dict(stations=[row], as_of=self.now, project="demo"), [seat])
            self.assertEqual(row["work_report_current"], valid)
            self.assertEqual(row["last_work_report"]["summary"], "先前报告")


if __name__ == "__main__":
    unittest.main()

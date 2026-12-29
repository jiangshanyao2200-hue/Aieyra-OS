"""Local Link delivery with a temporary receipt ledger and no host or network."""
import os
from pathlib import Path
import sqlite3
import sys
import tempfile
from threading import RLock
from types import SimpleNamespace as NS
import unittest
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "service"), str(ROOT / "scripts"), str(ROOT.parent / "runtime")]
from fixed_stations import FixedStations
from office_extensions import OfficeExtensions
from service_common import Problem
from station_notifications import StationNotifications


class InboxDelivery(unittest.TestCase):
    def database(self):
        db = sqlite3.connect(":memory:")
        db.row_factory = sqlite3.Row
        self.addCleanup(db.close)
        return db

    def setUp(self):
        folder = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.dict(os.environ,AIEYRA_LINK_SHARED_DIR=str(Path(folder)/"shared")))
        self.db, self.control = self.database(), self.database()
        self.db.executescript("""
            CREATE TABLE messages(id TEXT,created REAL);
            CREATE TABLE tasks(id TEXT PRIMARY KEY,status,owner,assignee,version,accepted_by,completion,
                               scope,write_paths,depends_on);
            CREATE TABLE actors(id,revoked);
            CREATE TABLE seats(id,project,actor_id);
            CREATE TABLE registered_projects(id,root);
            INSERT INTO actors VALUES('receiver',0);
            INSERT INTO seats VALUES('seat-receiver','os','receiver');
            INSERT INTO registered_projects VALUES('os','');
        """)
        self.control.executescript("""
            CREATE TABLE agent_credentials(id,actor_id,identity,project,revoked);
            INSERT INTO agent_credentials VALUES('from','sender','source','os',0),('to','receiver','dest','os',0);
            CREATE TABLE agent_station_bindings(actor_id,seat_id,native_session_id,version);
            INSERT INTO agent_station_bindings VALUES('receiver','seat-receiver','native-receiver',1);
        """)
        self.peer = dict(id="from",actor_id="sender",identity="source",project="os")
        routes = {actor:dict(native_session_id="native-"+actor,version=1) for actor in ("sender","receiver")}
        self.sender,self.receiver = routes.values()
        registry = dict(projects=[dict(id="os",root="")],
                        seats=[dict(id="seat-"+actor,actor_id=actor,project="os",membership_state="active",
                                    station_binding=binding) for actor,binding in routes.items()],
                        governance=[dict(active=True,role="leader",actor_id="receiver",projects=["os"])])
        access = NS(lock=RLock(),binding=routes.get,native_bindings=Mock(return_value=routes),
                    remote=Mock(return_value=registry))
        hub = NS(registry=lambda:registry,client=NS(store=NS(db=lambda:self.db)))
        self.app = NS(local_link=True,foreground_only=False,config={},agent_access=access,hub=hub,
                      registry=hub.registry,store=NS(db=lambda:self.control),sync_wake=Mock(),stop=Mock())
        self.office = self.app.office = OfficeExtensions(self.app,folder)
        self.office.module = Mock(return_value={"host":"codex","revision":"active"})
        self.office.invoke = Mock(return_value={"accepted":True})
        self.office.waiters = Mock()
        self.switch = self.office.switch
        self.switch.verified_window = Mock(return_value=True)

    def send(self, rid, **fields):
        return self.office.send(self.peer,self.sender,
            dict(request_id=rid,target="receiver",body="original",**fields),False)

    def inbox(self):
        return self.office.receive("receiver",self.receiver,None)

    def test_default_mail_has_one_receipt_and_only_bound_recipient_can_ack(self):
        mail = self.send("ordinary")
        self.assertEqual((mail["state"],mail["priority"],mail["delivery_mode"]),
                         ("awaiting_read","normal","station_inbox"))
        self.office.waiters.notify.assert_called_once_with("receiver")
        self.assertTrue(self.send("ordinary")["replayed"])
        self.assertEqual(self.inbox()["by_priority"]["normal"],1)
        with self.assertRaises(Problem):
            self.send("ordinary",priority="urgent")
        with self.assertRaises(Problem):
            self.office.receive("sender",self.sender,mail["id"])
        original = self.office.receive("receiver",self.receiver,mail["id"])
        self.assertEqual(original["body"],"original")
        with self.assertRaises(Problem):
            self.office.ack("receiver",{**self.receiver,"version":2},original["receipt"])
        self.assertEqual(self.office.ack("receiver",self.receiver,original["receipt"])["state"],"acknowledged")
        self.assertEqual(self.inbox()["total"],0)
        self.assertEqual(self.send("private",priority="silent")["state"],"recorded")
        self.assertEqual(self.inbox()["total"],0)
        self.office.invoke.assert_not_called()

    def test_urgent_realtime_requires_verified_window_and_check_is_preserved(self):
        self.switch.verified_window.return_value = False
        self.assertEqual(self.send("fallback",priority="urgent")["delivery_mode"],"station_inbox")
        self.office.invoke.assert_not_called()
        self.switch.verified_window.return_value = True
        self.assertEqual(self.send("alert",priority="urgent")["state"],"accepted")
        self.assertTrue(self.send("alert",priority="urgent")["replayed"])
        self.office.invoke.assert_called_once()
        self.office.send(self.peer,self.sender,{"request_id":"self-test"},True,self_probe="window")
        self.assertEqual(self.office.invoke.call_count,2)

    def test_pre_upgrade_unmarked_delivery_returns_the_existing_receipt(self):
        delivery = self.send("legacy")
        key = delivery["id"]
        original = self.office.read("deliveries/"+key+".json",{})
        del original["priority"]
        self.office.save_delivery(original)
        replay = self.send("legacy")
        self.assertTrue(replay["replayed"])
        self.assertEqual(replay["id"],key)
        self.assertNotIn("priority",replay)
        self.assertEqual(self.inbox()["total"],1)
        self.office.invoke.assert_not_called()

    def test_urgent_cannot_bypass_manual_or_foreground_only_delivery(self):
        with patch.object(self.switch,"channel",return_value={"receive_mode":"manual"}):
            self.assertEqual(self.send("manual",priority="urgent")["delivery_mode"],"station_inbox")
        self.app.foreground_only = True
        self.assertEqual(self.send("foreground",priority="urgent")["delivery_mode"],"station_inbox")
        self.office.invoke.assert_not_called()

    def route_one(self):
        self.app.stop.is_set.side_effect = [False,True]
        with patch.object(self.switch,"recover_unread"):
            self.switch.run()

    def test_send_many_queue_preserves_explicit_priority_only(self):
        for rid,extra,priority in (("normal",{},"normal"),("urgent",{"priority":"urgent"},"urgent")):
            value = dict(targets=["receiver"],request_id=rid,body="shared",**extra)
            result = self.switch.submit(self.peer,self.sender,value)
            self.assertEqual(result["items"][0]["priority"],priority)
            self.route_one()
            receipt = self.switch.receipt("sender",rid)["items"][0]
            self.assertEqual(receipt["state"],"awaiting_read" if rid=="normal" else "accepted")
            self.assertTrue(self.switch.submit(self.peer,self.sender,value)["replayed"])
        self.office.invoke.assert_called_once()
        self.assertEqual(self.inbox()["total"],1)

    def test_assignment_including_legacy_queued_urgency_goes_to_inbox(self):
        def create(identity,route,value,*,publish):
            with self.db:
                self.db.execute("""INSERT INTO tasks(id,status,assignee,version,scope)
                                   VALUES('task','planned','receiver',1,'files')""")
                publish(self.db,{},value,{"id":"task"},0)
            return {"id":"task"}
        self.app.hub.client.call = create
        with patch("coordination_core.organization.work_project",return_value="os"):
            result = self.switch.publish(None,None,dict(request_id="assign",project="os",assignee="receiver",
                title="task",scope="files",request="review",acceptance="verified"))
        self.assertEqual(result["delivery"]["priority"],"normal")
        with self.db:
            self.db.execute("UPDATE switch_items SET priority='urgent'")
        self.route_one()
        self.assertEqual(self.inbox()["by_priority"]["normal"],1)
        self.office.waiters.notify.assert_called_once_with("receiver")
        self.office.invoke.assert_not_called()

    def test_blocker_and_handoff_do_not_imply_urgent(self):
        notices = StationNotifications(self.app,adapter=Mock(),resource_gate=Mock())
        for rid,body,extra,expected in (
            ("blocked","工单 task · 阻塞\nwait",{},"normal"),
            ("repeat","工单 task · 阻塞\nwait",{},"silent"),
            ("handoff","review",{},"normal"),
            ("urgent","工单 task · 阻塞\nnow",{"priority":"urgent"},"urgent")):
            row = notices.submit(self.peer,dict(request_id=rid,body=body,**extra))["notification"]
            self.assertEqual(row["priority"],expected)
            notices.tick()
            self.assertEqual(self.office.invoke.call_count,int(expected=="urgent"))
        self.assertEqual(self.inbox()["by_priority"]["normal"],2)

    def test_blocked_task_report_visible_to_leader_without_window(self):
        def report(identity,route,value,*,on_report,report_origin):
            task = dict(id="task",status="blocked",version=2)
            with self.db:
                on_report(self.db,{"id":"sender"},value,task,0)
            return task
        self.app.hub.client.call = report
        notices = self.app.station_notifications = StationNotifications(self.app,adapter=Mock(),resource_gate=Mock())
        result = self.switch.report_task(self.peer,{**self.sender,"session":{"id":"active"}},
            dict(id="task",request_id="report",version=1,state="blocked",brief="wait",evidence="details"))
        self.assertEqual(result["notification_state"],"queued")
        row = dict(self.control.execute("SELECT * FROM station_notifications").fetchone())
        self.assertEqual((row["message_kind"],row["priority"]),("blocker","normal"))
        notices.deliver_local(row,[row])
        self.assertEqual(self.inbox()["by_priority"]["normal"],1)
        self.office.invoke.assert_not_called()

    def test_reception_request_and_explicit_alert_remain_visible(self):
        duties = FixedStations(self.app)
        duties.user_quote = Mock(return_value="quote")
        role = dict(id="reception",actor="receiver",name="reception")
        duties.overview = Mock(return_value=[role])
        with self.db:
            self.db.execute("INSERT INTO link_fixed_routes(duty,actor) VALUES('reception','receiver')")
        for rid,extra in (("normal",{}),("urgent",{"priority":"urgent"})):
            value = dict(request_id=rid,project="os",kind="request",body="help",**extra)
            with self.db:
                item = duties.submit(self.db,self.app.registry(),role,value,"owner",False,True,None)
            self.assertEqual(duties.record(self.db,item["id"])["state"],"open")
            self.assertTrue(duties.notify())
            self.assertEqual(self.office.invoke.call_count,int(rid=="urgent"))
        self.assertEqual(self.inbox()["by_priority"]["normal"],1)

    def test_duty_handoff_does_not_imply_window_alert(self):
        duties = FixedStations(self.app)
        with self.db:
            self.db.execute("INSERT INTO link_fixed_routes(duty,actor) VALUES('reception','receiver')")
            self.db.execute("INSERT INTO link_duty_handoffs(duty,target,joining) VALUES('reception','receiver',1)")
        self.assertTrue(duties.notify_handoff())
        self.assertFalse(duties.notify_handoff())
        self.assertEqual(self.inbox()["by_priority"]["normal"],1)
        self.office.invoke.assert_not_called()


if __name__ == "__main__":
    unittest.main()

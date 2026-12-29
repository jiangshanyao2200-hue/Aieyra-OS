"""Offline Link regression tests. Never open a real project directory or agent profile."""
# AI-CHAIN: hub.replays -> link.sharing | 在临时目录并发验收同路径认领、连续补读、报障跟进与交接 | link | link.sharing
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import time
from threading import Barrier
import unittest

product = Path(__file__).resolve().parents[2]/"Program/official/link/product"
sys.path[:0] = [str(product / path) for path in ("office/service", "office/scripts", "runtime")]
from project_board import board, check_task_claim, observe, Problem, replay_advice
from station_channel import channel_status, station_runtime
from station_recovery import StationRecovery, current_work
from agent_access import AgentAccess
from unittest.mock import patch
import importlib
from types import SimpleNamespace as NS
from contextlib import contextmanager, closing
from office_extensions import OfficeExtensions
import sqlite3
import station_mail
import station_flow


class CodexPresenceTest(unittest.TestCase):
    def setUp(self):
        self.seat = dict(actor_id="leader", id="center", identity={"host":"codex"},
                         membership_state="active", desired_state="registered",
                         station_binding=dict(native_session_id="original", version=2))
        self.runtime = dict(seat_id="center", native_session_id="original",
                            bound=True, session_state="connected", runtime_reported_at=1000,
                            last_reported_state="running", state="running",
                            work_report=dict(at=1000, summary="核对中枢", expected_until=2200))
        self.recovery = StationRecovery.__new__(StationRecovery)

    def status(self, now, state="stale", **fields):
        probe = dict(source="native_host", state=state, at=now-1, **fields)
        self.recovery.native = NS(observe=lambda *_: probe)
        with patch("station_recovery.time.time",return_value=now):
            return self.recovery.status(self.seat, station_runtime(self.seat, self.runtime)[0])

    def test_failed_native_observation_is_not_a_work_event(self):
        for now in (1016, 1055, 1179):
            presence = self.status(now)
            self.assertEqual((presence["state"], presence["at"], presence["expected_until"]),
                             ("running", 1000, 2200))
            self.assertTrue(current_work(self.runtime, presence, now))
        for native in ("idle", "waiting_user", "error", "offline"):
            self.assertEqual(self.status(1055, native)["state"], native)
        self.assertEqual(self.status(1055,reason="native_identity_mismatch")["state"],"stale")
        self.assertEqual(self.status(1181)["state"],"deferred")
        self.runtime.update(session_state="expired",bound=False)
        self.assertEqual(self.status(2000)["state"],"deferred")
        self.assertFalse(current_work(self.runtime,self.status(2000),2000))
        self.assertEqual(self.status(2201)["state"],"stale")

    def test_no_carryover_after_switch_disconnect_or_checkpoint(self):
        old = {"reason":"native_binding_configuration_changed"}
        self.assertEqual(self.status(1050,**old)["state"],"running")
        for key, value in (("seat_id","other"),("native_session_id","other"),
                           ("session_state","disconnected"),("session_state","revoked"),
                           ("work_report",None),("runtime_reported_at",1020)):
            with patch.dict(self.runtime,{key:value}):
                self.assertEqual(self.status(1050)["state"],"stale")
                self.assertEqual(self.status(1050,**old)["state"],"stale")
        self.runtime.update(last_reported_state="idle", session_state="expired",bound=False)
        self.assertEqual(self.status(6000)["state"],"idle")
        self.runtime.update(task_activity={"checkpoint":"blocked","at":1050})
        self.assertEqual(self.status(6000)["state"],"paused")

    def test_unknown_heartbeat_does_not_extend_or_remove_the_paired_report(self):
        with closing(sqlite3.connect(":memory:")) as db:
            db.execute("CREATE TABLE agent_runtime_reports(session_id TEXT PRIMARY KEY,state TEXT,reported REAL)")
            db.execute("CREATE TABLE agent_work_reports(session_id TEXT PRIMARY KEY,reported REAL)")
            record = AgentAccess.__new__(AgentAccess).record_runtime
            record(db,"a","running",1000,work=True)
            db.execute("INSERT INTO agent_work_reports VALUES('a',1000)")
            def row():
                return db.execute("SELECT state,reported FROM agent_runtime_reports").fetchone()
            record(db,"a","unknown",1025)
            self.assertEqual(row(),("running",1000))
            record(db,"a","idle",1050)
            record(db,"a","unknown",1075)
            self.assertEqual(row(),("unknown",1075))
            record(db,"a","idle",1100,work=True)
            db.execute("UPDATE agent_work_reports SET reported=1100")
            record(db,"a","unknown",1125)
            self.assertEqual(row(),("idle",1100))
            record(db,"a","unknown",1150,work=True)
            self.assertEqual(row(),("unknown",1150))

    def test_codex_activity_only_refreshes_its_current_live_worker(self):
        station = importlib.import_module("agent-station").Station
        with tempfile.TemporaryDirectory() as folder:
            refreshed = []
            sid = "station-test"
            owner = NS(p={"host":"codex"},state_dir=Path(folder),
                       state=lambda:dict(status="connected",session_id=sid),
                       start_lease=lambda key,_:refreshed.append(key))
            marker = Path(folder)/(sid+".active")
            marker.touch()
            station.note_work_report(owner,"station-other")
            station.note_work_report(owner,sid)
            marker.unlink()
            station.note_work_report(owner,sid)
            self.assertFalse(marker.exists())
            self.assertEqual(refreshed,[sid])


class ReferenceHelpTest(unittest.TestCase):
    def test_reference_help_matches_the_action(self):
        command = product / "office/scripts/link-office.py"
        for action, kind in (("finish", "SCOPE"), ("note", "ISSUE"), ("resolve", "ISSUE")):
            with self.subTest(action=action):
                response = subprocess.run(
                    [sys.executable, "-B", "-X", "utf8", str(command), action, "--help"],
                    encoding="utf-8", capture_output=True, check=True, timeout=15
                )
                self.assertIn(kind + "-序号", response.stdout)
                other = "ISSUE" if kind == "SCOPE" else "SCOPE"
                self.assertNotIn(other + "-序号", response.stdout)


class BoardTest(unittest.TestCase):
    def setUp(self):
        root = tempfile.TemporaryDirectory()
        self.addCleanup(root.cleanup)
        self.folder = Path(root.name).resolve()
        self.stations = [{"actor_id":a,"name":a,"runtime_state":"running","work_report_current":a=="a",
                          "native_session_id":"private-native","last_work_report":{"summary":"current" if a=="a" else "old-private"}}
                         for a in "abcd"]
        self.view = {"self":"a","stations":self.stations,"leader":{"actor_id":"d"},
                     "project":"test", "shared_folder":str(self.folder)}

    def call(self, actor, action, rid=None, **kwargs):
        if rid:
            kwargs = {"request_id":rid, "brief":"brief", **kwargs}
        return board({**self.view,"self":actor},{"action":action,**kwargs})

    def rejected(self, code, *args, **kw):
        with self.assertRaises(Problem) as error:
            self.call(*args, **kw)
        self.assertEqual(error.exception.code,code)

    def test_followup_stays_with_open_issue(self):
        self.call("a","issue","one",target="b",category="status")
        self.call("b","note","first",ref=1)
        self.call("c","note","last",ref=1,brief="最新进展")
        self.call("d","share","next")
        sample = self.call("a","preview",limit=1)
        self.assertEqual([e["seq"] for e in sample["events"]],[4])
        self.assertEqual(sample["issues"][0]["latest_note"]["brief"],"最新进展")
        self.assertNotIn("build_queue",sample)
        self.assertEqual(self.call("b","diagnose")["issues"][0]["latest_note"]["seq"],3)
        self.assertNotIn("private-native",str(sample))

    def test_parallel(self):
        lock = Barrier(4)
        def begin(station):
            lock.wait(4)
            return self.call(station, "begin", "start", paths=["Src" if station=="a" else r"src\ui"])
        with ThreadPoolExecutor(4) as ex:
            results = list(ex.map(begin,"abcd"))
        self.assertEqual(sum(r["acquired"] for r in results),1)
        winner = next(r["event"]["actor"] for r in results if r["acquired"])
        self.assertTrue(self.call("a","begin","sibling",paths=["src2"])["acquired"])
        self.rejected("board_owner_required", "a" if winner!="a" else "b","finish","f",ref=1)
        self.call("d","finish","recover",ref=1)
        self.assertFalse(self.call(winner,"begin","start",paths=["Src" if winner=="a" else r"src\ui"])["acquired"])
        self.assertTrue(self.call("c","begin","new",paths=["src"])["acquired"])

    def test_tasks(self):
        task={"id":"t","status":"doing","assignee":"b","write_paths":["a/path"]}
        self.view["tasks"]=[task]
        self.assertFalse(self.call("a","begin","start",paths=["A/path/foo"])["acquired"])
        self.assertTrue(self.call("b","begin","start",paths=["A"])["acquired"])
        with self.assertRaises(Problem):
            with check_task_claim(self.folder,"c",task):
                self.fail("claimed while held")
        with check_task_claim(self.folder,"b",task):
            pass
        self.assertEqual(self.call("d","preview")["task_claims"][0]["task"],"t")

    def test_sync(self):
        for i in range(5):
            self.call("a","share",str(i))
        self.assertTrue(self.call("a","share","0")["replayed"])
        self.rejected("board_request_conflict","a","share","0",brief="changed")
        self.assertEqual(self.call("b","preview")["latest"],5)
        self.call("b","sync",after=3)
        self.rejected("board_read_before_ack","b","sync",through=4)
        first=self.call("b","sync",limit=2)
        self.assertEqual([r["seq"] for r in first["events"]],[1,2])
        self.assertEqual(self.call("b","sync",limit=2),first)
        self.assertEqual(self.call("b","sync",through=2)["unread"],3)
        self.assertEqual(self.call("b","sync",through=5)["unread"],0)
        self.assertEqual(self.call("c","sync")["unread"],5)
        self.assertNotIn("private",json.dumps(first))
        self.assertEqual(first["stations"][0]["brief"],"current")
        self.rejected("board_member_required","unknown","preview")
        with tempfile.TemporaryDirectory() as other:
            view={**self.view,"project":"other","shared_folder":str(Path(other).resolve())}
            self.assertEqual(board(view,{"action":"sync"})["latest"],0)

    def test_native_without_adapter(self):
        self.stations[0].update(inbound="needs_adapter", observed_source="native_host")
        self.assertIsNone(self.call("a","diagnose")["stations"][0]["receive_mode"])

    def test_reports(self):
        self.call("a","issue","fail",target="b",category="delivery")
        self.call("c","note","observed",ref=1)
        self.assertEqual(len(self.call("c","diagnose")["issues"]),1)
        self.rejected("board_owner_required","c","resolve","closed",ref=1)
        self.call("b","resolve","closed",ref=1)
        self.assertFalse(self.call("a","diagnose")["issues"])
        self.rejected("board_target_missing_or_ambiguous","a","issue","bad",target="outsider")
        self.assertNotIn(b"private",(self.folder/"station-board.sqlite3").read_bytes())
        for p in ("C:/Test","/absolute","../a","*","x//y",r"foo\..\a","a.","x | y"):
            self.rejected("board_path_invalid","a","begin","invalid",paths=[p])

    def test_observe(self):
        now=time.time()
        self.stations[0]["runtime_state"]="deferred"
        observe(self.folder,self.stations,[],now-45)
        self.stations[0]["runtime_state"]="running"
        self.stations.append({"name":"fifth","actor_id":"e","runtime_state":"idle"})
        rows=[{"source":"a","target":"e","sent_at":now-90,"brief":"private-body"}]
        rows += [{**rows[0],**change} for change in ({"acknowledged_at":now-30},{"sent_at":now-20},
                  {"sent_at":now-650},{"source":"elsewhere"},{"target":"a"})]
        observe(self.folder,self.stations,rows,now)
        data=self.call("a","preview")
        meta=data["observation"]
        self.assertTrue(meta["current"])
        self.assertEqual(meta["awaiting_ack"],{"e":1})
        self.assertEqual(len(meta["changes"]),2)
        self.assertEqual(meta["unscoped"],list("abcd"))
        self.assertEqual(data["latest"],0)
        self.assertNotIn(b"private-body",(self.folder/"station-board.sqlite3").read_bytes())

    def test_state(self):
        runtime={"bound":True,"session_state":"connected","runtime_reported_at":1000,"last_reported_state":"running"}
        self.assertEqual(channel_status(runtime,1100)["state"],"running")
        self.assertEqual(channel_status(runtime,1190)["state"],"deferred")
        runtime.update(bound=False,session_state="expired")
        self.assertEqual(channel_status(runtime,1190)["state"],"deferred")
        self.assertEqual(channel_status(runtime,1901)["state"],"stale")
        runtime.update(work_report={"at":1000,"expected_until":2800})
        self.assertEqual(channel_status(runtime,1901)["state"],"deferred")
        self.assertEqual(channel_status(runtime,2801)["state"],"stale")
        runtime["session_state"]="disconnected"
        self.assertEqual(channel_status(runtime,1100)["state"],"offline")

    def test_attention_and_classification(self):
        sample={"recent":[{"seq":8,"observation":{"phase":"expired","changes":[
            {"file":"Client/Home/panel.mjs","scenes":["link","center"]},{"file":"other","scenes":["workspace"]}]}}]}
        claims=[{"actor":"a","paths":["client/home"]}]
        self.assertEqual(replay_advice(sample,"b",claims),[])
        self.assertEqual(replay_advice(sample,"a",claims),[{"seq":8,"file":"Client/Home/panel.mjs","scenes":["link","center"]}])
        view={"self":{"inbound":"station_inbox"},"station_inbox":{"total":0},"tasks":[],
              "pending_verifications":[],"user_requirements":{"pending":4,"actor":"a","items":[
               {"id":"q","revision":2,"parts":[{"text":"完成了吗","owner":"a","state":"pending","result":""}]}]}}
        attention=station_mail.attention(view,{"status":"available","items":[{},{}]})
        self.assertEqual((attention["unread"],attention["tasks"],attention["unclassified_parts"]),(2,0,4))
        self.assertIsNone(station_mail.attention(view,{"status":"unavailable"})["unread"])
        for kind,state in (("consultation","answered"),("receipt","done")):
            changed=station_mail.classify_requirement(view,"q",2,1,kind,"已核对 #4")
            self.assertEqual(changed["parts"][0]["state"],state)
        with self.assertRaises(ValueError):
            station_mail.classify_requirement(view,"q",1,1,"receipt","过期")
        self.assertEqual(view["user_requirements"]["items"][0]["parts"][0]["state"],"pending")

    def test_renew_only_same_expired_binding(self):
        calls=[]
        old={"state":"expired","seat_id":"mine","native_session_id":"window"}
        owner=NS(p={"host":"generic","seat_id":"mine"},
            state=lambda:{"status":"connected","session_id":"previous","native_session_id":"window"},
            seat=lambda:{"id":"mine","selectable":True,"station_binding":{"native_session_id":"window"}},
            client=NS(call=lambda path:{"session":old}),require_live_binding=lambda _:{"session_id":"new"},
            ensure=lambda *args,**options:calls.append(options) or {"status":"connected"})
        self.assertFalse(station_mail.resume_expired(owner,"another"))
        self.assertTrue(station_mail.resume_expired(owner,"window"))
        for state in ("revoked","disconnected","closed","connected"):
            old["state"]=state
            self.assertFalse(station_mail.resume_expired(owner,"window"))
        self.assertEqual(calls,[{"coordination_read":False,"require_existing_binding":True}])
        owner.p["host"]="codex"
        calls.clear()
        with patch.dict(station_mail.os.environ,{"CODEX_THREAD_ID":"window"}):
            old["state"]="expired"
            self.assertFalse(station_mail.resume_expired(owner,"window"))
            self.assertFalse(station_mail.resume_expired(owner,"other",reporting=True))
            with patch.object(owner,"state",return_value={**owner.state(),"finish":{"result":"done"}}):
                self.assertFalse(station_mail.resume_expired(owner,"window",reporting=True))
            self.assertTrue(station_mail.resume_expired(owner,"window",reporting=True))
            self.assertTrue(station_mail.resume_expired(owner,"window",communication=True))
            with patch.dict(station_mail.os.environ,{"CODEX_THREAD_ID":"another"}):
                self.assertFalse(station_mail.resume_expired(owner,"window",communication=True))
            for state in ("revoked","disconnected","closed","connected"):
                old["state"]=state
                self.assertFalse(station_mail.resume_expired(owner,"window",reporting=True))
                self.assertFalse(station_mail.resume_expired(owner,"window",communication=True))
        # Reachability alone cannot assert "idle" or refresh the last turn.
        self.assertEqual(calls,[{"coordination_read":False,"require_existing_binding":True,
                                 "working":None} for _ in range(2)])

    def test_finished_turn_is_not_unreachable(self):
        runtime={"runtime_reported_at":1000,"last_reported_state":"idle","session_state":"expired","bound":False}
        for mode in ("idle","waiting_user","paused"):
            runtime["last_reported_state"]=mode
            self.assertEqual(channel_status(runtime,5000)["state"],mode)
            self.assertEqual(channel_status(dict(runtime,session_state="disconnected"),5000)["state"],"offline")
        runtime["last_reported_state"]="running"
        self.assertEqual(channel_status(runtime,5000)["state"],"stale")

    def test_handoff_scope_and_local_changes(self):
        self.stations[1]["joined"]=time.time()-60
        first=self.call("a","begin","a1",paths=["src"],origin="MSG-12")["event"]
        self.call("a","begin","a2",paths=["docs"],origin="MSG-12")
        self.call("a","begin","a3",paths=["images"],origin="TASK-12")
        self.assertEqual(first["key"],"SCOPE-1")
        self.rejected("board_reference_missing","c","lookup",ref="ISSUE-1")
        self.rejected("typed_board_reference_required","c","lookup",ref="#1")
        self.rejected("board_origin_invalid","a","begin","a4",paths=["four"],origin="#12")
        view=self.call("b","preview",limit=1)
        self.assertEqual(len(view["groups"]),2)
        self.assertEqual(view["groups"][0]["refs"],["SCOPE-1","SCOPE-2"])
        self.assertEqual(view["recovery"]["occupied"][0]["paths"],["src","docs"])
        self.assertFalse(self.call("b","begin","wrong",paths=["src/a.py"])["acquired"])
        ended=self.call("a","finish","close",ref=1)["event"]
        self.assertEqual(ended["parent"],first["key"])
        self.assertEqual(ended["origin"],"MSG-12")
        self.assertEqual(self.call("b","lookup",ref="SCOPE-1")["related"][0]["key"],ended["key"])
        self.call("c","begin","takeover",paths=["src/a.py"])
        recovery=self.call("b","preview")["recovery"]
        self.assertTrue(recovery["check_before_writing"])
        self.assertEqual(recovery["handed_off"][0]["key"],ended["key"])
        self.assertIn("c",[g["actor"] for g in recovery["occupied"]])
        (self.folder/"src").mkdir()
        (self.folder/"src/a.py").write_text("private contents")
        (self.folder/"src/.private").write_text("private contents")
        recovery["occupied"].append({"paths":["../outside","*"]})
        local=station_mail.changed_files(self.folder,recovery)
        self.assertEqual(local["files"],["src/a.py"])
        self.assertTrue(local["partial"])
        self.assertNotIn("private",str(local))
        self.rejected("board_read_before_ack","b","sync",through=1)

    def test_target_receipts_and_completion(self):
        @contextmanager
        def store():
            with closing(sqlite3.connect(self.folder/"messages.db")) as db, db:
                db.row_factory=sqlite3.Row
                yield db
        with store() as db:
            db.executescript("""
                CREATE TABLE messages(seq INTEGER PRIMARY KEY,id,sender,project,created,mentions,body);
                CREATE TABLE receipts(message_id,actor_id,read_at);
                CREATE TABLE office_delivery_index(delivery_id,source,target,sent_at,acknowledged_at,
                    is_check,priority,task,request_id);
                CREATE TABLE inactive_office_deliveries(delivery_id);
                """+station_flow.SCHEMA)
            db.execute("INSERT INTO messages VALUES(12,'p','a','coordination',?,?,'secret body')",
                       (time.time()-7200,json.dumps(["b"])))
            db.execute("INSERT INTO receipts VALUES('p','c',?)",(time.time(),))
            db.execute("INSERT INTO office_delivery_index VALUES(?,?,?,?,?,0,'urgent',NULL,'mention-automatic')",
                       ("0"*64,"a","b",time.time(),time.time()))
        follow=lambda actor,step,proof=None: station_flow.advance(store,actor,"MSG-12",step,proof)
        def snapshot(actor):
            result={"stations":[{"actor":a} for a in "abcd"]}
            station_flow.summarize(store,{**self.view,"self":actor},result)
            return result
        self.assertEqual(follow("a","request")["state"],"inbox")
        self.assertEqual(snapshot("b")["followups"]["pending_in"],1)
        self.assertEqual(snapshot("a")["followups"]["pending_out"],1)
        self.assertEqual(snapshot("b")["stations"][1]["traffic"]["unread"],1)
        self.assertEqual(snapshot("b")["stations"][0]["traffic"]["sent_day"],1)
        self.assertNotIn("followups",snapshot("owner"))
        self.assertNotIn("MSG-12",str(snapshot("c")))
        for actor,step in (("b","take"),("b","request"),("c","show"),("a","complete")):
            with self.assertRaises(Problem):
                follow(actor,step)
        with store() as db:
            db.execute("INSERT INTO receipts VALUES('p','b',?)",(time.time(),))
        self.assertEqual(follow("a","show")["state"],"read")
        with self.assertRaises(Problem):
            follow("b","complete","premature")
        self.assertEqual(follow("b","take"),follow("b","take"))
        with self.assertRaises(Problem):
            follow("a","recall","too late")
        self.assertEqual(snapshot("a")["stations"][1]["traffic"]["in_progress"],1)
        with self.assertRaises(Problem):
            follow("b","complete")
        done=follow("b","complete","delivered-private")
        self.assertEqual(done,follow("b","complete","delivered-private"))
        self.assertEqual(done,follow("a","request"))
        with self.assertRaises(Problem):
            follow("b","complete","overwrite")
        self.assertEqual(snapshot("a")["followups"]["pending_out"],0)
        self.assertEqual(snapshot("a")["followups"]["recent_updates"][0]["state"],"completed")
        self.assertNotIn("private",str(snapshot("owner")))
        self.assertNotIn("secret body",str(snapshot("a")))
        with store() as db:
            db.execute("INSERT INTO messages VALUES(13,'r','a','coordination',?,?,'private')",
                       (time.time()-7200,json.dumps(["b"])))
        action=lambda a,op,proof=None: station_flow.advance(store,a,"MSG-13",op,proof)
        with self.assertRaises(Problem):
            action("a","recall","informational")
        action("a","request")
        for who,reason in (("a"," "),("b","not sender"),("c","not participant")):
            with self.assertRaises(Problem):
                action(who,"recall",reason)
        returned=action("a","recall","private evidence")
        self.assertNotIn("read_at",returned)
        self.assertNotIn("finished",returned)
        self.assertEqual(returned["state"],"recalled")
        self.assertFalse(returned["action_required"])
        self.assertEqual(returned,action("a","recall","private evidence"))
        self.assertEqual(returned,action("b","show"))
        with self.assertRaises(Problem):
            action("a","recall","rewrite")
        self.assertEqual(snapshot("b")["stations"][1]["traffic"]["unread"],1)
        with store() as db:
            db.execute("INSERT INTO receipts VALUES('r','b',?)",(time.time(),))
        with self.assertRaises(Problem):
            action("b","take")
        self.assertEqual(snapshot("a")["followups"]["pending_out"],0)
        self.assertEqual(snapshot("b")["followups"]["pending_in"],0)
        self.assertEqual(snapshot("b")["followups"]["recent_updates"][0]["state"],"recalled")
        self.assertNotIn("private evidence",str(snapshot("owner")))
        self.assertNotIn("private evidence",str(snapshot("c")))

    def test_seat_retries_only_a_single_unconfirmed_read(self):
        import importlib
        from unittest.mock import Mock
        api=importlib.import_module("link-office").station_cli
        client=Mock()
        worker=NS(client=client,p={"actor_id":"a","seat_id":"s","project":"os"})
        seat={"id":"s","project":"os"}
        transient=api.Error("connection_unconfirmed_query_original_request")
        client.call.side_effect=[transient,{"actor_id":"a","seats":[seat]}]
        self.assertEqual(api.Station.seat(worker),seat)
        self.assertEqual([c.args for c in client.call.call_args_list],[("seats",),("seats",)])
        for exc,count in ((transient,2),(api.Error("denied",403),1)):
            client.call.reset_mock()
            client.call.side_effect=exc
            with self.assertRaises(api.Error):
                api.Station.seat(worker)
            self.assertEqual(client.call.call_count,count)

    def test_window_receipt_and_fallback(self):
        @contextmanager
        def db():
            with closing(sqlite3.connect(self.folder/"queue.db")) as sql, sql:
                sql.row_factory=sqlite3.Row
                yield sql
        with db() as sql:
            sql.executescript("CREATE TABLE messages(id,created); CREATE TABLE tasks(id,status,assignee);")
        store=NS(db=db)
        registry={"seats":[{"actor_id":a,"id":"seat-"+a,"name":a,"membership_state":"active","project":"os"}
                           for a in ("member-a","member-b")]}
        app=NS(local_link=True,foreground_only=False,store=store,hub=NS(client=NS(store=store)),registry=lambda:registry)
        office=OfficeExtensions(app,self.folder)
        binding={"native_session_id":"test-window","version":1}
        office.binding=lambda actor:binding
        adapter={"revision":"first"}
        office.module=lambda actor:adapter
        packets=[]
        def invoke(module,op,packet):
            packets.append(packet)
            return {"accepted":True}
        office.invoke=invoke
        peer={"actor_id":"member-a","project":"os"}
        sender={"actor_id":"member-b","project":"os"}
        probe=office.switch.self_test(peer,binding,{"host":"generic","receive_mode":"auto"})
        self.assertEqual((probe["receipt"],probe["communication"]),("accepted","on_demand"))
        def send(key,priority="urgent"):
            return office.send(sender,binding,{"target":"member-a","body":"test","request_id":key,"priority":priority},False)
        self.assertEqual(send("before")["state"],"awaiting_read")
        self.assertEqual(len(packets),1)
        with self.assertRaises(Problem):
            office.ack("member-b",binding,packets[0]["receipt"])
        office.ack("member-a",binding,packets[0]["receipt"])
        self.assertTrue(office.switch.verified_window("member-a",binding,adapter))
        ordinary=send("ordinary","normal")
        self.assertEqual(ordinary["state"],"awaiting_read")
        read=office.receive("member-a",binding,ordinary["id"])
        self.assertEqual(read["body"],"test")
        office.ack("member-a",binding,read["receipt"])
        self.assertEqual(len(packets),1)
        self.assertEqual(send("after","urgent")["state"],"accepted")
        self.assertEqual(send("after","urgent")["state"],"accepted")
        self.assertEqual(len(packets),2)
        outstanding = packets[-1]
        office.switch.recover_unread(time.time()+590)
        self.assertNotIn(outstanding["id"],office.switch.inbox("member-a",binding)[0])
        office.switch.recover_unread(time.time()+605)
        office.switch.recover_unread(time.time()+620)
        self.assertEqual(office.switch.inbox("member-a",binding)[0].count(outstanding["id"]),1)
        self.assertFalse(office.switch.verified_window("member-a",binding,adapter))
        with self.assertRaises(Problem):
            office.ack("member-a",binding,outstanding["receipt"])
        fallback=office.receive("member-a",binding,outstanding["id"])
        self.assertEqual(fallback["body"],"test")
        office.ack("member-a",binding,fallback["receipt"])
        self.assertEqual(send("after")["state"],"acknowledged")
        self.assertEqual(len(packets),2)
        def recheck(request):
            office.switch.self_test(peer,binding,{"host":"generic","receive_mode":"auto","request_id":request})
            office.ack("member-a",binding,packets[-1]["receipt"])
        recheck("wake-one")
        slow=send("older")
        time.sleep(.01)
        recheck("wake-two")
        office.switch.recover_unread(time.time()+605)
        self.assertIn(slow["id"],office.switch.inbox("member-a",binding)[0])
        self.assertTrue(office.switch.verified_window("member-a",binding,adapter))
        office.invoke=lambda *args:{"accepted":False,"station_inbox":True}
        self.assertEqual(send("busy")["state"],"awaiting_read")
        self.assertFalse(office.switch.verified_window("member-a",binding,adapter))
        self.assertEqual(send("later")["reason"],"window_receipt_required")
        repeat=office.switch.self_test(peer,binding,{"host":"generic","receive_mode":"auto"})
        self.assertEqual(repeat["communication"],"on_demand")
        office.invoke=invoke
        office.switch.self_test(peer,binding,{"host":"generic","receive_mode":"auto","request_id":"fresh-check"})
        office.ack("member-a",binding,packets[-1]["receipt"])
        self.assertTrue(office.switch.verified_window("member-a",binding,adapter))
        def timeout(module,op,packet):
            packets.append(packet)
            raise TimeoutError()
        office.invoke=timeout
        first=send("delayed")
        count=len(packets)
        self.assertEqual(first["state"],"awaiting_read")
        self.assertEqual(send("delayed")["id"],first["id"])
        self.assertEqual(len(packets),count)
        pending=office.receive("member-a",binding,first["id"])
        self.assertEqual(office.ack("member-a",binding,packets[-1]["receipt"])["state"],"acknowledged")
        self.assertEqual(office.ack("member-a",binding,pending["receipt"])["state"],"acknowledged")
        test=office.switch.self_test(peer,binding,{"host":"generic","receive_mode":"auto","request_id":"probe-timeout"})
        self.assertEqual((test["communication"],test["receipt"]),("on_demand","awaiting_read"))
        # Self checks have a dedicated receipt. Only human work belongs in the inbox.
        self.assertNotIn(test["delivery_id"],office.switch.inbox("member-a",binding)[0])
        self.assertIn("receipt",office.receive("member-a",binding,test["delivery_id"]))
        office.invoke=invoke
        stale=office.switch.self_test(peer,binding,{"host":"generic","receive_mode":"auto","request_id":"unread"})
        office.switch.recover_unread(time.time()+605)
        self.assertNotIn(stale["delivery_id"],office.switch.inbox("member-a",binding)[0])
        with self.assertRaises(Problem) as expired_probe:
            office.receive("member-a",binding,stale["delivery_id"])
        self.assertEqual(expired_probe.exception.code,"office_inbox_message_unavailable")
        self.assertFalse(office.switch.verified_window("member-a",binding,adapter))
        manual=office.switch.self_test(peer,binding,{"host":"generic","receive_mode":"manual"})
        packet=office.receive("member-a",binding,manual["delivery_id"])
        office.ack("member-a",binding,packet["receipt"])
        self.assertFalse(office.switch.verified_window("member-a",binding,adapter))
        adapter["revision"]="second"
        self.assertFalse(office.switch.verified_window("member-a",binding,adapter))


if __name__=="__main__":
    unittest.main()

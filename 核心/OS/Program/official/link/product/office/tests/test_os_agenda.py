import sys
import unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "service"))
from os_agenda import agenda, permissions, resolve, invitation
from service_common import Problem
import sqlite3


class Development(unittest.TestCase):
    def test_sync_readiness_distinguishes_missing_grant_from_missed_heartbeat(self):
        from os_agenda import co_creation_leader, sync_readiness, POLICY
        view = dict(project="os", leader={"actor_id":"owner"},
                    stations=[dict(actor="owner",connected=False),dict(actor="other",connected=True)])
        grant = dict(state="public", project="os", station="private-seat", question="private-choice", connected=True)
        board = dict(project="os",agenda_policy=POLICY)
        # A second leader, a member, or a similarly named station cannot replace the elected owner.
        for permits in ({"other": grant}, {"owner": {**grant, "state":"local"}, "other": grant}):
            board["co_creation_leader"] = co_creation_leader(view, permits)
            self.assertEqual(sync_readiness(board)["state"], "leader_required")
        for online in (False, True):
            view["stations"][0]["connected"] = online
            auth = co_creation_leader(view, {"owner":grant})
            result = sync_readiness(dict(board,co_creation_leader=auth))
            self.assertEqual((result["state"],result["leader_online"]), ("leader_bound", online))
            for key in ("consent","worker"):
                self.assertNotIn(auth[key], str(result))
                self.assertEqual(sync_readiness(dict(board,co_creation_leader={**auth,key:""}))["state"], "unknown")
        for bad in (None, {}, dict(board,project="other"), dict(board,agenda_policy="old"),
                    dict(project="os",agenda_policy=POLICY),dict(board,co_creation_leader={})):
            self.assertEqual(sync_readiness(bad)["state"], "unknown")

    def test_leader_requires_actual_role_and_both_confirmations(self):
        from os_agenda import co_creation_leader
        view = {"project": "os", "leader": {"actor_id": "me"},
                "stations": [{"actor": "me", "connected": True}, {"actor": "other", "connected": True}]}
        grant = dict(state="public", project="os", station="local-private", question="private", connected=True)
        root = co_creation_leader(view, {"me": grant})
        self.assertEqual(root["role"], "leader")
        self.assertNotIn("private", str(root))
        for changed in [dict(state="local"), dict(state="pending"), dict(project="another")]:
            self.assertIsNone(co_creation_leader(view, {"me": {**grant, **changed}}))
        for changed in [dict(leader=None), dict(project="other"), dict(leader={"actor_id":"other"}),
                        dict(stations=[dict(actor="me",connected=True,binding_invalid=True)])]:
            self.assertIsNone(co_creation_leader({**view, **changed}, {"me":grant}))

    def test_open_work(self):
        seat = dict(actor="private-actor", name="开发组", brief="private", state="running", connected=True, reported=True)
        board = dict(project="os", stations=[seat], claims=[], task_claims=[])
        self.assertFalse(agenda(board))
        board["stations"][0]["binding_invalid"] = False
        allowed = {"private-actor":{"state":"local","activity":"testing","station":"test","project":"os"}}
        def visible(board):
            return agenda(board,allowed)
        self.assertTrue(visible(board)[0]["ref"].startswith("WORK-"))
        board["claims"].append(dict(actor=seat["actor"], key="SCOPE-3", brief="private",
                                    paths=["核心/OS/Core/main.go", "核心/OS/../private.py", "C:/private", "私信.md"]))
        entries = visible(board)
        self.assertEqual(len(entries), 1)
        self.assertNotIn("private", str(entries))
        self.assertEqual(entries[0]["paths"], ["核心/OS/Core/main.go"])
        self.assertTrue(entries[0]["working"])
        seat["connected"] = False
        self.assertFalse(visible(board)[0]["working"])
        board["claims"].clear()
        self.assertFalse(agenda(board))
        board["task_claims"].append(dict(actor=seat["actor"], key="TASK-private", status="blocked"))
        self.assertNotIn("private", str(visible(board)))
        self.assertFalse(visible(dict(board, project="other")))


class Participation(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(":memory:")
        self.db.row_factory=sqlite3.Row
        self.addCleanup(self.db.close)
        self.me=dict(id="id",actor_id="me",name="同名",project="os",connected=True,
                     membership_state="active",station_binding={"native_session_id":"native","version":1})
        self.canvas={"office_id":"first","seats":[self.me,dict(self.me,id="peer",actor_id="peer")]}
        self.board={"project":"os","stations":[dict(actor=a,name="同名",state="running",reported=True,connected=True)
                     for a in ("me","peer")],"claims":[],"task_claims":[]}
    def grants(self, actor=None, **update):
        with self.db:
            return permissions(self.db,self.canvas,actor=actor,change=update or None)
    def user(self,choice,actor="me"):
        if self.grants()[actor]["agent"]=="pending":
            self.grants(actor,choice="public")
        before=self.grants()[actor]
        self.grants(actor,asked=before["question"])
        return self.grants(actor,question=before["question"],reply=choice)
    def test_canvas_participation_never_creates_or_rotates_an_invitation(self):
        from os_agenda import canvas_participants
        def members(**kwargs):
            return canvas_participants(self.db,{**self.canvas,**kwargs})
        self.assertEqual(members(),set())
        self.assertEqual(self.db.execute("SELECT name FROM sqlite_master").fetchall(),[])
        self.user("join")
        self.user("local","peer")
        writes = self.db.total_changes
        self.db.execute("PRAGMA query_only=ON")
        self.assertEqual(members(),{"me"})
        self.assertEqual(members(office_id="another"),set())
        self.assertEqual(members(seats=[dict(self.me,connected=False)]),{"me"})
        for change in (dict(project="other"), dict(binding_invalid=True), dict(epoch=2),
                       dict(membership_state="archived"), dict(station_binding=None),
                       dict(station_binding={"native_session_id":"native","version":2})):
            self.assertEqual(members(seats=[{**self.me,**change}]),set())
        self.assertEqual(self.db.total_changes,writes)
        self.db.execute("PRAGMA query_only=OFF")
        self.grants("me",choice="decline")
        self.assertEqual(members(),set())

    def test_expired_presence_keeps_the_same_grant_but_never_transfers_it(self):
        from os_agenda import co_creation_leader
        self.board["leader"] = {"actor_id":"me"}
        initial = co_creation_leader(self.board, self.user("public"))
        self.assertTrue(initial["online"])
        self.me["connected"] = self.board["stations"][0]["connected"] = False
        self.assertEqual(co_creation_leader(self.board,self.grants()), {**initial,"online":False})
        self.assertFalse(agenda(self.board,self.grants()))
        self.board["leader"]["actor_id"]="peer"
        self.assertIsNone(co_creation_leader(self.board,self.grants()))
        self.board["leader"]["actor_id"]="me"
        self.me["station_binding"]["version"]+=1
        self.assertIsNone(co_creation_leader(self.board,self.grants()))

    def test_agent_asks_in_own_conversation_and_waits(self):
        initial=invitation(self.grants("me",choice="public")["me"])
        q=initial["question"]
        self.assertTrue(initial["ask_user"])
        self.assertIn("当前对话",initial["instruction"])
        self.assertNotIn("共创接入",initial["instruction"])
        with self.assertRaises(Problem):self.grants("me",question=q,reply="public")
        with self.assertRaises(Problem):self.grants("me",asked=q,choice="public")
        self.grants("me",asked=q)
        waiting=invitation(self.grants()["me"])
        self.assertFalse(waiting["ask_user"])
        self.assertIn("不重复询问",waiting["instruction"])
        self.assertFalse(agenda(self.board,self.grants()))
        for fields in [dict(reply="都可以"),dict(reply="public",choice="public"),dict(reply="public",message="private")]:
            with self.assertRaises(Problem):self.grants("me",question=q,**fields)
        with self.assertRaises(Problem):self.grants("peer",question=q,reply="public")
        g=self.grants("me",question=q,reply="local")
        self.assertEqual(agenda(self.board,g)[0]["sharing"],"local")
        with self.assertRaises(Problem):self.grants("me",question=q,reply="public")
        self.assertFalse(agenda(self.board,self.grants("me",question=g["me"]["question"],reply="decline")))
    def test_only_current_binding_can_relay(self):
        q=self.grants("me",choice="public")["me"]["question"]
        self.grants("me",asked=q)
        self.me["station_binding"]["version"]=2
        with self.assertRaises(Problem):self.grants("me",question=q,reply="public")
        self.assertFalse(invitation(self.grants()["me"])["ask_user"])
        self.me["connected"]=False
        with self.assertRaises(Problem):self.grants("me",asked=self.grants()["me"]["question"])
    def test_answer_does_not_decide_for_agent(self):
        with self.assertRaises(Problem):self.grants("me",asked=self.grants()["me"]["question"])
        self.grants("me",choice="local")
        g=self.user("local")
        self.assertEqual(agenda(self.board,g)[0]["sharing"],"local")
        self.assertFalse(invitation(g["me"])["ask_user"])
        self.assertEqual(self.grants("me",choice="local")["me"]["state"],"local")
        self.grants("me",choice="other")
        self.assertFalse(agenda(self.board,self.grants("me",choice="public")))
    def test_welcome_and_independent_grants(self):
        initial=invitation(self.grants()["me"])
        self.assertFalse(initial["ask_user"])
        self.assertIn("接入 Aieyra Link",initial["message"])
        self.assertNotIn("？",initial["message"])
        self.assertNotIn("message",invitation(self.grants()["me"],connected=False))
        self.assertEqual(initial["message"],invitation(os_project=False)["message"])
        self.assertNotIn("instruction",invitation(os_project=False))
        self.assertFalse(agenda(self.board,self.grants("me",choice="public",activity="testing")))
        g=self.user("local");one=agenda(self.board,g)
        self.assertEqual(len(one),1);self.assertEqual(one[0]["sharing"],"local")
        self.assertEqual(one[0]["activity"],"testing")
        self.assertNotIn("native",str(one))
        self.assertEqual(self.user("public")["me"]["state"],"public")
        self.user("public","peer")
        two=agenda(self.board,self.grants("peer",choice="public",activity="reading"))
        self.assertEqual(len({v["worker"] for v in two}),2)
        self.assertEqual(len(agenda(self.board,self.grants("me",choice="decline"))),1)
        self.assertFalse(agenda(self.board,self.user("other","peer")))
    def test_no_consent_reuse_after_handoff(self):
        self.user("public");self.grants("me",choice="public")
        self.me["station_binding"]["version"]=2
        self.assertFalse(agenda(self.board,self.grants()))
        self.assertEqual(self.grants()["me"]["state"],"pending")
        self.me["project"]="private"
        self.assertNotIn("me",self.grants())
        with self.assertRaises(Problem):self.grants("me",choice="public")
    def test_one_side_cannot_set_the_other(self):
        state=self.grants()["me"]
        with self.assertRaises(Problem):self.grants("me",station=state["station"],choice="public",revision=0)
        with self.assertRaises(Problem):self.grants("me",choice="local",activity="private prompt")
        self.grants("me",choice="public")
        with self.assertRaises(Problem):self.grants(station=state["station"],revision=0,choice="public")
        self.assertFalse(agenda(self.board,self.grants()))
    def test_domain_switch_needs_fresh_approval_and_never_reuses_paths(self):
        refs=set()
        self.board["claims"]=[dict(actor="me",key="SCOPE-1",paths=["中枢/main.py"])]
        for project in ("os","aieyra-central","aieyra-os-product","aieyra-ui"):
            self.me["project"]=project
            self.assertEqual(self.grants()["me"]["state"],"pending")
            self.user("public")
            grants=self.grants("me",choice="public",activity="reviewing")
            if project!="os":
                self.assertFalse(agenda(self.board,grants))
            row,=agenda(dict(self.board,project=project),grants)
            self.assertEqual(row["activity"],"reviewing")
            refs.add(row["ref"])
        self.assertEqual(len(refs),4)
        self.me["project"]="unrelated"
        self.assertNotIn("me",self.grants())
        self.assertFalse(agenda(dict(self.board,project="unrelated"),grants))
    def test_join_scoped_to_new_os_invite(self):
        other=invitation(self.grants("me",choice="other")["me"])
        self.assertFalse(other["ask_user"])
        current=invitation(self.grants("me",choice="public")["me"])
        self.assertTrue(current["ask_user"])
        self.assertEqual(current["message"].count("？"),1)
        self.assertIn("源码",current["message"])
        grant=self.user("join")
        self.assertTrue(invitation(grant["me"])["source_requested"])
        self.assertTrue(agenda(self.board,grant)[0]["by_account"])
        self.assertFalse(agenda(self.board,self.grants("me",choice="other")))
        self.assertFalse(self.grants("me",choice="public")["me"]["source_requested"])
        self.assertNotIn("by_account",agenda(self.board,self.user("public"))[0])
    def test_legacy_and_local_cannot_give_source_consent(self):
        self.grants("me",choice="local")
        with self.assertRaises(Problem):self.user("join")
        self.grants("me",choice="public")
        self.db.execute("UPDATE os_agenda_questions SET asked=1 WHERE actor='me'")
        with self.assertRaises(Problem):self.user("join")
        self.assertFalse(self.user("public")["me"]["source_requested"])
    def test_all_choice_pairs(self):
        for u in ("pending","public","decline","local","other"):
            for a in ("pending","public","decline","local","other"):
                self.assertEqual(resolve(u,a)=="public",u==a=="public")
                self.assertEqual(resolve(u,a) in ("public","local"),{u,a}.issubset({"local","public"}))


if __name__ == "__main__":
    unittest.main()

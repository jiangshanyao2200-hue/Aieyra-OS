"""Link station plans, with isolated project boards and synthetic quotations."""
# AI-CHAIN: hub.replays -> link.sharing | 隔离验证工位计划、全局同步、反馈与换岗 | link | link.sharing
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

product=Path(__file__).resolve().parents[2]/"Program/official/link/product"
sys.path[:0]=[str(product/path) for path in ("office/service","office/scripts","runtime")]
from project_board import board, Problem
from project_plans import follow_counts, run


class Plans(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.folder=Path(tmp.name).resolve()
        self.view={"project":"os","shared_folder":str(self.folder),"leader":{"actor_id":"lead"},
                   "stations":[{"actor_id":actor,"name":actor,"runtime_state":"offline"}
                               for actor in ("lead","settings","hub")]}
        self.value={"key":"isolation","version":0,"title":"联合开发","change":"首版",
                    "criteria":"其他工位继续运行","work":"设置独立试点","next":"复验",
                    "global":True,"request_id":"v1"}
        self.quotes=[{"id":"q1","text":"原文第一行\n  保留缩进和空格  ","private":"not-for-export"}]

    def call(self, op, actor="lead", **params):
        return run({**self.view,"self":actor},op,{"key":"isolation",**params})

    def save(self, actor="lead", **params):
        return run({**self.view,"self":actor},"save",{**self.value,**params},self.quotes)

    def test_offline_read_confirm_and_revision(self):
        plan=self.save()
        self.assertTrue(self.save()["replayed"])
        preview=board({**self.view,"self":"settings"},{"action":"preview"})
        self.assertEqual(preview["plans"]["pending"],1)
        self.assertNotIn("原文",str(preview))
        self.assertEqual(len(preview["events"]),1)
        with self.assertRaisesRegex(Problem,".") as e:
            self.call("ack","settings",version=1,adjustment="继续")
        self.assertEqual(e.exception.code,"plan_read_required")
        read=self.call("read","settings")
        self.assertIn("> 原文第一行\n>   保留缩进和空格  ",read["markdown"])
        self.assertNotIn("not-for-export",read["markdown"])
        self.assertEqual(self.call("list","settings")["pending"],1)
        self.call("ack","settings",version=1,adjustment="改用独立候选")
        self.assertEqual(self.call("list","settings")["pending"],0)
        self.assertEqual(self.call("list","hub")["pending"],1)
        self.assertIn("改用独立候选",Path(plan["path"]).read_text(encoding="utf8"))
        self.quotes=[{"id":"q2","text":"新要求"}]
        self.save(version=1,change="修改试点",request_id="v2")
        self.assertEqual(self.call("list","settings")["pending"],1)
        with self.assertRaises(Problem):
            self.call("ack","settings",version=1,adjustment="继续")
        old=self.call("read","settings",version=1)
        self.assertNotIn("新要求",old["markdown"])
        self.assertFalse(old["current"])
        text=Path(plan["path"]).read_text(encoding="utf8")
        self.assertIn("新要求",text)
        self.assertIn("原文第一行",text)
        self.assertNotIn("改用独立候选",text)

    def test_team_check_counts_current_revision_across_pages_and_offline_members(self):
        self.save()
        self.call("read","settings")
        self.call("ack","settings",version=1,adjustment="私下验证用样本")
        for i in range(17):
            self.save(key=f"local-{i}",request_id=f"p{i}",**{"global":False})
        preview=board({**self.view,"self":"owner"},{"action":"preview"})["plans"]
        self.assertTrue(preview["more"])
        self.assertEqual(preview["pending"],0)
        self.assertEqual(preview["delivery"]["pending"],1)
        self.assertEqual(self.call("check")["awaiting"],[
            {"key":"isolation","station":"hub","opened":False,"version":1}])
        self.call("read","hub")
        self.assertTrue(self.call("check")["awaiting"][0]["opened"])
        self.assertNotIn("私下",str(preview))
        self.assertNotIn("原文",str(self.call("check")))
        self.save(version=1,request_id="p18")
        self.assertEqual(self.call("check")["pending"],2)
        self.assertTrue(all(not a["opened"] for a in self.call("check")["awaiting"]))
        self.view["stations"].pop()
        self.assertEqual(self.call("check")["pending"],1)
        with self.assertRaises(Problem):
            self.call("check","hub")

    def test_check_handles_empty_board_wildcards_owners_and_released_claims(self):
        self.assertEqual(self.call("check")["queue"]["state"],"unknown")
        lead={**self.view,"self":"lead"}
        row=board(lead,{"action":"begin","paths":["Src/Home"],"brief":"核验","request_id":"b"})
        self.view["tasks"]=[{"id":"one","status":"doing","owner":"lead","scope":"src/home/icon"},
                            {"id":"two","status":"blocked","owner":"settings","scope":"src/HOME"},
                            {"id":"three","status":"planned","assignee":"hub","scope":"*"}]
        self.view["awaiting_self_report"]=[{"id":"four","status":"delivered","owner":"hub"}]
        info=self.call("check")
        self.assertEqual((info["scopes"],info["tasks"],info["waiting_report"]),(1,4,1))
        self.assertEqual((info["unplanned"],info["conflict_count"]),(3,2))
        self.assertNotIn("TASK-three",str(info["conflicts"]))
        self.view["tasks"].append({"id":"five","status":"doing","owner":"former","scope":"*"})
        self.assertEqual(self.call("check")["unassigned_refs"],["TASK-five"])
        self.assertEqual(self.call("check")["conflict_count"],5)
        board(lead,{"action":"finish","ref":row["event"]["seq"],"brief":"交回","request_id":"f"})
        self.assertEqual(self.call("check")["scopes"],0)
        self.assertEqual(self.call("check")["conflict_count"],3)

    def test_public_followups_are_independent_of_plan_reads(self):
        members=self.view["stations"]
        traffic={"unread":0,"awaiting_action":0,"in_progress":0}
        rows=[{"actor":s["actor_id"],"traffic":dict(traffic)} for s in members]
        rows[-1]["traffic"].update(awaiting_action=3,in_progress=1,private="private")
        snapshot={"stations":rows,"followups":{"outgoing":["secret"]}}
        result=follow_counts(members,snapshot)
        self.assertEqual((result["awaiting_action"],result["in_progress"]),(3,1))
        self.assertEqual(result["items"][0]["station"],"hub")
        self.assertNotIn("private",str(result))
        self.assertNotIn("secret",str(result))
        rows.pop()
        self.assertEqual(follow_counts(members,snapshot),{"state":"unknown"})

    def test_busy_replay_and_last_build_are_separate(self):
        queue={"state":"busy","jobs":[{"seq":4}],"recent":[{"seq":3,"kind":"replay","result":"passed"},
               {"seq":2,"kind":"build","result":"failed","ended":100}]}
        with patch("project_plans.build_queue",return_value=queue):
            info=self.call("check")["queue"]
            self.assertEqual(info,{"state":"busy","jobs":1,"recent_build":{"seq":2,"result":"failed","ended":100}})
            queue["recent"].pop()
            self.assertIsNone(self.call("check")["queue"]["recent_build"])

    def test_concurrent_edits_leave_one_current_version(self):
        self.save()
        def revise(i):
            try:
                return self.save(version=1,request_id=f"edit-{i}")["version"]
            except Problem as e:
                return e.code
        with ThreadPoolExecutor(2) as pool:
            self.assertCountEqual(pool.map(revise,[1,2]),[2,"plan_version_conflict"])
        self.assertEqual(self.call("read")["version"],2)

    def test_unplanned_scope_and_active_tasks_follow_real_owner(self):
        self.view["tasks"]=[{"id":"abc","status":"doing","owner":"hub","title":"窗口回放","scope":"src/hub"},
                            {"id":"def","status":"done","owner":"hub","title":"旧任务"}]
        row=board({**self.view,"self":"settings"},{"action":"begin","brief":"设置","paths":["src/settings"],"request_id":"s"})
        key=row["event"]["key"]
        gaps=self.call("list","settings")["unplanned"]
        self.assertEqual((gaps["mine"],gaps["missing"],gaps["items"][0]["ref"]),(1,2,key))
        self.assertNotIn("原文",str(gaps))
        with self.assertRaises(Problem):
            self.save("settings",refs=["TASK-abc"],**{"global":False})
        self.save("settings",refs=[key],**{"global":False})
        self.assertEqual(self.call("list","hub")["unplanned"]["mine"],1)
        self.save("hub",key="hub-work",refs=["TASK-abc"],**{"global":False})
        self.assertEqual(self.call("list","settings")["unplanned"]["missing"],0)

    def test_linked_scope_handoff_and_completion(self):
        row=board({**self.view,"self":"settings"},{"action":"begin","brief":"设置","paths":["src/settings"],"request_id":"s"})
        ref=row["event"]["key"]
        self.save("settings",refs=[ref],**{"global":False})
        with self.assertRaises(Problem):
            self.save("hub",version=1,request_id="take",**{"global":False})
        self.save(version=1,request_id="give",change="换岗",owner="hub",**{"global":False})
        self.assertTrue(self.call("list","hub")["items"][0]["mine"])
        with self.assertRaises(Problem):
            self.save("hub",version=2,request_id="done",state="completed",next="",**{"global":False})
        with self.assertRaises(Problem):
            self.save("hub",version=2,request_id="done",state="completed",evidence="仍有复验",**{"global":False})
        del self.value["next"]
        self.save("hub",version=2,request_id="done",state="completed",evidence="实测 4/4",**{"global":False})
        self.assertNotIn("复验",self.call("read","settings")["markdown"])
        self.assertIn(ref,self.call("read","settings")["markdown"])

    def test_batch_swap_and_return_preserve_progress_and_quotes(self):
        for actor in ("settings","hub"):
            self.save(actor,key=actor,**{"global":False})
        args={"request_id":"pair","moves":["settings@1=hub","hub@1=settings"],"change":"互换"}
        with self.assertRaises(Problem):
            self.call("handoff","settings",**args)
        with self.assertRaises(Problem):
            self.call("handoff",**{**args,"moves":["settings@1=hub","hub@1=other"]})
        self.assertEqual(self.call("read",key="settings")["version"],1)
        receipt=self.call("handoff",**args)
        self.assertEqual([m["to"] for m in receipt["moves"]],["hub","settings"])
        self.assertTrue(self.call("handoff",**args)["replayed"])
        self.save("hub",key="settings",version=2,request_id="new",work="接班期间新进度",**{"global":False})
        back={"request_id":"return","change":"归还","batch":receipt["batch"]}
        self.call("restore",**back)
        self.assertTrue(self.call("restore",**back)["replayed"])
        with self.assertRaises(Problem):
            self.call("restore",**{**back,"request_id":"return-again"})
        result=self.call("read","settings",key="settings")
        self.assertEqual((result["owner"],result["version"]),("settings",4))
        text=Path(result["path"]).read_text(encoding="utf-8")
        for word in ("接班期间新进度","互换","归还","原文第一行"):
            self.assertIn(word,text)

    def test_combined_custody_rejects_stale_restore_as_one_unit(self):
        for actor in ("settings","hub"):
            self.save(actor,key=actor,**{"global":False})
        self.call("handoff",moves=["settings@1=lead","hub@1=lead"],request_id="combined",change="兼管")
        self.save("lead",key="hub",owner="settings",request_id="new-owner",version=2,**{"global":False})
        self.save("lead",key="hub",owner="lead",request_id="back",version=3,**{"global":False})
        with self.assertRaises(Problem):
            self.call("restore",batch="combined",request_id="stale",change="迟到恢复")
        self.assertEqual(self.call("read",key="settings")["owner"],"lead")
        self.assertEqual(self.call("read",key="hub")["version"],4)

    def test_project_boundary_and_input(self):
        for actor,fields in [("unknown",{}),("settings",{}),("lead",{"key":"../other"}),
                             ("lead",{"document":"../other.md"}),("lead",{"refs":["SCOPE-1"]})]:
            with self.assertRaises(Problem):
                self.save(actor,**fields)
        self.quotes=[]
        with self.assertRaises(Problem):
            self.save()
        self.assertEqual(self.call("list")["total"],0)


if __name__=="__main__":
    unittest.main()

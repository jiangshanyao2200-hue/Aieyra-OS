"""Operator-facing Link commands. Disposable sessions, no external delivery."""
import copy
from contextlib import redirect_stdout
import importlib
import io
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
from types import SimpleNamespace as NS
import unittest
from unittest.mock import Mock, patch

PRODUCT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(PRODUCT / name) for name in ("office/scripts","office/service","runtime")]
cli = importlib.import_module("link-office")
from shared_office import ProjectContext
from service_common import Problem


def parse(*args):
    value = cli.command_parser().parse_args(args)
    cli.validate_inputs(value)
    return value


class Formats(unittest.TestCase):
    def test_polling_does_not_return_history_or_hide_pending_work(self):
        history = [{"body":"private"*500, "state":"working","key":str(i)} for i in range(80)]
        shared = {"plans":{"total":80,"pending":1,"items":history,"delivery":{"conflict_count":1}},
                  "followups":{"pending_in":3,"incoming":history,"outgoing":history},
                  "recovery":{"handed_off":history,"mine":[{"refs":["SCOPE-1"]}]}}
        data = {"project":"os","self":{"actor_id":"a","communication":"realtime"},
                "participation":{"state":"pending","message":"private"},"station_inbox":{"total":2},
                "shared":shared, "attention":{"unread":2}, "work_report":{"summary":"private"}}
        original = copy.deepcopy(data)
        for command in ("status","inbox","work-report"):
            result = cli.compact_command_output(command,data)
            self.assertNotIn("private", json.dumps(result))
            self.assertLess(len(json.dumps(result)), 1500)
            self.assertEqual(result["shared"]["plans"]["delivery"],{"conflict_count":1})
            self.assertEqual(result["shared"]["followups"]["pending_in"],3)
            self.assertEqual(result["station_inbox"]["total"],2)
            self.assertEqual(result["self"]["communication"],"realtime")
            self.assertEqual(cli.compact_command_output(command,data,full=True),original)
        self.assertEqual(data,original)
        plan = cli.compact_command_output("plan",dict(key="p",version=3,responses={"a":"private"}),args=NS(operation="save"))
        self.assertEqual(plan,dict(key="p",version=3,responses=1))

    def test_receipts_and_delivery_failure_survive(self):
        row = dict(id="a"*64, source="sender", target="peer", state="accepted", delivery_expectation={"note":"long"*200})
        result = cli.compact_command_output("send",row)
        self.assertEqual(result,dict(id=row["id"],state="accepted"))
        row.update(state="failed",reason="adapter_required",tracking_error="unknown",reference="DM-"+row["id"])
        self.assertEqual(cli.compact_command_output("send",row)["reason"],"adapter_required")
        self.assertEqual(cli.compact_command_output("send",row)["reference"],row["reference"])
        packet = {"receipt":{"challenge":"present"},"body":"完整正文"}
        self.assertEqual(cli.compact_command_output("inbox",packet),packet)

    def test_files_stdin_and_no_normalization_of_original_text(self):
        original = "第一段\r\n第二段\n尾部 "
        with tempfile.TemporaryDirectory() as temp:
            doc = Path(temp)/"输入 文本.txt"
            doc.write_bytes(original.encode("utf-8-sig"))
            self.assertEqual(parse("send","--to","p","--request-id","r","--text-file",str(doc)).text,original)
            with patch.object(sys,"stdin",NS(buffer=io.BytesIO(doc.read_bytes()))):
                self.assertEqual(parse("quote-add","--task","t","--message-ref","m","--text-file","-").text,original)
            payload = Path(temp)/"task.json"
            payload.write_text(json.dumps(dict(title="t",scope="p",acceptance="ok")),"utf8")
            parsed = parse("publish","--body-file",str(payload),"--text-file",str(doc))
            self.assertEqual(parsed.publication["request"],original)
        self.assertEqual(parse("relay","--to","p","--request-id","r","--brief","b","--text",original).text,original)

    @unittest.skipUnless(os.name=="nt","Windows command-line forwarding")
    def test_real_cmd_multiline_retains_suffix_and_length(self):
        wrapper = PRODUCT.parent/"aieyra-link.cmd"
        # Validation happens before discovery. A truncated command loses both
        # request-id and the bad character. Never open a real station.
        text = "首行 字符\r\n末行 \x01"
        proc = subprocess.run([str(wrapper),"send","--to","fixture","--text",text,"--request-id","x"],
                              capture_output=True,creationflags=subprocess.CREATE_NO_WINDOW,timeout=15)
        self.assertEqual(proc.returncode,1)
        row = json.loads(proc.stdout)
        self.assertEqual((row["got"],row["field"],row["reason"]),(len(text),"text","control_character_U+0001"))

    def test_scope_and_limits_report_no_body(self):
        for name, value, limit in (("scope","x:y",240),("title","t"*201,200),("request","a"*401,400),
                                   ("acceptance","x"*601,600),("write_paths[0]","../wrong",240)):
            body = dict(title="t",scope="p",request="r",acceptance="ok")
            if name.startswith("write_"):
                body["write_paths"]=[value]
            else:
                body[name]=value
            with patch.object(sys,"stdin",NS(buffer=io.BytesIO(json.dumps(body).encode()))), self.assertRaises(cli.FieldError) as ctx:
                parse("publish","--text-file","-")
            error = ctx.exception.details
            self.assertEqual((error["field"],error["got"],error["max_chars"]),(name,len(value),limit))
            self.assertNotIn(value,json.dumps(error))


class Workflow(unittest.TestCase):
    def run_cli(self, station, *argv, guide=None):
        out = io.StringIO()
        guide = guide or {"origin":"fixture", "project_board":{"follow":{"steps":["take"]}},
                          "station_channels":{"running_ttl_seconds":[60,14400]}}
        with patch.dict(os.environ,CODEX_THREAD_ID="n"), patch.object(sys,"argv",["link",*argv]), \
             patch.object(cli,"discover",return_value=({}, {}, guide)), \
             patch.object(cli,"own_profile",return_value=station), redirect_stdout(out):
            code = cli.main()
        return code, json.loads(out.getvalue())

    def test_claim_alone_reminds_but_does_not_invent_a_report(self):
        station = self.seat()
        station.require_live_binding.side_effect = None
        station.require_live_binding.return_value = {"session_id":"current"}
        station.client.call.return_value = dict(acquired=True,event=dict(key="SCOPE-7"))
        code,row = self.run_cli(station,"begin","--path","ui","--brief","保留范围","--request-id","claim")
        self.assertEqual(code,0,row)
        self.assertEqual(row["report_hint"]["when"],"start")
        self.assertEqual(station.client.call.call_count,1)
        self.assertNotIn("report_committed",row)

    def test_bound_report_keeps_the_task_without_copying_a_private_summary_to_the_board(self):
        station = self.seat()
        station.require_live_binding.side_effect = None
        station.require_live_binding.return_value = {"session_id":"current"}
        station.client.call.side_effect = [
            dict(acquired=True,event=dict(key="SCOPE-7")),
            dict(session=dict(id="current",observed=1300,state="connected"),replayed=False)]
        code,row = self.run_cli(station,"begin","--path","ui","--brief","核对","--summary","本机内容",
                                "--origin","TASK-item","--request-id","claim")
        self.assertEqual(code,0,row)
        self.assertTrue(row["report_committed"])
        board, heartbeat = station.client.call.call_args_list
        self.assertNotIn("本机内容",str(board))
        self.assertEqual(heartbeat.args[1]["work_report"],{"summary":"本机内容","task":"item"})

    def test_report_reminder_uses_real_boundaries_and_does_not_renew_an_old_report(self):
        hint = cli.progress_hint
        own = dict(runtime_state="running",reported_at=1000,expected_until=1900,work_report_current=True)
        for command in ("status","turn-sync","resume"):
            args = NS(command=command)
            self.assertEqual(hint(args,dict(self=own),1050)["in_seconds"],100)
            self.assertEqual(hint(args,dict(self=own),1151)["when"],"review")
            self.assertEqual(hint(args,dict(self={**own,"expected_until":1060}),1050)["when"],"review")
            self.assertIsNone(hint(args,dict(self=own,replayed=True),1151))
            self.assertIsNone(hint(args,dict(self={**own,"runtime_state":"idle"}),1151))
        self.assertIsNone(hint(NS(command="task-checkpoint"),{},1000))
        self.assertEqual(hint(NS(command="task-checkpoint",state="working"),{},1000)["when"],"checkpoint")
        self.assertEqual(hint(NS(command="finish"),{},1000)["when"],"handoff")
        self.assertIsNone(hint(NS(command="finish"),{"error":"offline"},1000))

    def test_begin_opt_in_takes_read_message_and_reports_only_after_acquiring(self):
        station = self.seat()
        station.require_live_binding.side_effect = None
        station.require_live_binding.return_value = {"session_id":"current"}
        argv = ["begin","--take","--origin","MSG-9","--path","test.py","--brief","核验",
                "--summary","local only","--public-title","公开测试","--activity","testing",
                "--request-id","claim-9","--ttl","1800"]
        taken = {"state":"taken","reference":"MSG-9","recipient":"worker"}
        claim = dict(acquired=True,replayed=False,event=dict(key="SCOPE-7"))
        report = dict(session=dict(id="current",observed=133,state="connected"),replayed=False)
        activity = {"participation":{"state":"public","activity":"testing","question":"private"}}
        for replies, expected in (
            ([cli.Error("read_message_before_taking")],1),
            ([{"state":"completed"}],1),
            ([taken,dict(acquired=False,error="board_scope_conflict")],1),
            ([taken,dict(claim,replayed=True)],0),
            ([taken,claim,cli.Error("offline")],1),
            ([taken,claim,report,cli.Error("agent_consent_needed")],1),
            ([taken,claim,report,activity],0)):
            station.client.reset_mock()
            station.client.call.side_effect = copy.deepcopy(replies)
            code, row = self.run_cli(station,*argv)
            self.assertEqual(code,expected,row)
            calls = station.client.call.call_args_list
            self.assertEqual([c.args[1].get("action",c.args[0]) for c in calls],
                             ["follow","begin","heartbeat","participation"][:len(replies)])
            self.assertEqual(calls[0].args[1]["step"],"take")
            self.assertNotIn("private",str(row))
            if len(replies) >= 2:
                self.assertEqual(row["taken"],"MSG-9")
                self.assertNotIn("summary",calls[1].args[1])
            if len(replies) >= 3:
                self.assertEqual(row["event"]["key"],"SCOPE-7")
                self.assertTrue(row["acquired"])
                self.assertEqual(calls[2].args[1]["work_report"],
                    {"summary":"local only","public_title":"公开测试","ttl":1800})
                if expected:
                    self.assertIn("retry",row)
            if len(replies) == 4:
                self.assertEqual(set(calls[3].args[1]), {"action","session_id","activity"})
                self.assertEqual(row["runtime_state"],"running")
        with self.assertRaises(cli.Error):
            parse("begin","--take","--origin","TASK-1","--path","p","--brief","b","--request-id","r")
        with self.assertRaises(cli.Error):
            parse("begin","--activity","testing","--path","p","--brief","b","--request-id","r")

    def test_turn_sync_reuses_empty_snapshot_preserves_mail_and_does_not_ack(self):
        station = self.seat()
        station.require_live_binding.side_effect = None
        station.require_live_binding.return_value = {"session_id":"current"}
        args = parse("turn-sync","--focus","--report-state","running","--summary","local",
                     "--public-title","标题","--activity","editing","--request-id","work-1")
        plans = {"items":[dict(pending=True,key=str(i),state="completed",version=2) for i in range(30)],
                 "pending":30,"delivery":{"blocked":1}}
        shared = {"plans":plans, "participation":{"state":"public","source_requested":True}}
        for pending in (0,1,None):
            station.client.reset_mock()
            view = {"project":"os","self":{"actor_id":"worker"}}
            if pending is not None:
                view["station_inbox"]={"total":pending,"next_id":"m" if pending else None}
            receipt = {"id":"m","body":"full original","receipt":{"challenge":"required"}}
            station.client.call.side_effect = [{"participation":{"activity":"editing"}},
                                               {"total":1,"messages":[{"id":"m"}]},receipt]
            with patch.object(cli,"status",return_value=view), \
                 patch.object(cli,"project_share",return_value=shared), \
                 patch.object(cli,"inbox_mentions",return_value={"status":"available","items":[]}), \
                 patch.object(cli.adapter_cli,"report_work",return_value={"work_report":{},"replayed":False}) as submit:
                row = cli.turn_sync(station,args,{"station_inbox":True},"n")
            self.assertEqual(submit.call_args.args[6],"标题")
            self.assertEqual(row["activity"],"editing")
            routes=[c.args[0] for c in station.client.call.call_args_list]
            self.assertEqual(routes,["office/board"] + (["office/receive"]*2 if pending != 0 else []))
            self.assertEqual(row["messages"],[receipt] if pending != 0 else [])
            self.assertEqual(row["attention"]["plan_changes"],30)
            self.assertEqual(row["shared"]["plans"]["delivery"]["blocked"],1)
            self.assertLessEqual(len(row["shared"]["plans"]["read"]),3)
            self.assertEqual(row["shared"]["plans"]["read_more"],27)

    def test_send_inbox_by_default_and_realtime_by_request(self):
        station = self.seat()
        station.seat.return_value["session_id"] = "current"
        station.require_live_binding.side_effect = None
        station.require_live_binding.return_value = {"session_id":"current"}
        guide = {"origin":"fixture","station_channels":{"window_protocol":"verified"}}
        presence = {"stations":[dict(actor_id="p",connected=True,communication="realtime",
                                    inbound="acknowledged",runtime_state="running")]}
        for flags,priority,expect in (([], "normal","next_turn_or_inbox"),
                                      (["--priority","urgent"],"urgent","immediate_window"),
                                      (["--priority","silent"],"silent","none")):
            station.client.reset_mock()
            station.client.call.side_effect = [dict(id="d",state="accepted"),presence]
            code,row = self.run_cli(station,"send","--to","p","--request-id","msg","--text","hello",
                                    "--full",*flags,guide=guide)
            self.assertEqual(code,0,row)
            route,payload = station.client.call.call_args_list[0].args
            self.assertEqual((route,payload["priority"]),("office/send",priority))
            self.assertEqual(row["delivery_expectation"]["expect_reply"],expect)

    def test_mention_single_awareness_and_receipt_independence(self):
        station = self.seat()
        station.require_live_binding.side_effect = None
        station.require_live_binding.return_value = {"session_id":"current"}
        args = parse("relay","--to","p","--request-id","reply","--brief","short","--text","hello")
        message = {"seq":5,"id":"original"}
        for presence in (cli.Error("unavailable"),{},{"stations":[dict(actor_id="p",connected=True,
                                 communication="realtime",inbound="acknowledged",runtime_state="running")]}):
            station.client.reset_mock()
            station.client.call.side_effect = [dict(message),presence]
            row = cli.relay(station,args)
            self.assertEqual(row["reference"],"MSG-5")
            self.assertEqual([c.args[0] for c in station.client.call.call_args_list],
                             ["center/message","office/awareness"])
            self.assertEqual(row["notification"],dict(mode="on_demand",state="stored",sequence=5))
            self.assertEqual(row["delivery_expectation"]["expect_reply"],
                             "next_turn_or_inbox" if isinstance(presence,dict) and presence else "offline_or_unknown")

    def test_mention_window_alert_requires_realtime_and_verified_recipient(self):
        station = self.seat()
        station.require_live_binding.side_effect = None
        station.require_live_binding.return_value = {"session_id":"current"}
        for mode,inbound,alert in (("--on-demand","acknowledged",False),
                                   ("--realtime","pending",False),("--realtime","acknowledged",True)):
            args = parse("relay","--to","p","--request-id","reply","--brief","short","--text","hello",mode)
            presence = {"stations":[dict(actor_id="p",communication="realtime",inbound=inbound)]}
            station.client.reset_mock()
            station.client.call.side_effect = [{"seq":5,"id":"original"},presence,{"id":"notice","state":"accepted"}]
            row = cli.relay(station,args)
            sent = [c.args[1] for c in station.client.call.call_args_list if c.args[0]=="office/send"]
            self.assertEqual([s["priority"] for s in sent],["urgent"] if alert else [])
            self.assertEqual(row["notification"]["mode"],"realtime" if alert else "on_demand")

    def test_same_window_reuse_different_windows_and_historical_seats(self):
        with tempfile.TemporaryDirectory() as root:
            guide={"station_profile_dir":root,"origin":"fixture"}
            def path(native):
                return cli.existing_profile(guide,"office","os","codex",native)
            def seat(actor,native,state="active"):
                return dict(actor_id=actor,project="os",membership_state=state,station_binding=dict(native_session_id=native))
            seats=[seat("archived","n","archived")]
            with patch.object(cli,"get",return_value={"seats":seats}):
                first=path("n")
                first.write_text(json.dumps(dict(host="codex",actor_id="one")),encoding="utf8")
                seats.append(seat("one","n"))
                self.assertEqual(path("n"),first)
                second=path("m")
                self.assertNotEqual(second, first)
                second.write_text(json.dumps(dict(host="codex",actor_id="two")),encoding="utf8")
                seats.append(seat("two","m"))
                self.assertEqual(path("m"),second)
                seats[1]["station_binding"]["native_session_id"]="m"
                with self.assertRaises(cli.Error) as ctx:
                    path("m")
                self.assertEqual(ctx.exception.code,"multiple_active_native_stations")
                seats[2]["station_binding"]["native_session_id"]="n"
                self.assertEqual(path("n"),second)
                self.assertEqual(path("m"),first)
                self.assertEqual(seats[0]["membership_state"],"archived")

    def test_dispatch_uses_one_atomic_publication_and_stable_request_id(self):
        station=self.seat()
        station.require_live_binding.side_effect=None
        station.require_live_binding.return_value={"session_id":"own"}
        station.client.call.return_value=dict(task={"id":"task-t"},delivery={"state":"queued"})
        argv=["dispatch","--to","peer","--project","os","--request-id","once","--title","分工",
              "--scope","one","--path","one/a.py","--request","改动","--acceptance","验收",
              "--quote","quote-one","--quote","quote-one"]
        for _ in range(2):
            code,row=self.run_cli(station,*argv)
            self.assertEqual((code,row["task_id"]),(0,"task-t"))
        calls=station.client.call.call_args_list
        self.assertEqual(len(calls),2)
        self.assertEqual(calls[0],calls[1])
        route,payload=calls[0].args
        self.assertEqual(route,"office/task-publish")
        self.assertEqual(payload["references"],["quote-one"])
        self.assertEqual(payload["request_id"],"once")
        self.assertEqual(payload["write_paths"],["one/a.py"])
        station.client.call.side_effect=cli.Error("task_dispatch_leader_required")
        self.assertEqual(self.run_cli(station,*argv),(1,{"error":"task_dispatch_leader_required"}))
        self.assertEqual(station.client.call.call_count,3)

    def test_checkpoint_pulls_only_file_counts_and_preserves_receipt_when_busy(self):
        station = self.seat()
        station.require_live_binding.side_effect = None
        station.require_live_binding.return_value = {"session_id":"current"}
        guide = {"origin":"fixture","station_inbox":{"file_checkpoints":True}}
        counts = dict(files=2,conflicts=1,intersections=0,handoffs=1)
        for response in ({"events":["files"],"counts":{**counts,"body":"private"}},cli.Error("office_wait_busy")):
            station.client.reset_mock()
            station.client.call.side_effect = [{"task":"task-t","version":4},response]
            with patch.object(cli,"resume_generic_session",return_value=False):
                code,row = self.run_cli(station,"task-checkpoint","--task","task-t",guide=guide)
            self.assertEqual((code,row["version"]),(0,4))
            self.assertEqual(row["file_scope"],counts if isinstance(response,dict) else
                             {"available":False,"retry":"wait --events files --hook"})
            self.assertEqual([c.args[0] for c in station.client.call.call_args_list],
                             ["office/task-checkpoint","office/wait"])
            self.assertEqual(station.client.call.call_args.args[1],
                             {"session_id":"current","events":["files"],"timeout":0})

    def test_wait_hook_never_resumes_or_reads_and_hints_are_counts_only(self):
        station=self.seat()
        station.require_live_binding.side_effect=None
        station.require_live_binding.return_value={"session_id":"own"}
        station.client.call.return_value={"events":["inbox"],"counts":{"inbox":1,"body":"private"}}
        with patch.object(cli.station_mail,"resume_expired") as resume:
            code,row=self.run_cli(station,"wait","--hook","--events","inbox")
            self.assertEqual((code,row),(0,{"events":["inbox"],"counts":{"inbox":1}}))
            resume.assert_not_called()
        station.client.call.assert_called_once_with("office/wait",{"session_id":"own","events":["inbox"],"timeout":0})
        queue=dict(total=3,by_priority=dict(urgent=2,normal=1,private=5),messages=[{"body":"private"}])
        self.assertEqual(cli.station_mail.inbox_hint(queue),
                         dict(urgent=2,normal=1,total=3,read="inbox --read-next 5"))
        self.assertIsNone(cli.station_mail.inbox_hint({"total":0}))

    def test_no_private_fields_or_duplicate_transmission_in_dispatch_hint(self):
        station=self.seat()
        station.require_live_binding.side_effect=None
        station.require_live_binding.return_value={"session_id":"old"}
        station.client.call.side_effect=[{"task":{"id":"task-1"}},
            {"total":1,"by_priority":{"urgent":1,"normal":0},"messages":[{"body":"private"}]}]
        code,row=self.run_cli(station,"dispatch","--to","peer","--request-id","once","--title","task",
            "--scope","one","--text","work","--acceptance","ok",
            guide={"origin":"fixture","station_inbox":{"route":"office/receive"}})
        self.assertEqual((code,row["inbox_hint"]["urgent"]),(0,1))
        self.assertNotIn("private",str(row))
        self.assertEqual([c.args[0] for c in station.client.call.call_args_list],
                         ["office/task-publish","office/receive"])
        self.assertNotIn("id",station.client.call.call_args_list[1].args[1])

    def test_agenda_reads_fresh_projection_only_on_request_and_does_not_reveal_identifiers(self):
        station=self.seat()
        station.client.call.return_value={"project":"os","participation":{"state":"public"}}
        with patch.object(cli,"get",return_value={"project":"os","agenda_policy":"os-agenda/2",
                "co_creation_leader":None,"development":[{"brief":"private"}]}) as fetch:
            code,row=self.run_cli(station,"agenda")
            self.assertEqual((code,row["sync"]["state"]),(0,"leader_required"))
            self.assertNotIn("private",str(row))
            fetch.assert_called_once()
        with patch.object(cli,"get",side_effect=OSError()):
            code,row=self.run_cli(station,"agenda")
            self.assertEqual(row["sync"]["state"],"unknown")
            self.assertEqual(row["participation"]["state"],"public")

    def seat(self, host="codex"):
        station = Mock()
        station.p = dict(actor_id="worker",seat_id="s",host=host,project="os")
        station.state.return_value = dict(status="connected",session_id="old",native_session_id="n")
        station.seat.return_value = dict(id="s",selectable=True,epoch=4,station_binding=dict(native_session_id="n"))
        station.client.url = "fixture"
        station.ensure.return_value = dict(status="connected")
        station.require_live_binding.side_effect = [cli.Error("join_own_current_native_first"),
                                                   {"session_id":"current"},{"session_id":"current"}]
        station.client.call.return_value = {"session":dict(state="expired",seat_id="s",seat_epoch=4,
                                                           actor_id="worker",native_session_id="n")}
        return station

    def test_only_expired_same_owner_resumes_before_publish_and_quote(self):
        with patch.dict(os.environ, CODEX_THREAD_ID="n"):
            for host in ("codex","generic"):
                for command,route in (("publish","office/task-publish"),("quote-add","office/quotes")):
                    station = self.seat(host)
                    station.client.call.side_effect = [station.client.call.return_value,{"id":"done","owners":["worker"]}]
                    params = ["--body-file","-"] if command=="publish" else ["--task","t","--message-ref","m","--text","text"]
                    argv = ["link",command,*params,"--project","os","--host",host,"--native-session-id","n"]
                    output = io.StringIO()
                    guide = dict(origin="fixture",station_channels=dict(quote_task_owner=True))
                    payload = dict(title="t",scope="p",request="r",acceptance="ok")
                    with patch.object(sys,"argv",argv),patch.object(cli,"discover",return_value=({}, {},guide)), \
                         patch.object(cli,"own_profile",return_value=station),redirect_stdout(output), \
                         patch.object(sys,"stdin",NS(buffer=io.BytesIO(json.dumps(payload).encode()))):
                        self.assertEqual(cli.main(),0,output.getvalue())
                    self.assertTrue(json.loads(output.getvalue())["resumed_after_expiry"])
                    writes = [c.args[1] for c in station.client.call.call_args_list if c.args[0]==route]
                    self.assertEqual([p["session_id"] for p in writes],["current"])
                    station.ensure.assert_called_once()
            for attr,bad in (("seat_epoch",3),("actor_id","other"),("state","disconnected"),("native_session_id","m")):
                station = self.seat()
                station.client.call.return_value["session"][attr] = bad
                with self.assertRaises(cli.Error):
                    cli.project_session(station,"n",writing=True)
                station.ensure.assert_not_called()

    def test_ack_all_only_presented_for_this_live_binding(self):
        station = self.seat()
        page = [dict(id=k,state=state,target=target) for k,state,target in
                [("a","presented","worker"),("b","awaiting_read","worker"),("c","presented","peer")]]
        station.client.call.side_effect = [dict(messages=page,total=3),
            dict(receipt=dict(id="a",native_session_id="n",challenge="c")),dict(state="acknowledged",id="a")]
        address = dict(session_id="s",native_session_id="n")
        self.assertTrue(parse("inbox","--ack-all").ack_all)
        result = cli.station_mail.ack_presented(station,"n",address)
        self.assertEqual(result,dict(acknowledged=1,ids=["a"],remaining=2))
        self.assertEqual(station.client.call.call_count,3)
        station.client.call.assert_called_with("office/ack",{**address,"id":"a","challenge":"c"})
        station.client.call.side_effect = [dict(messages=page,total=3),
            dict(receipt=dict(id="a",native_session_id="other",challenge="c"))]
        self.assertEqual(cli.station_mail.ack_presented(station,"n",address)["error"],"office_ack_partial")

    def test_start_reports_running_after_claim_and_finish_requires_accepted(self):
        station = self.seat()
        station.require_live_binding.side_effect = None
        station.require_live_binding.return_value = dict(session_id="current")
        station.client.call.return_value = dict(task=dict(id="t",status="doing",version=2,title="任务"))
        with patch.object(sys,"argv",["link","task-start","--task","t"]),patch.dict(os.environ,CODEX_THREAD_ID="n"), \
             patch.object(cli,"discover",return_value=({}, {},{"origin":"fixture"})),patch.object(cli,"own_profile",return_value=station), \
             patch.object(cli.adapter_cli,"report_work",return_value={"runtime_state":"running"}) as report,redirect_stdout(io.StringIO()):
            self.assertEqual(cli.main(),0)
            self.assertEqual(report.call_args.args[1:5],("current","running","任务","t"))
        args=parse("task-report","--task","t","--brief","b","--evidence","e","--request-id","r","--finish","SCOPE-1")
        self.assertEqual(args.state,"completed")
        with patch.object(cli,"project_share",return_value=dict(event=dict(key="BOARD-3"))) as board:
            cli.finish_report(station,args,{},dict(task=dict(status="blocked")))
            board.assert_not_called()
            result = dict(task=dict(status="accepted"))
            cli.finish_report(station,args,{},result)
            self.assertEqual(result["finished"],["BOARD-3"])

    def test_quote_owner_is_atomic_and_repeats_preserve_progress(self):
        db = sqlite3.connect(":memory:")
        self.addCleanup(db.close)
        db.row_factory = sqlite3.Row
        db.executescript("""CREATE TABLE tasks(id,project,assignee,owner);
            CREATE TABLE actors(id,revoked);
            INSERT INTO tasks VALUES('t','os','worker',NULL);
            INSERT INTO actors VALUES('worker',0),('other',0),('revoked',1);""")
        context=ProjectContext(NS(hub=NS(client=NS(store=NS(db=lambda:db)))))
        context.project=Mock(return_value=(None,{"id":"os"}))
        def add(key,**fields):
            return context.quotes(dict(actor_id="leader"),{},dict(project="os",source_session="n",
                                  id=key,message_ref=key,task="t",text="逐字原文",**fields))
        self.assertEqual(add("first")["owners"],["worker"])
        self.assertEqual(add("second",owner="other")["owners"],["other"])
        with self.assertRaises(Problem):
            add("third",owner="revoked")
        self.assertEqual(db.execute("SELECT count(*) FROM link_task_quotes").fetchone()[0],2)
        db.execute("UPDATE link_quote_progress SET revision=2, pending=0,parts=json_set(parts,'$[0].state','done') WHERE quote='first'")
        db.commit()
        self.assertTrue(add("first")["reused"])
        with self.assertRaises(Problem):
            add("first",owner="other")
        row = db.execute("SELECT * FROM link_quote_progress WHERE quote='first'").fetchone()
        self.assertEqual((row["actor"],row["revision"],row["pending"]),("leader",2,0))

if __name__=="__main__":
    unittest.main()

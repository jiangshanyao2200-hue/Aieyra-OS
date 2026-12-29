"""Seed the OS replay's own office, using the same enrollment and archive protocols as Link."""
import hashlib
import importlib
import json
import os
from pathlib import Path
import re
import sys
from time import monotonic, sleep, time
from urllib.request import ProxyHandler, Request, build_opener
from uuid import uuid4

root = Path(os.environ["AIEYRA_LINK_TEST_ROOT"]).resolve()
scratch = Path(os.environ["TEMP"]).resolve()
origin = sys.argv[1]
product = Path(__file__).resolve().parents[2] / "Program/official/link"
assert root.is_relative_to(scratch) and scratch.name.startswith("aieyra-ui-session-")
assert re.fullmatch(r"http://127\.0\.0\.1:[1-9][0-9]{0,4}", origin)
assert int(origin.rsplit(":", 1)[-1]) not in (17932, 17935, 17936)
sys.path.insert(0, str(product / "product/office/scripts"))
cli = importlib.import_module("link-office")
http = build_opener(ProxyHandler({}), cli.station_cli.CLIENT.NoRedirect())


def read(route):
    with http.open(origin + route, timeout=5) as response:
        return json.load(response)


health = read("/api/health")
guide = read("/api/office/guide")
assert Path(health["source_root"]).resolve() == product.resolve()
assert Path(guide["station_profile_dir"]).resolve() == root / "agents/stations"
assert guide["origin"] == origin
recovery=read("/api/watchdog")["station_recovery"]["delivery"]
fixture_config=json.loads((root/"config/control.json").read_text(encoding="utf-8-sig"))
assert recovery == ("station_inbox" if fixture_config.get("station_inbox_probes") is True else "passive")
headers = {"Origin": origin, "Content-Type": "application/json", "X-Control-CSRF": read("/api/session")["csrf"]}


def post(route, **body):
    with http.open(Request(origin + route, json.dumps(body).encode(), headers), timeout=10) as response:
        return json.load(response)


def manage(action, **payload):
    return post("/api/management", action=action, payload={**payload, "request_id": uuid4().hex})


class Peer:
    # AI-CHAIN: hub.replays -> link.channel | 用隔离工位实测首发、本人签收、重复接入和按需补读 | link | link.channel
    def __init__(self, label, project, name, host="generic"):
        self.native = "aidebug-" + label
        profile = root / "agents/stations" / (self.native + ".json")
        link = cli.station_cli.create_station(profile, name=name, project=project, root=source,
            host=host, native=self.native, port=guide["port"], working=False, lease=False)
        assert link["status"] == "connected"
        self.station = cli.station_cli.Station(profile)
        assert self.station.client.url == origin
        self.actor, self.seat = (self.station.p[k] for k in ("actor_id", "seat_id"))
        self.session = self.station.require_live_binding(self.native)["session_id"]
        if host != "generic":
            self.post("office/self-test", host=host)

    def post(self, route, **body):
        return self.station.client.call(route, {"session_id": self.session, **body})

    def receive(self, delivery):
        cutoff = monotonic() + 12
        while monotonic() < cutoff:
            for row in self.post("office/receive", native_session_id=self.native)["messages"]:
                if row["id"] == delivery:
                    packet = self.post("office/receive", native_session_id=self.native, id=delivery)
                    return packet["receipt"]
            sleep(.12)
        raise RuntimeError("fixture message not delivered to its station")


source = root / "aidebug"
symbol_brief = "核对本地资料与新版工位图标的显示效果。只在完整简报查看后续说明。"
if sys.argv[2:] == ["report-symbol"]:
    station = cli.station_cli.Station(root / "agents/stations/aidebug-other.json")
    assert station.client.url == origin
    session = station.require_live_binding("aidebug-other")["session_id"]
    result = cli.adapter_cli.report_work(station, session, "running", symbol_brief, None, uuid4().hex)
    print(json.dumps({"at": result["observed"], "seat": station.p["seat_id"]}))
    sys.exit(0)

if len(sys.argv) == 4 and sys.argv[2] == "native-probe-inbox":
    station = cli.station_cli.Station(root / "agents/stations/aidebug-native-unreachable.json")
    native = station.state()["native_session_id"]
    session = station.require_live_binding(native)["session_id"]
    pending = station.client.call("office/receive", {"session_id": session, "native_session_id": native})["messages"]
    after = float(sys.argv[3])
    print(json.dumps({"misrouted": sum(row["request_id"].startswith("recover-") and row["created"] >= after
                                        for row in pending)}))
    sys.exit(0)


def probe_detail(client, args, message_id, deadline, reviews):
    # Only this isolated read may be repeated. Never replay a submission or an acknowledgement.
    query = {**args, "id": message_id}
    start = monotonic()
    try:
        return client.call("office/receive", query)
    except cli.station_cli.Error as exc:
        now = monotonic()
        if exc.code != "connection_unconfirmed_query_original_request" or now + client.timeout >= deadline:
            raise
        reviews.append({"code": exc.code, "elapsed_ms": round((now - start) * 1000)})
    return client.call("office/receive", query)


if len(sys.argv) == 4 and sys.argv[2] == "complete-worker":
    station = cli.station_cli.Station(root / "agents/stations/aidebug-worker.json")
    assert station.client.url == origin
    session = station.require_live_binding("aidebug-worker")["session_id"]
    cli.report_task(station, sys.argv[3], "completed", "画布复核完成", uuid4().hex, "检查完成",
        completed="核对当前状态和简报", remaining="无")
    station.client.call("heartbeat", {"session_id": session, "request_id": uuid4().hex, "runtime_state": "idle"})
    # Transport heartbeat alone is not proof of idle. Answer the live office
    # status request for this binding, as a listening worker would do.
    args = {"session_id": session, "native_session_id": "aidebug-worker"}
    deadline = monotonic() + 28
    detail_reviews = []
    acknowledged = 0
    idle_since = None
    ack_after = None
    while monotonic() < deadline:
        pending = station.client.call("office/receive", args)["messages"]
        for row in pending:
            if not row["request_id"].startswith("recover-"):
                continue
            packet = probe_detail(station.client, args, row["id"], deadline, detail_reviews)
            ack_after = time()
            receipt = station.client.call("office/ack", {"session_id": session, **packet["receipt"]})
            assert receipt["state"] == "acknowledged"
            acknowledged += 1
        endpoint = origin + "/api/local-stations?view=canvas"
        with build_opener(ProxyHandler({})).open(endpoint, timeout=3) as response:
            seat = next(s for s in json.load(response)["seats"] if s["id"] == station.p["seat_id"])
        # A previous ack can be cached until the next recovery sweep. The
        # post-completion probe must have been delivered and answered here.
        # A renewed binding can trigger another status request on the next
        # five-second sweep. Keep the listener alive until that sweep passes.
        presence = seat.get("presence") or {}
        if (ack_after is not None and presence.get("state") == "idle"
                and presence.get("at", 0) >= ack_after):
            if idle_since is None:
                idle_since = monotonic()
            if monotonic() - idle_since >= 5.5:
                break
        else:
            idle_since = None
        sleep(.45)
    else:
        raise RuntimeError(f"worker idle receipt absent after {acknowledged} acknowledgements")
    print(json.dumps({"seat": station.p["seat_id"], "acknowledged": acknowledged, "detail_reviews": detail_reviews}))
    sys.exit(0)
if len(sys.argv) == 3 and sys.argv[2] == "announce-worker":
    # This fixture has no background lease. Only speak once the worker
    # has actually reported on the ready canvas, after initial layout.
    worker = cli.station_cli.Station(root / "agents/stations/aidebug-worker.json")
    lead = cli.station_cli.Station(root / "agents/stations/aidebug-lead.json")
    assert worker.client.url == lead.client.url == origin
    worker.client.call("center/message", {"project":"os", "kind":"handoff",
        "mentions":[lead.p["actor_id"]], "body":"AIDEBUG_PRIVATE_BODY", "brief":"画布记录已核对", "request_id":uuid4().hex})
    print(json.dumps({"seat":worker.p["seat_id"]}))
    sys.exit(0)


if len(sys.argv) == 4 and sys.argv[2] == "report-active-worker":
    # A live peer reports progress while the separate probe seat is silent.
    station = cli.station_cli.Station(root / "agents/stations/aidebug-worker.json")
    assert station.client.url == origin
    session = station.require_live_binding("aidebug-worker")["session_id"]
    result = cli.adapter_cli.report_work(station, session, "running", "正在检查详情读位", sys.argv[3],
        uuid4().hex, "工位详情")
    print(json.dumps({"at": result["observed"], "seat": station.p["seat_id"]}))
    sys.exit(0)


if len(sys.argv) == 3 and sys.argv[2] in ("renew-probe-seat", "ack-probe", "report-probe-seat"):
    station = cli.station_cli.Station(root / "agents/stations/aidebug-silent.json")
    native = station.state()["native_session_id"]
    session = station.require_live_binding(native)["session_id"]
    if sys.argv[2] == "renew-probe-seat":
        result = station.client.call("heartbeat", {"session_id": session, "request_id": uuid4().hex})
        print(json.dumps({"state": result["session"]["state"], "at": result["session"]["observed"]}))
        sys.exit(0)
    if sys.argv[2] == "report-probe-seat":
        result = cli.adapter_cli.report_work(station, session, "running", "刚刚开始核对本轮探测回执。", None,
            uuid4().hex, "复核探测")
        print(json.dumps({"at": result["observed"]}))
        sys.exit(0)
    args = {"session_id": session, "native_session_id": native}
    pending = station.client.call("office/receive", args)["messages"]
    rows = [row for row in pending if row["request_id"].startswith("recover-")]
    assert len(rows) == 1, rows
    packet = station.client.call("office/receive", {**args, "id": rows[0]["id"]})
    result = station.client.call("office/ack", {"session_id": session, **packet["receipt"]})
    assert result["state"] == "acknowledged", result
    print(json.dumps({"id": rows[0]["id"]}))
    sys.exit(0)
def replay_lead():
    # The fixture has no background lease. Report only at actual duties so a
    # slow replay cannot put its first heartbeat on the expiry boundary.
    writer = cli.station_cli.Station(root / "agents/stations/aidebug-lead.json")
    assert writer.client.url == origin
    writer.ensure("aidebug-lead", require_existing_binding=True)
    writer.require_live_binding("aidebug-lead")
    return writer


if sys.argv[2:] == ["channels"]:
    assert guide["station_channels"] and guide["project_board"]
    if (scratch/"Project").is_dir() and Path(next(p["root"] for p in guide["projects"] if p["id"]=="os")).resolve()==scratch/"Project":
        source = scratch/"Project"
        manage("project-register",id="aieyra-ui",name="素材库",root=str(source),version=0)
    left = Peer("turn", "os", "首页开发")
    right = Peer("manual", "os", "接口接入")
    for peer, client, mode in ((left,"agy","turn_end"), (right,"gemini","manual")):
        result = peer.post("office/self-test",host="generic",client=client,engineer=client.title())
        assert result["channel"]["receive_mode"] == mode and result["inbound"] == "station_inbox"
        assert result["first_send"]=="accepted" and result["receipt"]=="awaiting_read" and result["communication"]=="on_demand"
        again=peer.post("office/self-test",host="generic",client=client)
        assert again["delivery_id"]==result["delivery_id"]
        # Explicit self-tests are read from their receipt, outside normal work mail.
        assert all(m["id"]!=result["delivery_id"] for m in peer.post("office/receive",native_session_id=peer.native)["messages"])
        receipt=peer.post("office/receive",native_session_id=peer.native,id=result["delivery_id"])["receipt"]
        assert peer.post("office/ack",**receipt)["state"]=="acknowledged"
        checked=peer.post("office/self-test",host="generic",client=client)
        assert checked["receipt"]=="acknowledged" and checked["communication"]=="on_demand"
    cli.adapter_cli.report_work(left.station,left.session,"running","核对首页的交互细节",None,uuid4().hex,ttl=1800)
    canvas=read("/api/local-stations")
    verified=next(s for s in canvas["seats"] if s.get("actor_id")==left.actor)
    report=verified["runtime"]["work_report"]
    assert abs(report["expected_until"]-report["at"]-1800)<1 and verified["link_test"]["communication"]=="on_demand"
    cli.adapter_cli.report_work(right.station,right.session,"idle","已核对接口",None,uuid4().hex)
    for sender,recipient,mode in ((left,right,"manual"),(right,left,"turn_end")):
        send=dict(target=recipient.actor,request_id=uuid4().hex,body="等待主动查收",priority="urgent")
        item=sender.post("office/send",**send)
        assert item["state"]=="awaiting_read" and item["receive_mode"]==mode
        assert sender.post("office/send",**send)["id"]==item["id"]
        receipt=recipient.receive(item["id"])
        assert recipient.post("office/ack",**receipt)["state"]=="acknowledged"
        ref="DM-"+item["id"]
        requested=sender.post("office/board",action="follow",ref=ref,step="request")
        assert requested["state"]=="read" and requested["action_required"]
        returned=sender.post("office/board",action="follow",ref=ref,step="recall",proof="原工位完成独立复验")
        assert returned["state"]=="recalled" and returned["read_at"]==requested["read_at"]
        assert "finished" not in returned and "taken" not in returned
        assert recipient.post("office/board",action="follow",ref=ref,step="show")==returned
    silent=left.post("office/send",target=right.actor,request_id=uuid4().hex,body="静默记录",priority="silent")
    assert silent["state"]=="recorded"
    claim=dict(action="begin",paths=["Client/Home"],brief="调整首页的消息区域",request_id=uuid4().hex)
    row=left.post("office/board",**claim)
    assert row["acquired"] and left.post("office/board",**claim)["replayed"]
    conflict=right.post("office/board",**{**claim,"paths":[r"client\home\panel.mjs"]})
    assert not conflict["acquired"] and conflict["conflicts"][0]["actor"]==left.actor
    issue=right.post("office/board",action="issue",brief="请核对上一回合的收件时间",target=left.actor,
                     category="delivery",request_id=uuid4().hex)["event"]
    assert issue["diagnostic"]["state"]=="running" and issue["diagnostic"]["receive_mode"]=="turn_end"
    left.post("office/board",action="note",ref=issue["seq"],brief="已查收，正在核对记录",request_id=uuid4().hex)
    sync=left.post("office/board",action="sync",limit=2)
    assert sync["more"] and sync["seen"]==0
    assert left.post("office/board",action="sync",through=sync["next"])["unread"]==1
    other=right.station.client.call("office/board",query={"view":"preview"})
    assert other["seen"]==0 and "native_session_id" not in json.dumps(other)
    assert other["recovery"]["occupied"][0]["refs"]==["SCOPE-1"]
    assert other["recovery"]["occupied"][0]["paths"]==["Client/Home"]
    assert other["issues"][0]["key"]=="ISSUE-2"
    assert right.post("office/board",action="lookup",ref="ISSUE-2")["related"][0]["parent"]=="ISSUE-2"
    assert not read("/api/station-board?project=aieyra-ui")["events"]
    right.post("office/self-test",host="generic",client="api",receive_mode="send_only")
    check=right.station.client.call("office/board",query={"target":right.actor})["stations"][0]
    assert check["receive_mode"]=="send_only" and check["state"]=="idle"
    if source==scratch/"Project":
        lead = Peer("coordination","os","协作负责人")
        lead.post("office/self-test",host="generic",client="api",receive_mode="manual")
        manage("governance-grant",actor_id=lead.actor,role="leader",projects=["os"],version=0,reason="隔离工单互斥检查")
        def assign(scope):
            published=lead.post("office/task-publish",project="os",title="核对共享工作范围",brief="检查工单范围",
                request="隔离验证",acceptance="只拦截重叠修改",scope=scope,assignee=right.actor,request_id=uuid4().hex)
            return published["task"]["id"]
        busy=assign("client/home/toolbar")
        try:
            right.post("office/task-start",task=busy)
        except cli.Error as err:
            assert err.code=="board_scope_conflict",err.code
        else:
            raise AssertionError("formal task bypassed reservation")
        independent=assign("client/api")
        assert right.post("office/task-start",task=independent)["task"]["status"]=="doing"
        conflict=left.post("office/board",action="begin",paths=["Client/API"],brief="核对工单占用",request_id=uuid4().hex)
        assert not conflict["acquired"] and conflict["conflicts"][0]["task"]==independent
        cli.adapter_cli.report_work(right.station,right.session,"running","核对接口并行写入",independent,uuid4().hex)
        assert len(left.station.client.call("office/board",query={"view":"diagnose"})["stations"])==5
    from project_plans import run as plan
    if source==scratch/"Project":
        writer=lead.station
    else:
        writer = replay_lead()
    plan_view=cli.shared_view(writer,guide)
    assert Path(plan_view["shared_folder"]).resolve().is_relative_to(scratch)
    plan(plan_view,"save",dict(key="delivery",version=0,title="联合校验样本",work="核对当前分工",
         criteria="同版复验",next="运行检查",change="初版",request_id=uuid4().hex,**{"global":True}),
         [{"id":"sample","text":"隔离计划的原话样本"}])
    recipient=cli.shared_view(left.station,guide)
    plan(recipient,"read",{"key":"delivery"})
    plan(recipient,"ack",{"key":"delivery","version":1,"adjustment":"核验首页"})
    plan(cli.shared_view(right.station,guide),"read",{"key":"delivery"})
    print(json.dumps({"left":left.actor,"right":right.actor,"claims":len(sync["claims"]),
                      "issues":len(sync["issues"]),"unread":other["unread"]}))
    sys.exit(0)

if sys.argv[2:] == ["lead-link"]:
    canvas = read("/api/local-stations?view=canvas")
    duty = next(d for d in canvas["fixed_stations"] if d["id"] == "maintainer")
    lead = next(s for s in canvas["seats"] if s["actor_id"] == duty["core"])
    assert duty["assigned"] != lead["actor_id"]
    writer = replay_lead()
    assert writer.p["actor_id"] == lead["actor_id"]
    manage("seat-update", id=lead["id"], version=lead["version"], name="总负责人")
    manage("fixed-duty-assign", duty="maintainer", actor=lead["actor_id"], version=duty["version"])
    print(json.dumps({"actor": lead["actor_id"], "count": sum(s["project"] == "os" for s in canvas["seats"])}))
    sys.exit(0)

if sys.argv[2:] == ["lead-all"]:
    canvas = read("/api/local-stations?view=canvas")
    center = next(d for d in canvas["fixed_stations"] if d["id"] == "center")
    lead = next(s for s in canvas["seats"] if s["actor_id"] == center["core"])
    manage("seat-update", id=lead["id"], version=lead["version"], name="Aieyra领导工位")
    manage("fixed-duty-assign", duty="center", actor=lead["actor_id"], version=center["version"])
    print(json.dumps({"actor":lead["actor_id"]}))
    sys.exit(0)

if sys.argv[2:] == ["fixed-duty"]:
    worker = Peer("arrival", "os", "接岗验证工位")
    # This isolated office enables legacy inbox probes. Establish the same
    # on-demand channel as the turn-end fixture before testing a work report.
    check = worker.post("office/self-test", host="generic", client="agy", engineer="Agy")
    assert check["communication"] == "on_demand" and check["inbound"] == "station_inbox"
    receipt = worker.post("office/receive", native_session_id=worker.native, id=check["delivery_id"])["receipt"]
    assert worker.post("office/ack", **receipt)["state"] == "acknowledged"
    for duty in ("maintainer", "center"):
        fixed = next(row for row in read("/api/local-stations?view=canvas")["fixed_stations"] if row["id"] == duty)
        manage("fixed-duty-assign", duty=duty, actor=worker.actor, version=fixed["version"])
    cli.adapter_cli.report_work(worker.station, worker.session, "running", "核对接岗画布", "", uuid4().hex)
    current = next(s for s in read("/api/local-stations?view=canvas")["seats"] if s.get("actor_id") == worker.actor)
    assert current["work_report_current"] and current["runtime"]["work_report"]["summary"] == "核对接岗画布", (
        current.get("work_report_current"), current.get("presence", {}).get("state"))
    print(json.dumps({"actor":worker.actor}))
    sys.exit(0)

if sys.argv[2:] == ["standalone"]:
    # Two local protocol peers, including an OS host fixture. Never contact a
    # native agent, install a hook or grant an administrative role.
    from types import SimpleNamespace
    source = scratch / "Project"
    assert source.resolve() == Path(next(p["root"] for p in guide["projects"] if p["id"] == "os")).resolve()
    assert json.loads((root / "config/control.json").read_text(encoding="utf-8"))["foreground_only"] is True
    assert cli.discover(False, root)[1]["runtime_id"] == health["runtime_id"]
    left = Peer("link-left", "os", "协同验证甲")
    right = Peer("link-right", "os", "协议验证乙", host="os")
    assert left.seat != right.seat and left.actor != right.actor
    for sender, recipient in ((left, right), (right, left)):
        request_id = uuid4().hex
        body = "核对工位消息 " + request_id
        payload = dict(target=recipient.actor, request_id=request_id, body=body, brief="核对收发", priority="normal")
        sent = sender.post("office/send", **payload)
        assert sender.post("office/send", **payload)["id"] == sent["id"]
        assert sent["state"] == "awaiting_read" and sent["target"] == recipient.actor
        packet = recipient.post("office/receive", native_session_id=recipient.native, id=sent["id"])
        assert packet["source"] == sender.actor and packet["body"] == body
        try:
            sender.post("office/ack", **packet["receipt"])
        except cli.Error as error:
            assert error.code in ("office_receipt_binding_changed", "office_native_session_mismatch",
                                  "station_binding_mismatch", "native_session_mismatch")
        else:
            raise AssertionError("sender acknowledged another station's receipt")
        assert recipient.post("office/ack", **packet["receipt"])["state"] == "acknowledged"
        result = sender.station.client.call("office/deliveries", query={"request_id":request_id})["delivery"]
        assert result["state"] == "acknowledged" and result["id"] == sent["id"]
        pending = recipient.post("office/receive", native_session_id=recipient.native)["messages"]
        assert not any(row["id"] == sent["id"] for row in pending)
        cli.adapter_cli.report_work(sender.station, sender.session, "running", "收发已核对", None, uuid4().hex)
    # The shared channel has a distinct read cursor. Reading is not an ACK.
    note = cli.relay(left.station, SimpleNamespace(to=right.actor, text="核对回复原件", brief="请求回复",
                                                  request_id=uuid4().hex, reply_to=None))
    original = cli.inbox_mentions(right.station)["items"][0]
    assert original["id"] == note["id"] and original["body"] == "核对回复原件"
    assert note["notification"]["mode"]=="on_demand"
    import subprocess
    def office_cli(peer,*opts,raw=None):
        run=subprocess.run([sys.executable,"-B","-X","utf8",cli.__file__,*opts,
                            "--host",peer.station.p["host"],"--native-session-id",peer.native,
                            "--profile",str(peer.station.path),"--office-profile",str(root),"--project","os"],
                           encoding="utf8",input=raw,capture_output=True,timeout=12,
                           creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
        result=json.loads(run.stdout)
        assert run.returncode==0, result.get("error")
        return result
    summary=office_cli(right,"status")
    assert summary["attention"]["mentions"]==1 and "body" not in summary["mentions"]["items"][0]
    # Self-service is independent of the project manager role. This fixture
    # already has live sessions, a signed delivery and an unread mention.
    before = right.station.require_live_binding(right.native)
    assert before["can_rename"] and not before["can_manage"]
    new_name = "协议验证乙 · 项目开发"
    renamed = office_cli(right, "rename", "--name", new_name)
    assert renamed == {"name": new_name, "seat_id": right.seat, "changed": True,
                       "version": before["version"] + 1}
    assert office_cli(right, "rename", "--name", new_name) == {**renamed, "changed": False}
    after = right.station.require_live_binding(right.native)
    assert all(before[k] == after[k] for k in ("id", "epoch", "scope", "project", "session_id", "station_binding"))
    assert office_cli(right, "status")["self"]["name"] == new_name
    assert all(s["name"] == new_name for s in read("/api/local-stations?view=canvas")["seats"] if s["id"] == right.seat)
    for peer, fields, expected in (
            (left, {}, "workstation_management_denied"),
            (right, {"scope":"other"}, "workstation_management_denied"),
            (right, {"actor_id":left.actor}, "workstation_management_denied"),
            (right, {"version":before["version"]}, "version_conflict"),
            (right, {"name":"two\nlines"}, "invalid_station_name")):
        try:
            peer.station.client.call("center/seat-update", {"id":right.seat, "version":after["version"],
                                     "name":"unexpected", "request_id":uuid4().hex, **fields})
        except cli.Error as error:
            assert error.code == expected, (error.code, expected)
        else:
            raise AssertionError(expected)
    assert right.station.seat()["name"] == new_name
    first=office_cli(left,"send","--to",right.actor,"--text","测试主动查收","--request-id","cli-window","--action-required")
    assert first["state"]=="awaiting_read"
    assert first["tracking"]["state"]=="inbox" and first["reference"]=="DM-"+first["id"]
    original_packet=office_cli(right,"inbox","--id",first["id"])
    result=office_cli(right,"inbox","--ack-id",first["id"],"--challenge","-",raw=original_packet["receipt"]["challenge"])
    assert result["state"]=="acknowledged"
    reopened=office_cli(right,"resume")
    assert reopened["attention"]["mentions"]==1 and "local_changes" in reopened["recovery"]
    assert any(m["reference"]==first["reference"] and m["state"]=="read" for m in reopened["followups"]["incoming"])
    assert office_cli(right,"follow","--ref",first["reference"],"--step","take")["state"]=="taken"
    done=office_cli(right,"follow","--ref",first["reference"],"--step","complete","--proof","isolated-1")
    assert done["state"]=="completed" and done["proof"]=="isolated-1"
    assert office_cli(left,"lookup","--ref",first["reference"])["state"]=="completed"
    assert office_cli(right,"inbox","--message",note["reference"])["body"]==original["body"]
    assert office_cli(left,"follow","--ref",note["reference"],"--step","request")["action_required"]
    response = cli.relay(right.station, SimpleNamespace(to=None, text="已收到原件", brief="确认收件",
                                                        request_id=uuid4().hex, reply_to=note["seq"]))
    answer = cli.inbox_mentions(left.station)["items"][0]
    assert answer["id"] == response["id"] and answer["reply_to"] == note["id"] and answer["body"] == "已收到原件"
    for peer, msg in ((left,answer), (right,original)):
        assert cli.inbox(peer.station, SimpleNamespace(ack_mention=msg["seq"]), guide)["acknowledged"]
        assert not cli.inbox_mentions(peer.station)["items"]
    assert office_cli(right,"follow","--ref",note["reference"],"--step","take")["state"]=="taken"
    assert office_cli(right,"follow","--ref",note["reference"],"--step","complete","--proof","isolated-2")["state"]=="completed"
    assert office_cli(left,"lookup","--ref",note["reference"])["proof"]=="isolated-2"
    public=read("/api/station-board?project=os")
    assert "followups" not in public and "isolated-1" not in json.dumps(public)
    canvas = read("/api/local-stations?view=canvas")
    assert {left.seat, right.seat} <= {s["id"] for s in canvas["seats"]}
    assert canvas["runtime_id"] == health["runtime_id"] and canvas["office_id"] == health["office_id"]
    print(json.dumps({"peers":2, "direct_acks":2, "mention_acks":2, "duplicate_suppression":True, "foreign_ack_rejected":True}))
    sys.exit(0)

source.mkdir()
current_project = next(p for p in read("/api/registry")["projects"] if p["id"] == "os")
manage("project-register", id="os", name="画布设计", root=str(source), version=current_project["version"])
manage("project-register", id="aieyra-ui", name="素材库", root=str(source), version=0)
lead = Peer("lead", "os", "负责人")
worker = Peer("worker", "os", "画布工位")
other = Peer("other", "aieyra-ui", "素材工位")
art = guide["station_symbol"]["example"]
assert cli.publish_appearance(other.station, other.native, {"symbol": art})["ok"]
silent = Peer("silent", "os", "未应答工位")
search = Peer("search", "os", "搜索工位")
unreachable = Peer("native-unreachable", "os", "原生探测失联工位", host="codex")
native_registered_at = time()
manage("governance-grant", actor_id=lead.actor, role="leader", projects=["*"], version=0, reason="研发隔离回放")
# Five separate OS desks including both the project lead and the Link duty.
manager = next(row for row in read("/api/local-stations?view=canvas")["fixed_stations"] if row["id"] == "maintainer")
manage("fixed-duty-assign", duty="maintainer", actor=search.actor, version=manager["version"])


def dispatch(title, brief):
    rid = uuid4().hex
    published = lead.post("office/task-publish", project="os", title=title, brief=brief, request="核对画布",
        acceptance="复验通过", scope="canvas/" + rid, assignee=worker.actor, request_id=rid)
    deadline = monotonic() + 12
    while monotonic() < deadline:
        rows = lead.station.client.call("office/routing", query={"request_id": rid})["items"]
        if rows and rows[0].get("delivery_id"):
            break
        sleep(.12)
    else:
        raise RuntimeError("fixture task assignment did not reach routing")
    task = published["task"]["id"]
    worker.post("office/task-start", task=task, **worker.receive(rows[0]["delivery_id"]))
    return task


history = dispatch("已结束的核对", "核对旧版窗口")
cli.report_task(worker.station, history, "completed", "验收结果", uuid4().hex, "验收回执",
    completed="宽窄窗口均已核对", remaining="无")
current = dispatch("整理工位详情", "当前检查选中状态")
cli.adapter_cli.report_work(worker.station, worker.session, "running", "正在检查详情读位", current, uuid4().hex, "工位详情")
cli.adapter_cli.report_work(lead.station, lead.session, "running", "共同核对工位画布", current, uuid4().hex)
cli.adapter_cli.report_work(other.station, other.session, "running", symbol_brief, None, uuid4().hex)
sent = lead.post("office/send", target=worker.actor, task=current, request_id=uuid4().hex,
    body="请保留正在阅读的工位。", brief="保持当前读位", priority="normal")
worker.post("office/ack", **worker.receive(sent["id"]))
reply = worker.post("office/send", target=lead.actor, task=current, request_id=uuid4().hex,
    body=("我会保留阅读位置。随后核对窄窗口里的完整任务和聊天记录。\n" * 26),
    brief="仅供验证的摘要，不应显示", priority="normal")
lead.post("office/ack", **lead.receive(reply["id"]))
quote = post("/api/fixed-stations/reception", action="submit", kind="request", body="我希望看到可视化结果。",
    request_id=uuid4().hex)["attachment"]["quote"]
for kind, before, after in (("profile", "早期画像", "偏好看图了解进展"), ("consensus", "旧版共识", "先看简报，再读细节")):
    item = lead.post("office/center", duty="reception", action="submit", kind=kind, body=before, quote=quote, request_id=uuid4().hex)
    lead.post("office/center", duty="reception", action="revise", item=item["id"], version=item["version"],
        body=after, quote=quote, request_id=uuid4().hex)


def archive(peer, project, relative, title, content, collection=None):
    file = source / relative
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_bytes(content)
    item = peer.post("office/center", duty="archive", action="submit", kind="file", project=project,
        path=relative, title=title, body="来源记录", request_id=uuid4().hex)
    if collection:
        item = lead.post("office/center", duty="archive", action="catalog", item=item["id"], version=item["version"],
            title=title, collection=collection, body="归档：用于核对画布的实际读位。", request_id=uuid4().hex)
    return {"id": item["id"], "title": title, "name": file.name, "bytes": len(content), "sha": hashlib.sha256(content).hexdigest()}


attachment = archive(worker, "os", "档案/架构说明.txt", "Link 画布结构", b"selected station stays anchored\n", "设计文档")
print(json.dumps({"worker":worker.seat, "other":other.seat, "actor":worker.actor, "current":current,
                  "history":history, "attachment":attachment, "office":health["office_id"],
                  "silent":silent.seat, "unreachable":unreachable.seat, "nativeRegisteredAt":native_registered_at}))

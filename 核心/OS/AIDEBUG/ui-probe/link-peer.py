"""One external Link participant in an OS private desktop. Never discover a default office."""

import argparse
import importlib
import json
from pathlib import Path
import re
import sys
import tempfile
from time import monotonic, sleep
from uuid import uuid4

PRODUCT = Path(__file__).resolve().parents[2] / "Program/official/link"
sys.path.insert(0, str(PRODUCT / "product/office/scripts"))
cli = importlib.import_module("link-office")
NAMES = {"root": "联测发起席", "link": "Link 观察席", "center": "中枢观察席"}


def require(ok, code):
    if not ok:
        raise cli.Error(code)


def local(path):
    require(path.resolve() == path, "redirected_test_path")
    return path


def read_json(path):
    return cli.station_cli.read_json(local(path))


def session(scratch):
    # Both launchers put the isolated OS profile directly beneath a fresh temp directory.
    temp = Path(tempfile.gettempdir()).resolve()
    require(scratch.is_absolute() and scratch.parent == temp
            and re.fullmatch(r"aieyra-(?:agent-sandbox|ui-session)-[A-Za-z0-9_-]{6,32}", scratch.name),
            "isolated_desktop_required")
    data = read_json(local(scratch) / "agent-session.json")
    root = Path(data["root"])
    folder = root.parent.parent
    require(Path(data["scratch"]) == scratch and folder.parent == scratch
            and re.fullmatch(r"aieyra-foreground-[0-9]+", folder.name)
            and root == folder / "Programs/Link Office", "isolated_office_required")
    require(local(folder / "settings.json").is_file() and local(folder / "Project").is_dir(),
            "isolated_profile_required")
    record = read_json(local(root) / "runtime/office.json")
    port = record.get("port")
    require(type(port) is int and 1024 < port <= 65535 and port not in (17930, 17932, 17935, 17936)
            and data["origin"] == f"http://127.0.0.1:{port}", "isolated_origin_required")
    require(record.get("state") == "ready" and record["runtime_id"] == data["runtime_id"]
            and all(re.fullmatch("[0-9a-f]{32}", data[k]) for k in ("office_id", "runtime_id")),
            "office_instance_changed")
    # OS --aidebug runs the regular Link module with a private profile and dynamic port.
    # Its separate standalone debug server has a different identity.
    _, health, guide = cli.discover(False, profile=root)
    require(all(health[k] == data[k] for k in ("office_id", "runtime_id"))
            and guide["origin"] == data["origin"] and guide["port"] == port
            and Path(guide["station_profile_dir"]) == root / "agents/stations"
            and [Path(p["root"]) for p in guide["projects"] if p["id"] == "os"] == [folder / "Project"],
            "office_identity_mismatch")
    return data, root, folder / "Project", port


# AI-CHAIN: hub.agent-bridge -> link.channel | 隔离桌面中按工位加入、本人读信签收、接手与交回 | link | link.channel
class Peer:
    def __init__(self, scratch, peer, join=False):
        self.data, root, project, port = session(scratch)
        self.peer = peer
        self.native = self.identity(peer)
        profile = local(root / "agents/stations" / (self.native + ".json"))
        state = local(profile.with_suffix(".state"))
        for filename in ("credential.json", "connection.json", "create.json", "create.lock", "station.lock"):
            local(state / filename)
        if join and not profile.exists():
            result = cli.station_cli.create_station(
                profile, name=NAMES[peer], project="os", root=project, host="generic",
                native=self.native, port=port, lease=False, working=False)
            require(result["status"] == "connected", "station_not_connected")
        require(profile.is_file(), "join_this_peer_first")
        info = read_json(profile)
        require(info["host"] == "generic" and info["project"] == "os" and not info["lease"]
                and Path(info["root"]) == project and Path(info["config_file"]) == state / "credential.json",
                "station_profile_mismatch")
        self.station = cli.station_cli.Station(profile)
        require(self.station.client.url == self.data["origin"], "station_origin_mismatch")
        cli.station_mail.resume_expired(self.station, self.native)
        self.sid = self.station.require_live_binding(self.native)["session_id"]
        self.actor, self.seat = info["actor_id"], info["seat_id"]

    def identity(self, peer):
        return f"bridge-{peer}-{self.data['runtime_id']}"

    def call(self, route, **payload):
        return self.station.client.call("office/" + route, {"session_id": self.sid, **payload})

    def observe(self):
        canvas = cli.get(self.data["origin"], "/api/local-stations?view=canvas")
        ids = {k: self.data[k] for k in ("office_id", "runtime_id")}
        require(all(canvas[k] == v for k, v in ids.items()), "office_instance_changed")
        identities = {self.identity(p): p for p in NAMES}
        fixed = {row.get("actor") for row in canvas["permanent_stations"]}
        peers = {}
        for row in canvas["seats"]:
            native = (row.get("station_binding") or {}).get("native_session_id")
            peer = identities.get(native)
            if peer is None:
                continue
            require(peer not in peers and row["project"] == "os" and row["name"] == NAMES[peer]
                    and row["ownership"] == "external" and row["actor_id"] not in fixed
                    and row["membership_state"] == "active"
                    and not row.get("binding_invalid"), "station_identity_mismatch")
            runtime = row.get("runtime") or {}
            peers[peer] = dict(peer=peer, actor=row["actor_id"], seat=row["id"], name=row["name"],
                               state=(row.get("presence") or {}).get("state", "unknown"),
                               brief=(runtime.get("work_report") or {}).get("summary", ""))
        own = peers.get(self.peer, {})
        require(own.get("actor") == self.actor and own.get("seat") == self.seat, "own_seat_unconfirmed")
        return {**ids, "count": len(peers), "peers": list(peers.values())}

    def packet(self, key, source):
        packet = self.call("receive", native_session_id=self.native, id=key)
        receipt = packet["receipt"]
        require(packet["source"] == source and packet["id"] == key == receipt["id"]
                and receipt["native_session_id"] == self.native, "unexpected_inbox_item")
        return packet

    def join(self):
        check = self.call("self-test", host="generic", client="api", receive_mode="manual")
        require(check["inbound"] == "station_inbox" and check["communication"] == "on_demand"
                and check["first_send"] == "accepted", "station_self_test_failed")
        if check["receipt"] != "acknowledged":
            # This is only the joining seat's own test, never a peer delivery.
            packet = self.packet(check["delivery_id"], self.actor)
            ack = self.call("ack", **packet["receipt"])
            require(ack["id"] == check["delivery_id"] and ack["target"] == self.actor,
                    "self_test_delivery_mismatch")
            check["receipt"] = ack["state"]
        require(check["receipt"] == "acknowledged", "self_test_not_acknowledged")
        self.observe()
        return {"state": "connected", "self_test": check["receipt"]}

    def follow(self, key, step, proof=None):
        result = self.call("board", action="follow", ref="DM-" + key, step=step, proof=proof)
        require(result["reference"] == "DM-" + key and self.actor in (result["sender"], result["recipient"]),
                "followup_identity_mismatch")
        return {"id": key, **{k: result[k] for k in ("state", "sender", "recipient", "action_required",
                "sent", "requested", "read_at", "taken", "finished", "proof") if k in result}}

    def send(self, args):
        require(not args.request_id.startswith(("mention-", "recover-", "self-")), "reserved_request_id")
        peers = {p["peer"]: p["actor"] for p in self.observe()["peers"]}
        require(args.to != self.peer and args.to in peers, "recipient_not_joined")
        result = self.call("send", target=peers[args.to], body=args.text, priority="normal",
                           request_id=args.request_id)
        require(result["source"] == self.actor and result["target"] == peers[args.to]
                and result.get("delivery_mode") == "station_inbox", "delivery_unconfirmed")
        if args.action_required:
            self.follow(result["id"], "request")
        return {k: result[k] for k in ("id", "state", "source", "target", "request_id")}

    def inbox(self, key, wait=0, acknowledge=False):
        deadline = monotonic() + wait
        while True:
            try:
                messages = self.call("receive", native_session_id=self.native)["messages"]
            except cli.Error as error:
                # A manual reader may cross its 90 s lease while waiting. Only retry the inbox listing.
                if (not wait or error.code != "agent_session_expired" or monotonic() >= deadline
                        or not cli.station_mail.resume_expired(self.station, self.native)):
                    raise
                self.sid = self.station.require_live_binding(self.native)["session_id"]
                continue
            candidates = [m for m in messages if (not key or key == m["id"])
                          and m["source"] != self.actor and m["target"] == self.actor]
            if candidates:
                senders = {p["actor"] for p in self.observe()["peers"]}
                for item in candidates:
                    if item["source"] not in senders:
                        continue
                    if acknowledge:
                        require(item["state"] == "presented", "read_before_acknowledging")
                    packet = self.packet(item["id"], item["source"])
                    if not acknowledge:
                        return dict(id=item["id"], source=item["source"], body=packet["body"],
                                    state="presented", request_id=item["request_id"])
                    # Re-read the exact original receipt in memory. No challenge is written to evidence.
                    ack = self.call("ack", **packet["receipt"])
                    require(ack["id"] == key and ack["target"] == self.actor
                            and ack["state"] == "acknowledged", "ack_unconfirmed")
                    return {"id": key, "state": ack["state"]}
            require(monotonic() < deadline, "no_pending_peer_delivery")
            sleep(.25)

    def run(self, args):
        if args.action == "join":
            return self.join()
        if args.action == "observe":
            return self.observe()
        if args.action == "send":
            return self.send(args)
        if args.action == "report":
            result = cli.adapter_cli.report_work(self.station, self.sid, args.state, args.brief, None, uuid4().hex)
            return {"state": result["runtime_state"], "at": result["observed"]}
        if args.action == "read":
            return self.inbox(args.id, args.wait)
        if args.action == "ack":
            return self.inbox(args.id, acknowledge=True)
        return self.follow(args.id, "show" if args.action == "lookup" else args.action, getattr(args, "proof", None))


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("--scratch", type=Path, required=True)
    parser.add_argument("--peer", choices=NAMES, required=True)
    actions = parser.add_subparsers(dest="action", required=True)
    actions.add_parser("join")
    actions.add_parser("observe")
    send = actions.add_parser("send")
    send.add_argument("--to", choices=NAMES, required=True)
    send.add_argument("--text", required=True)
    send.add_argument("--request-id", required=True)
    send.add_argument("--action-required", action="store_true")
    report = actions.add_parser("report")
    report.add_argument("--state", choices=("running", "idle"), required=True)
    report.add_argument("--brief", required=True)
    for action in ("read", "ack", "take", "complete", "lookup"):
        sub = actions.add_parser(action)
        sub.add_argument("--id", required=action != "read")
        if action == "read":
            sub.add_argument("--wait", type=int, choices=range(61), default=0, metavar="SECONDS")
        if action == "complete":
            sub.add_argument("--proof", required=True)
    args = parser.parse_args()
    try:
        if getattr(args, "id", None) is not None:
            require(re.fullmatch("[a-f0-9]{64}", args.id), "invalid_delivery_id")
        peer = Peer(args.scratch, args.peer, join=args.action == "join")
        result = peer.run(args)
        print(json.dumps(dict(ok=True, peer=args.peer, actor=peer.actor, seat=peer.seat, **result), ensure_ascii=False))
        return 0
    except (cli.Error, OSError, KeyError, ValueError, TypeError, RuntimeError) as error:
        code = error.code if isinstance(error, cli.Error) else type(error).__name__
        print(json.dumps(dict(ok=False, peer=args.peer, action=args.action, error=code)), file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())

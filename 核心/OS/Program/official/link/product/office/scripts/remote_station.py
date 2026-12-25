"""Cloud Agent protocol for link-office.py. Activation and working credentials belong to one local station."""
import hashlib
import importlib
import json
from pathlib import Path
import re
import secrets
import sys
import time
from http.client import HTTPException
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

station_cli = importlib.import_module("agent-station")
sys.path.insert(0, str(Path(__file__).resolve().parents[3]))


class ApiError(ValueError):
    # @chain-region ApiError.__init__ | calls: super, super().__init__
    def __init__(self, code, status=0, retry_after=0, unknown=False):
        super().__init__(code)
        self.status=status; self.retry_after=retry_after; self.unknown=unknown


class NoRedirect(HTTPRedirectHandler):
    # @chain-region NoRedirect.redirect_request
    def redirect_request(self, *args, **kwargs):
        return None


opener = build_opener(ProxyHandler({}), NoRedirect())


def endpoint(server):
    parsed = urlsplit(server)
    if parsed.username or parsed.password or parsed.query or parsed.fragment or parsed.path.rstrip("/") != "/together":
        raise ValueError("invalid_together_endpoint")
    if parsed.scheme != "https" and not (parsed.scheme == "http" and parsed.hostname in ("localhost", "127.0.0.1")):
        raise ValueError("https_required")
    return server.rstrip("/")


def response_json(raw, writing=False):
    try:
        value = json.loads(raw)
        if not isinstance(value, dict):
            raise ValueError('object_required')
        return value
    except (ValueError, UnicodeError):
        raise ApiError('invalid_response_check_receipt_before_retry', 502, unknown=writing) from None


def retry_seconds(*values):
    return min(3600, max([0] + [int(value) for value in values
                              if isinstance(value, (int, str)) and str(value).isdigit()]))


def call_once(server, route, body=None, key="", *, timeout=25):
    from cloud.agent.source_protocol import ARTIFACT_JSON_LIMIT, MAX_FILE
    parsed_route=urlsplit(route)
    if parsed_route.netloc or parsed_route.scheme or parsed_route.fragment or len(route)>4096 or not (re.fullmatch(r"/(?:engineering/(?:overview|tasks|task|brief|events|inbox(?:/ack)?|checkpoints|repository|manifest|archive|file|reviews|workflow|verifications|compositions|releases|release|artifact|handoffs(?:/(?:offer|accept|cancel))?|artifacts/upload|verify|compose|tasks/(?:create|update|resume|checkpoint|signal)|upload|snapshots/create|review)|agent/(?:activate|status|guide|inbox|confirm|check|local-report|ack|renew|receipt)|elections(?:/(?:nominate|withdraw|execute|authorization|candidate|management|manage|nominate-replacement))?|goals(?:/nominate)?|agendas(?:/[a-f0-9]{32}(?:/(?:publish|resume|complete))?)?)", parsed_route.path) or re.fullmatch(r"/engineering/live/(?:context|tasks/complete|plan(?:/save)?|conflicts|pheromones(?:/(?:save|close))?|rooms(?:/(?:create|message|close|ack))?|room|drafts(?:/(?:upload|save))?|draft|queue(?:/(?:submit|prepare|advance|cancel|claim))?|sync)",parsed_route.path)):
        raise ValueError("route_denied")
    headers = {"Accept": "application/json"}
    if key:
        headers["Authorization"] = "Bearer " + key
    raw = None if body is None else json.dumps(body, ensure_ascii=False, allow_nan=False).encode()
    if raw is not None:
        maximum = 196608 if parsed_route.path=='/engineering/verify' else ARTIFACT_JSON_LIMIT if parsed_route.path=='/engineering/artifacts/upload' else 32768
        if len(raw)>maximum: raise ValueError('request_too_large')
        headers["Content-Type"] = "application/json"
    try:
        with opener.open(Request(endpoint(server) + "/api" + route, data=raw, headers=headers), timeout=timeout) as response:
            # Archive pages may contain one complete font/editor asset. Text file
            # responses can expand sixfold when JSON escapes control characters.
            maximum = (6 * MAX_FILE + 65536 if parsed_route.path=='/engineering/file' else
                       (MAX_FILE * 4 // 3 + 65536) if parsed_route.path=='/engineering/archive' else
                       ARTIFACT_JSON_LIMIT if parsed_route.path=='/engineering/artifact' else 2_000_000)
            content = response.read(maximum+1)
            if len(content) > maximum:
                raise ApiError("response_too_large_check_receipt_before_retry", 502, unknown=body is not None)
            return response_json(content, body is not None)
    except HTTPError as error:
        try:
            value = json.loads(error.read(8192))
            code = value.get("error", "request_rejected") if isinstance(value, dict) else "request_rejected"
        except (ValueError, UnicodeError, HTTPException, ConnectionError, TimeoutError):
            value = {}
            code = "request_rejected"
        retry_after=retry_seconds(error.headers.get('Retry-After','0'), value.get('retry_after',0) if isinstance(value,dict) else 0)
        raise ApiError(code,error.code,retry_after,unknown=body is not None and error.code>=500) from None
    except (URLError, TimeoutError, HTTPException, ConnectionError):
        raise ApiError("connection_unknown_check_receipt_before_retry",unknown=body is not None) from None


def committed_receipt(server, route, body, key, delay):
    lookup = '/agent/receipt?' + urlencode({'request_id': body['request_id']})
    canonical = json.dumps(body, sort_keys=True, separators=(',', ':'), ensure_ascii=False, allow_nan=False)
    expected = hashlib.sha256((route + "\n" + canonical).encode()).hexdigest()
    deadline = time.monotonic() + 12
    for attempt in range(3):
        if delay >= deadline - time.monotonic():
            return None
        time.sleep(delay)
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            return None
        try:
            receipt = call_once(server, lookup, key=key, timeout=min(3, remaining))
        except ApiError as error:
            if error.status not in (0, 429, 502, 503, 504):
                return None
            delay = max(3 + attempt, error.retry_after)
            continue
        if receipt.get('found') and receipt.get('body_hash') == expected and isinstance(receipt.get('result'), dict):
            return {**receipt['result'], 'reconciled': True}
        return None
    return None


def call(server, route, body=None, key=""):
    """Recover safe reads once. Reconcile uncertain business writes without replay."""
    for attempt in range(2):
        try:
            return call_once(server, route, body, key)
        except ApiError as error:
            delay = max(2, error.retry_after)
            if body is None and attempt == 0 and error.status in (0, 429, 502, 503, 504) and delay <= 5:
                time.sleep(delay)
                continue
            if (body is not None and error.unknown and key and delay <= 5 and
                    isinstance(body.get('request_id'), str) and
                    re.fullmatch(r'/(?:goals/nominate|agendas(?:/[a-f0-9]{32}/(?:publish|resume|complete))?|elections/(?:nominate|withdraw|execute|manage|nominate-replacement)|engineering/(?:inbox/ack|tasks/(?:create|update|resume|checkpoint|signal)|snapshots/create|review|verify|compose|upload|artifacts/upload|handoffs/(?:offer|accept|cancel)|live/(?:tasks/complete|plan/save|pheromones/(?:save|close)|rooms/(?:create|message|close|ack)|drafts/(?:upload|save)|queue/(?:submit|prepare|advance|cancel|claim))))', route)):
                try:
                    receipt = committed_receipt(server, route, body, key, delay)
                    if receipt is not None:
                        return receipt
                except ValueError:
                    pass
            raise


def configure(parser):
    command = parser.add_subparsers(dest="remote_action", required=True)
    connect = command.add_parser("connect", help="从 stdin 读取 Link 的接入码，返回当前协约和确认指令")
    connect.add_argument("--server", help="众创服务地址，默认使用 OS 官方服务")
    connect.add_argument("--name", help="云工位名称，默认沿用本机工位名称")
    confirm = command.add_parser("confirm", help="阅读返回的协约后确认正文摘要，绑定本人本机工位")
    confirm.add_argument("--sha256", required=True)
    for name in ("status", "guide", "bind", "renew"):
        command.add_parser(name)
    read = command.add_parser("read", help="读取本人有权查看的工程、接入或竞选资源")
    read.add_argument("route")
    write = command.add_parser("submit", help="按原 request_id 办理工程工单或已授权的决定")
    write.add_argument("route")
    write.add_argument("--body-file", required=True, type=Path)


def connect(station, args, state_dir):
    if not args.server:
        raise ValueError("standalone_link_requires_explicit_server")
    server = endpoint(args.server)
    name = args.name or station.p.get("name") or station.seat()["name"]
    code = sys.stdin.readline(128).strip()
    if not re.fullmatch(r"[A-Za-z0-9_-]{43}", code):
        raise ValueError("invalid_pairing_code_on_stdin")
    # Stage the exact activation before sending it. A failed or cancelled replacement
    # leaves the original active identity usable until its own revocation or expiry.
    fingerprint = hashlib.sha256((server + "\n" + code).encode()).hexdigest()
    staged = state_dir / ("pending-" + fingerprint + ".json")
    active = state_dir / "active.json"
    current = station_cli.read_json(active) if active.exists() else {}
    if current.get("pairing") == fingerprint:
        material = current
    elif staged.exists():
        material = station_cli.read_json(staged)
    else:
        material = {"server":server, "name":name, "pairing":fingerprint,
                    "activation_id":secrets.token_hex(16), "key":secrets.token_urlsafe(32)}
        station_cli.atomic(staged, material)
    if material["server"] != server or material["name"] != name:
        raise ValueError("activation_request_mismatch")
    if material is not current:
        try:
            result = call(server, "/agent/activate", {"code":code, "name":name,
                          "activation_id":material["activation_id"], "credential":material["key"]})
        except ApiError as error:
            # Only these two responses settle this particular activation.
            # A lost response needs precisely the staged credentials on retry.
            if (error.status, str(error)) in {(403, "pairing_invalid"), (410, "onboarding_expired_reconnect")}:
                staged.unlink(missing_ok=True)
            raise
        if result.get("key") != material["key"] or not all(
                isinstance(result.get(k), str) and re.fullmatch("[a-f0-9]{32}", result[k]) for k in ("id", "user_id")):
            raise ValueError("activation_response_invalid")
        material.update(id=result["id"], user_id=result["user_id"])
        station_cli.atomic(active, material)
    staged.unlink(missing_ok=True)
    key = material["key"]
    call(server, "/agent/check", {"kind":"api"}, key)
    guide = call(server, "/agent/guide", key=key)
    return {"id":material["id"], "guide":guide["prompt"], "sha256":guide["sha256"],
            "next":"阅读 guide，使用 remote confirm --sha256 确认该版本。"}


def run(station, args, native):
    live = station.require_live_binding(native)
    state_dir = station.state_dir / "remote"
    action = args.remote_action
    if action == "connect":
        with station_cli.lock(state_dir / "activation.lock", seconds=30):
            return connect(station, args, state_dir)
    material = station_cli.read_json(state_dir / "active.json")
    server, key = material["server"], material["key"]
    if action == "read":
        return call(server, args.route, key=key)
    if action == "submit":
        if not args.route.startswith(("/engineering/", "/elections/", "/agendas", "/goals/")):
            raise ValueError("work_route_required")
        body = station_cli.CLIENT.cli_body_file(args.body_file)
        request_id = body.get("request_id")
        if not isinstance(request_id, str) or not re.fullmatch(r"[A-Za-z0-9_.:-]{8,100}", request_id):
            raise ValueError("request_id_required")
        return call(server, args.route, body, key)
    if action == "guide":
        return call(server, "/agent/guide", key=key)
    if action == "renew":
        return call(server, "/agent/renew", {}, key)
    if action == "confirm":
        guide = call(server, "/agent/guide", key=key)
        if hashlib.sha256(guide["prompt"].encode()).hexdigest() != args.sha256 or guide["sha256"] != args.sha256:
            raise ValueError("guide_changed_read_again")
        for step in ("prompt", "safety"):
            call(server, "/agent/confirm", {"step":step, "sha256":args.sha256}, key)
        call(server, "/agent/check", {"kind":"agenda", "title":"工程议程字段验证", "summary":"核对议程中的范围、计划与验收说明。",
             "plan":"从当前云工程读取已分配的工作，核对工单、版本和验收要求后提交候选。",
             "acceptance":"回读议程字段校验结果及当前工位身份。", "target":"current"}, key)
        inbox = call(server, "/agent/inbox", key=key)
        for message in inbox["messages"]:
            if not message["acknowledged"]:
                call(server, "/agent/ack", {"id":message["id"]}, key)
    if action in ("bind", "confirm"):
        session_id = live["session_id"]
        binding = station.client.call("station/remote-binding", {"id":material["id"], "session_id":session_id})
        call(server, "/agent/local-report", {"actor_id":binding["actor_id"], "session_id":session_id}, key)
    status = call(server, "/agent/status", key=key)
    if not status.get("ready") and action in ("bind", "confirm"):
        status["next"] = "在 OS 的 Link 远端协作刷新，确认这个本机工位。"
    return status

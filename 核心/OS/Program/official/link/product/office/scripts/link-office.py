"""Station CLI. status reads ProjectContext.status; report_task updates the original task."""
import argparse
import hashlib
import importlib
import json
import os
from pathlib import Path
import platform
import re
import shutil
import sys
from types import SimpleNamespace
from uuid import uuid4
from urllib.error import URLError
from urllib.request import Request, build_opener, ProxyHandler


station_cli = importlib.import_module("agent-station")
adapter_cli = importlib.import_module("agent-adapter")
from task_worktree import common_directory, WorkspaceError
from office_codex import connection_options, inspect_thread
from native_wakeup import CodexConnection, WakeError
from paths import external_path, office_client_root
from station_symbol import EXAMPLE, ICON_POLICY, valid_symbol
from project_board import CATEGORIES, WRITES, board, observe
from station_channel import enrich_legacy
from service_common import Problem
import station_mail

CLIENTS = {"agy":"Antigravity","antigravity":"Antigravity","gemini":"Gemini","api":"API"}
BOARD_ACTIONS = {"sync":"sync","share":"share","begin":"begin","finish":"finish","diagnose":"diagnose","observe":"diagnose",
                 "report-issue":"issue","note":"note","resolve":"resolve"}


Error = station_cli.Error
opener = build_opener(ProxyHandler({}), station_cli.CLIENT.NoRedirect())


class AdapterRepairRequired(Error):
    def __init__(self, args, native):
        super().__init__("adapter_binding_changed_reinstall_and_recheck")
        wrapper = Path(__file__).resolve().parents[3] / "aieyra-link.cmd"
        argv = [wrapper, "join", "--project", args.project or "os", "--host", "codex",
                "--native-session-id", native, "--repair-adapter"]
        if args.aidebug:
            argv.append("--aidebug")
        if args.office_profile:
            argv.extend(["--office-profile", args.office_profile])
        if args.duty:
            argv.extend(["--duty",args.duty])
        self.command = "& " + " ".join("'" + str(word).replace("'", "''") + "'" for word in argv)


def get(origin, route):
    with opener.open(Request(origin + route), timeout=3) as response:
        return station_cli.CLIENT.AgentClient.read_response(response)


# AI-NODE: link.channel | Link 工位收发与按需沟通 | #share-list | link.channel
def discover(aidebug, profile=None):
    data = external_path(profile) if profile else office_client_root(aidebug)
    try:
        instance = station_cli.read_json(data / "runtime" / "office.json")
    except (OSError, ValueError, Error):
        raise Error("office_unavailable_open_aieyra_link") from None
    port = instance.get("port")
    if (instance.get("schema_version") != 1 or instance.get("state") != "ready"
            or type(port) is not int or not 1 <= port <= 65535):
        raise Error("office_starting_retry")
    origin = f"http://127.0.0.1:{port}"
    try:
        health = get(origin, "/api/health")
        guide = get(origin, "/api/office/guide")
    except URLError:
        raise Error("office_unreachable_open_aieyra_link") from None
    if (health.get("service") != "aieyra-together-link"
            or health.get("pid") != instance.get("pid")
            or health.get("runtime_id") != instance.get("runtime_id")
            or not re.fullmatch(r"[a-f0-9]{32}", health.get("office_id", ""))
            or bool(health.get("aidebug")) != aidebug
            or guide.get("protocol") != "aieyra-office/1" or guide.get("origin") != origin):
        raise Error("office_identity_unconfirmed")
    root = Path(__file__).resolve().parents[3]
    source, launcher = health.get("source_root"), guide.get("join_command")
    if (not isinstance(source, str) or Path(source).resolve() != root
            or not isinstance(launcher, str) or Path(launcher).resolve() != root / "aieyra-link.cmd"):
        raise Error("office_development_source_mismatch")
    if (profile or guide.get("office_profile")) and Path(guide.get("office_profile", "")).resolve() != data:
        raise Error("office_profile_mismatch")
    return instance, health, guide


def codex_binary(explicit):
    if explicit:
        path = Path(explicit)
        if path.is_absolute() and path.is_file() and path.suffix.lower() == ".exe":
            return str(path)
        raise Error("codex_executable_invalid")
    direct = shutil.which("codex.exe")
    if direct:
        return str(Path(direct).resolve())
    # Desktop sessions can have only a wrapper on PATH. Keep the current
    # junction so the adapter follows updates within this particular home.
    home = Path(os.environ.get("CODEX_HOME", Path.home() / ".codex"))
    desktop = home / "packages/app-server-daemon/current/bin/codex.exe"
    if home.is_absolute() and desktop.is_file():
        return str(desktop)
    npm = shutil.which("codex.cmd")
    arch = {"amd64": "x86_64", "arm64": "aarch64"}.get(platform.machine().lower())
    if npm and arch:
        sub = "codex-win32-x64" if arch == "x86_64" else "codex-win32-arm64"
        for parent in (Path(npm).parent, Path(npm).resolve().parent):
            binary = parent / "node_modules" / "@openai" / "codex" / "node_modules" / "@openai" / sub
            binary = binary / "vendor" / (arch + "-pc-windows-msvc") / "bin" / "codex.exe"
            if binary.is_file():
                return str(binary)
    raise Error("codex_executable_missing_use_--codex")


def profile_for(guide, office_id, project, host, native):
    directory = Path(guide["station_profile_dir"])
    native_key = hashlib.sha256(f"{office_id}/{project}/{host}/{native}".encode()).hexdigest()[:32]
    stable = directory / f"{host}-{native_key}.json"
    legacy = directory / f"{host}-{native}.json"
    for path in (stable, legacy) if re.fullmatch(r"[A-Za-z0-9_-]+", native) else (stable,):
        if path.is_file() or path.with_suffix(".state").is_dir():
            return path
    return stable


def existing_profile(guide, office_id, project, host, native, *, office_entry=False):
    path = profile_for(guide, office_id, project, host, native)
    registry = get(guide["origin"], "/api/registry")
    seat = next((s for s in registry["seats"] if s.get("membership_state") == "active"
                 and (s.get("station_binding") or {}).get("native_session_id") == native), None)
    if not seat:
        return path
    if project not in (seat["project"], seat.get("registered_project")) and not (office_entry and project == "os"):
        raise Error("native_already_bound_check_organization_with_status")
    # A native session can change seats. Its original filename can still
    # belong to the previous actor after the owner's binding exchange.
    for candidate in dict.fromkeys((path, *path.parent.glob("*.json"))):
        try:
            saved = station_cli.read_json(candidate)
        except (OSError, ValueError, Error):
            continue
        if saved.get("actor_id") == seat["actor_id"] and saved.get("host") == host:
            return candidate
    intent = path.with_suffix(".state") / "create.json"
    if intent.is_file():
        creation = station_cli.read_json(intent)
        requested = creation.get("requested") or {}
        if (requested.get("native_session_id") == native and requested.get("host") == host
                and requested.get("project") == project):
            credential = station_cli.read_json(intent.with_name("credential.json"))
            if credential.get("url") == guide["origin"] and credential.get("request_id") == creation.get("request_id"):
                own = station_cli.CLIENT.AgentClient(credential).call("seats")
                if own.get("actor_id") == seat["actor_id"] and any(s["id"] == seat["id"] for s in own["seats"]):
                    return path
    raise Error("existing_station_profile_missing")


def connect(args, instance, health, guide):
    if args.duty and args.duty not in ("maintainer","center"):
        raise Error("maintainer_owns_office_sections")
    project = args.project or "os"
    advertised = next((p for p in guide["projects"] if p["id"] == project), None)
    if not advertised or not advertised["root"]:
        raise Error("project_repository_not_registered")
    root = Path(advertised["root"]).resolve()
    if not Path(advertised["root"]).is_absolute() or not root.is_dir():
        raise Error("project_root_missing")
    native = args.native_session_id or os.environ.get("CODEX_THREAD_ID")
    host = args.host or ("codex" if os.environ.get("CODEX_THREAD_ID") else None)
    if not host or not native or not station_cli.ID.fullmatch(native):
        raise Error("open_current_native_host_or_supply_--host_and_--native-session-id")
    profile = existing_profile(guide, health["office_id"], project, host, native, office_entry=True)
    first_join = not profile.is_file()
    intent = profile.with_suffix(".state") / "create.json"
    requested = station_cli.read_json(intent)["requested"] if first_join and intent.is_file() else {}
    role = None
    fixed = requested.get("fixed_station")
    if args.duty:
        if fixed and fixed["duty"] != args.duty:
            raise Error("station_creation_resume_mismatch")
        if requested and not fixed:
            raise Error("station_creation_resume_mismatch")
        if not fixed:
            view = get(guide["origin"], "/api/local-stations?view=canvas")
            role = next((r for r in view.get("fixed_stations",[]) if r["id"] == args.duty), None)
            if not role:
                raise Error("fixed_station_unavailable")
            if first_join:
                if role["assigned"]:
                    raise Error("center_assignment_conflict")
                fixed = {"duty":args.duty, "version":role["version"], "native_session_id":native}
    elif fixed:
        raise Error("station_creation_resume_requires_original_duty")
    if args.repair_adapter and (first_join or host != "codex"):
        raise Error("repair_requires_existing_codex_station")
    if profile.is_file():
        station = station_cli.Station(profile)
        seat = station.seat()
        if station.p["host"] != host:
            raise Error("existing_station_project_or_host_changed")
        if project not in (station.p["project"], seat.get("work_project")):
            if project != "os" or not any(role["assigned"] == station.p["actor_id"] for role in
                    get(guide["origin"], "/api/local-stations?view=canvas")["fixed_stations"]):
                raise Error("native_already_bound_check_organization_with_status")
        same_root = station.root == root or project != station.p["project"]
        if not same_root:
            # Older profiles may point to another checkout of the registered repository.
            try:
                same_root = common_directory(station.root) == common_directory(root)
            except WorkspaceError:
                pass
        if station.client.url != guide["origin"] or not same_root:
            raise Error("existing_station_office_or_repository_changed")
        if (seat.get("station_binding") or {}).get("native_session_id") not in (None, native):
            raise Error("existing_station_native_handoff_required")
        if role and role["assigned"] not in (None, station.p["actor_id"]):
            raise Error("center_assignment_conflict")
    else:
        station = None
    config = None
    working = False
    window = getattr(args, "codex_window", False)
    if window and (host != "codex" or os.environ.get("CODEX_THREAD_ID") != native):
        raise Error("codex_window_requires_current_thread")
    if host == "codex":
        configured = (station.p.get("native_status_connection") or {}) if station else {}
        codex_home = os.environ.get("CODEX_HOME", str(Path.home() / ".codex"))
        # An embedded TUI and the daemon can disagree about a live thread.
        # Never resume a second copy to test reachability.
        import codex_window
        current = os.environ.get("CODEX_THREAD_ID") == native
        callback = codex_window.directory(profile, native) if current else None
        listening = callback and codex_window.live(callback, native)
        if window and not listening:
            raise Error("codex_window_listener_required")
        window = bool(window or (listening and not args.codex and (
            not configured or configured.get("window_directory") or args.repair_adapter)))
        if window:
            config = {"transport": "native", "executable": codex_binary(args.codex),
                      "codex_home": codex_home, "window_directory": str(callback)}
            # The listener proves inbox reachability only. Join renews transport without a turn report.
            working = None
        else:
            # Only an explicit repair may replace a saved transport with this
            # host's daemon. Probe before writing the previously working route.
            reset = bool(current and args.repair_adapter and configured.get("transport") == "native"
                         and (configured.get("window_directory") or
                              (os.environ.get("CODEX_HOME") and configured.get("codex_home") != codex_home)))
            config = configured if configured and not reset else {
                "transport": "native", "executable": codex_binary(args.codex), "codex_home": codex_home}
            if config.get("window_directory"):
                raise Error("codex_window_listener_required")
            if args.codex:
                config = {**config, "executable": codex_binary(args.codex)}
            exe, proxy, env = connection_options(config)
            client = CodexConnection(exe, timeout=2, proxy_args=proxy, env=env)
            try:
                native_state, _ = inspect_thread(client, native)
                working = native_state == "active"
            finally:
                client.close()
    if station is None:
        name = requested.get("name") or args.name or f"{CLIENTS.get(getattr(args,'client',None),host.title())} · {project}"
        create = station_cli.create_station(profile, name=name, project=project, root=root, host=host,
                                           native=native, port=instance["port"], resume=bool(requested),
                                           working=working,
                                           fixed_station=fixed)
        if create.get("status") != "connected":
            raise Error(create.get("status", "station_creation_unconfirmed"))
        station = station_cli.Station(profile)
    else:
        joined = station.ensure(native, working=working,
                               coordination_read=False)
        if joined.get("status") != "connected":
            raise Error(joined.get("status", "station_resume_unconfirmed"))
        # A rejoin renews transport only. The final status read still checks
        # for a concurrent handoff before reporting the duty as ours.
        if role and role["assigned"] is None:
            station.client.call("office/center", {"duty":role["id"], "action":"join", "version":role["version"],
                "request_id":f"join-duty-{role['id']}-{role['version']}", "session_id":joined["session_id"]})
    adapter = "inbox"
    if config:
        if station.p.get("native_status_connection"):
            adapter = "reused"
            try:
                if any(config.get(k) != configured.get(k) for k in ("executable", "codex_home", "window_directory")) or (
                        window and args.repair_adapter):
                    raise ValueError("adapter_binding_changed_reinstall_and_recheck")
                adapter_cli.run(SimpleNamespace(profile=profile, action="doctor"))
            except ValueError as error:
                if str(error) != "adapter_binding_changed_reinstall_and_recheck":
                    raise
                if not args.repair_adapter:
                    raise AdapterRepairRequired(args, native) from None
                adapter_cli.run(SimpleNamespace(profile=profile, action="install", replace=True,
                                codex=config["executable"], codex_home=config["codex_home"],
                                wsl_distro=config.get("distro"), wsl_user=config.get("user"),
                                wsl_executable=config.get("wsl_executable"), codex_window=window))
                adapter_cli.run(SimpleNamespace(profile=profile, action="doctor"))
                adapter = "reinstalled"
        else:
            options = {"wsl_distro": None, "wsl_user": None, "wsl_executable": None, "replace": False}
            adapter_cli.run(SimpleNamespace(profile=profile, action="install", codex=config["executable"],
                                            codex_home=config["codex_home"], codex_window=window, **options))
            adapter = "installed"
    client = getattr(args,"client",None)
    mode = getattr(args,"receive_mode",None)
    engineer=args.engineer or (CLIENTS.get(client,host.title()) if first_join or client else None)
    if not first_join and not (guide.get("station_inbox") or engineer or args.name or mode or client or config):
        args.channel_test={"communication":"on_demand","first_send":"unsupported"}
        return station,adapter
    try:
        args.channel_test=station_mail.self_test(station,native,guide,mode=mode,engineer=engineer,client=client)
    except (Error,OSError,ValueError) as error:
        args.channel_test={"communication":"on_demand","first_send":"unconfirmed",
                           "reason":getattr(error,"code",type(error).__name__)}
    return station, adapter


def own_profile(args, health, guide):
    native = args.native_session_id or os.environ.get("CODEX_THREAD_ID", "")
    host = args.host or "codex"
    if not station_cli.ID.fullmatch(native):
        raise Error("current_native_session_required")
    profile = args.profile or existing_profile(guide, health["office_id"], args.project or "os", host, native,
                                                office_entry=not args.project)
    if not profile.is_file():
        raise Error("existing_station_profile_missing" if args.profile else "current_session_not_joined_use_join")
    station = station_cli.Station(profile)
    if (station.seat().get("station_binding") or {}).get("native_session_id") != native:
        raise Error("current_native_station_required")
    return station


def rename_station(station, native, name):
    if not name.strip() or len(name) > 80 or not name.isprintable():
        raise Error("invalid_station_name")
    name = name.strip()
    seat = station.require_live_binding(native)
    if not seat.get("can_rename") or type(seat.get("version")) is not int:
        raise Error("office_rename_unavailable")
    changed = seat["name"] != name
    if changed:
        station.client.call("center/seat-update", {
            "id": seat["id"], "name": name, "version": seat["version"], "request_id": uuid4().hex,
        })
    current = station.require_live_binding(native)
    if (current["name"] != name or any(current[k] != seat[k] for k in
            ("id", "project", "session_id", "epoch", "scope"))):
        raise Error("station_rename_unconfirmed")
    return {"seat_id": current["id"], "name": name, "version": current["version"], "changed": changed}


def status(station, args):
    query = {}
    if args.project:
        query["project"] = args.project
    if getattr(args, "view", None):
        query["view"] = args.view
    elif not args.project:
        query["view"] = "assigned"
    if getattr(args, "since", None) and not getattr(args, "focus", False):
        query["since"] = args.since
    return station.client.call("office/status", query=query)


def resume_generic_session(station, native):
    """Auto-resume the exact same generic native binding ONLY on server expiry or confirmed idle lease timeout.

    Explicitly refuses when local state is still 'connected' while server is 'disconnected' (no timeout evidence),
    or on revoked seats, native handoffs, or explicit local finish().
    """
    if station_mail.resume_expired(station, native):
        return True
    if station.p.get("host") != "generic":
        return False
    state = station.state()
    helper_reason = (state.get("helper_result") or {}).get("reason")
    confirmed_timeout = (
        state.get("status") == "closed"
        and helper_reason in ("activity_expired", "maximum_duration", "lease_expired")
    )
    if not confirmed_timeout or state.get("native_session_id") != native or not state.get("session_id"):
        return False
    seat = station.seat()
    if (seat.get("session_id") or not seat.get("selectable") or seat.get("id") != station.p.get("seat_id")
            or (seat.get("station_binding") or {}).get("native_session_id") != native):
        return False
    previous = station.client.call("sessions/" + state["session_id"])["session"]
    if (previous.get("state") not in ("expired", "disconnected") or previous.get("seat_id") != seat["id"]
            or previous.get("native_session_id") != native):
        return False
    outcome = station.ensure(native, coordination_read=False, require_existing_binding=True)
    if outcome.get("status") != "connected":
        raise ValueError("station_resume_unconfirmed")
    station_mail.active_session(station, native)
    return True


def station_busy_state(row):
    row = row if isinstance(row, dict) else {}
    channel = row.get("channel") if isinstance(row.get("channel"), dict) else {}
    runtime_state = str(row.get("runtime_state") or row.get("state") or "").strip().lower()
    busy = runtime_state in ("running", "working")
    receive_mode = channel.get("receive_mode") or ("realtime" if row.get("communication") == "realtime" else "on_demand")
    communication = row.get("communication") or ("realtime" if receive_mode == "realtime" else "on_demand")
    return runtime_state, busy, communication, receive_mode


def describe_delivery_expectation(station, target_actor, *, forced_on_demand=False):
    target = {}
    try:
        awareness = station.client.call("office/awareness")
        target = next((r for r in (awareness.get("stations") or []) if r.get("actor_id") == target_actor), {})
    except (Problem, Error, OSError, ValueError, KeyError):
        target = {}
    runtime_state, busy, communication, receive_mode = station_busy_state(target)
    effective_comm = "on_demand" if forced_on_demand else communication
    effective_mode = "on_demand" if forced_on_demand else receive_mode
    inbound = target.get("inbound") or ""
    if (not target or target.get("connected") is False or
            runtime_state in ("offline", "disconnected", "expired", "revoked", "lost", "stale")):
        busy = False
        expect = "offline_or_unknown"
        note = "消息已投递，当前无法确认对方能立即收件。请等待本人签收。"
    elif effective_comm == "realtime" and inbound == "acknowledged":
        expect = "immediate_window"
        note = "实时通道可用，窗口接收和本人签收分别以各自回执为准。"
    elif effective_comm == "on_demand":
        expect = "next_turn_or_inbox"
        if busy:
            note = "对方为按需收件工位且当前有活跃执行，将在回合间或主动查收时处理。"
        elif runtime_state in ("unknown", "checking", "deferred", ""):
            note = "对方按需收件，暂未确认当前执行状态。消息已送达收件箱，等待本人签收。"
        else:
            note = "消息已送达收件箱，等待对方按需查收并签收。"
    else:
        expect = "next_turn_or_inbox" if runtime_state in ("running", "working", "idle", "waiting_user", "paused") else "offline_or_unknown"
        note = "消息已写入工位收件箱，等待对方查收并提交本人回执。"
    return {
        "actor_id": target_actor,
        "name": target.get("name"),
        "communication": effective_comm,
        "receive_mode": effective_mode,
        "runtime_state": runtime_state or "unknown",
        "busy": busy,
        "expect_reply": expect,
        "note": note,
    }


def _fields(row, *names):
    return {k: row[k] for k in names if k in row and row[k] not in (None, "", [], {})}


def _compact_claim(item, sources=None):
    if not isinstance(item, dict):
        return item
    out = _fields(item, "key", "actor", "name", "paths", "origin", "brief", "refs", "status")
    # An older office has refs and a union of paths. Never zip those arrays:
    # each scope may have more than one path, or have overlapping paths.
    rows = item.get("scopes") or []
    if not rows and sources:
        rows = [sources[ref] for ref in item.get("refs", []) if ref in sources]
    if len(rows) == 1 and item.get("refs") == [rows[0].get("key")] and item.get("paths") == rows[0].get("paths"):
        out.update(_fields(rows[0], "status"))
    elif rows:
        out["scopes"] = [_fields(row, "key", "paths", "status") for row in rows]
    return out


def _focus_claim(row):
    # Omit the path union only when every reference has a known mapping.
    refs = row.get("refs") or []
    entries = row.get("scopes") or []
    if refs and all(r.get("paths") for r in entries) and refs == [r.get("key") for r in entries]:
        return _fields(row, "actor", "name", "origin", "scopes")
    return row


def _focus_next(counts, incoming, current):
    if counts.get("direct") or incoming.get("inbox"):
        return "read_station_inbox"
    if counts.get("mentions") or counts.get("more_mentions") or incoming.get("mention"):
        return "read_mentions"
    if incoming.get("read_action"):
        return "review_requested_actions"
    if counts.get("plan_changes"):
        return "review_plan_changes"
    if counts.get("needs_plan"):
        return "link_work_to_plan"
    if counts.get("unclassified_parts"):
        return "review_user_requirements"
    if incoming.get("binding_review") or incoming.get("unconfirmed"):
        return "review_binding"
    if incoming.get("window_pending"):
        return "check_window_receipt"
    if counts.get("awaiting_verification") or counts.get("awaiting_acceptance"):
        return "review_delivery"
    return current


def focus_status(result, since=None):
    """Bounded private triage view. No message body, native binding, ACK or read cursor."""
    if result.get("error") or result.get("unchanged"):
        return result
    shared = result.get("shared") or {}
    plans = shared.get("plans") or {}
    follow = shared.get("followups") or {}
    counts = result.get("attention") or {}
    queue = result.get("station_inbox") or {}
    own = result.get("self") or {}
    if isinstance(own, str):
        own = next((s for s in result.get("stations", []) if s.get("actor_id") == own), {"actor_id": own})
    view = {
        "project": result.get("project"),
        "self": _fields(own, "actor_id", "name", "role", "runtime_state", "connected", "transport",
                        "inbound", "communication", "busy", "work_report_current", "binding_version"),
        "attention": counts,
    }
    view.update(_fields(result, "resumed_after_expiry"))
    peers = result.get("related") or result.get("stations") or []
    peers = [_fields(peer, "actor_id", "name", "connected", "transport", "communication", "runtime_state",
                     "work_report_current", "inbound") for peer in peers if isinstance(peer, dict)
             and peer.get("actor_id") and peer.get("actor_id") != own.get("actor_id")]
    if peers:
        view["peers"] = peers
    if queue.get("total"):
        view["inbox"] = _fields(queue, "by_priority", "next_id")
    for key in ("incoming", "outgoing"):
        if follow.get(key):
            peer = "sender" if key == "incoming" else "recipient"
            view[key] = [_fields(r, "reference", peer, "sent", "state", "category", "action_required")
                         for r in follow[key]]
    routes = follow.get("incoming_counts") or {}
    if counts.get("followup_in"):
        view["incoming_counts"] = routes
    for key in ("mine", "occupied"):
        if shared.get(key):
            view[key] = [_focus_claim(row) for row in shared[key]]
    view.update(_fields(shared, "issues", "build_queue", "replay_advice"))
    view["board"] = _fields(shared, "latest", "unread")
    rec = shared.get("recovery") or {}
    if rec.get("handed_off_recent"):
        view["board"]["recent"] = [_fields(h, "key", "parent", "actor", "owner", "name", "owner_name")
                                   for h in rec["handed_off_recent"]]
        view["board"].update(_fields(rec, "recent_from_first_page"))
    relevant = [p for p in plans.get("active", [])
                if p.get("pending") or p.get("state") == "blocked" or p.get("owner") == own.get("actor_id")]
    if relevant:
        view["plans"] = relevant
    view.update(_fields(plans, "delivery", "unplanned"))
    if plans.get("more"):
        view["more_plans"] = True
    for key in ("tasks", "pending_verifications", "awaiting_self_report", "blockers"):
        if result.get(key):
            view[key] = [_fields(t, "id", "task_id", "title", "status", "version", "owner", "assignee")
                         for t in result[key] if isinstance(t, dict)]
    requirements = result.get("user_requirements") or {}
    if counts.get("unclassified_parts"):
        view["requirements"] = [_fields(q, "id", "revision", "pending") for q in requirements.get("items", [])
                                if q.get("pending")]
    onboarding = result.get("agent_onboarding") or {}
    pending = [_fields(item, "task_id", "status", "version", "checkpoint_version", "checkpoint_state")
               for key in ("resumable_tasks", "review_tasks", "awaiting_self_check")
               for item in onboarding.get(key, [])]
    if pending:
        view["checkpoints"] = pending
    action = _onboarding_action(onboarding) if all(k in onboarding for k in
             ("resumable_tasks", "review_tasks", "awaiting_self_check")) else result.get("next")
    view["next"] = _focus_next(counts, routes, action or "check_status")
    if view["next"] in ("idle_or_await", "check_status"):
        delivery = plans.get("delivery") or {}
        if result.get("blockers") or any(delivery.get(k) for k in ("conflict_count","blocked","blocked_tasks","unassigned")):
            view["next"] = "review_blockers"
        elif counts.get("tasks"):
            view["next"] = "review_assigned_tasks"
        elif shared.get("mine"):
            view["next"] = "review_open_scopes"
    missing = []
    if not shared or shared.get("available") is False:
        missing.append("sync")
    if not plans or plans.get("available") is False:
        missing.append("plan list")
    if counts.get("unread") is None or not follow or counts.get("direct") is None:
        missing.append("inbox")
    if missing:
        view["retry"] = missing
        return view
    # Compare only a successfully read projection. The shared board, same-count
    # replacements, states and recipient binding all participate. This never
    # advances --through, confirms a plan or acknowledges a message.
    data = json.dumps(view, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    cursor = "focus-" + hashlib.sha256(data.encode()).hexdigest()[:24]
    if since == cursor:
        return {"unchanged": True, "cursor": cursor, "project": view["project"], "next": view["next"],
                "attention": {k: v for k, v in counts.items() if v and k != "communication"}}
    return {**view, "cursor": cursor}


def compact_shared_payload(shared, *, reopen=False):
    if not isinstance(shared, dict) or shared.get("available") is False or shared.get("compact") is True:
        return shared
    recovery = shared.get("recovery") if isinstance(shared.get("recovery"), dict) else {}
    claims = shared.get("claims") if isinstance(shared.get("claims"), list) else []
    mine_raw = recovery.get("mine") if isinstance(recovery.get("mine"), list) else [c for c in claims if c.get("mine")]
    occ_raw = recovery.get("occupied") if isinstance(recovery.get("occupied"), list) else [c for c in claims if not c.get("mine")]
    issues_raw = shared.get("issues") if isinstance(shared.get("issues"), list) else []
    open_issues = [
        {k: i[k] for k in ("key", "category", "target", "actor", "name", "brief", "status") if i.get(k) not in (None, "")}
        for i in issues_raw if isinstance(i, dict) and i.get("status") not in ("resolved", "closed")
    ]
    out = {"compact": True}
    for k in ("project", "latest", "unread", "via"):
        if k in shared and shared[k] is not None:
            out[k] = shared[k]
    # Reconstruct exact associations even while a resident office predates scopes.
    sources = {c["key"]: c for c in claims if c.get("key")}
    for t in shared.get("task_claims") or []:
        if t.get("task"):
            key = "TASK-" + t["task"]
            sources[key] = {**t, "key": key}
    out["mine"] = [_compact_claim(c, sources) for c in mine_raw]
    out["occupied"] = [_compact_claim(c, sources) for c in occ_raw]
    out["issues"] = open_issues
    followups = shared.get("followups")
    if isinstance(followups, dict):
        out["followups"] = {
            "pending_in": followups.get("pending_in", 0),
            "pending_out": followups.get("pending_out", 0),
            **({"incoming_counts": followups["incoming_counts"]} if "incoming_counts" in followups else {}),
            "incoming": followups.get("incoming") or [],
            "outgoing": followups.get("outgoing") or [],
        }
    plans = shared.get("plans")
    if isinstance(plans, dict):
        if plans.get("available") is False:
            out["plans"] = plans
        else:
            active_plans = []
            for p in plans.get("items") or []:
                if not isinstance(p, dict):
                    continue
                if p.get("pending") or p.get("state") not in ("completed", "done"):
                    active_plans.append({
                        k: p[k] for k in ("key", "version", "owner", "state", "title", "pending")
                        if p.get(k) not in (None, "")
                    })
            unplanned = plans.get("unplanned")
            plan_out = {
                "pending": plans.get("pending", 0),
                "total": plans.get("total", len(plans.get("items") or [])),
                "active": active_plans,
            }
            if isinstance(unplanned, dict) and unplanned.get("mine"):
                plan_out["unplanned"] = {"mine": unplanned["mine"]}
            if plans.get("next"):
                plan_out["next"] = plans["next"]
            if plans.get("more"):
                plan_out["more"] = True
            delivery = plans.get("delivery") or {}
            warnings = _fields(delivery, "conflicts", "conflict_count", "blocked", "blocked_tasks",
                               "blocked_refs", "unassigned", "unassigned_refs", "pending", "awaiting")
            if any(warnings.values()):
                plan_out["delivery"] = {k: v for k, v in warnings.items() if v}
            out["plans"] = plan_out
    bq = shared.get("build_queue")
    if isinstance(bq, dict):
        bq_out = {"state": bq.get("state") or "unknown", "active_jobs": len(bq.get("jobs") or [])}
        if bq.get("jobs"):
            bq_out["jobs"] = bq["jobs"]
        if isinstance(bq.get("last"), dict):
            bq_out["last"] = {k: bq["last"][k] for k in ("seq", "kind", "scene", "result") if k in bq["last"]}
        out["build_queue"] = bq_out
    if shared.get("replay_advice"):
        out["replay_advice"] = shared["replay_advice"]
    obs = shared.get("observation")
    if isinstance(obs, dict) and (obs.get("awaiting_ack") or obs.get("unscoped")):
        out["observation"] = {
            "awaiting_ack": obs.get("awaiting_ack") or {},
            "unscoped": obs.get("unscoped") or [],
        }
    if reopen and recovery:
        handed = recovery.get("handed_off") if isinstance(recovery.get("handed_off"), list) else []
        recent = recovery.get("handed_off_recent")
        from_page = not isinstance(recent, list)
        if from_page:
            recent = list(reversed(handed[-3:]))
        rec_out = {
            "check_before_writing": recovery.get("check_before_writing"),
            "handed_off_total": len(handed),
            "more": bool(recovery.get("more")),
            "handed_off_recent": [
                {k: h[k] for k in ("key", "parent", "actor", "owner", "owner_name", "name", "brief", "paths") if h.get(k) not in (None, "", [])}
                for h in recent[:3] if isinstance(h, dict)
            ],
        }
        if recovery.get("more"):
            rec_out["total_is_page_count"] = True
            if from_page:
                rec_out["recent_from_first_page"] = True
        if recovery.get("local_changes") is not None:
            rec_out["local_changes"] = recovery["local_changes"]
        if recovery.get("next"):
            rec_out["next"] = recovery["next"]
        out["recovery"] = rec_out
    return out


def _compact_station_row(row):
    if not isinstance(row, dict):
        return row
    runtime_state, busy, communication, receive_mode = station_busy_state(row)
    out = {}
    for k in (
        "actor_id", "name", "host", "inbound", "work_report_current", "summary", "task", "write_paths",
        "transport", "connected", "reported_at", "expected_until",
    ):
        if k in row and row[k] is not None and row[k] != "" and row[k] != []:
            out[k] = row[k]
    out["communication"] = communication
    out["receive_mode"] = receive_mode
    out["runtime_state"] = runtime_state or "unknown"
    out["busy"] = busy
    return out


def compact_command_output(command, result, *, full=False, reopen=False, args=None):
    if full or not isinstance(result, dict):
        return result
    if "shared" in result:
        is_ack_or_single_inbox = (
            command == "inbox" and args is not None and any((
                getattr(args, "ack_id", None),
                getattr(args, "ack_file", None),
                getattr(args, "ack_mention", None) is not None,
                getattr(args, "message", None),
                getattr(args, "delivery_id", None),
            ))
        )
        if is_ack_or_single_inbox or command == "task-checkpoint":
            result.pop("shared", None)
        else:
            result["shared"] = compact_shared_payload(result["shared"], reopen=reopen or getattr(args, "focus", False))
    if command == "resume" and isinstance(result.get("recovery"), dict) and "shared" not in result:
        compact_root = compact_shared_payload(result, reopen=True)
        for k in ("attention", "agent_onboarding", "resumed_after_expiry"):
            if k in result:
                compact_root[k] = result[k]
        result = compact_root
    if command in ("inbox", "join"):
        result.pop("examples", None)
    if command == "inbox":
        has_unread_mail = bool(result.get("messages") or result.get("receipt"))
        if not has_unread_mail:
            result.pop("ack_instruction", None)
    if command == "work-report":
        mentions = result.get("mentions")
        if isinstance(mentions, dict) and mentions.get("status") == "available" and not mentions.get("items") and not mentions.get("more_to_scan"):
            result["mentions"] = {"status": "available", "count": 0}
    if command in ("status", "join") and isinstance(result.get("stations"), list):
        result["stations"] = [_compact_station_row(r) for r in result["stations"]]
    if isinstance(result.get("self"), dict):
        rt, busy, comm, mode = station_busy_state(result["self"])
        result["self"] = {**result["self"], "runtime_state": rt or result["self"].get("runtime_state") or "unknown", "busy": busy, "communication": comm, "receive_mode": mode}
    if command == "status" and getattr(args, "focus", False):
        return focus_status(result, getattr(args, "since", None))
    return result


def build_checkpoint_payload(args):
    inline_fields = ("version", "state", "request_id", "scope", "work", "plan", "completed", "evidence", "remaining", "blocker", "next_step")
    has_inline = any(getattr(args, f, None) is not None for f in inline_fields)
    if getattr(args, "body_file", None) and has_inline:
        raise Error("task_checkpoint_body_file_and_inline_conflict")
    if getattr(args, "body_file", None):
        return station_cli.CLIENT.cli_body_file(args.body_file)
    if not has_inline:
        return None
    if args.version is None or args.version < 0 or not args.state:
        raise Error("task_checkpoint_inline_requires_version_and_state")
    return {
        "version": args.version,
        "state": args.state,
        "request_id": args.request_id or f"cp-{args.task}-v{args.version + 1}-{uuid4().hex[:8]}",
        "scope": args.scope or "",
        "work": args.work or "",
        "plan": args.plan or "",
        "completed": args.completed or "",
        "evidence": args.evidence or "",
        "remaining": args.remaining or "",
        "blocker": args.blocker or "",
        "next_step": args.next_step or "",
    }


def turn_sync(station, args, guide, native):
    if getattr(args, "report_state", None) and not getattr(args, "summary", None):
        raise Error("turn_sync_report_requires_summary")
    if getattr(args, "summary", None) and not getattr(args, "report_state", None):
        raise Error("turn_sync_summary_requires_report_state")
    work_report_result = None
    if getattr(args, "report_state", None):
        session = station.require_live_binding(native)["session_id"]
        work_report_result = adapter_cli.report_work(
            station, session, args.report_state, args.summary, getattr(args, "task", None),
            args.request_id or "work-" + uuid4().hex, None,
            args.ttl if guide.get("station_channels", {}).get("running_ttl_seconds") else None,
        )
    args.view = "assigned"
    args.since = None
    view = status(station, args)
    self_row = view.get("self") if isinstance(view.get("self"), dict) else {}
    rt, busy, comm, mode = station_busy_state(self_row)
    read_limit = getattr(args, "read_next", 5) or 5
    mentions = inbox_mentions(station, read_limit)
    messages = []
    total_direct = (view.get("station_inbox") or {}).get("total", 0)
    if guide.get("station_inbox"):
        live = station.require_live_binding(native)
        address = {"session_id": live["session_id"], "native_session_id": native}
        pending = station.client.call("office/receive", address)
        total_direct = pending.get("total", 0)
        # Never auto-ack: always return full message body and original receipt for explicit post-read ACK.
        messages = [
            station.client.call("office/receive", {**address, "id": item["id"]})
            for item in (pending.get("messages") or [])[:read_limit]
        ]
    counts = station_mail.attention({**view, "station_inbox": {"total": total_direct}}, mentions)
    unread = {k: counts[k] for k in ("direct", "mentions", "more_mentions", "unread")}
    checkpoint_cache = {}
    requested = getattr(args, "task", None)
    onboarding = build_agent_onboarding(station, view, checkpoint_cache=checkpoint_cache,
                                        requested=requested)
    # A task argument selects the one checked read. Never retry it outside the
    # binding check, including when the task disappeared or another actor took it.
    checkpoint = checkpoint_cache.get(requested)
    try:
        raw_shared = project_share(station, args, guide, "preview")
    except (Problem, Error, OSError, ValueError, KeyError):
        raw_shared = {"available": False, "retry": "sync"}
    if isinstance(raw_shared, dict) and raw_shared.get("available") is not False and "delivery" not in (raw_shared.get("plans") or {}):
        try:
            from project_plans import summary as plan_summary, transaction as plan_tx
            sview = shared_view(station, guide)
            with plan_tx(sview["shared_folder"], readonly=True) as db:
                raw_shared["plans"] = plan_summary(db, sview)
        except (Problem, Error, OSError, ValueError, KeyError):
            raw_shared["plans"] = {"available": False, "retry": "plan list"}
    attention = dict(counts)
    if isinstance(raw_shared.get("plans"), dict):
        attention["plan_changes"] = raw_shared["plans"].get("pending")
        attention["needs_plan"] = (raw_shared["plans"].get("unplanned") or {}).get("mine")
    if isinstance(raw_shared.get("followups"), dict):
        attention["followup_in"] = raw_shared["followups"].get("pending_in")
        attention["followup_out"] = raw_shared["followups"].get("pending_out")
    next_action = (
        "read_and_ack_messages" if messages else
        "ack_mentions" if (mentions.get("items") or []) else
        _focus_next(attention, (raw_shared.get("followups") or {}).get("incoming_counts") or {},
                    _onboarding_action(onboarding))
    )
    out = {
        "output": "full" if getattr(args, "full", False) else "compact",
        "station": {
            "actor_id": station.p.get("actor_id"),
            "name": self_row.get("name"),
            "project": view.get("project") or station.p.get("project"),
            "host": station.p.get("host"),
            "communication": comm,
            "receive_mode": mode,
            "runtime_state": rt or "unknown",
            "busy": busy,
        },
        "attention": attention,
        "unread": unread,
        "total": total_direct,
        "messages": messages,
        "mentions": mentions,
        "agent_onboarding": onboarding,
        "shared": raw_shared if getattr(args, "full", False) else compact_shared_payload(raw_shared, reopen=False),
        "next": next_action,
    }
    if messages:
        out["ack_instruction"] = "读完后将原 receipt JSON 交给 inbox --ack -，批量时输入 receipt 数组。点名单独用 inbox --ack-mention <序号>。"
    if checkpoint is not None:
        out["checkpoint"] = checkpoint
    if work_report_result is not None:
        out["work_report"] = work_report_result.get("work_report", work_report_result)
    if getattr(args, "full", False):
        out["status"] = view
    return out


def _binding_revision(value):
    return value if type(value) is int and value > 0 else None


def _onboarding_action(guide):
    if guide["resumable_tasks"]:
        return "continue_task"
    if guide["awaiting_self_check"]:
        return "verify_delivery"
    if guide["review_tasks"]:
        return "review_handoff"
    return "idle_or_await"


def build_agent_onboarding(station, view, *, checkpoint_cache=None, requested=None):
    """Recommend work only for this binding. Keep review separate from execution."""
    actor = station.p.get("actor_id")
    own = view.get("self") if isinstance(view.get("self"), dict) else {}
    state, busy, communication, mode = station_busy_state(own)
    project = station.p.get("project") or view.get("project")
    invalid = (not actor or own.get("actor_id") != actor or own.get("binding_invalid")
               or any(p and p != project for p in (view.get("project"),own.get("project")))
               or own.get("transport") in ("revoked","invalidated","disconnected","closed")
               or state in ("revoked","invalidated","offline","closed"))
    revision = _binding_revision(own.get("binding_version"))
    resume, review, verify = [], [], []
    seen = set()
    tasks = [t for src in ("tasks","awaiting_self_report") for t in (view.get(src) or [])
             if isinstance(t,dict) and isinstance(t.get("id"),str) and t["id"]]
    # Conflict detection precedes filtering: an older 'doing' row must not win
    # merely because it precedes its terminal, reassigned or replaced counterpart.
    facts, conflicts = {}, set()
    for t in tasks:
        identity = tuple(t.get(k) for k in ("project","owner","assignee","version","status",
                                             "binding_invalid","checkpoint"))
        if facts.setdefault(t["id"],identity) != identity:
            conflicts.add(t["id"])
    if requested:
        tasks = sorted(tasks, key=lambda t: t["id"] != requested)
    # Avoid N+1 requests during status polling. Fetch private details only for
    # the first verified task. A caller explicitly requesting that task can reuse it.
    fetched = False
    cache = {} if checkpoint_cache is None else checkpoint_cache
    for task in tasks:
        if task["id"] in seen:
            continue
        tid, status_code = task["id"], task.get("status")
        if status_code not in ("doing","planned","blocked","delivered"):
            continue
        if task.get("project") and task["project"] != project:
            continue
        if (task.get("owner") or task.get("assignee")) not in (None, actor):
            continue
        seen.add(tid)
        head = task.get("checkpoint") if isinstance(task.get("checkpoint"),dict) else {}
        version = _binding_revision(head.get("binding_version"))
        item = {"task_id":tid, "status":status_code, "title":task.get("title",""),
                "version":task.get("version"), "quote_count":task.get("quote_count",0),
                "checkpoint_version":head.get("version",0), "checkpoint_state":head.get("state","none")}
        reason = None
        if tid in conflicts or (task.get("assignee") and task["assignee"] != actor):
            reason = "原单状态或归属有冲突，先核对最新派工"
        elif invalid or task.get("binding_invalid") or head.get("binding_invalid"):
            reason = "先核对工位身份与绑定"
        elif task.get("owner") != actor:
            reason = "先核对派工和归属，未接单时查收原派工" if status_code == "planned" else "原单负责人待核对"
        elif not revision or (head and not version):
            reason = "绑定版本不完整，请核对原工位和检查点"
        elif version and version != revision:
            reason = "绑定已变更，先核对交接"
        elif status_code == "delivered":
            verify.append({**item, "first_step":"核对已交付的结果，补充自验记录"})
            continue
        elif status_code == "planned":
            reason = "核对派工后再接单"
        elif not _binding_revision(head.get("version")) or head.get("state") not in ("ready","paused","blocked"):
            reason = "核对原单与检查点，避免重复执行"
        if reason:
            review.append({**item, "first_step":reason})
            continue

        paused = status_code == "blocked" or head["state"] != "ready"
        if paused and tid != requested:
            review.append({**item, "first_step":"核对暂停原因和恢复条件，满足后再恢复"})
            continue
        cp = None
        if not fetched and (not requested or requested == tid):
            fetched = True
            try:
                cp = (station.client.call("office/task-checkpoint", query={"task":tid}) or {}).get("checkpoint")
            except (Problem, Error, OSError, ValueError):
                pass
            same = (isinstance(cp,dict) and cp.get("task",tid) == tid and cp.get("actor",actor) == actor
                    and not cp.get("binding_invalid") and _binding_revision(cp.get("binding_version")) == revision
                    and _binding_revision(cp.get("version")) == head["version"] and cp.get("state") == head["state"]
                    and (not cp.get("native_session_id") or not own.get("native_session_id")
                         or cp["native_session_id"] == own["native_session_id"]))
            cache[tid] = cp if same else None
            if not same:
                review.append({**item, "first_step":"检查点已变化或无法核对，请重读原单"})
                continue
        if paused:
            review.append({**item, "first_step":"核对暂停原因和恢复条件，满足后再恢复"})
            continue
        cp = cp or {}
        resume.append({**item, "where_left_off":cp.get("completed") or "按原单核对进度",
                       "what_remains":cp.get("remaining") or "读取剩余步骤", "blocker":"",
                       "first_step":cp.get("next_step") or "先读取最新检查点并核对工作范围"})
    if resume:
        summary = "从工单 " + resume[0]["task_id"] + " 继续，" + resume[0]["first_step"]
    elif verify:
        summary = "有已交付的工单待自验"
    elif review:
        summary = review[0]["first_step"]
    elif invalid:
        summary = "先核对当前工位与连接"
    else:
        summary = "当前没有在办工单，可查收新消息"
    return {
        "station":{"actor_id":actor, "name":own.get("name"), "project":project, "host":station.p.get("host"),
                   "receive_mode":mode, "communication":communication, "runtime_state":state or "unknown",
                   "busy":bool(busy and not invalid)},
        "resumable_tasks":resume, "review_tasks":review, "awaiting_self_check":verify, "summary":summary,
    }


def report_task(station, task_id, state, evidence, request_id, brief, *, completed=None, remaining=None,
                related_tasks=(), related_actors=(), verify=False, version=None, attachments=(), native=None):
    if not isinstance(brief,str) or not brief.strip() or len(brief)>120:
        raise Error("station_brief_required_max_120")
    if state=="delivered":
        # Older commands supplied only a human-written brief and evidence; keep any unreported remainder explicit.
        completed = completed or brief
        remaining = remaining or "原提交未单列遗留项"
        state = "completed"
    elif state=="completed":
        completed = brief if completed is None else completed
        remaining = "无" if remaining is None else remaining
    for item in dict.fromkeys(attachments):
        if not re.fullmatch(r"[0-9a-f]{32}",item):
            raise Error("invalid_archive_item_id")
        record=station.client.call("office/centers/archive",query={"item":item})
        if record["kind"]!="file":
            raise Error("archive_file_required")
        evidence+="\n"+record["attachment"]["name"]+"\n/api/fixed-stations/archive/"+item+"/file"
    fields = {"id":task_id,"state":state,"evidence":evidence,"request_id":request_id,"brief":brief}
    if state!="blocked":
        if not completed or not remaining:
            raise Error("completion_and_remaining_required")
        fields.update(completed=completed,remaining=remaining)
    if related_tasks or related_actors:
        fields.update(related_tasks=list(related_tasks), related_actors=list(related_actors))
    if version is not None:
        fields["version"] = version
    native = native or station.state().get("native_session_id")
    session, resumed = project_session(station, native, writing=True)
    fields["session_id"] = session
    result = station.client.call("office/task-verify" if verify else "office/task-report",fields)
    return project_receipt(station, native, session, resumed, result)


def coordination_mentions(station, limit=10):
    # Cache only the last settled position. An unread mention stays in the
    # office ledger and is returned again after a crash or another read.
    path = station.state_dir / "coordination-position.json"
    with station_cli.lock(path.with_suffix(".lock")):
        saved = station_cli.read_json(path) if path.is_file() else {}
        after, epoch = saved.get("after", 0), saved.get("epoch")
        floor, pending, more = after, [], True
        for _ in range(5):
            query = {"project":"coordination", "after":after, "limit":50}
            if epoch:
                query["stream_epoch"] = epoch
            try:
                page = station.client.call("center/inbox", query=query)
            except Error as error:
                if epoch and error.code in ("center_stream_epoch_mismatch","center_cursor_ahead_of_stream"):
                    after, floor, epoch = 0, 0, None
                    pending.clear()
                    continue
                raise
            epoch = page["stream_epoch"]
            more = page["has_more"]
            for index, row in enumerate(page["messages"]):
                if station.p["actor_id"] in row.get("mentions", []) and not row.get("read_at"):
                    pending.append({k:row[k] for k in ("seq","id","sender","brief","body","reply_to")})
                    if len(pending) == limit:
                        more = more or index + 1 < len(page["messages"])
                        break
                elif not pending:
                    floor = row["seq"]
            after = page["next_cursor"]
            if not pending:
                floor = after
            if len(pending) == limit or not page["has_more"]:
                break
        if epoch and saved != {"after":floor,"epoch":epoch}:
            station_cli.atomic(path, {"after":floor,"epoch":epoch})
        return {"status":"available","items":pending,"more_to_scan":more}


def inbox_mentions(station, limit=10):
    try:
        return coordination_mentions(station,limit)
    except Error as error:
        # The coordination stream is independent of native deliveries.
        return {"status":"unavailable","reason":error.code}


def addressed_message(station, seq):
    if seq < 1:
        raise Error("invalid_coordination_sequence")
    page = station.client.call("center/inbox", query={"project":"coordination","after":seq-1,"limit":1})
    row = next((row for row in page["messages"] if row["seq"] == seq
                and station.p["actor_id"] in row.get("mentions", [])), None)
    if row is None:
        raise Error("message_not_addressed_to_this_station")
    return row


def track_result(station,args,result,reference):
    result["reference"]=reference
    if getattr(args,"action_required",False):
        native=args.native_session_id or os.environ.get("CODEX_THREAD_ID")
        try:
            result["tracking"]=station_mail.follow(station,native,reference,"request")
        except (Error,OSError,ValueError) as error:
            # Delivery already has a durable ID. Only retry the follow-up.
            result.update(tracking_error=getattr(error,"code",type(error).__name__),
                          retry="follow --ref "+reference+" --step request")
    return result


def relay(station, args):
    target = args.to
    payload = {"project":"coordination","kind":"handoff","brief":args.brief,"body":args.text,"request_id":args.request_id}
    if args.reply_to is not None:
        original = addressed_message(station, args.reply_to)
        target = original["sender"]
        payload["reply_to"] = original["id"]
    if getattr(args,"action_required",False) and target==station.p["actor_id"]:
        raise Error("action_requires_another_recipient")
    result=station.client.call("center/message", {**payload,"mentions":[target]})
    track_result(station,args,result,"MSG-"+str(result["seq"]))
    if getattr(args,"on_demand",False):
        result["notification"]={"mode":"on_demand","state":"stored","sequence":result["seq"]}
    else:
        native=getattr(args,"native_session_id",None) or station.state().get("native_session_id")
        result["notification"]=station_mail.notify_mention(station,native,result,target,Error)
    result["delivery_expectation"] = describe_delivery_expectation(
        station, target, forced_on_demand=bool(getattr(args, "on_demand", False))
    )
    return result


def inbox(station, args, guide):
    if getattr(args,"message",None):
        return addressed_message(station,args.message)
    if args.ack_mention is not None:
        row = addressed_message(station, args.ack_mention)
        return station.client.call("center/ack", {"ids":[row["id"]],"request_id":"mention-read-"+row["id"]})
    mentions = inbox_mentions(station, args.read_next or 10) if not args.delivery_id and not args.ack_file else None
    # Older servers only exposed the current task list through this command.
    if not any((args.delivery_id, args.read_next, args.ack_file, getattr(args,"ack_id",None))):
        view = status(station, args)
        result = {**view, "mentions":mentions, "tasks":[station.client.call("center/task", query={"id":item["id"]}) for item in view["tasks"]]}
        summary = view.get("station_inbox")
        if not guide.get("station_inbox") or (summary is not None and not summary["total"]):
            return result
    native = args.native_session_id or os.environ.get("CODEX_THREAD_ID")
    live = station.require_live_binding(native)
    address = {"session_id":live["session_id"], "native_session_id":native}
    if getattr(args,"ack_id",None):
        if not args.challenge:
            raise Error("ack_id_requires_delivered_challenge")
        challenge=sys.stdin.readline().strip() if args.challenge=="-" else args.challenge
        return station_mail.delivery(station, native, "office/ack", {**address,"id":args.ack_id,"challenge":challenge})
    if args.ack_file:
        receipts = adapter_cli.read_receipt(args.ack_file, batch=True)
        if any(r["native_session_id"] != native for r in receipts):
            raise Error("office_receipt_identity_mismatch")
        # Each ACK retains its own idempotent result if another receipt in the batch fails.
        return {"deliveries":[station_mail.delivery(station, native, "office/ack", {**address, **r}) for r in receipts]}
    if args.delivery_id:
        return station.client.call("office/receive", {**address, "id":args.delivery_id})
    pending = station.client.call("office/receive", address)
    if args.read_next:
        return {"messages":[station.client.call("office/receive", {**address, "id":item["id"]})
                            for item in pending["messages"][:args.read_next]], "total":pending["total"], "mentions":mentions}
    result["station_inbox"] = pending
    return result


def publish_appearance(station, native, style, slot=None):
    session = station.require_live_binding(native)["session_id"]
    return station.client.call("station/avatar", {
        "session_id": session, "request_id": uuid4().hex, "appearance": style,
        **({"slot": slot} if slot else {}),
    })


def shared_view(station,guide):
    view=station.client.call("office/awareness")
    root=(guide.get("shared_office") or {}).get("root")
    folder=Path(view["shared_folder"])
    if (not root or folder.resolve().parent != Path(root).resolve()/"projects"
            or view["self"]!=station.p["actor_id"]):
        raise Error("office_shared_folder_unconfirmed")
    return view


# AI-CHAIN: link.channel -> link.presence | 只在原工位主动提交协作时接续通信，执行状态独立 | link | link.presence, link.channel
def project_session(station, native, *, writing):
    """A live binding costs one lookup. Only the owner can resume an expired writer."""
    try:
        return station.require_live_binding(native)["session_id"], False
    except Error as error:
        if (not writing or error.code != "join_own_current_native_first"
                or station.p.get("host") != "codex"
                or not station_mail.resume_expired(station, native, communication=True)):
            raise
    return station.require_live_binding(native)["session_id"], True


def project_receipt(station, native, session, resumed, result):
    if resumed:
        result["resumed_after_expiry"] = True
    return station_mail.note_commit(station, native, session, result)


def project_share(station, args, guide, action):
    fields = ("after","limit","through") if action=="sync" else ("target","category","brief","request_id","ref","paths","origin")
    payload = {key:getattr(args,key) for key in fields if getattr(args,key,None) is not None} if action!="preview" else {"limit":6}
    payload["action"]=action
    if action in ("preview","diagnose") and guide.get("project_board"):
        return station.client.call("office/board",query={"view":action,**({"target":payload["target"]} if "target" in payload else {})})
    writing = action in WRITES
    if action not in ("preview","diagnose"):
        native=args.native_session_id or os.environ.get("CODEX_THREAD_ID")
        session, resumed = project_session(station, native, writing=writing)
        if guide.get("project_board"):
            result = station.client.call("office/board",{**payload,"session_id":session})
            return project_receipt(station, native, session, resumed, result) if writing else result
    # A resident pre-upgrade office already exposes an authenticated project
    # directory. Use the same project ledger until the office is next started.
    view=shared_view(station,guide)
    if action in ("diagnose","issue","sync","preview"):
        try:
            enrich_legacy(view,get(guide["origin"],"/api/local-stations?view=canvas")["seats"])
            if args.command=="observe":
                recent=get(guide["origin"],"/api/canvas-deliveries")
                observe(view["shared_folder"],view["stations"],recent["deliveries"],recent["as_of"])
        except (OSError,ValueError,KeyError):
            pass  # Public station evidence is optional. Do not interrupt a sync.
    result=board(view,payload)
    result["via"]="shared_folder"
    return project_receipt(station, native, session, resumed, result) if writing else result


def station_plan(station,args,guide,native):
    from project_plans import follow_counts, run
    writing = args.operation == "save"
    session, resumed = project_session(station, native, writing=writing)
    view=shared_view(station,guide)
    if args.project and args.project!=view["project"]:
        raise Error("plan_project_mismatch")
    fields=("key","version","owner","title","change","work","criteria","evidence",
            "next","state","document","request_id","adjustment","refs","offset","moves","batch")
    value={k:getattr(args,k) for k in fields if getattr(args,k,None) is not None}
    quotes=[]
    if args.operation=="save":
        if args.global_change:
            value["global"]=True
        value["quote_ids"]=args.quote or []
        for qid in value["quote_ids"]:
            result=station.client.call("office/quotes",query={"project":view["project"],"id":qid})
            row=next((q for q in result["quotes"] if q["id"]==qid),None)
            if not row or result["project"]!=view["project"]:
                raise Error("plan_quote_missing")
            quotes.append(row)
    result=run(view,args.operation,value,quotes)
    if writing:
        return project_receipt(station, native, session, resumed, result)
    if args.operation=="check":
        try:
            snapshot=project_share(station,args,guide,"preview")
            result["communication"]=follow_counts(view["stations"],snapshot)
        except (Problem,Error,OSError,ValueError,KeyError):
            result["communication"]={"state":"unknown"}
    return result


def station_archive(station, native, args):
    session = station.require_live_binding(native)["session_id"]
    if args.verify_id is not None:
        return station.client.call("office/verify-archive", {"session_id": session, "id": args.verify_id})
    return station.client.call("office/archive", {"session_id": session, "request_id": args.request_id})


def command_parser():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    for name in (*BOARD_ACTIONS,"archive","plan","resume","turn-sync","follow","lookup","send","check-channel","classify","join", "status", "rename", "appearance", "work-report", "inbox", "relay", "knowledge", "center-read", "center-write", "organization-set", "publish", "task-start", "task-retire", "task-status", "task-reference", "task-report", "task-verify", "task-checkpoint", "task-quotes", "quote-add", "requirement-review", "remote"):
        command = commands.add_parser(name,allow_abbrev=False)
        command.add_argument("--project")
        command.add_argument("--aidebug", action="store_true")
        command.add_argument("--office-profile", type=Path, help="Office profile advertised by the OS Link guide")
        command.add_argument("--host", choices=(*station_cli.HOSTS,*CLIENTS))
        command.add_argument("--native-session-id")
        output_mode = command.add_mutually_exclusive_group()
        output_mode.add_argument("--full", action="store_true", help="输出完整历史快照与兼容字段（默认精简输出）")
        output_mode.add_argument("--compact", action="store_true", help="精简输出，保留全部冲突、签收、权限与中断证据（默认）")
        if name == "join":
            command.add_argument("--receive-mode", choices=("auto","turn-end","manual","send-only"),
                                 help="通用宿主的收件方式。AGY 默认回合后查收，Gemini 默认手动收件")
            command.add_argument("--icon-file", type=Path, help="新工位默认使用系统动态图标，仅在用户明确要求时加载自绘图标 JSON")
            command.add_argument("--duty", choices=("maintainer","reception","archive","center"),
                                 help="直接接入长期岗位，复用本人的原生会话和工位")
            command.add_argument("--repair-adapter", action="store_true",
                                 help="Replace a stale Codex adapter using this station's saved route and recheck it")
            command.add_argument("--name")
            command.add_argument("--engineer")
            command.add_argument("--codex")
            command.add_argument("--codex-window", action="store_true",
                                 help="使用本会话已启动的 Codex 窗口接收模块，首次更换加 --repair-adapter")
        else:
            command.add_argument("--profile", type=Path)
        if name in ("relay","send"):
            command.add_argument("--action-required",action="store_true",help="需要本人签收、接手并提供完成依据")
        if name == "archive":
            operation = command.add_mutually_exclusive_group(required=True)
            operation.add_argument("--request-id", help="备份当前工位可见的项目资料，重试沿用原请求编号")
            operation.add_argument("--verify-id", help="核验已有归档编号，保留原始记录")
        elif name=="plan":
            command.add_argument("operation",choices=("list","check","save","read","ack","handoff","restore"))
            command.add_argument("--move",dest="moves",action="append",help="计划编号@当前版本=目标工位编号，可重复")
            command.add_argument("--batch",help="交还计划时填写原交接请求编号")
            command.add_argument("--key",help="同一计划沿用固定的英文小写编号")
            command.add_argument("--version",type=int,help="保存需填写当前版本，新建为 0")
            command.add_argument("--quote",action="append",help="本项目用户原话编号，可重复")
            command.add_argument("--ref",dest="refs",action="append",help="关联 SCOPE 或 TASK，可重复")
            command.add_argument("--global-change",action="store_true",help="由负责人通知同项目所有工位")
            command.add_argument("--state",choices=("working","blocked","completed"))
            command.add_argument("--offset",type=int)
            for field in ("owner","title","change","work","criteria","evidence","next",
                          "document","request-id","adjustment"):
                command.add_argument("--"+field)
        elif name in ("follow","lookup"):
            command.add_argument("--ref",required=True)
            if name=="follow":
                command.add_argument("--step",choices=("show","request","take","complete","recall"),default="show")
                command.add_argument("--proof",help="给双方查看的交付依据或收回原因，最多 240 字")
        elif name in BOARD_ACTIONS:
            if name == "sync":
                command.add_argument("--after",type=int)
                command.add_argument("--limit",type=int)
                command.add_argument("--through",type=int,help="确认读完上次同步到的序号")
            if name in ("report-issue","diagnose"):
                command.add_argument("--target",help="同项目的工位名称或 actor，报障默认本人")
            if name=="report-issue":
                command.add_argument("--category",choices=CATEGORIES,default="other")
            if name=="begin":
                command.add_argument("--path",action="append",dest="paths",required=True,help="项目相对路径，可重复")
                command.add_argument("--origin",help="关联 MSG-序号 或 TASK-工单编号")
            if name in ("finish","note","resolve"):
                kind = "SCOPE" if name == "finish" else "ISSUE"
                command.add_argument("--ref", type=lambda v,k=kind: station_mail.ref_number(v,k),
                                     required=True, help=f"{kind}-序号")
            if name not in ("sync","diagnose","observe"):
                command.add_argument("--brief",required=True,help="面向本项目的公开摘要，最多 240 字")
                command.add_argument("--request-id",required=True,help="同一次请求重试时保持不变")
        elif name=="send":
            command.add_argument("--to",required=True)
            command.add_argument("--text",required=True)
            command.add_argument("--brief")
            command.add_argument("--request-id",required=True)
            command.add_argument("--priority",choices=("urgent","normal","silent"),default="urgent")
        elif name=="check-channel":
            command.add_argument("--request-id",required=True)
            command.add_argument("--receive-mode",choices=("auto","turn-end","manual","send-only"))
        elif name=="classify":
            command.add_argument("--quote",required=True)
            command.add_argument("--revision",required=True,type=int)
            command.add_argument("--part",required=True,type=int)
            command.add_argument("--kind",required=True,choices=("consultation","receipt"))
            command.add_argument("--result",required=True,help="实际答复或交付回执的可核对引用")
        elif name == "remote":
            from remote_station import configure
            configure(command)
        elif name == "turn-sync":
            command.add_argument("--task", help="同步读取指定原单的最新检查点")
            command.add_argument("--read-next", type=int, choices=range(1, 11), default=5, help="按优先级读取最多十份未读原件及回执（绝不自动签收）")
            command.add_argument("--report-state", choices=("running", "idle", "waiting_user", "paused"), help="可选：在同一回合同步提交报工状态")
            command.add_argument("--summary", help="配合 --report-state 提交的本轮工作摘要")
            command.add_argument("--ttl", type=int, help="配合 --report-state running 使用的预计下次报工秒数，60 至 14400")
            command.add_argument("--request-id", help="配合 --report-state 使用的幂等请求编号")
        elif name == "status":
            output_mode.add_argument("--focus", action="store_true",
                                     help="只看当前待办、工位状态、占用和阻塞。加 --since focus-… 可省略未变化的摘要")
            command.add_argument("--view", choices=("project", "assigned"))
            command.add_argument("--since")
        elif name == "rename":
            command.add_argument("--name", required=True, help="更改本人当前工位的显示名，保留原会话和分工")
        elif name == "appearance":
            style = command.add_mutually_exclusive_group(required=True)
            style.add_argument("--body-file", type=Path, help="完整工位样式，也支持已有像素画")
            style.add_argument("--icon-file", type=Path, help="仅在用户明确要求自绘时设置本人工位的矢量图标，默认沿用系统动效")
            style.add_argument("--example", action="store_true", help="打印矢量图标示例，无需接入")
            style.add_argument("--reset", action="store_true", help="恢复系统默认工位外观")
            command.add_argument("--slot",choices=("core","maintainer","center"))
        elif name == "work-report":
            command.add_argument("--ttl",type=int,help="工作中预计下次报工的秒数，60 至 14400，不延长连接")
            command.add_argument("--summary", required=True, help="一句话写清本轮工作及影响的文件或模块")
            command.add_argument("--public-title", help="允许在官网众创现场展示的当前工作标题")
            command.add_argument("--state", choices=("running","idle","waiting_user","paused"), default="running")
            command.add_argument("--task")
            command.add_argument("--request-id")
        elif name == "inbox":
            reading = command.add_mutually_exclusive_group()
            reading.add_argument("--id", dest="delivery_id",type=lambda v:v.removeprefix("DM-"), help="读取本人待收原件及回执")
            reading.add_argument("--message",type=lambda v:station_mail.ref_number(v,"MSG"),help="读取发给本人的 MSG-序号 原文")
            reading.add_argument("--ack-mention", type=lambda v:station_mail.ref_number(v,"MSG"), metavar="MSG", help="确认已读协作区中点名本人的原消息")
            reading.add_argument("--read-next", type=int, choices=range(1,11), help="按优先级读最多十份原件")
            reading.add_argument("--ack-file","--ack",type=Path,help="读完后提交原回执或其数组，- 表示 stdin")
            reading.add_argument("--ack-id",type=lambda v:v.removeprefix("DM-"),help="已读原件的投递编号，配合 --challenge -")
            command.add_argument("--challenge",help="随原件到达的值，使用 - 从标准输入读取")
        elif name == "relay":
            command.add_argument("--on-demand",action="store_true",help="只写入点名，跳过实时窗口通知")
            dest = command.add_mutually_exclusive_group(required=True)
            dest.add_argument("--to", help="在共同协作区点名这个 actor")
            dest.add_argument("--reply-to", type=lambda v:station_mail.ref_number(v,"MSG"), metavar="MSG", help="回复点名自己的原消息序号")
            command.add_argument("--text", required=True)
            command.add_argument("--brief", required=True)
            command.add_argument("--request-id", required=True)
        elif name == "knowledge":
            lookup = command.add_mutually_exclusive_group()
            lookup.add_argument("--query", default="")
            lookup.add_argument("--documents", action="store_true", help="列出本项目文档")
            lookup.add_argument("--document", help="按目录中的相对路径读取一份文档")
        elif name == "center-read":
            command.add_argument("--duty", required=True, choices=("maintainer","reception","archive","center"))
            for option in ("item","page","search","kind","document"):
                command.add_argument("--"+option)
        elif name in ("publish", "task-retire", "organization-set", "center-write"):
            command.add_argument("--body-file", type=Path, required=True)
        elif name == "task-start":
            command.add_argument("--task", required=True)
            command.add_argument("--receipt-file", type=Path)
        elif name == "task-status":
            command.add_argument("--request-id", required=True)
        elif name == "task-reference":
            command.add_argument("--task", required=True)
        elif name == "task-checkpoint":
            command.add_argument("--task", required=True)
            command.add_argument("--body-file", type=Path, help="UTF-8 JSON containing the next checkpoint revision")
            command.add_argument("--version", type=int, help="行内提交检查点：填写当前已知版本号（首版填 0）")
            command.add_argument("--state", choices=("working", "ready", "paused", "blocked"), help="行内提交检查点状态")
            command.add_argument("--request-id", help="行内提交幂等编号，省略时自动生成")
            command.add_argument("--scope", help="行内提交范围说明")
            command.add_argument("--work", help="行内提交本轮工作摘要")
            command.add_argument("--plan", help="行内提交计划说明")
            command.add_argument("--completed", help="行内提交已完成事项")
            command.add_argument("--evidence", help="行内提交验证依据")
            command.add_argument("--remaining", help="行内提交剩余事项")
            command.add_argument("--blocker", help="行内提交阻塞与恢复条件")
            command.add_argument("--next-step", help="行内提交下一步动作")
        elif name == "requirement-review":
            command.add_argument("--body-file",type=Path,required=True,help="原话编号、revision 与逐字分项的 JSON，- 表示 stdin")
        elif name == "task-quotes":
            command.add_argument("--task", required=True)
        elif name == "quote-add":
            command.add_argument("--task", required=True)
            command.add_argument("--message-ref", required=True)
            source = command.add_mutually_exclusive_group(required=True)
            source.add_argument("--text")
            source.add_argument("--text-file", type=Path, help="UTF-8 original message or - for stdin")
        elif name in ("task-report","task-verify"):
            command.add_argument("--attachment", action="append", default=[], help="附上有权读取的 Link 档案原件编号，可重复指定")
            command.add_argument("--brief", required=True, help="用一句话写清本工位的实际改动或验证及涉及的文件或模块，最多120字")
            command.add_argument("--task", required=True)
            if name=="task-report":
                command.add_argument("--state", choices=("blocked", "completed","delivered"), required=True)
                command.add_argument("--related-task", action="append", default=[], help="引用另一实际执行方的独立自验工单")
                command.add_argument("--related-actor", action="append", default=[], help="登记须由本人验收的联动工位")
            command.add_argument("--completed", help="已完成的范围，completed 状态默认使用简报")
            command.add_argument("--remaining", help="遗留事项，completed 状态默认无")
            command.add_argument("--version", type=int, help="按已读取的工单版本报交")
            command.add_argument("--evidence", required=True)
            command.add_argument("--request-id", required=True)
    return parser


def main():
    args = command_parser().parse_args()
    try:
        if args.command == "status" and args.since:
            if ((args.focus and not re.fullmatch(r"focus-[a-f0-9]{24}", args.since)) or
                    (not args.focus and args.since.startswith("focus-"))):
                raise Error("focus_cursor_mode_mismatch")
        for field,limit in (("brief",240 if args.command in BOARD_ACTIONS else 120),("summary",600),("text",8000)):
            content=getattr(args,field,None)
            if isinstance(content,str) and (len(content)>limit or not content.strip()):
                code="board_brief_invalid" if args.command in BOARD_ACTIONS else "invalid_"+field
                print(json.dumps({"error":code,"field":field,"min_chars":1,"max_chars":limit,"got":len(content)}))
                return 1
        if getattr(args,"challenge",None) and not getattr(args,"ack_id",None):
            raise Error("challenge_requires_ack_id")
        ttl_state = getattr(args, "state", None) or getattr(args, "report_state", None)
        if getattr(args,"ttl",None) is not None and (ttl_state!="running" or not 60<=args.ttl<=14400):
            raise Error("invalid_running_ttl_60_to_14400")
        args.client = ("agy" if args.host=="antigravity" else args.host) if args.host in CLIENTS else None
        if args.client:
            args.host="generic"
        if args.host=="generic" and not args.native_session_id:
            raise Error("generic_host_requires_own_native_session_id")
        if (getattr(args,"receive_mode",None)=="auto" and
                (args.host=="codex" or not args.host and os.environ.get("CODEX_THREAD_ID"))):
            args.receive_mode=None
        if getattr(args,"receive_mode",None) and args.host!="generic":
            raise Error("receive_mode_requires_generic_host")
        if getattr(args, "example", False):
            print(json.dumps(EXAMPLE, indent=2))
            return 0
        symbol = None
        if getattr(args, "icon_file", None):
            symbol = station_cli.CLIENT.cli_body_file(args.icon_file)
            if not valid_symbol(symbol):
                raise Error("invalid_station_symbol")
        instance, health, guide = discover(args.aidebug, args.office_profile)
        if ((getattr(args,"action_required",False) or getattr(args,"origin",None) or args.command in ("lookup","follow","resume"))
                and not (guide.get("project_board") or {}).get("follow")):
            raise Error("office_followup_upgrade_required")
        if args.command=="follow" and args.step=="recall" and "recall" not in guide["project_board"]["follow"].get("steps",[]):
            raise Error("office_recall_upgrade_required")
        if getattr(args,"action_required",False) and getattr(args,"priority",None)=="silent":
            raise Error("silent_cannot_require_action")
        if symbol and not guide.get("station_symbol"):
            raise Error("station_symbols_require_office_update")
        if args.command == "join":
            station, adapter = connect(args, instance, health, guide)
            args.view = "assigned"
            view = status(station, args)
            if args.duty and not any(d["id"]==args.duty and d["assigned"]==station.p["actor_id"]
                                     for d in view.get("fixed_stations", [])):
                raise Error("center_assignment_conflict")
            slot = args.duty if args.duty in ("maintainer", "center") else None
            if symbol:
                publish_appearance(station, args.native_session_id or os.environ.get("CODEX_THREAD_ID"),
                                   {"symbol": symbol, "leader": True}, slot)
            receiver = (view.get("self") or {}).get("inbound")
            next_action = ("read_station_inbox" if view.get("station_inbox",{}).get("total") else
                           "read_office_inbox" if adapter == "inbox" else
                           "read_my_tasks" if receiver == "acknowledged" else
                           "read_station_inbox" if receiver in ("awaiting_read", "presented") else
                           "ack_native_self_test" if receiver in ("accepted", "submitting") else
                           "review_receive_reason")
            view.update(adapter=adapter, profile=str(station.path), release=health.get("release"), next=next_action)
            view["channel_test"]=args.channel_test
            view["window_adapter"]=station_mail.window_guide(guide,station.p["actor_id"])
            report_args = [guide["join_command"], "work-report", "--host", station.p["host"],
                           "--native-session-id", args.native_session_id or os.environ["CODEX_THREAD_ID"]]
            if args.aidebug:
                report_args.append("--aidebug")
            if guide.get("office_profile"):
                report_args.extend(["--office-profile", guide["office_profile"]])
            if guide.get("station_symbol"):
                art_args = [guide["join_command"], "appearance", *report_args[2:], "--profile", str(station.path)]
                if slot:
                    art_args.extend(["--slot", slot])
                command = "& " + " ".join("'" + str(word).replace("'", "''") + "'" for word in art_args)
                view["station_symbol"] = {
                    "instruction": ICON_POLICY, "customize": "on_user_request",
                    "applied": bool(symbol), "slot": slot, "guide": "office/guide#station_symbol",
                    "example": "appearance --example",
                    "update_powershell": command + " --icon-file 'icon.json'",
                    "reset_powershell": command + " --reset",
                }
            report_args.extend(["--summary", "<本轮工作及影响的文件或模块>"])
            view["work_reporting"] = {
                "instruction": "开工前核对相关工位的简报和写入范围。对话任务在 summary 写一句工作及影响的文件或模块，正式工单交付时写在 brief。",
                "command_powershell": "& " + " ".join("'" + str(word).replace("'", "''") + "'" for word in report_args),
                "current": bool((view.get("self") or {}).get("work_report_current")),
            }
            if next_action == "read_my_tasks" and any(
                    duty.get("pending") and duty["actor"] == station.p["actor_id"] for duty in view.get("fixed_stations", [])):
                view["next"] = "read_fixed_station_queue"
            result = view
        else:
            station = own_profile(args, health, guide)
            if station.client.url != guide["origin"]:
                raise Error("profile_office_mismatch")
            native=args.native_session_id or os.environ.get("CODEX_THREAD_ID")
            resumed=False
            if args.command in ("status","plan","resume","turn-sync","follow","lookup","work-report","inbox","relay","send","share","check-channel","sync","begin","finish","note","report-issue","resolve","task-start","task-checkpoint","task-report","task-verify","task-quotes","task-reference","rename"):
                if station.p.get("host") == "codex" and args.command == "work-report":
                    resumed=station_mail.resume_expired(station,native,reporting=True)
                elif station.p.get("host") == "codex" and args.command in (
                        "inbox","send","relay","turn-sync","follow","lookup","check-channel"):
                    resumed=station_mail.resume_expired(station,native,communication=True)
                else:
                    resumed=resume_generic_session(station,native)
            if args.command == "archive":
                result = station_archive(station, native, args)
            elif args.command=="plan":
                result=station_plan(station,args,guide,native)
            elif args.command=="turn-sync":
                result=turn_sync(station,args,guide,native)
            elif args.command=="follow":
                result=station_mail.follow(station,native,args.ref,args.step,args.proof)
            elif args.command=="resume":
                result=project_share(station,args,guide,"preview")
                own_view=status(station,args)
                result["attention"]=station_mail.attention(own_view,inbox_mentions(station))
                result["agent_onboarding"]=build_agent_onboarding(station,own_view)
            elif args.command=="lookup":
                if args.ref.startswith(("MSG-","DM-")):
                    result=station_mail.follow(station,native,args.ref)
                elif args.ref.startswith("TASK-"):
                    result=station.client.call("center/task",query={"id":args.ref[5:]})
                else:
                    result=project_share(station,args,guide,"lookup")
            elif args.command in BOARD_ACTIONS:
                result = project_share(station,args,guide,BOARD_ACTIONS[args.command])
            elif args.command=="send":
                priority=args.priority
                if priority=="urgent" and not guide.get("station_channels",{}).get("window_protocol"):
                    target=next((r for r in station.client.call("office/awareness").get("stations",[])
                                 if r.get("actor_id")==args.to),{})
                    if target.get("inbound")!="acknowledged" or target.get("channel"):
                        priority="normal"
                if args.action_required and station.p["actor_id"]==args.to:
                    raise Error("action_requires_another_recipient")
                result=station_mail.send(station,native,args.to,args.text,args.request_id,args.brief,priority)
                track_result(station,args,result,"DM-"+result["id"])
                result["delivery_expectation"] = describe_delivery_expectation(station, args.to)
            elif args.command=="check-channel":
                result=station_mail.self_test(station,native,guide,args.request_id,args.receive_mode,client=args.client)
                result["window_adapter"]=station_mail.window_guide(guide,station.p["actor_id"])
            elif args.command=="classify":
                value=station_mail.classify_requirement(status(station,args),args.quote,args.revision,args.part,args.kind,args.result)
                result=station.client.call("office/requirement-review",value)
            elif args.command == "remote":
                from remote_station import run
                result = run(station, args, args.native_session_id or os.environ.get("CODEX_THREAD_ID"))
            elif args.command == "relay":
                result = relay(station,args)
            elif args.command == "work-report":
                native = args.native_session_id or os.environ["CODEX_THREAD_ID"]
                session = station.require_live_binding(native)["session_id"]
                result = adapter_cli.report_work(station, session, args.state, args.summary, args.task,
                                                 args.request_id or "work-" + uuid4().hex,args.public_title,
                                                 args.ttl if guide.get("station_channels",{}).get("running_ttl_seconds") else None)
                if args.ttl and not result["work_report"].get("ttl"):
                    result["ttl_status"]="requires_new_office"
            elif args.command == "rename":
                result = rename_station(station, native, args.name)
            elif args.command == "appearance":
                style = ({"symbol": symbol, "leader": True} if symbol else
                         {} if args.reset else station_cli.CLIENT.cli_body_file(args.body_file))
                native = args.native_session_id or os.environ.get("CODEX_THREAD_ID")
                result = publish_appearance(station, native, style, args.slot)
            elif args.command == "organization-set":
                result = station.client.call("center/organization-set", station_cli.CLIENT.cli_body_file(args.body_file))
            elif args.command == "knowledge":
                params = {}
                if args.documents:
                    params["documents"] = "1"
                elif args.document is not None:
                    params["document"] = args.document
                elif args.query:
                    params["q"] = args.query
                result = station.client.call("office/knowledge", query=params)
            elif args.command == "center-read":
                params = {k:getattr(args,k) for k in ("item","page","search","kind","document") if getattr(args,k)}
                result = station.client.call("office/centers/"+args.duty, query=params)
            elif args.command == "center-write":
                value = station_cli.CLIENT.cli_body_file(args.body_file)
                native = (station.seat().get("station_binding") or {}).get("native_session_id")
                value["session_id"] = station.require_live_binding(native)["session_id"]
                result = station.client.call("office/center", value)
            elif args.command == "publish":
                value = station_cli.CLIENT.cli_body_file(args.body_file)
                value["session_id"] = station.require_live_binding(
                    (station.seat().get("station_binding") or {}).get("native_session_id"))["session_id"]
                if "project" not in value:
                    value["project"] = args.project or station.seat().get("work_project") or station.p["project"]
                result = station.client.call("office/task-publish", value)
            elif args.command == "task-retire":
                result = station.client.call("center/task-retire", station_cli.CLIENT.cli_body_file(args.body_file))
            elif args.command == "task-start":
                native = (station.seat().get("station_binding") or {}).get("native_session_id")
                receipt = adapter_cli.read_receipt(args.receipt_file) if args.receipt_file else {}
                if receipt and receipt["native_session_id"] != native:
                    raise Error("office_receipt_identity_mismatch")
                joined = station.ensure(native, working=True, coordination_read=False,
                                       require_existing_binding=True)
                if joined.get("status") != "connected":
                    raise Error(joined.get("status", "station_resume_unconfirmed"))
                result = station.client.call("office/task-start", {
                    **receipt, "task": args.task, "session_id": joined["session_id"],
                })
            elif args.command == "task-status":
                result = station.client.call("office/publication", query={"request_id": args.request_id})
            elif args.command == "task-reference":
                result = station.client.call("office/task-reference", query={"task": args.task})
            elif args.command == "task-checkpoint":
                value = build_checkpoint_payload(args)
                if value is not None:
                    native = args.native_session_id or os.environ.get("CODEX_THREAD_ID")
                    session, resumed = project_session(station, native, writing=True)
                    result = station.client.call("office/task-checkpoint", {
                        **value, "task": args.task, "session_id": session,
                    })
                    result = project_receipt(station, native, session, resumed, result)
                else:
                    result = station.client.call("office/task-checkpoint", query={"task": args.task})
            elif args.command == "task-quotes":
                result = station.client.call("office/task-quotes", query={"task":args.task})
            elif args.command == "requirement-review":
                result=station.client.call("office/requirement-review",station_cli.CLIENT.cli_body_file(args.body_file))
            elif args.command == "quote-add":
                native = args.native_session_id or os.environ["CODEX_THREAD_ID"]
                ref = json.dumps([native, args.message_ref], ensure_ascii=False)
                original = args.text
                if args.text_file:
                    raw = sys.stdin.buffer.read() if args.text_file == Path("-") else args.text_file.read_bytes()
                    original = raw.decode("utf-8-sig")
                result = station.client.call("office/quotes", {
                    "id":"quote-" + hashlib.sha256(ref.encode()).hexdigest()[:32],
                    "source_session":native, "message_ref":args.message_ref,
                    "project":args.project or station.seat().get("work_project") or station.p["project"], "task":args.task, "text":original,
                })
            elif args.command in ("task-report","task-verify"):
                result = report_task(station, args.task, getattr(args,"state","verified"), args.evidence, args.request_id,
                                     args.brief, completed=args.completed, remaining=args.remaining, version=args.version,
                                     related_tasks=getattr(args,"related_task",[]), related_actors=getattr(args,"related_actor",[]),
                                     verify=args.command=="task-verify",attachments=args.attachment,
                                     native=args.native_session_id or (native if station.p.get("host")=="codex" else None))
            elif args.command == "inbox":
                result = inbox(station, args, guide)
            else:
                result = status(station, args)
            if resumed:
                result["resumed_after_expiry"]=True
        if args.command in ("join","status","work-report","inbox") and not result.get("unchanged"):
            native=args.native_session_id or os.environ.get("CODEX_THREAD_ID")
            if args.command=="inbox":
                if "messages" in result or "receipt" in result:
                    result["ack_instruction"]="读完后将原 receipt JSON 交给 inbox --ack -，批量时输入 receipt 数组。点名单独用 inbox --ack-mention <序号>。"
                if "mentions" in result and "messages" in result:
                    counts=station_mail.attention({"station_inbox":{"total":result.get("total",0)}},result["mentions"])
                    result["unread"]={k:counts[k] for k in ("direct","mentions","more_mentions","unread")}
            else:
                mentions=inbox_mentions(station)
                if "items" in mentions:
                    mentions["items"]=[{k:v for k,v in r.items() if k!="body"} for r in mentions["items"]]
                result["mentions"]=mentions
            if "station_inbox" in result or args.command=="work-report":
                overview=result
                if args.command=="work-report":
                    try:
                        overview=status(station,args)
                    except (Error,OSError,ValueError):
                        overview={}
                result["attention"]=station_mail.attention(overview,result.get("mentions") or {})
                if args.command=="join":
                    result["attention"]["communication"]=args.channel_test["communication"]
                if result["attention"]["direct"] or result["attention"]["mentions"]:
                    result["next"]="read_station_inbox"
            if args.command in ("join","inbox") and "mentions" in result:
                result["examples"]=station_mail.examples(guide,station,native)
        if args.command in ("join","status") and not result.get("unchanged"):
            try:
                result["agent_onboarding"]=build_agent_onboarding(station,result)
            except (Problem,Error,OSError,ValueError,KeyError):
                pass
        if args.command in ("join","status","work-report"):
            try:
                result["shared"]=project_share(station,args,guide,"preview")
            except (Problem,Error,OSError,ValueError,KeyError):
                result["shared"]={"available":False,"retry":"sync"}
            if args.command=="join":
                result["cooperation"]="先 sync 查看共享区和文件占用。写入前 begin --path 认领，完成后 finish --ref 交接。用 diagnose 排查、report-issue 上报。"
            if station.p["host"]=="generic":
                result["receiving"]={"check":"inbox --read-next 5","instruction":"回合结束或恢复后主动查收，读完再签收。工作完成用 work-report --state idle 更新状态。"}
                if args.command=="work-report" and guide.get("station_inbox"):
                    try:
                        pending=station.client.call("office/receive",{"session_id":session,"native_session_id":native})
                        result["receiving"]["pending"]=pending["total"]
                    except (Problem,Error,OSError,ValueError,KeyError):
                        result["receiving"]["pending"]=None
                if not guide.get("station_channels"):
                    result["receiving"]["policy"]="legacy_manual"
        reopen=args.command in ("resume","join") or result.get("resumed_after_expiry")
        is_single_inbox = (
            args.command == "inbox" and any((
                getattr(args, "ack_id", None),
                getattr(args, "ack_file", None),
                getattr(args, "ack_mention", None) is not None,
                getattr(args, "message", None),
                getattr(args, "delivery_id", None),
            ))
        )
        skip_shared = (not getattr(args, "full", False)) and (is_single_inbox or args.command == "task-checkpoint")
        if (not skip_shared and (reopen or args.command=="inbox") and "shared" not in result and "recovery" not in result
                and (guide.get("project_board") or {}).get("follow")):
            try:
                result["shared"]=project_share(station,args,guide,"preview")
            except (Problem,Error,OSError,ValueError,KeyError):
                result["shared"]={"available":False,"retry":"resume"}
        shared=result.get("shared") or result
        if args.command=="begin" and result.get("acquired") and result.get("event"):
            ref=result["event"]["key"]
            result["plan_hint"]=f"用 plan save --ref {ref} 关联项目原话与验收计划。续作沿用原计划编号和版本。"
        if not skip_shared and args.command in ("join","status","resume","sync","inbox","observe","work-report"):
            if "delivery" not in (shared.get("plans") or {}):
                # Resident offices can continue serving the current session while
                # the newly installed CLI reads the same project ledger.
                try:
                    from project_plans import summary, transaction
                    view=shared_view(station,guide)
                    with transaction(view["shared_folder"],readonly=True) as db:
                        shared["plans"]=summary(db,view)
                except (Problem,Error,OSError,ValueError,KeyError):
                    shared["plans"]={"available":False,"retry":"plan list"}
            if "attention" in result:
                result["attention"]["plan_changes"]=shared["plans"].get("pending")
                result["attention"]["needs_plan"]=shared["plans"].get("unplanned",{}).get("mine")
            if shared["plans"].get("pending"):
                shared["plans"]["next"]="plan read --key 编号，按最新原话调整工作后 plan ack --key 编号 --version 版本 --adjustment 调整说明"
        if reopen and shared.get("recovery"):
            recovery=shared["recovery"]
            try:
                recovery["local_changes"]=station_mail.changed_files(station.root,recovery)
            except (OSError,RuntimeError,ValueError):
                recovery["local_changes"]={"partial":True,"basis":"unavailable"}
            recovery["next"]="先检查 occupied、handed_off 和未读，再用 sync 补读并按范围 begin，收到冲突不可继续覆盖。"
        if shared.get("followups") and "attention" in result:
            result["attention"]["followup_in"]=shared["followups"]["pending_in"]
            result["attention"]["followup_out"]=shared["followups"]["pending_out"]
        result = compact_command_output(
            args.command, result, full=bool(getattr(args, "full", False)), reopen=reopen, args=args
        )
        print(json.dumps(result, ensure_ascii=False, separators=(",", ":")))
        return 1 if result.get("tracking_error") or args.command in BOARD_ACTIONS and result.get("error") else 0
    except AdapterRepairRequired as error:
        print(json.dumps({"error": error.code, "next_command_powershell": error.command}, ensure_ascii=False))
        return 1
    except (Problem, Error, WakeError, WorkspaceError, OSError, ValueError) as error:
        code = getattr(error, "code", None) or str(error)
        if not re.fullmatch(r"[A-Za-z0-9 _./-]{1,120}", code):
            code = type(error).__name__
        output={"error":code}
        if code == "office_upgrade_required_for_guarded_resume":
            output["hint"]="当前 Link 版本无法核对过期连接。请在原窗口本人 join 并完成自收，或待办公室更新后重试。"
        elif code == "codex_window_listener_required":
            output["hint"]="请在本人的 Codex 窗口启动 codex-window-host.cjs 回调，再用 join --codex-window 完成自收。"
        if code.startswith(("office_unavailable","office_unreachable","office_profile_mismatch","office_starting")):
            output["hint"]="检查 Link 已启动及 --office-profile 或 AIEYRA_RESEARCH_LINK_PROFILE。默认从本机研发资料的 runtime/office.json 读取实际端口。"
        print(json.dumps(output, ensure_ascii=False))
        return 1


if __name__ == "__main__":
    sys.exit(main())

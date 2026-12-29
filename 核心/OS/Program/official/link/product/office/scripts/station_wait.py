"""Read-only wait for a station, also usable at a host turn boundary."""

import argparse

EVENTS = ("inbox", "task", "plan", "files")


def parse_events(text):
    result = [token.strip() for token in text.split(",")]
    if len(result) != len(set(result)) or any(key not in EVENTS for key in result):
        raise argparse.ArgumentTypeError("可等待 inbox、task、plan、files，以逗号分隔且不重复")
    return result


def parse_timeout(text):
    if not text.isascii() or not text.isdecimal() or len(text) > 2 or int(text) > 60:
        raise argparse.ArgumentTypeError("等待时间为 0 至 60 秒")
    return int(text)


def add_arguments(parser):
    parser.add_argument("--timeout", type=parse_timeout, default=None, help="等待秒数，默认 30 秒")
    parser.add_argument("--events", type=parse_events, default=list(EVENTS), help="inbox,task,plan,files")
    parser.add_argument("--watch-path", action="append", metavar="PATH",
                        help="仅观察指定项目相对路径，可重复。默认跟随本席工单和临时认领范围")
    parser.add_argument("--hook", action="store_true", help="回合边界只检查一次，只返回事件与计数")


# AI-CHAIN: link.channel -> link.sharing | 本席静默等待与回合边界提示 | link | link.channel
def wait(station, native, args):
    """Do not renew, open an envelope or acknowledge anything in a passive host."""
    hook = getattr(args, "hook", False)
    seconds = args.timeout if args.timeout is not None else (0 if hook else 30)
    if hook and seconds:
        raise ValueError("turn_hook_requires_zero_timeout")
    paths = getattr(args, "watch_path", None)
    if paths and "files" not in args.events:
        raise ValueError("watch_path_requires_files")
    seat = station.require_live_binding(native)
    data = station.client.call("office/wait", {
        "session_id": seat["session_id"], "events": args.events, "timeout": seconds,
        **({"watch_paths": paths} if paths else {}),
    })
    # Discard a stale response if the station changed hands during this call.
    active = station.require_live_binding(native)
    if (seat["session_id"] != active["session_id"] or
            seat.get("station_binding") != active.get("station_binding")):
        raise ValueError("wait_station_changed")
    if not hook:
        return data
    # Fixed categories only: no raw user/peer text reaches a host hook.
    counts = data.get("counts", {})
    keys = {"inbox", "mentions", "task", "plan"}
    if "files" in args.events:
        keys.update(("files", "intersections", "conflicts", "handoffs"))
    return {"events": [k for k in args.events if k in data["events"]],
            "counts": {k: v for k, v in counts.items()
                       if k in keys and type(v) is int and v >= 0}}

"""Private, short-lived handoff between a Link adapter and its own TUI callback.

No networking, agent credentials, arbitrary destinations or automatic receipts.
The adapter waits for the callback, not for the human/agent to read the text.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import time
import uuid

KEY = re.compile(r"[0-9a-f]{64}")
MAX_WAIT = 5.5


def directory(profile, native):
    if not native or native != os.environ.get("CODEX_THREAD_ID"):
        raise ValueError("current_native_station_required")
    return Path(profile).with_suffix(".state") / ("window-" + hashlib.sha256(native.encode()).hexdigest())


def live(root, native):
    try:
        lease = json.loads((Path(root) / "listening").read_text(encoding="utf8"))
        return lease.get("thread") == native and 0 <= time.time() - lease["at"] < 8
    except (OSError, TypeError, KeyError, AttributeError, ValueError):
        return False


def write(path, packet):
    tmp = path.with_name(uuid.uuid4().hex + ".tmp")
    try:
        with os.fdopen(os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "w", encoding="utf8") as f:
            json.dump(packet, f, ensure_ascii=False)
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)


def validate(packet, key, binding):
    target = packet.get("target")
    receipt = packet.get("receipt") or {}
    if (not KEY.fullmatch(key) or key != packet.get("id") or target != binding
            or receipt.get("native_session_id") != binding["native_session_id"]
            or receipt.get("id") != key or not receipt.get("challenge")):
        raise ValueError("window_delivery_mismatch")


def deliver(packet, config):
    root = Path(config["window_directory"])
    key = packet["id"]
    validate(packet, key, config["binding"])
    if not live(root, config["binding"]["native_session_id"]):
        return False
    # The service serializes retries by id. A claim belongs to exactly one
    # callback. Do not retry an ambiguous host submission.
    end = time.monotonic() + MAX_WAIT
    pending = root / (key + ".pending")
    attempt = uuid.uuid4().hex
    write(pending, {**packet, "attempt": attempt})
    def confirmed(suffix):
        try:
            return json.loads((root / (key + suffix)).read_text(encoding="utf8")) == {"attempt": attempt}
        except (OSError, ValueError):
            return False
    try:
        while time.monotonic() < end:
            if confirmed(".accepted"):
                return True
            if confirmed(".rejected"):
                return False
            time.sleep(0.055)
        return False
    finally:
        for suffix in (".pending", ".accepted", ".rejected"):
            (root / (key + suffix)).unlink(missing_ok=True)


def listen(root, native, seconds):
    root.mkdir(parents=True, mode=0o700, exist_ok=True)
    until = time.monotonic() + seconds
    next_update = 0
    # Remove only this window's stale envelopes. Unread deliveries remain
    # recoverable from the office. No profile or unrelated files are touched.
    for item in root.iterdir():
        if KEY.fullmatch(item.stem) and item.suffix in (".pending", ".claimed", ".read", ".accepted", ".rejected"):
            try:
                if time.time() - item.stat().st_mtime > 86400:
                    item.unlink(missing_ok=True)
            except FileNotFoundError:
                pass
    while time.monotonic() < until:
        if time.monotonic() >= next_update:
            write(root / "listening", {"at": time.time(), "thread": native})
            next_update = time.monotonic() + 1.5
        for pending in root.glob("*.pending"):
            if not KEY.fullmatch(pending.stem):
                continue
            try:
                if time.time() - pending.stat().st_mtime > MAX_WAIT:
                    continue
                pending.rename(pending.with_suffix(".claimed"))
                return pending.stem
            except (FileExistsError, FileNotFoundError):
                continue
        time.sleep(0.12)
    return None


def handle(root, key, action, binding, acknowledge):
    if not KEY.fullmatch(key):
        raise ValueError("window_id_invalid")
    claim = root / (key + ".claimed")
    read = root / (key + ".read")
    path = read if read.is_file() else claim
    packet = json.loads(path.read_text(encoding="utf8"))
    validate(packet, key, binding)
    if action == "read":
        if path == claim:
            path.rename(read)
        return {"source": packet["source"], "body": packet["body"], "id": key}
    if action == "ack":
        if path != read:
            raise ValueError("read_before_ack")
        result = acknowledge(packet["receipt"])
        read.unlink(missing_ok=True)
        return result
    if action not in ("accepted", "rejected"):
        raise ValueError("window_action_invalid")
    if not packet.get("attempt") or time.time() - path.stat().st_mtime > MAX_WAIT:
        raise ValueError("window_callback_expired")
    write(root / (key + "." + action), {"attempt": packet["attempt"]})
    if action == "rejected":
        claim.unlink(missing_ok=True)
    return {"result": action}

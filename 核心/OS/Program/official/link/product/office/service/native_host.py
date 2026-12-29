# @file-map:start
# 文件: link/office/service/native_host.py
# 位置: 二环·工位服务 | 本机控制、接入、凭据、工位与租约的HTTP服务。
# 约束: 服务绑定本机并核对所有者身份；凭据与工作正文不因短暂失联清空；关闭使用租约排空
# 下游: link/office/service/native_wakeup.py, link/office/service/office_codex.py
# 上游: link/office/service/main.py
# 链路: 目录 CODEMAP.md → docs/CODE-MAP.json
# 验证: python -X utf8 -B -m unittest discover -s link/office/tests/service
# 目录: <module> 为导入、状态与入口接线；以下为稳定区域锚点，调用名是静态线索。
#   read_codex_state | function
#   NativeHostObserver | class
#   NativeHostObserver.__init__ | function
#   NativeHostObserver.observe | function
#   NativeHostObserver._run | function
# 维护: 修改接口/入口/约束后运行 scripts/code_map.py --write；具体经验写入本目录 CODEMAP.md 的经验区。
# @file-map:end
"""Read only the status of an already bound native thread; no resume or turn/start."""
from __future__ import annotations

import queue
import re
import subprocess
import threading
import time
from collections import OrderedDict
from datetime import datetime, timezone
from pathlib import Path
from native_wakeup import CodexConnection, WakeError

ID = re.compile(r'^[A-Za-z0-9_-]{8,80}$')
PROBE_TIMEOUT = 15


class ReadOnlyCodexConnection(CodexConnection):
    """Keep only the writer-conflict signal before RPC errors are redacted."""
    def receive(self, deadline):
        frame = super().receive(deadline)
        if (isinstance(frame, dict) and frame.get("id") == self.sequence
                and "method" not in frame and isinstance(frame.get("error"), dict)
                and "already has an active writer" in str(frame["error"].get("message", "")).lower()):
            raise WakeError("codex_active_writer")
        return frame

    def call(self, method, params):
        if method not in ("initialize", "thread/read", "thread/turns/list"):
            raise WakeError("native_read_only_probe")
        result = super().call(method, params)
        if method == "thread/read":
            thread = result.get("thread") or {}
            if isinstance(thread, dict) and thread.get("id") == params["threadId"]:
                status = thread.get("status") or {}
                self.tui_unloaded = (isinstance(status, dict) and status.get("type") == "notLoaded"
                                     and thread.get("originator") == "codex-tui")
        elif method == "thread/turns/list" and getattr(self, "tui_unloaded", False):
            turns = result.get("data")
            if isinstance(turns, list) and turns and isinstance(turns[0], dict) and turns[0].get("status") == "inProgress":
                # No lock was probed by writing. Distinguish suspicion from a
                # confirmed writer error reported by the native transport.
                raise WakeError("codex_tui_writer_unconfirmed")
        return result


def writer_conflict(error):
    return str(error) == "codex_active_writer" or "already has an active writer" in str(error).lower()


# @chain-region read_codex_state | calls: ID.fullmatch, Path, Path(executable).is_absolute, Path(executable).is_file, WakeError, client.call, client.call('thread/read', {'threadId': native_id, 'includeTurns': False}).get, client.close …
def read_codex_state(executable, native_id, connection=ReadOnlyCodexConnection, *, connection_config=None, include_turn=False):
    if not isinstance(native_id, str) or not ID.fullmatch(native_id):
        raise WakeError('invalid_native_id')
    options = {}
    if connection_config is not None:
        if connection_config.get('binding', {}).get('native_session_id') != native_id:
            raise WakeError('native_binding_configuration_changed')
        if connection_config.get('window_directory'):
            from codex_window import live
            # A listening callback proves presence only, never a running task.
            # The actual work state belongs to the host's explicit report.
            if not live(connection_config['window_directory'], native_id):
                raise WakeError('codex_window_listener_unavailable')
            return {'host': 'codex', 'state': 'unknown', 'source': 'native_host',
                    'reason': 'codex_window_execution_unobserved',
                    'at': datetime.now(timezone.utc).isoformat(), 'silence_seconds': 0}
        from office_codex import connection_options
        executable, args, env = connection_options(connection_config)
        options = {'proxy_args': args, 'env': env}
    if not isinstance(executable, str) or not Path(executable).is_absolute() or not Path(executable).is_file():
        raise WakeError('native_executable_unavailable')
    client = connection(executable, timeout=2, **options)
    try:
        thread = client.call('thread/read', {'threadId': native_id, 'includeTurns': False}).get('thread', {})
        if not isinstance(thread, dict) or thread.get('id') != native_id:
            raise WakeError('native_identity_mismatch')
        status = thread.get('status') or {}
        if not isinstance(status, dict):
            raise WakeError('native_receipt_invalid')
        kind, flags = status.get('type'), status.get('activeFlags') or []
        archived = 'archived_sessions' in str(thread.get('path', '')).replace('\\', '/').split('/')
        started = None
        metadata_missing = False
        if (kind == 'notLoaded' or include_turn and kind == 'active') and not archived and not flags:
            try:
                page = client.call('thread/turns/list', {
                    'threadId': native_id, 'limit': 1, 'itemsView': 'notLoaded',
                })
                turns = page.get('data') if isinstance(page, dict) else None
                if not isinstance(turns, list) or (turns and not isinstance(turns[0], dict)):
                    raise WakeError('native_receipt_invalid')
                turn = turns[0] if turns else {}
            except (WakeError, OSError, subprocess.SubprocessError, ValueError, TypeError, LookupError, AttributeError) as error:
                # Only the start time is optional after thread/read confirmed the active binding.
                if writer_conflict(error) or kind != 'active' or (isinstance(error, WakeError) and str(error) not in (
                        'native_timeout', 'native_connection_closed', 'native_event_limit', 'native_response_limit',
                        'native_receipt_invalid', 'native_rpc_rejected', 'native_frame_invalid')):
                    raise
                metadata_missing = True
                turn = {}
            if kind == 'notLoaded' and turn.get('status') == 'completed':
                kind = 'idle'
            if turn.get('status') == 'inProgress':
                started = turn.get('startedAt')
        state = ('offline' if archived else 'waiting_user' if flags else
                 {'active': 'running', 'idle': 'idle', 'systemError': 'error'}.get(kind, 'unknown'))
        return {'host': 'codex', 'state': state, 'source': 'native_host',
                'at': datetime.now(timezone.utc).isoformat(), 'silence_seconds': 0,
                **({'reason': 'native_turn_metadata_unavailable'} if metadata_missing else {}),
                **({'turn_started_at': started} if type(started) in (int, float) and 0 < started <= time.time()+60 else {})}
    except (WakeError, OSError, ValueError) as error:
        if writer_conflict(error):
            raise WakeError("codex_active_writer") from None
        raise
    finally:
        client.close()


# @chain-region NativeHostObserver | calls: ID.fullmatch, OrderedDict, datetime.now, datetime.now(timezone.utc).isoformat, dict, int, isinstance, len …
class NativeHostObserver:
    """One bounded queue; snapshot reads never wait for native IPC or scan other threads."""
    # @chain-region NativeHostObserver.__init__ | calls: OrderedDict, int, max, queue.Queue, set, threading.Lock
    def __init__(self, executable, stop, probe=read_codex_state, interval=30, freshness=45, capacity=64,
                 binding_probe=None):
        self.executable, self.stop, self.probe = executable, stop, probe
        self.interval, self.freshness = interval, freshness
        self.lock = threading.Lock()
        self.queue = queue.Queue(maxsize=16)
        self.pending, self.results, self.attempts = set(), {}, {}
        self.bindings = OrderedDict()
        self.capacity = max(1, int(capacity))
        self.worker = None
        self.binding_probe = binding_probe

    # @chain-region NativeHostObserver.observe | calls: ID.fullmatch, dict, isinstance, len, self.attempts.get, self.attempts.pop, self.bindings.pop, self.bindings.popitem …
    def observe(self, native_id, actor_id=None, binding_version=None):
        if (not (self.executable or self.binding_probe) or not isinstance(native_id, str)
                or not ID.fullmatch(native_id) or self.stop.is_set()):
            return None
        if actor_id is not None and (type(binding_version) is not int or binding_version < 1):
            return None
        actor_id = actor_id or native_id
        key = (actor_id, native_id, binding_version)
        now = time.monotonic()
        with self.lock:
            previous = self.bindings.pop(actor_id, None)
            if previous and previous != key:
                self.results.pop(previous, None)
                self.attempts.pop(previous, None)
            self.bindings[actor_id] = key
            while len(self.bindings) > self.capacity:
                _, expired = self.bindings.popitem(last=False)
                self.results.pop(expired, None)
                self.attempts.pop(expired, None)
            if key not in self.pending and now - self.attempts.get(key, -1e9) >= self.interval:
                try:
                    self.queue.put_nowait(key)
                    self.pending.add(key)
                    self.attempts[key] = now
                except queue.Full:
                    pass
                if self.worker is None:
                    self.worker = threading.Thread(target=self._run, daemon=True, name='station-native-status')
                    self.worker.start()
            row = self.results.get(key)
            if self.binding_probe and key in self.pending:
                deadline = self.attempts.get(key, now) + PROBE_TIMEOUT
                if now >= deadline:
                    if not row or row[1] < deadline:
                        expired = datetime.fromtimestamp(time.time() - (now - deadline), timezone.utc)
                        row = ({'source': 'native_host', 'state': 'stale', 'at': expired.isoformat(),
                                'reason': 'native_probe_timeout'}, deadline)
                        self.results[key] = row
                    return dict(row[0])
            if row and 0 <= now - row[1] <= self.freshness:
                return dict(row[0])
            if self.binding_probe:
                return {'source': 'native_host', 'state': 'checking' if key in self.pending and not row else 'stale',
                        'at': row[0].get('at') if row else None}
            return None

    # @chain-region NativeHostObserver._run | calls: datetime.now, datetime.now(timezone.utc).isoformat, self.bindings.get, self.pending.discard, self.probe, self.queue.get, self.queue.task_done, self.stop.is_set …
    def _run(self):
        while not self.stop.is_set():
            try:
                key = self.queue.get(timeout=1)
            except queue.Empty:
                continue
            try:
                value = self.binding_probe(*key) if self.binding_probe else self.probe(self.executable, key[1])
                if not isinstance(value, dict) or not isinstance(value.get('state'), str):
                    raise WakeError('native_receipt_invalid')
                # A fresh window heartbeat proves reachability only, not execution.
                if (self.binding_probe and value['state'] == 'unknown'
                        and value.get('reason') != 'codex_window_execution_unobserved'):
                    value = {**value, 'state': 'stale'}
            except (WakeError, OSError, subprocess.SubprocessError, ValueError, LookupError, TypeError,
                    AttributeError, SyntaxError) as error:
                reason = ('codex_active_writer' if writer_conflict(error) else
                          str(error) if isinstance(error, WakeError) else 'native_status_unavailable')
                value = {'host': 'codex', 'state': 'stale' if self.binding_probe else 'unknown', 'source': 'native_host',
                         'at': datetime.now(timezone.utc).isoformat(), 'reason': reason}
            with self.lock:
                # A binding may have changed while the read-only IPC was in flight.
                if not self.stop.is_set() and self.bindings.get(key[0]) == key:
                    self.results[key] = (value, time.monotonic())
                    self.attempts[key] = time.monotonic()
                self.pending.discard(key)
            self.queue.task_done()

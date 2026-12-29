"""Wave 72 regression & counterexample tests for Link Office service hardening."""

import contextlib
import json
import sqlite3
import subprocess
import sys
import tempfile
import threading
import types
import unittest
from pathlib import Path
from unittest import mock

SERVICE_DIR = Path(__file__).resolve().parent
RUNTIME_DIR = SERVICE_DIR.parents[1] / "runtime"
for p in (str(SERVICE_DIR), str(RUNTIME_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

import cloud_session
import link_sessions
import native_chat
import native_wakeup
import shared_office
import station_keepalive
import station_recovery
from agent_access import AgentAccess, AgentError
from service_common import Problem


class _MemoryStore:
    def __init__(self, path):
        self.path = path

    @contextlib.contextmanager
    def db(self):
        conn = sqlite3.connect(self.path, timeout=5)
        conn.row_factory = sqlite3.Row
        try:
            with conn:
                yield conn
        finally:
            conn.close()


class Wave72HardeningTests(unittest.TestCase):
    def test_w1_5_darwin_vault_save_keeps_secret_out_of_argv(self):
        with tempfile.TemporaryDirectory() as tmp:
            vault = cloud_session.SessionVault(tmp)
            captured = {}

            def fake_run(args, **kwargs):
                captured["args"] = args
                captured["input"] = kwargs.get("input", b"")
                return types.SimpleNamespace(returncode=0, stdout=b"", stderr=b"")

            with mock.patch.object(cloud_session.sys, "platform", "darwin"), mock.patch.object(
                cloud_session.subprocess, "run", side_effect=fake_run
            ):
                ok = vault.save({"access_token": "tok_secret_wave72_999", "scope": "desktop"})
            self.assertTrue(ok)
            self.assertEqual(captured["args"], ["security", "-i"])
            self.assertNotIn("tok_secret_wave72_999", " ".join(captured["args"]))
            self.assertIn(b"tok_secret_wave72_999", captured["input"])

    def test_w1_3_review_requirement_catches_fault_and_checks_scope(self):
        ctx = object.__new__(shared_office.ProjectContext)
        ctx.app = types.SimpleNamespace(local_link=True)
        with self.assertRaises(Problem) as cm:
            ctx.review_requirement({"actor_id": "a1"}, {"id": "bad/id", "revision": 1, "parts": []})
        self.assertEqual(cm.exception.status, 400)

    def test_w2_1_keepalive_atomic_idempotency_under_concurrency(self):
        with tempfile.TemporaryDirectory() as tmp:
            db_path = Path(tmp) / "control.sqlite3"
            store = _MemoryStore(str(db_path))
            with store.db() as db:
                db.executescript(
                    """
                    CREATE TABLE agent_credentials(id TEXT PRIMARY KEY, actor_id TEXT NOT NULL, revoked INTEGER NOT NULL);
                    CREATE TABLE agent_station_bindings(actor_id TEXT PRIMARY KEY, seat_id TEXT NOT NULL, native_session_id TEXT NOT NULL, version INTEGER NOT NULL);
                    INSERT INTO agent_credentials VALUES('cred-1', 'actor-1', 0);
                    INSERT INTO agent_station_bindings VALUES('actor-1', 'seat-1', 'native-1', 1);
                    """
                )
            access = types.SimpleNamespace(
                session=lambda peer, sid: {"id": sid, "actor_id": peer["actor_id"]},
                validate_center=lambda peer, session: None,
            )
            app = types.SimpleNamespace(
                store=store,
                agent_access=access,
                config={},
                sync_wake=threading.Event(),
                foreground_only=False,
            )
            now = [1000.0]
            ka = station_keepalive.StationKeepalive(
                app,
                observe=lambda native: {"host": "claude"},
                clock=lambda: now[0],
            )
            peer = {"id": "cred-1", "actor_id": "actor-1", "project": "os"}
            payload = {
                "request_id": "req-set-1",
                "session_id": "sess-1",
                "action": "set",
                "mode": "cache",
                "delivery": "host",
                "interval_seconds": 300,
                "max_fires": 3,
                "user_request": "keep warm",
            }
            barrier = threading.Barrier(2)
            results, errors = [], []

            def worker():
                try:
                    barrier.wait(timeout=3)
                    results.append(ka.action(peer, payload))
                except Exception as exc:
                    errors.append(exc)

            t1, t2 = threading.Thread(target=worker), threading.Thread(target=worker)
            t1.start(); t2.start(); t1.join(); t2.join()
            self.assertEqual(errors, [])
            self.assertEqual(len(results), 2)
            self.assertEqual(sum(1 for r in results if r.get("replayed")), 1)
            with store.db() as db:
                count = db.execute("SELECT count(*) FROM station_keepalive").fetchone()[0]
            self.assertEqual(count, 1)

    def test_w2_2_link_sessions_submit_serializes_duplicate_and_conflicting_requests(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            key = "a" * 32
            dev_id = "d" * 32
            target = f"{dev_id}:sess1"
            barrier = threading.Barrier(2)
            run_calls = []

            class FakeManager:
                def __init__(self):
                    self.root = root
                    self.lock = threading.Lock()
                    self.observed = {}
                    self.errors = {}

                def connection(self, k):
                    return {
                        "device_id": dev_id,
                        "agent_grants": {
                            "actor-1": {
                                "project": "os",
                                "sessions": [target],
                                "permissions": ["read", "send"],
                            }
                        },
                    }

                def binary(self):
                    return "fake-bin"

                def require_private_prompt(self):
                    return None

                def command(self, k, action, *args):
                    return [k, action, *args]

                def run(self, cmd):
                    run_calls.append(cmd)
                    rid_idx = cmd.index("--request-id") + 1
                    upstream = cmd[rid_idx]
                    import hashlib
                    mid = hashlib.sha256((dev_id + "\n" + upstream).encode()).hexdigest()
                    return {"id": mid, "state": "ok"}

            sessions = link_sessions.LinkSessions(FakeManager())
            sessions.catalogs[key] = {"sessions": [{"id": target, "device_id": dev_id}]}
            peer = {"actor_id": "actor-1", "project": "os"}
            outcomes = []

            def send(text_val):
                try:
                    barrier.wait(timeout=3)
                    res = sessions.submit(
                        key,
                        "send",
                        {"request_id": "same-rid", "target_session": target, "text": text_val},
                        peer,
                    )
                    outcomes.append(("ok", res))
                except link_sessions.LinkError as err:
                    outcomes.append(("err", err.code))

            t1 = threading.Thread(target=send, args=("first message",))
            t2 = threading.Thread(target=send, args=("conflicting second message",))
            t1.start(); t2.start(); t1.join(); t2.join()
            self.assertEqual(len(run_calls), 1, outcomes)
            codes = [item[1] for item in outcomes if item[0] == "err"]
            self.assertEqual(codes, ["link_request_content_conflict"], outcomes)

    def test_local_rotation_requires_one_exact_bound_receipt_and_keeps_human_replies(self):
        import hashlib
        with tempfile.TemporaryDirectory() as temp, contextlib.closing(sqlite3.connect(":memory:")) as db:
            db.executescript("""
                CREATE TABLE user_input_offsets(native TEXT PRIMARY KEY, file_id TEXT, offset INTEGER);
                CREATE TABLE link_user_quotes(id TEXT PRIMARY KEY,document TEXT,source_session TEXT,message_ref TEXT);
                CREATE TABLE link_quote_progress(quote TEXT PRIMARY KEY, actor TEXT, revision INTEGER, pending INTEGER, parts TEXT);
            """)
            log = Path(temp) / "input.jsonl"
            station = {"actor_id":"owner", "updated":0, "project":"os"}
            source = 'sample-thread'
            key = hashlib.sha256(source.encode()).hexdigest()
            title = '[Link local rotation ' + 'a'*32 + ']'
            body = title + '\n继续本席原计划。'
            created = 1_800_000_000
            receipt = {"version":1,"target":key,"created":created,
                       "sha256":hashlib.sha256(body.encode()).hexdigest()}
            def book(row):
                if not isinstance(row,dict):
                    return row
                return {"version":row["version"], "target":row["target"], "entries":[row]}
            records = {f"rotations/{key}.json":book(receipt)}
            office = types.SimpleNamespace(read=records.get)
            def add(ref, message=body, when=created+5, kinds=None):
                from datetime import datetime,timezone
                event = {"type":"response_item","timestamp":datetime.fromtimestamp(when,timezone.utc).isoformat(),
                         "payload":{"role":"user","id":ref,
                           "internal_chat_message_metadata_passthrough":{"content_item_kinds":kinds or ["user.text"]},
                           "content":[{"type":"input_text","text":message}]}}
                with log.open("ab") as fp:
                    fp.write(json.dumps(event,separators=(",",":"),ensure_ascii=False).encode()+b"\n")
            def scan():
                native_chat.collect_user_inputs(db,log,source,station,office)
                return [r[0] for r in db.execute("SELECT message_ref FROM link_user_quotes ORDER BY rowid")]
            add('before',when=created-1)
            add('image',kinds=['user.text','user.image'])
            add('extra',body+'\n我希望改成五分钟。')
            add('real','用户写道 '+body)
            add('stale',when=created+601)
            add('malformed',title)
            add('auto')
            add('copied')
            add('after','下一项真实需求')
            wanted=['before','image','extra','real','stale','malformed','copied','after']
            self.assertEqual(scan(),wanted)
            records.clear()
            db.execute("DELETE FROM user_input_offsets")
            self.assertEqual(scan(),wanted)
            self.assertEqual(db.execute("SELECT count(*) FROM link_quote_progress").fetchone()[0],len(wanted))
            for name,record in [('none',None),('shape',[]),('badtime',dict(receipt,created='x')),
                                ('other',dict(receipt,target='wrong')),('digest',dict(receipt,sha256='wrong')),
                                ('boolean',dict(receipt,version=True))]:
                if isinstance(record,dict) and name!='digest':
                    record['sha256']=hashlib.sha256((body+name).encode()).hexdigest()
                records[f"rotations/{key}.json"]=book(record)
                add(name, body + name)
                self.assertEqual(scan()[-1],name)
            later = body+'later'
            records[f"rotations/{key}.json"]=book(dict(receipt,deferred=True,sha256=hashlib.sha256(later.encode()).hexdigest()))
            previous = scan()
            add('deferred',later,created+3600)
            self.assertEqual(scan(),previous)
            records[f"rotations/{key}.json"]=book(dict(receipt,sha256=hashlib.sha256((body+'ext').encode()).hexdigest()))
            station['project']='other'
            add('external',body+'ext')
            self.assertEqual(scan()[-1],'external')

    def test_w3_1_native_chat_survives_malformed_jsonl_and_oversized_user_lines(self):
        with tempfile.TemporaryDirectory() as tmp:
            db = sqlite3.connect(":memory:")
            db.executescript(
                """
                CREATE TABLE user_input_offsets(native TEXT PRIMARY KEY, file_id TEXT, offset INTEGER);
                CREATE TABLE link_user_quotes(id TEXT PRIMARY KEY, document TEXT, source_session TEXT, message_ref TEXT);
                CREATE TABLE link_quote_progress(quote TEXT PRIMARY KEY, actor TEXT, revision INTEGER, pending INTEGER, parts TEXT);
                """
            )
            log_path = Path(tmp) / "session.jsonl"
            bad_lines = [
                b'{"type":"response_item","payload":{"role":"user"} INVALID JSON\n',
                b'{"type":"response_item","payload":null,"role":"user"}\n',
                b'{"type":"response_item","timestamp":null,"payload":{"role":"user","internal_chat_message_metadata_passthrough":{"content_item_kinds":["user.text"]},"content":[]}}\n',
                b'{"type":"response_item","timestamp":"2026-12-27T01:00:00+00:00","payload":{"id":"m-ok","role":"user","internal_chat_message_metadata_passthrough":{"content_item_kinds":["user.text"]},"content":[{"type":"input_text","text":"valid quote"}]}}\n',
            ]
            log_path.write_bytes(b"".join(bad_lines))
            station = {"actor_id": "actor-1", "project": "os", "updated": 0}
            native_chat.collect_user_inputs(db, log_path, "native-1", station, office=None)
            rows = db.execute("SELECT id, document FROM link_user_quotes").fetchall()
            self.assertEqual(len(rows), 1)
            self.assertIn("valid quote", rows[0][1])

    def test_w3_2_codex_connection_close_kills_hung_proxy_and_call_rejects_non_dict(self):
        conn = object.__new__(native_wakeup.CodexConnection)
        conn.sequence = 0
        conn.timeout = 1
        conn.send = lambda payload: None
        conn.receive = lambda deadline: None
        with self.assertRaises(native_wakeup.WakeError) as cm:
            conn.call("turn/start", {})
        self.assertEqual(str(cm.exception), "native_frame_invalid")

        killed = []
        stdout_closed = []
        wait_calls = [0]

        class HungProcess:
            stdin = types.SimpleNamespace(close=lambda: None)
            stdout = types.SimpleNamespace(close=lambda: stdout_closed.append(True))

            def poll(self):
                return None if not killed else -9

            def terminate(self):
                pass

            def kill(self):
                killed.append(True)

            def wait(self, timeout=None):
                wait_calls[0] += 1
                if wait_calls[0] <= 2:
                    raise subprocess.TimeoutExpired("proxy", timeout)
                return -9

        conn.closed = threading.Event()
        conn.process = HungProcess()
        conn.close()
        self.assertEqual(killed, [True])
        self.assertEqual(stdout_closed, [True])

    def test_w3_3_station_recovery_survives_transient_sqlite_error(self):
        stop = threading.Event()
        rec = object.__new__(station_recovery.StationRecovery)
        rec.app = types.SimpleNamespace(stop=stop)
        rec.last_check = 0
        calls = [0]

        def flaky_check():
            calls[0] += 1
            if calls[0] == 1:
                raise sqlite3.OperationalError("database is locked")
            stop.set()

        rec.check_stations = flaky_check
        stop_wait = stop.wait
        rec.app.stop = types.SimpleNamespace(is_set=stop.is_set, wait=lambda _s: stop_wait(0.001))
        rec.run()
        self.assertEqual(calls[0], 2)
        self.assertGreater(rec.last_check, 0)

    def test_w3_4_station_avatar_rejects_slot_when_fixed_stations_absent(self):
        access = object.__new__(AgentAccess)
        access.lock = threading.Lock()
        access.app = types.SimpleNamespace(local_link=False)
        access.session = lambda peer, sid: {"id": sid, "seat_id": "s1", "actor_id": peer["actor_id"]}
        access.validate_center = lambda peer, session: None
        peer = {"id": "cred-1", "actor_id": "actor-1"}
        with self.assertRaises(AgentError) as cm:
            access.station_avatar(
                peer,
                {
                    "session_id": "sess-1",
                    "request_id": "req-av-1",
                    "slot": "core",
                    "appearance": {"color": "#112233"},
                },
            )
        self.assertEqual(cm.exception.code, "fixed_stations_unavailable")
        self.assertEqual(cm.exception.status, 404)


if __name__ == "__main__":
    unittest.main()

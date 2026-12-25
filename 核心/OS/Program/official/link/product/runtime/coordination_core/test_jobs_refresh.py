from __future__ import annotations

import hashlib
import json
import sys
import tempfile
import time
import types
import unittest
from pathlib import Path

RUNTIME_ROOT = Path(__file__).resolve().parents[1]
if str(RUNTIME_ROOT) not in sys.path:
    sys.path.insert(0, str(RUNTIME_ROOT))

from coordination_core.hub import Store


def seed_store(db_path: Path, now: float) -> tuple[Store, dict, dict]:
    store = Store(db_path)
    store.init("owner-secret-token")
    owner = store.authenticate("owner-secret-token")
    host_tok = "host-secret-token"
    with store.db() as d:
        d.execute(
            "INSERT INTO actors(id,name,role,project,token_hash,created,last_seen) VALUES(?,?,?,?,?,?,?)",
            ("host-actor", "Host", "host", "os", hashlib.sha256(host_tok.encode()).hexdigest(), now, now),
        )
        d.execute(
            "INSERT INTO actors(id,name,role,project,token_hash,created,last_seen) VALUES(?,?,?,?,?,?,?)",
            ("prod-actor", "Producer", "agent", "os", hashlib.sha256(b"prod").hexdigest(), now, now),
        )
        d.execute(
            "INSERT INTO registered_projects(id,name,root,source,version,updated) VALUES(?,?,?,?,1,?)",
            ("os", "Aieyra OS", "E:/OS", "local", now),
        )
        d.execute(
            "INSERT INTO registered_hosts(id,name,actor_id,projects_json,max_active,max_seats,version,last_seen,updated) VALUES(?,?,?,?,4,8,1,?,?)",
            ("host-1", "Main Host", "host-actor", json.dumps(["os"]), now, now),
        )
        d.execute(
            "INSERT INTO registered_adapters(id,host_id,name,kind,version_label,actions_json,availability,version,observed_at) VALUES(?,?,?,?,?,?,?,1,?)",
            ("adapter-1", "host-1", "Native", "os", "1.0", json.dumps(["product.dispatch"]), "available", now),
        )
        d.execute(
            "INSERT INTO seats(id,name,project,scope,actor_id,host_id,adapter_id,ownership,desired_state,observed_state,runtime_ref,version,epoch,observed_at,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,1,1,?,?,?)",
            ("seat-1", "Seat 1", "os", "core", "prod-actor", "host-1", "adapter-1", "shared", "running", "running", "rt-1", now, now, now),
        )
        from coordination_core.mobile import generation
        seat = dict(d.execute("SELECT * FROM seats WHERE id=?", ("seat-1",)).fetchone())
        rt_gen = generation(seat)
        for task_id, job_id, expires in (
            ("alpha-expired", "job-expired", now - 60),
            ("alpha-active", "job-active", now + 3600),
        ):
            d.execute(
                "INSERT INTO tasks(id,project,title,scope,status,owner,created,updated) VALUES(?,?,?,?,?,?,?,?)",
                (task_id, "os", task_id, "core", "doing", "prod-actor", now, now),
            )
            d.execute(
                """INSERT INTO product_jobs(
                    id,task_id,project,seat_id,host_id,adapter_id,host_actor,producer_actor,
                    adapter_version,seat_epoch,runtime_generation,runtime_ref,input_ref,input_sha256,
                    summary,criteria,mode,actions,authority_ref,requested_by,state,
                    created,updated,expires,product_request_id
                ) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    job_id, task_id, "os", "seat-1", "host-1", "adapter-1", "host-actor", "prod-actor",
                    "1.0", 1, rt_gen, "rt-1", "ref-1", "a" * 64,
                    "summary", json.dumps(["ok"]), "run", json.dumps(["product.dispatch"]),
                    "auth-1", "owner", "pending", now, now, expires, "control:" + task_id,
                ),
            )
    host_actor = store.authenticate(host_tok)
    return store, owner, host_actor


class JobsRefreshImportTest(unittest.TestCase):
    def test_expired_job_invalidates_cleanly_in_standalone_mode(self):
        with tempfile.TemporaryDirectory() as tmp:
            store, owner, host_actor = seed_store(Path(tmp) / "hub.sqlite3", time.time())
            # Ensure no top-level 'collaboration' module is present.
            saved = sys.modules.pop("collaboration", None)
            try:
                outbox = store.read(host_actor, "/v1/product-job-outbox", {"host_id": ["host-1"]})
                by_id = {item["id"]: item for item in outbox["jobs"]}
                self.assertEqual(by_id["job-expired"]["state"], "cancelled")
                self.assertEqual(by_id["job-expired"]["error"], "authorization_expired")
                self.assertEqual(by_id["job-active"]["state"], "pending")

                # Subsequent reads and collaboration snapshot must remain healthy and persisted.
                snap = store.read(owner, "/v1/collaboration/snapshot", {"project": ["os"]})
                snap_jobs = {item["id"]: item for item in snap["jobs"]}
                self.assertEqual(snap_jobs["job-expired"]["state"], "cancelled")
                self.assertEqual(snap_jobs["job-active"]["state"], "pending")

                with store.db() as d:
                    ev = d.execute(
                        "SELECT actor, action, object_id, project, topic FROM events WHERE action='product-job-invalidated' AND object_id='job-expired'"
                    ).fetchone()
                    self.assertIsNotNone(ev)
                    self.assertEqual(ev["actor"], "host-actor")
                    self.assertEqual(ev["project"], "os")
                    self.assertEqual(ev["topic"], "product_job")
            finally:
                if saved is not None:
                    sys.modules["collaboration"] = saved

    def test_expired_job_not_broken_by_office_service_collaboration_shadow(self):
        with tempfile.TemporaryDirectory() as tmp:
            store, owner, host_actor = seed_store(Path(tmp) / "hub.sqlite3", time.time())
            # Simulate office/service/main.py having imported office/service/collaboration.py
            # (which exposes Projection, not coordination_core.collaboration.event).
            fake_office_collab = types.ModuleType("collaboration")
            fake_office_collab.Projection = object
            saved = sys.modules.get("collaboration")
            sys.modules["collaboration"] = fake_office_collab
            try:
                job = store.read(owner, "/v1/product-job", {"job_id": ["job-expired"]})
                self.assertEqual(job["state"], "cancelled")
                self.assertEqual(job["error"], "authorization_expired")
                # Counterexample: non-expired job remains pending.
                active = store.read(owner, "/v1/product-job", {"job_id": ["job-active"]})
                self.assertEqual(active["state"], "pending")
            finally:
                if saved is None:
                    sys.modules.pop("collaboration", None)
                else:
                    sys.modules["collaboration"] = saved


if __name__ == "__main__":
    unittest.main()

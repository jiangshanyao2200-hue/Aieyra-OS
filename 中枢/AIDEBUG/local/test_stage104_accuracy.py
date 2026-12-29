import hashlib
import json
import sqlite3
import tempfile
import time
import unittest
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
if str(HERE) not in sys.path:
    sys.path.insert(0, str(HERE))

import subconscious
import cli


class Stage104AccuracyAndSecurityTests(unittest.TestCase):
    def _new_db(self):
        db = sqlite3.connect(":memory:")
        db.row_factory = sqlite3.Row
        db.execute("create table meta(key text primary key, value text)")
        subconscious.setup(db)
        return db

    def test_situation_payload_detects_replay_fail_status(self):
        db = self._new_db()
        now = time.time()
        db.execute(
            "insert into sc_observations values(?,?,?,?,?,?,?,?)",
            ("replay-1", "aidebug-replay", "aidebug", now - 2.0, "b" * 32,
             json.dumps({"status": "fail", "replay_scene": "center"}), "{}", 1.0),
        )
        payload, _ = subconscious._situation_payload(db)
        self.assertEqual(payload["state"], "degraded")
        self.assertEqual(payload["tone"], "alert")
        self.assertEqual(payload["program"], "investigate")

    def test_mutual_information_zero_on_sparse_noise(self):
        # 20 present rows out of 100, with identical class balance across buckets 'a' and 'b'
        bucket_counts = {
            "f=a": {"nominal": 9, "degraded": 1},
            "f=b": {"nominal": 9, "degraded": 1},
        }
        labels = {"nominal": 50, "degraded": 50}
        mi = subconscious._mutual_information(bucket_counts, labels, 100)
        self.assertAlmostEqual(mi, 0.0, places=9)

    def test_single_class_validation_suffix_keeps_neutral_temperature(self):
        rows = []
        base = time.time() - 1000
        for i in range(24):
            # First 16 rows balanced; last 8 rows (validation suffix) all single class
            lbl = "degraded" if (i < 16 and i % 2 == 0) else "nominal"
            rows.append({
                "at": base + i,
                "features": json.dumps({"x": 1 if lbl == "degraded" else 0}),
                "target": json.dumps({"state": lbl, "tone": "calm", "program": "continue"}),
                "source": "aidebug:verified-replay",
            })
        table = subconscious._fit_eb_table(rows, include_interactions=False, calibrate_temp=True)
        self.assertEqual(table["temperature"], 1.0)

    def test_validate_model_document_rejects_malformed_interactions_and_domain_labels(self):
        good_table = {
            "labelCounts": {"a": 10},
            "labels": {"a": 10},
            "featureCounts": {"k=1": {"a": 10}},
            "featureTotals": {"k": {"a": 10}},
            "featureVocabulary": {"k": 1},
            "numericCuts": {"n": [1.0, 2.0]},
            "interactions": [{"keys": ["k1", "k2"], "weight": 0.5}],
        }
        self.assertTrue(subconscious._validate_eb_table(good_table))

        bad_inter = dict(good_table, interactions=[{"keys": ["k1", "k2"], "weight": "bad"}])
        self.assertFalse(subconscious._validate_eb_table(bad_inter))

        bad_cuts = dict(good_table, numericCuts={"n": [5.0, 1.0]})
        self.assertFalse(subconscious._validate_eb_table(bad_cuts))

        bad_doc = {
            "algorithm": "structured-hierarchical-eb/4",
            "global": good_table,
            "byBuild": {},
            "byDomain": {"os-runtime": {"global": good_table, "labels": 123}},
        }
        self.assertFalse(subconscious._validate_model_document(bad_doc))

    def test_memory_corrects_cannot_hijack_different_key(self):
        db = self._new_db()
        first = subconscious.memory(db, key="key.one", value={"v": 1})
        with self.assertRaises(ValueError):
            subconscious.memory(db, key="key.two", value={"v": 2}, corrects=first["id"])

    def test_ingest_replays_verifies_receipt_sha_and_consistency_and_future_ts(self):
        db = self._new_db()
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            run_dir = root / "run1"
            run_dir.mkdir()
            trace = b'{"cmd":"ok"}\n'
            (run_dir / "trace.jsonl").write_bytes(trace)
            trace_sha = hashlib.sha256(trace).hexdigest()
            obs = {
                "passed": True,
                "binarySHA256": "a" * 64,
                "traceSHA256": trace_sha,
                "report": {
                    "replays": [{
                        "scene": "center",
                        "checks": [{"id": "center.1", "status": "fail"}],
                    }],
                },
            }
            raw_obs = json.dumps(obs).encode("utf-8")
            (run_dir / "observation.json").write_bytes(raw_obs)
            ident = {
                "schema": "aieyra.hub.evidence/1",
                "frozen": True,
                "fault": None,
                "binarySHA": "a" * 64,
                "receiptSHA": hashlib.sha256(raw_obs).hexdigest(),
                "build": {"build_id": "b" * 32},
                "scene": "center",
                "finished": "2026-12-26T00:00:00Z",
            }
            (run_dir / "identity.json").write_text(json.dumps(ident), encoding="utf-8")
            res = cli.ingest_replays(db, root)
            self.assertEqual(res["added"], 0, "passed=True with failing check must be skipped")

            # Now make check pass, but tamper identity receiptSHA -> must be skipped
            obs["report"]["replays"][0]["checks"][0]["status"] = "pass"
            (run_dir / "observation.json").write_bytes(json.dumps(obs).encode("utf-8"))
            res2 = cli.ingest_replays(db, root)
            self.assertEqual(res2["added"], 0, "tampered receiptSHA must be skipped")


if __name__ == "__main__":
    unittest.main()

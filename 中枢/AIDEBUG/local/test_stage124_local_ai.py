import hashlib
import json
import os
import sqlite3
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

LOCAL_DIR = Path(__file__).resolve().parent
if str(LOCAL_DIR) not in sys.path:
    sys.path.insert(0, str(LOCAL_DIR))

import atlas
import body_report
import catalog
import cli
import subconscious


def make_db():
    db = sqlite3.connect(":memory:", isolation_level=None)
    db.row_factory = sqlite3.Row
    db.execute("create table meta(key text primary key, value text not null)")
    subconscious.setup(db)
    return db


class Stage124LocalAITests(unittest.TestCase):
    def test_abstention_counts_as_false_negative_in_macro_f1(self):
        # 100 rows: 50 nominal, 50 degraded. Mock _predict to decide only 2 rows (1 each)
        # correctly and abstain on the other 98 rows.
        rows = []
        for i in range(50):
            rows.append({
                "features": json.dumps({"idx": i, "k": "a"}),
                "target": json.dumps({"state": "nominal"}),
                "source": "aidebug:verified-replay",
            })
            rows.append({
                "features": json.dumps({"idx": i + 50, "k": "b"}),
                "target": json.dumps({"state": "degraded"}),
                "source": "aidebug:verified-replay",
            })

        def fake_predict(doc, feats, source=""):
            idx = feats.get("idx")
            if idx == 0:
                return {"label": {"state": "nominal"}, "confidence": 0.9}
            if idx == 50:
                return {"label": {"state": "degraded"}, "confidence": 0.9}
            return {"abstained": "low-confidence"}

        with mock.patch.object(subconscious, "_predict", side_effect=fake_predict):
            scored = subconscious._score({"labelCounts": {}}, rows)

        self.assertEqual(scored["coverage"], 0.02)
        self.assertEqual(scored["accuracy"], 0.02)
        self.assertEqual(scored["accuracyWhenDecided"], 1.0)
        self.assertEqual(scored["macroF1WhenDecided"], 1.0)
        # All-sample macroF1: for each class tp=1, fp=0, fn=49 -> F1 = 2/(2+49) = 0.0392
        self.assertLess(scored["macroF1"], 0.05)
        self.assertAlmostEqual(scored["macroF1"], round(2.0 / 51.0, 4), places=4)

    def test_risk_ranking_before_build_handles_null_target_build_and_leakage(self):
        db = make_db()
        try:
            receipt_sha = "a" * 64
            build_old = "1" * 32
            obs_id = "replay-" + receipt_sha
            payload = {
                "replay_scene": "settings-controls",
                "status": "fail",
                "_build": build_old,
                "total_duration_ms": 1200,
            }
            prov = {"receiptSHA256": receipt_sha, "source": "isolated-replay"}
            db.execute(
                "insert into sc_observations values(?,?,?,?,?,?,?,?)",
                (obs_id, "aidebug-replay", "aidebug", 1000.0, build_old, json.dumps(payload), json.dumps(prov), 1.0),
            )

            # 1) before_build with build_id=None and no build receipt must NOT wipe rows via `revision <> NULL`.
            rr = subconscious.risk_ranking(db, build_id=None, before_build=2000.0)
            scenes = [s["scene"] for s in rr["scenes"]]
            self.assertIn("settings-controls", scenes)
            sc_row = next(s for s in rr["scenes"] if s["scene"] == "settings-controls")
            self.assertEqual(sc_row["runs"], 1)

            # 2) Prospective model leakage: even if trained_at < before_build and target_build was
            # evicted from byBuild[:16], validateThrough >= before_build OR trainedBuilds membership
            # must reject the leaky model.
            target_build = "2" * 32
            leaky_doc = {
                "algorithm": "structured-hierarchical-eb/4",
                "shrinkageTau": 8.0,
                "labels": {},
                "labelCounts": {},
                "trainedBuilds": [target_build],
                "global": {"labels": {}, "labelCounts": {}},
                "byBuild": {},
                "byDomain": {},
            }
            leaky_metrics = {"split": {"trainThrough": 1500.0, "validateThrough": 2500.0}}
            db.execute(
                "insert into sc_models values(?,?,?,?,?,?,?)",
                ("v-leaky-1", "structured-hierarchical-eb/4", 1900.0, json.dumps(leaky_doc), json.dumps(leaky_metrics), "active", None),
            )
            rr_prosp = subconscious.risk_ranking(db, build_id=target_build, before_build=2000.0)
            self.assertEqual(rr_prosp["modelVersion"], "")

            # Also verify trainedBuilds alone rejects even when validateThrough < before_build.
            db.execute(
                "update sc_models set metrics=? where version='v-leaky-1'",
                (json.dumps({"split": {"trainThrough": 1500.0, "validateThrough": 1800.0}}),),
            )
            rr_trained = subconscious.risk_ranking(db, build_id=target_build, before_build=2000.0)
            self.assertEqual(rr_trained["modelVersion"], "")
        finally:
            db.close()

    def test_unlinked_within_blocks_intermediate_symlink_directory(self):
        if os.name == "nt":
            # Verify non-symlink regular file succeeds and missing/error paths return False cleanly.
            with tempfile.TemporaryDirectory() as td:
                base = Path(td)
                sub = base / "center"
                sub.mkdir()
                f = sub / "telemetry.json"
                f.write_text('{"ok":true}', encoding="utf-8")
                self.assertTrue(catalog.unlinked_within(f, base))
                self.assertEqual(subconscious._read_json_unlinked(f, {}, base_root=base), {"ok": True})
                self.assertFalse(catalog.unlinked(base / "nonexistent" / "file.json"))
            return

        with tempfile.TemporaryDirectory() as td, tempfile.TemporaryDirectory() as outside:
            base = Path(td)
            out_dir = Path(outside)
            secret = out_dir / "investigation.json"
            secret.write_text(json.dumps({"schema": "aieyra.center-investigation/1", "scenes": []}), encoding="utf-8")
            linked_center = base / "center"
            os.symlink(out_dir, linked_center)

            self.assertFalse(catalog.unlinked_within(linked_center / "investigation.json", base))
            with self.assertRaises(ValueError):
                subconscious._read_bounded_unlinked(linked_center / "investigation.json", 65536, base_root=base)
            self.assertIsNone(body_report.latest_check(linked_center))

    def test_setup_does_not_implicitly_commit_and_upsert_plus_curate_rowcount_and_retention(self):
        db = make_db()
        try:
            # 1) Calling setup(db) inside an active transaction must NOT implicitly commit.
            db.execute("begin immediate")
            db.execute("insert into meta values('tx_probe', 'uncommitted')")
            self.assertTrue(db.in_transaction)
            subconscious.setup(db)
            self.assertTrue(db.in_transaction)
            db.execute("rollback")
            self.assertIsNone(db.execute("select value from meta where key='tx_probe'").fetchone())

            # 2) Atomic upsert_memory: created -> unchanged -> updated cleanly.
            a1, m1 = subconscious.upsert_memory(db, "growth.probe", {"v": 1}, source="test")
            a2, m2 = subconscious.upsert_memory(db, "growth.probe", {"v": 1}, source="test")
            a3, m3 = subconscious.upsert_memory(db, "growth.probe", {"v": 2}, source="test")
            self.assertEqual((a1, a2, a3), ("created", "unchanged", "updated"))
            self.assertEqual(m1["id"], m2["id"])
            self.assertEqual(m3["version"], 2)

            # 3) curate_replay_examples uses cur.rowcount (pre-existing ID collision counts 0, not 1).
            obs_id = "replay-" + "b" * 64
            db.execute(
                "insert into sc_observations values(?,?,?,?,?,?,?,?)",
                (obs_id, "aidebug-replay", "aidebug", 100.0, "b" * 32,
                 json.dumps({"status": "pass", "replay_scene": "home"}), json.dumps({}), 1.0),
            )
            ex_id = "ex-replay-" + hashlib.sha256((obs_id + ":aidebug:verified-replay").encode()).hexdigest()[:28]
            # Insert a conflicting primary-key row with different source so `exists` check misses
            # and `INSERT OR IGNORE` ignores the insert -> rowcount must be 0.
            db.execute(
                "insert into sc_examples values(?,?,?,?,?,?,?)",
                (ex_id, 99.0, "{}", "{}", "other-source", None, obs_id),
            )
            curated = cli.curate_replay_examples(db)
            self.assertEqual(curated["examplesCreated"], 0)

            # 4) Rolling retention caps sc_inference_metrics.
            with db:
                db.executemany(
                    "insert into sc_inference_metrics(at,operation,duration_ms) values(?,?,?)",
                    [(float(i), "context-tail", 1.0) for i in range(subconscious.MAX_INFERENCE_METRICS_ROWS + 250)],
                )
            subconscious.context_tail(db)
            remaining = db.execute("select count(*) from sc_inference_metrics").fetchone()[0]
            self.assertLessEqual(remaining, subconscious.MAX_INFERENCE_METRICS_ROWS)
        finally:
            db.close()


if __name__ == "__main__":
    unittest.main()

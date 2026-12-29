import hashlib
import json
import sqlite3
import tempfile
import unittest
from pathlib import Path
import sys

LOCAL_DIR = Path(__file__).resolve().parent
if str(LOCAL_DIR) not in sys.path:
    sys.path.insert(0, str(LOCAL_DIR))

import subconscious
import cli
import atlas


def make_eb4_doc(labels=None, label_counts=None):
    base = {
        "labels": {"nominal": 5, "degraded": 5},
        "labelCounts": {"nominal": 5, "degraded": 5},
        "featureVocabulary": {"scene": 2},
        "numericCuts": {},
        "featureCounts": {
            "scene=home": {"nominal": 5, "degraded": 0},
            "scene=broken": {"nominal": 0, "degraded": 5},
        },
        "featureTotals": {"scene": {"nominal": 5, "degraded": 5}},
        "temperature": 1.0,
    }
    doc = {
        "algorithm": "structured-hierarchical-eb/4",
        "shrinkageTau": 8.0,
        "global": base,
        "byBuild": {},
        "labels": base["labels"] if labels is None else labels,
        "labelCounts": base["labelCounts"] if label_counts is None else label_counts,
    }
    return doc


class Stage110SubconsciousTests(unittest.TestCase):
    def test_validate_model_document_and_resume_reject_malformed_checkpoints(self):
        # 1) eb/4 with non-dict top-level labels
        self.assertFalse(subconscious._validate_model_document(make_eb4_doc(labels=123)))
        self.assertFalse(subconscious._validate_model_document(make_eb4_doc(label_counts="bad")))

        # 2) nb/3 with explicit byBuild: None
        nb3_bad = {
            "algorithm": "structured-naive-bayes/3",
            "labels": {"a": 1, "b": 1},
            "labelCounts": {"a": 1, "b": 1},
            "byBuild": None,
        }
        self.assertFalse(subconscious._validate_model_document(nb3_bad))

        # 3) nb/2 missing required feature tables
        nb2_bad = {
            "algorithm": "structured-naive-bayes/2",
            "labels": {"a": 1, "b": 1},
            "labelCounts": {"a": 1, "b": 1},
        }
        self.assertFalse(subconscious._validate_model_document(nb2_bad))

        # 4) resume() rejects non-dict metrics.split
        with tempfile.TemporaryDirectory() as td:
            db = sqlite3.connect(":memory:")
            db.row_factory = sqlite3.Row
            db.execute("create table if not exists meta(key text primary key, value text)")
            doc = make_eb4_doc()
            metrics = {"split": "not-a-dict"}
            version = subconscious._model_version(doc, metrics)
            ckpt = Path(td) / "bad-metrics.json"
            ckpt.write_text(json.dumps({
                "schema": "aieyra.central.checkpoint/1",
                "version": version,
                "document": doc,
                "metrics": metrics,
            }), encoding="utf-8")
            with self.assertRaises(ValueError):
                subconscious.resume(db, ckpt)
            db.close()

    def test_unseen_categorical_bucket_abstains_instead_of_incrementing_matched(self):
        doc = make_eb4_doc()
        pred = subconscious._predict(doc, {"scene": "NEVER_SEEN_BUCKET"})
        self.assertEqual(pred.get("abstained"), "no-matching-features")

        # Known bucket still predicts normally
        pred_ok = subconscious._predict(doc, {"scene": "broken"})
        self.assertEqual(pred_ok.get("matchedFeatures"), 1)
        self.assertNotIn("abstained", pred_ok)

    def test_multiclass_risk_ranking_driver_sign_measures_degraded_vs_non_degraded(self):
        # 3 classes: nominal (dominant), unknown (runner-up), degraded (3rd).
        # Feature "scene:home" strongly favors nominal over degraded (negative degraded logOdds).
        # Under old binary flip logic, best=nominal & runner_up=unknown -> negated log(nominal/unknown) gave wrong sign!
        lbl_nom = json.dumps({"state": "nominal", "tone": "calm", "program": "continue"}, sort_keys=True)
        lbl_unk = json.dumps({"state": "unknown", "tone": "cautious", "program": "refresh-observation"}, sort_keys=True)
        lbl_deg = json.dumps({"state": "degraded", "tone": "alert", "program": "investigate"}, sort_keys=True)
        doc = {
            "algorithm": "structured-hierarchical-eb/4",
            "shrinkageTau": 8.0,
            "labels": {lbl_nom: 20, lbl_unk: 15, lbl_deg: 2},
            "labelCounts": {lbl_nom: 20, lbl_unk: 15, lbl_deg: 2},
            "global": {
                "labels": {lbl_nom: 20, lbl_unk: 15, lbl_deg: 2},
                "labelCounts": {lbl_nom: 20, lbl_unk: 15, lbl_deg: 2},
                "featureVocabulary": {"replay_scene": 2},
                "numericCuts": {},
                "featureCounts": {
                    # Strongly nominal and strongly NOT degraded, yet slightly less nominal than unknown ->
                    # log(nominal/unknown) < 0 so old -sign would make it POSITIVE for degraded!
                    "replay_scene=home": {lbl_nom: 10, lbl_unk: 12, lbl_deg: 0},
                    "replay_scene=other": {lbl_nom: 10, lbl_unk: 3, lbl_deg: 2},
                },
                "featureTotals": {"replay_scene": {lbl_nom: 20, lbl_unk: 15, lbl_deg: 2}},
                "temperature": 1.0,
            },
            "byBuild": {},
        }
        db = sqlite3.connect(":memory:")
        db.row_factory = sqlite3.Row
        db.execute("create table if not exists meta(key text primary key, value text)")
        subconscious.setup(db)
        ver = subconscious._model_version(doc, {})
        now = subconscious._now()
        db.execute("insert into sc_models values(?,?,?,?,?,?,?)", (ver, doc["algorithm"], now, json.dumps(doc), "{}", "active", ""))
        db.execute(
            "insert into sc_observations values(?,?,?,?,?,?,?,?)",
            ("obs-1", "aidebug-replay", "aidebug:replay", now, "b1", json.dumps({"replay_scene": "home", "status": "pass", "durationMs": 100}), "{}", 1.0),
        )
        db.commit()
        rank = subconscious.risk_ranking(db)
        home_row = next(r for r in rank["scenes"] if r["scene"] == "home")
        self.assertTrue(home_row["topDrivers"], "should compute direct degraded-vs-non-degraded drivers")
        # For replay_scene:home, degraded count=0 vs nominal/unknown count=10..12 -> degraded logOdds MUST be negative
        self.assertLess(home_row["topDrivers"][0]["logOdds"], 0.0)
        db.close()

    def test_ingest_replays_rejects_probe_exit_mismatch(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            run_dir = root / "runs" / "run1"
            run_dir.mkdir(parents=True)
            trace_raw = b'{"trace":1}\n'
            trace_sha = hashlib.sha256(trace_raw).hexdigest()
            (run_dir / "trace.jsonl").write_bytes(trace_raw)
            binary_sha = "a" * 64
            obs_obj = {
                "passed": True,
                "binarySHA256": binary_sha,
                "traceSHA256": trace_sha,
                "report": {"replays": [{"scene": "home", "checks": [{"id": "home.1", "status": "pass"}]}]},
            }
            obs_raw = json.dumps(obs_obj).encode("utf-8")
            (run_dir / "observation.json").write_bytes(obs_raw)
            ident = {
                "schema": "aieyra.hub.evidence/1",
                "frozen": True,
                "fault": None,
                "binarySHA": binary_sha,
                "receiptSHA": hashlib.sha256(obs_raw).hexdigest(),
                "build": {"build_id": "b" * 32},
                "scene": "home",
                "finished": "2026-12-26T00:00:00Z",
                "probeExit": 1,  # mismatch with passed: True!
            }
            (run_dir / "identity.json").write_text(json.dumps(ident), encoding="utf-8")

            db = sqlite3.connect(":memory:")
            db.row_factory = sqlite3.Row
            db.execute("create table if not exists meta(key text primary key, value text)")
            subconscious.setup(db)
            summary = cli.ingest_replays(db, root)
            self.assertEqual(summary["added"], 0)
            self.assertGreaterEqual(summary.get("errors", 0) + summary.get("skipped", 0), 1)

            # Matching probeExit=0 for passed=True must ingest cleanly
            ident["probeExit"] = 0
            (run_dir / "identity.json").write_text(json.dumps(ident), encoding="utf-8")
            summary2 = cli.ingest_replays(db, root)
            self.assertEqual(summary2["added"], 1)
            db.close()

    def test_atlas_connect_closes_handle_on_root_mismatch(self):
        with tempfile.TemporaryDirectory() as td:
            state = Path(td) / "state"
            r1 = Path(td) / "root1"
            r2 = Path(td) / "root2"
            r1.mkdir()
            r2.mkdir()
            con = atlas.connect(state, r1)
            con.close()
            with self.assertRaises(ValueError):
                atlas.connect(state, r2)
            # Verify state DB can be cleanly removed (no leaked open handle)
            (state / "map.db").unlink()
            self.assertFalse((state / "map.db").exists())


if __name__ == "__main__":
    unittest.main()

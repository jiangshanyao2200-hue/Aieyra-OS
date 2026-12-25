"""Tests for Hierarchical Empirical-Bayes subconscious model, calibration, and replay ingestion."""
from contextlib import closing
import hashlib
import math
import json
from pathlib import Path
import tempfile
import unittest

import atlas
from cli import curate_replay_examples, ingest_replays
import subconscious


class SubconsciousModelTests(unittest.TestCase):
    def test_unseen_label_and_zero_prior_have_finite_log_scores(self):
        labels = ["slow", "normal"]
        table = {"labelCounts": {"normal": 8}, "featureVocabulary": {"status": 1}}
        for priors in ({"slow": 0.0, "normal": 1.0}, {"normal": 1.0}, {}):
            scores = subconscious._score_eb_table(table, {"status": "new"}, labels, priors)
            self.assertTrue(all(math.isfinite(value) for value in scores.values()))
            probs = subconscious._softmax(scores)
            self.assertAlmostEqual(sum(probs.values()), 1.0)
            self.assertGreater(probs["normal"], probs["slow"])
            self.assertGreater(probs["slow"], 0.0)

    def test_hierarchical_eb_generalizes_to_new_builds_with_calibration_and_interactions(self):
        with tempfile.TemporaryDirectory() as tmp, closing(atlas.connect(Path(tmp) / "state", Path(tmp))) as db:
            # Older builds b1 and b2 in training; newer build b3 in chronological validation holdout.
            b1 = "a" * 32
            b2 = "b" * 32
            b3 = "c" * 32
            nominal = {"state": "nominal", "tone": "calm", "program": "continue"}
            degraded = {"state": "degraded", "tone": "alert", "program": "investigate"}
            t = 1000.0
            for i in range(40):
                t += 10.0
                build = b1 if i < 20 else b2
                is_bad = (i % 4 == 0)
                feats = {
                    "_build": build,
                    "replay_scene": "center" if is_bad else "workspace",
                    "max_frame_ms": 58.0 + (i % 5) if is_bad else 14.0 + (i % 4),
                    "long_frames": 4 + (i % 3) if is_bad else 0,
                    "total_duration_ms": 18000.0 if is_bad else 6500.0,
                }
                subconscious.add_example(db, feats, degraded if is_bad else nominal, "test", at=t)
            # Chronological holdout on brand-new build b3 (previously caused build-training-unavailable!)
            for j in range(12):
                t += 10.0
                is_bad = (j % 3 == 0)
                feats = {
                    "_build": b3,
                    "replay_scene": "center" if is_bad else "workspace",
                    "max_frame_ms": 62.0 if is_bad else 15.0,
                    "long_frames": 5 if is_bad else 0,
                    "total_duration_ms": 19500.0 if is_bad else 6200.0,
                }
                subconscious.add_example(db, feats, degraded if is_bad else nominal, "test", at=t)

            res = subconscious.train(db, epochs=1)
            self.assertEqual(res["state"], "completed")
            self.assertTrue(res["accepted"])
            val = res["metrics"]["validation"]
            self.assertEqual(val["abstained"], 0)
            self.assertEqual(val["coverage"], 1.0)
            self.assertGreaterEqual(val["accuracy"], 0.9)
            self.assertGreaterEqual(val["macroF1"], 0.85)
            self.assertIsNotNone(val["brierScore"])
            self.assertLessEqual(val["brierScore"], 0.25)
            self.assertIsNotNone(val["ece"])

            # Verify checkpoint & resume round-trip for structured-hierarchical-eb/4
            ckpt = subconscious.checkpoint(db)
            self.assertEqual(ckpt["state"], "saved")
            resumed = subconscious.resume(db, ckpt["path"])
            self.assertEqual(resumed["state"], "active")
            ev = subconscious.evaluate(db)
            self.assertEqual(ev["validation"]["accuracy"], val["accuracy"])

    def test_ingest_replays_is_observation_only_verifies_trace_and_curates_leak_free(self):
        with tempfile.TemporaryDirectory() as tmp, closing(atlas.connect(Path(tmp) / "state", Path(tmp))) as db:
            root = Path(tmp)
            runs = root / "runs"

            def make_run(name, passed, *, tamper_trace=False, fault=None):
                d = runs / name
                d.mkdir(parents=True, exist_ok=True)
                trace_bytes = json.dumps({"events": [1, 2], "secret": "PRIVATE_TEXT"}).encode("utf-8")
                (d / "trace.json").write_bytes(trace_bytes)
                trace_sha = "0" * 64 if tamper_trace else hashlib.sha256(trace_bytes).hexdigest()
                obs = {
                    "scene": "settings-controls",
                    "part": "ui-probe",
                    "passed": passed,
                    "binarySHA256": "d" * 64,
                    "traceSHA256": trace_sha,
                    "files": ["a.png", "b.png"],
                    "report": {
                        "passed": passed,
                        "reason": "PRIVATE_SECRET",
                        "steps": [{"op": "replay", "ok": passed}],
                        "actions": [1, 2, 3],
                        "panels": ["p1"],
                        "loadedSources": {"a.mjs": 1, "b.mjs": 1},
                        "replays": [{
                            "scene": "center",
                            "fault": fault,
                            "checks": [{
                                "id": "center.wheel",
                                "status": "pass" if passed else "fail",
                                "durationMs": 4200,
                                "phase": {"metrics": {"max": 18 if passed else 64, "long": 0 if passed else 3}},
                            }],
                        }],
                    },
                }
                (d / "observation.json").write_text(json.dumps(obs), encoding="utf-8")

            make_run("run-pass", True)
            make_run("run-fail", False)
            make_run("run-tampered", True, tamper_trace=True)
            make_run("run-fault", False, fault="injected-crash")

            ing = ingest_replays(db, root)
            self.assertEqual((ing["seen"], ing["added"], ing["skipped"], ing["examplesCreated"]), (2, 2, 2, 0))
            # Observation-only invariant: zero automatic supervision
            self.assertEqual(db.execute("select count(*) from sc_examples").fetchone()[0], 0)
            obs_dump = str(db.execute("select payload, provenance from sc_observations").fetchall())
            self.assertNotIn("PRIVATE", obs_dump)

            # Explicit curation produces leak-free examples (status stripped from features)
            cur = curate_replay_examples(db)
            self.assertEqual((cur["observations"], cur["examplesCreated"], cur["alreadyCurated"]), (2, 2, 0))
            self.assertEqual(curate_replay_examples(db)["examplesCreated"], 0)
            for (feat_raw,) in db.execute("select features from sc_examples").fetchall():
                feats = json.loads(feat_raw)
                self.assertNotIn("status", feats)
                self.assertNotIn("passed", feats)
                self.assertEqual(feats["replay_scene"], "center")
                self.assertIn("check_completion_ratio", feats)

            # Verify health() and context_tail() engineeringQuality fallback never crashes
            tail = subconscious.context_tail(db, query="中枢 工程健康", max_items=4)
            self.assertEqual(tail["schema"], "aieyra.central.context-tail/1")
            self.assertIn("engineeringQuality", tail)
            self.assertIn(tail["engineeringQuality"]["state"], ("available", "local-summary"))
            h = subconscious.health(db)
            self.assertIn("engineeringQuality", h)
            self.assertEqual(h["observations"], 2)

            # Train on curated + synthetic examples and verify topDrivers explainability & risk_ranking
            for k in range(28):
                bad = (k % 3 == 0)
                subconscious.add_example(
                    db,
                    {
                        "_build": "d" * 32,
                        "replay_scene": "center" if bad else "foundation",
                        "check_completion_ratio": 0.36 if bad else 1.0,
                        "action_p95_ms": 620.0 if bad else 185.0,
                        "max_frame_ms": 59.0 if bad else 16.0,
                    },
                    {"state": "degraded", "tone": "alert", "program": "investigate"} if bad else {"state": "nominal", "tone": "calm", "program": "continue"},
                    "test",
                    at=2000.0 + k,
                )
            tr = subconscious.train(db, epochs=1)
            self.assertTrue(tr["accepted"])
            ranking = subconscious.risk_ranking(db, build_id="d" * 32)
            self.assertEqual(ranking["schema"], "aieyra.central.risk-ranking/1")
            self.assertGreaterEqual(ranking["sceneCount"], 1)
            center_row = next(r for r in ranking["scenes"] if r["scene"] == "center")
            self.assertIsNotNone(center_row["modelDegradedProb"])
            self.assertTrue(len(center_row["topDrivers"]) >= 1)
            risk_tail = subconscious.context_tail(db, query="回放 风险 优先级", max_items=4)
            self.assertIn("riskSummary", risk_tail)



if __name__ == "__main__":
    unittest.main()

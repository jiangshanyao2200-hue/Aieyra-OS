"""Tests for Hierarchical Empirical-Bayes subconscious model, calibration, and replay ingestion."""
from contextlib import closing
import hashlib
import math
import json
from pathlib import Path
import tempfile
import unittest

import atlas
from cli import curate_replay_examples, distill_growth_memories, growth_pulse, ingest_replays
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
                            "firstBreak": None if passed else "center.wheel",
                            "checks": [{
                                "id": "center.wheel",
                                "status": "pass" if passed else "fail",
                                "durationMs": 4200,
                                "phase": {"metrics": {"max": 18 if passed else 64, "long": 0 if passed else 3}},
                            }],
                        }],
                    },
                }
                raw = json.dumps(obs).encode("utf-8")
                (d / "observation.json").write_bytes(raw)
                (d / "identity.json").write_text(json.dumps({
                    "schema": "aieyra.hub.evidence/1", "frozen": True, "fault": fault,
                    "binarySHA": obs["binarySHA256"], "receiptSHA": hashlib.sha256(raw).hexdigest(),
                    "probeExit": 0 if passed else 1, "build": {"build_id": "d" * 32},
                    "scene": "center", "finished": "2026-12-24T08:00:00Z" if passed else "2026-12-24T08:01:00Z",
                }), encoding="utf-8")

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

            pulse = growth_pulse(db)
            self.assertEqual(pulse["schema"], "aieyra.central.growth-pulse/1")
            self.assertEqual(pulse["activeModel"]["version"], tr["version"])
            self.assertGreaterEqual(pulse["riskSummary"]["sceneCount"], 1)
            self.assertNotIn("checkpoints", json.dumps(pulse))

            # Explicit growth memory distillation: idempotent, factual, zero examples created, recallable via context_tail
            distilled = distill_growth_memories(db)
            self.assertEqual(distilled["schema"], "aieyra.central.growth-memories/1")
            self.assertEqual(distilled["examplesCreated"], 0)
            self.assertGreaterEqual(distilled["created"], 2)
            self.assertIn("growth.model.active", distilled["keys"])
            self.assertIn("growth.risk.top-scenes", distilled["keys"])

            # Second run with unchanged state is strictly idempotent (0 created, 0 updated)
            again = distill_growth_memories(db)
            self.assertEqual((again["created"], again["updated"]), (0, 0))
            self.assertEqual(again["unchanged"], distilled["created"])

            recalled = subconscious.context_tail(db, query="潜意识 模型 校准 风险", max_items=6)
            recalled_keys = {m["memory_key"] for m in recalled["memories"]}
            self.assertIn("growth.model.active", recalled_keys)
            self.assertIn("growth.risk.top-scenes", recalled_keys)
            self.assertEqual(growth_pulse(db)["memories"], distilled["totalActive"])

    def test_atlas_scan_populates_source_index_for_context_tail_and_growth_pulse(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            state = root / "state"
            (root / "a.mjs").write_text("import './b.mjs';\nexport function alphaEntry() {}\n", encoding="utf-8")
            (root / "b.mjs").write_text("export function betaHelper() {}\n", encoding="utf-8")
            (root / "数据").mkdir()
            (root / "数据" / "private.json").write_text('{"secret":"nope"}', encoding="utf-8")
            (root / "核心" / "OS" / "Client" / "Desktop" / "assets" / "monaco").mkdir(parents=True)
            (root / "核心" / "OS" / "Client" / "Desktop" / "assets" / "monaco" / "skip.js").write_text("x", encoding="utf-8")

            scan_res = atlas.scan(root, state)
            self.assertEqual(scan_res["files"], 2)
            with closing(atlas.connect(state, root)) as db:
                pulse = growth_pulse(db)
                self.assertEqual(pulse["sourceIndex"]["state"], "indexed")
                self.assertEqual(pulse["sourceIndex"]["files"], 2)
                self.assertGreaterEqual(pulse["sourceIndex"]["edges"], 1)
                tail = subconscious.context_tail(db, query="alphaEntry b.mjs", max_items=4)
                self.assertEqual(tail["sourceContext"]["state"], "indexed")
                paths = {f["path"] for f in tail["sourceContext"]["files"]}
                self.assertIn("a.mjs", paths)
                self.assertIn("b.mjs", paths)
                self.assertNotIn("数据/private.json", paths)

    def test_rss_mib_returns_positive_value_without_psutil_and_supports_max_rss_budget(self):
        import sys
        saved_psutil = sys.modules.get("psutil", ...)
        sys.modules["psutil"] = None
        try:
            rss = subconscious._rss_mib()
            self.assertIsNotNone(rss)
            self.assertGreater(rss, 0.0)
        finally:
            if saved_psutil is ...:
                sys.modules.pop("psutil", None)
            else:
                sys.modules["psutil"] = saved_psutil

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            db = atlas.connect(root / "state", root)
            try:
                subconscious.setup(db)
                for i in range(16):
                    degraded = (i % 2 == 1)
                    subconscious.add_example(
                        db,
                        {"_build": "a" * 32, "err_count": 10 if degraded else 0, "latency": 500 if degraded else 20},
                        {"state": "degraded" if degraded else "nominal", "tone": "alert" if degraded else "calm", "program": "investigate" if degraded else "continue"},
                        source="test",
                        at=1700000000.0 + i * 10,
                    )
                res = subconscious.train(db, max_rss_mib=4096.0)
                self.assertTrue(res["accepted"], res)
                self.assertIsNotNone(res["resources"]["rssMiB"])
                self.assertGreater(res["resources"]["rssMiB"], 0.0)
                rejected = subconscious.train(db, max_rss_mib=0.001)
                self.assertFalse(rejected["accepted"])
                self.assertIn("rss-budget", rejected["metrics"]["reasons"])
            finally:
                db.close()

    def test_domain_heads_isolate_replay_and_os_runtime_and_resume_rejects_corrupt_or_oversized_checkpoints(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            db = atlas.connect(root / "state", root)
            try:
                subconscious.setup(db)
                build_id = "b" * 32
                # Train heavily degraded replay examples (including a shared `status` key) plus os-runtime examples.
                for i in range(18):
                    replay_fail = (i % 3 != 0)
                    subconscious.add_example(
                        db,
                        {"_build": build_id, "replay_scene": "models" if replay_fail else "home", "status": "fail" if replay_fail else "pass", "failed_checks": 3 if replay_fail else 0},
                        {"state": "degraded" if replay_fail else "nominal", "tone": "alert" if replay_fail else "calm", "program": "investigate" if replay_fail else "continue"},
                        source="aidebug:replay",
                        at=1700001000.0 + i * 10,
                    )
                # Fit with replay-only first: os-runtime query sharing `status` must abstain with domain-training-unavailable!
                replay_only_rows = db.execute("select * from sc_examples order by at, id").fetchall()
                replay_doc = subconscious._fit(replay_only_rows)
                self.assertIn("aidebug-replay", replay_doc["byDomain"])
                self.assertNotIn("os-runtime", replay_doc["byDomain"])
                os_probe = subconscious._predict(replay_doc, {"kind": "os-runtime", "status": "fail", "diskUsedPercent": 35, "longTaskMs": 12})
                self.assertEqual(os_probe.get("abstained"), "domain-training-unavailable")

                # Now add os-runtime examples with distinct calibration (mostly nominal unless disk/longTask spikes).
                for i in range(18):
                    os_bad = (i % 4 == 0)
                    subconscious.add_example(
                        db,
                        {"kind": "os-runtime", "diskUsedPercent": 96 if os_bad else 40, "longTaskMs": 450 if os_bad else 12},
                        {"state": "degraded" if os_bad else "nominal", "tone": "alert" if os_bad else "calm", "program": "investigate" if os_bad else "continue"},
                        source="eyra.os.bridge:health-rule",
                        at=1700002000.0 + i * 10,
                    )
                both_rows = db.execute("select * from sc_examples order by at, id").fetchall()
                both_doc = subconscious._fit(both_rows)
                self.assertIn("os-runtime", both_doc["byDomain"])
                self.assertIn("aidebug-replay", both_doc["byDomain"])
                os_healthy = subconscious._predict(both_doc, {"kind": "os-runtime", "diskUsedPercent": 40, "longTaskMs": 12})
                self.assertTrue(os_healthy.get("source", "").startswith("domain:os-runtime:"))
                self.assertEqual(os_healthy["label"]["state"], "nominal")
                os_degraded = subconscious._predict(both_doc, {"kind": "os-runtime", "diskUsedPercent": 96, "longTaskMs": 450})
                self.assertEqual(os_degraded["label"]["state"], "degraded")

                # Resume hardening: reject NaN JSON constants, malformed tables, and >8MiB files.
                nan_file = root / "nan.json"
                nan_file.write_text('{"schema":"aieyra.central.checkpoint/1","version":"x","document":{"algorithm":"structured-hierarchical-eb/4","shrinkageTau":NaN},"metrics":{}}', encoding="utf-8")
                with self.assertRaises(ValueError):
                    subconscious.resume(db, nan_file)

                huge_file = root / "huge.json"
                with huge_file.open("wb") as fh:
                    fh.seek(subconscious.MAX_CHECKPOINT_BYTES + 16)
                    fh.write(b" ")
                with self.assertRaises(ValueError):
                    subconscious.resume(db, huge_file)

                bad_temp = {
                    "algorithm": "structured-hierarchical-eb/4",
                    "shrinkageTau": 8.0,
                    "global": {"labels": {"a": 1}, "labelCounts": {"a": 1}, "temperature": -1.0, "featureWeights": {}},
                    "byBuild": {},
                }
                bad_file = root / "bad-temp.json"
                ver = subconscious._model_version(bad_temp, {})
                bad_file.write_text(subconscious._json({
                    "schema": "aieyra.central.checkpoint/1",
                    "version": ver,
                    "document": bad_temp,
                    "metrics": {},
                }), encoding="utf-8")
                with self.assertRaises(ValueError):
                    subconscious.resume(db, bad_file)
            finally:
                db.close()


if __name__ == "__main__":
    unittest.main()

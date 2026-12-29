"""Regression tests for Hub local subconscious temporal trends, risk ranking, calibration, and host telemetry."""
import json
import math
import sqlite3
import unittest

import host_observations
import subconscious


def _mem_db():
    db = sqlite3.connect(":memory:")
    db.row_factory = sqlite3.Row
    db.execute("create table meta(key text primary key, value text)")
    subconscious.setup(db)
    return db


class SubconsciousSensingTests(unittest.TestCase):
    def test_metric_trends_handles_none_current_clock_and_corrupt_history_sources(self):
        db = _mem_db()
        b = "a" * 32
        db.execute(
            "insert into sc_observations values(?,?,?,?,?,?,?,?)",
            (
                "obs-valid",
                "os-runtime",
                "eyra.os.bridge",
                100.0,
                "rev1",
                json.dumps({
                    "health": {
                        "metrics": {"cpu_percent": 20.0},
                        "hostSource": {"sampledAt": 100.0, "fields": {"cpu_percent": {"state": "observed"}}},
                        "buildId": b,
                    }
                }),
                json.dumps({"dataRoot": "/stream"}),
                1.0,
            ),
        )
        db.execute(
            "insert into sc_observations values(?,?,?,?,?,?,?,?)",
            (
                "obs-corrupt",
                "os-runtime",
                "eyra.os.bridge",
                150.0,
                "rev2",
                json.dumps({"health": {"metrics": {"cpu_percent": 25.0}, "hostSource": "bad", "buildId": b}}),
                json.dumps({"dataRoot": "/stream"}),
                1.0,
            ),
        )
        # Invalid current clock (sampledAt=None) must not crash with TypeError.
        self.assertEqual(
            subconscious._metric_trends(db, "/stream", 200.0, {"cpu_percent": 30.0}, b, {"sampledAt": None}, None, None),
            {},
        )
        # Valid current clock computes finite trend while skipping corrupt historical hostSource.
        trends = subconscious._metric_trends(db, "/stream", 200.0, {"cpu_percent": 30.0}, b, {"sampledAt": 200.0}, None, None)
        self.assertIn("cpu_percent", trends)
        self.assertEqual(trends["cpu_percent"]["delta"], 10.0)
        self.assertAlmostEqual(trends["cpu_percent"]["perMinute"], 6.0)

    def test_risk_ranking_tolerates_null_string_and_nonfinite_durations(self):
        db = _mem_db()
        b = "b" * 32
        cases = [
            ("obs-null", "topbar", "fail", None),
            ("obs-str", "topbar", "pass", "fast"),
            ("obs-bool", "topbar", "pass", True),
            ("obs-neg", "topbar", "pass", -50),
            ("obs-ok", "topbar", "pass", 1200.0),
        ]
        for idx, (oid, scene, st, dur) in enumerate(cases):
            db.execute(
                "insert into sc_observations values(?,?,?,?,?,?,?,?)",
                (
                    oid,
                    "aidebug-replay",
                    "aidebug",
                    100.0 + idx,
                    b,
                    json.dumps({"replay_scene": scene, "status": st, "total_duration_ms": dur}),
                    json.dumps({"source": "isolated-replay"}),
                    1.0,
                ),
            )
        ranked = subconscious.risk_ranking(db, build_id=b)
        row = next(r for r in ranked["scenes"] if r["scene"] == "topbar")
        self.assertTrue(math.isfinite(row["riskScore"]))
        self.assertTrue(math.isfinite(row["durationDrift"]))
        self.assertEqual(row["runs"], 5)
        self.assertEqual(row["failures"], 1)

    def test_fit_eb_table_keeps_neutral_temperature_when_chronological_prefix_is_single_class(self):
        rows = []
        for i in range(20):
            degraded = i >= 16  # first 80% strictly nominal, last 20% degraded
            rows.append({
                "at": float(i),
                "features": json.dumps({"cpu": 90 if degraded else 10, "mem": 95 if degraded else 20}),
                "target": json.dumps({"state": "degraded" if degraded else "nominal"}),
            })
        table = subconscious._fit_eb_table(rows, include_interactions=False, calibrate_temp=True)
        self.assertEqual(table["temperature"], 1.0)

    def test_predict_abstains_cleanly_on_corrupt_model_document(self):
        for bad_doc in (
            {"algorithm": "structured-hierarchical-eb/4", "global": None},
            {"algorithm": "structured-hierarchical-eb/4", "global": {"labels": {"a": 1, "b": 1}, "labelCounts": None}},
            {"algorithm": "structured-hierarchical-eb/4", "global": {"labels": None, "labelCounts": {"a": 1}}},
        ):
            res = subconscious._predict(bad_doc, {"cpu": 10})
            self.assertEqual(res.get("abstained"), "invalid-model")

    def test_host_observations_handles_nondict_telemetry_and_partial_invalid_disk_fields(self):
        # Non-dict telemetry never crashes read() or read_agent_queue().
        cur, meta = host_observations.read(None, 100.0, 100.0)
        self.assertEqual(cur, {})
        self.assertEqual(meta["fields"]["cpu_percent"]["state"], "missing")
        q_cur, q_meta = host_observations.read_agent_queue("corrupt", 100.0, 100.0)
        self.assertEqual(q_cur, {})
        self.assertEqual(q_meta["fields"]["agents_queued"]["state"], "missing")

        # Partial invalid disk readings (negative free or zero total alone) must be invalid-value, not missing.
        stamp = "2026-12-26T00:00:00Z"
        at = host_observations.seconds(stamp)
        _, neg = host_observations.read({"host": {"observedAt": stamp, "hardware": {"disk": {"availableBytes": -500}}}}, at, at)
        _, zero = host_observations.read({"host": {"observedAt": stamp, "hardware": {"disk": {"totalBytes": 0}}}}, at, at)
        _, ok_partial = host_observations.read({"host": {"observedAt": stamp, "hardware": {"disk": {"availableBytes": 500}}}}, at, at)
        _, ok_both = host_observations.read({"host": {"observedAt": stamp, "hardware": {"disk": {"availableBytes": 250, "totalBytes": 1000}}}}, at, at)
        self.assertEqual(neg["fields"]["disk_free_percent"]["state"], "invalid-value")
        self.assertEqual(zero["fields"]["disk_free_percent"]["state"], "invalid-value")
        self.assertEqual(ok_partial["fields"]["disk_free_percent"]["state"], "missing")
        self.assertEqual(ok_both["fields"]["disk_free_percent"]["state"], "observed")

    def test_promotion_decision_accepts_calibration_and_f1_gains_on_accuracy_tie_and_blocks_regression(self):
        active = {"accuracy": 0.975, "coverage": 1.0, "macroF1": 0.7584, "brierScore": 0.1843}
        # Strict accuracy gain -> promote on accuracy
        self.assertEqual(
            subconscious._promotion_decision({"accuracy": 0.98, "coverage": 1.0, "macroF1": 0.76, "brierScore": 0.19}, active),
            (True, "accuracy"),
        )
        # Accuracy tied + strictly better macroF1 without Brier regression -> promote on macroF1
        self.assertEqual(
            subconscious._promotion_decision({"accuracy": 0.975, "coverage": 1.0, "macroF1": 0.9374, "brierScore": 0.054}, active),
            (True, "macroF1"),
        )
        # Accuracy & macroF1 tied + strictly better Brier calibration -> promote on brierScore
        self.assertEqual(
            subconscious._promotion_decision({"accuracy": 0.975, "coverage": 1.0, "macroF1": 0.7584, "brierScore": 0.12}, active),
            (True, "brierScore"),
        )
        # Accuracy regression -> reject even if Brier looks lower
        self.assertEqual(
            subconscious._promotion_decision({"accuracy": 0.95, "coverage": 1.0, "macroF1": 0.95, "brierScore": 0.01}, active),
            (False, None),
        )
        # Coverage regression -> reject even if accuracy on decided rose
        self.assertEqual(
            subconscious._promotion_decision({"accuracy": 1.0, "coverage": 0.8, "macroF1": 1.0, "brierScore": 0.01}, active),
            (False, None),
        )
        # No meaningful improvement on any metric -> reject
        self.assertEqual(
            subconscious._promotion_decision({"accuracy": 0.975, "coverage": 1.0, "macroF1": 0.759, "brierScore": 0.182}, active),
            (False, None),
        )
        # Accuracy tied, macroF1 improved, but Brier regressed -> reject
        self.assertEqual(
            subconscious._promotion_decision({"accuracy": 0.975, "coverage": 1.0, "macroF1": 0.90, "brierScore": 0.25}, active),
            (False, None),
        )

    def test_health_computes_live_situation_instead_of_frozen_stale_snapshot(self):
        db = _mem_db()
        db.execute("create table if not exists jobs(id integer primary key, batch integer, scene text, revision text, reason text, state text, output text)")
        # Insert an old frozen sc_situations row claiming fallback + huge ageSeconds
        db.execute(
            "insert into sc_situations values(?,?,?,?,?,?)",
            ("sit-old", 100.0, "stale", json.dumps({"state": "unknown", "freshness": "stale", "ageSeconds": 99999.0, "model": {"state": "fallback"}}), None, "[]"),
        )
        # Insert a fresh observation right now + an active model
        now = subconscious._now()
        subconscious.observe(db, kind="runtime", source="test", payload={"status": "nominal"}, at=now)
        db.execute(
            "insert into sc_models values(?,?,?,?,?,?,?)",
            ("ver-live-1", "structured-hierarchical-eb/4", now, json.dumps({"algorithm": "structured-hierarchical-eb/4", "labels": {"a": 1, "b": 1}}), "{}", "active", None),
        )
        h = subconscious.health(db)
        self.assertEqual(h["situation"]["freshness"], "fresh")
        self.assertLess(h["situation"]["ageSeconds"], 30.0)
        self.assertEqual(h["situation"]["model"]["state"], "active")
        self.assertEqual(h["situation"]["model"]["version"], "ver-live-1")

    def test_observe_os_extracts_top_level_build_id_from_electron_telemetry(self):
        import tempfile
        from datetime import datetime, timezone
        from pathlib import Path

        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            data_root = root / "CoreData"
            center = data_root / "center"
            center.mkdir(parents=True)
            now_iso = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
            telemetry = {
                "schema": "aieyra.center-telemetry/1",
                "observedAt": now_iso,
                "buildId": "2ac0b0555a8a453fb49c2b861c7037d6",
                "host": {
                    "observedAt": now_iso,
                    "hardware": {
                        "cpu": {"utilizationPercent": 21.5},
                        "memory": {"usedPercent": 64.2},
                        "disk": {"availableBytes": 50_000_000_000, "totalBytes": 200_000_000_000},
                    },
                    "processCount": 7,
                },
            }
            (center / "telemetry.json").write_text(json.dumps(telemetry), encoding="utf-8")
            db = _mem_db()
            db.execute("create table if not exists jobs(id integer primary key, batch integer, scene text, revision text, reason text, state text, output text)")
            obs = subconscious.observe_os(db, root=root, data_root=data_root, learn=False)
            self.assertEqual(obs["payload"]["health"]["buildId"], "2ac0b0555a8a453fb49c2b861c7037d6")
            self.assertEqual(obs["payload"]["health"]["metrics"]["cpu_percent"], 21.5)
            self.assertEqual(obs["payload"]["health"]["metrics"]["app_processes"], 7)
            self.assertEqual(db.execute("select count(*) from sc_examples").fetchone()[0], 0)
            h = subconscious.health(db)
            self.assertEqual(h["situation"]["freshness"], "fresh")
            self.assertEqual(h["situation"]["state"], "nominal")

    def test_unseen_categorical_bucket_stays_neutral_under_class_imbalance(self):
        rows = []
        for i in range(180):
            degraded = (i % 18 == 0)  # 10 degraded vs 170 nominal (~5.6% minority)
            rows.append({
                "at": float(i),
                "features": json.dumps({
                    "replay_scene": f"scene_{i % 5}",
                    "part": "ui-probe",
                    "long_frames": 25 if degraded else 0,
                }),
                "target": json.dumps({"state": "degraded" if degraded else "nominal", "tone": "alert" if degraded else "calm", "program": "investigate" if degraded else "continue"}),
            })
        doc = subconscious._fit(rows)
        pred = subconscious._predict(doc, {"replay_scene": "brand_new_unseen_scene", "part": "ui-probe", "long_frames": 0})
        self.assertEqual(pred["label"]["state"], "nominal")
        degraded_key = next(k for k in pred["probabilities"] if json.loads(k)["state"] == "degraded")
        self.assertLess(pred["probabilities"][degraded_key], 0.30, pred)

    def test_zero_matched_features_abstains_and_never_overwrites_healthy_os_runtime(self):
        db = _mem_db()
        db.execute("create table if not exists jobs(id integer primary key, batch integer, scene text, revision text, reason text, state text, output text)")
        for i in range(20):
            degraded = (i % 3 != 0)  # ~67% degraded replay training corpus
            subconscious.add_example(
                db,
                {"_build": "c" * 32, "replay_scene": "center", "long_frames": 30 if degraded else 0},
                {"state": "degraded" if degraded else "nominal", "tone": "alert" if degraded else "calm", "program": "investigate" if degraded else "continue"},
                source="aidebug:verified-replay",
                at=1000.0 + i * 10,
            )
        res = subconscious.train(db)
        self.assertTrue(res["accepted"], res)
        # Fresh nominal os-runtime observation with disjoint features must abstain, not flip to degraded!
        now = subconscious._now()
        subconscious.observe(db, kind="os-runtime", source="eyra.os.bridge", payload={"status": "passed", "health": {"metrics": {"cpu_percent": 15.0}}}, at=now)
        sit, _ = subconscious._situation_payload(db)
        self.assertEqual(sit["state"], "nominal")
        self.assertEqual(sit["model"].get("abstained"), "no-matching-features")
        self.assertNotIn("prediction", sit)

    def test_evaluate_is_readonly_cold_start_rejects_majority_only_and_risk_ranking_avoids_phantom_scenes(self):
        import tempfile
        from pathlib import Path

        db = _mem_db()
        # Unbalanced noisy features where model only predicts majority class on validation.
        for i in range(20):
            degraded = (i in (2, 17, 19))
            subconscious.add_example(
                db,
                {"const_feat": "same", "noise": i % 2},
                {"state": "degraded" if degraded else "nominal"},
                source="test",
                at=2000.0 + i * 5,
            )
        cold = subconscious.train(db)
        self.assertFalse(cold["accepted"], cold)
        self.assertTrue(any(r in ("degenerate-majority-only", "insufficient-cold-start-validation") for r in cold["metrics"]["reasons"]))

        # Clean separable corpus -> accepted; then verify evaluate() does not mutate sc_examples.split.
        db2 = _mem_db()
        for i in range(20):
            degraded = (i % 2 == 1)
            subconscious.add_example(
                db2,
                {"err_rate": 100 if degraded else 0, "replay_scene": "center"},
                {"state": "degraded" if degraded else "nominal"},
                source="test",
                at=3000.0 + i * 5,
            )
        tr = subconscious.train(db2)
        self.assertTrue(tr["accepted"], tr)
        db2.execute("update sc_examples set split='sentinel'")
        db2.commit()
        ev = subconscious.evaluate(db2)
        self.assertEqual(ev["validation"]["accuracy"], 1.0)
        splits = {r[0] for r in db2.execute("select distinct split from sc_examples")}
        self.assertEqual(splits, {"sentinel"}, "evaluate() must stay strictly read-only")

        # risk_ranking excludes phantom check prefixes (map/edition/homearchive/homecold), detects sameBuildFlaky,
        # and orients topDrivers[].logOdds positively toward failure risk.
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            net_dir = root / "中枢" / "AIDEBUG"
            net_dir.mkdir(parents=True)
            (net_dir / "network.json").write_text(json.dumps({
                "nodes": [
                    {"id": "hub.engine", "checkIds": ["map.core-build", "edition.integrity", "center.map"]},
                    {"id": "os.home", "checkIds": ["homearchive.load", "homecold.boot", "eyra.home"]},
                ],
                "edges": [
                    {"from": "hub.engine", "to": "os.home", "scenes": ["center", "eyra"], "checks": ["center.map", "eyra.home"]},
                ],
            }), encoding="utf-8")
            db3 = _mem_db()
            db3.execute("insert into meta values('root', ?)", (str(root),))
            b = "d" * 32
            for i in range(16):
                degraded = (i % 2 == 1)
                subconscious.add_example(
                    db3,
                    {"_build": b, "replay_scene": "center", "long_frames": 40 if degraded else 0},
                    {"state": "degraded" if degraded else "nominal"},
                    source="aidebug:verified-replay",
                    at=4000.0 + i * 10,
                )
            subconscious.train(db3)
            # Same-build pass + fail for center -> sameBuildFlaky=True
            for idx, (st, lf) in enumerate([("pass", 0), ("fail", 40)]):
                db3.execute(
                    "insert into sc_observations values(?,?,?,?,?,?,?,?)",
                    (f"r-{idx}", "aidebug-replay", "aidebug", 5000.0 + idx, b,
                     json.dumps({"replay_scene": "center", "status": st, "long_frames": lf, "total_duration_ms": 1000}),
                     json.dumps({"source": "isolated-replay"}), 1.0),
                )
            # Low-risk pass for eyra -> predicted nominal, yet driver sign must still be failure-oriented (< 0 for protective long_frames=0)
            db3.execute(
                "insert into sc_observations values(?,?,?,?,?,?,?,?)",
                ("r-eyra", "aidebug-replay", "aidebug", 5010.0, b,
                 json.dumps({"replay_scene": "eyra", "status": "pass", "long_frames": 0, "total_duration_ms": 500}),
                 json.dumps({"source": "isolated-replay"}), 1.0),
            )
            ranked = subconscious.risk_ranking(db3, build_id=b)
            scene_names = {s["scene"] for s in ranked["scenes"]}
            for phantom in ("map", "edition", "homearchive", "homecold"):
                self.assertNotIn(phantom, scene_names)
            center_row = next(s for s in ranked["scenes"] if s["scene"] == "center")
            eyra_row = next(s for s in ranked["scenes"] if s["scene"] == "eyra")
            self.assertTrue(center_row["sameBuildFlaky"])
            self.assertEqual(center_row["flakyBuilds"], 1)
            lf_fail = next(d for d in center_row["topDrivers"] if d["feature"] == "long_frames")
            lf_pass = next(d for d in eyra_row["topDrivers"] if d["feature"] == "long_frames")
            self.assertGreater(lf_fail["logOdds"], 0.0, "high long_frames must have positive risk logOdds")
            self.assertLess(lf_pass["logOdds"], 0.0, "zero long_frames must have negative (protective) risk logOdds")

    def test_observe_os_discovers_official_agents_under_core_os_layout(self):
        import tempfile
        from pathlib import Path
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            data_root = root / "Data"
            (data_root / "center").mkdir(parents=True)
            eyra_dir = root / "核心" / "OS" / "Agent" / "official" / "Eyra"
            eyra_dir.mkdir(parents=True)
            (eyra_dir / "manifest.json").write_text(
                json.dumps({"kind": "agent", "id": "aieyra.eyra", "name": "Eyra", "version": "1.0.0"}),
                encoding="utf-8",
            )
            db = _mem_db()
            db.execute("create table if not exists jobs(id integer primary key, batch integer, scene text, revision text, reason text, state text, output text)")
            obs = subconscious.observe_os(db, root=root, data_root=data_root, learn=False)
            agents = obs["payload"].get("agents") or []
            self.assertTrue(any(a.get("name") == "Eyra" and a.get("id") == "aieyra.eyra" for a in agents), agents)

    def test_observe_os_survives_missing_profile_store_on_profile_local_model_db(self):
        import atlas
        import tempfile
        from pathlib import Path
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            data_root = root / "CoreData"
            db_dir = data_root / "center" / "local-model"
            db_dir.mkdir(parents=True)
            db = atlas.connect(db_dir, root)
            try:
                obs = subconscious.observe_os(db, root=root, data_root=data_root, learn=False)
                self.assertEqual(obs["kind"], "os-runtime")
            finally:
                db.close()


if __name__ == "__main__":
    unittest.main()

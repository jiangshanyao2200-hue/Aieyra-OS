import json
import sqlite3
import tempfile
import unittest
from pathlib import Path

import subconscious


def make_db():
    db = sqlite3.connect(":memory:")
    db.row_factory = sqlite3.Row
    db.execute("create table if not exists meta(key text primary key, value text)")
    subconscious.setup(db)
    return db


class Stage115SubconsciousTests(unittest.TestCase):
    def test_fit_eb_table_respects_timestamp_boundaries_and_damping_temp(self):
        # 20 identical-timestamp rows must not leak across internal calibration split.
        rows = []
        for i in range(20):
            lbl = "degraded" if i % 5 == 0 else "nominal"
            rows.append({
                "at": 1000.0,
                "features": json.dumps({"replay_scene": "home" if lbl == "nominal" else "link", "x": i}),
                "target": json.dumps({"state": lbl, "tone": "alert" if lbl == "degraded" else "calm", "program": "continue"}),
            })
        tbl = subconscious._fit_eb_table(rows, calibrate_temp=True)
        self.assertEqual(tbl["temperature"], 1.0)

        # Distinct timestamps: temperature stays >= 1.0 (never amplifies logits with T < 1.0).
        rows2 = []
        for i in range(30):
            lbl = "degraded" if i % 4 == 0 else "nominal"
            rows2.append({
                "at": 1000.0 + i * 10.0,
                "features": json.dumps({"replay_scene": "link" if lbl == "degraded" else "home", "f1": lbl, "f2": lbl}),
                "target": json.dumps({"state": lbl, "tone": "alert" if lbl == "degraded" else "calm", "program": "continue"}),
            })
        tbl2 = subconscious._fit_eb_table(rows2, calibrate_temp=True)
        self.assertGreaterEqual(tbl2["temperature"], 1.0)

    def test_resume_rejects_non_numeric_validate_through_and_situation_guards_string(self):
        db = make_db()
        now = subconscious._now()
        doc = {
            "algorithm": "structured-hierarchical-eb/4",
            "global": {
                "labels": {"a": {"state": "nominal"}, "b": {"state": "degraded"}},
                "labelCounts": {"a": 5, "b": 5},
                "featureCounts": {"replay_scene=home": {"a": 4, "b": 1}},
                "featureTotals": {"replay_scene": {"a": 5, "b": 5}},
                "featureVocabulary": {"replay_scene": 2},
                "numericCuts": {},
                "featureWeights": {},
                "interactions": [],
                "temperature": 1.0,
            },
            "byBuild": {},
        }
        bad_metrics = {"split": {"validateThrough": "2026-12-27T00:00:00Z"}}
        version = subconscious._model_version(doc, bad_metrics)
        with tempfile.TemporaryDirectory() as td:
            cp = Path(td) / "bad-split.json"
            cp.write_text(json.dumps({
                "schema": "aieyra.central.checkpoint/1",
                "version": version,
                "document": doc,
                "metrics": bad_metrics,
            }), encoding="utf-8")
            with self.assertRaises(ValueError):
                subconscious.resume(db, cp)

        # Even if a legacy DB already holds a string validateThrough, _situation_payload must not TypeError.
        db.execute(
            "insert into sc_models values(?,?,?,?,?,?,?)",
            ("v-legacy", "structured-hierarchical-eb/4", now, json.dumps(doc), json.dumps(bad_metrics), "active", ""),
        )
        db.execute(
            "insert into sc_observations(id,kind,source,at,revision,payload,provenance,quality) values(?,?,?,?,?,?,?,?)",
            ("obs-1", "aidebug-replay", "aidebug", now, "rev-1", json.dumps({"status": "pass", "replay_scene": "home"}), "test", 1.0),
        )
        db.commit()
        res, _ = subconscious._situation_payload(db)
        self.assertIn("state", res)

    def test_situation_payload_blocks_domain_hijack_from_observation_payload(self):
        db = make_db()
        now = subconscious._now()
        replay_tbl = {
            "labels": {
                "nom": {"state": "nominal", "tone": "calm", "program": "continue"},
                "deg": {"state": "degraded", "tone": "alert", "program": "investigate"},
            },
            "labelCounts": {"nom": 10, "deg": 2},
            "featureCounts": {"replay_scene=home": {"nom": 9, "deg": 1}},
            "featureTotals": {"replay_scene": {"nom": 10, "deg": 2}},
            "featureVocabulary": {"replay_scene": 2},
            "numericCuts": {},
            "featureWeights": {},
            "interactions": [],
            "temperature": 1.0,
        }
        doc = {
            "algorithm": "structured-hierarchical-eb/4",
            "global": replay_tbl,
            "byBuild": {},
            "byDomain": {
                "aidebug-replay": {
                    "labels": replay_tbl["labels"],
                    "global": replay_tbl,
                    "byBuild": {},
                }
            },
        }
        db.execute(
            "insert into sc_models values(?,?,?,?,?,?,?)",
            ("v-dom", "structured-hierarchical-eb/4", now - 100, json.dumps(doc), json.dumps({"split": {"validateThrough": now - 200}}), "active", ""),
        )
        # Untrusted observation payload attempts to hijack domain to os-runtime.
        db.execute(
            "insert into sc_observations(id,kind,source,at,revision,payload,provenance,quality) values(?,?,?,?,?,?,?,?)",
            ("obs-hijack", "aidebug-replay", "aidebug", now, "rev-1",
             json.dumps({"status": "pass", "replay_scene": "home", "kind": "os-runtime", "source": "eyra.os"}), "test", 1.0),
        )
        db.commit()
        res, _ = subconscious._situation_payload(db)
        self.assertNotEqual(res["model"].get("abstained"), "domain-training-unavailable")
        self.assertTrue(res.get("prediction"), f"expected prediction using aidebug-replay head, got {res}")

    def test_risk_ranking_multiclass_drivers_use_active_replay_domain_head(self):
        db = make_db()
        now = subconscious._now()
        k_nom1 = json.dumps({"program": "continue", "state": "nominal", "tone": "calm"}, sort_keys=True, separators=(",", ":"))
        k_nom2 = json.dumps({"program": "refresh-observation", "state": "unknown", "tone": "cautious"}, sort_keys=True, separators=(",", ":"))
        k_deg = json.dumps({"program": "investigate", "state": "degraded", "tone": "alert"}, sort_keys=True, separators=(",", ":"))
        labels = {k_nom1: 15, k_nom2: 12, k_deg: 1}
        # Pooled global table says replay_scene=home is strongly degraded (+logOdds).
        global_tbl = {
            "labels": {k_nom1: 5, k_nom2: 5, k_deg: 10},
            "labelCounts": {k_nom1: 5, k_nom2: 5, k_deg: 10},
            "featureCounts": {"replay_scene=home": {k_nom1: 1, k_nom2: 1, k_deg: 10}},
            "featureTotals": {"replay_scene": {k_nom1: 5, k_nom2: 5, k_deg: 10}},
            "featureVocabulary": {"replay_scene": 2},
            "numericCuts": {},
            "featureWeights": {},
            "interactions": [],
            "temperature": 1.0,
        }
        # Active aidebug-replay domain head says replay_scene=home is strongly nominal (-logOdds for degraded).
        replay_tbl = {
            "labels": labels,
            "labelCounts": {k_nom1: 15, k_nom2: 12, k_deg: 1},
            "featureCounts": {"replay_scene=home": {k_nom1: 14, k_nom2: 11, k_deg: 0}},
            "featureTotals": {"replay_scene": {k_nom1: 15, k_nom2: 12, k_deg: 1}},
            "featureVocabulary": {"replay_scene": 2},
            "numericCuts": {},
            "featureWeights": {},
            "interactions": [],
            "temperature": 1.0,
        }
        doc = {
            "algorithm": "structured-hierarchical-eb/4",
            "labels": labels,
            "global": global_tbl,
            "byBuild": {},
            "byDomain": {
                "aidebug-replay": {
                    "labels": labels,
                    "global": replay_tbl,
                    "byBuild": {},
                }
            },
        }
        db.execute(
            "insert into sc_models values(?,?,?,?,?,?,?)",
            ("v-multi", "structured-hierarchical-eb/4", now - 10, json.dumps(doc), json.dumps({}), "active", ""),
        )
        db.execute(
            "insert into sc_observations(id,kind,source,at,revision,payload,provenance,quality) values(?,?,?,?,?,?,?,?)",
            ("obs-r1", "aidebug-replay", "aidebug", now, "rev-1",
             json.dumps({"status": "pass", "replay_scene": "home", "part": "ui-probe"}), "test", 1.0),
        )
        db.commit()
        ranking = subconscious.risk_ranking(db)
        self.assertEqual(len(ranking["scenes"]), 1)
        scene = ranking["scenes"][0]
        self.assertLess(scene["modelDegradedProb"], 0.1)
        self.assertTrue(scene["topDrivers"], "expected non-empty multi-class topDrivers")
        # Driver logOdds for degraded vs best non-degraded must be NEGATIVE (consistent with low degraded prob).
        self.assertLess(scene["topDrivers"][0]["logOdds"], 0.0)


if __name__ == "__main__":
    unittest.main()

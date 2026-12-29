import hashlib
import json
import os
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

import atlas
import cli
import subconscious


def _make_example_row(at, features, state):
    return {
        "at": float(at),
        "features": json.dumps(features, sort_keys=True),
        "target": json.dumps({"state": state}, sort_keys=True),
        "source": "aidebug:verified-replay",
    }


class Stage137LocalAIHardeningTest(unittest.TestCase):
    def test_single_class_healthy_build_never_inverts_to_degraded(self):
        """P0 regression: fitting on 30 nominal + 30 degraded older rows plus 20/20 nominal
        rows for build bbbb0002 must predict nominal (not degraded!) for bbbb0002 rows."""
        rows = []
        t = 1_700_000_000.0
        old_build = "aaaa0001" * 4
        new_build = "bbbb0002" * 4
        for i in range(30):
            rows.append(
                _make_example_row(
                    t + i,
                    {
                        "_build": old_build,
                        "replay_scene": f"scene-{i % 5}",
                        "part": "ui-probe",
                        "check_count": 10 + (i % 4),
                        "action_p95_ms": 20 + (i % 5) * 5,
                        "long_frames": 0,
                        "max_frame_ms": 14 + (i % 4),
                    },
                    "nominal",
                )
            )
            rows.append(
                _make_example_row(
                    t + 100 + i,
                    {
                        "_build": old_build,
                        "replay_scene": f"scene-{i % 5}",
                        "part": "ui-probe",
                        "check_count": 3 + (i % 3),
                        "action_p95_ms": 400 + (i % 5) * 40,
                        "long_frames": 5 + (i % 3),
                        "max_frame_ms": 95 + (i % 10),
                    },
                    "degraded",
                )
            )
        # 20/20 purely nominal rows for the new build with diverse buckets
        for i in range(20):
            rows.append(
                _make_example_row(
                    t + 200 + i,
                    {
                        "_build": new_build,
                        "replay_scene": f"scene-{i % 5}",
                        "part": "ui-probe",
                        "check_count": 10 + (i % 4),
                        "action_p95_ms": 20 + (i % 5) * 5,
                        "long_frames": 0,
                        "max_frame_ms": 14 + (i % 4),
                    },
                    "nominal",
                )
            )
        doc = subconscious._fit(rows)
        # Predict on an actual healthy training row of new_build
        sample_healthy = json.loads(rows[-1]["features"])
        pred = subconscious._predict(doc, sample_healthy, source="aidebug:verified-replay")
        self.assertNotIn("abstained", pred)
        self.assertEqual(pred["label"]["state"], "nominal", f"Healthy build inverted: {pred}")
        self.assertGreater(pred["confidence"], 0.75)

        # Counterexample: a genuinely degraded feature vector on new_build must still be caught!
        sample_bad = {
            "_build": new_build,
            "replay_scene": "scene-1",
            "part": "ui-probe",
            "check_count": 3,
            "action_p95_ms": 500,
            "long_frames": 7,
            "max_frame_ms": 100,
        }
        pred_bad = subconscious._predict(doc, sample_bad, source="aidebug:verified-replay")
        self.assertNotIn("abstained", pred_bad)
        self.assertEqual(pred_bad["label"]["state"], "degraded")

    def test_validate_model_document_rejects_malformed_trained_builds(self):
        base_tbl = {
            "labels": {'{"state":"nominal"}': 5, '{"state":"degraded"}': 5},
            "labelCounts": {'{"state":"nominal"}': 5, '{"state":"degraded"}': 5},
            "featureVocabulary": {},
            "featureCounts": {},
            "featureTotals": {},
            "featureWeights": {},
            "numericCuts": {},
            "interactions": [],
            "temperature": 1.0,
        }
        good = {
            "algorithm": "structured-hierarchical-eb/4",
            "shrinkageTau": 8.0,
            "labels": base_tbl["labels"],
            "labelCounts": base_tbl["labelCounts"],
            "trainedBuilds": ["a" * 32],
            "global": base_tbl,
            "byBuild": {},
            "byDomain": {},
        }
        self.assertTrue(subconscious._validate_model_document(good))
        self.assertFalse(subconscious._validate_model_document({**good, "trainedBuilds": 123}))
        self.assertFalse(subconscious._validate_model_document({**good, "trainedBuilds": "a" * 32}))
        self.assertFalse(subconscious._validate_model_document({**good, "trainedBuilds": ["not-a-build!"]}))

    def test_memory_db_checkpoint_never_pollutes_cwd_and_advisory_blocks_symlink_dir(self):
        with tempfile.TemporaryDirectory() as tmp:
            old_cwd = os.getcwd()
            os.chdir(tmp)
            try:
                db = sqlite3.connect(":memory:")
                db.row_factory = sqlite3.Row
                db.execute("create table meta(key text primary key, value text)")
                subconscious.setup(db)
                model_dir = subconscious._model_dir(db)
                self.assertFalse((Path(tmp) / "subconscious").exists())
                self.assertTrue(model_dir.exists())
                db.close()
            finally:
                os.chdir(old_cwd)

        if os.name != "nt":
            with tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp) / "repo"
                outside = Path(tmp) / "outside"
                root.mkdir()
                outside.mkdir()
                (root / "center").symlink_to(outside)
                with closing(atlas.connect(Path(tmp) / "state", root)) as db:
                    subconscious.setup(db)
                    with self.assertRaises(ValueError):
                        subconscious._publish_latest_advisory(db, root)
                self.assertFalse((outside / "advisory.json").exists())

    def test_ingest_replays_rejects_zero_check_pass_naive_finished_scene_mismatch_and_unsealed_when_required(self):
        with tempfile.TemporaryDirectory() as tmp, closing(atlas.connect(Path(tmp) / "state", Path(tmp))) as db:
            root = Path(tmp)
            runs = root / "runs"

            def write_case(name, *, checks, ident=None, passed=True):
                d = runs / name
                d.mkdir(parents=True, exist_ok=True)
                trace_bytes = b'{"ok":true}\n'
                (d / "trace.jsonl").write_bytes(trace_bytes)
                obs = {
                    "passed": passed,
                    "binarySHA256": "c" * 64,
                    "traceSHA256": hashlib.sha256(trace_bytes).hexdigest(),
                    "report": {"replays": [{"scene": "center", "checks": checks}]},
                }
                raw = json.dumps(obs).encode("utf-8")
                (d / "observation.json").write_bytes(raw)
                if ident is not None:
                    full_ident = {
                        "schema": "aieyra.hub.evidence/1",
                        "frozen": True,
                        "fault": None,
                        "binarySHA": "c" * 64,
                        "receiptSHA": hashlib.sha256(raw).hexdigest(),
                        "probeExit": 0 if passed else 1,
                        "build": {"build_id": "e" * 32},
                        "scene": "center",
                        "finished": "2026-12-27T07:00:00Z",
                        **ident,
                    }
                    (d / "identity.json").write_text(json.dumps(full_ident), encoding="utf-8")

            # 1. Zero-check pass must be rejected even with valid seal
            write_case("zero-checks", checks=[], ident={})
            # 2. Naive finished timestamp (no tzinfo) must be rejected
            write_case("naive-ts", checks=[{"id": "c1", "status": "pass"}], ident={"finished": "2026-12-27T07:00:00"})
            # 3. Scene mismatch between identity.json and report must be rejected
            write_case("scene-mismatch", checks=[{"id": "c1", "status": "pass"}], ident={"scene": "foundation"})
            # 4. Non-passing check status (e.g. error/timeout) on passed=True must be rejected
            write_case("err-check", checks=[{"id": "c1", "status": "error"}], ident={})
            # 5. Unsealed run (no identity.json)
            write_case("unsealed", checks=[{"id": "c1", "status": "pass"}], ident=None)
            # 6. Fully valid sealed run
            write_case("valid-sealed", checks=[{"id": "c1", "status": "pass", "durationMs": 50}], ident={})

            res_strict = cli.ingest_replays(db, root, require_seal=True)
            self.assertEqual((res_strict["seen"], res_strict["added"], res_strict["skipped"]), (1, 1, 5))

            # Verify valid-sealed recorded sealed=True in provenance
            rows = db.execute("select provenance from sc_observations where kind='aidebug-replay'").fetchall()
            self.assertEqual(len(rows), 1)
            self.assertEqual(json.loads(rows[0][0])["sealed"], True)


if __name__ == "__main__":
    unittest.main()

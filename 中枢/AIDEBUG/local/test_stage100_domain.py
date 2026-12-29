import sys
import unittest
from pathlib import Path

LOCAL_DIR = Path(__file__).resolve().parent
if str(LOCAL_DIR) not in sys.path:
    sys.path.insert(0, str(LOCAL_DIR))

import subconscious


class TestStage100DomainHeadAlignment(unittest.TestCase):
    def test_snake_case_os_runtime_features_infer_os_runtime_domain(self):
        feats = {"cpu_percent": 45.2, "memory_percent": 61.0, "disk_free_percent": 22.5}
        self.assertEqual(subconscious._infer_feature_domain(feats), "os-runtime")
        self.assertEqual(subconscious._infer_feature_domain({"alerted_subsystems": 1}), "os-runtime")
        self.assertEqual(
            subconscious._infer_feature_domain({"foo": 1}, source="eyra.os.bridge:health-rule"),
            "os-runtime",
        )

    def test_score_routes_os_runtime_rows_to_os_runtime_domain_head(self):
        # Construct an eb/4 model where global has 2 classes (predicts 'ok')
        # while byDomain['os-runtime'] has only 1 class (must abstain with domain-single-class-training).
        doc = {
            "algorithm": "structured-hierarchical-eb/4",
            "shrinkageTau": 8.0,
            "global": {
                "labels": {"ok": 5, "warn": 5},
                "labelCounts": {"ok": 5, "warn": 5},
                "featureCounts": {"cpu_percent:high": {"ok": 5, "warn": 1}},
                "featureTotals": {"cpu_percent": {"ok": 5, "warn": 5}},
                "featureVocabulary": {"cpu_percent": 2},
                "numericCuts": {},
                "temperature": 1.0,
            },
            "byBuild": {},
            "byDomain": {
                "os-runtime": {
                    "labels": {"ok": 5},
                    "global": {
                        "labels": {"ok": 5},
                        "labelCounts": {"ok": 5},
                        "featureCounts": {},
                        "featureTotals": {},
                        "featureVocabulary": {},
                        "numericCuts": {},
                        "temperature": 1.0,
                    },
                    "byBuild": {},
                }
            },
        }
        rows = [
            {
                "features": '{"cpu_percent": 82.0}',
                "target": '"warn"',
                "source": "eyra.os.bridge:health-rule",
            }
        ]
        scored = subconscious._score(doc, rows)
        self.assertEqual(scored["abstained"], 1)
        self.assertIn("domain-single-class-training", scored["abstentionReasons"])

    def test_validate_model_document_rejects_corrupt_inner_tables(self):
        bad_doc = {
            "algorithm": "structured-naive-bayes/2",
            "labels": {"ok": 1},
            "labelCounts": {"ok": 1},
            "featureCounts": {"k": "not-a-dict"},
            "featureTotals": {},
            "featureVocabulary": {},
            "numericCuts": {},
        }
        self.assertFalse(subconscious._validate_model_document(bad_doc))


if __name__ == "__main__":
    unittest.main()

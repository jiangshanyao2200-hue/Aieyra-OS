"""Unit tests for body_report factual projection and investigation.json validation."""
import json
import tempfile
import time
import unittest
from pathlib import Path

import body_report


class BodyReportTests(unittest.TestCase):
    def test_perception_fields_validates_source_bounds_and_clock(self):
        now = time.time() - 5.0
        good = {"source": "aidebug.headless", "targets": 12, "failed": 0, "observedAt": now}
        self.assertEqual(body_report.perception_fields(good), good)
        # Reject wrong source, out-of-range targets/failed, bools, and future timestamps.
        for bad in (
            None,
            {"source": "other", "targets": 5, "failed": 0, "observedAt": now},
            {"source": "aidebug.headless", "targets": 0, "failed": 0, "observedAt": now},
            {"source": "aidebug.headless", "targets": 300, "failed": 0, "observedAt": now},
            {"source": "aidebug.headless", "targets": 5, "failed": 6, "observedAt": now},
            {"source": "aidebug.headless", "targets": True, "failed": 0, "observedAt": now},
            {"source": "aidebug.headless", "targets": 5, "failed": 0, "observedAt": time.time() + 120.0},
        ):
            self.assertIsNone(body_report.perception_fields(bad), bad)

    def test_latest_check_validates_schema_size_revision_and_failure_consistency(self):
        with tempfile.TemporaryDirectory() as tmp:
            center = Path(tmp)
            rev = "a" * 64
            now = time.time() - 2.0
            valid = {
                "schema": "aieyra.center-investigation/1",
                "revision": rev,
                "scenes": [
                    {
                        "job": 7,
                        "scene": "center-perception",
                        "state": "passed",
                        "revision": rev,
                        "perception": {"source": "aidebug.headless", "targets": 8, "failed": 0, "observedAt": now},
                    }
                ],
            }
            (center / "investigation.json").write_text(json.dumps(valid), encoding="utf-8")
            got = body_report.latest_check(center)
            self.assertIsNotNone(got)
            self.assertEqual(got["job"], 7)
            self.assertEqual(got["targets"], 8)

            # Inconsistent failed count vs state='passed' must be rejected.
            bad_state = json.loads(json.dumps(valid))
            bad_state["scenes"][0]["perception"]["failed"] = 1
            (center / "investigation.json").write_text(json.dumps(bad_state), encoding="utf-8")
            self.assertIsNone(body_report.latest_check(center))

            # Oversized (> 1 MiB) investigation.json must be rejected.
            (center / "investigation.json").write_bytes(b" " * (1048577))
            self.assertIsNone(body_report.latest_check(center))

    def test_build_sanitizes_local_changes_and_projects_core_clock_and_waiting_agents(self):
        with tempfile.TemporaryDirectory() as tmp:
            center = Path(tmp)
            ts = "2026-12-26T20:00:00Z"
            captured = 1798315200.0
            payload = {
                "power": {"state": "ac", "at": captured},
                "runtimeTelemetry": {
                    "system": {
                        "observedAt": ts,
                        "agentsObserved": True,
                        "agents": [{"state": "waiting"}, {"state": "running"}, {"state": "waiting_user"}],
                        "items": [{"id": "core", "state": "online", "sample": {"source": "Core 快照实收", "at": ts}}],
                    },
                    "local_changes": {
                        "config": {"retained": 2, "files": 3, "secretPath": "C:\\Users\\private"},
                        "unknown_source": {"files": 99},
                        "logs": {"files": -1, "directories": 1},
                    },
                },
            }
            out = body_report.build(payload, captured, center)
            self.assertEqual(out["schema"], "aieyra.body/1")
            self.assertEqual(out["core"], "ready")
            self.assertEqual(out["coreClock"], "received")
            self.assertEqual(out["power"], "ac")
            self.assertEqual(out["waitingAgents"], 2)
            self.assertEqual(out["localChanges"], {"config": {"retained": 2, "files": 3}, "logs": {"directories": 1}})


if __name__ == "__main__":
    unittest.main()

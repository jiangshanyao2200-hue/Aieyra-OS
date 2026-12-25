"""Time limits for the isolated replay driver. No desktop is opened."""
import unittest
from ui_console import progress_deadline


class ReplayBudget(unittest.TestCase):
    def test_idle_observations_have_a_bounded_dedicated_allowance(self):
        step = {"op": "replay", "scene": "center"}
        self.assertEqual(progress_deadline(10, 200, 90, step, "idle"), 290)
        self.assertEqual(progress_deadline(10, 340, 90, step, "idle"), 370)

    def test_progress_does_not_extend_a_stalled_check(self):
        for mode in ("idle", "inventory", "energy", None):
            self.assertEqual(progress_deadline(10, 20, 90, {"op": "replay", "scene": "center"}, mode), 110)

    def test_other_scenarios_keep_the_original_total(self):
        for scene, mode, fault in [("link", "idle", None), ("center", "idle", "broken"),
                                   ("center", "inventory", None), ("center", "energy", None)]:
            step = {"op": "replay", "scene": scene, "fault": fault}
            self.assertEqual(progress_deadline(10, 200, 90, step, mode), 250)


if __name__ == "__main__":
    unittest.main()

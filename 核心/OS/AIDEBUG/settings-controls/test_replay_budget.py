"""Time limits for the isolated replay driver. No desktop is opened."""
import unittest
from ui_console import progress_deadline


class ReplayBudget(unittest.TestCase):
    def test_studio_only_reserves_the_last_observation_after_recovery(self):
        step = {"op": "replay", "scene": "studio"}
        for marker in (None, "studio.entry", "studio.navigation"):
            self.assertEqual(progress_deadline(10, 225, 90, step, None, marker), 250)
        self.assertEqual(progress_deadline(10, 225, 90, step, None, "studio.recovery"), 310)
        self.assertEqual(progress_deadline(10, 295, 90, step, None, "studio.rest"), 310)
        self.assertEqual(progress_deadline(10, 150, 90, step, None, "studio.recovery"), 240)
        for field in ({"fault": "broken"}, {"scene": "link"}, {"op": "click"}):
            self.assertEqual(progress_deadline(10, 225, 90, {**step, **field}, None, "studio.recovery"), 250)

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

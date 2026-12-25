"""Local counter fixture. No desktop, process handle or GPU is needed."""
import unittest
from gpu_intervals import EngineIntervals


class Counters:
    PERF_DETAIL_WIZARD = PDH_FMT_DOUBLE = 1

    def __init__(self):
        self.names = ["pid_23_render", "pid_230_desktop", "pid_23_copy", "pid_23_copy"]
        self.values = {"pid_23_render": 2.125, "pid_23_copy": 3.75}
        self.queries = set()
        self.channels = []
        self.at = 0

    def EnumObjectItems(self, *args):
        return None, self.names

    def MakeCounterPath(self, args):
        return args[2]

    def AddCounter(self, query, path):
        self.channels.append(path)
        return path

    def OpenQuery(self):
        q = object()
        self.queries.add(q)
        return q

    def CloseQuery(self, query):
        self.queries.remove(query)

    def CollectQueryData(self, query):
        assert query in self.queries
        self.at += 60_001_500_000

    def GetFormattedCounterValue(self, channel, kind):
        return None, self.values[channel]


class TestIntervals(unittest.TestCase):
    def setUp(self):
        self.pdh = Counters()
        self.meter = EngineIntervals(self.pdh, lambda: self.pdh.at)

    def tearDown(self):
        self.assertFalse(self.pdh.queries)

    def test_per_process_busiest_not_sum(self):
        with self.meter as m:
            self.assertEqual(m.sample(23, "a")["state"], "baseline")
            self.assertEqual(self.pdh.channels, ["pid_23_copy", "pid_23_render"])
            self.assertEqual(m.sample(23, "a"), {"state": "measured", "channels": 2,
                                                "intervalMs": 60001.5, "busiestMeanPct": 3.75})
            self.pdh.values = dict.fromkeys(self.pdh.values, 0)
            self.assertEqual(m.sample(23, "a")["busiestMeanPct"], 0)

    def test_restart_and_changed_counters_require_new_baseline(self):
        with self.meter as m:
            self.assertEqual(m.sample(23, "a")["state"], "baseline")
            self.assertEqual(m.sample(23, "b")["state"], "baseline")
            self.pdh.names.pop(0)
            self.assertEqual(m.sample(23, "b"), {"state": "baseline", "channels": 1})
            self.assertEqual(m.sample(23, "b")["state"], "measured")
            self.assertEqual(m.sample(500, "a")["state"], "unavailable")
            self.assertEqual(m.sample(23, "b")["state"], "baseline")

    def test_counter_failures_never_masquerade_as_idle(self):
        with self.meter as m:
            self.assertEqual(m.sample(True, "a")["state"], "unavailable")
            self.assertEqual(m.sample(23, None)["state"], "unavailable")
            for bad in (float("nan"), -1, 111):
                self.pdh.values["pid_23_copy"] = bad
                self.assertEqual(m.sample(23, "a")["state"], "baseline")
                self.assertEqual(m.sample(23, "a")["state"], "unavailable")
                self.assertFalse(self.pdh.queries)
            self.pdh.values = {}
            self.assertEqual(m.sample(23, "a")["state"], "baseline")
            self.assertEqual(m.sample(23, "a")["state"], "unavailable")
            self.assertEqual(m.sample(23, "a")["state"], "baseline")

    def test_early_exit_releases_query(self):
        with self.assertRaises(InterruptedError):
            with self.meter as m:
                m.sample(23, "a")
                raise InterruptedError()


if __name__ == "__main__":
    unittest.main()

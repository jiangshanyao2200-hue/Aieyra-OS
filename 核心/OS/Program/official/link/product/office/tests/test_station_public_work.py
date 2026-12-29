"""Work reports have a short liveness window and an independent card deadline."""
import sys
import time
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "service"))
from os_agenda import agenda
from project_board import roster


class WorkCards(unittest.TestCase):
    def setUp(self):
        at = time.time() - 240
        self.work = dict(at=at, expected_until=at+1200, summary="private details")
        self.station = dict(actor_id="seat", name="研发", connected=True, runtime_state="deferred",
                            transport="connected", last_work_report=self.work, reported_at=at,
                            expected_until=at+1200)
        self.grants = {"seat":dict(state="public", activity="editing", station="opaque", project="os")}

    def rows(self, local=False, **overrides):
        station = {**self.station, **overrides}
        view = dict(project="os", stations=roster([station]))
        return agenda(view, self.grants, include_local=local, local_reports=[station])

    def test_pending_card_is_local_and_does_not_extend_running_time(self):
        card, = self.rows(True)
        self.assertTrue(card["pending"])
        self.assertFalse(card["working"])
        self.assertEqual(card["brief"], "private details")
        self.assertNotIn("private", str(self.rows()))
        self.work["public_title"] = "核验连接：观察云端，刷新议程。" + "测"*54
        card, = self.rows()
        self.assertTrue(card["title"].startswith("核验连接 观察云端 刷新议程"))
        self.assertLessEqual(len(card["title"]), 52)
        self.assertNotIn("brief", card)
        self.work["public_title"] = "C:/local/file"
        self.assertNotIn("local/file", self.rows()[0]["title"])

    def test_discard_old_or_unrelated_reports(self):
        for change in [dict(connected=False),dict(transport="expired"),dict(binding_invalid=True),
                       dict(reported_at=time.time()),dict(expected_until=0),dict(runtime_state="paused"),
                       dict(runtime_state="idle"),dict(runtime_state="stale")]:
            self.assertFalse(self.rows(True, **change), change)
        self.work["task"] = "somebody-else"
        self.assertFalse(self.rows(True))
        self.work.pop("task")
        for until in (time.time()-1, time.time()+14401):
            self.work["expected_until"] = until
            self.assertFalse(self.rows(True, expected_until=until))

    def test_running_uses_separate_local_and_public_text(self):
        self.work["public_title"] = "检查服务"
        active = dict(runtime_state="running", work_report_current=True)
        card, = self.rows(True, **active)
        self.assertTrue(card["working"])
        self.assertEqual(card["brief"], "private details")
        self.assertNotIn("pending", card)
        public, = self.rows(**active)
        self.assertEqual(public["title"], "检查服务")
        self.assertNotIn("private", str(public))

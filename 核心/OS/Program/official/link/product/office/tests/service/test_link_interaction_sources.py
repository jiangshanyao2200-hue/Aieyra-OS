"""Only explicit station interactions can create Link canvas connections."""
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_link_scale_perf import Handler, temporary_office
from canvas_history import interactions


class InteractionSources(unittest.TestCase):
    def setUp(self):
        self.handler = Handler.__new__(Handler)
        self.handler.server = self.enterContext(temporary_office(4, 0))
        self.switch = self.handler.server.app.office.switch

    def test_shared_work_and_probe_remain_recorded_without_creating_an_edge(self):
        self.switch.record_contact(dict(source="dev-0", target="dev-1", check=True,
                                        state="acknowledged", acknowledged=30, created=29))
        self.switch.record_contact(dict(source="dev-1", target="dev-2", status_check=True, created=31))
        with self.switch.db() as db:
            self.assertEqual(db.execute("SELECT count(*) FROM switch_peer_contact").fetchone()[0], 1)
            self.assertEqual(db.execute("SELECT count(*) FROM canvas_history WHERE kind='work'").fetchone()[0], 6)
        for overview in (False, True):
            view = self.handler.local_stations(overview=overview)
            self.assertEqual(view["contacts"], [])
            self.assertEqual(len(view["tasks"]), 4)
            self.assertEqual({t["scope"] for t in view["tasks"]}, {"src"})

    def test_newer_overlap_and_probe_cannot_replace_a_message_or_reversed_delivery(self):
        # Seed evidence directly in the disposable office. No message is sent.
        with self.switch.db() as db:
            db.executemany("INSERT INTO canvas_history(source,target,project,kind,reason,at) VALUES(?,?,'',?,?,?)", [
                ("dev-0", "dev-1", "群聊回复", "群聊回复", 11),
                ("dev-0", "dev-1", "定向消息", "定向消息", 12),
                ("dev-0", "dev-2", "群聊提及", "群聊提及", 17.5),
            ])
        self.switch.record_contact(dict(source="dev-1", target="dev-0", created=13))
        self.switch.record_contact(dict(source="dev-2", target="dev-0", created=14))
        self.switch.record_contact(dict(source="dev-1", target="dev-0", check=True,
                                        state="acknowledged", acknowledged=99, created=98))
        contacts = self.handler.local_stations(overview=True)["contacts"]
        self.assertEqual([(c["source"], c["target"], c["kind"], c["at"], c["interactionAt"])
                          for c in contacts], [("dev-0", "dev-2", "群聊提及", 17.5, 17.5),
                                               ("dev-1", "dev-0", "delivery", 13, 13)])
        self.assertEqual(self.handler.local_stations(include_contacts=False)["contacts"], [])

    def test_an_actual_assignment_change_keeps_the_handoff_time_and_project(self):
        with self.switch.db() as db:
            db.execute("UPDATE tasks SET assignee='dev-1',updated=41 WHERE id='work-0'")
        edge, = self.handler.local_stations(overview=True)["contacts"]
        self.assertEqual((edge["kind"], edge["project"], edge["at"], edge["interactionAt"]),
                         ("handoff", "os", 41, 41))
        self.assertEqual({edge["source"], edge["target"]}, {"dev-0", "dev-1"})

    def test_projection_never_promotes_inference_invalid_time_or_a_self_contact(self):
        sample = dict(source="a", target="b", kind="群聊回复", reason="群聊回复", at=3)
        invalid = [dict(sample, at=30, kind=kind) for kind in ("work", "probe", None)]
        invalid.extend(dict(sample, at=at, target="c") for at in (None, 0, -1, float("inf"), float("nan")))
        invalid.append(dict(sample, target="a", at=33))
        self.assertEqual(interactions(invalid, [sample]), [dict(sample, interactionAt=3)])
        self.assertNotIn("interactionAt", sample)


if __name__ == "__main__":
    unittest.main()

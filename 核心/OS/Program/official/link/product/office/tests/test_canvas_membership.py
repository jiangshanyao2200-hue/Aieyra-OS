"""Only a bound, consenting OS seat can enter the local canvas tree."""
import sqlite3
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "service"))
from main import Handler
from os_agenda import permissions


class CanvasMembership(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.row_factory = sqlite3.Row
        self.me = dict(id="one", actor_id="a", name="同名", project="os", connected=True,
                       membership_state="active", station_binding={"native_session_id": "first", "version": 1})
        self.peer = dict(self.me, id="two", actor_id="b", station_binding={"native_session_id": "second", "version": 1})
        self.view = {"office_id": "local", "seats": [self.me, self.peer]}
        app = SimpleNamespace(office=SimpleNamespace(switch=SimpleNamespace(db=lambda: self.db)))
        self.handler = SimpleNamespace(server=SimpleNamespace(app=app))

    def render(self):
        changes = self.db.total_changes
        Handler.canvas_membership(self.handler, self.view)
        self.assertEqual(self.db.total_changes, changes)
        return [row["actor_id"] for row in self.view["seats"] if row.get("co_creation")]

    def grant(self, choice="join"):
        def update(**change):
            with self.db:
                return permissions(self.db, self.view, actor="a", change=change)["a"]
        invitation = update(choice="public")
        update(asked=invitation["question"])
        update(question=invitation["question"], reply=choice)

    def test_empty_office_is_read_only_and_stale_flags_do_not_survive(self):
        self.me["co_creation"] = True
        self.assertEqual(self.render(), [])
        self.assertEqual(self.db.execute("SELECT count(*) FROM sqlite_master").fetchone()[0], 0)

    def test_only_flag_for_current_bound_member_not_namesake(self):
        self.grant()
        before = dict(self.me)
        self.db.execute("PRAGMA query_only=ON")
        self.assertEqual(self.render(), ["a"])
        self.assertEqual(self.me, dict(before, co_creation=True))
        self.me["station_binding"]["version"] = 2
        self.assertEqual(self.render(), [])

    def test_local_choice_never_confers_public_membership(self):
        self.grant("local")
        self.assertEqual(self.render(), [])

    def test_failed_read_invalid_binding_and_changed_office_clear_tree(self):
        self.grant()
        self.assertEqual(self.render(), ["a"])
        self.me["binding_invalid"] = True
        self.assertEqual(self.render(), [])
        self.me.pop("binding_invalid")
        self.view["office_id"] = "other"
        self.assertEqual(self.render(), [])
        self.view["office_id"] = "local"
        self.assertEqual(self.render(), ["a"])
        self.db.close()
        Handler.canvas_membership(self.handler, self.view)
        self.assertNotIn("co_creation", self.me)


if __name__ == "__main__":
    unittest.main()

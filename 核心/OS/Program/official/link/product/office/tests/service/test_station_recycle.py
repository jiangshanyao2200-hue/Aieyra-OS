"""Read-only projections of an expired external lease, using an isolated office."""
from pathlib import Path
import sys
import threading
from types import SimpleNamespace as NS
import unittest
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT/"service"), str(ROOT.parent/"runtime")]
from main import Handler
from station_recovery import StationRecovery, current_work
from station_archive import waiting_for_review, station_roster


def seat(number, state="expired"):
    key = "ext-seat-"+str(number)
    return dict(id=key, actor_id="worker-"+str(number), name="worker", project="os",
                desired_state="active", membership_state="active", connected=state=="connected",
                station_binding={"native_session_id":key},
                runtime=dict(bound=state=="connected", session_state=state, seat_id=key,
                             native_session_id=key,adapter="aieyra-agent/1"))


class StationRecycle(unittest.TestCase):
    def pending_report(self):
        row = seat(8)
        row["station_binding"]["version"] = 3
        row["runtime"].update(last_reported_state="running", runtime_reported_at=1000, binding_version=3,
                              work_report=dict(at=1000,summary="review",expected_until=1900))
        row["presence"] = StationRecovery.bound_report(row["runtime"], 1100)
        return row

    def test_long_turn_stays_visible_only_as_deferred_until_deadline(self):
        row = self.pending_report()
        self.assertFalse(waiting_for_review(row,now=1100))
        self.assertEqual(row["presence"]["state"],"deferred")
        self.assertFalse(current_work(row["runtime"],row["presence"],1100))
        self.assertFalse(row["connected"])
        self.assertFalse(row["runtime"]["bound"])
        for now,count in ((1100,1),(1899,1),(1900,0),(2100,0)):
            roster = station_roster([row],{row["id"]},now)
            self.assertEqual(roster["total"],count)
            self.assertEqual(roster["recycle_bin"]["total"],1-count)
        row.update(connected=True,runtime=seat(8,"connected")["runtime"])
        self.assertFalse(waiting_for_review(row,now=2100))

    def test_eta_cannot_survive_another_binding_or_override_a_stop(self):
        for change in (dict(native_session_id="other"),dict(seat_id="other"),dict(binding_version=4),
                       dict(binding_invalid=True),dict(runtime_reported_at=1001),dict(last_reported_state="idle"),
                       dict(task_activity={"at":1002}),dict(work_report={"at":1000,"expected_until":1900}),
                       dict(work_report={"at":1000,"expected_until":16000,"summary":"too long"}),
                       *(dict(session_state=state) for state in ("revoked","disconnected","invalidated","closed"))):
            row = self.pending_report()
            row["runtime"].update(change)
            self.assertTrue(waiting_for_review(row,now=1100),change)
        for change in (dict(station_binding={}),dict(membership_state="standby"),dict(desired_state="archived"),
                       dict(lifecycle={"state":"offline"}),dict(presence={"state":"offline"})):
            self.assertTrue(waiting_for_review({**self.pending_report(),**change},now=1100),change)
        self.assertFalse(waiting_for_review({**self.pending_report(),
                         "presence":{"source":"native_host","state":"running"}},now=2100))

    def test_passive_recovery_reorders_oldest_first_and_drops_reconnections(self):
        rows = [seat(8), seat(1,"connected"), seat(2)]
        for row in rows:
            row["station_binding"]["version"] = 1
        app = Mock(config={})
        app.stop.is_set.return_value = False
        app.registry.return_value = {"seats":rows}
        runtime = app.agent_access.runtimes
        runtime.side_effect = lambda:{row["actor_id"]:{"runtime":row["runtime"]} for row in rows}
        switch = app.office.switch
        switch.station_identities.return_value = switch.channels.return_value = {}
        switch.canvas_deliveries.return_value = {"deliveries":[], "as_of":1}
        with patch("station_recovery.NativeHostObserver"), patch("station_recovery.codex_executable"), \
                patch("project_board.observe"), patch("shared_office.project_folder"):
            recovery = StationRecovery(app)
            for when,state in ((20,"connected"), (60,"expired")):
                rows[1].update(connected=state=="connected",runtime=seat(1,state)["runtime"])
                recovery.next_sample = 0
                with patch("station_recovery.time.time",return_value=when):
                    recovery.check_stations()
            self.assertEqual(recovery.recycle_since, {"ext-seat-8":20,"ext-seat-2":20,"ext-seat-1":60})
            result = station_roster(rows,{"ext-seat-8","ext-seat-1"},65,recovery.recycle_since)
            self.assertEqual([s["seat"] for s in result["recycle_bin"]["stations"]],
                             ["ext-seat-8","ext-seat-1","ext-seat-2"])
            rows[0].update(connected=True,runtime=seat(8,"connected")["runtime"])
            recovery.next_sample = 0
            recovery.check_stations()
            self.assertNotIn("ext-seat-8",recovery.recycle_since)
            self.assertEqual(recovery.status(rows[0],rows[0]["runtime"])["state"],"deferred")
            self.assertEqual(recovery.status(rows[0],rows[2]["runtime"])["state"],"stale")
        app.office.send.assert_not_called()
        switch.last_station_probe.assert_not_called()
        app.management.assert_not_called()

    def test_explicit_end_and_reconnect_only(self):
        for state in ("expired","disconnected","closed","revoked","invalidated","offline"):
            self.assertTrue(waiting_for_review(seat(1,state)))
        for state in ("connected","unknown","stale","idle"):
            self.assertFalse(waiting_for_review(seat(1,state)))
        for flags in (dict(connected=True),dict(binding_invalid=True),
                      dict(presence=dict(source="native_host",state="running")),
                      dict(project="eyra-team"),dict(id="program:home"),dict(actor_id="team-eyra")):
            self.assertFalse(waiting_for_review({**seat(1),**flags}))

    def test_recycle_bin_uses_separate_pages_and_preserves_duty_protection(self):
        rows = [seat(i,"connected") for i in range(40)] + [seat(50+i) for i in range(42)]
        allowed = {row["id"] for row in rows[41:]}
        seen = {}
        for now in (0,300):
            result = station_roster(rows,allowed,now)
            self.assertEqual(result["total"],40)
            self.assertEqual(len(result["stations"]),32)
            self.assertFalse(any(s["reviewable"] for s in result["stations"]))
            pending = result["recycle_bin"]
            self.assertEqual(pending["total"],42)
            self.assertLessEqual(len(pending["stations"]),32)
            seen.update({s["seat"]:s["reviewable"] for s in pending["stations"]})
        self.assertEqual(len(seen),42)
        self.assertFalse(seen["ext-seat-50"])
        self.assertEqual({k for k,v in seen.items() if v},allowed)

    def test_current_canvas_and_lino_recycle_are_complementary(self):
        active,ended = seat(1,"connected"),seat(2)
        tasks = [dict(id="original",owner=ended["actor_id"],status="blocked")]
        registry = dict(seats=[active,ended],projects=[{"id":"os"}],governance=[],organizations=[])
        app = Mock(duty_roster=[],debug_instance="",config={},runtime_identity={"office_id":"fixture"},
                   lock=threading.RLock(),lino_steps=[])
        app.registry.return_value = registry
        app.agent_access.runtimes.side_effect = lambda:{
            s["actor_id"]:{"runtime":s["runtime"]} for s in registry["seats"]}
        app.watchdog.return_value = {}
        app.hub.client.canvas_work.return_value = tasks,[],{}
        app.station_recovery.status.return_value = None
        app.office.switch.canvas.return_value = []
        app.fixed_stations.overview.return_value = [
            dict(id="maintainer",actor=None,core=None),dict(id="center",assigned=None)]
        app.station_archive.index.return_value = [dict(seat=ended["id"],archive=None)]
        handler = Handler.__new__(Handler)
        handler.server = NS(app=app)
        with patch("main.station_projects"):
            canvas = handler.local_stations(overview=True)
            self.assertEqual([s["id"] for s in canvas["seats"]],[active["id"]])
            self.assertEqual(canvas["tasks"],tasks)
            self.assertEqual(len(handler.local_stations()["seats"]),2)
            roster = handler.lino_action({"action":"roster"})
            self.assertEqual(roster["recycle_bin"]["stations"],
                             [{"name":"worker","seat":ended["id"],"reviewable":True}])
            registry["seats"][1] = seat(2,"connected")
            self.assertEqual(len(handler.local_stations(overview=True)["seats"]),2)
            self.assertEqual(handler.lino_action({"action":"roster"})["recycle_bin"]["total"],0)
        app.management.assert_not_called()
        app.station_archive.review.assert_not_called()


if __name__ == "__main__":
    unittest.main()

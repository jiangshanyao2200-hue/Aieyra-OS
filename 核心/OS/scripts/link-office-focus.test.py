"""Read-only CLI views, including cross-version recovery and partial results."""
from contextlib import redirect_stderr
from copy import deepcopy
import importlib
from io import StringIO
import json
from pathlib import Path
import sys
from types import SimpleNamespace as NS
import unittest
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[1] / "Program/official/link/product"
sys.path[:0] = [str(ROOT / n) for n in ("office/service", "office/scripts", "runtime")]
cli = importlib.import_module("link-office")


def sample():
    claims = [dict(actor="member", key="SCOPE-4", paths=["src/a", "src/b"]),
              dict(actor="member", key="SCOPE-7", paths=["docs"])]
    grouped = dict(actor="member", refs=["SCOPE-4", "SCOPE-7"], paths=["src/a", "src/b", "docs"])
    board = dict(project="team", latest=42, unread=36, claims=claims, recovery={
        "mine": [grouped], "occupied": [], "more": True, "handed_off": [
            dict(key="BOARD-"+str(i), parent="SCOPE-"+str(i-1), actor="lead",
                 name="Lead", owner="other", owner_name="Other", paths=["test-"+str(i)])
            for i in (10, 12, 14, 16)]},
        followups=dict(pending_in=0, pending_out=0, incoming=[], outgoing=[], incoming_counts={}),
        plans=dict(items=[], pending=0, total=40, more=True, delivery={"blocked_tasks": 1,
                   "blocked_refs": ["TASK-job:1"], "conflict_count": 1, "conflicts": [{"ref":"SCOPE-4"}]}),
        build_queue={"state":"idle", "jobs":[], "last":{"seq":8, "result":"passed"}})
    return dict(project="team", self=dict(actor_id="member", connected=True, runtime_state="running",
                native_session_id="private", binding_version=2, reported_at=900), as_of=901,
                shared=board, station_inbox={"total":0}, attention=dict(unread=0, direct=0, mentions=0),
                agent_onboarding=dict(resumable_tasks=[], review_tasks=[], awaiting_self_check=[]))


def render(row, since=None):
    return cli.compact_command_output("status", deepcopy(row), args=NS(focus=True, since=since))


class Focus(unittest.TestCase):
    def test_exact_path_map_is_recovered_from_pre_upgrade_office_without_zipping(self):
        shared = cli.compact_shared_payload(sample()["shared"])
        mine = shared["mine"][0]
        self.assertEqual(mine["refs"], ["SCOPE-4", "SCOPE-7"])
        self.assertEqual(mine["scopes"], [{"key":"SCOPE-4", "paths":["src/a", "src/b"]},
                                         {"key":"SCOPE-7", "paths":["docs"]}])
        self.assertIn("docs", mine["paths"])
        self.assertTrue(shared["plans"]["more"])
        self.assertEqual(shared["plans"]["delivery"]["blocked_refs"], ["TASK-job:1"])
        self.assertEqual(shared["plans"]["delivery"]["conflict_count"], 1)

    def test_partial_group_never_discards_unmapped_paths(self):
        row = sample()
        row["shared"]["claims"].pop()
        self.assertIn("docs", render(row)["mine"][0]["paths"])

    def test_finished_scope_keeps_both_owners_and_original_reference(self):
        recovered = cli.compact_shared_payload(sample()["shared"], reopen=True)["recovery"]
        self.assertTrue(recovered["more"])
        self.assertEqual(recovered["handed_off_total"], 4)
        latest = recovered["handed_off_recent"][0]
        self.assertEqual((latest["key"], latest["parent"], latest["actor"], latest["owner"]),
                         ("BOARD-16", "SCOPE-15", "lead", "other"))

    def test_no_private_body_or_identity_and_no_false_classification(self):
        row = sample()
        row["attention"].update(unclassified_parts=1)
        row["user_requirements"] = {"items":[dict(id="q1", revision=2, pending=1, text="private")]}
        result = render(row)
        self.assertEqual(result["next"], "review_user_requirements")
        self.assertEqual(result["requirements"], [dict(id="q1", revision=2, pending=1)])
        self.assertNotIn("private", json.dumps(result))
        self.assertNotIn("native_session_id", result["self"])
        self.assertNotIn("paths", result["mine"][0])

    def test_repeat_drops_only_unchanged_data_without_claiming_completion(self):
        row = sample()
        row["attention"].update(unread=1, direct=1)
        row["station_inbox"] = {"total":1, "next_id":"A", "by_priority":{"urgent":1}}
        initial = render(row)
        row.update(as_of=905)
        row["self"]["reported_at"] = 903
        again = render(row, initial["cursor"])
        self.assertTrue(again["unchanged"])
        self.assertEqual((again["attention"]["unread"], again["next"]), (1, "read_station_inbox"))
        self.assertLess(len(json.dumps(again)), len(json.dumps(initial)))
        row["station_inbox"]["next_id"] = "B"
        self.assertNotIn("unchanged", render(row, initial["cursor"]))

    def test_scope_job_station_and_original_changes_invalidate_cursor(self):
        row = sample()
        row["attention"].update(unclassified_parts=1)
        row["user_requirements"] = {"items":[dict(id="q", pending=1, revision=3)]}
        first = render(row)["cursor"]
        for branch, key, value in [
            (row["shared"],"latest",43),(row["shared"]["claims"][1],"paths",["new"]),
            (row["self"],"binding_version",4),(row["self"],"runtime_state","stale"),
            (row["shared"]["build_queue"]["last"],"result","failed"),
            (row["user_requirements"]["items"][0],"revision",4)]:
            old = branch[key]
            branch[key] = value
            self.assertNotEqual(render(row,first)["cursor"], first, key)
            branch[key] = old

    def test_binding_review_is_not_an_inbox_or_permission_to_ack(self):
        row = sample()
        row["attention"]["followup_in"] = 1
        row["shared"]["followups"].update(incoming_counts=dict(binding_review=1), incoming=[
            dict(reference="DM-1", category="binding_review", challenge="private", body="private")])
        result = render(row)
        self.assertEqual(result["next"], "review_binding")
        self.assertNotIn("private", json.dumps(result))

    def test_incomplete_observations_are_not_cacheable(self):
        row = sample()
        for key, val in [("plans", {"available":False}), ("followups", None)]:
            trial = deepcopy(row)
            trial["shared"][key] = val
            result = render(trial)
            self.assertTrue(result["retry"])
            self.assertNotIn("cursor", result)
        row["shared"] = {"available":False, "retry":"sync"}
        self.assertIn("sync", render(row)["retry"])

    def test_focus_surfaces_unresolved_work_and_public_peer_changes(self):
        row = sample()
        row["related"] = [dict(actor_id="lead", name="Lead", connected=True, runtime_state="idle",
                              last_work_report={"summary":"private"})]
        focus = render(row)
        self.assertEqual(focus["next"], "review_blockers")
        self.assertNotIn("private", json.dumps(focus))
        self.assertTrue(focus["board"]["recent_from_first_page"])
        row["related"][0]["connected"] = False
        changed = render(row, focus["cursor"])
        self.assertNotEqual(focus["cursor"], changed["cursor"])
        row["shared"]["recovery"]["handed_off_recent"] = [{"key":"BOARD-70", "parent":"SCOPE-69"}]
        current = render(row, changed["cursor"])
        self.assertEqual(current["board"]["recent"][0]["parent"], "SCOPE-69")
        self.assertNotIn("recent_from_first_page", current["board"])

    def test_single_claim_keeps_state_without_a_second_copy_of_the_path(self):
        row = dict(actor="a", refs=["TASK-test"], paths=["code"], scopes=[
            dict(key="TASK-test", paths=["code"], status="blocked")])
        compact = cli._compact_claim(row)
        self.assertEqual(compact["status"], "blocked")
        self.assertNotIn("scopes", compact)
        self.assertEqual(compact["refs"], ["TASK-test"])

    def test_explicitly_offline_peer_never_promises_realtime_or_busy(self):
        other = dict(actor_id="p", connected=False, runtime_state="running",
                     communication="realtime", inbound="acknowledged")
        client = Mock()
        client.call.return_value = dict(stations=[other])
        outcome = cli.describe_delivery_expectation(NS(client=client), "p")
        self.assertFalse(outcome["busy"])
        self.assertEqual(outcome["expect_reply"], "offline_or_unknown")

    def test_archive_uses_live_binding_for_both_actions(self):
        station = Mock()
        station.require_live_binding.return_value = {"session_id":"fixture"}
        for flag, endpoint, field in [("--request-id", "archive", "request_id"),
                                      ("--verify-id", "verify-archive", "id")]:
            args = cli.command_parser().parse_args(["archive",flag,"ABC"])
            cli.station_archive(station, "current", args)
            station.require_live_binding.assert_called_with("current")
            station.client.call.assert_called_with("office/"+endpoint, {"session_id":"fixture",field:"ABC"})
        station.client.reset_mock()
        station.require_live_binding.side_effect = ValueError("expired")
        with self.assertRaises(ValueError):
            cli.station_archive(station, "expired", args)
        station.client.call.assert_not_called()

    def test_focus_reads_fresh_status_without_forwarding_a_local_cursor(self):
        args = cli.command_parser().parse_args(["status","--project","team","--focus","--since","focus-"+"b"*24])
        call = Mock(return_value={})
        cli.status(NS(client=NS(call=call)), args)
        call.assert_called_once_with("office/status",query={"project":"team"})
        with redirect_stderr(StringIO()), self.assertRaises(SystemExit):
            cli.command_parser().parse_args(["status","--full","--focus"])

    def test_full_and_direct_receipts_stay_in_their_original_modes(self):
        source = sample()
        self.assertEqual(cli.compact_command_output("status", deepcopy(source), full=True), source)
        receipt = {"native_session_id":"private","challenge":"only-for-this-receipt"}
        row = {**source, "receipt":receipt}
        single = cli.compact_command_output("inbox", row, args=NS(delivery_id="A"))
        self.assertEqual(single["receipt"],receipt)
        self.assertNotIn("shared",single)

    def test_turn_sync_counts_real_tasks_and_quotes_without_sending_ack(self):
        station=NS(p={"actor_id":"member","project":"team","host":"generic"},client=Mock())
        row=sample()
        row.update(tasks=[{"id":"one","status":"doing"},{"id":"two","status":"delivered"}],
                   user_requirements={"pending":2})
        with patch.object(cli,"status",return_value=row), \
             patch.object(cli,"inbox_mentions",return_value={"status":"available","items":[]}), \
             patch.object(cli,"build_agent_onboarding",return_value=row["agent_onboarding"]), \
             patch.object(cli,"project_share",return_value=row["shared"]):
            result=cli.turn_sync(station, NS(full=False), {}, "test")
        self.assertEqual(result["attention"]["tasks"],1)
        self.assertEqual(result["attention"]["unclassified_parts"],2)
        self.assertEqual(result["next"],"review_user_requirements")
        station.client.call.assert_not_called()


if __name__ == "__main__":
    unittest.main()


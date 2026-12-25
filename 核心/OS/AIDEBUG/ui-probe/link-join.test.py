"""Exercise the Windows Link entry paths using disposable offices and no native sessions."""
# AI-CHAIN: hub.replays -> link.channel | Project status and station receipt compatibility. | link | link.channel
import importlib
import json
import os
from pathlib import Path
import sys
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

product = Path(__file__).resolve().parents[2] / "Program/official/link/product"
sys.path[:0] = [str(product / suffix) for suffix in ("office/scripts", "office/service", "runtime")]
import local_hub
import paths

cli = importlib.import_module("link-office")


class LinkJoin(unittest.TestCase):
    def test_project_attention_uses_own_station(self):
        from station_mail import attention
        rows = [{"actor_id":"other","communication":"on_demand"},
                {"actor_id":"me","communication":"realtime"}]
        for own in ("me", rows[1]):
            result = attention({"self":own,"stations":rows,"station_inbox":{"total":1}},
                               {"status":"available","items":[{}]})
            self.assertEqual((result["communication"], result["unread"]), ("realtime", 2))
        self.assertEqual(attention({"self":"absent","stations":rows}, {})["communication"], "on_demand")

    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix="aieyra-link-join-")
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        self.project = self.root / "Aieyra OS"
        self.previous = self.root / "Aieyra OS 研发"
        office = self.project / "核心/OS/Program/official/link/product/office"
        office.mkdir(parents=True)
        (self.project / "AGENTS.md").write_text("# Test", encoding="utf-8")
        self.legacy = dict(id="os", name=self.previous.name, root=str(self.previous), source="AGENTS.md")
        for change in (patch.object(paths, "SOURCE_ROOT", office),
                       patch.dict(os.environ, AIEYRA_RESEARCH_LINK_PROJECT=str(self.project))):
            change.start()
            self.addCleanup(change.stop)

    def open_office(self, project=None, *, os_only=True):
        return local_hub.LocalClient(self.root, [project or self.legacy], os_only=os_only)

    def registered(self, office):
        return next(p for p in office.call("owner", "/v1/registry")["projects"] if p["id"] == "os")

    def test_rename_preserves_office_and_registers_once(self):
        self.previous.mkdir()
        first = self.open_office()
        self.assertEqual(self.registered(first)["root"], str(self.previous))
        self.previous.rmdir()
        reopened = self.open_office()
        self.assertEqual(first.office_id, reopened.office_id)
        current = self.registered(reopened)
        self.assertEqual((current["root"], current["name"], current["version"]),
                         (str(self.project), self.project.name, 2))
        self.assertEqual(self.registered(self.open_office()), current)

    def test_missing_registry_with_old_settings(self):
        current = self.registered(self.open_office())
        self.assertEqual((current["root"], current["version"]), (str(self.project), 1))

    def test_custom_registration_and_other_installations_are_untouched(self):
        other = self.root / "Other"
        with patch.dict(os.environ, AIEYRA_RESEARCH_LINK_PROJECT=str(other)):
            first = self.open_office()
            self.assertEqual(self.registered(first)["root"], str(self.previous))
        self.assertEqual(self.registered(self.open_office(os_only=False))["version"], 1)
        first.call("owner", "/v1/project-register",
                   {**self.legacy, "version": 1, "request_id": "custom", "root": str(other)})
        self.assertEqual(self.registered(self.open_office())["root"], str(other))

    def test_custom_project_name_is_preserved(self):
        office = self.open_office({**self.legacy, "name": "User project"})
        self.assertEqual(self.registered(office)["root"], str(self.previous))

    def test_owner_revision_is_not_reinterpreted_as_a_default(self):
        first = self.open_office(os_only=False)
        first.call("owner", "/v1/project-register",
                   {**self.legacy, "version": 1, "request_id": "confirmed-by-owner"})
        self.assertEqual(self.registered(self.open_office())["root"], str(self.previous))

    def test_old_station_follows_only_the_registered_installation_without_rewriting(self):
        profile = self.root / "station.json"
        config = self.root / "config.json"
        config.write_text("{}", encoding="utf-8")
        saved = json.dumps(dict(schema=1, host="generic", project="os", root=str(self.previous),
                                actor_id="test", seat_id="fixture", config_file=str(config)))
        profile.write_text(saved, encoding="utf-8")
        with patch.object(cli.station_cli.CLIENT, "AgentClient") as client:
            def register(root):
                client.return_value.call.return_value = {"projects": [{"id": "os", "root": str(root)}]}
            register(self.root)
            with self.assertRaisesRegex(cli.Error, "project_root_missing"):
                cli.station_cli.Station(profile)
            register(self.project)
            self.assertEqual(cli.station_cli.Station(profile).root, self.project)
            client.return_value.call.assert_called_with("office/guide")
        self.assertEqual(profile.read_text(encoding="utf-8"), saved)

    def test_desktop_codex_uses_current_home_and_respects_explicit_selection(self):
        selected = self.root / "packages/app-server-daemon/current/bin/codex.exe"
        selected.parent.mkdir(parents=True)
        selected.touch()
        explicit = self.root / "custom.exe"
        explicit.touch()
        with patch.dict(os.environ, CODEX_HOME=str(self.root)), patch.object(cli.shutil, "which", return_value=None):
            self.assertEqual(cli.codex_binary(None), str(selected))
            self.assertEqual(cli.codex_binary(str(explicit)), str(explicit))
            with self.assertRaisesRegex(cli.Error, "codex_executable_invalid"):
                cli.codex_binary("missing.exe")
            with patch.dict(os.environ, CODEX_HOME=str(self.project)):
                with self.assertRaisesRegex(cli.Error, "codex_executable_missing"):
                    cli.codex_binary(None)

    def test_rejoin_checks_existing_duty_without_writing_the_assignment_again(self):
        profile = self.root / "profile.json"
        profile.touch()
        args = SimpleNamespace(project="os", duty="maintainer", host="generic", native_session_id="test",
                               repair_adapter=False, name=None, engineer=None)
        guide = {"origin": "test", "projects": [{"id": "os", "root": str(self.project)}]}
        role = {"id": "maintainer", "assigned": "me", "version": 3}
        with patch.object(cli, "existing_profile", return_value=profile), \
                patch.object(cli, "get", return_value={"fixed_stations": [role]}), \
                patch.object(cli.station_cli, "Station") as make:
            station = make.return_value
            station.root, station.client.url = self.project, guide["origin"]
            station.p = dict(host="generic", project="os", actor_id="me")
            station.seat.return_value = {"station_binding": {"native_session_id": "test"}}
            station.ensure.return_value = {"status": "connected", "session_id": "session"}
            def join():
                cli.connect(args, {}, {"office_id": "test"}, guide)
            join()
            station.ensure.assert_called_once()
            station.client.call.assert_not_called()
            role["assigned"] = "other"
            with self.assertRaisesRegex(cli.Error, "center_assignment_conflict"):
                join()
            station.client.call.assert_not_called()
            role["assigned"] = None
            join()
            station.client.call.assert_called_once_with("office/center", {
                "duty": "maintainer", "action": "join", "version": 3,
                "request_id": "join-duty-maintainer-3", "session_id": "session",
            })


if __name__ == "__main__":
    unittest.main()

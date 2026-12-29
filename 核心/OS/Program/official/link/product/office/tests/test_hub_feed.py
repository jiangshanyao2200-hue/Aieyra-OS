import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "service"))
from os_agenda import POLICY, hub_projection, agenda
from service_common import Problem


class HubProjection(unittest.TestCase):
    def test_scope_activity_and_withdrawal(self):
        seat = dict(actor="one", name="开发", brief="本机简报", state="running", reported=True, connected=True,
                    agenda_title="核对官网")
        permission = dict(project="os", station="test", state="public", activity="editing")
        board = dict(project="os", agenda_policy=POLICY, co_creation_leader=None, events=["历史"],
                     stations=[seat], claims=[dict(actor="one", key="SCOPE-7", paths=["核心/OS/a.go"])])
        def read():
            board["development"] = agenda(board, {"one": permission}, include_local=True)
            return hub_projection(board)
        raw, tag = read()
        self.assertEqual(set(json.loads(raw)), {"project", "agenda_policy", "co_creation_leader", "development"})
        self.assertEqual(json.loads(raw)["development"][0]["brief"], "本机简报")
        board["events"].append("无关变化")
        self.assertEqual(read()[1], tag)
        permission["activity"] = "testing"
        self.assertNotEqual(read()[1], tag)
        permission["state"] = "decline"
        self.assertEqual(json.loads(read()[0])["development"], [])
        board["project"] = "other"
        with self.assertRaises(Problem):
            hub_projection(board)

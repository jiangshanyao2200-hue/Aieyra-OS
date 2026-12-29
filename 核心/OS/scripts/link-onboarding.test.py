"""No real account, message or checkpoint. Validate the installed agent CLI."""
from pathlib import Path
from types import SimpleNamespace as NS
from unittest.mock import Mock, patch
import importlib
import json
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1] / 'Program' / 'official' / 'link' / 'product'
sys.path[:0] = [str(ROOT / d) for d in ('office/service','office/scripts','runtime')]
cli = importlib.import_module('link-office')


class StationChoice(unittest.TestCase):
    def test_consent_survives_compact_join_and_resume(self):
        grant={"state":"pending","agent":"public","user":"pending"}
        for command in ("join","resume","agenda"):
            output=cli.compact_command_output(command,{"project":"os","recovery":{},"participation":grant})
            self.assertEqual(output["participation"],grant)


    def test_native_hosts_forward_their_own_invitation_on_start(self):
        adapter=importlib.import_module("agent-station")
        for host,event in (("claude","SessionStart"),("cursor","sessionStart")):
            station=adapter.Station.__new__(adapter.Station)
            station.p={"host":host}
            station.root=ROOT.resolve()
            station.state_dir=station.root
            station.ensure=Mock(return_value={"status":"connected"})
            note={"ask_user":True,"instruction":"本人在此会话询问"}
            station.client=NS(call=Mock(return_value={"participation":note}))
            identity={"session_id":"test-session","cwd":str(station.root)} if host=="claude" else {
                "conversation_id":"test-session","workspace_roots":[str(station.root)]}
            with patch.object(adapter,"atomic"):
                result,payload=station.hook(dict(identity,hook_event_name=event))
                self.assertEqual(result["participation"],note)
                self.assertIn(note["instruction"],json.dumps(payload,ensure_ascii=False))
                self.assertFalse(station.hook(dict(identity,hook_event_name=event,agent_id="ignored"))[1])
            station.client.call.assert_called_once_with("office/participation")


class AgentOnboarding(unittest.TestCase):
    def setUp(self):
        self.head = dict(version=2, binding_version=4, state='ready')
        self.task = dict(id='local', project='os', owner='w', assignee='w', status='doing',
                         title='sample', checkpoint=self.head)
        self.me = dict(actor_id='w', project='os', binding_version=4, transport='connected')
        self.view = dict(project='os', self=self.me, tasks=[self.task])
        self.read = Mock(return_value={'checkpoint':dict(self.head, task='local', actor='w',
                         next_step='Continue here', native_session_id='secret-native')})
        self.station = NS(p={'actor_id':'w','project':'os','host':'generic'},client=NS(call=self.read))

    def guide(self):
        return cli.build_agent_onboarding(self.station, self.view)

    def test_matching_checkpoint_only_once_and_never_disclose_native_id(self):
        self.view['tasks']=[dict(self.task,id='x',owner='unrelated'),self.task,self.task]
        guide=self.guide()
        self.read.assert_called_once_with('office/task-checkpoint',query={'task':'local'})
        self.assertEqual([t['task_id'] for t in guide['resumable_tasks']],['local'])
        self.assertIn('Continue here',guide['summary'])
        self.assertNotIn('secret-native',json.dumps(guide))

    def test_legacy_foreign_or_invalid_references_never_trigger_a_private_read(self):
        for fields in (dict(actor_id='other'),dict(binding_version=5),dict(binding_version=True),
                       dict(binding_invalid=True),dict(transport='revoked'),dict(transport='invalidated')):
            self.view['self']={**self.me,**fields}
            self.assertFalse(self.guide()['resumable_tasks'])
        self.view['self']=self.me
        for fields in (dict(project='outside'),dict(status='accepted'),dict(owner='other'),
                       dict(owner=None),dict(checkpoint={}),dict(checkpoint=dict(self.head,binding_invalid=True))):
            self.view['tasks']=[dict(self.task,**fields)]
            self.assertFalse(self.guide()['resumable_tasks'])
        self.read.assert_not_called()

    def test_changed_during_read_never_offers_the_old_step(self):
        for change in (dict(binding_version=1),dict(actor='elsewhere'),dict(task='elsewhere'),
                       dict(version=3),dict(state='paused'),dict(binding_invalid=True)):
            doc={**self.head,'next_step':'private-old-step',**change}
            self.read.return_value={'checkpoint':doc}
            guide=self.guide()
            self.assertFalse(guide['resumable_tasks'])
            self.assertNotIn('private-old-step',json.dumps(guide))
        self.read.side_effect=OSError('offline')
        self.assertEqual(cli._onboarding_action(self.guide()),'review_handoff')

    def test_delivered_needs_self_check_paused_needs_review(self):
        self.head['state']='paused'
        self.assertEqual(cli._onboarding_action(self.guide()),'review_handoff')
        self.view['tasks']=[]
        self.view['awaiting_self_report']=[dict(self.task,status='delivered')]
        self.assertEqual(cli._onboarding_action(self.guide()),'verify_delivery')
        self.read.assert_not_called()

    def test_mixed_status_and_large_lists_use_a_bounded_read(self):
        self.view['tasks']=[self.task]+[dict(self.task,id='n'+str(i)) for i in range(128)]
        self.assertEqual(cli._onboarding_action(self.guide()),'continue_task')
        self.read.assert_called_once()

    def test_turn_sync_retains_own_invitation_with_compact_board(self):
        grant={"ask_user":True,"message":"本人询问"}
        with patch.object(cli,"status",return_value=self.view), patch.object(cli,"project_share",
                return_value={"participation":grant}), patch.object(cli,"inbox_mentions",return_value={"items":[]}):
            reply=cli.turn_sync(self.station,NS(task="local",full=False),{},"unused")
            final=cli.compact_command_output("turn-sync",reply)
            self.assertEqual(final["participation"],grant)

    def test_explicit_turn_sync_reuses_the_authorized_read_without_acknowledging(self):
        args=NS(task='local',full=False)
        with patch.object(cli,'status',return_value=self.view), \
             patch.object(cli,'project_share',return_value={'available':False}), \
             patch.object(cli,'inbox_mentions',return_value={'items':[]}):
            result=cli.turn_sync(self.station,args,{},'unused')
        self.read.assert_called_once_with('office/task-checkpoint',query={'task':'local'})
        self.assertEqual(result['next'],'continue_task')
        self.assertEqual(result['checkpoint']['version'],2)


    def turn(self,tid='local'):
        with patch.object(cli,'status',return_value=self.view), \
             patch.object(cli,'project_share',return_value={'available':False}), \
             patch.object(cli,'inbox_mentions',return_value={'items':[]}):
            return cli.turn_sync(self.station,NS(task=tid,full=False),{},'unused')

    def test_conflicting_public_rows_never_open_a_private_checkpoint(self):
        for conflict in [dict(owner='other'),dict(status='accepted'),dict(checkpoint=dict(self.head,version=3))]:
            other=dict(self.task,**conflict)
            for rows in ([self.task,other],[other,self.task]):
                self.view['tasks']=rows
                out=self.turn()
                self.assertNotIn('checkpoint',out)
                self.assertFalse(out['agent_onboarding']['resumable_tasks'])
        self.read.assert_not_called()

    def test_task_parameter_does_not_reveal_rebound_or_unrelated_progress(self):
        for field in [dict(owner='other'),dict(assignee='other'),dict(project='other'),
                      dict(checkpoint=dict(self.head,binding_version=2)),dict(binding_invalid=True)]:
            self.view['tasks']=[dict(self.task,**field)]
            out=self.turn()
            self.assertNotIn('checkpoint',out)
            self.assertNotIn('Continue here',json.dumps(out))
        self.read.assert_not_called()

    def test_explicit_task_is_prioritized_and_pause_is_read_only(self):
        self.view['tasks']=[dict(self.task,id='extra'),self.task]
        result=self.turn()
        self.assertEqual(result['checkpoint']['task'],'local')
        self.read.assert_called_once_with('office/task-checkpoint',query={'task':'local'})
        self.read.reset_mock()
        self.view['tasks']=[self.task]
        self.head['state']='paused'
        self.read.return_value['checkpoint'].update(state='paused')
        out=self.turn()
        self.assertEqual(out['next'],'review_handoff')
        self.assertEqual(out['checkpoint']['state'],'paused')
        self.read.assert_called_once_with('office/task-checkpoint',query={'task':'local'})


if __name__=='__main__':
    unittest.main()

"""Exercise station timers and the local delivery service offline."""
from contextlib import nullcontext
import importlib
import json
import os
from pathlib import Path
import sqlite3
import sys
from tempfile import TemporaryDirectory
import threading
from types import SimpleNamespace as NS
import unittest
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[1] / "Program" / "official" / "link" / "product"
sys.path[:0] = [str(ROOT / name) for name in ("office/service", "office/scripts", "runtime")]
from agent_access import AgentAccess, AgentError
from office_extensions import OfficeExtensions, Problem
from office_wait import OfficeWait
from shared_office import awareness, station_activity, work_status, public_presence, project_folder
from project_board import roster
from station_channel import channel_status, station_runtime
from local_switch import LocalSwitch
import station_flow
client = importlib.import_module("agent-client")
adapter = importlib.import_module("agent-adapter")
station = importlib.import_module("agent-station")
cli = importlib.import_module("link-office")


class OfficeStatus(unittest.TestCase):
    def test_shared_folders_are_compatible_across_windows_interpreters(self):
        with TemporaryDirectory() as root:
            for name in ('con','lpt2','com3','CON','../old','name.'):
                self.assertTrue(project_folder(Path(root),name).name.startswith('~'))
            self.assertEqual(project_folder(Path(root),'os').name,'os')

    def test_expiry_is_not_an_explicit_disconnect(self):
        with TemporaryDirectory() as path:
            marker = Path(path) / "test.active"
            marker.touch()
            start = marker.stat().st_mtime
            for generic, duration, idle, cancelled, expect in (
                (True, 900, 300, False, 'activity_expired'),
                (True, 45, 300, False, 'maximum_duration'),
                (True, 900, 300, True, 'cancelled'),
                (False, 900, 300, False, 'activity_expired')
            ):
                elapsed = [0]
                calls = []

                def wait(delta):
                    elapsed[0] += delta
                    return cancelled

                def exchange(route, value=None):
                    calls.append(route)
                    if route.startswith('sessions/'):
                        return {'session': {'state': 'connected', 'lease_until': 45}}
                    if route == 'heartbeat':
                        self.assertNotIn('runtime_state', value)
                    return {}

                clock = NS(time=lambda: start + elapsed[0], monotonic=lambda: elapsed[0])
                with patch.object(client, 'time', clock):
                    result = client.keep_lease(NS(call=exchange), 'station-test', marker, duration, idle,
                                              NS(is_set=lambda: False, wait=wait), expire_on_timeout=generic)
                self.assertEqual(result['reason'], expect)
                self.assertEqual('disconnect' in calls, cancelled or not generic)
                self.assertFalse(result['reconnected'])

    def test_report_activity_does_not_revive_a_closed_or_unrelated_session(self):
        with TemporaryDirectory() as path:
            sid = "station-me"
            marker = Path(path) / (sid + ".active")
            runtime = {"status": "connected", "session_id": sid}
            seat = NS(p={"host": "generic"}, state_dir=Path(path), state=lambda: runtime,
                      start_lease=Mock(), client=NS(call=Mock()))
            seat.note_work_report = lambda i: station.Station.note_work_report(seat, i)

            def send(replay=False):
                seat.client.call.return_value = {"session":{"id":sid,"state":"connected","observed":180},
                                                "replayed":replay}
                return adapter.report_work(seat, sid, "idle", "收工", None, "report")
            send()
            self.assertFalse(marker.exists())
            marker.touch()
            os.utime(marker, (1000,1000))
            send(True)
            self.assertEqual(marker.stat().st_mtime, 1000)
            for name, value in (("session_id", "station-other"), ("status", "closed")):
                old=runtime[name]
                runtime[name]=value
                send()
                runtime[name]=old
            seat.start_lease.assert_not_called()
            send()
            seat.start_lease.assert_called_once()
            self.assertGreater(marker.stat().st_mtime, 1000)
            seat.start_lease.side_effect=OSError('test')
            self.assertIn('renewal_warning', send())

    def test_later_checkpoint_does_not_freeze_the_join_idle_badge(self):
        db=sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.row_factory=sqlite3.Row
        db.executescript("""
            CREATE TABLE tasks(id TEXT, status TEXT);
            INSERT INTO tasks VALUES('job','doing');
            CREATE TABLE station_task_activity(session TEXT,event TEXT,seq INT,task TEXT,summary TEXT,at REAL);
            INSERT INTO station_task_activity VALUES('one','checkpoint/job/8',1,'job','resume',1001.1);
            CREATE TABLE task_checkpoints(task TEXT, version INTEGER, document TEXT);
            INSERT INTO task_checkpoints VALUES('job',8,'{"state":"ready"}');
        """)
        switch = NS(db=lambda: db)
        def observe(state, report=None, transport='connected'):
            rt = dict(thread_id='bridge:one', last_reported_state=state, runtime_reported_at=1000,
                      bound=True, session_state=transport, work_report=report)
            LocalSwitch.overlay_task_activity(switch, {'actor':{'runtime':rt}})
            return channel_status(rt,1002)['state']
        self.assertEqual(observe('idle'),'deferred')
        self.assertEqual(observe('idle',transport='disconnected'),'offline')
        self.assertEqual(observe('idle',{'at':1002,'summary':'done'}),'idle')
        db.execute("UPDATE task_checkpoints SET document=json_set(document,'$.state','paused')")
        db.commit()
        self.assertEqual(observe('running'),'paused')
        db.execute("UPDATE tasks SET status='accepted'")
        db.commit()
        self.assertEqual(observe('idle'),'idle')

    def test_same_turn_progress_does_not_replace_the_heartbeat_or_extend_it(self):
        db=sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.row_factory=sqlite3.Row
        db.executescript("""
            CREATE TABLE tasks(id TEXT, status TEXT);
            INSERT INTO tasks VALUES('job','doing');
            CREATE TABLE station_task_activity(session TEXT,event TEXT,seq INT,task TEXT,summary TEXT,at REAL);
            INSERT INTO station_task_activity VALUES('one','checkpoint/job/8',1,'job','next',1015);
            CREATE TABLE task_checkpoints(task TEXT, version INTEGER, document TEXT);
            INSERT INTO task_checkpoints VALUES('job',8,'{"state":"ready"}');
        """)
        switch=NS(db=lambda:db)
        def observe(t,task='job',at=1000,session='connected'):
            rt=dict(thread_id='bridge:one',last_reported_state='running',runtime_reported_at=1000,
                    bound=session=='connected',session_state=session,
                    work_report={'task':task,'at':at,'summary':'actual','expected_until':2600})
            LocalSwitch.overlay_task_activity(switch,{'actor':{'runtime':rt}})
            return rt,channel_status(rt,t)
        rt,state=observe(1016)
        self.assertEqual(state['state'],'running')
        self.assertEqual(state['expected_until'],2600)
        self.assertEqual(rt['work_report']['summary'],'actual')
        self.assertEqual(rt['work_report']['at'],1000)
        self.assertEqual(observe(1181)[1]['state'],'deferred')
        self.assertEqual(observe(1181,session='expired')[1].get('expected_until'),2600)
        for task,at in (('other',1000),('job',995),(None,1000)):
            state=observe(1016,task,at)[1]
            self.assertEqual(state['state'],'deferred')
            self.assertNotIn('expected_until',state)
        db.execute("UPDATE task_checkpoints SET document=json_set(document,'$.state','paused')")
        db.commit()
        self.assertEqual(observe(1016)[1]['state'],'paused')

    def test_pending_self_check_can_be_paused_without_reviving_an_accepted_task(self):
        db=sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.row_factory=sqlite3.Row
        db.executescript("""
            CREATE TABLE tasks(id TEXT, status TEXT);
            INSERT INTO tasks VALUES('job','delivered');
            CREATE TABLE station_task_activity(session TEXT,event TEXT,seq INT,task TEXT,summary TEXT,at REAL);
            INSERT INTO station_task_activity VALUES('one','checkpoint/job/9',1,'job','private blocker',1030);
            CREATE TABLE task_checkpoints(task TEXT, version INTEGER, document TEXT);
            INSERT INTO task_checkpoints VALUES('job',9,'{"state":"paused"}');
        """)
        switch=NS(db=lambda:db)
        def read():
            rt=dict(thread_id='bridge:one',last_reported_state='idle',runtime_reported_at=1000,
                    bound=True,session_state='connected')
            LocalSwitch.overlay_task_activity(switch,{'actor':{'runtime':rt}})
            self.assertNotIn('work_report',rt)
            return channel_status(rt,1040)['state']
        self.assertEqual(read(),'paused')
        db.execute("UPDATE task_checkpoints SET document=json_set(document,'$.state','blocked')")
        db.commit()
        self.assertEqual(read(),'paused')
        db.execute("UPDATE tasks SET status='accepted'")
        db.commit()
        self.assertEqual(read(),'idle')

    def test_only_an_active_turn_can_publish_a_deadline(self):
        for state in ('offline','idle','waiting_user','paused','stale','running','deferred'):
            for transport in ('connected','expired','disconnected','revoked','invalidated','closed'):
                work=dict(work_report_current=False,last_work_report={'at':10,'summary':'sample','expected_until':510})
                seat={'runtime_state':state,'transport':transport,'expected_until':510,'reported_at':10}
                out=station_activity(work,[],seat)
                eligible=state in ('running','deferred') and transport in ('connected','expired')
                self.assertEqual(out['expected_until'],510 if eligible else None)
                self.assertEqual(out['last_work_report'].get('expected_until'),510 if eligible else None)
                self.assertIsNone(public_presence(dict(seat,binding_invalid=True))['expected_until'])
        self.assertIsNone(public_presence(dict(seat,transport='connected',expected_until=15000))['expected_until'])
        self.assertIsNone(public_presence(dict(seat,transport='connected',expected_until=9))['expected_until'])

    def test_resume_projects_only_the_owners_binding_revision_and_rejects_retired_fallback(self):
        from shared_office import ProjectContext
        db=sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.row_factory=sqlite3.Row
        db.executescript("""
          CREATE TABLE actors(id TEXT,revoked INT);
          CREATE TABLE tasks(id TEXT,project TEXT,status TEXT,assignee TEXT,owner TEXT,scope TEXT,write_paths TEXT,
            lease_until REAL,title TEXT,acceptance TEXT,version INT,completion TEXT,updated REAL);
          CREATE TABLE task_verifiers(task TEXT,actor TEXT,finished INT);
          INSERT INTO tasks VALUES('job','os','doing','me','me','a','[]',0,'test','',5,NULL,100);
          CREATE TABLE task_checkpoints(task TEXT,version INT,actor TEXT,document TEXT,updated REAL);
          INSERT INTO task_checkpoints VALUES('job',1,'me','{"state":"ready","binding_version":6}',100);
          INSERT INTO task_checkpoints VALUES('job',2,'me','{"state":"paused","binding_version":7,"native_session_id":"hidden-id","blocker":"secret-text"}',110);
        """)
        p={'id':'os','root':'sandbox'}
        with TemporaryDirectory() as path:
            switch=NS(inbox=Mock(return_value=([],0,{})))
            ctx=NS(db=lambda:db,app=NS(fixed_stations=NS(for_agent=lambda *_:[]),
                   office=NS(shared_root=Path(path),switch=switch)),requirements=lambda *_a,**_kw:{},
                   consensus=lambda _:[],project=lambda *_:(None,p))
            me={'actor_id':'me','project':'os'}
            seat=dict(me,name='test',id='desk',membership_state='active',connected=True,
                      station_binding={'native_session_id':'current','version':8})
            job=dict(db.execute('SELECT * FROM tasks').fetchone())
            job.update(write_paths=[],depends_on=[],quote_count=0,creator='lead')
            canvas={'tasks':[job],'seats':[seat],'fixed_stations':[],'governance':[],'contacts':[]}
            def view():return ProjectContext.status(ctx,canvas,me,{'project':'os'})
            status=view()
            self.assertEqual(status['self']['binding_version'],8)
            self.assertEqual(status['tasks'][0]['checkpoint'],dict(version=2,updated=110,state='paused',binding_version=7))
            self.assertNotIn('hidden-id',json.dumps(status))
            self.assertNotIn('secret-text',json.dumps(status))
            self.assertEqual(status['tasks'][0]['owner'],'me')
            self.assertNotIn('permission',status['tasks'][0])
            self.assertTrue(ProjectContext.status(ctx,canvas,me,{'project':'os','since':status['cursor']})['unchanged'])
            seat['station_binding']['version']=9
            self.assertEqual(ProjectContext.status(ctx,canvas,me,{'since':status['cursor']})['self']['binding_version'],9)
            # Another worker's checkpoint is unverified, even if revision numbers happen to coincide.
            db.execute("UPDATE task_checkpoints SET actor='retired'")
            db.commit()
            invalid=view()['tasks'][0]['checkpoint']
            self.assertTrue(invalid['binding_invalid'])
            self.assertNotIn('binding_version',invalid)
            db.execute("UPDATE task_checkpoints SET actor='me',document=json_set(document,'$.binding_version','9')")
            db.commit()
            self.assertTrue(view()['tasks'][0]['checkpoint']['binding_invalid'])
            db.execute("UPDATE task_checkpoints SET document=json_set(document,'$.binding_version',9)")
            db.commit()
            job['status']='delivered'
            waiting=view()
            self.assertEqual(waiting['tasks'],[])
            self.assertEqual(waiting['awaiting_self_report'][0]['checkpoint']['binding_version'],9)
            self.assertNotIn('checkpoint',job)
            job['status']='doing'
            # An organization overview cannot pick up a peer's checkpoint when listing the domain.
            canvas.update(projects=[p],organizations=[dict(id='org',name='example',core_actor='me',domains=[{'project':'os'}])])
            canvas['tasks'].append(dict(job,id='peer',assignee='peer',owner='peer'))
            db.execute("INSERT INTO tasks SELECT 'peer',project,status,'peer','peer','unrelated','[]',lease_until,title,acceptance,version,completion,updated FROM tasks WHERE id='job'")
            db.execute("INSERT INTO task_checkpoints VALUES('peer',4,'peer',?,111)",(json.dumps(dict(state='blocked')),))
            db.commit()
            group=ProjectContext.status(ctx,canvas,me,{'project':'org'})
            self.assertEqual(group['self']['binding_version'],9)
            self.assertEqual(group['tasks'][0]['checkpoint']['binding_version'],9)
            self.assertNotIn('checkpoint',group['tasks'][1])
            self.assertNotIn('checkpoint',job)
            canvas.pop('organizations')
            canvas['tasks'].pop()
            db.execute("UPDATE task_checkpoints SET document=json_remove(document,'$.binding_version')")
            db.commit()
            self.assertNotIn('binding_version',view()['tasks'][0]['checkpoint'])
            me['project']=seat['project']='external'
            seat['membership_state']='removed'
            switch.inbox.reset_mock()
            self.assertIsNone(view()['self'])
            switch.inbox.assert_not_called()

    def test_old_runtime_cannot_follow_a_seat_or_window_change(self):
        seat = {'id':'match', 'station_binding':{'native_session_id':'new'}}
        old = {'seat_id':'match', 'native_session_id':'private', 'work_report':{'summary':'private'}}
        self.assertEqual(station_runtime(seat,old),({},True))
        self.assertEqual(station_runtime(seat,{}),({},False))
        new = {**old, 'native_session_id':'new'}
        self.assertEqual(station_runtime(seat,new),(new, False))
        self.assertEqual(station_runtime(dict(seat,id='other'),new),({},True))
        row, = roster([dict(actor_id='s',name='demo',runtime_state='running',work_report_current=True,
                            connected=True,binding_invalid=True,last_work_report=old['work_report'])])
        self.assertTrue(row['binding_invalid'])
        self.assertEqual((row['reported'],row['connected'],row['state']),(False,False,'stale'))
        self.assertNotIn('private',json.dumps(row))

    def test_multiple_tickets_and_an_unrelated_report_do_not_cross_project_boundaries(self):
        peer = dict(actor_id='s',name='demo',runtime_state='running',work_report_current=True,connected=True)
        claims = [{'actor':'s','task':'one'}, {'actor':'s','task':'two'}, {'actor':'other','task':'private'}]
        def view(task):
            row, = roster([{**peer,'last_work_report':{'task':task,'summary':'note-'+task}}],claims)
            return row
        for task in ('one','two'):
            row = view(task)
            self.assertEqual((row['reported_task'],row['brief']),(task,'note-'+task))
            self.assertNotIn('other_assignment',row)
        for task in ('hidden','private'):
            row = view(task)
            self.assertNotIn(task,json.dumps(row))
            self.assertNotIn('brief',row)
            self.assertTrue(row['other_assignment'])
            self.assertFalse(row['reported'])
        self.assertNotIn('other_assignment',view(''))

    def test_deadline_is_visible_during_the_turn_and_does_not_prove_execution(self):
        rt = dict(bound=True,session_state='connected',runtime_reported_at=1000,last_reported_state='running',
                  work_report={'at':1000,'summary':'验收','expected_until':3100})
        for age, expected in ((0,'running'),(180,'running'),(181,'deferred'),(1400,'deferred')):
            probe = channel_status(rt,1000+age)
            self.assertEqual(probe['state'],expected)
            self.assertEqual(probe.get('expected_until'),3100)
        self.assertNotIn('expected_until',channel_status(rt,3100))
        for change in (dict(runtime_reported_at=2000), dict(last_reported_state='idle'),
                       dict(session_state='disconnected'),dict(session_state='revoked'),
                       dict(task_activity={'at':1600,'checkpoint':'paused'}),
                       dict(work_report={'at':1000,'expected_until':15401})):
            self.assertNotIn('expected_until',channel_status({**rt, **change},2010))

    def test_project_board_never_labels_an_expired_inbox_with_an_open_ticket_as_current_idle(self):
        with TemporaryDirectory() as root:
            folder = Path(root)
            (folder/'os'/'handoffs').mkdir(parents=True)
            who = dict(actor_id='helper',project='os')
            seat = dict(**who, id='s',name='演练',membership_state='active',connected=False,
                        channel={'receive_mode':'turn_end'}, presence={'source':'station_channel','state':'idle'},
                        runtime={'session_state':'expired','runtime_reported_at':1000,
                                 'work_report':{'at':1000,'summary':'historical only'}})
            task = dict(project='os',owner='helper',assignee='helper',status='doing')
            canvas = dict(seats=[seat],governance=[],contacts=[],tasks=[task])
            def inspect_station():
                row, = awareness(canvas,who,folder)['stations']
                view, = roster([row])
                self.assertNotIn('historical only',json.dumps(view))
                self.assertEqual((view['reported'],view['transport']),(False,'expired'))
                return view['state'],row.get('last_observed_state')
            self.assertEqual(inspect_station(),('deferred','idle'))
            task['project']='other'
            self.assertEqual(inspect_station(),('idle',None))
            task.update(project='os',status='completed')
            self.assertEqual(inspect_station(),('idle',None))

    def test_expired_idle_only_becomes_pending_for_an_unfinished_inbox_ticket(self):
        seat = dict(channel={'receive_mode':'turn_end'}, connected=False,
                    presence={'state':'idle'}, runtime={'session_state':'expired'})
        work = work_status(seat, 5500)
        for status, expected in (('accepted','idle'), ('planned','idle'), ('doing','deferred'),
                                 ('blocked','deferred'), ('completed','idle')):
            row = station_activity(work, [{'status':status}], seat)
            self.assertEqual(row['runtime_state'],expected)
            self.assertFalse(row['work_report_current'])
            self.assertEqual(row.get('last_observed_state'),'idle' if expected=='deferred' else None)
        native = dict(seat, channel=None)
        self.assertEqual(public_presence(native,in_progress=True)['runtime_state'],'idle')
        for mode in ('paused','waiting_user'):
            seat['presence']['state'] = mode
            self.assertEqual(public_presence(seat,in_progress=True)['runtime_state'],mode)

    def test_project_and_leader_receive_the_same_public_state(self):
        for state, transport, age, seen, busy in (
            ('idle', 'expired', 501, 'deferred', False),
            ('idle', 'connected', 5, 'idle', False),
            ('paused', 'connected', 5, 'paused', False),
            ('running', 'connected', 10, 'running', True),
            ('running', 'connected', 181, 'deferred', False),
            ('running', 'expired', 350, 'deferred', False),
            ('running', 'disconnected', 10, 'offline', False),
        ):
            runtime = dict(last_reported_state=state, session_state=transport, bound=transport=='connected',
                           runtime_reported_at=1000, native_session_id='private',
                           work_report={'at':1000, 'summary':'复核', 'request_id':'private'})
            seat = dict(runtime=runtime, presence=channel_status(runtime, 1000+age),
                        connected=runtime['bound'], channel={'receive_mode':'turn_end'})
            work = work_status(seat, 1000+age)
            self.assertEqual(work['work_report_current'], busy)
            direct = station_activity(work,[{'status':'doing'}],seat)
            flat = station_activity({**work, **public_presence(seat, in_progress=True),
                                     'channel':seat['channel']},[{'status':'doing'}])
            self.assertEqual(direct, flat)
            self.assertNotIn('private',json.dumps(flat))
            self.assertEqual(flat['transport'], transport)
            compact = cli._compact_station_row(flat)
            self.assertEqual((compact['runtime_state'],compact['busy']),(seen,busy))


class Inbox(unittest.TestCase):
    def setUp(self):
        self.tmp=TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        db=self.db=sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.row_factory=sqlite3.Row
        db.executescript("""
            CREATE TABLE agent_sessions(id TEXT,actor_id TEXT,seat_id TEXT,credential_id TEXT,
                state TEXT,observed REAL,seat_epoch INTEGER,lease_until REAL);
            INSERT INTO agent_sessions VALUES('s','worker','desk','c','expired',15,3,0);
            CREATE TABLE agent_credentials(id TEXT,actor_id TEXT,project TEXT,revoked INTEGER);
            INSERT INTO agent_credentials VALUES('c','worker','os',0);
            CREATE TABLE agent_station_bindings(actor_id TEXT,seat_id TEXT,native_session_id TEXT,
                version INTEGER,updated REAL);
            INSERT INTO agent_station_bindings VALUES('worker','desk','window',2,10);
            CREATE TABLE agent_session_native(session_id TEXT,native_session_id TEXT);
            INSERT INTO agent_session_native VALUES('s','window');
        """)
        access=AgentAccess.__new__(AgentAccess)
        access.store=NS(db=lambda: db)
        access.canvas_office=None
        access.binding=lambda actor: None
        self.seat=dict(id='desk',epoch=3,actor_id='worker',project='os',membership_state='active',ownership='external',
                       desired_state='registered',station_binding=dict(native_session_id='window',version=2))
        self.office=o=OfficeExtensions.__new__(OfficeExtensions)
        o.waiters=OfficeWait()
        o.root=Path(self.tmp.name)
        (o.root/'deliveries').mkdir()
        o.app=NS(local_link=True,foreground_only=False,agent_access=access,registry=lambda:{'seats':[self.seat]})
        o.lock=threading.RLock()
        self.mode='turn_end'
        o.switch=NS(channel=lambda *a:{'receive_mode':self.mode} if self.mode else None,
                    codex_mailbox=lambda *a:False, index_delivery=Mock())
        o.module=lambda actor: None
        o.invoke=Mock(side_effect=AssertionError('must not activate any window'))

    def send(self, request='dispatch', probe=False, **fields):
        return self.office.send({'project':'os','actor_id':'chief'}, {'native_session_id':'other','version':1},
                                dict({'target':'worker','request_id':request,'body':'fixture'}, **fields), probe)

    def test_deferred_mail_once_without_receipt_or_wakeup(self):
        for mode in ('turn_end','manual'):
            self.mode=mode
            receipt=self.send(mode, priority='urgent')
            self.assertEqual(receipt['state'],'awaiting_read')
            self.assertEqual(receipt['delivery_mode'],'station_inbox')
            self.assertFalse(receipt.get('acknowledged'))
            self.assertEqual(receipt['id'],self.send(mode,priority='urgent')['id'])
        self.assertEqual(self.office.switch.index_delivery.call_count,2)
        self.assertEqual(len(list((self.office.root/'deliveries').glob('*.json'))),2)
        with self.assertRaises(Problem):
            self.send('manual', body='different', priority='urgent')
        self.office.invoke.assert_not_called()

    def test_waiter_hint_targets_the_recipient_once_without_starting_a_window(self):
        waiters=self.office.waiters
        with patch.object(waiters,'notify',wraps=waiters.notify) as notify:
            first=self.send(priority='urgent')
            retry=self.send(priority='urgent')
            self.assertEqual(first['id'],retry['id'])
            notify.assert_called_once_with('worker')
        self.office.invoke.assert_not_called()

    def test_expiration_does_not_allow_probes_or_wrong_channels(self):
        for mode in ('send_only',None,'realtime'):
            self.mode=mode
            with self.assertRaises(Problem):
                self.send()
        self.mode='turn_end'
        with self.assertRaises(Problem):
            self.send(probe=True)
        with self.assertRaises(Problem):
            self.send(priority='silent')
        self.office.switch.index_delivery.assert_not_called()

    def test_refuse_handoff_explicit_exit_revocation_and_changed_projects(self):
        for sql in ("UPDATE agent_sessions SET state='disconnected'", "UPDATE agent_sessions SET state='closed'",
                    "UPDATE agent_credentials SET revoked=1", "UPDATE agent_station_bindings SET version=3",
                    "UPDATE agent_station_bindings SET updated=25", "UPDATE agent_station_bindings SET native_session_id='other'",
                    "UPDATE agent_sessions SET seat_epoch=2", "UPDATE agent_sessions SET seat_id='old'",
                    "INSERT INTO agent_sessions VALUES('other','worker','desk','c','disconnected',30,3,0)"):
            with self.subTest(sql=sql), patch.object(self.office.app.agent_access.store, "db",
                                  return_value=nullcontext(self.db)):
                self.db.execute(sql)
                with self.assertRaises(Problem):
                    self.send()
                self.db.rollback()
        for k,v in [('project','aieyra-ui'), ('membership_state','removed'), ('desired_state','retired'),
                    ('ownership','managed')]:
            old=self.seat[k]
            self.seat[k]=v
            with self.assertRaises(Problem):
                self.send()
            self.seat[k]=old
        self.office.switch.index_delivery.assert_not_called()


class CodexLease(unittest.TestCase):
    """Real transport and office state machines, no network, host or persistent user data."""
    def setUp(self):
        tmp=TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root=Path(tmp.name)
        control=self.db=sqlite3.connect(':memory:')
        hub=sqlite3.connect(':memory:')
        for db in (control,hub):
            db.row_factory=sqlite3.Row
            self.addCleanup(db.close)
        control.execute("CREATE TABLE deliveries(id TEXT,target_thread_id TEXT,state TEXT)")
        hub.executescript("""
            CREATE TABLE messages(id TEXT,created REAL,seq INTEGER,sender TEXT,project TEXT,mentions TEXT);
            CREATE TABLE receipts(message_id TEXT,actor_id TEXT,read_at REAL);
            CREATE TABLE tasks(id TEXT,status TEXT,assignee TEXT);
        """)
        app=NS(local_link=False,foreground_only=False,duty_roster=False,store=NS(db=lambda:control,event=Mock()),
               hub=NS(client=NS(store=NS(db=lambda:hub))))
        access=self.access=app.agent_access=AgentAccess(app)
        app.local_link=True
        def registry():
            bindings={r['actor_id']:dict(r) for r in control.execute('SELECT * FROM agent_station_bindings')}
            return {'seats':[dict(id='seat-'+a,actor_id=a,name=a,project='os',epoch=3,ownership='external',
                    membership_state='active',desired_state='registered',station_binding=bindings.get(a))
                    for a in ('sender','worker')]}
        app.registry=registry
        def remote(actor,route,body=None):
            if route=='registry':
                return registry()
            if route=='status':
                return {'actor':{'id':actor,'role':'agent'}}
            self.assertEqual(route,'heartbeat')
            return {}
        access.remote=remote
        o=self.office=app.office=OfficeExtensions(app,self.root)
        for folder in ('deliveries','verified'):
            (o.root/folder).mkdir(parents=True,exist_ok=True)
        o.module=lambda actor:None
        o.invoke=Mock(return_value={'accepted':True})
        self.sender=self.join('sender')
        self.worker=self.join('worker')

    def join(self,actor):
        peer=dict(actor_id=actor,id='c-'+actor,identity=actor,name=actor,project='os')
        self.db.execute('INSERT INTO agent_credentials VALUES(?,?,?,?,?,?,0,0)',(peer['id'],actor,actor,actor,actor,'os'))
        self.db.commit()
        def call(route,value=None,query=None):
            try:
                if route=='seats':
                    return self.access.seats(peer)
                if route.startswith('sessions/'):
                    return {'session':self.access.session(peer,route[9:],False)}
                if route=='inbox':
                    return {'deliveries':[]}
                if route=='memory':
                    return {'memory':{'project':'os','version':0,'sha256':None},'missing_sections':[]}
                if route.startswith('office/'):
                    return self.office.agent(peer,route[7:],value)
                return self.access.mutate(peer,route,value)
            except AgentError as error:
                raise station.Error(error.code,error.status) from None
        st=station.Station.__new__(station.Station)
        st.p=dict(host='codex',actor_id=actor,seat_id='seat-'+actor,project='os',lease=False)
        st.state_dir=self.root/actor
        st.state_file=st.state_dir/'connection.json'
        st.client=NS(call=call)
        st._lease_helpers={}
        st.memory_probe=lambda **kw:{'memory':{'version':1}}
        st.ensure('native-'+actor,coordination_read=False)
        return st

    def test_requirement_receipt_uses_current_session_when_no_session_id_was_sent(self):
        from email.message import Message
        from io import BytesIO
        from main import Handler
        from shared_office import ProjectContext, store_quote, track_quote

        app=self.office.app
        original=app.registry
        app.registry=lambda:{**original(),'projects':[{'id':'os'}]}
        app.project_context=ProjectContext(app)
        app.wake_workers=Mock()
        peer=dict(actor_id='worker',id='c-worker',identity='worker',project='os')
        with app.hub.client.store.db() as db:
            db.executescript("""
                CREATE TABLE actors(id TEXT, revoked INTEGER);
                CREATE TABLE seats(id TEXT, actor_id TEXT);
                INSERT INTO actors VALUES ('worker',0);
                INSERT INTO seats VALUES ('seat-worker','worker');
            """)
            store_quote(db,dict(id='quote-case',project='os',message_ref='m1',text='原文保留'),'test','m1')
            track_quote(db,'quote-case','worker','原文保留')
        view={'user_requirements':app.project_context.requirements('seat-worker')}
        request=cli.station_mail.classify_requirement(view,'quote-case',1,1,'receipt','验收通过')
        def submit(value):
            handler=object.__new__(Handler)
            handler.server=NS(app=app)
            handler.path='/api/agent/v1/office/requirement-review'
            handler.guard=Mock()
            handler.agent_guard=Mock(return_value=peer)
            handler.send=Mock()
            data=json.dumps(value).encode()
            handler.headers=Message()
            handler.headers['Content-Type']='application/json'
            handler.headers['Content-Length']=str(len(data))
            handler.rfile=BytesIO(data)
            handler.do_POST()
            return handler.send.call_args.args
        expected=(200,dict(id='quote-case',revision=2,pending=0))
        self.assertEqual(submit(request),expected)
        explicit={**request,'session_id':self.worker.state()['session_id']}
        self.assertEqual(submit(explicit),expected)
        saved=app.project_context.requirements('seat-worker')['items'][0]
        self.assertEqual(saved['text'],'原文保留')
        self.assertEqual(saved['parts'][0]['state'],'done')

    def worker_call(self,route,**body):
        return self.worker.client.call('office/'+route,dict(session_id=self.worker.state()['session_id'],**body))

    def expire(self,verified=False):
        if verified:
            self.office.module=lambda actor:{'host':'codex','revision':'v1'} if actor=='worker' else None
        self.worker_call('self-test',host='codex')
        if verified:
            self.worker_call('ack',**self.office.invoke.call_args.args[2]['receipt'])
            self.office.invoke.reset_mock()
        self.db.execute("UPDATE agent_sessions SET lease_until=0 WHERE actor_id='worker' AND state='connected'")
        self.db.commit()
        self.assertEqual(self.worker.seat()['transport_state'],'expired')

    def send(self,priority='urgent'):
        return cli.station_mail.send(self.sender,'native-sender','worker','message','dispatch',priority=priority)

    def resume(self,thread='native-worker',communication=True):
        with patch.dict(os.environ,{'CODEX_THREAD_ID':thread}):
            return cli.station_mail.resume_expired(self.worker,'native-worker',communication=communication)

    def project_fixture(self):
        native = "native-worker"
        self.enterContext(patch.dict(os.environ, {"CODEX_THREAD_ID": native}))
        view = dict(self="worker", project="os", shared_folder=str(self.root),
                    stations=[dict(name="worker", actor_id="worker")], tasks=[])
        self.enterContext(patch.object(cli, "shared_view", return_value=view))
        worker = self.worker
        worker.p["lease"] = True
        worker.start_lease = Mock()
        marker = worker.state_dir / (worker.state()["session_id"] + ".active")
        os.utime(marker, (1000, 1000))
        return worker, native, marker

    def test_committed_work_refreshes_contact_once_without_new_runtime(self):
        worker, native, marker = self.project_fixture()
        before = self.access.runtimes()["worker"]["runtime"]["runtime_reported_at"]
        args = NS(native_session_id=native, request_id="claim", paths=["test/file.py"], brief="领取")
        claim = cli.project_share(worker, args, {}, "begin")
        self.assertTrue(claim["acquired"])
        self.assertGreater(marker.stat().st_mtime, 1000)
        os.utime(marker, (1000, 1000))
        self.assertTrue(cli.project_share(worker, args, {}, "begin")["replayed"])
        args.request_id = "conflict"
        self.assertEqual(cli.project_share(worker, args, {}, "begin")["error"], "board_scope_conflict")
        self.assertEqual(marker.stat().st_mtime, 1000)
        worker.start_lease.assert_called_once()
        finish = NS(native_session_id=native, request_id="release", ref=claim["event"]["seq"], brief="交接")
        with patch.object(worker, "start_lease", side_effect=OSError("helper")):
            receipt = cli.project_share(worker, finish, {}, "finish")
        self.assertEqual(receipt["renewal_warning"], "local_activity_refresh_failed")
        self.assertTrue(cli.project_share(worker, finish, {}, "finish")["replayed"])
        self.assertEqual(self.access.runtimes()["worker"]["runtime"]["runtime_reported_at"], before)

    def test_only_new_plan_save_refreshes_contact(self):
        worker, native, marker = self.project_fixture()
        call = worker.client.call
        def route(path, *args, **kwargs):
            if path == "office/quotes":
                return dict(project="os", quotes=[dict(id="q", text="测试")])
            return call(path, *args, **kwargs)
        worker.client.call = route
        plan = NS(project="os", operation="save", version=0, key="lease", title="联络",
                  work="核查", criteria="复现", next="验证", change="新增", request_id="plan",
                  global_change=False, quote=["q"])
        self.assertFalse(cli.station_plan(worker, plan, {}, native)["replayed"])
        self.assertGreater(marker.stat().st_mtime, 1000)
        os.utime(marker, (1000, 1000))
        self.assertTrue(cli.station_plan(worker, plan, {}, native)["replayed"])
        cli.station_plan(worker, NS(project="os", operation="list"), {}, native)
        worker.start_lease.assert_called_once()
        self.assertEqual(marker.stat().st_mtime, 1000)

    def test_expired_owner_write_resumes_but_never_reports_an_idle_turn(self):
        self.expire()
        worker, native, marker = self.project_fixture()
        with self.assertRaises(station.Error):
            cli.station_plan(worker, NS(project="os", operation="list"), {}, native)
        args = NS(native_session_id=native, request_id="share", brief="进展")
        with patch.dict(os.environ, {"CODEX_THREAD_ID": "other"}), self.assertRaises(station.Error):
            cli.project_share(worker, args, {}, "share")
        self.assertIsNone(worker.seat()["session_id"])
        with patch.object(worker.client, "call", wraps=worker.client.call) as calls:
            receipt = cli.project_share(worker, args, {}, "share")
        self.assertTrue(receipt["resumed_after_expiry"])
        self.assertEqual(receipt["event"]["actor"], "worker")
        self.assertEqual(marker.stat().st_mtime, 1000)
        events = [c.args[1] for c in calls.call_args_list if c.args[0] == "heartbeat"]
        self.assertEqual(len(events), 1)
        self.assertNotIn("runtime_state", events[0])

    def test_expired_replay_checks_in_once_without_refreshing_work(self):
        worker, native, _ = self.project_fixture()
        args = NS(native_session_id=native, request_id="first", brief="进展")
        first = cli.project_share(worker, args, {}, "share")
        self.expire()
        worker.start_lease.reset_mock()
        replay = cli.project_share(worker, args, {}, "share")
        self.assertTrue(replay["resumed_after_expiry"])
        self.assertTrue(replay["replayed"])
        self.assertEqual(replay["event"]["key"], first["event"]["key"])
        worker.start_lease.assert_called_once()
        self.assertIsNone(self.access.runtimes()["worker"]["runtime"]["runtime_reported_at"])

    def test_delayed_receipt_does_not_extend_another_window_or_session(self):
        worker, native, marker = self.project_fixture()
        sid = worker.state()["session_id"]
        for other, session, thread in (("other", sid, native), (native, "station-old", native),
                                       ("other", sid, "other")):
            with patch.dict(os.environ, {"CODEX_THREAD_ID": thread}):
                cli.project_receipt(worker, other, session, False, {"replayed": False})
        cli.project_receipt(worker, native, sid, False, {})
        with patch.object(worker, "state", return_value={**worker.state(), "finish": {"status": "pending"}}):
            cli.project_receipt(worker, native, sid, False, {"replayed": False})
        worker.start_lease.assert_not_called()
        self.assertEqual(marker.stat().st_mtime, 1000)


    def test_send_and_batch_ack_extend_contact_only_on_first_commit(self):
        worker, native, marker = self.project_fixture()
        before = self.access.runtimes()["worker"]["runtime"]["runtime_reported_at"]
        session = self.sender.state()["session_id"]
        self.sender.client.call("office/self-test", dict(session_id=session, host="codex"))
        self.worker_call("self-test", host="codex")

        def send():
            return cli.station_mail.send(worker, native, "sender", "sent", "outgoing", priority="normal")

        self.assertIs(send()["replayed"], False)
        self.assertGreater(marker.stat().st_mtime, 1000)
        os.utime(marker, (1000, 1000))
        self.assertIs(send()["replayed"], True)
        self.assertEqual(marker.stat().st_mtime, 1000)
        receipts = []
        for key in ("one", "two"):
            sent = cli.station_mail.send(self.sender, "native-sender", "worker", key, key, priority="normal")
            packet = self.worker_call("receive", native_session_id=native, id=sent["id"])
            receipts.append(packet["receipt"])
        worker.start_lease.assert_called_once()
        args = NS(native_session_id=native, ack_mention=None, delivery_id=None, read_next=None, ack_file=self.root / "acks.json")
        args.ack_file.write_text(json.dumps([*receipts, receipts[0]]), encoding="utf8")
        deliveries = cli.inbox(worker, args, {})["deliveries"]
        self.assertEqual([item["replayed"] for item in deliveries], [False, False, True])
        self.assertEqual(worker.start_lease.call_count, 3)
        self.assertGreater(marker.stat().st_mtime, 1000)
        os.utime(marker, (1000, 1000))
        self.assertTrue(all(item["replayed"] for item in cli.inbox(worker, args, {})["deliveries"]))
        self.assertEqual(marker.stat().st_mtime, 1000)
        self.assertEqual(self.access.runtimes()["worker"]["runtime"]["runtime_reported_at"], before)

    def test_delivery_does_not_credit_legacy_incomplete_or_unrelated_receipts(self):
        worker, native, marker = self.project_fixture()
        sid = worker.state()["session_id"]
        body = dict(session_id=sid, id="letter")
        received = dict(state="acknowledged", source="sender", target="worker", id="letter", replayed=False)
        with patch.object(worker.client, "call") as call:
            for changes in ({"id":"other"}, {"target":"different"}, {"source":"worker"},
                            {"state":"presented"}, {"replayed":True}, {"error":"not_saved"}, None):
                row = {**received, **(changes or {})}
                if changes is None:
                    row.pop("replayed")
                    row["replay_allowed"] = False
                call.return_value = row
                cli.station_mail.delivery(worker, native, "office/ack", body)
            self.assertEqual(marker.stat().st_mtime, 1000)
            worker.start_lease.assert_not_called()
            worker.start_lease.side_effect = OSError("helper")
            call.return_value = received
            call.reset_mock()
            result = cli.station_mail.delivery(worker, native, "office/ack", body)
            self.assertEqual(result["renewal_warning"], "local_activity_refresh_failed")
            call.assert_called_once()

    def test_owner_only_read_original_and_sign(self):
        self.expire()
        sent=self.send()
        self.assertEqual((sent['state'],sent['delivery_mode']),('awaiting_read','station_inbox'))
        self.office.invoke.assert_not_called()
        self.assertEqual(self.send()['id'],sent['id'])
        self.assertFalse(self.resume(communication=False))
        self.assertFalse(self.resume('other'))
        self.assertTrue(self.resume())
        packet=self.worker_call('receive',native_session_id='native-worker',id=sent['id'])
        self.assertEqual(packet['body'],'message')
        ack=self.worker_call('ack',**packet['receipt'])
        self.assertEqual((ack['id'],ack['state']),(sent['id'],'acknowledged'))

    def test_verified_window_has_one_chance_then_retains_original(self):
        self.expire(verified=True)
        sent=self.send()
        self.assertEqual(sent['state'],'accepted')
        self.assertEqual(self.send()['id'],sent['id'])
        self.office.switch.recover_unread(sent['created']+601)
        retry=self.send()
        self.assertEqual((retry['id'],retry['state'],retry['reason']),(sent['id'],'awaiting_read','receipt_expired'))
        self.office.invoke.assert_called_once()

    def test_failed_window_falls_back(self):
        self.expire(verified=True)
        self.office.invoke.return_value={'accepted':False}
        self.assertEqual(self.send()['state'],'awaiting_read')
        self.office.invoke.assert_called_once()

    def test_normal_priority_stays_in_inbox(self):
        self.expire(verified=True)
        self.assertEqual(self.send('normal')['delivery_mode'],'station_inbox')
        self.office.invoke.assert_not_called()

    def test_owner_may_ack_real_window_after_natural_expiry(self):
        self.expire(verified=True)
        sent=self.send()
        receipt=self.office.invoke.call_args.args[2]['receipt']
        self.assertTrue(self.resume())
        self.worker_call('ack',**receipt)
        self.assertEqual(self.send()['state'],'acknowledged')
        self.office.invoke.assert_called_once()

    def test_changed_window_revision_requires_another_receipt(self):
        self.expire(verified=True)
        self.office.module=lambda actor:{'host':'codex','revision':'v2'}
        self.assertEqual(self.send()['delivery_mode'],'station_inbox')
        self.office.invoke.assert_not_called()

    def test_watch_observing_expiry_can_resume_only_its_own_session(self):
        self.expire()
        self.worker.client.task_dispatch_config=None
        self.worker.p.update(max_seconds=60,idle_seconds=60,native_probe_grace_seconds=30)
        with patch.object(station.CLIENT,'keep_lease',return_value={'reason':'activity_expired'}) as keep:
            self.worker.watch(self.worker.state()['session_id'])
        self.assertTrue(keep.call_args.kwargs['expire_on_timeout'])
        self.assertEqual(self.worker.state()['status'],'closed')
        self.assertTrue(self.resume())

    def test_finish_after_expiry_stops_both_resume_and_mail(self):
        self.expire(verified=True)
        outcome=self.worker.finish('native-worker')
        self.assertEqual(outcome['communication_state'],'disconnected')
        self.assertEqual(self.worker.seat()['transport_state'],'disconnected')
        self.assertFalse(self.resume())
        with self.assertRaises(Problem):
            self.send()
        self.office.invoke.assert_not_called()

    def test_resume_rechecks_the_original_expired_transport_in_the_write_transaction(self):
        self.expire()
        old=self.worker.state()
        original=self.worker.client.call
        def change(route,value=None,query=None):
            if route=='connect':
                self.db.execute("UPDATE agent_sessions SET state='disconnected' WHERE id=?", (old['session_id'],))
                self.db.commit()
            return original(route,value,query)
        self.worker.client.call=change
        with self.assertRaises(station.Error) as error:
            self.resume()
        self.assertEqual(error.exception.code,'station_resume_source_changed')
        self.assertEqual(self.worker.state(),old)
        self.assertIsNone(self.worker.seat()['session_id'])

    def reject_old_office_resume(self):
        self.expire()
        old=self.worker.state()
        attempts=[]
        original=self.worker.client.call
        def legacy(route,value=None,query=None):
            if route=='connect':
                attempts.append(value)
                if 'resume_from' in value:
                    raise station.Error('invalid_agent_fields',400)
            return original(route,value,query)
        with patch.object(self.worker.client,'call',side_effect=legacy):
            with self.assertRaises(station.Error) as error:
                self.resume()
        self.assertEqual(error.exception.code,'office_upgrade_required_for_guarded_resume')
        self.assertEqual(len(attempts),1)
        self.assertEqual(self.worker.state(),old)
        self.assertIsNone(self.worker.seat()['session_id'])
        return legacy,attempts

    def test_pre_upgrade_rejection_is_not_replayed_and_keeps_owner_resume_possible(self):
        self.reject_old_office_resume()
        self.assertTrue(self.resume())

    def test_legacy_office_can_still_accept_an_explicit_owner_join(self):
        legacy,attempts=self.reject_old_office_resume()
        with patch.object(self.worker.client,'call',side_effect=legacy):
            result=self.worker.ensure('native-worker',coordination_read=False)
        self.assertEqual(result['status'],'connected')
        self.assertEqual(len(attempts),2)
        self.assertNotIn('resume_from',attempts[1])

    def followups(self,actor,binding):
        actors=('worker','sender')
        result={'stations':[{'actor':a} for a in actors]}
        view={'self':actor,'stations':[{'actor_id':a} for a in actors]}
        station_flow.summarize(self.office.switch.db,view,result,binding=binding)
        if actor=='owner':
            self.assertNotIn('followups',result)
            return
        personal=result['followups']
        self.assertEqual(sum(personal['incoming_counts'].values()),personal['pending_in'])
        self.assertNotIn('native-worker',json.dumps(personal))
        self.assertNotIn('binding_version',json.dumps(personal))
        self.assertNotIn('challenge',json.dumps(personal))
        self.assertEqual(cli.compact_shared_payload(result)['followups'],
                         {k:v for k,v in personal.items() if k!='recent_updates'})
        return personal

    def test_historical_followups_are_distinct_from_window_and_inbox_without_transferring_access(self):
        self.expire(verified=True)
        binding=self.worker.seat()['station_binding']
        normal=self.send('normal')
        urgent=cli.station_mail.send(self.sender,'native-sender','worker','second','window')
        actual=self.followups('worker',binding)
        self.assertEqual(actual['incoming_counts'],dict(inbox=1,window_pending=1,binding_review=0,
                         mention=0,read_action=0,unconfirmed=0))
        self.assertEqual({r['reference']:r['category'] for r in actual['incoming']},
                         {'DM-'+normal['id']:'inbox','DM-'+urgent['id']:'window_pending'})
        self.assertEqual(self.followups('worker',None)['incoming_counts']['unconfirmed'],2)
        self.assertEqual(self.followups('worker',dict(binding,version=2))['incoming_counts']['binding_review'],2)
        self.assertEqual(self.followups('worker',dict(binding,native_session_id='new'))['incoming_counts']['binding_review'],2)
        self.followups('owner',None)
        sent=self.followups('sender',self.sender.seat()['station_binding'])
        self.assertEqual(sent['pending_out'],2)
        self.assertFalse(any('category' in r for r in sent['outgoing']))
        self.office.switch.recover_unread(urgent['created']+601)
        self.assertEqual(self.followups('worker',binding)['incoming_counts']['inbox'],2)
        receipt=self.office.receive('worker',binding,normal['id'])['receipt']
        after=self.access.owner_handoff(dict(request_id='handoff',actor_id='worker',native_session_id='new',
                expected_version=binding['version'],reason='fixture'))['station_binding']
        self.assertEqual(self.office.receive('worker',after,None)['total'],0)
        personal=self.followups('worker',after)
        self.assertEqual(personal['incoming_counts']['binding_review'],2)
        self.assertTrue(all(r['state']=='inbox' and r['category']=='binding_review' for r in personal['incoming']))
        with self.assertRaises(Problem):
            self.office.receive('worker',after,normal['id'])
        with self.assertRaises(Problem):
            self.office.ack('worker',after,receipt)

    def test_mentions_and_read_requests_count_all_items_without_resetting_the_ledger(self):
        store=self.office.switch.db
        binding=self.worker.seat()['station_binding']
        with store() as db:
            db.executemany("INSERT INTO messages VALUES(?,?,?,'sender','coordination','[\"worker\"]')",
                           [(str(i),i,i) for i in range(1,24)])
            db.execute("INSERT INTO receipts VALUES('1','worker',30)")
        station_flow.advance(store,'sender','MSG-1','request')
        station_flow.advance(store,'worker','MSG-1','take')
        personal=self.followups('worker',binding)
        self.assertEqual(len(personal['incoming']),20)
        self.assertEqual(personal['incoming_counts']['mention'],22)
        self.assertEqual(personal['incoming_counts']['read_action'],1)
        self.assertEqual(personal['incoming'][0]['category'],'read_action')
        self.assertEqual(personal['incoming'][0]['state'],'taken')
        self.assertEqual(personal['incoming'][1]['category'],'mention')
        station_flow.advance(store,'worker','MSG-1','complete','done')
        self.assertEqual(self.followups('worker',binding)['pending_in'],22)


if __name__ == '__main__':
    unittest.main(verbosity=2)

"""AIDEBUG receipts feed observations, never automatic supervision."""
import hashlib
import json
from pathlib import Path
from contextlib import closing
import tempfile
import unittest
from unittest.mock import patch
from cli import STREAMS, _scene_expected_checks, curate_replay_examples, ingest_receipts, ingest_replays
from atlas import connect


class ReceiptTests(unittest.TestCase):
    def test_scene_counts_use_distinct_owned_checks_not_every_check_of_a_shared_chain(self):
        network = {
            'edges': [
                {'scenes': ['foundation', 'eyra'], 'checks': ['foundation.thought', 'eyra.chat', 'eyra.tools']},
                {'scenes': ['foundation'], 'checks': ['foundation.thought', 'other.unrelated']},
            ],
            'nodes': [
                {'checkIds': ['foundation.thought', 'foundation.color', 'foundation.dialog', 'foundation.hover']},
                {'checks': ['eyra.chat', 'standalone.entry', 'map.bindings', 'edition.integrity']},
            ],
        }
        with tempfile.TemporaryDirectory() as tmp:
            local = Path(tmp) / 'local'
            local.mkdir()
            (local.parent / 'network.json').write_text(json.dumps(network), encoding='utf-8')
            with patch('cli.__file__', str(local / 'cli.py')):
                self.assertEqual(_scene_expected_checks(), {'foundation': 4, 'eyra': 2, 'standalone': 1})

    def test_only_sealed_assertions_are_eligible_and_legacy_rows_are_not_relabelled(self):
        with tempfile.TemporaryDirectory() as tmp, closing(connect(Path(tmp)/'state', Path(tmp))) as db:
            root = Path(tmp)

            def replay(name, passed, status, *, sealed=True, first=None):
                folder = root / 'runs' / name
                folder.mkdir(parents=True)
                trace = name.encode('utf-8')
                (folder / 'trace.jsonl').write_bytes(trace)
                case = {'scene': 'foundation', 'firstBreak': first,
                        'checks': [{'id': 'foundation.color', 'status': status}]}
                raw = json.dumps({'passed': passed, 'binarySHA256': 'a' * 64,
                                  'traceSHA256': hashlib.sha256(trace).hexdigest(),
                                  'report': {'replays': [case]}}).encode('utf-8')
                (folder / 'observation.json').write_bytes(raw)
                if sealed:
                    (folder / 'identity.json').write_text(json.dumps({
                        'schema': 'aieyra.hub.evidence/1', 'frozen': True, 'scene': 'foundation',
                        'binarySHA': 'a' * 64, 'build': {'build_id': 'b' * 32},
                        'receiptSHA': hashlib.sha256(raw).hexdigest(), 'probeExit': 0 if passed else 1,
                        'finished': '2026-12-04T08:02:00Z',
                    }), encoding='utf-8')
                return 'replay-' + hashlib.sha256(raw).hexdigest()

            good = replay('ok', True, 'pass')
            failure = replay('fail', False, 'fail', first='foundation.color')
            blocked = replay('blocked', False, 'blocked', first='foundation.color')
            replay('unsealed', True, 'pass', sealed=False)
            replay('unsealed-failure', False, 'fail', sealed=False, first='foundation.color')
            replay('wrong-break', False, 'fail', first='foundation.hover')
            replay('interrupted', False, 'pass')
            replay('na', True, 'na')
            with patch('cli._scene_expected_checks', return_value={'foundation': 1}):
                self.assertEqual(ingest_replays(db, root)['added'], 8)
            observations = db.execute('select id, payload, quality from sc_observations').fetchall()
            self.assertEqual({r['id'] for r in observations if r['quality'] == 1}, {good, failure})
            self.assertEqual(next(json.loads(r['payload'])['status'] for r in observations if r['id'] == blocked), 'blocked')
            with db:
                for flag in (True, False):
                    db.execute('insert into sc_observations values(?,?,?,?,?,?,?,?)',
                               ('old-' + str(flag), 'aidebug-replay', 'aidebug', 10.0, 'c' * 32,
                                '{"status":"fail"}', json.dumps({'sealed': flag}), 1.0))
            self.assertEqual(curate_replay_examples(db)['examplesCreated'], 2)
            self.assertEqual(curate_replay_examples(db, refresh=True)['examplesUpdated'], 2)
            targets = {r['observation_id']: json.loads(r['target'])['state']
                       for r in db.execute('select observation_id, target from sc_examples')}
            self.assertEqual(targets, {good: 'nominal', failure: 'degraded'})
            self.assertEqual(db.execute('select count(*) from sc_observations').fetchone()[0], 10)
            self.assertEqual(db.execute('select count(*) from sc_training_runs').fetchone()[0], 0)

    def test_import_is_attributed_private_and_repeatable(self):
        with tempfile.TemporaryDirectory() as tmp, closing(connect(Path(tmp)/'state', Path(tmp))) as db:
            root = Path(tmp)
            def write(folder, name, run):
                path = root / folder / (name+'.json')
                path.parent.mkdir(exist_ok=True)
                path.write_text(json.dumps(run), encoding='utf-8')
            def receipt(stream, status, steps):
                return {'online':True, 'scenario':stream, 'build':{'build_id':'b'*32},
                        'observedAt':'2026-12-04T08:02:00Z','report':{'source':STREAMS[stream][2],
                        'status':status,'input':'synthetic-dom-events','steps':steps,'reason':'PRIVATE',
                        'performance':{'frameCount':25,'maxFrameMs':-1,'text':'PRIVATE'}}}
            walk = receipt('walks','pass',[{'pass':True,'text':'PRIVATE'}])
            walk['report']['restored'] = True
            hub = receipt('hub-profile','fail',[{'pass':False}])
            hub['report']['restored'] = False
            lab = receipt('contact-lab','pass',[{'pass':True}])
            write('walks','walk',walk)
            write('contact-lab','lab',lab)
            write('hub-profile','hub',hub)
            write('walks','wrong-dir',hub)
            write('walks','false-success',{**walk,'report':{**walk['report'],'restored':False}})
            write('contact-lab','unknown-input',{**lab,'report':{**lab['report'],'input':'unknown'}})
            write('contact-lab','bad','PRIVATE')
            r=ingest_receipts(db,root,STREAMS)
            self.assertEqual((r['added'],r['skipped'],r['examplesCreated']),(3,4,0))
            self.assertEqual(ingest_receipts(db,root,STREAMS)['added'],0)
            self.assertEqual(db.execute('select count(*) from sc_examples').fetchone()[0],0)
            rows=db.execute('select kind,payload,provenance from sc_observations').fetchall()
            self.assertNotIn('PRIVATE',str([tuple(row) for row in rows]))
            for kind,payload,provenance in rows:
                origin=json.loads(provenance)
                self.assertEqual(kind,STREAMS[origin['scenario']][1])
                self.assertEqual(origin['attribution'],'receipt')
                metrics=json.loads(payload)
                self.assertNotIn('maxFrameMs',metrics)
                self.assertEqual(metrics['status'],'fail' if kind=='hub-profile' else 'pass')
                self.assertEqual(metrics.get('restored'),{'desktop-walk':True,'hub-profile':False}.get(kind))

    def test_ingest_replays_counts_dict_and_list_capture_files(self):
        with tempfile.TemporaryDirectory() as tmp, closing(connect(Path(tmp)/'state', Path(tmp))) as db:
            root = Path(tmp)
            runs = root / 'runs'

            def write_replay(name, files_value):
                folder = runs / name
                folder.mkdir(parents=True, exist_ok=True)
                trace_bytes = json.dumps({'run': name}).encode('utf-8')
                (folder / 'trace.jsonl').write_bytes(trace_bytes)
                obs = {
                    'passed': True,
                    'binarySHA256': 'a' * 64,
                    'traceSHA256': hashlib.sha256(trace_bytes).hexdigest(),
                    'files': files_value,
                    'report': {
                        'steps': [{'op': 'check', 'ok': True}],
                        'actions': [],
                        'panels': [],
                        'replays': [{'scene': 'foundation', 'checks': [{'id': 'foundation.boot', 'durationMs': 12}]}],
                    },
                }
                (folder / 'observation.json').write_text(json.dumps(obs), encoding='utf-8')

            write_replay('run-dict', {'home': 'home.png', 'after': 'after.png', 'blank': '   ', 'missing': None})
            write_replay('run-list', ['a.png', 'b.png', 'c.png', ''])
            write_replay('run-invalid', 'not-a-container')

            res = ingest_replays(db, root)
            self.assertEqual((res['seen'], res['added'], res['skipped']), (3, 3, 0))
            counts = sorted(
                json.loads(payload)['capture_count']
                for (payload,) in db.execute("select payload from sc_observations where kind='aidebug-replay'").fetchall()
            )
            self.assertEqual(counts, [0, 2, 3])

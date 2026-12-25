"""AIDEBUG receipts feed observations, never automatic supervision."""
import json
from pathlib import Path
from contextlib import closing
import tempfile
import unittest
from cli import STREAMS, ingest_receipts
from atlas import connect


class ReceiptTests(unittest.TestCase):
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

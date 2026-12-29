// Offline fixtures only. No production profile, registry, desktop or credentials.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {collect,digest} from './learning-evidence.mjs';
import {outcome,timing,scores,calibration,partition,controls,evaluate} from './learning-cases.mjs';

const cutoff=Date.parse('2026-12-20T16:54:00Z');
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'learning-cases-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const run=path.join(root,'AIDEBUG','runs','2026-12-20T16-54-27.056Z-topbar-ABC123');
 fs.mkdirSync(run,{recursive:true});
 const pointer=path.join(root,'final-topbar-dir.txt');
 fs.writeFileSync(pointer,run);
 const trace='{"private":"NEVER_EXPORT"}\n',traceFile=path.join(run,'trace.jsonl');
 fs.writeFileSync(traceFile,trace);
 const raw=JSON.stringify({passed:false,binarySHA256:'a'.repeat(64),traceSHA256:digest(trace),report:{
  passed:false,replays:[{scene:'topbar',checks:[{id:'topbar.scale-drag',status:'fail',durationMs:500,
   value:{shot:'NEVER_EXPORT'},detail:JSON.stringify({native:{hits:{gap:1,usage:1,close:1},now:1.25,
    evidence:{boxes:[['model-name',584,48,'auto','visible','0']]}},measured:{gap:{hit:true,x:617.42}}})+'\nNEVER_EXPORT'}]}]}});
 const observation=path.join(run,'observation.json');
 fs.writeFileSync(observation,raw);
 const meta={schema:'aieyra.hub.evidence/1',scene:'topbar',runtime:'a'.repeat(64),scenario:'b'.repeat(64),
  binarySHA:'a'.repeat(64),receiptSHA:digest(raw),build:{build_id:'b'.repeat(32),built_at:'2026-12-20T16:54:10Z'},
  frozen:true,probeExit:1,finished:'2026-12-20T16:59:00Z'};
 const save=fields=>fs.writeFileSync(path.join(run,'identity.json'),JSON.stringify({...meta,...fields}));
 save({});
 return {root,run,pointer,save,observation,traceFile};
}

test('integrity joins observation, trace and binary without exporting private fields',t=>{
 const f=fixture(t);
 const one=collect(f.root);
 assert.equal(one.records.length,1);
 assert.equal(JSON.stringify(one).includes('NEVER_EXPORT'),false);
 const [row]=partition(one.records,cutoff);
 assert.equal(row.fact.transparentNameAtX,true);
 assert.equal(row.candidate,true);
 assert.equal(row.timing,null);
 assert.equal(row.failed,true);
 assert.equal(row.split,'holdout');
 fs.appendFileSync(f.traceFile,' ');
 assert.equal(collect(f.root).excluded[0].reason,'trace-mismatch');
 fs.appendFileSync(f.observation,' ');
 assert.equal(collect(f.root).excluded[0].reason,'identity-mismatch');
});

test('unfrozen, injected, stale and indirect references do not train',t=>{
 const f=fixture(t);
 f.save({frozen:false});
 const [row]=partition(collect(f.root).records,cutoff);
 assert.equal(row.failed,null);
 assert.equal(row.reason,'unfrozen');
 f.save({fault:'injection'});
 assert.equal(collect(f.root).records.length,0);
 f.save({});
 assert.equal(partition(collect(f.root).records,cutoff,'c'.repeat(32))[0].reason,'expired-build');
 fs.writeFileSync(f.pointer,f.root);
 assert.equal(collect(f.root).excluded[0].reason,'pointer-scope');
});

test('same receipt, adjacent runs, repeated families and overlapping timestamps cannot leak',t=>{
 const f=fixture(t);
 fs.writeFileSync(path.join(f.root,'ship-topbar-dir.txt'),f.run);
 const loaded=collect(f.root);
 assert.equal(loaded.runs.length,1);
 assert.equal(loaded.excluded[0].reason,'duplicate-receipt');
 const [row]=loaded.records;
 const earlier={...row,source:{...row.source,receipt:'1'.repeat(64),build:'1'.repeat(32),built:cutoff-90,at:cutoff-30}};
 const overlap={...earlier,source:{...earlier.source,receipt:'2'.repeat(64),at:cutoff+90}};
 const result=partition([row,earlier,row,earlier,overlap],cutoff);
 assert.equal(result.length,3);
 assert.deepEqual(result.map(r=>r.split),['training','excluded','paired']);
 assert.equal(result[1].reason,'crosses-cutoff');
});

test('outcome checks preserve unknown states and independently catch incomplete results',()=>{
 assert.equal(outcome('drag',{hit:true,nativeHit:2,dx:0,dy:0,usage:1,close:1}),true);
 assert.equal(outcome('drag',{hit:true,nativeHit:2,dx:36,dy:24,usage:1,close:1}),false);
 assert.equal(outcome('drag',{hit:true,nativeHit:2}),null);
 assert.equal(outcome('task',{open:true,read:true,tool:true,response:true,confirmed:true}),null);
 assert.equal(outcome('task',{tool:true,changed:false}),true);
 assert.equal(outcome('delivery',{response:true,confirmed:false}),true);
 assert.equal(outcome('cleanup',{pending:0,failed:0}),false);
 assert.equal(outcome('usage',{draft:false}),true);
 assert.equal(outcome('animation',{transition:true,closed:false,fixed:true}),true);
 assert.equal(outcome('dock',{buttons:8,hit:null}),null);
 assert.equal(outcome('popup',{}),null);
 assert.equal(timing([]).alert,null);
 assert.equal(timing([[90,12],[70,14]]).alert,null);
 assert.equal(timing([[1,9],[25,120]]).firstMs,25);
});

test('no-signal misses and calibration coverage are distinct from false alarms',()=>{
 const rows=[{failed:true,d:null},{failed:true,d:false},{failed:false,d:true},{failed:true,d:true}];
 const m=scores(rows,'d');
 assert.deepEqual([m.tp,m.fp,m.fn,m.noSignal,m.missed,m.recallIncludingNoSignal],[1,1,1,1,2,.33333]);
 assert.equal(scores([{failed:false,d:false}],'d').recallIncludingNoSignal,null);
 assert.equal(calibration([],rows,'d').brier,null);
 const c=calibration([{failed:false,d:false},{failed:true,d:false}],rows,'d');
 assert.equal(c.n,1);
 assert.equal(c.brier,.25);
 assert.equal(c.ece,.5);
});

test('independent stress cases keep normal animation, idle focus and timing-only stalls visible',()=>{
 const report=controls();
 assert.equal(report.rows.find(r=>r.id==='minimized').timing,null);
 assert.equal(report.rows.find(r=>r.id==='brief-blur').candidate,false);
 assert.equal(report.rows.find(r=>r.id==='stall-before-correct-close').candidate,false);
 assert.equal(report.rows.find(r=>r.id==='stall-before-correct-close').timing,true);
 assert.equal(report.candidate.missedNoSignal,1);
 assert.equal(report.combined.fn,0);
 assert.equal(report.kind,'synthetic');
});

test('hub.local abstains with one label and never learns from held labels or synthetic controls',t=>{
 const loaded=collect(fixture(t).root);
 const [row]=loaded.records;
 function previous(scene,oracle){
  return {...row,oracle,source:{...row.source,scene,receipt:digest(scene),built:cutoff-100,at:cutoff-10,build:'1'.repeat(32)}};
 }
 loaded.records.push(previous('contacts',false));
 const first=evaluate(loaded,cutoff);
 assert.equal(first.metrics.local.state,'single-class-training');
 assert.equal(first.metrics.retrospective.local.noSignal,1);
 assert.equal(first.metrics.retrospective.candidate.n,1);
 assert.equal(first.metrics.prospectiveBlind.n,0);
 assert.equal(first.metrics.promote,false);
 assert.equal(first.metrics.cultivation.rankingWrites,0);
 for(const p of first.metrics.local.presence){
  assert.equal(p.observed,p.expected);
  assert.equal(p.observedDeadline,p.expectedDeadline);
 }
 loaded.records.push(previous('center',true));
 // A constant signal is discarded during fitting. With an unseen holdout
 // scene there is still no matching feature, even with both labels present.
 const unmatched=evaluate(loaded,cutoff);
 assert.equal(unmatched.metrics.local.state,'in-memory');
 assert.equal(unmatched.rows.find(r=>r.split==='holdout').probability,null);
 // Supply a different signal from a distinct check, so the held drag
 // signal has support without sharing the held scene or its outcome.
 loaded.records.push({...previous('contacts',false),rule:'focus',check:'contacts.profile',program:'contacts',
  facts:{unchanged:true,focusRestored:true,explicitEdit:true}});
 const second=evaluate(loaded,cutoff);
 assert.equal(second.metrics.training,3);
 const prediction=second.rows.find(r=>r.split==='holdout').probability;
 assert.ok(Number.isFinite(prediction));
 row.oracle=false;
 assert.equal(evaluate(loaded,cutoff).rows.find(r=>r.split==='holdout').probability,prediction);
});

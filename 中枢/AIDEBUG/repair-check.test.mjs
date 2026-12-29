import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {planRepair,assessRepair} from './repair-check.mjs';
import {suiteSteps} from './suite.mjs';
import {parseHubOptions} from './hub.mjs';

const id='topbar.click',scene='topbar',graph={nodes:{'os.home':{checks:[id]},'os.fallback':{checks:[]}},checks:{[id]:{id,scene}}};
function fixture(){
 const rows=['map.disk-build','map.core-build','map.runtime-build','map.bindings','edition.integrity'].map(id=>({id,basis:'static',status:'pass'}));
 const disk={state:'pass',binarySHA:'exe',receiptSHA:'receipt'},current={runtime:'runtime',scenario:'scenario'};
 const build={build_id:'b'.repeat(32)},before={rows,disk,current,build,resources:{state:'match'}};
 const plan=planRepair(graph,['os.home'],before);
 const iso=n=>new Date(n).toISOString();
 const step={id:'replay-'+scene,evidence:path.resolve('new-replay'),startedAt:iso(50),finishedAt:iso(80),state:'pass',exit:0};
 const report={disk,sources:current,steps:[step],state:'pass',stable:true};
 const observation=pathToFileURL(path.join(step.evidence,'observation.json')).href;
 const run={id:'current',scene,build,finished:iso(60),reasons:[],observation};
 const row={id,scene,status:'pass',observedState:'pass',run:run.id,basis:'isolated-window',finished:run.finished,observation};
 const after={...before,rows:[...rows,row],evidenceErrors:[],runs:[run]};
 return {plan,before,after,report,now:100,row,run,step};
}

test('only registered direct isolated scenes, no demos or arbitrary commands',()=>{
 const {before,plan}=fixture();
 assert.equal(plan.state,'planned');
 for(const v of [[],['all','os.home'],['__proto__'],['constructor'],['../']])assert.throws(()=>planRepair(graph,v,before));
 assert.equal(planRepair(graph,['os.fallback'],before).state,'blocked');
 assert.deepEqual(planRepair(graph,['all'],before).unmapped,['os.fallback']);
 const invalid={...graph,checks:{[id]:{id,scene:'live-coding'}}};
 assert.throws(()=>planRepair(invalid,['all'],before));
 assert.equal(planRepair(invalid,['os.home'],before).state,'blocked');
 const steps=suiteSteps({...plan,mode:'repair'},{hubFile:'hub.mjs',exe:'os.exe',runs:'runs',tag:'random'});
 assert.equal(steps.length,1);assert.deepEqual(steps[0].args.slice(1,4),['replay','topbar','--isolated']);
 assert.equal(parseHubOptions('repair-check',['os.home','--record']).record,true);
 assert.throws(()=>parseHubOptions('heal-plan',['--record']));
 before.rows[1].status='unknown';
 assert.deepEqual(planRepair(graph,['os.home'],before).blockers,['map.core-build']);
});

test('a fresh, sealed, matching recheck returns only targeted assertions',()=>{
 const x=fixture(),out=assessRepair(x);
 assert.equal(out.state,'verified');assert.deepEqual(out.verified,[id]);
 x.row.status=x.row.observedState='fail';x.step.exit=1;x.step.state=x.report.state='fail';
 const failed=assessRepair(x);
 assert.equal(failed.state,'failed');assert.deepEqual(failed.verified,[]);assert.deepEqual(failed.failed,[id]);
});

test('an older success, a demo, a swapped capture or a stale build cannot satisfy a new request',()=>{
 for(const change of [
  x=>x.report.stable=false,x=>x.run.fault='demo',x=>x.run.reasons.push('expired'),x=>x.run.finished=new Date(10).toISOString(),
  x=>x.step.evidence='another',x=>x.after.evidenceErrors.push({}),x=>x.after.runs.push({...x.run}),
  x=>x.after.disk={...x.after.disk,binarySHA:'different'},x=>x.after.current={...x.after.current,scenario:'other'},
  x=>x.after.build={build_id:'a'.repeat(32)},x=>x.report.steps=[],
 ]){
  const x=fixture();change(x);const out=assessRepair(x);
  assert.equal(out.state,'blocked');assert.deepEqual(out.verified,[]);
 }
});

test('a skipped, missing or unrelated assertion and incomplete probe keep a gap',()=>{
 for(const change of [x=>x.row.status='na',x=>x.row.run='older',x=>x.after.rows.pop(),
  x=>x.row.observation='another',x=>x.row.observedState='unknown',x=>x.step.exit=1,x=>x.run.firstBreak='another']){
  const x=fixture();change(x);const out=assessRepair(x);
  assert.equal(out.state,'incomplete');assert.deepEqual(out.verified,[]);
 }
});

test('check: 只选择登记的链路断言，节点和检查同名时也不借分',()=>{
 const x=fixture(),other='topbar.drag';
 const g={nodes:{[id]:{checks:[other]},orphan:{checks:[]}},
  checks:{...graph.checks,[other]:{id:other,scene}},edges:[{from:id,to:'orphan',checks:[id]}]};
 const pick=(...targets)=>planRepair(g,targets,x.before);
 const plan=pick('check:'+id,'check:'+id);
 assert.deepEqual(plan.checks,[id]);
 assert.deepEqual(plan.nodes,[]);
 assert.deepEqual(plan.unmapped,[]);
 assert.deepEqual(plan.scenes,[scene]);
 assert.deepEqual(pick(id).checks,[other]);
 const both=pick(id,'check:'+id,'check:'+other);
 assert.deepEqual(both.nodes,[id]);
 assert.deepEqual(both.scenes,[scene]);
 assert.deepEqual(new Set(both.checks),new Set([other,id]));
 assert.deepEqual(pick('orphan','check:'+id).unmapped,['orphan']);
 assert.throws(()=>pick('all','check:'+id));
 assert.equal(parseHubOptions('repair-check',['check:'+id,'--isolated']).values[0],'check:'+id);
 x.after.rows.push({...x.row,id:other});
 const ok=assessRepair({...x,plan});
 assert.equal(ok.state,'verified');
 assert.deepEqual(ok.verified,[id]);
 x.row.run='prior';
 assert.deepEqual(assessRepair({...x,plan}).pending,[id]);
 x.row.run=x.run.id;
 x.run.firstBreak=other;
 x.step.state=x.report.state='fail';x.step.exit=1;
 assert.deepEqual(assessRepair({...x,plan}).verified,[]);
 x.after.disk={...x.after.disk,receiptSHA:'other'};
 assert.equal(assessRepair({...x,plan}).state,'blocked');
});

test('仅允许已登记、非静态且与场景相符的明确检查编号',()=>{
 const {before}=fixture();
 for(const [name,patch] of [['',{}],['live-coding.demo',{}],['map.runtime-build',{}],
  ['edition.integrity',{}],['room.action',{scene:'other'}],['room.operation',{basis:'static'}],
  ['room.keys',{source:'static'}],['room.draw',{id:'room.wrong'}],['room.cl ick',{}],['room.',{}]]){
  const g={...graph,checks:{[name]:{id:name,scene:name.split('.')[0],...patch}}};
  assert.throws(()=>planRepair(g,['check:'+name],before),/核对/);
 }
 for(const name of ['missing.check','constructor','__proto__','check:'+id]){
  assert.throws(()=>planRepair(graph,['os.home','check:'+name],before),/核对/);
 }
 const proto={...graph,checks:Object.create(graph.checks)};
 assert.throws(()=>planRepair(proto,['check:'+id],before),/核对/);
 before.rows[0].status='fail';
 assert.deepEqual(planRepair(graph,['check:'+id],before).blockers,['map.disk-build']);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {synthesizeHealPlan,formatHealPlan} from './self-heal.mjs';
import {buildHandoff} from './agent-handoff.mjs';

const buildId='a'.repeat(32),now=Date.now();
const id='home.result',scene='home',nodeId='os.home';
const def={id,scene},graph={nodes:{[nodeId]:{id:nodeId,label:'首页',checks:[id]}},checks:{[id]:def},edges:[]};
const finished=new Date(now-1).toISOString();
const r={id:'round',scene,firstBreak:id,reasons:[],finished,build:{build_id:buildId},checks:[{id,status:'fail',detail:'never forward private data'}]};
const row={id,scene,run:r.id,finished,status:'fail',observedState:'fail',firstBreak:id,basis:'isolated-window',result:'never forward private data'};
const args={graph,now,buildId,workspace:'match',evidence:{data:{runs:[r],rows:[row]},network:{nodes:Object.values(graph.nodes)},profileDir:null}};

test('full request surfaces a single causal break with bounded evidence, never forwards the original receipt',()=>{
 const plan=synthesizeHealPlan(args);
 assert.equal(plan.assurance.trace.flows[0].firstBreak.label,id);
 assert.equal(plan.assurance.coverage.totals.nodes,1);
 assert.equal(plan.assurance.coverage.totals.failed,1);
 assert.equal(plan.assurance.trends.state,'unavailable');
 assert.equal(plan.assurance.history.state,'unavailable');
 assert.equal(plan.handoff.proposals[0].key,'os.home/trace/replay');
 assert.doesNotMatch(JSON.stringify(plan),/never forward private data/);
 assert.match(formatHealPlan(plan),/repair-check/);
 assert.equal(plan.assurance.repair.automatic,false);
});

test('unchecked requests never touch evidence and stale workspaces cannot submit a new task',()=>{
 const brief=synthesizeHealPlan({...args,workspace:'unchecked',evidence:{get data(){throw Error('slow path');}}});
 assert.equal(brief.assurance,undefined);
 assert.equal(brief.view,'summary');
 const stale=synthesizeHealPlan({...args,workspace:'mismatch'});
 assert.equal(stale.handoff.proposals.length,0);
 assert.equal(stale.handoff.watch.length,1);
});

test('conditional forecasts remain watch-only and cannot forward untrusted text',()=>{
 const handoff=buildHandoff({graph,now,buildId,limit:3,workspace:'match',signalGaps:[],items:[
  {category:'health_trend',nodeId,metric:'failureRate',priority:'P1',symptom:'private host'}]});
 assert.equal(handoff.proposals.length,0);
 assert.equal(handoff.watch.length,1);
 assert.doesNotMatch(JSON.stringify(handoff),/private host/);
});

test('独立失败检查给出有限数量的复验命令且不计为节点失败',()=>{
 const extras=Array.from({length:6},(_,i)=>'home.more-'+i);
 const g={...graph,checks:{...graph.checks,...Object.fromEntries(extras.map(id=>[id,{id,scene}]))}};
 const data={runs:[],rows:extras.map(id=>({...row,id}))};
 const p=synthesizeHealPlan({...args,graph:g,evidence:{...args.evidence,data}});
 assert.equal(p.assurance.coverage.totals.failed,0);
 assert.equal(p.assurance.coverage.inventory.unownedFailures,6);
 assert.equal(p.assurance.repair.failedChecks.length,3);
 assert.match(formatHealPlan(p),/repair-check check:home.more-0 --isolated/);
 assert.doesNotMatch(JSON.stringify(p),/never forward private data/);
});

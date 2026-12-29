import test from 'node:test';
import assert from 'node:assert/strict';
import {assessQuality} from './node-quality.mjs';
import {verificationCoverage} from './verification-coverage.mjs';

const buildId='candidate';
const check=(id,status='pass',options={})=>({id,scene:id.split('.')[0],status,basis:'isolated-window',...options});
const node=(id,checkIds,module='desktop')=>({id,label:id,checkIds,module});
function fixture(nodes,rows,{edges=[],signals=[]}={}){
 const graph={
  nodes:Object.fromEntries(nodes.map(n=>[n.id,{id:n.id,checks:n.checkIds}])),
  checks:Object.fromEntries(rows.filter(r=>r.basis!=='static').map(({id,scene})=>[id,{id,scene}])),
  edges
 };
 const network={nodes,modules:[{id:'desktop',title:'桌面'},{id:'core',title:'核心'}],edges};
 const quality=assessQuality(network,rows,{buildId,signals});
 return {graph,network,quality,rows,buildId};
}
const lookup=(report,id)=>report.nodes.find(n=>n.id===id);
const complete=['capacity.workspace','foundation.theme','foundation.storage','foundation.save'];

test('retains every node and separates the measured shortfall from the design shortfall',()=>{
 const nodes=[node('core.ready',complete,'core'),node('core.pending',complete,'core'),
  node('desktop.shared',['center.wheel','center.wheel','center.map']),node('desktop.empty',[])];
 const rows=[
  ...complete.map(id=>check(id,'pass',{node:'core.ready'})),
  ...complete.map(id=>check(id,'unknown',{node:'core.pending'})),
  check('center.wheel'),check('center.map')
 ];
 const input=fixture(nodes,rows);
 const snapshot=structuredClone(input);
 const report=verificationCoverage({...input,limit:1});
 assert.deepEqual(input,snapshot);
 assert.equal(report.schema,'aieyra.hub.verification-coverage/1');
 assert.equal(report.nodes.length,4);
 assert.equal(report.priority.length,1);
 assert.equal(report.totals.verified,1);
 assert.equal(report.totals.partial,1);
 assert.equal(report.totals.unmeasured,2);
 assert.equal(report.totals.noChecks,1);
 assert.equal(report.totals.missingScenes,3);
 assert.equal(report.totals.needsScenes,2);
 for(const key of Object.keys(report.totals)){
  assert.equal(report.modules.reduce((sum,m)=>sum+m[key],0),report.totals[key]);
 }
 for(const n of report.nodes){
  const q=input.quality.nodes[n.id];
  assert.equal(n.credibility,q.credibility);
  assert.equal(n.axes.length,q.design.applicableAxes);
  assert.equal(n.gaps.needsAxes>0,q.design.needsAxes);
  assert.equal(n.gaps.needsScenes>0,q.design.needsScenes);
  assert.equal(n.scenes.filter(s=>s.measured).length,q.scenes);
 }
 assert.deepEqual(lookup(report,'core.ready').next,[]);
 const pending=lookup(report,'core.pending');
 assert.equal(pending.gaps.needsAxes,0);
 assert.ok(pending.gaps.missingAxes>0);
 assert.deepEqual(pending.next.map(a=>a.kind),['replay','replay']);
 const shared=lookup(report,'desktop.shared');
 assert.equal(shared.checks.length,2);
 assert.equal(shared.measuredScenes,1);
 assert.equal(shared.scenes.length,1);
 assert.equal(shared.gaps.needsScenes,1);
 assert.ok(shared.next.some(a=>a.kind==='scenes'&&a.minimum===1));
 const empty=lookup(report,'desktop.empty');
 assert.ok(empty.next.some(a=>a.kind==='register'));
 const axes=empty.next.find(a=>a.kind==='axes');
 assert.equal(axes.minimum,11);
 assert.ok(axes.candidates.every(id=>empty.axes.find(a=>a.id===id)?.guide));
 assert.equal(verificationCoverage({...input,limit:0}).priority.length,0);
});

test('critical failures lead; each replay points to exact failed and pending checks only',()=>{
 const nodes=[node('desktop.other',['studio.orders']),
  node('desktop.failed',['center.wheel','center.library','center.map','studio.entry','center.narrow'])];
 const rows=[check('studio.orders','fail'),check('studio.entry','expired'),
  check('center.wheel','blocked'),check('center.library','pass'),check('center.narrow','na'),
  check('center.map','fail',{risk:'blocking',detail:'private observation',captures:['private file']})];
 const report=verificationCoverage({...fixture(nodes,rows),limit:1});
 assert.deepEqual(report.priority,['desktop.failed']);
 assert.equal(report.totals.failed,2);
 const n=report.nodes[0];
 assert.equal(n.checks[0].id,'center.map');
 assert.equal(n.critical,true);
 assert.equal(n.measuredScenes,1);
 assert.deepEqual(n.notApplicable,['center.narrow']);
 assert.deepEqual(n.gaps.failed,['center.map']);
 assert.deepEqual(n.gaps.pending,['center.wheel','studio.entry']);
 assert.deepEqual(n.next.filter(a=>a.kind==='replay').map(a=>a.scene),['center','studio']);
 assert.deepEqual(n.next[0].checks,['center.map','center.wheel']);
 assert.equal(n.next[0].command,'node ./中枢/AIDEBUG/hub.mjs replay center --isolated');
 assert.doesNotMatch(JSON.stringify(report),/private/);
});

test('uses the quality selection for duplicate receipts, stale builds and owner-specific results',()=>{
 const nodes=[node('one',['center.map','studio.entry']),node('two',['center.map','studio.entry']),node('three',['center.map'])];
 const rows=[check('center.map','fail',{node:'one'}),check('center.map','pass',{node:'one'}),
  check('center.map','pass',{node:'two'}),check('studio.entry','pass',{buildId:'older'})];
 const report=verificationCoverage(fixture(nodes,rows));
 assert.equal(lookup(report,'one').credibility,'failed');
 assert.equal(lookup(report,'two').credibility,'partial');
 assert.equal(lookup(report,'three').credibility,'unmeasured');
 assert.equal(lookup(report,'two').checks.find(c=>c.id==='studio.entry').state,'expired');
 assert.equal(lookup(report,'three').checks[0].state,'unknown');
 assert.equal(lookup(report,'three').measuredScenes,0);
});

test('build and edition checks can be reviewed, never counted as isolated scenarios',()=>{
 const rows=[check('map.disk-build','pass',{basis:'static'}),check('edition.integrity','fail',{basis:'static'})];
 const input=fixture([node('core.launch',rows.map(r=>r.id),'core')],rows);
 input.graph.nodes['core.launch'].checks=[];
 const report=verificationCoverage(input),n=report.nodes[0];
 assert.equal(report.inventory.registeredChecks,0);
 assert.equal(n.checks.length,2);
 assert.deepEqual(n.scenes,[]);
 assert.deepEqual(n.gaps.unmapped,[]);
 assert.equal(n.gaps.needsScenes,2);
 assert.equal(n.axes.some(a=>a.id==='layout'||a.id==='evidence'),false);
 assert.equal(n.next[0].kind,'static');
 assert.deepEqual(n.next[0].checks,['edition.integrity']);
 assert.match(n.next[0].command,/ quality --json$/);
 assert.doesNotMatch(JSON.stringify(n),/ --isolated/);
});

test('chain-only and unassigned checks stay visible without transferring receipts across edges',()=>{
 const nodes=[node('a',['center.map']),node('b',[])];
 const rows=[check('center.map'),check('partners.scope','fail'),check('partners.controls'),check('workspace.preview')];
 const edges=[{from:'a',to:'b',checks:['partners.scope','partners.controls','center.map']}];
 const report=verificationCoverage(fixture(nodes,rows,{edges}));
 assert.deepEqual(report.inventory,{registeredChecks:4,directChecks:1,edgeOnly:2,withoutOwner:1,edgeFailures:1,unownedFailures:0,
  registeredScenes:3,directScenes:1,withoutNodeScenes:['partners','workspace']});
 assert.equal(lookup(report,'b').checks.length,0);
 assert.equal(lookup(report,'a').checks.length,1);
 assert.equal(report.totals.failed,0);
 assert.equal(report.unassignedChecks[0].id,'partners.scope');
 assert.deepEqual(report.unassignedChecks[0].edges,[{from:'a',to:'b'}]);
 assert.match(report.unassignedChecks[0].command,/replay partners --isolated$/);
 assert.ok(report.unassignedChecks.every(c=>c.guide));
 assert.match(report.unassignedChecks[0].recheck,/repair-check check:partners.scope --isolated$/);
 assert.equal(report.inventory.edgeFailures,1);
 assert.equal(report.inventory.unownedFailures,0);
});

test('an unregistered or inconsistent scene gets mapping guidance and no speculative command',()=>{
 const nodes=[node('a',['orphan.check','unknown.sample','wrong.test','bad-name.test'])];
 const rows=[check('orphan.check','unknown'),check('wrong.test','blocked'),check('bad-name.test','unknown')];
 const input=fixture(nodes,rows);
 delete input.graph.checks['orphan.check'];
 input.graph.checks['wrong.test'].scene='other';
 input.graph.checks['bad-name.test'].scene='bad-name && invalid';
 const result=verificationCoverage(input);
 const n=result.nodes[0];
 assert.equal(n.gaps.unmapped.length,4);
 assert.equal(result.totals.unmapped,1);
 assert.deepEqual(n.next.find(a=>a.kind==='map').checks,n.gaps.unmapped);
 assert.deepEqual(n.scenes,[]);
 assert.equal(n.next.some(a=>a.command),false);
 assert.doesNotMatch(JSON.stringify(result),/&& invalid/);
});

test('an alert or missing build cannot be reported as fully verified',()=>{
 const input=fixture([node('core.ready',complete)],complete.map(id=>check(id)),{
  signals:[{node:'core.ready',at:Date.now(),kind:'busy',status:'alert'}]});
 const alerted=verificationCoverage(input);
 assert.equal(alerted.totals.verified,0);
 assert.equal(alerted.totals.alerts,1);
 assert.ok(alerted.nodes[0].next.some(a=>a.kind==='alert'));
 const ready=fixture([node('core.ready',complete)],complete.map(id=>check(id)));
 for(const current of [null,'different']){
  const result=verificationCoverage({...ready,buildId:current});
  assert.equal(result.totals.verified,0);
  assert.equal(result.nodes[0].measuredScenes,0);
  assert.equal(result.nodes[0].next[0].kind,'build');
 }
});

test('graph-only nodes are present even with an empty network',()=>{
 const report=verificationCoverage({graph:{nodes:{extra:{id:'extra',checks:['center.map']}}},buildId});
 assert.equal(report.totals.nodes,1);
 assert.equal(report.totals.unmeasured,1);
 assert.equal(report.totals.unmapped,1);
 assert.equal(report.nodes[0].id,'extra');
});

test('独立复验不为无效映射生成命令，失败只归相应检查',()=>{
 const nodes=[node('a',[])];
 const rows=['room.read','room.post','wrong.test','invalid.test'].map(id=>check(id,'fail'));
 const input=fixture(nodes,rows,{edges:[{from:'a',to:'a',checks:['room.post']}]});
 input.graph.checks['wrong.test'].scene='another';
 input.graph.checks['different.test']=input.graph.checks['invalid.test'];
 delete input.graph.checks['invalid.test'];
 const report=verificationCoverage(input);
 assert.equal(report.inventory.edgeFailures,1);
 assert.equal(report.inventory.unownedFailures,3);
 assert.equal(report.totals.failed,0);
 assert.deepEqual(report.unassignedChecks.filter(c=>c.recheck).map(c=>c.id).sort(),['room.post','room.read']);
});

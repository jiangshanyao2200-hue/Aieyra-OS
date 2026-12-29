import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSubsystemCatalog,planSmartVerification} from './subsystem-index.mjs';

const graph={nodes:{},checks:{},edges:[]};
const plan=(...targets)=>planSmartVerification(targets,{graph});
const desktop='核心/OS/Client/Desktop/',link='核心/OS/Program/official/link/';
const product=link+'product/',jobs=product+'runtime/coordination_core/';
const canvasTest=desktop+'test/link_canvas_test.py',jobsTest=jobs+'test_jobs_refresh.py';
const icons='中枢/Core/tools/program-icons.test.cjs',archive='核心/OS/scripts/workspace-plan.test.mjs';
const growth='核心/OS/scripts/link-growth-review.test.mjs';

test('review CLI, ledger safeguards and community polling keep direct checks without granting evidence',()=>{
 const aid='中枢/AIDEBUG/',cli=aid+'cultivation-review.mjs';
 const engine=buildSubsystemCatalog().subsystems.find(s=>s.id==='graph-engine');
 assert.ok(engine.files.includes(cli));
 const review=plan(cli);
 assert.ok(review.reviewHints.some(h=>h.file===cli&&h.kind==='diagnostic'&&!h.attested));
 for(const [file,checks] of [
  [cli,[aid+'cultivation-review.test.mjs']],
  [aid+'cultivation-store.mjs',[aid+'cultivation-review.test.mjs',aid+'cultivation-storage.test.mjs']],
  [aid+'cultivation-bench.mjs',[aid+'cultivation-storage.test.mjs']],
  [desktop+'host/community.cjs',[desktop+'test/community-growth-retry.test.cjs',desktop+'test/community-growth-offline.test.cjs']],
 ]){
  const result=plan(file);
  for(const check of checks){
   assert.equal(result.nodeTests.filter(n=>n===check).length,1,file);
   assert.ok(plan(check).nodeTests.includes(check),check);
  }
 }
});

test('the changed fixture itself runs once, including a normalized changed list',()=>{
 for(const file of [icons,archive,growth,canvasTest,jobsTest,'中枢/AIDEBUG/subsystem-routing.test.mjs']){
  const result=planSmartVerification([],{graph,changed:['./'+file,file.replaceAll('/','\\')]});
  assert.deepEqual(result.inputs,[file]);
  assert.deepEqual(result.unmapped,[],file);
  const stage=file.endsWith('.py')?'link-service':'node-unit';
  const calls=result.commands.filter(c=>c.stage===stage&&c.command.split(' ').includes('./'+file));
  assert.equal(calls.length,1,file);
  assert.deepEqual(result.affectedNodes,[]);
 }
});

test('the icon generator and the archived plan exporter have direct checks without inventing ownership',()=>{
 for(const [source,expected] of [
  ['中枢/Core/tools/program-icons.cjs',icons],
  [desktop+'host/windows-program-identity.cjs',icons],
  [desktop+'assets/programs/identity.json',icons],
  ['核心/OS/Program/workspace/project-plan.mjs',archive],
  ['中枢/AIDEBUG/subsystem-index.mjs','中枢/AIDEBUG/subsystem-routing.test.mjs'],
 ]){
  const result=plan(source);
  assert.ok(result.nodeTests.includes(expected),source);
  assert.deepEqual(result.affectedNodes,[]);
  assert.ok(result.reviewHints.every(h=>h.attested===false));
 }
});

test('Link canvas, job expiry and growth review select only their own extra tests',()=>{
 for(const [source,expected] of [
  [link+'os-assets.json',canvasTest],
  [product+'office/service/main.py',canvasTest],
  [jobs+'jobs.py',jobsTest],
  [jobs+'collaboration.py',jobsTest],
  [jobs+'hub.py',jobsTest],
  [product+'office/web/growth-office.mjs',growth],
  [product+'office/web/canvas-update.mjs',growth],
  [product+'desktop/link-preload.cjs',growth],
 ]){
  const single=plan(source);
  const matched=[canvasTest,jobsTest,growth].filter(t=>single.serviceTests.includes(t)||single.nodeTests.includes(t));
  assert.deepEqual(matched,[expected],source);
  assert.ok(single.replayScenes.includes('link'));
  assert.ok(single.serviceTests.includes('核心/OS/AIDEBUG/ui-probe/link-board-test.py'));
  const merged=plan(source,expected,source);
  assert.equal(merged.commands.filter(c=>c.command.split(' ').includes('./'+expected)).length,1);
 }
});

test('similarly named files, unsupported SVGs and unknown Python files cannot add targeted commands',()=>{
 const icon=desktop+'assets/programs/code.svg';
 const result=plan(icon,'other/office/service/main.py',desktop+'test/other.py',jobs+'not_jobs.py',
  product+'office/scripts/growth-agent.mjs','other/program-icons.cjs','other/workspace-plan.test.mjs');
 assert.ok(result.unmapped.some(r=>r.file===icon));
 for(const name of [canvasTest,jobsTest,growth,icons,archive,desktop+'test/other.py']){
  assert.ok(!result.commands.some(c=>c.command.includes(name)),name);
 }
});

test('sensing and supply changes schedule cross-layer checks without implying that they ran',()=>{
 const base='中枢/AIDEBUG/';
 const input='核心/OS/Client/Desktop/ui/health-model.mjs';
 const result=plan(input,base+'situation.mjs',base+'growth.mjs',base+'desktop-status.mjs',base+'cultivation-store.mjs');
 for(const name of ['health-scenarios','situation-freshness','node-quality-signals','cultivation-flow','growth-supply']){
  const file=base+name+'.test.mjs';
  assert.equal(result.nodeTests.filter(t=>t===file).length,1,file);
  assert.ok(plan(file).nodeTests.includes(file));
 }
 assert.deepEqual(result.affectedNodes,[]);
 assert.ok(!plan(base+'growth.css').nodeTests.includes(base+'health-scenarios.test.mjs'));
});

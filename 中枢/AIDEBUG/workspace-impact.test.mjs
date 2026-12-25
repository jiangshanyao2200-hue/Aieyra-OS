import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {recordWorkspace,verificationInputs,reviewScope,planForWorkspace} from './live-workspace.mjs';
import {snapshotSchema} from './snapshot.mjs';
import assert from 'node:assert/strict';
import {changedFiles,dependencyIndex,impactOf,reviewStatus} from './workspace-impact.mjs';
import {createWorkspaceMonitor} from './workspace-monitor.mjs';
import {verificationDisplay} from './board-observer.mjs';
const network={nodes:['alpha','beta','other'].map(id=>({id,zone:id,entry:{file:id+'.js'},checkIds:[id+'.open']})),
 edges:[{from:'alpha',to:'beta',checks:['shared.bridge'],scenes:['shared']}],zones:[]};
const checks=Object.fromEntries(['alpha','beta','other'].map(id=>[id+'.open',{scene:id,source:{file:id+'.test.js'}}]));
const file=(path,consumers=[],nodes=[])=>({path,consumers,nodes});
const city={buildings:[file('button.js',['a.js']),file('a.js',['alpha.js']),file('alpha.js',['other.js'],['alpha']),
 file('other.js',['a.js'],['other']),file('beta.js',[],['beta'])],
 components:[{key:'button',id:'lib:comp:button',source:'button.js',registered:['beta.js']}]};
const index=dependencyIndex(city,network);

test('verification keeps added, edited and removed files, including older path records',()=>{
 const changes=changedFiles({'a.js':'a','b.js':'b'},{'a.js':'new','c.js':'c'});
 assert.deepEqual(verificationInputs([],changes),['a.js','b.js','c.js']);
 assert.deepEqual(verificationInputs([],[{path:'old.js'},'already.js',{file:'old.js'}]),['old.js','already.js']);
 assert.deepEqual(verificationInputs(['alpha'],changes),['alpha']);
 assert.throws(()=>verificationInputs([],[{kind:'modified'}]),/路径/);
 assert.deepEqual(verificationInputs([],[]),[]);
});

test('a file declaring just a scene keeps priority over its shared host without claiming a check',()=>{
 const graph={checks:{...checks,'shared.bridge':{scene:'shared'}},
  edges:[{source:{file:'bridge.js'},scenes:['shared'],checks:[]}]};
 const scope={files:[{file:'bridge.js',checks:['alpha.open']},{file:'b.js',checks:['beta.open']},
  {file:'no.js',checks:[],review:{scenes:['other']}}],scenes:['alpha','shared','beta']};
 const review=reviewScope(scope,graph);
 assert.deepEqual(review.first,['beta','shared']);
 assert.deepEqual(review.related,['alpha']);
 assert.deepEqual(review.hints,['other']);
 assert.deepEqual(scope.files[0].checks,['alpha.open']);
 assert.deepEqual(scope.files[0].replay,{basis:'source',scenes:['shared']});
 assert.deepEqual(scope.files[1].replay,{basis:'owner',scenes:['beta']});
 assert.deepEqual(scope.files[2].checks,[]);
 assert.deepEqual(reviewScope({...scope,files:[...scope.files].reverse()},graph),review);
});

test('contact styles loaded through the shell stay manual and do not inherit unrelated replay priority',async()=>{
 const {planSmartVerification}=await import('./subsystem-index.mjs');
 const graph={edges:[],nodes:{},checks:{'alpha.open':{scene:'alpha'},'contacts.drawer':{scene:'contacts'}}};
 for(const name of ['contacts','growth-room']){
  const file='核心/OS/Program/contacts/'+name+'.css';
  const scope={files:[{file,kind:'query',checks:['alpha.open']}],scenes:['alpha']};
  const review=reviewScope(scope,graph);
  assert.deepEqual(review,{first:[],related:['alpha'],hints:['contacts']});
  assert.deepEqual(scope.files[0].checks,['alpha.open']);
  const plan=planSmartVerification([file],{graph});
  assert.equal(plan.unmapped.length,0);
  assert.equal(plan.reviewHints[0].attested,false);
  assert.deepEqual(plan.replayScenes,['contacts']);
 }
 const file='核心/OS/Client/Desktop/assets/programs/code.svg';
 const {reviewRoute}=await import('./review-routes.mjs');
 const icon=reviewRoute(file,'query');
 assert.match(icon.guide,/SVG/);
 assert.deepEqual(icon.scenes,[]);
 assert.equal(planSmartVerification([file],{graph}).unmapped.length,1);
 assert.deepEqual(reviewRoute('核心/OS/Program/contacts/contacts.css','removed').scenes,[]);
});

test('the same plan reuses a matching candidate, defers unverified replays and never schedules a build',()=>{
 const commands=[{stage:'node-unit',command:'node --test sample.test.mjs'},{stage:'build'},
  {stage:'replay',command:'node ./中枢/AIDEBUG/hub.mjs replay contacts --isolated'},
  {stage:'replay',command:'node ./中枢/AIDEBUG/hub.mjs replay center --isolated'}];
 const raw={commands,needsExeRebuild:true,replayScenes:['contacts','center']};
 const focus={first:['contacts'],related:['center'],hints:[]};
 for(const state of ['match','unknown','mismatch']){
  const plan=planForWorkspace(raw,focus,{state});
  assert.equal(plan.commands.some(s=>s.stage==='build'),false);
  assert.equal(plan.commands[0].stage,'node-unit');
  assert.equal(plan.needsExeRebuild,state==='mismatch');
  assert.equal(plan.inputRequiresBuild,true);
  assert.deepEqual(plan.replayScenes,raw.replayScenes);
  assert.deepEqual(plan.commands.filter(s=>s.stage==='replay'),state==='match'?[commands[2]]:[]);
  assert.equal(plan.deferredStages.length+plan.commands.length,commands.length-(state==='match'?1:0));
 }
 assert.equal(raw.commands.length,4);
});

test('same-size edits, removals and moves keep previous consumers, even through a cycle',()=>{
 const changes=changedFiles({'button.js':'a','a.js':'1'},{'moved.js':'a','a.js':'2'});
 assert.deepEqual(changes.map(c=>c.kind),['modified','removed','added']);
 const result=impactOf({changes,network,index:dependencyIndex({buildings:[]},network),prior:index,checks});
 assert.deepEqual(result.nodes.map(n=>n.id),['alpha','beta']);
 assert.deepEqual(result.gaps.unmapped,['moved.js']);
 assert.ok(result.consumers.includes('other.js'));
 assert.deepEqual(result.scenes,['alpha','beta','shared']);
});
test('file, component, check and node lookups stay inside the static index',()=>{
 const query=key=>impactOf({changes:[],network,index,checks,requested:[key]});
 assert.deepEqual(query('button'),query('lib:comp:button'));
 assert.deepEqual(query('alpha').nodes.map(n=>n.id),['alpha']);
 assert.deepEqual(query('other.test.js').nodes.map(n=>n.id),['other']);
 assert.deepEqual(query('../outside').gaps.unmapped,['../outside']);
 assert.deepEqual(query('constructor').gaps.unmapped,['constructor']);
});
test('Go package imports contribute consumers without fabricating file-to-file calls',()=>{
 const go={buildings:[file('a.go'),file('b.go',[],['alpha'])],goPackages:[
  {id:'pkg/a',files:['a.go'],imports:[]},{id:'pkg/b',files:['b.go'],imports:['pkg/a']}]};
 const result=impactOf({changes:[],network,index:dependencyIndex(go,network),checks,requested:['a.go']});
 assert.deepEqual(result.files[0].direct,['pkg/a']);
 assert.deepEqual(result.nodes.map(n=>n.id),['alpha']);
});
test('prior failures remain visible and a reference never counts as a current pass',()=>{
 const data={network:structuredClone(network),checkRows:{}};
 for(const n of data.network.nodes){
  n.state='expired';data.checkRows[n.checkIds[0]]={state:'expired'};
 }
 const impact=impactOf({changes:[],network,index,checks,requested:['alpha']});
 const counts=reviewStatus(data,impact,{'beta.open':{observedState:'fail'},'other.open':{state:'pass'}});
 assert.deepEqual(counts,{changed:1,previousFailure:1,reference:1,uncovered:0});
 assert.deepEqual(data.network.nodes.map(n=>verificationDisplay(n).state),['changed','previousFailure','reference']);
 for(const n of data.network.nodes)assert.equal(n.state,'expired');
 assert.equal(verificationDisplay({...data.network.nodes[0],state:'fail'}).state,'fail');
 assert.equal(verificationDisplay({...data.network.nodes[0],issues:1}).state,'notice');
});
test('a published comparison carries pending paths forward until current receipts arrive or the edit is reverted',()=>{
 const home=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-workspace-'));
 const snapshotPath=path.join(home,'summary.json');
 const graph={nodes:{},imports:[],liveRoots:[],checks,unresolved:[],problems:[]};
 const previous={schema:snapshotSchema,workspaceIndex:{files:{'alpha.js':'old'},index},network};
 const save=data=>fs.writeFileSync(snapshotPath,JSON.stringify(data));
 function collect(state,digest){
  const snapshot={schema:snapshotSchema,network:structuredClone(network),checkRows:{'alpha.open':{state}}};
  snapshot.network.nodes[0].state=state;
  snapshot.workspaceIndex=recordWorkspace({snapshot,graph,inventory:{'alpha.js':digest},snapshotPath});
  save(snapshot);
  return snapshot.workspace;
 }
 try{
  save(previous);
  assert.equal(collect('expired','new').pending,1);
  const repeated=collect('expired','new');
  assert.deepEqual(repeated.changes,[]);
  assert.equal(repeated.counts.changed,1);
  assert.equal(collect('expired','old').pending,0);
  assert.equal(collect('expired','new').pending,1);
  assert.equal(collect('pass','new').pending,0);
 }finally{
  if(fs.existsSync(snapshotPath))fs.unlinkSync(snapshotPath);
  fs.rmdirSync(home);
 }
});
test('concurrent IPC reads coalesce, discard a superseded scan, then observe changes without polling sources',async()=>{
 let dirty,time=0,scans=0,stamp=1,closed=0;
 const monitor=createWorkspaceMonitor({},{watch:notify=>{dirty=notify;return ()=>closed++;},stat:()=>stamp,now:()=>time,
  scan:async({revision})=>{if(++scans===1)dirty();return {status:{workspace:{revision}}};}});
 const [first,second]=await Promise.all([monitor.read(),monitor.read()]);
 assert.equal(scans,2);assert.equal(first,second);
 for(let i=0;i<50;i++)assert.equal(monitor.revision(),first.status.workspace.revision);
 assert.equal(scans,2);
 time=500;dirty();dirty();assert.equal(monitor.revision(),first.status.workspace.revision);
 time+=320;assert.notEqual(monitor.revision(),first.status.workspace.revision);
 await monitor.read();assert.equal(scans,3);
 stamp++;await monitor.read();assert.equal(scans,4);
 time+=61000;await monitor.read();assert.equal(scans,5);
 monitor.close();assert.equal(closed,1);
});

test('explicit declarations win and shared files retain all inferred owners in any order',()=>{
 const edges=['beta','other','alpha','beta'].map(from=>({from,to:'alpha',source:{file:'shared.js'}}));
 edges.push({from:'beta',to:'other',source:{file:'alpha.js'}});
 const run=edges=>dependencyIndex(city,{...network,edges});
 const expected=run(edges);
 for(const permutation of [[...edges].reverse(),[edges[4],edges[2],edges[3],edges[0],edges[1]],edges.slice(1)]){
  assert.deepEqual(run(permutation),expected);
 }
 assert.deepEqual(expected.owners['shared.js'],['alpha','beta','other']);
 assert.deepEqual(expected.owners['alpha.js'],['alpha']);
 assert.equal(expected.provenance['shared.js'].primary,null);
 assert.equal(expected.provenance['alpha.js'].basis,'node');
});

test('review hints never turn resource associations, deleted paths or neighbours into direct passes',()=>{
 const network={nodes:[{id:'desktop.overlay',checkIds:['eyra.execution-turn']}],edges:[]};
 const changes=[
  {file:'核心/OS/Client/Desktop/ui/folded-overlay.html',kind:'modified'},
  {file:'核心/OS/Client/Desktop/ui/dynamic-prompts.mjs',kind:'removed'},
  {file:'elsewhere/folded-overlay.html',kind:'modified'}];
 const report=impactOf({changes,network,index:dependencyIndex({buildings:[]},network)});
 assert.deepEqual(report.nodes,[]);assert.deepEqual(report.checks,[]);
 assert.equal(report.gaps.unmapped.length,3);
 assert.equal(report.files[0].review.kind,'surface');
 assert.ok(report.files[0].review.scenes.includes('eyra'));
 assert.equal(report.files[1].review.kind,'removed');assert.deepEqual(report.files[1].review.scenes,[]);
 assert.equal(report.files[2].review.kind,'unresolved');
});

test('verification covers runtime-loaded assets individually and keeps unknown inputs visible in batches',async()=>{
 const {planSmartVerification}=await import('./subsystem-index.mjs');
 const rows=[
  ['核心/OS/Config/运行参数.json','foundation'],
  ['核心/OS/Program/official/browser/ui/browser-guard.js','browser'],
  ['核心/OS/Agent/program/prompts/workspace.txt','studio'],
  ['核心/OS/Client/Desktop/ui/program-agent-window.mjs','eyra'],
  ['核心/OS/Program/official/link/product/runtime/coordination_core/jobs.py','link'],
  ['核心/OS/Theme/official/default/library/media.json','appearance'],
  ['中枢/AIDEBUG/local/subconscious.py','foundation'],
  ['中枢/AIDEBUG/foundation.cjs','foundation'],
  ['中枢/AIDEBUG/node-quality.mjs','center'],
 ];
 const graph={nodes:{},edges:[],checks:{}};
 for(const [file,scene] of rows){
  const result=planSmartVerification([file],{graph});
  assert.ok(result.replayScenes.includes(scene),file);
  assert.equal(result.unmapped.length,0,file);
 }
 const plan=planSmartVerification([rows[0][0],'中枢/AIDEBUG/novel.unlisted','other/folded-overlay.html'],{graph});
 assert.deepEqual(plan.unmapped.map(x=>x.file).sort(),['other/folded-overlay.html','中枢/AIDEBUG/novel.unlisted']);
 assert.equal(plan.needsExeRebuild,true);
});

test('real host preloads, overlays, browser shells, manifests, configs and prompts map to owning nodes without falsifying unreferenced files',async()=>{
 const {buildGraph,readCityGraph}=await import('./hub.mjs');
 const graph=buildGraph();
 const liveCity=readCityGraph(graph);
 const liveNetwork={
  nodes:Object.values(graph.nodes).map(n=>({...n,entry:n.source,checkIds:n.checks})),
  edges:graph.edges,
 };
 const liveIndex=dependencyIndex(liveCity,liveNetwork);
 const mappedTargets=[
  ['核心/OS/Client/Desktop/ui/hub-window.mjs','desktop.extensions'],
  ['核心/OS/Client/Desktop/ui/folded-overlay.mjs','desktop.overlay'],
  ['核心/OS/Client/Desktop/ui/program-agent-overlay.mjs','desktop.overlay'],
  ['核心/OS/Client/Desktop/ui/conversation.css','desktop.extensions'],
  ['核心/OS/Program/official/browser/ui/browser-shell.js','browser.surface'],
  ['核心/OS/Program/official/browser/ui/browser-panels.js','browser.surface'],
  ['核心/OS/Program/official/browser/ui/browser-guard.js','browser.surface'],
  ['核心/OS/Client/Desktop/src/browser-guard-preload.cjs','browser.surface'],
  ['核心/OS/Client/Desktop/src/browser-page-preload.cjs','browser.surface'],
  ['核心/OS/Config/运行参数.json','core.config'],
  ['核心/OS/Config/默认设置.json','core.config'],
  ['核心/OS/Config/提示词索引.json','core.config'],
  ['核心/OS/Config/终端配色.json','api.providers'],
  ['核心/OS/Agent/program/catalog.json','core.config'],
  ['核心/OS/Agent/program/prompts/center.txt','core.config'],
  ['核心/OS/Tool/base/official/apply_patch/manifest.json','core.rpc'],
  ['核心/OS/Tool/base/official/apply_patch/manual.txt','core.rpc'],
  ['核心/OS/Program/official/link/product/office/service/product_bridge/bridge.py','link.entry'],
 ];
 for(const [file,expectedNode] of mappedTargets){
  const imp=impactOf({changes:[],network:liveNetwork,index:liveIndex,checks:graph.checks,requested:[file]});
  assert.deepEqual(imp.gaps.unmapped,[],`expected ${file} to have static ownership`);
  assert(imp.nodes.some(n=>n.id===expectedNode),`expected ${file} to reach ${expectedNode}, got ${imp.nodes.map(n=>n.id).join(',')}`);
 }
 for(const unreferenced of [
  '核心/OS/Client/Desktop/ui/dynamic-prompts.mjs',
  '核心/OS/Client/Desktop/renderer/styles.css',
  '核心/OS/Program/workspace/project-plan.mjs',
 ]){
  const imp=impactOf({changes:[{file:unreferenced,kind:'modified'}],network:liveNetwork,index:liveIndex,checks:graph.checks});
  assert.deepEqual(imp.gaps.unmapped,[unreferenced],`unreferenced file ${unreferenced} must stay unmapped`);
 }
});

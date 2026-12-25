import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,writeFileSync,rmSync,readFileSync} from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {dispatcher,catalogue,workspaceBindings,physicalFiles,entryPaths,fileRole,projectAtlas,topologyMarkdown} from './project-atlas.mjs';
import {project,sha} from './project-sources.mjs';
import {planSmartVerification} from './subsystem-index.mjs';
import {dependencyIndex} from './workspace-impact.mjs';
import {buildGraph,readCityGraph} from './hub.mjs';
import {buildCodeCity} from './code-city.mjs';
import {collectFileStaticRefs} from '../Core/tools/stage-edition.mjs';

function fixture(actions,catalog,duplicate=''){
 const {scan,finish}=workspaceBindings();
 scan(dispatcher,[
  'func (w *Workspace) Call(ctx context.Context, action string) {',
  '\tif w.host.terminal {','\t\tswitch action {','\t\tcase "workspace.a":','\t\t}','\t}',
  '\tswitch action {','\tcase "matrix.events":',...actions.map(x=>'\tcase "workspace.'+x+'": // "workspace.other"'),'\t}','}',
  'func foo(){','\tswitch action {','\tcase "workspace.b":','\t}','}',
 ].join('\n'));
 scan(catalogue,'// add("ignored", "", nil)\n\tadd("'+catalog+'", "", nil)\n'+duplicate);
 scan('app/main.cjs','// "workspace.a"\ninvoke("workspace.a");invoke("workspace.a");');
 scan('app/main.test.mjs','invoke("workspace.a")');
 scan('中枢/AIDEBUG/replays.cjs','invoke("workspace.a")');
 scan('核心/OS/AIDEBUG/desktop-wire.cjs','invoke("workspace.a")');
 return finish();
}
test('an early rejection and a switch in another function do not count as dispatch',()=>{
 const {rows,problems}=fixture(['a','b'],'a b');
 assert.deepEqual(problems,[]);
 assert.equal(rows.length,2);
 assert.deepEqual(rows[0].dispatch,{file:dispatcher,line:9});
 assert.deepEqual(rows[0].mentions,[{file:'app/main.cjs',line:2}]);
 assert.deepEqual(rows[1].mentions,[]);
 const missing=fixture(['b'],'a');
 assert.equal(missing.problems.length,2);
 assert(missing.problems.some(p=>p.file===catalogue&&p.message.includes('workspace.a 缺少分发')));
 assert(missing.problems.some(p=>p.file===dispatcher&&p.message.includes('workspace.b 缺少目录登记')));
});
test('duplicate dispatch or registration and unsupported empty input are reported',()=>{
 const dup=fixture(['a','a'],'a','add("a", "", nil)');
 assert.deepEqual(dup.problems.map(p=>p.file),[dispatcher,catalogue]);
 assert.equal(workspaceBindings().finish().problems.length,1);
});
test('an entry crosses assets, follows cycles once, and skips unavailable imports',()=>{
 const imports=[['A','asset'],['asset','B'],['B','A'],['C','B'],['B','missing']]
  .map(([from,to])=>({from,to,available:to!=='missing'}));
 const e=entryPaths({imports,liveRoots:['A','C']});
 assert.deepEqual(e.get('B'),['A','C']);
 assert.deepEqual(e.get('asset'),['A','C']);
 assert(!e.has('missing'));
});
test('only enumerate physical delivery files, omitting private material and caches',()=>{
 const dir=mkdtempSync(path.join(os.tmpdir(),'aieyra-atlas-'));
 try{
  mkdirSync(path.join(dir,'.cache'));
  for(const key of ['.cache/test','.env.local','image.png'])writeFileSync(path.join(dir,key),'abc');
  const {rows,skipped}=physicalFiles(dir);
  assert.deepEqual(rows,[{path:'image.png',bytes:3}]);
  assert.equal(skipped.length,2);
  assert.equal(fileRole('核心/OS/Core/workspace_observe_test.go'),'测试及夹具');
  assert.equal(fileRole('中枢/AIDEBUG/code-city.json'),'生成地图');
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('preload discovery follows literal branches and leaves profile paths dynamic',()=>{
 const source=[
  "const a={preload:path.join(__dirname,custom?'a.cjs':kind?'b.cjs':name)};",
  "const b={shellPreload:require('node:path').join(__dirname,'c.cjs')};",
  "const c={preload:path.join(profile,'d.cjs')};",
  "const d={label:path.join(__dirname,'e.cjs')};",
 ].join('\n');
 const refs=includePreloads=>collectFileStaticRefs('host/main.cjs',source,{includePreloads})
  .filter(r=>r.kind==='preload').map(r=>[r.raw,r.line]);
 assert.deepEqual(refs(false),[]);
 assert.deepEqual(refs(true),[['./a.cjs',1],['./b.cjs',1],['./c.cjs',2]]);
});
test('current source, tests and program artwork remain distinguishable in the physical atlas',()=>{
 const graph=buildGraph(),city=readCityGraph(graph);
 const data=projectAtlas({graph,city});
 for(const target of ['Contracts/storage/ownership.cjs','Contracts/storage/migration.cjs',
   'Tool/presentation/value.mjs','Tool/workbox/presentation/desktop.mjs','Agent/official/Eyra/team/definition.json']){
  assert(graph.reachable.includes('核心/OS/'+target),target);
 }
 assert(graph.imports.some(e=>e.layer==='build'&&e.to==='中枢/依赖/acorn.mjs'));
 assert(!graph.reachable.includes('核心/main.cjs'));
 const network={nodes:Object.values(graph.nodes).map(n=>({...n,entry:n.source})),edges:graph.edges};
 const index=dependencyIndex(city,network);
 const reversed=dependencyIndex(city,{...network,edges:graph.edges.slice().reverse()});
 assert.deepEqual(index.owners,reversed.owners);
 const service='核心/OS/Program/official/link/product/office/service/main.py';
 for(const file of [service,'核心/OS/Program/official/link/product/office/web/project-board.mjs',
  '核心/OS/Program/workspace/board.mjs','核心/OS/Program/workspace/workspace.mjs']){
  assert(index.owners[file].length>=2,file);
 }
 for(const [file,scenes] of [[service,['link']],['中枢/UI/chat-tool-stream.mjs',['eyra','sera','browser','link','workspace','operations','reading']],
   ['核心/OS/API/request/schema.go',['models','eyra']],['核心/OS/Core/matrix_agent_runtime.go',['workspace','studio']],
   ['核心/OS/Program/contacts/contacts.mjs',['contacts']],['核心/OS/Program/workspace/iris.png',['capacity']],
   ['核心/OS/Client/Desktop/host/main.cjs',['link','topbar']]]){
  const plan=planSmartVerification([file],{graph});
  assert.deepEqual(plan.unmapped,[],file);
  for(const scene of scenes)assert(plan.replayScenes.includes(scene),file+' '+scene);
  if(file===service)assert(plan.commands.some(c=>c.stage==='link-service'));
  assert.deepEqual(plan,planSmartVerification([file],{graph:{...graph,edges:[...graph.edges].reverse()}}));
 }
 assert.equal(planSmartVerification(['unknown.file'],{graph}).unmapped.length,1);
 const doc=topologyMarkdown(graph);
 for(const [from,to,check] of [['core.rpc','matrix.computer','workspace.computer'],['matrix.computer','matrix.library','workspace.library']]){
  assert(graph.edges.some(edge=>edge.from===from&&edge.to===to&&edge.checks.includes(check)));
 }
 const tableRows=doc.split('\n').filter(line=>line.startsWith('| ')&&!line.startsWith('| 区域 ')&&!line.startsWith('| 起点 '));
 assert.equal(tableRows.length,Object.keys(graph.nodes).length+graph.edges.length);
 assert(!doc.includes('undefined'));
 assert(doc.includes(graph.nodes['core.launch'].source.file+'#L'+graph.nodes['core.launch'].source.line));
 assert.equal(data.matched,data.files);
 assert.equal(Object.values(data.count).reduce((v,n)=>v+n,0),data.files);
 assert.equal(data.files,new Set(data.rows.map(r=>r.path)).size);
 assert.equal(data.rows.filter(r=>r.board).length,city.totalFiles);
 assert.deepEqual(data.testParseNotes,[]);
 assert.deepEqual(data.unresolved,[]);
 assert.deepEqual(data.unresolvedOutsideEntries,[]);
 const map=new Map(data.rows.map(r=>[r.path,r]));
 assert(data.directoryRefs.some(r=>r.from==='中枢/AIDEBUG/project-sources.mjs'&&r.to==='./'&&r.available));
 assert(!graph.reachable.includes('./'));
 assert.equal(data.reachable,data.rows.filter(r=>r.entries.length).length);
 assert.equal(data.reachable,graph.reachable.length);
 assert.equal(data.fileReferences,data.rows.reduce((n,r)=>n+r.consumers.length,0));
 for(const row of data.rows)for(const ref of row.imports){
  assert(map.get(ref.file)?.consumers.some(r=>r.file===row.path&&r.line===ref.line&&r.kind===ref.kind),
   row.path+' L'+ref.line+' → '+ref.file);
 }
 const desktop='核心/OS/Client/Desktop/';
 assert(map.get(desktop+'ui/tooltip.mjs').consumers.some(r=>r.file==='中枢/AIDEBUG/foundation.cjs'&&r.base===desktop+'ui/index.html'));
 assert(map.get('中枢/Agent/brain-gateway.mjs').consumers.some(r=>r.file==='中枢/AIDEBUG/foundation.cjs'&&r.base!==desktop+'ui/index.html'));
 assert(map.get(desktop+'ui/chat-column.mjs').consumers.some(r=>r.file==='中枢/AIDEBUG/reading.cjs'&&r.base===desktop+'ui/index.html'));
 assert(map.get(desktop+'host/preload.cjs').entries.includes(desktop+'host/main.cjs'));
 assert(map.get(desktop+'node_modules/ssh2/lib/index.js').consumers.some(r=>r.file==='中枢/AIDEBUG/replays.cjs'));
 assert(!map.has(desktop+'host/cloud-control.cjs')&&!map.has(desktop+'host/runtime-env.cjs'));
 const iris=map.get('核心/OS/Program/workspace/iris.png');
 assert.equal(iris.sourceSHA256,sha(readFileSync(project(iris.path))));
 assert(!iris.board);
 const atlas=map.get('中枢/AIDEBUG/project-atlas.mjs');
 assert(atlas.testImports.some(x=>x.file==='中枢/AIDEBUG/project-atlas.test.mjs'));
 assert(!atlas.consumers.some(x=>x.file.endsWith('.test.mjs')));
 assert(map.get(dispatcher).package);
 const routes=data.rpc;
 assert(routes.length>0);
 for(const r of routes){
  assert(r.dispatch&&r.catalog,r.name);
  for(const {file,line} of [r.dispatch,r.catalog,...r.mentions]){
   assert(map.get(file).rpc.includes(r.name),file);
   const raw=readFileSync(project(file),'utf8').split('\n')[line-1];
   assert(raw.includes(file===catalogue?r.name.slice('workspace.'.length):r.name),file+' L'+line);
  }
 }
});

test('smart verification attributes nested UI modules via reverse import closure and offline buildCodeCity preserves Go package membership',()=>{
 const graph=buildGraph();
 for(const [file,expectedScene] of [
  ['核心/OS/Client/Desktop/ui/hub-window.mjs','center'],
  ['核心/OS/Client/Desktop/ui/folded-overlay.mjs','eyra'],
  ['核心/OS/Client/Desktop/ui/program-agent-overlay.mjs','eyra'],
  ['核心/OS/Program/official/browser/ui/browser-shell.js','browser'],
 ]){
  const plan=planSmartVerification([file],{graph});
  assert.deepEqual(plan.unmapped,[],file);
  assert(plan.replayScenes.includes(expectedScene),`${file} -> ${expectedScene}`);
  assert.deepEqual(plan,planSmartVerification([file],{graph:{...graph,edges:[...graph.edges].reverse()}}));
 }
 const offlineCity=buildCodeCity({graph,go:{error:'go toolchain offline',packages:[]}});
 assert.equal(offlineCity.goAvailable,false,'goAvailable must stay false when go list fails');
 assert(offlineCity.goPackages.length>0,'bundled goPackages fallback keeps offline package graph intact');
 assert(offlineCity.goPackages.some(p=>p.files.includes(dispatcher)),'dispatcher retains Go package membership offline');
});

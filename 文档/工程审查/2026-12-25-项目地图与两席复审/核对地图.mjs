// 按中枢正式入口读取一次源码。在复审目录运行也可，不写项目图，不启动应用。
import {readFileSync} from 'node:fs';
import {buildGraph,networkOf,readCityGraph} from '../../../中枢/AIDEBUG/hub.mjs';
import {projectAtlas,topologyMarkdown} from '../../../中枢/AIDEBUG/project-atlas.mjs';
import {project,sourceIdentity} from '../../../中枢/AIDEBUG/project-sources.mjs';
import edition from '../../../核心/OS/Client/Desktop/host/edition.cjs';

const read=f=>readFileSync(project(f),'utf8').replaceAll('\r','');
const topology='中枢/AIDEBUG/知识库/共识/04-拓扑节点与区域映射清单.md';
const base=sourceIdentity();
const graph=buildGraph(),net=networkOf(graph),city=readCityGraph(graph);
const match=edition.buildModuleMatcher(project('中枢/Core/editions'));
const atlas=projectAtlas({graph,city,moduleOf:file=>match({source:{file}}).module});
const deck=JSON.parse(read('中枢/Core/editions/research.json'));
const modules=JSON.parse(read('中枢/Core/editions/modules.json')).modules;
const build=JSON.parse(read('Aieyra OS.exe.build.json')).build;
const adjacency=new Map(net.nodes.map(n=>[n.id,new Set()]));
for(const {from,to} of graph.edges){
  adjacency.get(from)?.add(to);
  adjacency.get(to)?.add(from);
}
const reached=new Set(['core.launch']);
for(const id of reached)for(const other of adjacency.get(id)||[])reached.add(other);
const isolated=net.nodes.filter(n=>!reached.has(n.id)).map(n=>n.id);
const known=read(topology).trimEnd()===topologyMarkdown(graph).trimEnd();
const end=sourceIdentity();
const stable=[atlas.identity,end].every(s=>base.runtime===s.runtime&&base.scenario===s.scenario);
const consumers=path=>{
  const row=atlas.rows.find(r=>r.path===path);
  if(!row)return {path,missing:true};
  return {path,importsFrom:row.consumers.map(c=>c.file+'#L'+c.line),roots:row.entries};
};
const receipt={
  time:new Date().toISOString(),stable,source:atlas.identity,
  diskReceipt:{version:build.version,id:build.build_id,resourceMatch:build.runtime_digest===base.runtime},
  topology:{current:known,nodes:net.nodes.length,edges:graph.edges.length,
    undirectedFromLaunch:reached.size,isolated,missingCheckIds:graph.edges.filter(e=>!e.checks.length).length,
    bindingProblems:atlas.problems,unresolved:atlas.unresolved,unresolvedOutside:atlas.unresolvedOutsideEntries.length},
  code:{files:city.totalFiles,connections:city.totalEdges,reachable:atlas.reachable,components:city.components.length,
    goAvailable:atlas.goAvailable,packages:atlas.packages,workspaceRPC:atlas.rpc.length,declaredChecks:atlas.checks},
  modules:deck.modules.map(id=>{
    const def=modules.find(m=>m.id===id);
    return {id,title:def.title,requires:def.requires,nodes:net.nodes.filter(n=>n.module===id).map(n=>n.id)};
  }),
  review:['核心/OS/Client/Desktop/host/growth-surface.cjs','核心/OS/Client/Desktop/host/canvas-windows.cjs',
    '核心/OS/Program/official/link/product/office/web/project-feed.mjs',
    '核心/OS/Program/workspace/wire-routing.mjs','中枢/AIDEBUG/growth.mjs'].map(consumers)
};
console.log(JSON.stringify(receipt,null,2));
if(!stable||!known||!atlas.goAvailable||isolated.length||atlas.problems.length||atlas.unresolved.length)process.exitCode=1;

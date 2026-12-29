import fs from 'node:fs';
import path from 'node:path';
import {buildCodeCity} from './code-city.mjs';
import {project,sourceIdentity,sha,sameSources} from './project-sources.mjs';
import {diskBuild,resourceStatus} from './launch-status.mjs';
import {desktopFallback,snapshotValidity,snapshotSchema} from './snapshot.mjs';
import {changedFiles,dependencyIndex,impactOf,reviewStatus} from './workspace-impact.mjs';
import {defaultDocForNode,knowledgeDir} from './module-ledger.mjs';
import {reviewRoute} from './review-routes.mjs';

function readPublished(file){
 try{return JSON.parse(fs.readFileSync(file,'utf8'));}
 catch(error){return error.code==='ENOENT'?null:{};}
}
const digests=city=>Object.fromEntries(city.buildings.map(b=>[b.path,b.digest]));
function analyze({graph,inventory,network,published,checkRows=published?.checkRows}){
 const bundled=JSON.parse(fs.readFileSync(project('中枢/AIDEBUG/code-city.json'),'utf8'));
 // No subprocess or imported application source during passive indexing.
 const go={packages:bundled.goPackages.map(p=>({...p,compiledGo:p.files}))};
 const city=buildCodeCity({graph,go});
 const baseline=published?.schema===snapshotSchema&&published.workspaceIndex;
 const current=digests(city),packaged=digests(bundled);
 const changes=baseline?.files?changedFiles(baseline.files,inventory):changedFiles(packaged,current);
 const index=dependencyIndex(city,network),prior=baseline?.index||dependencyIndex(bundled,published?.network||network);
 // Static checks carry their authoritative location in the issued rows.
 const checks={...graph.checks};
 for(const row of Object.values(checkRows||{})){
  if(row.source==='static'&&row.definedAt&&!checks[row.id])checks[row.id]={source:row.definedAt,risk:row.risk};
 }
 const options={network,index,prior,checks};
 const delta=impactOf({...options,changes});
 const pending=new Map((baseline?.pending||[]).map(item=>[item.file,item]));
 for(const change of changes){
  const file=change.file;
  const original=pending.has(file)?pending.get(file).original:baseline?.files?.[file]??packaged[file]??null;
  if((inventory[file]??null)===original)pending.delete(file);
  else pending.set(file,{...change,original});
 }
 // Carry the last known owners of a removed source across repeated publications.
 for(const item of pending.values())if(!inventory[item.file]&&item.nodes?.length)index.owners[item.file]=item.nodes;
 const impact=impactOf({...options,changes:[...pending.values()]});
 const changesInGo=changedFiles(packaged,current).some(c=>c.file.endsWith('.go'));
 if(changesInGo)city.goAvailable=false;
 const workspace={basis:baseline?.files?'published':'bundled-code',changes,cityKey:sha(JSON.stringify(city)),
  go:changesInGo?'bundled-packages':'indexed',affected:impact.nodes.length,
  gaps:impact.gaps,problems:graph.problems.length,unresolved:graph.unresolved.length};
 return {city,index,delta,impact,pending,workspace,options};
}

// Only check publishes the comparison baseline. Reopening a window never
// acknowledges a change. A repeated check without new evidence retains scope.
export function recordWorkspace({graph,inventory,snapshot,snapshotPath}){
 const published=readPublished(snapshotPath);
 const {index,impact,pending,workspace,options}=analyze({graph,inventory,network:snapshot.network,published,checkRows:snapshot.checkRows});
 const open=[];
 for(const file of impact.files){
  if(file.checks.length&&file.checks.every(id=>['pass','na'].includes(snapshot.checkRows[id]?.state)))continue;
  open.push({...pending.get(file.file),nodes:file.nodes});
 }
 const scope=open.length===impact.files.length?impact:impactOf({...options,changes:open});
 snapshot.workspace={...workspace,pending:open.length,affected:scope.nodes.length,gaps:scope.gaps,
  counts:reviewStatus(snapshot,scope,snapshot.checkRows)};
 return {files:inventory,index,pending:open};
}

// Working-tree deltas use {file, kind}. Older callers may still supply a
// path or a string. Never deduplicate object coercions into "[object Object]".
export function verificationInputs(targets,changes){
 const files=(targets.length?targets:changes).map(row=>{
  const file=typeof row==='string'?row:row?.file??row?.path;
  if(typeof file!=='string'||!file.trim())throw Error('验证输入缺少文件路径或节点编号');
  return file.trim().replaceAll('\\','/').replace(/^\.\//,'');
 });
 return [...new Set(files)];
}

// A scene named at the edited source is more specific than ownership
// inferred through a shared IPC node. Neither is a receipt for the file.
export function reviewScope(scope,graph){
 const scenes=new Set(Object.values(graph.checks).map(c=>c.scene).filter(Boolean));
 const declarations=new Map(),first=new Set(),hints=new Set();
 function declare(file,scene){
  if(!file||!scenes.has(scene))return;
  if(!declarations.has(file))declarations.set(file,new Set());
  declarations.get(file).add(scene);
 }
 for(const check of Object.values(graph.checks))declare(check.source?.file,check.scene);
 for(const edge of graph.edges){
  for(const scene of edge.scenes||[])declare(edge.source?.file,scene);
  for(const id of edge.checks||[])declare(edge.source?.file,graph.checks[id]?.scene);
 }
 for(const row of scope.files){
  const own=declarations.get(row.file);
  // A shared stylesheet can reach every consumer of the shell. An explicit
  // resource hint is a better starting point, but is never an attestation.
  const hint=row.review||(!own&&!row.ownership?reviewRoute(row.file,row.kind):null);
  const manual=hint?.scenes.filter(scene=>scenes.has(scene))||[];
  const selected=own||new Set(manual.length?[]:row.checks.map(id=>graph.checks[id]?.scene).filter(Boolean));
  row.replay=manual.length?{basis:'hint',scenes:manual,guide:hint.guide,attested:false}:
   {basis:own?'source':selected.size?'owner':'none',scenes:[...selected].sort()};
  for(const scene of selected)first.add(scene);
  for(const scene of manual)hints.add(scene);
 }
 const related=scope.scenes.filter(scene=>scenes.has(scene)&&!first.has(scene)).sort();
 return {first:[...first].sort(),related,hints:[...hints].sort()};
}

// The static planner describes input types. Only the actual disk receipt
// can tell whether this workspace already has a matching candidate.
export function planForWorkspace(plan,review,candidate){
 const commands=[],deferredStages=[];
 const ready=candidate.state==='match'&&!candidate.alternate;
 for(const step of plan.commands){
  if(step.stage==='build'){
   if(candidate.state!=='match')deferredStages.push(step);
  }else if(step.stage==='replay'){
   const direct=review.first.some(scene=>step.command.endsWith(' replay '+scene+' --isolated'));
   (ready&&direct?commands:deferredStages).push(step);
  }else commands.push(step);
 }
 return {...plan,review,candidate,commands,deferredStages,inputRequiresBuild:plan.needsExeRebuild,
  needsExeRebuild:candidate.state==='mismatch'&&plan.needsExeRebuild};
}

export function scanWorkspace({exe,build,snapshotPath,revision,requested,planner},{buildGraph,networkOf,recentEvidence,mergeEvidence}){
 const published=readPublished(snapshotPath),inventory={},sources=sourceIdentity(inventory),disk=diskBuild(exe);
 build??=disk.build;
 const state=published?snapshotValidity(published,build,{sources,disk}):{state:'unknown',detail:'尚无检查快照，显示当前工程'};
 const receipts=state.state==='pass'?recentEvidence(published):[];
 if(!requested&&!receipts.length&&state.state==='pass'&&published.workspace?.cityKey){
  const city=JSON.parse(fs.readFileSync(project('中枢/AIDEBUG/code-city.json'),'utf8'));
  if(sha(JSON.stringify(city))===published.workspace.cityKey){
   const {workspaceIndex,...data}=published;
   return {city,status:{...data,snapshot:state,workspace:{...data.workspace,revision}}};
  }
 }
 const graph=buildGraph(),network=networkOf(graph);
 const result=analyze({graph,inventory,network,published});
 const {city,workspace,options}=result;
 const updated=receipts.length?mergeEvidence(graph,receipts,published,sources,disk):published;
 const currentFiles=result.impact.files.filter(file=>state.state!=='pass'||!file.checks.length||
   file.checks.some(id=>!['pass','na'].includes(updated.checkRows[id]?.state)));
 const impact=currentFiles.length===result.impact.files.length?result.impact:impactOf({...options,changes:currentFiles});
 if(!sameSources(sources,sourceIdentity()))throw Object.assign(Error('工程索引采集时文件发生变化'),{code:'SOURCE_CHANGED'});
 const {workspaceIndex:unused,...publishedData}=updated||{};
 const status=state.state==='pass'?{...publishedData,snapshot:state}:desktopFallback(network,build,state,published);
 status.workspace={...workspace,revision,pending:impact.files.length,affected:impact.nodes.length,gaps:impact.gaps,
  counts:reviewStatus(status,impact,updated?.checkRows),incoming:updated?.incoming};
 if(!requested)return {city,status};
 const scope=requested.length?impactOf({...options,changes:[],requested}):impact;
 const candidate=disk.state==='pass'?resourceStatus(disk.build,sources.runtime,disk):
  {state:'unknown',detail:disk.detail};
 candidate.buildId=disk.build?.build_id??null;
 // Commands generated by the planner launch the default desktop. Never
 // suggest them as checks of a different --exe supplied for inspection.
 const normPath=p=>{const r=path.resolve(String(p||''));return process.platform==='win32'?r.toLowerCase():r;};
 candidate.alternate=normPath(exe)!==normPath(project('Aieyra OS.exe'));
 if(planner){
  const inputs=verificationInputs(requested,workspace.changes);
  // Use the exact same graph and file list for scope and command selection.
  const target=requested.length?scope:result.delta;
  return planForWorkspace(planner(inputs,{graph}),reviewScope(target,graph),candidate);
 }
 const review=reviewScope(scope,graph);
 const rows=status.checkRows||{};
 for(const item of scope.nodes)item.guide=knowledgeDir+defaultDocForNode(item.id);
 const verification=scope.checks.map(id=>({id,state:rows[id]?.state||'unknown',scene:graph.checks[id]?.scene,
  risk:graph.checks[id]?.risk,observed:rows[id]?.observedState,lastRun:rows[id]?.finished}));
 // File coverage, node declarations and release receipts answer different
 // questions. An adjacent green scene cannot certify an unmapped file.
 const byState=list=>list.reduce((counts,value)=>{
  counts[value]=(counts[value]||0)+1;
  return counts;
 },{});
 const coverage={
  files:{changed:workspace.changes.length,pending:impact.files.length,scope:scope.files.length,
   unmapped:scope.gaps.unmapped.length,reviewHints:scope.files.filter(f=>f.replay.basis==='hint').length,removed:scope.files.filter(f=>f.review?.kind==='removed').length,withoutDirectCheck:scope.files.filter(f=>!f.checks.length).length},
  nodes:{scope:scope.nodes.length,unchecked:scope.gaps.unchecked.length},
  checks:{direct:byState(verification.filter(v=>scope.files.some(f=>f.checks.includes(v.id))).map(v=>v.state)),
   related:byState(verification.filter(v=>!scope.files.some(f=>f.checks.includes(v.id))).map(v=>v.state))},
  release:{state:state.state,buildId:build?.build_id,checks:byState(Object.values(rows).map(r=>r.state||'unknown'))}
 };
 for(const file of scope.files){
  const original=result.pending.get(file.file)?.original;
  file.evidence={original:original??null,current:inventory[file.file]??null,
   reason:file.checks.length?'direct-checks':file.nodes.length?'no-direct-check':'no-mapping',
   states:byState(file.checks.map(id=>rows[id]?.state||'unknown'))};
 }
 const scenes=requested.length?new Set([...review.first,...review.related]):new Set(Object.values(graph.checks).map(c=>c.scene));
 const inScope=new Set(scope.checks);
 const queue=[];
 for(const scene of scenes){
  const remaining=Object.values(graph.checks).filter(c=>c.scene===scene&&(!requested.length||inScope.has(c.id))&&!['pass','na'].includes(rows[c.id]?.state));
  if(!remaining.length)continue;
  const failed=remaining.filter(c=>rows[c.id]?.state==='fail').length;
  const previousFailure=remaining.filter(c=>rows[c.id]?.state==='expired'&&rows[c.id]?.observedState==='fail').length;
  const affected=remaining.filter(c=>inScope.has(c.id)).length;
  const critical=remaining.filter(c=>['high','blocking'].includes(c.risk)).length;
  queue.push({scene,remaining:remaining.length,failed,previousFailure,affected,critical});
 }
 queue.sort((a,b)=>b.failed-a.failed||b.previousFailure-a.previousFailure||b.affected-a.affected||b.critical-a.critical||a.scene.localeCompare(b.scene));
 return {schema:'aieyra.hub.context/1',buildId:build?.build_id,sources,snapshot:state,...status.workspace,
  mode:requested.length?'query':'pending',scope,coverage,verification,queue,
  reviewScenes:review.hints,review,candidate,
  diagnostics:{problems:graph.problems,unresolved:graph.unresolved.map(({from,to,line})=>({from,to,line}))},
  suggested:candidate.state==='match'&&!candidate.alternate?review.first.map(scene=>'node 中枢/AIDEBUG/hub.mjs replay '+scene+' --isolated'):[]};
}


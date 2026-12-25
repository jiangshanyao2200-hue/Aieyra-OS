import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {workerData,parentPort} from 'node:worker_threads';
import {buildGraph,findNodes,workingView,workspaceVerification,traverse,staticImpact} from './hub.mjs';
import {cityIndex} from './city-index.mjs';
import {buildCodeCity} from './code-city.mjs';
import {buildSubsystemCatalog} from './subsystem-index.mjs';
import {diagnoseRuntimeHealth,formatDoctorView} from './runtime-health.mjs';
import {project,root} from './project-sources.mjs';

function readSourcePreview(relPath,line=1){
 const target=String(relPath||'').replaceAll('\\','/').replace(/^\/+/,'');
 if(!target||target.includes('..')||path.isAbsolute(target))throw Error('仅支持工程相对路径，禁止路径穿越');
 const cityFile=project('中枢/AIDEBUG/code-city.json');
 if(!fs.existsSync(cityFile))throw Error('工程索引尚未就绪');
 const city=JSON.parse(fs.readFileSync(cityFile,'utf8'));
 const item=(city.buildings||[]).find(b=>b.path===target);
 if(!item)throw Error(`工程索引未登记该文件：${target}；请先用 find/city 查询有效源码路径`);
 const full=path.resolve(root,target);
 const verified=path.relative(root,full).replaceAll('\\','/');
 if(verified!==target)throw Error('源码路径越界，已拦截');
 const raw=fs.readFileSync(full,'utf8');
 const allLines=raw.split(/\r?\n/);
 const changed=Boolean(item.digest&&createHash('sha256').update(raw).digest('hex')!==item.digest);
 const anchor=Math.max(1,Math.min(allLines.length,Number(line)||1));
 const start=Math.max(0,anchor-8);
 const slice=allLines.slice(start,start+80);
 const numbered=slice.map((text,idx)=>`${start+idx+1}: ${text}`).join('\n').slice(0,8192);
 return {
  schema:'aieyra.center.source-preview/1',
  path:target,
  total_lines:allLines.length,
  start_line:start+1,
  end_line:start+slice.length,
  changed_since_index:changed,
  truncated:start>0||start+slice.length<allLines.length||numbered.length>=8192,
  preview:numbered,
 };
}

// Read the same indexed Go packages used by the live workspace. Never run
// a compiler, replay, entry point or shell on behalf of an RPC argument.
export function queryGraph({action,query,nodeId,targets,view,recentDays,path:filePath,line},options){
 if(action==='subsystems')return buildSubsystemCatalog();
 if(action==='doctor'){
  const full=diagnoseRuntimeHealth({profileDir:options?.profile,graph:buildGraph(),recentDays});
  return view&&view!=='full'?formatDoctorView(full,{view}):full;
 }
 if(action==='source_preview')return readSourcePreview(filePath,line);
 if(action==='plan_verify')return workspaceVerification(targets,options);
 if(action==='context')return workingView({...options,requested:targets||[]});
 const graph=buildGraph();
 if(action==='find')return findNodes(graph,query);
 const indexed=JSON.parse(fs.readFileSync(project('中枢/AIDEBUG/code-city.json'),'utf8'));
 const packages=indexed.goPackages||[];
 if(action==='city'){
  const city=buildCodeCity({graph,go:{packages:packages.map(p=>({...p,compiledGo:p.files}))}});
  const index=cityIndex(city,Object.values(graph.nodes).map(n=>({...n,entry:n.source,source:undefined})));
  const matches=index.find(query,Infinity),rows=matches.slice(0,24).map(row=>index.describe(row.id));
  return {files:city.totalFiles,components:city.components.length,links:city.edges.length,goAvailable:city.goAvailable,
   matched:matches.length,truncated:rows.length<matches.length,rows};
 }
 const node=graph.nodes[nodeId];
 if(!node)throw Error('节点不存在，请用 find 查询');
 const upstream=traverse(graph,[nodeId],true),downstream=traverse(graph,[nodeId],false);
 const imports=staticImpact(graph,node.source.file);
 const goPackage=packages.find(item=>item.files.includes(node.source.file));
 const goConsumers=goPackage?packages.filter(item=>item.imports.includes(goPackage.id)).map(item=>item.id):[];
 return {node,...action==='impact'?upstream:downstream,upstream:upstream.ids,downstream:downstream.ids,
  imports,goPackage,goConsumers,go:'indexed'};
}

if(workerData?.kind==='hub-query'){
 const result=queryGraph(workerData.args,workerData.options);
 // Source locations stay project-relative. No user profile URLs or receipts.
 const clean=JSON.stringify(result,(key,value)=>key==='url'||key==='observation'||key==='trace'?undefined:value);
 if(clean.length>210000)throw Error('查询结果超过通道容量，请缩小查询范围');
 parentPort.postMessage(JSON.parse(clean));
}

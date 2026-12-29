import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {workerData,parentPort} from 'node:worker_threads';
import {buildGraph,evaluateWorkspaceEvidence,findNodes,workingView,workspaceVerification,traverse,staticImpact} from './hub.mjs';
import {cityIndex} from './city-index.mjs';
import {buildCodeCity} from './code-city.mjs';
import {buildSubsystemCatalog} from './subsystem-index.mjs';
import {diagnoseRuntimeHealth,formatDoctorView} from './runtime-health.mjs';
import {readCenterTelemetry,readCoreRequestTelemetry,readHostResourceTelemetry} from './runtime-telemetry.mjs';
import {planEvidenceRefresh,readLocalRiskRanking} from './evidence-plan.mjs';
import {reviewList,reviewDigest} from './cultivation-review.mjs';
import {openCultivation} from './cultivation-store.mjs';
import {buildGrowthStatus,readLocalGrowthPulse} from './growth-report.mjs';
import {profileDir} from './desktop-status.mjs';
import {samePath} from './launch-status.mjs';
import {synthesizeHealPlan,quickHealPlan,diagnosePlanHealth} from './self-heal.mjs';
import {readHandoffSignals} from './agent-handoff.mjs';
import {project,root} from './project-sources.mjs';

let cachedCity=null;
function readIndexedCity(){
 const cityFile=project('中枢/AIDEBUG/code-city.json');
 if(!fs.existsSync(cityFile))throw Error('工程索引尚未就绪');
 const stat=fs.statSync(cityFile);
 if(cachedCity&&cachedCity.mtimeMs===stat.mtimeMs&&cachedCity.size===stat.size)return cachedCity.data;
 const data=JSON.parse(fs.readFileSync(cityFile,'utf8'));
 cachedCity={mtimeMs:stat.mtimeMs,size:stat.size,data};
 return data;
}

const MAX_PREVIEW_BYTES=2*1024*1024;
function readSourcePreview(relPath,line=1){
 const target=String(relPath||'').replaceAll('\\','/').replace(/^\/+/,'');
 if(!target||target.split('/').includes('..')||path.isAbsolute(target))throw Error('仅支持工程相对路径，禁止路径穿越');
 const city=readIndexedCity();
 const item=(city.buildings||[]).find(b=>b.path===target);
 if(!item)throw Error(`工程索引未登记该文件：${target}；请先用 find/city 查询有效源码路径`);
 const full=path.resolve(root,target);
 const verified=path.relative(root,full).replaceAll('\\','/');
 if(verified!==target)throw Error('源码路径越界，已拦截');
 const realRoot=fs.realpathSync(root);
 // Verify no ancestor segment under root is a symlink/junction before opening.
 let walk=root;
 for(const seg of target.split('/')){
  walk=path.join(walk,seg);
  let segStat;
  try{segStat=fs.lstatSync(walk);}catch{throw Error(`源码文件已不存在：${target}`);}
  if(segStat.isSymbolicLink())throw Error(`源码路径含符号链接，已拦截：${target}`);
 }
 let stat;
 try{stat=fs.lstatSync(full,{bigint:true});}catch{throw Error(`源码文件已不存在：${target}`);}
 if(!stat.isFile()||stat.isSymbolicLink())throw Error(`源码目标非普通文件，已拦截：${target}`);
 if(stat.size>MAX_PREVIEW_BYTES)throw Error(`源码文件超过预览上限（${MAX_PREVIEW_BYTES} 字节），已拦截：${target}`);
 const realFull=fs.realpathSync(full);
 const realRel=path.relative(realRoot,realFull);
 if(!realRel||path.isAbsolute(realRel)||realRel==='..'||realRel.startsWith('..'+path.sep))throw Error('源码真实路径越界，已拦截');
 const fd=fs.openSync(full,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0));
 let raw;
 try{
  const fst=fs.fstatSync(fd,{bigint:true});
  if(!fst.isFile()||fst.dev!==stat.dev||fst.ino!==stat.ino||fst.size>BigInt(MAX_PREVIEW_BYTES)){
   throw Error(`源码文件在读取前发生变化或超限，已拦截：${target}`);
  }
  const chunks=[];let total=0;const buf=Buffer.allocUnsafe(Math.min(65536,MAX_PREVIEW_BYTES+1));
  for(;;){
   const n=fs.readSync(fd,buf,0,Math.min(buf.length,MAX_PREVIEW_BYTES+1-total),null);
   if(n<=0)break;
   total+=n;
   if(total>MAX_PREVIEW_BYTES)throw Error(`源码文件超过预览上限（${MAX_PREVIEW_BYTES} 字节），已拦截：${target}`);
   chunks.push(Buffer.from(buf.subarray(0,n)));
  }
  raw=Buffer.concat(chunks,total).toString('utf8');
 }finally{
  fs.closeSync(fd);
 }
 const allLines=raw.split(/\r?\n/);
 const changed=Boolean(item.digest&&createHash('sha256').update(raw).digest('hex')!==item.digest);
 const anchor=Math.max(1,Math.min(allLines.length,Number(line)||1));
 const start=Math.max(0,anchor-8);
 const slice=allLines.slice(start,start+80);
 const joined=slice.map((text,idx)=>`${start+idx+1}: ${text}`).join('\n');
 const numbered=joined.slice(0,8192);
 return {
  schema:'aieyra.center.source-preview/1',
  path:target,
  total_lines:allLines.length,
  start_line:start+1,
  end_line:start+slice.length,
  changed_since_index:changed,
  truncated:start>0||start+slice.length<allLines.length||joined.length>8192,
  preview:numbered,
 };
}

// Read the same indexed Go packages used by the live workspace. Never run
// a compiler, replay, entry point or shell on behalf of an RPC argument.
export function queryGraph({action,query,nodeId,targets,view,recentDays,windowHours,maxRows,limit,path:filePath,line},options){
 if(action==='subsystems')return buildSubsystemCatalog();
 if(['evidence_plan','review_digest','growth_status','heal_plan'].includes(action)){
  const profile=options?.profile||'';
  let isLive=false;
  try{isLive=Boolean(!options?.isolated&&profile&&samePath(profile,profileDir()));}catch{}
  if(action==='heal_plan'&&view==='summary')return quickHealPlan({profile,exe:options?.exe,isLive,limit});
  const {graph,data,network,quality,buildId,reviewEvidence}=evaluateWorkspaceEvidence({
   exe:options?.exe,profile,snapshotPath:options?.snapshotPath,
  });
  const reviewReport=profile
   ?reviewList(profile,network,reviewEvidence)
   :{build:buildId,issue:reviewEvidence?.issue||null,revision:0,suppliers:[],items:[]};
  if(action==='review_digest')return reviewDigest(reviewReport);
  const riskRanking=isLive?readLocalRiskRanking():null;
  const evidencePlan=planEvidenceRefresh(network,data.rows,quality,{
   buildId,limit:action==='evidence_plan'?limit??12:6,riskRanking,reviewReport,
  });
  if(action==='evidence_plan')return evidencePlan;
  const localPulse=isLive?readLocalGrowthPulse():null;
  if(action==='heal_plan'){
   const finish=signals=>synthesizeHealPlan({
    doctor:diagnosePlanHealth({profileDir:profile,graph,build:data.build,sense:signals.sense}),
    evidence:{data,network,quality,profileDir:isLive?profile:null},
    ...signals,evidencePlan,workspace:data.resources?.state||'unknown',
    reviewDigest:reviewDigest(reviewReport),localPulse,graph,buildId,limit:limit??16,
   });
   if(!isLive)return finish({sense:{online:false,state:'not_read'},link:{office:'unavailable'}});
   return readHandoffSignals({profile,exe:options.exe,build:data.build,isLive}).then(finish);
  }
  let growthFlow=null;
  if(profile){
   let store;
   try{
    store=openCultivation(profile,{network,readOnly:true});
    growthFlow=store.owner({op:'snapshot',project:'os',view:'growth'});
   }catch{growthFlow=null;}
   finally{store?.close();}
  }
  return buildGrowthStatus({
   buildId,
   growthFlow,
   reviewDigest:reviewDigest(reviewReport),
   localPulse,
   evidencePlan,
   programs:{state:'unavailable',completed:null,total:null,stage:null},
  });
 }

 if(action==='telemetry'){
  const opts={force:true};
  if(windowHours!==undefined)opts.windowMs=windowHours*3600*1000;
  if(maxRows!==undefined)opts.maxRows=maxRows;
  if(view==='requests')return readCoreRequestTelemetry(options?.profile,opts);
  if(view==='host')return readHostResourceTelemetry(options?.profile,opts);
  return readCenterTelemetry(options?.profile,opts);
 }
 if(action==='doctor'){
  const full=diagnoseRuntimeHealth({profileDir:options?.profile,graph:buildGraph(),recentDays});
  return view&&view!=='full'?formatDoctorView(full,{view}):full;
 }
 if(action==='source_preview')return readSourcePreview(filePath,line);
 if(action==='plan_verify')return workspaceVerification(targets,options);
 if(action==='context')return workingView({...options,requested:targets||[]});
 const graph=buildGraph();
 if(action==='find')return findNodes(graph,query);
 const indexed=readIndexedCity();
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
 const result=await queryGraph(workerData.args,workerData.options);
 // Source locations stay project-relative. No user profile URLs or receipts.
 const clean=JSON.stringify(result,(key,value)=>key==='url'||key==='observation'||key==='trace'?undefined:value);
 if(Buffer.byteLength(clean,'utf8')>210000)throw Error('查询结果超过通道容量，请缩小查询范围');
 parentPort.postMessage(JSON.parse(clean));
}

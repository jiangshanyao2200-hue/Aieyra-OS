// AI-NODE: hub.ecosystem | Aieyra OS - 中枢 - Agent - Link 统一生态门面 | 中枢/Agent/ecosystem.mjs | center.map
// AI-CHAIN: hub.ecosystem -> hub.agent-bridge | 汇聚四端态势、极简入驻清单、精准验证与脱敏脉动 | center | center.map
// AI-CHAIN: hub.ecosystem -> hub.subsystems | 复用中枢子系统目录与增量影响面规划 | center | center.map
// AI-CHAIN: hub.ecosystem -> hub.runtime-health | 接入运行态日志、配置完整度与盲区体检 | center | center.map
// AI-CHAIN: hub.ecosystem -> hub.runtime-telemetry | 汇总真实 Core 请求与宿主资源遥测到生态状态与脉动 | center | center.map
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFile,spawnSync} from 'node:child_process';
import {promisify} from 'node:util';
const execFileAsync=promisify(execFile);
import {BrainGatewayClient,defaultGatewayStateFile} from './brain-gateway.mjs';
import {
 connectDesktop,
 discoverCore,
 isLiveResearchProfile,
 REPO_ROOT,
 resolveResearchProfileDir,
} from './shell-client.mjs';
import {buildGraph,evaluateWorkspaceEvidence,workspaceVerification} from '../AIDEBUG/hub.mjs';
import {readLinkSummary} from '../AIDEBUG/link-status.mjs';
import {readHandoffSignals} from '../AIDEBUG/agent-handoff.mjs';
import {readCenterTelemetry,readTelemetry,telemetryFile} from '../AIDEBUG/runtime-telemetry.mjs';
import {diagnoseRuntimeHealth} from '../AIDEBUG/runtime-health.mjs';
import {readSystemErrorPage} from '../AIDEBUG/system-error-records.mjs';
import {buildSubsystemCatalog} from '../AIDEBUG/subsystem-index.mjs';
import {planEvidenceRefresh,readLocalRiskRanking} from '../AIDEBUG/evidence-plan.mjs';
import {reviewList,reviewDigest} from '../AIDEBUG/cultivation-review.mjs';
import {openCultivation} from '../AIDEBUG/cultivation-store.mjs';
import {buildGrowthStatus,readLocalGrowthPulse} from '../AIDEBUG/growth-report.mjs';
import {readAgentGrowth} from '../AIDEBUG/agent-evidence.mjs';
import {dataDir} from '../AIDEBUG/desktop-status.mjs';
import {diagnosePlanHealth,synthesizeHealPlan,quickHealPlan} from '../AIDEBUG/self-heal.mjs';

export const DEFAULT_GATEWAY_STATE=defaultGatewayStateFile();

// Keep manifest under 2 KB so any newly joining Agent gets the entire
// OS-Center-Agent-Link operating contract in one ultra-cheap call.
export function ecosystemManifest(){
 return {
  schema:'aieyra.ecosystem.manifest/1',
  loop:'Aieyra OS <-> Center <-> Agent <-> Link',
  commands:{
   handoff:'node ./中枢/AIDEBUG/hub.mjs consensus 接手 [M01..M12] --json',
   status:'node ./中枢/Agent/cli.mjs eco status [--profile-dir <dir>]',
   doctor:'node ./中枢/Agent/cli.mjs eco doctor [--profile-dir <dir>]',
   evidence:'node ./中枢/Agent/cli.mjs eco evidence [--limit N]',
   heal:'node ./中枢/Agent/cli.mjs eco heal [--limit N]',
   review:'node ./中枢/Agent/cli.mjs eco review',
   growth:'node ./中枢/Agent/cli.mjs eco growth',
   verify:'node ./中枢/Agent/cli.mjs eco verify [files...] [--run]',
   pulse:'node ./中枢/Agent/cli.mjs eco pulse [--profile-dir <dir>]',
   subsystems:'node ./中枢/AIDEBUG/hub.mjs subsystems --json',
   core_compact:'node ./中枢/Agent/cli.mjs shell rpc describe --args \'{"compact":true}\'',
   core_schema:'node ./中枢/Agent/cli.mjs shell rpc describe --args \'{"action":"workspace.turn_usage"}\'',
   desktop_describe:'node ./中枢/Agent/cli.mjs shell desktop describe',
   sandbox:'node ./中枢/Agent/cli.mjs sandbox start --realistic-models --protocol responses',
   replay:'node ./中枢/AIDEBUG/hub.mjs replay <scene> --isolated',
   link_status:'node ./中枢/AIDEBUG/hub.mjs link --json',
   mcp:'node ./中枢/Agent/cli.mjs mcp [--enable-sandbox]',
  },
  invariants:[
   'Use compact describe first; fetch single action schemas on demand.',
   'Mutating UI/RPC/brain-bind actions run in isolated sandbox only.',
   'Claim file paths in Link Office (begin) before edits and release (finish) after.',
   'Run Windows builds/scripts silently via quiet.ps1; never spawn visible GUI windows.',
   'Center respects M08 zero idle rAF: pulses reflect observed traffic and auto-settle.',
  ],
 };
}

async function probeGateway(stateFile=DEFAULT_GATEWAY_STATE){
 if(!stateFile||!fs.existsSync(stateFile))return {online:false,reason:'state_file_missing'};
 try{
  const client=BrainGatewayClient.fromStateFile(stateFile);
  const [health,audit]=await Promise.all([client.health(),client.audit().catch(()=>null)]);
  const summary=audit?.audit??audit;
  const failedTurns=summary?.byProtocol
   ?Object.values(summary.byProtocol).reduce((n,row)=>n+(Number(row?.failed)||0),0)
   :(Number(summary?.failedTurns)||0);
  return {
   online:true,
   mode:health?.mode||null,
   port:health?.port||null,
   turns:health?.totalTurns??health?.turns??summary?.totalTurns??0,
   pending:health?.pendingTurns??health?.pending??summary?.pendingTurns??0,
   auditPassed:summary?.allPassed??null,
   failedTurns,
  };
 }catch(err){
  return {online:false,reason:err?.message||'gateway_unreachable'};
 }
}

function readProfileTelemetry(profileDir){
 try{
  if(isLiveResearchProfile(profileDir))return null;
  const file=path.join(profileDir,telemetryFile);
  if(!fs.existsSync(file))return null;
  const stat=fs.lstatSync(file);
  if(!stat.isFile()||stat.size>65536)return null;
  return readTelemetry(JSON.parse(fs.readFileSync(file,'utf8')));
 }catch{
  return null;
 }
}

async function readDesktopConsoleErrors(deskRes){
 if(!deskRes?.online)return {errors:[],stats:null};
 try{
  const res=await deskRes.uiAct({action:'console_errors',surface:'all'});
  return {errors:Array.isArray(res?.errors)?res.errors:[],stats:res?.stats||null};
 }catch{
  try{
   const res=await deskRes.uiAct({action:'console_errors',surface:'home'});
   return {errors:Array.isArray(res?.errors)?res.errors:[],stats:null};
  }catch{
   return {errors:[],stats:null};
  }
 }
}

function readCoreSystemErrors(coreRes){
 return readSystemErrorPage(coreRes?.online?coreRes.client.call.bind(coreRes.client):null);
}

export function projectTurnUsageSummary(bill){
 if(!bill||typeof bill!=='object')return null;
 const u=bill.usage&&typeof bill.usage==='object'?bill.usage:null;
 const reported=Number.isFinite(u?.reported)?u.reported:0;
 const estimated=Number.isFinite(u?.estimated)?u.estimated:0;
 const unknown=Number.isFinite(u?.unknown)?u.unknown:0;
 const hasKnownTokens=u?(reported>0||estimated>0||(reported===0&&estimated===0&&unknown===0&&u.complete===true)):false;
 return {
  totalTurns:Number.isFinite(bill.total)?bill.total:0,
  inputTokens:hasKnownTokens&&Number.isFinite(u?.input_tokens)?u.input_tokens:null,
  cachedTokens:u?.cached_known===true&&Number.isFinite(u?.cached_tokens)?u.cached_tokens:null,
  outputTokens:hasKnownTokens&&Number.isFinite(u?.output_tokens)?u.output_tokens:null,
  reportedSamples:reported,
  estimatedSamples:estimated,
  unknownSamples:unknown,
  complete:typeof u?.complete==='boolean'?u.complete:null,
 };
}

function projectPulseTelemetry(raw){
 if(!raw||typeof raw!=='object')return {requests:null,host:null,correlations:[]};
 const req=raw.requests;
 const host=raw.host;
 return {
  requests:req?{
   freshness:req.freshness||'unavailable',
   state:req.state||'unknown',
   sampleCount:req.sampleCount||0,
   latestAt:req.latestAt||null,
   outcomes:{
    succeeded:req.outcomes?.succeeded||0,
    retried:req.outcomes?.retried||0,
    stream_error:req.outcomes?.stream_error||0,
    cancelled:req.outcomes?.cancelled||0,
    failed:req.outcomes?.failed||0,
    unknown:req.outcomes?.unknown||0,
   },
   usage:{
    reportedCount:req.usage?.reportedCount||0,
    estimatedCount:req.usage?.estimatedCount||0,
    unknownCount:req.usage?.unknownCount||0,
    reportedInput:req.usage?.reported?.input??null,
    reportedOutput:req.usage?.reported?.output??null,
    estimatedInput:req.usage?.estimated?.input??null,
    estimatedOutput:req.usage?.estimated?.output??null,
    cacheRate:req.usage?.reported?.cacheRate??null,
   },
   ttftFirstByteP50Ms:req.ttft?.firstByteMs?.p50??null,
   ttftFirstEventP50Ms:req.ttft?.firstEventMs?.p50??null,
   retryAttempts:req.retries?.attempts||0,
  }:null,
  host:host?{
   freshness:host.freshness||'unavailable',
   state:host.state||'unknown',
   sampledAt:host.sampledAt||null,
   cpuPercent:host.resources?.cpuPercent??null,
   memoryUsedPercent:host.resources?.memoryUsedPercent??null,
   diskUsedPercent:host.storage?.diskUsedPercent??null,
   diskAvailableBytes:host.storage?.diskAvailableBytes??null,
   externalInterfaces:host.network?.externalInterfaces??null,
   anomalyCodes:(host.anomalies||[]).map(a=>a.code),
  }:null,
  correlations:(raw.correlations||[]).map(c=>({
   code:c.code,
   inferred:true,
   basis:'cross_signal',
   severity:c.severity||'advisory',
   nodeIds:Array.isArray(c.nodeIds)?c.nodeIds:[],
   detail:c.detail||'',
  })),
 };
}

async function readDoctorInputs(profileDir,gatewayStateFile){
 const [coreRes,deskRes,gateway]=await Promise.all([
  discoverCore(profileDir).catch(err=>({online:false,reason:err?.message||'core_error'})),
  connectDesktop(profileDir).catch(err=>({online:false,reason:err?.message||'desktop_error'})),
  probeGateway(gatewayStateFile),
 ]);
 let consoleRes={errors:[],stats:null};
 if(deskRes.online){
  try{consoleRes=await readDesktopConsoleErrors(deskRes);}
  finally{deskRes.close();}
 }
 const {records:coreErrors,counts:coreErrorPage}=await readCoreSystemErrors(coreRes);
 return {
  consoleErrors:consoleRes.errors,
  coreErrors,coreErrorPage:coreRes.online?coreErrorPage:undefined,
  live:{
   isLiveProfile:isLiveResearchProfile(profileDir),
   coreOnline:Boolean(coreRes.online),
   coreErrorPage,
   desktopOnline:Boolean(deskRes.online),
   consoleErrorCount:consoleRes.errors.length,
   consoleErrorStats:consoleRes.stats,
   gatewayOnline:Boolean(gateway.online),
   gatewayFailedTurns:gateway.failedTurns??0,
  },
 };
}

export async function ecosystemDoctor({
 profileDir=resolveResearchProfileDir(),
 gatewayStateFile=DEFAULT_GATEWAY_STATE,
 graph,
 recentDays,
 now,
}={}){
 const {live,...inputs}=await readDoctorInputs(profileDir,gatewayStateFile);
 return {...diagnoseRuntimeHealth({profileDir,graph:graph||buildGraph(),recentDays,now,...inputs}),live};
}

export async function ecosystemStatus({
 profileDir=resolveResearchProfileDir(),
 gatewayStateFile=DEFAULT_GATEWAY_STATE,
 now,
}={}){
 const clockMs=Number.isFinite(now)?now:Date.now();
 const [coreRes,deskRes,gateway,link]=await Promise.all([
  discoverCore(profileDir).catch(err=>({online:false,reason:err?.message||'core_error'})),
  connectDesktop(profileDir).catch(err=>({online:false,reason:err?.message||'desktop_error'})),
  probeGateway(gatewayStateFile),
  readLinkSummary(profileDir).catch(()=>({office:'unconfirmed',board:'unavailable',queue:{state:'unavailable',jobs:[]}})),
 ]);

 let desktopSummary={online:false,reason:deskRes.reason||'offline'};
 let consoleRes={errors:[],stats:null};
 if(deskRes.online){
  try{
   const [desc,health,consoleErr]=await Promise.all([
    deskRes.describe().catch(()=>null),
    deskRes.programCheck({module:'hub',operation:'health'}).catch(()=>null),
    readDesktopConsoleErrors(deskRes),
   ]);
   consoleRes=consoleErr;
   desktopSummary={
    online:true,
    isolatedSandbox:Boolean(desc?.isolated_sandbox),
    writeActionsEnabled:Boolean(desc?.write_actions_enabled),
    hubQueryActions:desc?.hub_query||[],
    hubHealth:health?{
     buildAligned:health.build?.aligned??null,
     situation:health.situation||null,
     runtimeErrors:health.runtimeErrors||consoleRes.stats||null,
     telemetry:health.telemetry?{
      state:health.telemetry.state,
      summary:health.telemetry.summary,
      cachePercent:health.telemetry.cachePercent,
     }:null,
     requestTelemetry:health.requestTelemetry?{
      freshness:health.requestTelemetry.freshness,
      state:health.requestTelemetry.state,
      sampleCount:health.requestTelemetry.sampleCount??0,
     }:null,
     hostTelemetry:health.hostTelemetry?{
      freshness:health.hostTelemetry.freshness,
      state:health.hostTelemetry.state,
      anomalyCodes:(health.hostTelemetry.anomalies||[]).map(a=>a.code),
     }:null,
    }:null,
   };
  }finally{
   deskRes.close();
  }
 }

 const {records:coreErrors,counts:coreErrorPage}=await readCoreSystemErrors(coreRes);
 const doctor=diagnoseRuntimeHealth({
  profileDir,
  graph:buildGraph(),
  consoleErrors:consoleRes.errors,
  coreErrors,coreErrorPage:coreRes.online?coreErrorPage:undefined,
  now:clockMs,
 });
 const runtimeDoctor={
  coreErrorPage,
  severity:doctor.severity,
  incidents:doctor.incidents,
  warnings:doctor.warnings,
  summary:doctor.summary,
  activeSystemErrors:doctor.logs?.activeSystemErrors??0,
  unreadSystemErrors:doctor.logs?.unreadSystemErrors??0,
  recentFailureDumps:doctor.logs?.recentFailureDumps??0,
  hostErrors:doctor.logs?.hostErrorCount??0,
  configIssues:(doctor.config?.stats?.errorIssues||0)+(doctor.config?.stats?.warningIssues||0),
  matureBlindSpots:doctor.blindSpots?.matureZeroCheckCount??0,
  telemetry:doctor.telemetry||null,
  topAlerts:doctor.topAlerts.slice(0,5),
 };

 const catalog=buildSubsystemCatalog();
 const coreSummary=coreRes.online?{
  online:true,
  pid:coreRes.info?.pid??null,
  sessionId:coreRes.info?.sessionId||null,
  describeMode:coreRes.describe?.mode||'full',
  actionCount:Array.isArray(coreRes.describe?.actions)?coreRes.describe.actions.length:0,
 }:{online:false,reason:coreRes.reason||'offline'};

 const linkSummary={
  office:link.office||'offline',
  board:link.board||'unavailable',
  members:link.members??0,
  over600Seats:link.perception?.awaitingAck?.over600Seats??null,
  dependencies:link.perception?.blocking?.dependencies??null,
  states:link.states||{},
  tasks:link.tasks??0,
  reservations:link.reservations??null,
  issues:link.issues??null,
  buildQueue:link.queue?.state||'unavailable',
  activeJobs:Array.isArray(link.queue?.jobs)?link.queue.jobs.length:0,
 };

 const ready=Boolean(coreSummary.online&&desktopSummary.online);
 const nextHint=doctor.incidents>0
  ?`Active runtime incidents detected (${doctor.incidents}); run cli.mjs eco doctor for node-attributed details.`
  :!ready
   ?'Start an isolated sandbox (cli.mjs sandbox start) or open Aieyra OS to inspect live runtime.'
   :desktopSummary.isolatedSandbox
    ?'Isolated bidirectional cockpit ready (UI act + protocol audit + hub_query enabled).'
    :'Daily profile connected in safe read-only mode; use sandbox start for mutating tests.';

 return {
  schema:'aieyra.ecosystem.status/1',
  observedAt:new Date(clockMs).toISOString(),
  isLiveProfile:isLiveResearchProfile(profileDir),
  readyForBidirectionalDev:ready,
  nextHint,
  runtimeDoctor,
  telemetry:doctor.telemetry||null,
  core:coreSummary,
  desktop:desktopSummary,
  gateway,
  link:linkSummary,
  center:{
   totalFiles:catalog.totalFiles,
   totalKB:catalog.totalKB,
   unclassified:catalog.unclassified.length,
   subsystems:catalog.subsystems.map(s=>({id:s.id,label:s.label,files:s.fileCount,kb:s.kb})),
  },
 };
}

function resolveSafeRepoCwd(rel,confinedPrefix=''){
 const raw=String(rel||'.').trim().replaceAll('\\','/');
 if(!raw||raw.includes('\0')||path.isAbsolute(raw)||/^[A-Za-z]:/.test(raw))throw Error('非法工作目录路径');
 const norm=path.posix.normalize(raw);
 if(norm==='..'||norm.startsWith('../')||norm.split('/').includes('..'))throw Error('工作目录越界');
 const rootReal=fs.realpathSync(REPO_ROOT);
 const baseReal=confinedPrefix?fs.realpathSync(path.resolve(REPO_ROOT,confinedPrefix)):rootReal;
 const full=path.resolve(REPO_ROOT,norm);
 const real=fs.realpathSync(full);
 const inside=path.relative(baseReal,real);
 if(inside.startsWith('..')||path.isAbsolute(inside))throw Error('工作目录超出允许边界');
 return real;
}

function sanitizeVerifyTargets(targets){
 const input=Array.isArray(targets)?targets:[];
 const normalized=[];
 const rejected=[];
 for(const v of input){
  const raw=String(v||'').trim().replaceAll('\\','/');
  if(!raw||raw.includes('\0')||raw.startsWith('/')||/^[A-Za-z]:/.test(raw)||raw.split('/').includes('..')){
   if(raw)rejected.push(raw);
   continue;
  }
  const norm=path.posix.normalize(raw).replace(/^\.\//,'');
  if(!norm||norm==='.'||norm==='..'||norm.startsWith('../')||norm.split('/').includes('..')){
   rejected.push(raw);
   continue;
  }
  normalized.push(norm);
 }
 return {normalized,rejected};
}

function rejectedVerifyResult(rejected){
 return {
  schema:'aieyra.ecosystem.verify/1',
  executed:false,
  status:'rejected',
  ok:false,
  error:'存在无效或越界的验证目标，已拒绝执行',
  rejectedTargets:rejected,
  plan:{targets:[],goPackages:[],desktopChecks:[],nodeTests:[],commands:[],unmapped:[],deferredStages:[]},
  results:[],
  deferredStages:[],
 };
}

function finalizeVerifyResult(plan,results){
 const status=!results.length?'no-checks':results.some(r=>!r.ok)?'failed':plan.unmapped.length?'unmapped':'local-pass';
 const deferredStages=[...plan.deferredStages];
 for(const step of plan.commands){
  if(step.stage==='go')deferredStages.push({...step,command:'go test -count=1 ./...'});
  else if(step.stage==='desktop')deferredStages.push({...step,command:'node ./tools/check.cjs test'});
  else if(step.stage!=='node-unit'||!results.some(r=>r.stage==='node-unit'))deferredStages.push(step);
 }
 return {
  schema:'aieyra.ecosystem.verify/1',
  executed:results.length>0,status,ok:status==='local-pass',
  plan,
  results,
  deferredStages,
 };
}

export function ecosystemVerify(targets=[],{run=false,stage='unit',exe=path.join(REPO_ROOT,'Aieyra OS.exe'),timeoutMs=120000}={}){
 const {normalized,rejected}=sanitizeVerifyTargets(targets);
 if(rejected.length||(Array.isArray(targets)&&targets.length>0&&!normalized.length)){
  return rejectedVerifyResult(rejected);
 }
 const plan=workspaceVerification(normalized,{exe});
 if(!run)return {schema:'aieyra.ecosystem.verify/1',executed:false,plan};

 const results=[];
 const runStep=(stepStage,cwd,cmd,args,confined='')=>{
  const started=Date.now();
  let safeCwd;
  try{safeCwd=resolveSafeRepoCwd(cwd,confined);}catch(err){
   results.push({stage:stepStage,cwd,command:[cmd,...args].join(' '),ok:false,exitCode:1,durationMs:0,output:String(err.message||err)});
   return;
  }
  const r=spawnSync(cmd,args,{cwd:safeCwd,encoding:'utf8',windowsHide:true,timeout:timeoutMs,maxBuffer:4*1024*1024});
  const ok=(r.status??1)===0&&!r.error;
  results.push({
   stage:stepStage,
   cwd,
   command:[cmd,...args].join(' '),
   ok,
   exitCode:r.status??1,
   durationMs:Date.now()-started,
   output:((r.stdout||'')+(r.stderr||'')+(r.error?'\n'+r.error.message:'')).trim().slice(-1200),
  });
 };

 for(const pkg of plan.goPackages){
  runStep('go-vet',pkg,'go',['vet','./...'],'核心/OS');
 }
 if(plan.desktopChecks.includes('syntax')){
  runStep('desktop-syntax','核心/OS/Client/Desktop','node',['./tools/check.cjs','syntax'],'核心/OS/Client/Desktop');
 }
 if(stage!=='syntax'&&plan.nodeTests.length){
  runStep('node-unit','.','node',['--test',...plan.nodeTests.map(f=>'./'+f)]);
 }
 return finalizeVerifyResult(plan,results);
}

export async function ecosystemVerifyAsync(targets=[],{run=false,stage='unit',exe=path.join(REPO_ROOT,'Aieyra OS.exe'),timeoutMs=120000}={}){
 const {normalized,rejected}=sanitizeVerifyTargets(targets);
 if(rejected.length||(Array.isArray(targets)&&targets.length>0&&!normalized.length)){
  return rejectedVerifyResult(rejected);
 }
 const plan=workspaceVerification(normalized,{exe});
 if(!run)return {schema:'aieyra.ecosystem.verify/1',executed:false,plan};

 const results=[];
 const runStep=async(stepStage,cwd,cmd,args,confined='')=>{
  const started=Date.now();
  let safeCwd;
  try{safeCwd=resolveSafeRepoCwd(cwd,confined);}catch(err){
   results.push({stage:stepStage,cwd,command:[cmd,...args].join(' '),ok:false,exitCode:1,durationMs:0,output:String(err.message||err)});
   return;
  }
  try{
   const {stdout,stderr}=await execFileAsync(cmd,args,{cwd:safeCwd,encoding:'utf8',windowsHide:true,timeout:timeoutMs,maxBuffer:4*1024*1024});
   results.push({
    stage:stepStage,cwd,command:[cmd,...args].join(' '),ok:true,exitCode:0,
    durationMs:Date.now()-started,output:((stdout||'')+(stderr||'')).trim().slice(-1200),
   });
  }catch(err){
   results.push({
    stage:stepStage,cwd,command:[cmd,...args].join(' '),ok:false,
    exitCode:typeof err?.code==='number'?err.code:1,
    durationMs:Date.now()-started,
    output:((err?.stdout||'')+(err?.stderr||'')+(err?.message?'\n'+err.message:'')).trim().slice(-1200),
   });
  }
 };

 for(const pkg of plan.goPackages){
  await runStep('go-vet',pkg,'go',['vet','./...'],'核心/OS');
 }
 if(plan.desktopChecks.includes('syntax')){
  await runStep('desktop-syntax','核心/OS/Client/Desktop','node',['./tools/check.cjs','syntax'],'核心/OS/Client/Desktop');
 }
 if(stage!=='syntax'&&plan.nodeTests.length){
  await runStep('node-unit','.','node',['--test',...plan.nodeTests.map(f=>'./'+f)]);
 }
 return finalizeVerifyResult(plan,results);
}

export async function ecosystemPulse({
 profileDir=resolveResearchProfileDir(),
 gatewayStateFile=DEFAULT_GATEWAY_STATE,
 now,
}={}){
 const clockMs=Number.isFinite(now)?now:Date.now();
 const [coreRes,gateway,link]=await Promise.all([
  discoverCore(profileDir).catch(()=>({online:false})),
  probeGateway(gatewayStateFile),
  readLinkSummary(profileDir).catch(()=>({office:'offline',states:{},queue:{state:'unavailable',jobs:[]}})),
 ]);
 let usage=null;
 if(coreRes.online){
  try{
   const bill=await coreRes.client.turnUsage({limit:20});
   usage=projectTurnUsageSummary(bill);
  }catch{}
 }
 const wire=readProfileTelemetry(profileDir);
 let rawCenterTelemetry=null;
 try{rawCenterTelemetry=readCenterTelemetry(profileDir,{force:true,now:clockMs});}catch{rawCenterTelemetry=null;}
 const centerTel=projectPulseTelemetry(rawCenterTelemetry);
 const activeRoutes=[];
 if(wire){
  activeRoutes.push({from:'core.provider',to:'core.codec',kind:wire.state==='fail'?'error':'signal'});
  activeRoutes.push({from:'core.codec',to:'hub.agent-bridge',kind:wire.state==='fail'?'error':'signal'});
  activeRoutes.push({from:'hub.agent-bridge',to:'hub.desktop-host',kind:wire.state==='fail'?'error':'signal'});
 }
 if(centerTel.requests?.freshness==='fresh'&&centerTel.requests.sampleCount>0){
  activeRoutes.push({from:'core.provider',to:'core.usage',kind:centerTel.requests.state==='fail'?'error':'usage'});
 }
 if(centerTel.host?.freshness==='fresh'){
  const anomalies=rawCenterTelemetry?.host?.anomalies||[];
  const hasStorage=anomalies.some(a=>a.category==='storage');
  const hasNetwork=anomalies.some(a=>a.category==='network');
  const hasResource=anomalies.some(a=>a.category==='resource');
  if(hasStorage){
   activeRoutes.push({from:'core.storage',to:'hub.runtime-telemetry',kind:rawCenterTelemetry.host.storage?.state==='fail'?'error':'signal'});
  }
  if(hasNetwork){
   activeRoutes.push({from:'core.provider',to:'hub.runtime-telemetry',kind:rawCenterTelemetry.host.network?.state==='fail'?'error':'signal'});
  }
  if(hasResource||(!hasStorage&&!hasNetwork&&centerTel.host.state==='pass')){
   activeRoutes.push({from:'hub.desktop-host',to:'hub.runtime-telemetry',kind:rawCenterTelemetry.host.resources?.state==='fail'?'error':'signal'});
  }
 }
 if((link.states?.working||0)>0||(link.queue?.jobs?.length||0)>0){
  activeRoutes.push({from:'link.presence',to:'link.canvas',kind:'link'});
  activeRoutes.push({from:'link.canvas',to:'hub.map',kind:'link'});
 }
 if(usage&&usage.totalTurns>0){
  activeRoutes.push({from:'topbar.usage',to:'core.usage',kind:'usage'});
 }
 return {
  schema:'aieyra.ecosystem.pulse/1',
  observedAt:new Date(clockMs).toISOString(),
  wire:wire?{state:wire.state,summary:wire.summary,cachePercent:wire.cachePercent,protocol:wire.latest?.protocol}:null,
  requests:centerTel.requests,
  host:centerTel.host,
  correlations:centerTel.correlations,
  usage,
  gateway:{online:gateway.online,turns:gateway.turns??0,failedTurns:gateway.failedTurns??0},
  link:{office:link.office,working:link.states?.working||0,queue:link.queue?.state||'unavailable'},
  activeRoutes,
 };
}

export function ecosystemEvidencePlan({
 profileDir=resolveResearchProfileDir(),
 exe=path.join(REPO_ROOT,'Aieyra OS.exe'),
 limit=12,
 withRisk=true,
 now,
}={}){
 const {data,network,quality,buildId,reviewEvidence}=evaluateWorkspaceEvidence({exe,profile:profileDir});
 const reviewReport=profileDir?reviewList(profileDir,network,reviewEvidence,Number.isFinite(now)?now:undefined):null;
 const riskRanking=withRisk&&isLiveResearchProfile(profileDir)?readLocalRiskRanking():null;
 return planEvidenceRefresh(network,data.rows,quality,{
  buildId,
  limit,
  riskRanking,reviewReport,
  ...(Number.isFinite(now)?{now}:{}),
 });
}

export function ecosystemReviewDigest({
 profileDir=resolveResearchProfileDir(),
 exe=path.join(REPO_ROOT,'Aieyra OS.exe'),
 now,
}={}){
 const {network,buildId,reviewEvidence}=evaluateWorkspaceEvidence({exe,profile:profileDir});
 const report=profileDir
  ?reviewList(profileDir,network,reviewEvidence,Number.isFinite(now)?now:undefined)
  :{build:buildId,issue:reviewEvidence?.issue||null,revision:0,suppliers:[],items:[]};
 return reviewDigest(report);
}

export async function ecosystemHealPlan({
 profileDir=resolveResearchProfileDir(),
 gatewayStateFile=DEFAULT_GATEWAY_STATE,
 exe=path.join(REPO_ROOT,'Aieyra OS.exe'),
 limit=16,
 withRisk=true,
 brief=false,
 now,
}={}){
 if(brief)return quickHealPlan({profile:profileDir,exe,isLive:isLiveResearchProfile(profileDir),limit});
 const clockMs=Number.isFinite(now)?now:Date.now();
 const {graph,data,network,quality,buildId,reviewEvidence}=evaluateWorkspaceEvidence({exe,profile:profileDir});
 const riskRanking=withRisk&&isLiveResearchProfile(profileDir)?readLocalRiskRanking():null;
 const isLive=isLiveResearchProfile(profileDir);
 const localPulse=withRisk&&isLive?readLocalGrowthPulse():null;
 const [inputs,{sense,link,programs,agenda}]=await Promise.all([
  readDoctorInputs(profileDir,gatewayStateFile),
  readHandoffSignals({profile:profileDir,exe,build:data.build,isLive}),
 ]);
 // Apply the same process and build boundaries as the CLI after both reads.
 const doctor=diagnosePlanHealth({profileDir,graph,build:data.build,sense,now,...inputs});
 const reviewReport=profileDir
  ?reviewList(profileDir,network,reviewEvidence,clockMs)
  :{build:buildId,issue:reviewEvidence?.issue||null,revision:0,suppliers:[],items:[]};
 const evidencePlan=planEvidenceRefresh(network,data.rows,quality,{buildId,limit:6,riskRanking,reviewReport,now:clockMs});
 return synthesizeHealPlan({
  evidence:{data,network,quality,profileDir:isLive?profileDir:null},
  doctor,
  sense,
  link,
  agenda,
  evidencePlan,
  reviewDigest:reviewDigest(reviewReport),
  localPulse,
  programs,
  graph,
  buildId,
  workspace:data.resources?.state||'unknown',
  limit,
  now:Number.isFinite(now)?now:Date.now(),
 });
}

export async function ecosystemGrowthStatus({
 profileDir=resolveResearchProfileDir(),
 exe=path.join(REPO_ROOT,'Aieyra OS.exe'),
 withLocal=true,
 now,
}={}){
 const clockMs=Number.isFinite(now)?now:Date.now();
 const {data,network,quality,buildId,reviewEvidence}=evaluateWorkspaceEvidence({exe,profile:profileDir});
 const isLive=isLiveResearchProfile(profileDir);
 let growthFlow=null;
 if(profileDir){
  let store;
  try{
   store=openCultivation(profileDir,{network,readOnly:true});
   growthFlow=store.owner({op:'snapshot',project:'os',view:'growth'});
  }catch{growthFlow=null;}
  finally{store?.close();}
 }
 const reviewReport=profileDir
  ?reviewList(profileDir,network,reviewEvidence,clockMs)
  :{build:buildId,issue:reviewEvidence?.issue||null,revision:0,suppliers:[],items:[]};
 const riskRanking=withLocal&&isLive?readLocalRiskRanking():null;
 const evidencePlan=planEvidenceRefresh(network,data.rows,quality,{buildId,limit:6,riskRanking,reviewReport,now:clockMs});
 const localPulse=withLocal&&isLive?readLocalGrowthPulse():null;
 let programs={state:'unavailable',completed:null,total:null,stage:null};
 if(isLive){
  try{programs=await readAgentGrowth(path.join(dataDir(),'agent-tests'),buildId);}catch{}
 }
 return buildGrowthStatus({
  buildId,
  growthFlow,
  reviewDigest:reviewDigest(reviewReport),
  localPulse,
  evidencePlan,
  programs,
  now:clockMs,
 });
}

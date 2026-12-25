// AI-NODE: hub.ecosystem | Aieyra OS - 中枢 - Agent - Link 统一生态门面 | 中枢/Agent/ecosystem.mjs | center.map
// AI-CHAIN: hub.ecosystem -> hub.agent-bridge | 汇聚四端态势、极简入驻清单、精准验证与脱敏脉动 | center | center.map
// AI-CHAIN: hub.ecosystem -> hub.subsystems | 复用中枢子系统目录与增量影响面规划 | center | center.map
// AI-CHAIN: hub.ecosystem -> hub.runtime-health | 接入运行态日志、配置完整度与盲区体检 | center | center.map
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {BrainGatewayClient} from './brain-gateway.mjs';
import {
 connectDesktop,
 discoverCore,
 isLiveResearchProfile,
 REPO_ROOT,
 resolveResearchProfileDir,
} from './shell-client.mjs';
import {buildGraph,workspaceVerification} from '../AIDEBUG/hub.mjs';
import {readLinkSummary} from '../AIDEBUG/link-status.mjs';
import {readTelemetry,telemetryFile} from '../AIDEBUG/runtime-telemetry.mjs';
import {diagnoseRuntimeHealth} from '../AIDEBUG/runtime-health.mjs';
import {readSystemErrorPage} from '../AIDEBUG/system-error-records.mjs';
import {buildSubsystemCatalog} from '../AIDEBUG/subsystem-index.mjs';

export const DEFAULT_GATEWAY_STATE=path.join(os.tmpdir(),'aieyra-external-brain-gateway.json');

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
  return {
   online:true,
   mode:health?.mode||null,
   port:health?.port||null,
   turns:health?.turns??audit?.totalTurns??0,
   pending:health?.pending??0,
   auditPassed:audit?.allPassed??null,
   failedTurns:audit?.failedTurns??0,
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

export async function ecosystemDoctor({
 profileDir=resolveResearchProfileDir(),
 gatewayStateFile=DEFAULT_GATEWAY_STATE,
}={}){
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
 const report=diagnoseRuntimeHealth({
  profileDir,
  graph:buildGraph(),
  consoleErrors:consoleRes.errors,
  coreErrors,
 });
 return {
  ...report,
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

export async function ecosystemStatus({
 profileDir=resolveResearchProfileDir(),
 gatewayStateFile=DEFAULT_GATEWAY_STATE,
}={}){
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
  coreErrors,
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
  observedAt:new Date().toISOString(),
  isLiveProfile:isLiveResearchProfile(profileDir),
  readyForBidirectionalDev:ready,
  nextHint,
  runtimeDoctor,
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

export function ecosystemVerify(targets=[],{run=false,exe=path.join(REPO_ROOT,'Aieyra OS.exe')}={}){
 const normalized=targets.map(v=>String(v||'').replaceAll('\\','/').replace(/^\.\//,'')).filter(Boolean);
 const plan=workspaceVerification(normalized,{exe});
 if(!run)return {schema:'aieyra.ecosystem.verify/1',executed:false,plan};

 const results=[];
 const runStep=(stage,cwd,cmd,args)=>{
  const started=Date.now();
  const r=spawnSync(cmd,args,{cwd:path.join(REPO_ROOT,cwd),encoding:'utf8',windowsHide:true});
  const ok=(r.status??1)===0&&!r.error;
  results.push({
   stage,
   cwd,
   command:[cmd,...args].join(' '),
   ok,
   exitCode:r.status??1,
   durationMs:Date.now()-started,
   output:((r.stdout||'')+(r.stderr||'')).trim().slice(-1200),
  });
 };

 for(const pkg of plan.goPackages){
  runStep('go-vet',pkg,'go',['vet','./...']);
 }
 if(plan.desktopChecks.includes('syntax')){
  runStep('desktop-syntax','核心/OS/Client/Desktop','node',['./tools/check.cjs','syntax']);
 }
 if(plan.nodeTests.length){
  runStep('node-unit','.','node',['--test',...plan.nodeTests.map(f=>'./'+f)]);
 }

 // Do not let every([]) report success, or claim that vet and syntax
 // covered the rest of the test commands in the static plan.
 const status=!results.length?'no-checks':results.some(r=>!r.ok)?'failed':plan.unmapped.length?'unmapped':'local-pass';
 const deferredStages=[...plan.deferredStages];
 for(const step of plan.commands){
  if(step.stage==='go')deferredStages.push({...step,command:'go test -count=1 ./...'});
  else if(step.stage==='desktop')deferredStages.push({...step,command:'node ./tools/check.cjs test'});
  else if(step.stage!=='node-unit')deferredStages.push(step);
 }
 return {
  schema:'aieyra.ecosystem.verify/1',
  executed:results.length>0,status,ok:status==='local-pass',
  plan,
  results,
  deferredStages,
 };
}

export async function ecosystemPulse({
 profileDir=resolveResearchProfileDir(),
 gatewayStateFile=DEFAULT_GATEWAY_STATE,
}={}){
 const [coreRes,gateway,link]=await Promise.all([
  discoverCore(profileDir).catch(()=>({online:false})),
  probeGateway(gatewayStateFile),
  readLinkSummary(profileDir).catch(()=>({office:'offline',states:{},queue:{state:'unavailable',jobs:[]}})),
 ]);
 let usage=null;
 if(coreRes.online){
  try{
   const bill=await coreRes.client.turnUsage({limit:20});
   usage={
    totalTurns:bill?.total??0,
    inputTokens:bill?.usage?.input_tokens??0,
    cachedTokens:bill?.usage?.cached_tokens??0,
    outputTokens:bill?.usage?.output_tokens??0,
   };
  }catch{}
 }
 const wire=readProfileTelemetry(profileDir);
 const activeRoutes=[];
 if(wire){
  activeRoutes.push({from:'core.provider',to:'core.codec',kind:wire.state==='fail'?'error':'signal'});
  activeRoutes.push({from:'core.codec',to:'hub.agent-bridge',kind:wire.state==='fail'?'error':'signal'});
  activeRoutes.push({from:'hub.agent-bridge',to:'hub.desktop-host',kind:wire.state==='fail'?'error':'signal'});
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
  observedAt:new Date().toISOString(),
  wire:wire?{state:wire.state,summary:wire.summary,cachePercent:wire.cachePercent,protocol:wire.latest?.protocol}:null,
  usage,
  gateway:{online:gateway.online,turns:gateway.turns??0,failedTurns:gateway.failedTurns??0},
  link:{office:link.office,working:link.states?.working||0,queue:link.queue?.state||'unavailable'},
  activeRoutes,
 };
}

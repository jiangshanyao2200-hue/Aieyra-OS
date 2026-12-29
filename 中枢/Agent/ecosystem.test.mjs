import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import * as eco from './ecosystem.mjs';
const {ecosystemDoctor,ecosystemEvidencePlan,ecosystemGrowthStatus,ecosystemHealPlan,ecosystemManifest,ecosystemPulse,ecosystemReviewDigest,ecosystemStatus,ecosystemVerify}=eco;
import {telemetryFile,telemetrySchema} from '../AIDEBUG/runtime-telemetry.mjs';
import storagePaths from '../../核心/OS/Contracts/storage/paths.cjs';

test('ecosystemManifest stays lean (< 2 KB) and covers all 4 layers',()=>{
 const manifest=ecosystemManifest();
 const raw=JSON.stringify(manifest);
 assert.equal(manifest.schema,'aieyra.ecosystem.manifest/1');
 assert.ok(Buffer.byteLength(raw,'utf8')<2048,`manifest 体积超标: ${Buffer.byteLength(raw,'utf8')} bytes`);
 for(const key of ['status','doctor','evidence','heal','review','growth','verify','pulse','subsystems','core_compact','core_schema','desktop_describe','sandbox','replay','link_status']){
  assert.ok(manifest.commands[key],`缺少命令 ${key}`);
 }
 assert.ok(manifest.invariants.length>=5);
});

test('ecosystemVerify plans surgical checks without over-expanding replay scenes',()=>{
 const res=ecosystemVerify(['中枢/AIDEBUG/map.mjs','核心/OS/Core/workspace_observe.go'],{run:false});
 assert.equal(res.schema,'aieyra.ecosystem.verify/1');
 assert.equal(res.executed,false);
 assert.deepEqual(res.plan.goPackages,['核心/OS/Core']);
 assert.ok(res.plan.replayScenes.includes('center'));
 assert.equal(res.plan.inputRequiresBuild,true);
 assert.equal(res.plan.needsExeRebuild,res.plan.candidate.state==='mismatch');
 assert.equal(res.plan.needsCockpitSandbox,true);
 assert.ok(res.plan.nodeTests.includes('中枢/AIDEBUG/neural-labels.test.mjs'));
});

test('syntax verification keeps skipped Node tests visible in both entry points',async()=>{
 for(const verify of [ecosystemVerify,eco.ecosystemVerifyAsync]){
  const res=await verify(['中枢/AIDEBUG/map.mjs'],{run:true,stage:'syntax'});
  assert.ok(res.plan.nodeTests.includes('中枢/AIDEBUG/neural-labels.test.mjs'));
  assert.ok(!res.results.some(row=>row.stage==='node-unit'));
  const pending=res.deferredStages.filter(row=>row.stage==='node-unit');
  assert.equal(pending.length,1);
  assert.match(pending[0].command,/neural-labels\.test\.mjs/);
 }
});

test('mixed invalid targets cannot count as a successful verification',async()=>{
 for(const verify of [ecosystemVerify,eco.ecosystemVerifyAsync]){
  const res=await verify(['中枢/AIDEBUG/map.mjs','../outside.go'],{run:true,stage:'syntax'});
  assert.equal(res.status,'rejected');
  assert.equal(res.ok,false);
  assert.deepEqual(res.rejectedTargets,['../outside.go']);
  assert.deepEqual(res.results,[]);
 }
});

test('unmapped input and zero executed checks cannot report success',()=>{
 const res=ecosystemVerify(['no-such-entry.review'],{run:true});
 assert.equal(res.ok,false);
 assert.equal(res.executed,false);
 assert.equal(res.results.length,0);
 assert.equal(res.status,'no-checks');
 assert.equal(res.plan.unmapped.length,1);
});

test('eco verify keeps the target after --run and returns a failing exit code for zero checks',()=>{
 const file=fileURLToPath(new URL('./cli.mjs',import.meta.url));
 const targets=['first.unmapped','second.unmapped'];
 for(const run of [true,false]){
  const args=run?['--run',...targets]:[...targets,'--run=false'];
  const child=spawnSync(process.execPath,[file,'eco','verify',...args],{encoding:'utf8',windowsHide:true,timeout:30000});
  assert.equal(child.status,run?1:0,child.stderr);
  const report=JSON.parse(child.stdout);
  assert.deepEqual(report.plan.inputs,targets);
  assert.equal(report.executed,false);
  assert.equal(report.ok,run?false:undefined);
 }
});

test('ecosystemStatus and ecosystemPulse return sanitized structure on isolated profile',async t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-eco-test-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 fs.writeFileSync(path.join(tmp,telemetryFile),JSON.stringify({
  schema:telemetrySchema,
  turns:[{
   seq:1,protocol:'responses',at:Date.now(),completed:true,status:200,input:1000,cached:400,
   checks:{headersClean:true,schemaClean:true,toolPairingValid:true,toolsSortedDeterministically:true,systemPrefixStable:true,toolSchemaStable:true,historyPrefixStable:true},
   fields:[],
  }],
 }));
 const status=await ecosystemStatus({profileDir:tmp,gatewayStateFile:path.join(tmp,'missing-gw.json')});
 assert.equal(status.schema,'aieyra.ecosystem.status/1');
 assert.equal(status.isLiveProfile,false);
 assert.equal(status.core.online,false);
 assert.equal(status.desktop.online,false);
 assert.equal(status.center.unclassified,0);
 assert.equal(status.center.subsystems.length,6);
 assert.equal(status.runtimeDoctor.severity,'healthy');
 assert.equal(status.runtimeDoctor.incidents,0);
 assert.ok(status.runtimeDoctor.matureBlindSpots>=0);

 // Inject an unread system report + dirty image model config into isolated profile
 fs.mkdirSync(path.join(tmp,'Logs','reports','os','documents'),{recursive:true});
 fs.mkdirSync(path.join(tmp,'Config'),{recursive:true});
 fs.writeFileSync(path.join(tmp,'Logs','reports','os','sys-1.json'),JSON.stringify({
  id:'sys-1',kind:'system',title:'需要留意',error_category:'other',read:false,dismissed:false,at:'2026-12-14T18:00:00Z',
 }));
 fs.writeFileSync(path.join(tmp,'Logs','reports','os','documents','sys-1.md'),'GPT-6.3 Astra: reasoning_effort 参数不受支持 sk-shouldnotleak123');
 fs.writeFileSync(path.join(tmp,'.aieyra-userdata.json'),JSON.stringify({state:'ready',config:'Config/config.json'}));
 fs.writeFileSync(path.join(tmp,'Config','config.json'),JSON.stringify({
  provider_connections:[{id:'p1',enabled:true,api_key:'sk-secret-key-9999'}],
  api_profiles:[
   {id:'img1',connection_id:'p1',kind:'image',model:'img',parameters:{thinking_type:'enabled'}},
   {id:'img2',connection_id:'p1',kind:'image',model:'img',media_parameters:{image:{values:{thinking_type:'enabled'}}}},
  ],
 }));

 const statusWithErr=await ecosystemStatus({profileDir:tmp,gatewayStateFile:path.join(tmp,'missing-gw.json')});
 assert.equal(statusWithErr.runtimeDoctor.severity,'critical');
 assert.equal(statusWithErr.runtimeDoctor.activeSystemErrors,1);
 assert.equal(statusWithErr.runtimeDoctor.configIssues,1);
 assert.match(statusWithErr.nextHint,/eco doctor/);
 assert.ok(!JSON.stringify(statusWithErr).includes('sk-shouldnotleak'));
 assert.ok(!JSON.stringify(statusWithErr).includes('sk-secret-key'));

 const doc=await ecosystemDoctor({profileDir:tmp,gatewayStateFile:path.join(tmp,'missing-gw.json')});
 assert.equal(doc.schema,'aieyra.hub.runtime-health/1');
 assert.equal(doc.severity,'critical');
 assert.equal(doc.incidents,1);
 assert.equal(doc.config.issues.find(i=>i.code==='media_model_with_thinking_params'&&i.target==='img1')?.severity,'advisory');
 assert.equal(doc.config.issues.find(i=>i.code==='media_thinking_in_values'&&i.target==='img2')?.severity,'warning');
 assert.equal(doc.live.isLiveProfile,false);
 assert.ok(!JSON.stringify(doc).includes('sk-shouldnotleak'));

 const pulse=await ecosystemPulse({profileDir:tmp,gatewayStateFile:path.join(tmp,'missing-gw.json')});
 assert.equal(pulse.schema,'aieyra.ecosystem.pulse/1');
 assert.equal(pulse.wire?.state,'pass');
 assert.equal(pulse.wire?.cachePercent,40);
 assert.ok(pulse.activeRoutes.some(r=>r.from==='core.provider'&&r.to==='core.codec'));
});

test('ecosystemStatus and ecosystemPulse expose real Core request & host resource telemetry with freshness, inferred correlation and unknown-usage guards',async t=>{
 const now=Date.parse('2026-12-26T12:00:00Z');
 const iso=offset=>new Date(now-offset).toISOString();

 // 1) Fresh active faults + cross-signal correlations + hostile strings
 const liveLike=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-eco-tel-'));
 t.after(()=>fs.rmSync(liveLike,{recursive:true,force:true}));
 const taskDir=path.join(storagePaths.root(liveLike,'tasks'),'os-tasks','sess-eco');
 fs.mkdirSync(taskDir,{recursive:true});
 fs.mkdirSync(path.join(liveLike,'center'),{recursive:true});
 fs.writeFileSync(path.join(taskDir,'usage.jsonl'),[
  {prompt:'ECO_SECRET_PROMPT',usage:{at:iso(5000),kind:'model',outcome:'failed',error_category:'temporary_network',http_status:503,attempt:1,usage_status:'unknown',input_tokens:0,output_tokens:0,duration_ms:5400,timing:{first_byte_ms:5200}}},
  {prompt:'ECO_SECRET_PROMPT_2',usage:{at:iso(4000),kind:'model',outcome:'stream_error',error_category:'connection_reset',attempt:1,partial_output:true,usage_status:'unknown',input_tokens:0,output_tokens:0,duration_ms:6000,timing:{first_byte_ms:5600}}},
  {prompt:'ECO_SECRET_PROMPT_3',usage:{at:iso(3000),kind:'model',outcome:'failed',error_category:'temporary_network',http_status:503,attempt:2,usage_status:'unknown',input_tokens:0,output_tokens:0,duration_ms:5800,timing:{first_byte_ms:5500}}},
 ].map(r=>JSON.stringify(r)).join('\n')+'\n');
 fs.writeFileSync(path.join(liveLike,'center','telemetry.json'),JSON.stringify({
  schema:'aieyra.center-telemetry/1',
  observedAt:iso(8000),
  host:{
   observedAt:iso(8000),
   hardware:{
    cpu:{utilizationPercent:95,logicalCores:8},
    memory:{totalBytes:16*1024**3,freeBytes:2*1024**3,usedPercent:87.5},
    disk:{totalBytes:100*1024**3,availableBytes:512*1024**2,usedPercent:99.5},
   },
   network:{externalInterfaces:0,ipv4Up:false,ipv6Up:false,loopbackUp:true},
   processCount:4,
   totalResidentBytes:512*1024**2,
   anomalies:[{code:'disk_critical',category:'storage',severity:'critical',detail:'C:\\Users\\bob\\vault.db sk-ecosecret999'}],
  },
 }));

 const status=await ecosystemStatus({profileDir:liveLike,gatewayStateFile:path.join(liveLike,'missing-gw.json'),now});
 assert.equal(status.runtimeDoctor.severity,'critical');
 assert.equal(status.telemetry?.requests?.freshness,'fresh');
 assert.equal(status.telemetry?.requests?.usage?.reported_input,null,'all-unknown usage must keep reported_input=null');
 assert.equal(status.telemetry?.requests?.usage?.unknown_count,3);
 assert.equal(status.telemetry?.host?.freshness,'fresh');
 assert.ok(status.telemetry?.host?.anomaly_codes?.includes('disk_critical'));
 assert.ok(status.telemetry?.correlations?.length>=2);
 assert.ok(status.telemetry.correlations.every(c=>c.inferred===true&&c.basis==='cross_signal'));

 const pulse=await ecosystemPulse({profileDir:liveLike,gatewayStateFile:path.join(liveLike,'missing-gw.json'),now});
 assert.equal(pulse.requests?.freshness,'fresh');
 assert.equal(pulse.requests?.state,'fail');
 assert.equal(pulse.requests?.sampleCount,3);
 assert.equal(pulse.requests?.usage?.reportedInput,null);
 assert.equal(pulse.requests?.usage?.unknownCount,3);
 assert.equal(pulse.requests?.ttftFirstByteP50Ms,5500);
 assert.equal(pulse.host?.freshness,'fresh');
 assert.equal(pulse.host?.state,'fail');
 assert.ok(pulse.host?.anomalyCodes?.includes('disk_critical'));
 assert.ok(pulse.correlations?.length>=2);
 assert.ok(pulse.correlations.every(c=>c.inferred===true&&c.basis==='cross_signal'));
 assert.ok(pulse.activeRoutes.some(r=>r.from==='core.provider'&&r.to==='core.usage'&&r.kind==='error'));
 assert.ok(pulse.activeRoutes.some(r=>r.from==='core.storage'&&r.to==='hub.runtime-telemetry'&&r.kind==='error'));

 const serialized=JSON.stringify({status,pulse});
 for(const leak of ['ECO_SECRET_PROMPT','sk-ecosecret999','Users\\bob']){
  assert.ok(!serialized.includes(leak),`ecosystem output leaked private text: ${leak}`);
 }

 // 2) Counterexample: stale requests + future-dated host -> zero fake routes, unknown state, no correlations
 const staleDir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-eco-stale-'));
 t.after(()=>fs.rmSync(staleDir,{recursive:true,force:true}));
 const staleTask=path.join(storagePaths.root(staleDir,'tasks'),'os-tasks','sess-stale');
 fs.mkdirSync(staleTask,{recursive:true});
 fs.mkdirSync(path.join(staleDir,'center'),{recursive:true});
 fs.writeFileSync(path.join(staleTask,'usage.jsonl'),JSON.stringify({
  usage:{at:new Date(now-48*3600*1000).toISOString(),kind:'model',outcome:'failed',http_status:503,usage_status:'unknown',duration_ms:100},
 })+'\n');
 fs.writeFileSync(path.join(staleDir,'center','telemetry.json'),JSON.stringify({
  schema:'aieyra.center-telemetry/1',
  observedAt:new Date(now+180_000).toISOString(),
  host:{observedAt:new Date(now+180_000).toISOString(),hardware:{disk:{totalBytes:100*1024**3,availableBytes:100*1024**2,usedPercent:99.9}}},
 }));
 const stalePulse=await ecosystemPulse({profileDir:staleDir,gatewayStateFile:path.join(staleDir,'missing-gw.json'),now});
 assert.equal(stalePulse.requests?.freshness,'stale');
 assert.equal(stalePulse.requests?.state,'unknown');
 assert.equal(stalePulse.host?.freshness,'unavailable');
 assert.equal(stalePulse.host?.state,'unknown');
 assert.deepEqual(stalePulse.correlations,[]);
 assert.equal(stalePulse.activeRoutes.some(r=>r.from==='core.provider'||r.from==='core.storage'||r.from==='hub.desktop-host'),false,'stale/future telemetry must never emit fake active routes');

 // 3) projectTurnUsageSummary must never coerce all-unknown or uncached turnUsage into 0
 assert.equal(typeof eco.projectTurnUsageSummary,'function');
 const unknownBill=eco.projectTurnUsageSummary({total:2,usage:{samples:2,reported:0,estimated:0,unknown:2,input_tokens:0,output_tokens:0,cached_tokens:0,cached_known:false,complete:false}});
 assert.equal(unknownBill.totalTurns,2);
 assert.equal(unknownBill.inputTokens,null,'all-unknown turnUsage must keep inputTokens=null, never 0');
 assert.equal(unknownBill.outputTokens,null,'all-unknown turnUsage must keep outputTokens=null, never 0');
 assert.equal(unknownBill.cachedTokens,null,'cached_known=false must keep cachedTokens=null, never 0');
 assert.equal(unknownBill.unknownSamples,2);
 assert.equal(unknownBill.complete,false);

 const reportedBill=eco.projectTurnUsageSummary({total:1,usage:{samples:1,reported:1,estimated:0,unknown:0,input_tokens:1200,output_tokens:300,cached_tokens:400,cached_known:true,complete:true}});
 assert.equal(reportedBill.inputTokens,1200);
 assert.equal(reportedBill.outputTokens,300);
 assert.equal(reportedBill.cachedTokens,400);
 assert.equal(reportedBill.complete,true);
});

test('ecosystemEvidencePlan, ecosystemReviewDigest and ecosystemHealPlan work on isolated profiles with strict M08 boundaries and CLI wiring',async t=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-eco-heal-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 fs.mkdirSync(path.join(tmp,'Logs','reports','os','documents'),{recursive:true});
 fs.writeFileSync(path.join(tmp,'Logs','reports','os','sys-heal.json'),JSON.stringify({
  id:'sys-heal',kind:'system',title:'需要留意',error_category:'other',read:false,dismissed:false,at:new Date().toISOString(),
 }));
 fs.writeFileSync(path.join(tmp,'Logs','reports','os','documents','sys-heal.md'),'浏览器异常 sk-secret-heal-999');

 const ev=ecosystemEvidencePlan({profileDir:tmp,limit:4,withRisk:false});
 assert.equal(ev.schema,'aieyra.hub.evidence-plan/1');
 assert.equal(ev.provenanceBoundary,'planner_only_no_forged_evidence');
 assert.ok(Array.isArray(ev.steps)&&ev.steps.length<=4);

 const digest=ecosystemReviewDigest({profileDir:tmp});
 assert.ok(digest.issue,'no published snapshot in the isolated profile');
 assert.equal(digest.summary.itemsReady,0);
 assert.equal(digest.schema,'aieyra.cultivation.review-digest/1');
 assert.equal(digest.summary.suppliersTotal,0);
 assert.equal(digest.summary.itemsPending,0);

 const heal=await ecosystemHealPlan({profileDir:tmp,gatewayStateFile:path.join(tmp,'missing-gw.json'),limit:8,withRisk:false});
 assert.equal(heal.schema,'aieyra.hub.heal-plan/1');
 assert.deepEqual(heal.safetyBoundary,{proposeOnly:true,autoMutate:false,autoApprove:false,requiresHumanOrLeadReview:true});
 assert.ok(heal.items.some(i=>i.origin==='doctor'&&i.nodeId==='browser.surface'));
 assert.doesNotMatch(JSON.stringify(heal),/sk-secret-heal-999/,'heal plan must scrub secrets');

 const cliFile=fileURLToPath(new URL('./cli.mjs',import.meta.url));
 const evCli=spawnSync(process.execPath,[cliFile,'eco','evidence','--limit','3','--no-risk'],{encoding:'utf8',windowsHide:true,timeout:30000});
 assert.equal(evCli.status,0,evCli.stderr);
 assert.equal(JSON.parse(evCli.stdout).schema,'aieyra.hub.evidence-plan/1');

 const revCli=spawnSync(process.execPath,[cliFile,'eco','review','--profile-dir',tmp],{encoding:'utf8',windowsHide:true,timeout:30000});
 assert.equal(revCli.status,0,revCli.stderr);
 assert.equal(JSON.parse(revCli.stdout).schema,'aieyra.cultivation.review-digest/1');

 const healCli=spawnSync(process.execPath,[cliFile,'eco','heal','--limit','4','--no-risk','--profile-dir',tmp],{encoding:'utf8',windowsHide:true,timeout:30000});
 assert.equal(healCli.status,0,healCli.stderr);
 const healOut=JSON.parse(healCli.stdout);
 assert.equal(healOut.schema,'aieyra.hub.heal-plan/1');
 assert.equal(healOut.safetyBoundary.autoMutate,false);
 assert.equal(heal.handoff.mode,'on_demand');
 assert.equal(healOut.handoff.requiresConfirmation,true);
 assert.ok(healOut.handoff.proposals.length<=3);
 assert.doesNotMatch(JSON.stringify(healOut.handoff),/sk-secret|https?:|\.mjs|\.go/);
 assert.ok(healOut.signalGaps.some(s=>s.includes('offline')));

 const growth=await ecosystemGrowthStatus({profileDir:tmp,withLocal:false});
 assert.equal(growth.schema,'aieyra.os.growth-status/1');
 assert.equal(growth.cultivation.fleet.total,0);
 assert.equal(growth.subconscious.available,false);
 assert.equal(growth.cultivation.review.issue,digest.issue);
 assert.equal(growth.safetyBoundary.autoApprove,false);

 const growthCli=spawnSync(process.execPath,[cliFile,'eco','growth','--no-local','--profile-dir',tmp],{encoding:'utf8',windowsHide:true,timeout:30000});
 assert.equal(growthCli.status,0,growthCli.stderr);
 const growthOut=JSON.parse(growthCli.stdout);
 assert.equal(growthOut.schema,'aieyra.os.growth-status/1');
 assert.equal(growthOut.safetyBoundary.readOnly,true);
});

test('probeGateway reads live BrainGateway totalTurns, pendingTurns, allPassed and failedTurns accurately',async t=>{
 const {BrainGateway}=await import('./brain-gateway.mjs');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-eco-gw-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const stateFile=path.join(tmp,'gateway-state.json');
 const gw=new BrainGateway({mode:'auto',stateFile});
 const snap=await gw.start();
 t.after(()=>gw.stop());

 // 1) Clean turn
 const r1=await fetch(`${snap.origin}/v1/chat/completions`,{
  method:'POST',headers:{'Content-Type':'application/json'},
  body:JSON.stringify({model:'m',messages:[{role:'user',content:'clean turn'}]}),
 });
 assert.equal(r1.status,200);
 // 2) Turn with spoofed header triggering wire audit failure
 const r2=await fetch(`${snap.origin}/v1/chat/completions`,{
  method:'POST',headers:{'Content-Type':'application/json','x-codex-test':'spoof'},
  body:JSON.stringify({model:'m',messages:[{role:'user',content:'bad header turn'}]}),
 });
 assert.equal(r2.status,200);

 const st=await ecosystemStatus({profileDir:tmp,gatewayStateFile:stateFile});
 assert.equal(st.gateway.online,true);
 assert.equal(st.gateway.turns,2,'probeGateway must read health.totalTurns');
 assert.equal(st.gateway.pending,0,'probeGateway must read health.pendingTurns');
 assert.equal(st.gateway.auditPassed,false,'probeGateway must unwrap audit.audit.allPassed');
 assert.equal(st.gateway.failedTurns,1,'probeGateway must count failed turns from audit.audit.byProtocol');

 const doc=await ecosystemDoctor({profileDir:tmp,gatewayStateFile:stateFile});
 assert.equal(doc.live.gatewayFailedTurns,1);
});

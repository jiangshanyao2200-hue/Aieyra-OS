import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {createHandlers} from '../../核心/OS/Client/Desktop/host/module-dock.cjs';
import {hubState,hubHealth,resolveSurface,assertCurrent} from '../../核心/OS/Client/Desktop/host/dock-surfaces.cjs';
import {createErrorJournal} from '../../核心/OS/Client/Desktop/host/cockpit-actions.cjs';
import {EventEmitter} from 'node:events';
import {createQuery,queryArguments} from './cockpit-query.mjs';
import {queryGraph} from './cockpit-worker.mjs';
import {buildSubsystemCatalog,planSmartVerification} from './subsystem-index.mjs';
import {readTelemetry,telemetrySchema,projectTurn,summarizeCoreRequests,coreTelemetrySchema,hostTelemetrySchema,centerTelemetrySchema} from './runtime-telemetry.mjs';
import {auditWireRequest,parseWireRequest,writeWireResponse} from '../Agent/protocol-codec.mjs';

const state=()=>({catalog:[{id:'home',detachable:false},{id:'hub'}]});
test('daily profile offers metadata only through the new step API and denies mutating surface calls',()=>{
 const calls=[];
 const handlers=createHandlers({runtimeState:state,uiAct:p=>calls.push(p),programCheck:p=>calls.push(p),runtimeAction:p=>calls.push(p)});
 const d=handlers.describe();
 assert.equal(d.isolated_sandbox,false);
 assert.equal(d.write_actions_enabled,false);
 assert.deepEqual(d.ui_act,['console_errors','read_dom']);
 assert.deepEqual(d.modules[1].aliases,['center']);
 assert.deepEqual(Object.keys(d.handlers),['ping',...Object.keys(handlers)]);
 for(const action of d.handlers.ui_act.properties.action.enum.filter(v=>!d.ui_act.includes(v))){
  assert.throws(()=>handlers.ui_act({action,isolated_sandbox:true,allowWrite:true}),/隔离沙箱/);
 }
 for(const action of ['focus','trace','search','reset'])assert.throws(()=>handlers.program_check({module:'center',operation:'surface',action}),/隔离沙箱/);
 assert.equal(calls.length,0);
 handlers.ui_act({action:'read_dom'});handlers.program_check({module:'center',operation:'health'});
 assert.equal(calls.length,2);assert.equal(calls[1].module,'hub');
 assert.throws(()=>handlers.ui_walk({}),/inventory/);
 assert.throws(()=>handlers.program_check({module:'center'}),/surface.*health/);
 assert.throws(()=>handlers.module_action({module:'bad',action:'open'}),/home.*hub/);
 assert.throws(()=>handlers.module_action({module:'hub',action:'bad'}),/detach/);
 assert.throws(()=>handlers.hub_query({action:'edit'}),/context/);
 assert.deepEqual(queryArguments({action:'subsystems'}),{action:'subsystems'});
 assert.deepEqual(queryArguments({action:'doctor'}),{action:'doctor'});
 assert.ok(d.hub_query.includes('doctor'));
 assert.ok(d.hub_query.includes('telemetry'),'module-dock describe() must advertise read-only telemetry hub_query');
 assert.ok(d.handlers.hub_query.properties.action.enum.includes('telemetry'));
 for(const act of ['evidence_plan','heal_plan','review_digest','growth_status']){
  assert.ok(d.hub_query.includes(act),`module-dock describe() must advertise read-only ${act} hub_query`);
  assert.ok(d.handlers.hub_query.properties.action.enum.includes(act));
 }
 assert.ok(d.handlers.ui_act.properties.surface.enum.includes('all'));
 handlers.ui_act({action:'console_errors',surface:'all'});
 assert.equal(calls.length,3);assert.equal(calls[2].surface,'all');
 assert.throws(()=>queryArguments({action:'context',targets:['../outside']}),/相对路径/);
 assert.throws(()=>queryArguments({action:'context',targets:['D:/outside']}),/相对路径/);
});
test('the real visible owner wins over a hidden tear-off and stale captures are rejected',()=>{
 const home={id:1,isDestroyed:()=>false,isLoadingMainFrame:()=>false,isCrashed:()=>false,getURL:()=> 'index.html'};
 const win={webContents:home,isDestroyed:()=>false,isVisible:()=>true,isMinimized:()=>false};
 const row={detached:false,visible:false,web_contents_id:2};
 const hub=hubState(row,win,home,'hub-view');
 assert.equal(hub.web_contents_id,1);assert.equal(hub.docked,true);
 const context={modules:{hub},win,home,extensions:{contents:()=>null}};
 const view=resolveSurface('hub',context);
 assertCurrent(view,view);
 for(const page of ['home','detail','settings']){
  context.modules.hub=hubState(row,win,home,page);
  assert.throws(()=>resolveSurface('hub',context));
 }
 assert.equal(hubState(row,{...win,isMinimized:()=>true},home,'hub').visible,false);
 assert.equal(hubState({...row,detached:true},win,home,'hub').web_contents_id,2);
 assert.throws(()=>assertCurrent(view,{...view,detached:true}));
 assert.throws(()=>assertCurrent(view,{...view,owner:{}}));
});
test('check counts distinguish missing evidence, expired evidence and current results',()=>{
 const build={build_id:'one'},network={nodes:[{id:'core.provider',checkIds:['a','b','c','d']}]};
 const raw=hubHealth({network},build);
 assert.equal(raw.situation.unknown,4);assert.equal(raw.situation.observedChecks,0);assert.equal(raw.build.aligned,false);
 const current=hubHealth({network,build,snapshot:{state:'pass'},checkRows:{a:{state:'pass'},b:{state:'fail'},c:{state:'expired'},d:{state:'unknown'}},journalStats:{total:2,byKind:{'ipc.error':1,'console.error':1},byPage:{ipc:1,settings:1}}},build);
 assert.equal(current.build.aligned,true);
 assert.deepEqual(current.situation,{passed:1,failed:1,unknown:1,expired:1,observedChecks:2,incidents:1,broken:0,blocked:0});
 assert.deepEqual(current.runtimeErrors,{total:2,byKind:{'ipc.error':1,'console.error':1},byPage:{ipc:1,settings:1}});
});
test('error journal keeps bounded metadata across multiple pages and IPC errors without recording arbitrary values',()=>{
 const source=Object.assign(new EventEmitter(),{id:8,isDestroyed:()=>false}),journal=createErrorJournal();
 const settingsWc=Object.assign(new EventEmitter(),{id:9,isDestroyed:()=>false});
 journal.attach(source,'home');journal.attach(source,'home');
 journal.attach(settingsWc,'settings');
 for(let i=0;i<104;i++)source.emit('console-message',{level:'error',message:'Uncaught TypeError: private-message',lineNumber:i});
 settingsWc.emit('console-message',{level:'error',message:'ReferenceError: secret-value',lineNumber:42});
 journal.recordIpcError('settings/save','EACCES',9);
 const homeErrors=journal.read(source,100);
 assert.equal(homeErrors.length,98);assert.equal(homeErrors[0].line,6);assert.equal(homeErrors.at(-1).kind,'pageerror');
 const all=journal.readAll(10);
 assert.equal(all.length,10);
 assert.equal(all.at(-2).page,'settings');assert.equal(all.at(-2).line,42);
 assert.equal(all.at(-1).kind,'ipc.error');assert.equal(all.at(-1).method,'settings/save');assert.equal(all.at(-1).level,'EACCES');
 const st=journal.stats();
 assert.equal(st.total,100);assert.equal(st.byKind['ipc.error'],1);assert.equal(st.byPage.settings,1);assert.equal(st.byPage.ipc,1);
 assert.ok(!JSON.stringify(all).includes('private-message'));
 assert.ok(!JSON.stringify(all).includes('secret-value'));
});
test('protocol signal accepts only typed facts and preserves divergence at index zero',()=>{
 const body={model:'local',input:'private-message',client_metadata:{name:'private-message'}};
 const parsed=parseWireRequest({method:'POST',url:'/v1/responses',body,headers:{'user-agent':'codex-tui','x-codex-test':'private-message'}});
 const audit=auditWireRequest(parsed,body);
 assert.equal(audit.checks.headersClean,false);assert.equal(audit.checks.schemaClean,false);
 audit.cache.firstDivergenceIndex=0;audit.checks.historyPrefixStable=false;
 const row=projectTurn({seq:1,state:'fault_injected',parsed,audit,reply:{fault:{status:503},text:'private-message'}});
 const signal=readTelemetry({schema:telemetrySchema,turns:[{...row,raw:'private-message'}]});
 assert.equal(signal.state,'fail');assert.equal(signal.latest.firstDivergenceIndex,0);
 assert.deepEqual(signal.latest.fields,['user-agent','x-codex-*','client_metadata','history']);
 assert.equal(signal.retries[0].status,503);
 const estimated=projectTurn({seq:2,state:'completed',parsed,audit,reply:{usageEstimated:true,usage:{prompt_tokens:100,cached_tokens:20}}});
 assert.match(readTelemetry({schema:telemetrySchema,turns:[estimated]}).summary,/估算缓存 20%/);
 assert.equal(readTelemetry({schema:telemetrySchema,turns:[{...estimated,status:503}]}).cachePercent,null);
 assert.ok(!JSON.stringify(signal).includes('private-message'));
 assert.equal(readTelemetry({schema:'other',turns:[row]}),null);
 assert.equal(readTelemetry({schema:telemetrySchema,turns:[{seq:1,at:1,protocol:'responses'}]}).state,'unknown');
 const coreEmpty=summarizeCoreRequests([]);
 assert.equal(coreEmpty.schema,coreTelemetrySchema);
 assert.equal(coreEmpty.state,'unknown');
 assert.equal(coreEmpty.usage.reported.input,null);
});
test('local streaming and non-streaming fixtures preserve provider metadata and inline errors',async()=>{
 const run=async(protocol,stream,reply)=>{
  let result='',status;
  const res={writeHead:code=>{status=code;},write:chunk=>{result+=chunk;},end:chunk=>{result+=chunk||'';}};
  await writeWireResponse(res,{protocol,stream,model:'local',estimatedPromptTokens:100},{},reply);
  assert.equal(status,200);return result;
 };
 for(const stream of [true,false]){
  const saved=await run('responses',stream,{encrypted_content:'fixture-proof'});
  assert.match(saved,/"encrypted_content":"fixture-proof"/);
  const tool=await run('chat_completions',stream,{tool_calls:[{name:'list',thought_signature:'local-signature'}],reasoning_details:[{type:'test'}]});
  assert.match(tool,/"reasoning_details"/);assert.match(tool,/"extra_content".*local-signature/);
 }
 assert.match(await run('google_generate',true,{fault:{status:503,sse:true}}),/^data: .*"code":503/);
});
test('subsystem catalog covers every Center file and smart-verify scopes minimal checks',()=>{
 const catalog=buildSubsystemCatalog();
 assert.equal(catalog.schema,'aieyra.hub.subsystems/1');
 assert.equal(catalog.subsystems.length,6);
 assert.deepEqual(catalog.unclassified,[],'中枢目录下不得存在未归类的顶层文件');
 assert.ok(catalog.totalFiles>=85);
 const replayPath='中枢/AIDEBUG/health-replay.mjs';
 const audit=catalog.subsystems.find(item=>item.id==='replay-audit');
 assert.ok(audit.files.includes(replayPath)&&audit.entrypoints.includes(replayPath));
 for(const file of [replayPath,'核心/OS/Client/Desktop/ui/health-model.mjs']){
  const target=planSmartVerification([file],{graph:{nodes:{},edges:[],checks:{}}});
  assert.ok(target.nodeTests.includes('中枢/AIDEBUG/health-model.test.mjs'),file);
 }
 const plan=planSmartVerification(['核心/OS/Core/workspace_observe.go','中枢/AIDEBUG/map.mjs'],{graph:{nodes:{},edges:[],checks:{}}});
 assert.deepEqual(plan.goPackages,['核心/OS/Core']);
 assert.equal(plan.needsExeRebuild,true);
 assert.equal(plan.needsCockpitSandbox,true);
 assert.ok(plan.replayScenes.includes('center'));
 assert.ok(plan.nodeTests.includes('中枢/AIDEBUG/neural-labels.test.mjs'));
 const doc=queryGraph({action:'doctor'},{profile:''});
 assert.equal(doc.schema,'aieyra.hub.runtime-health/1');
 assert.ok(doc.blindSpots.totalNodes>0);
 assert.ok(JSON.stringify(doc).length<210000);
});
test('cockpit-query and cockpit-worker expose read-only telemetry views without silent downgrade or privacy leaks',async()=>{
 assert.deepEqual(queryArguments({action:'telemetry'}),{action:'telemetry'});
 assert.deepEqual(queryArguments({action:'telemetry',view:'requests',windowHours:12,maxRows:64}),{action:'telemetry',view:'requests',windowHours:12,maxRows:64});
 assert.deepEqual(queryArguments({action:'telemetry',view:'host'}),{action:'telemetry',view:'host'});
 assert.throws(()=>queryArguments({action:'telemetry',view:'unknown_view'}),/telemetry view/);
 assert.throws(()=>queryArguments({action:'telemetry',windowHours:0}),/windowHours/);
 assert.throws(()=>queryArguments({action:'telemetry',windowHours:200}),/windowHours/);
 assert.throws(()=>queryArguments({action:'telemetry',maxRows:0}),/maxRows/);
 assert.throws(()=>queryArguments({action:'telemetry',maxRows:5000}),/maxRows/);

 const tmpDir=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-cockpit-tel-'));
 try{
  // 1) Empty isolated profile -> never fabricates 0 consumption or pass state.
  const emptyAll=queryGraph({action:'telemetry'},{profile:tmpDir});
  assert.equal(emptyAll.schema,centerTelemetrySchema);
  assert.equal(emptyAll.requests.freshness,'empty');
  assert.equal(emptyAll.host.freshness,'empty');
  assert.deepEqual(emptyAll.correlations,[]);

  // 2) Populate real Core usage.jsonl + center/telemetry.json with hostile strings.
  const nowIso=new Date(Date.now()-5000).toISOString();
  await fs.mkdir(path.join(tmpDir,'conversations'),{recursive:true});
  await fs.writeFile(path.join(tmpDir,'conversations','usage.jsonl'),[
   JSON.stringify({session:'s1',role:'matrix',usage:{kind:'model',at:nowIso,host:'api.example.com',model:'gpt-test',outcome:'succeeded',usage_status:'reported',usage_reported:true,input_tokens:200,output_tokens:40,cached_tokens:100,duration_ms:1200,timing:{first_byte_ms:180,first_event_ms:210,text_ms:260}}}),
   JSON.stringify({session:'s1',role:'matrix',usage:{kind:'model',at:nowIso,host:'api.example.com',model:'gpt-test',outcome:'failed',error_category:'auth_error',http_status:401,usage_status:'unknown',usage_reported:false,usage_estimated:false,input_tokens:0,output_tokens:0,duration_ms:90,prompt:'TOP_SECRET_PROMPT'}}),
  ].join('\n')+'\n');
  await fs.mkdir(path.join(tmpDir,'center'),{recursive:true});
  await fs.writeFile(path.join(tmpDir,'center','telemetry.json'),JSON.stringify({
   schema:'aieyra.center-telemetry/1',
   observedAt:nowIso,
   host:{
    observedAt:nowIso,
    resourceState:'warn',
    sources:{cpu:{state:'measured'},memory:{state:'measured'},disk:{state:'measured'},network:{state:'measured'},processes:{state:'measured'}},
    anomalies:[{code:'disk_high',severity:'warn',category:'storage',value:88,threshold:85,detail:'password=hunter2 /etc/shadow'}],
    hardware:{cpu:{utilizationPercent:22,logicalCores:8},memory:{totalBytes:16e9,freeBytes:8e9,usedPercent:50},disk:{totalBytes:100e9,availableBytes:12e9,usedPercent:88}},
    network:{state:'online',externalInterfaces:1,ipv4Interfaces:1,ipv6Interfaces:0,loopbackUp:true},
    processCount:4,totalResidentBytes:400e6,
   },
  }));

  const reqOnly=queryGraph({action:'telemetry',view:'requests',windowHours:24,maxRows:100},{profile:tmpDir});
  assert.equal(reqOnly.schema,coreTelemetrySchema);
  assert.equal(reqOnly.freshness,'fresh');
  assert.equal(reqOnly.outcomes.succeeded,1);
  assert.equal(reqOnly.outcomes.failed,1);
  assert.equal(reqOnly.usage.reportedCount,1);
  assert.equal(reqOnly.usage.unknownCount,1);

  const hostOnly=queryGraph({action:'telemetry',view:'host'},{profile:tmpDir});
  assert.equal(hostOnly.schema,hostTelemetrySchema);
  assert.equal(hostOnly.freshness,'fresh');
  assert.equal(hostOnly.state,'watch');

  // 3) End-to-end real Worker execution via createQuery.
  const runQuery=createQuery({profile:tmpDir,isolated:true});
  const workerRes=await runQuery({action:'telemetry',view:'all',windowHours:24});
  assert.equal(workerRes.ok,true);
  assert.equal(workerRes.action,'telemetry');
  assert.equal(workerRes.data.schema,centerTelemetrySchema);
  assert.equal(workerRes.data.requests.outcomes.failed,1);
  assert.equal(workerRes.data.host.state,'watch');
  const raw=JSON.stringify(workerRes);
  assert.ok(!raw.includes('TOP_SECRET_PROMPT')&&!raw.includes('hunter2')&&!raw.includes('/etc/shadow'));
 }finally{
  await fs.rm(tmpDir,{recursive:true,force:true});
 }
});

test('cockpit-query and cockpit-worker expose read-only evidence_plan, review_digest and heal_plan with strict isolation',async()=>{
 assert.deepEqual(queryArguments({action:'review_digest'}),{action:'review_digest'});
 assert.deepEqual(queryArguments({action:'evidence_plan',limit:5}),{action:'evidence_plan',limit:5});
 assert.deepEqual(queryArguments({action:'heal_plan',limit:8}),{action:'heal_plan',limit:8});
 assert.throws(()=>queryArguments({action:'evidence_plan',limit:0}),/limit/);
 assert.throws(()=>queryArguments({action:'heal_plan',limit:99}),/limit/);

 const tmpDir=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-cockpit-heal-'));
 try{
  const ev=queryGraph({action:'evidence_plan',limit:4},{profile:tmpDir});
  assert.equal(ev.schema,'aieyra.hub.evidence-plan/1');
  assert.equal(ev.provenanceBoundary,'planner_only_no_forged_evidence');
  assert.ok(Array.isArray(ev.steps)&&ev.steps.length<=4);

  const digest=queryGraph({action:'review_digest'},{profile:tmpDir});
  assert.ok(digest.issue,'an empty profile must not use a published daily snapshot');
  assert.equal(digest.summary.itemsReady,0);
  assert.equal(digest.schema,'aieyra.cultivation.review-digest/1');
  assert.equal(digest.summary.suppliersTotal,0,'isolated empty profile must not leak daily cultivation suppliers');
  assert.equal(digest.summary.itemsPending,0);

  const heal=queryGraph({action:'heal_plan',limit:6},{profile:tmpDir});
  assert.equal(heal.schema,'aieyra.hub.heal-plan/1');
  assert.deepEqual(heal.safetyBoundary,{proposeOnly:true,autoMutate:false,autoApprove:false,requiresHumanOrLeadReview:true});
  assert.ok(heal.items.length<=6);

  assert.deepEqual(queryArguments({action:'growth_status'}),{action:'growth_status'});
  const growth=queryGraph({action:'growth_status'},{profile:tmpDir});
  assert.equal(growth.schema,'aieyra.os.growth-status/1');
  assert.deepEqual(growth.safetyBoundary,{readOnly:true,proposeOnly:true,autoApprove:false,autoMutate:false});
  assert.equal(growth.cultivation.fleet.total,0,'isolated empty profile must not leak daily growth ledger');
  assert.equal(growth.subconscious.available,false,'isolated query must not read daily local-model');
  assert.equal(growth.cultivation.review.issue,digest.issue);
  assert.equal(growth.cultivation.review.itemsReady,0);

  const runQuery=createQuery({profile:tmpDir,isolated:true});
  const view={action:'heal_plan',view:'summary'};
  assert.deepEqual(queryArguments(view),view);
  assert.throws(()=>queryArguments({...view,view:'host'}),/summary/);
  const brief=await runQuery(view);
  assert.equal(brief.data.view,'summary');
  assert.equal(brief.data.handoff.workspace,'unchecked');
  assert.equal(brief.data.handoff.status,'incomplete');
  assert.match(brief.data.signalGaps.join(''),/未扫描/);
  assert.ok(!brief.data.items.some(i=>['local-pulse','evidence-plan','review-digest','sense','link'].includes(i.origin)));
  const request={action:'heal_plan',limit:5};
  const [workerHeal,twin]=await Promise.all([runQuery(request),runQuery(request)]);
  assert.deepEqual(workerHeal,twin);
  assert.notEqual(workerHeal.data,twin.data);
  assert.equal(workerHeal.data.handoff.mode,'on_demand');
  assert.equal(workerHeal.data.view,'full');
  // The isolated worker never probes the daily desktop. It cannot certify that host is offline.
  assert.equal(workerHeal.data.handoff.sensing.state,'not_read');
  assert.ok(workerHeal.data.signalGaps.some(s=>s.includes('本次未读取日常桌面')));
  assert.equal(workerHeal.data.signalGaps.some(s=>s.includes('offline')),false);
  assert.ok(workerHeal.data.signalGaps.some(s=>s.includes('Link')));
  assert.ok(workerHeal.data.handoff.proposals.every(p=>!p.key.includes('/link/')));
  assert.ok(!JSON.stringify(workerHeal.data.handoff).includes(tmpDir));
  assert.equal(workerHeal.ok,true);
  assert.equal(workerHeal.action,'heal_plan');
  assert.equal(workerHeal.data.schema,'aieyra.hub.heal-plan/1');
  assert.equal(workerHeal.data.safetyBoundary.autoMutate,false);
  assert.equal(workerHeal.data.safetyBoundary.autoApprove,false);

  // Unset LOCALAPPDATA must not crash heal_plan, and missing disk EXE must surface reviewEvidence.issue instead of 'unknown' buildId.
  const prevLocal=process.env.LOCALAPPDATA;
  delete process.env.LOCALAPPDATA;
  try{
   const noEnvHeal=queryGraph({action:'heal_plan',limit:4},{profile:tmpDir,exe:path.join(tmpDir,'missing.exe')});
   assert.equal(noEnvHeal.schema,'aieyra.hub.heal-plan/1');
   assert.equal(noEnvHeal.buildId,null,'missing disk EXE must never fabricate buildId="unknown"');
   const missingDigest=queryGraph({action:'review_digest'},{profile:tmpDir,exe:path.join(tmpDir,'missing.exe')});
   assert.equal(missingDigest.build,null);
   assert.equal(missingDigest.issue,'无法确认磁盘构建');
   assert.equal(missingDigest.summary.itemsReady,0);
  }finally{
   if(prevLocal!==undefined)process.env.LOCALAPPDATA=prevLocal;
  }
 }finally{
  await fs.rm(tmpDir,{recursive:true,force:true});
 }
});

test('cockpit-worker caches code-city reads and bounds readSourcePreview size before loading file into memory',async()=>{
 const src=await fs.readFile(new URL('./cockpit-worker.mjs',import.meta.url),'utf8');
 assert.match(src,/MAX_PREVIEW_BYTES\s*=/);
 assert.match(src,/if\(stat\.size>MAX_PREVIEW_BYTES\)throw Error/);
 assert.doesNotMatch(src,/JSON\.parse\(fs\.readFileSync\(project\('中枢\/AIDEBUG\/code-city\.json'/);
 // Live city query still works end-to-end using readIndexedCity cache.
 const res=queryGraph({action:'city',query:'hub'},{});
 assert.ok(res.files>0&&Array.isArray(res.rows));

 // cockpit-query module action propagates desktopHub {ok:false} error instead of throwing TypeError on undefined data.
 const q=createQuery({getDesktopHub:async()=>async()=>({ok:false,error:'模块未找到'})});
 await assert.rejects(()=>q({action:'module',nodeId:'missing.node'}),/模块未找到/);

 // cockpit-query without getDesktopHub lazily constructs a read-only desktopHub fallback instead of crashing.
 const tmpMod=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-cockpit-mod-'));
 try{
  const qAuto=createQuery({profile:tmpMod,isolated:true});
  const modRes=await qAuto({action:'module',nodeId:'hub.engine'});
  assert.equal(modRes.ok,true);
  assert.equal(modRes.data?.node?.id,'hub.engine');
 }finally{
  await fs.rm(tmpMod,{recursive:true,force:true});
 }
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {createHandlers} from '../../核心/OS/Client/Desktop/host/module-dock.cjs';
import {hubState,hubHealth,resolveSurface,assertCurrent} from '../../核心/OS/Client/Desktop/host/dock-surfaces.cjs';
import {createErrorJournal} from '../../核心/OS/Client/Desktop/host/cockpit-actions.cjs';
import {EventEmitter} from 'node:events';
import {queryArguments} from './cockpit-query.mjs';
import {queryGraph} from './cockpit-worker.mjs';
import {buildSubsystemCatalog,planSmartVerification} from './subsystem-index.mjs';
import {readTelemetry,telemetrySchema,projectTurn} from './runtime-telemetry.mjs';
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

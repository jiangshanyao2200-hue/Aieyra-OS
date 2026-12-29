'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const path=require('node:path'),os=require('node:os');
const {createCenterBridge}=require('../host/center-bridge.cjs');
const {createErrorJournal}=require('../host/cockpit-actions.cjs');

function live(t,overrides={}){
 const journal=createErrorJournal();
 const surfaces=[];
 for(const [name,id,view] of [['home',1,'home'],['hub',2,'hub-view'],['settings',3,'settings']]){
  const wc=Object.assign(new EventEmitter(),{id,isDestroyed:()=>false});
  journal.attach(wc,name);
  wc.emit('console-message',{},3,'Uncaught Error: not for export',id);
  surfaces.push({id,page:'index.html',visible:true,view,overflow:id!==1});
 }
 journal.recordIpcError('read','sample');
 const bridge=createCenterBridge({
  root:path.join(os.tmpdir(),'isolated','core','os'),edition:{can:()=>true},
  coreCall:async()=>[{program:'center',program_session:{id:'nova',state:'running'}}],
  journal,uiObserve:async()=>({surfaces}),...overrides,
 });
 t.after(()=>bridge.close());
 return (aspect,surface,limit=1)=>bridge.call('_center',{tool:'center_observe_live',args:{aspect,surface,limit}},'nova');
}
test('Nova selects matching error rows before limiting and keeps all-surface IPC available',async t=>{
 const observe=live(t);
 for(const name of ['hub','home']){
  const result=await observe('errors',name);
  assert.equal(result.ok,true);
  assert.deepEqual(result.data.errors.map(row=>row.page),[name]);
  assert.equal(result.data.surface,name);
  assert.doesNotMatch(JSON.stringify(result),/not for export/);
 }
 const all=await observe('errors','all',20);
 assert.deepEqual(all.data.errors.map(row=>row.page),['home','hub','settings','ipc']);
 assert.equal(all.data.stats.total,4);
 const missing=await live(t,{journal:null})('errors','hub');
 assert.equal(missing.data.degraded_fallback,true);
 assert.deepEqual(missing.data.errors,[]);
});
test('Nova returns only the requested DOM geometry and never substitutes a different page',async t=>{
 const observe=live(t);
 assert.deepEqual((await observe('dom','hub')).data.surfaces.map(x=>x.id),[2]);
 assert.deepEqual((await observe('dom','home')).data.surfaces.map(x=>x.id),[1]);
 assert.deepEqual((await observe('dom','all')).data.surfaces.map(x=>x.id),[1,2,3]);
 const hidden=live(t,{uiObserve:async()=>({surfaces:[{view:'settings',id:7}]})});
 assert.deepEqual((await hidden('dom','hub')).data.surfaces,[]);
});

function sharedWindow(t) {
 const {observeUI}=require('../host/live-diagnostics.cjs');
 const {pathToFileURL}=require('node:url');
 const root=path.join(os.tmpdir(),'isolated','core','os');
 const journal=createErrorJournal();
 let view='home',state='ready';
 const wc=Object.assign(new EventEmitter(),{
  id:77,isDestroyed:()=>false,getURL:()=>pathToFileURL(path.join(root,'index.html')).href,
  isCrashed:()=>state==='crashed',isLoadingMainFrame:()=>state==='loading',getZoomFactor:()=>1,
  executeJavaScript:async()=>{if(state==='unavailable')throw Error('private page content');return {view,overflow:true};},
 });
 const win={webContents:wc,getNativeWindowHandle:()=>Buffer.alloc(4),isDestroyed:()=>false,
  isVisible:()=>state!=='hidden',isMinimized:()=>false,getBounds:()=>({width:1024,height:720}),contentView:{children:[]}};
 journal.attach(wc,'home');
 const uiObserve=()=>observeUI({BrowserWindow:{getAllWindows:()=>[win]}},root);
 return {observe:live(t,{journal,uiObserve}),show:page=>{view=page;},setState:value=>{state=value;},
  emit:line=>wc.emit('console-message',{},3,'Error: private page content',line)};
}
test('Nova never reconstructs the original view of a shared host from its current DOM',async t=>{
 const {observe,show,emit}=sharedWindow(t);
 emit(101);show('hub-view');emit(202);
 const all=(await observe('errors','all',10)).data;
 assert.deepEqual(all.errors.map(row=>[row.page,row.line]),[['home',101],['home',202]]);
 assert.equal(all.degraded_fallback,false);
 for(const name of ['home','hub']){
  const data=(await observe('errors',name,10)).data;
  assert.deepEqual(data.errors.map(row=>row.line),name==='home'?[101,202]:[]);
  assert.equal(data.degraded_fallback,true);
  assert.equal(data.degraded_reason,'shared_host');
  assert.match(data.next_action,/all/);
  assert.doesNotMatch(JSON.stringify(data),/private page content/);
 }
});
test('Nova separates an unreadable journal from a readable detached hub',async t=>{
 const missing=await live(t,{journal:null})('errors','hub');
 assert.equal(missing.data.degraded_reason,'journal_unavailable');
 const journal=createErrorJournal();
 const wc=Object.assign(new EventEmitter(),{id:8,isDestroyed:()=>false});
 journal.attach(wc,'hub');
 wc.emit('console-message',{},3,'Error: detached',404);
 const data=(await live(t,{journal})('errors','hub')).data;
 assert.deepEqual(data.errors.map(row=>row.line),[404]);
 assert.equal(data.degraded_fallback,false);
});
test('Nova reports a missing measurement while preserving window state without guessing the view',async t=>{
 const {observe,show,setState}=sharedWindow(t);
 for(const [name,view] of [['hub','hub-view'],['home','home']]){
  show(view);setState('ready');
  const ready=(await observe('dom',name)).data;
  assert.deepEqual(ready.surfaces.map(s=>s.view),[view]);
  assert.equal(ready.degraded_fallback,false);
  for(const state of ['loading','crashed','unavailable','hidden']){
   setState(state);
   const data=(await observe('dom',name)).data;
   assert.equal(data.tool_ok,true);
   assert.deepEqual(data.surfaces,[]);
   assert.equal(data.degraded_fallback,true);
   assert.equal(data.degraded_reason,'surface_unavailable');
   assert.match(data.next_action,/windows/);
   const all=(await observe('dom','all')).data;
   assert.equal(all.surfaces.length,1);
   const row=all.surfaces[0];
   if(state==='hidden')assert.equal(row.visible,false);
   else assert.equal(row[state],true);
   assert.doesNotMatch(JSON.stringify({data,all}),/private page content/);
  }
 }
});

test('Nova center_observe_live(usage) and center_map_query(telemetry) expose real Core and host telemetry read-only with strict isolation',async t=>{
 const fs=require('node:fs/promises');
 const {pathToFileURL}=require('node:url');
 const tmpDir=await fs.mkdtemp(path.join(os.tmpdir(),'aieyra-center-usage-'));
 t.after(()=>fs.rm(tmpDir,{recursive:true,force:true}));
 const configPath=path.join(tmpDir,'config.json');
 await fs.writeFile(configPath,'{}\n');

 const repoRoot=path.resolve(__dirname,'../../../../..');
 const osRoot=path.join(repoRoot,'核心','OS');
 const {createQuery}=await import(pathToFileURL(path.join(repoRoot,'中枢','AIDEBUG','cockpit-query.mjs')).href);
 const hubQuery=createQuery({profile:tmpDir,isolated:true});
 const bridge=createCenterBridge({
  root:osRoot,
  config:configPath,
  edition:{can:()=>true},
  coreCall:async method=>method==='workspace.turn_usage'?{ok:true,turns:[]}:[{program:'center',program_session:{id:'nova',state:'running'}}],
  hubQuery,
 });
 t.after(()=>bridge.close());

 // 1) Empty profile -> freshness=empty, correlations=[], never fabricates 0/pass.
 const emptyUsage=await bridge.call('_center',{tool:'center_observe_live',args:{aspect:'usage'}},'nova');
 assert.equal(emptyUsage.ok,true);
 assert.equal(emptyUsage.data.telemetry?.schema,'aieyra.hub.center-telemetry/1');
 assert.equal(emptyUsage.data.telemetry.requests.freshness,'empty');
 assert.equal(emptyUsage.data.telemetry.host.freshness,'empty');
 assert.deepEqual(emptyUsage.data.telemetry.correlations,[]);

 // 2) Populate real usage.jsonl + center/telemetry.json -> both observe(usage) and map_query(telemetry) reflect facts without leaks.
 const nowIso=new Date(Date.now()-4000).toISOString();
 await fs.mkdir(path.join(tmpDir,'conversations'),{recursive:true});
 await fs.writeFile(path.join(tmpDir,'conversations','usage.jsonl'),[
  JSON.stringify({session:'s1',role:'matrix',usage:{kind:'model',at:nowIso,host:'api.example.com',model:'gpt-test',outcome:'failed',error_category:'http_503',http_status:503,usage_status:'unknown',usage_reported:false,usage_estimated:false,input_tokens:0,output_tokens:0,duration_ms:210,prompt:'PRIVATE_USER_PROMPT'}}),
  JSON.stringify({session:'s1',role:'matrix',usage:{kind:'model',at:nowIso,host:'api.example.com',model:'gpt-test',outcome:'succeeded',usage_status:'reported',usage_reported:true,input_tokens:300,output_tokens:50,cached_tokens:150,duration_ms:900,timing:{first_byte_ms:140,first_event_ms:160,text_ms:200}}}),
 ].join('\n')+'\n');
 await fs.mkdir(path.join(tmpDir,'center'),{recursive:true});
 await fs.writeFile(path.join(tmpDir,'center','telemetry.json'),JSON.stringify({
  schema:'aieyra.center-telemetry/1',
  observedAt:nowIso,
  host:{
   observedAt:nowIso,
   resourceState:'fail',
   sources:{cpu:{state:'measured'},memory:{state:'measured'},disk:{state:'measured'},network:{state:'measured'},processes:{state:'measured'}},
   anomalies:[{code:'network_offline',severity:'fail',category:'network',value:0,threshold:1,detail:'token=secret_abc C:\\Users\\alice\\key.pem'}],
   hardware:{cpu:{utilizationPercent:18,logicalCores:8},memory:{totalBytes:16e9,freeBytes:8e9,usedPercent:50},disk:{totalBytes:100e9,availableBytes:60e9,usedPercent:40}},
   network:{state:'offline',externalInterfaces:0,ipv4Interfaces:0,ipv6Interfaces:0,loopbackUp:true},
   processCount:3,totalResidentBytes:200e6,
  },
 }));

 const liveUsage=await bridge.call('_center',{tool:'center_observe_live',args:{aspect:'usage'}},'nova');
 assert.equal(liveUsage.ok,true);
 assert.equal(liveUsage.data.telemetry.requests.freshness,'fresh');
 assert.equal(liveUsage.data.telemetry.requests.outcomes.failed,1);
 assert.equal(liveUsage.data.telemetry.requests.usage.unknownCount,1);
 assert.equal(liveUsage.data.telemetry.host.freshness,'fresh');
 assert.equal(liveUsage.data.telemetry.host.state,'watch');
 assert.equal(liveUsage.data.telemetry.host.network.state,'watch');
 assert.equal(liveUsage.data.telemetry.host.network.externalInterfaces,0);
 assert.ok(liveUsage.data.telemetry.correlations.every(c=>c.inferred===true));
 assert.ok(!JSON.stringify(liveUsage).includes('PRIVATE_USER_PROMPT'));
 assert.ok(!JSON.stringify(liveUsage).includes('secret_abc'));
 assert.ok(!JSON.stringify(liveUsage).includes('key.pem'));

 const mapTel=await bridge.call('_center',{tool:'center_map_query',args:{action:'telemetry',view:'requests',window_hours:24}},'nova');
 assert.equal(mapTel.ok,true);
 assert.equal(mapTel.data.result.schema,'aieyra.hub.core-request-telemetry/1');
 assert.equal(mapTel.data.result.outcomes.failed,1);

 const badView=await bridge.call('_center',{tool:'center_map_query',args:{action:'telemetry',view:'bogus_view'}},'nova');
 assert.equal(badView.ok,false);
 assert.equal(badView.tool_ok,false);
});


test('Nova sees only bounded operation metadata for this desktop, never input text or raw errors',async t=>{
 const {createProgramEvidence}=require('../host/program-evidence.cjs');
 const programEvidence=createProgramEvidence(),observe=live(t,{programEvidence});
 for(let n=0;n<100;n++)await programEvidence.run('code',{action:'document_read',path:'private.txt'},()=>({text:'secret phrase'}));
 await assert.rejects(programEvidence.run('code',{action:'document_apply',text:'private'},()=>{
  throw Error('文件版本改变 C:\\private.txt');
 }),/文件版本/);
 const {data}=await observe('usage',undefined,4);
 const log=data.program_operations;
 assert.equal(log.sequence,101);assert.equal(log.omitted,97);
 assert.equal(log.rows.at(-1).phase,'stale_target');assert.equal(log.failures,1);
 assert.doesNotMatch(JSON.stringify(log),/private|secret|版本改变/);
 const other=live(t,{programEvidence:createProgramEvidence()});
 assert.equal((await other('usage')).data.program_operations.sequence,0);
});

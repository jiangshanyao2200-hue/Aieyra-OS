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

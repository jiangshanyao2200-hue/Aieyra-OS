'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../../..');
const body=fs.readFileSync(path.join(root,'Program/os/app.mjs'),'utf8');
function renderer(){
 const hooks={},receipts=[],document={body:{inert:false},querySelector:()=>null};
 const api={onUpdatePrepare:f=>hooks.prepare=f,onUpdateResume:f=>hooks.resume=f,
  onComposerPrepareClose:f=>hooks.close=f,onComposerCloseResume:f=>hooks.cancel=f,
  composerCloseReady:async()=>({accepted:true}),updateAcknowledge:async p=>{receipts.push(p);return {ok:true}}};
 const field={value:''},draft={drain:async()=>{}};
 const values={api,document,code:null,outbox:new Map(),closed:false,readsPaused:false,readEpoch:0,pollTimer:null,refreshInFlight:null,
  contacts:null,programAgents:null,dockAgents:null,sessionStatus:null,workspace:null,composing:false,sending:false,
  sendAttempt:null,attachments:[],snapshot:{session_id:'home'},primaryDraftSession:'home',poll(){},clearTimeout,setTimeout,
  // Home supplies this optional performance marker outside the listener block.
  checkpoint(){},saveDraft(){},durableDraft:draft,$:()=>field,notice(){}};
 // Exercise the two real renderer listeners together, including shared pause and resume state.
 const start=body.indexOf('  let updateFrozen='),end=body.indexOf('  dockAgents=setupDockAgents(api);',start);
 assert(start>0&&end>start);
 const state=vm.runInNewContext(body.slice(start,end)+'\n(()=>({updateFrozen,readsPaused,inert:document.body.inert}))',values);
 return {api,hooks,state,draft,field,values,receipts};
}
test('a timed-out update cannot freeze the page again after its delayed draft write',async()=>{
 const ui=renderer();let done;
 ui.draft.drain=()=>new Promise(resolve=>{done=resolve});
 const pending=ui.hooks.prepare({id:'old'});
 ui.hooks.resume({});
 done();await pending;
 assert.equal(ui.state().inert,false);
 assert.equal(ui.state().readsPaused,false);
 assert.equal(ui.state().updateFrozen,false);
 assert.equal(ui.receipts.filter(row=>row.ready).length,0);
});
test('a cancelled composer close cannot restore inertness owned by a finished update',async()=>{
 const ui=renderer();
 await ui.hooks.prepare({id:'update'});
 assert.equal(ui.receipts[0].ready,true);
 assert.equal(ui.state().inert,true);
 await ui.hooks.close({id:'leave'});
 ui.hooks.resume({});assert.equal(ui.state().inert,true);
 ui.hooks.cancel({id:'leave'});
 assert.equal(ui.state().inert,false);
 assert.equal(ui.state().readsPaused,false);
});
test('a new composing state during preparation never acknowledges readiness',async()=>{
 const ui=renderer();
 ui.draft.drain=async()=>{ui.values.composing=true};
 await ui.hooks.prepare({id:'one'});
 assert.equal(ui.receipts[0].ready,false);
 ui.hooks.resume({});
 assert.equal(ui.state().inert,false);
});
test('a still-pending composer close vetoes a separate update',async()=>{
 const ui=renderer();
 await ui.hooks.close({id:'leave'});
 await ui.hooks.prepare({id:'one'});
 assert.equal(ui.receipts[0].ready,false);
 ui.hooks.resume({});assert.equal(ui.state().inert,true);
 ui.hooks.cancel({id:'leave'});assert.equal(ui.state().inert,false);
});
test('a successful preparation remains paused until update and close both return',async()=>{
 const ui=renderer();
 await ui.hooks.prepare({id:'one'});
 await ui.hooks.close({id:'leave'});
 ui.hooks.cancel({id:'leave'});assert.equal(ui.state().inert,true);
 ui.hooks.resume({});
 assert.equal(ui.state().inert,false);assert.equal(ui.state().readsPaused,false);
});
test('superseded and retired preparation must not acknowledge for another generation',async()=>{
 const ui=renderer();
 let done;
 ui.draft.drain=()=>new Promise(resolve=>{done=resolve});
 const first=ui.hooks.prepare({id:'first'});
 ui.hooks.resume({});
 ui.draft.drain=async()=>{};
 await ui.hooks.prepare({id:'second'});assert.equal(ui.state().inert,true);
 done();await first;
 assert.deepEqual(ui.receipts.map(row=>row.id),['second']);
 ui.hooks.resume({});assert.equal(ui.state().inert,false);
 ui.draft.drain=async()=>{ui.values.closed=true};
 await ui.hooks.prepare({id:'retired'});
 assert.deepEqual(ui.receipts.map(row=>row.id),['second']);
});
test('a message or session change during a write needs a fresh preparation',async()=>{
 for(const change of [ui=>ui.field.value='刚刚输入',ui=>ui.values.snapshot.session_id='other',ui=>ui.values.attachments.push('file')]){
  const ui=renderer();
  ui.draft.drain=async()=>change(ui);
  await ui.hooks.prepare({id:'one'});
  assert.equal(ui.receipts[0].ready,false);
  assert.equal(ui.state().inert,false);
  assert.equal(ui.state().readsPaused,false);
 }
});
test('a failed draft save refuses handoff and still allows the next preparation',async()=>{
 const ui=renderer();
 ui.draft.drain=async()=>{throw Error('write failed')};
 await ui.hooks.prepare({id:'one'});assert.equal(ui.receipts[0].ready,false);
 ui.hooks.resume({});ui.draft.drain=async()=>{};
 await ui.hooks.prepare({id:'two'});assert.equal(ui.receipts[1].ready,true);
 ui.hooks.resume({});assert.equal(ui.state().inert,false);
});

test('account recovery only refreshes a visible update page and never repeats a user action',async()=>{
 const {setupUpdates}=await import('../../../Program/settings/updates.mjs');
 const elements=new Map(),calls=[];
 const element=()=>({dataset:{},replaceChildren(){},append(){}});
 const getElementById=id=>{
  if(!elements.has(id))elements.set(id,element());
  return elements.get(id);
 };
 let emit,stop=0,phase='login_required';
 const page=setupUpdates({
  onAccountChanged(handler){emit=handler;return ()=>stop++;},
  async settingsUpdates({action}){calls.push(action);return {enabled:true,phase};}
 },{getElementById,createElement:element});
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 page.visibility(true);await settle();
 assert.equal(getElementById('release-phase').textContent,'需要登录');
 phase='rolled_back';
 for(let i=0;i<80;i++)emit();
 await settle();
 assert.equal(getElementById('release-phase').textContent,'已回滚');
 assert.deepEqual(calls,['status','status']);
 page.visibility(false);emit();await settle();
 assert.equal(calls.length,2);
 page.visibility(true);await settle();
 emit();page.close();page.close();await settle();
 assert.equal(stop,1);
 assert.deepEqual(calls,['status','status','status']);
});

test('a Coding draft created while preparing an update blocks the handoff',async()=>{
 const ui=renderer();let dirty=false;
 ui.values.code={checkDrafts(){if(dirty)throw Error('未保存');}};
 ui.draft.drain=async()=>{dirty=true;};
 await ui.hooks.prepare({id:'draft'});
 assert.equal(ui.receipts[0].ready,false);
 assert.equal(ui.state().inert,false);
});

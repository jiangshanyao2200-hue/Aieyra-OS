'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createComposerDraft}=require('../host/composer-draft.cjs');

const sessionID='a'.repeat(32),same='同文';
const agent={id:sessionID,name:'示例',generation:1,state:'idle'};
const contact={id:'b'.repeat(32),name:'示例',program:'browser',model_id:'stub',program_session:agent};
const style=Object.assign([],{getPropertyValue:()=>'',cssText:'',fontSize:'16px',fontFamily:'sans-serif'});
function documentStub(){
 return Object.assign(new EventTarget(),{
  hidden:false,getElementById:()=>null,querySelector:()=>null,
  body:{dataset:{},style,classList:{contains:()=>false}},documentElement:{style,className:''},
  defaultView:Object.assign(new EventTarget(),{devicePixelRatio:1}),
 });
}

// Two independent program windows use one real composer store. Only the
// presentation environment, conversation service and attachment RPCs are fake.
async function fixture(t){
 const {setupProgramAgentSurface}=await import('../ui/program-agent-surface.mjs');
 const globals={innerWidth:1280,innerHeight:800,getComputedStyle:()=>style,matchMedia:()=>({matches:false})};
 const originals=Object.getOwnPropertyDescriptors(globalThis);
 Object.assign(globalThis,globals);
 t.after(()=>{for(const name of Object.keys(globals)){
  if(originals[name])Object.defineProperty(globalThis,name,originals[name]);else delete globalThis[name];
 }});
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-program-draft-')),config=path.join(root,'config.json');
 fs.writeFileSync(config,'{}');
 const open=()=>createComposerDraft(config,root,{sessionID}),store=open(),windows=[],sent=[];
 t.after(async()=>{
  for(const surface of windows)surface.close();
  try{await store.close();}finally{fs.rmSync(root,{recursive:true,force:true});}
 });
 const disk=async()=>{const reader=open();try{return (await reader.sharedRead()).draft;}finally{await reader.close();}};
 async function windowForSession(){
  let receive,frame,hold=null;
  const messages=[],ready=Promise.withResolvers();
  const api={
   onFoldedAction(fn){receive=fn;return ()=>{receive=null;};},
   async foldedSurface(value){
    if(value.content){frame=structuredClone(value.content);if(frame.ready)ready.resolve();}
    return {ok:true};
   },
   async conversationAttachment(){return {ok:true,token:'synthetic'};},
   async conversation(p){
    if(p.action==='program_open')return {ok:true,configured:true,contact:structuredClone(contact),session:structuredClone(agent)};
    assert.equal(p.id,sessionID);
    if(p.action==='draft_shared_load'){
     const gate=hold;hold=null;
     const reply=await store.sharedRead();
     if(gate){gate.started.resolve();await gate.release.promise;}
     return reply;
    }
    if(p.action==='draft_shared_save')return store.sharedSave(p);
    if(p.action==='snapshot')return {ok:true,core_epoch:'epoch',agent:structuredClone(agent),messages:structuredClone(messages)};
    if(p.action==='send'){
     sent.push(p.request_id);
     return {ok:false,delivery:'unknown',error:'等待投递确认'};
    }
    throw Error('Unexpected action '+p.action);
   },
  };
  const surface=setupProgramAgentSurface(api,{navigation:{current:'browser-view'},onError:m=>ready.reject(Error(m))},documentStub());
  windows.push(surface);
  surface.connectStore({subscribe(fn){fn([structuredClone(contact)]);return ()=>{};},avatar(){return '';},refresh:async()=>{}});
  await ready.promise;
  const binding=()=>({task_id:frame.task_id,core_epoch:frame.core_epoch,edit_revision:frame.edit_revision});
  const editText=(action,text)=>receive({...binding(),action,text,edit_revision:frame.edit_revision+1});
  return {
   surface,frame:()=>frame,ids:()=>frame.recoverableSends.map(e=>e.id),
   input:text=>editText('input',text),send:text=>editText('send',text),
   ack:id=>messages.push({id,request_id:id,from:'user',text:same,at:'2026-01-01T00:00:00.000Z'}),
   button:choice=>({...binding(),action:'draft_resolve',text:JSON.stringify({id:frame.draftConflict.id,choice})}),
   click:p=>receive(p),
   async whileReading(button,fn){
    const gate=hold={started:Promise.withResolvers(),release:Promise.withResolvers()};
    const result=receive(button);
    try{
     await Promise.race([gate.started.promise,result.then(()=>{throw Error('missing review read');})]);
     await fn();
    }finally{gate.release.resolve();await result;}
   },
  };
 }
 const a=await windowForSession(),b=await windowForSession();
 return {a,b,store,disk,sent};
}

// In one ordering B already observed the receipt for A's first request.
// In the other B still retains it. Matching text never identifies a request.
async function collide(t,{acknowledged=true,text='本窗未保存'}={}){
 const f=await fixture(t),{a,b,sent,disk}=f;
 await a.send(same);
 assert.equal(sent.length,1);
 if(acknowledged)b.ack(sent[0]);
 await b.surface.refresh();
 await b.input(same);await b.send(same);
 assert.equal(sent.length,2);assert.notEqual(sent[0],sent[1]);
 const remote=acknowledged?[sent[1]]:[...sent];
 assert.deepEqual(a.ids(),[sent[0]]);assert.deepEqual(b.ids(),remote);
 assert.deepEqual((await disk()).outbox.map(e=>e.request_id),remote);
 await a.input(text);
 await assert.rejects(a.surface.flush());
 const conflict=a.frame().draftConflict;
 assert.ok(conflict?.id,'the affected window must offer explicit recovery');
 assert.equal(conflict.local.text,text);assert.equal(conflict.saved.text,same);
 assert.equal(conflict.local.pending.length,1);assert.equal(conflict.saved.pending.length,remote.length);
 assert.ok(!conflict.blocked&&!conflict.busy);
 return {...f,remote};
}

test('an explicit saved choice adopts the other pending request and its ownership without sending',async t=>{
 const {a,sent,remote,store,disk}=await collide(t);
 const before=await store.sharedRead(),button=a.button('saved');
 await a.click(button);await a.surface.flush();
 assert.ok(!a.frame().draftConflict);assert.equal(a.frame().draft,same);
 assert.deepEqual(a.ids(),remote);assert.equal(sent.length,2);
 assert.equal((await store.sharedRead()).draftGeneration,before.draftGeneration);
 assert.equal((await disk()).outbox[0].preserve_draft,false);
 a.ack(sent[1]);await a.surface.refresh();await a.surface.flush();
 assert.deepEqual(a.ids(),[]);assert.equal(a.frame().draft,'');
 assert.equal((await disk()).value,'');
 await a.input('后续编辑');await a.surface.flush();await a.click(button);
 assert.equal((await disk()).value,'后续编辑');assert.equal(sent.length,2);
});

for(const acknowledged of [true,false])test('keeping this editor preserves the authoritative outbox without re-sending, first receipt '+(acknowledged?'seen':'pending'),async t=>{
 const text=acknowledged?'新的本窗输入':same;
 const {a,sent,disk,remote}=await collide(t,{acknowledged,text});
 await a.click(a.button('local'));await a.surface.flush();
 assert.ok(!a.frame().draftConflict);assert.equal(a.frame().draft,text);
 assert.deepEqual(a.ids(),remote);assert.equal(sent.length,2);
 const saved=await disk();
 assert.equal(saved.value,text);assert.deepEqual(saved.outbox.map(e=>e.request_id),remote);
 assert.ok(saved.outbox.every(e=>e.preserve_draft===true));
 for(const id of sent)a.ack(id);
 await a.surface.refresh();await a.surface.flush();
 assert.deepEqual(a.ids(),[]);assert.equal(a.frame().draft,text);
 assert.equal((await disk()).value,text);assert.equal(sent.length,2);
});

test('a choice cannot cross a task, an epoch, or a subsequent local edit',async t=>{
 const {a,sent,disk}=await collide(t);
 const button=a.button('saved'),before=await disk();
 await a.click({...button,task_id:'c'.repeat(32)});
 await a.click({...button,core_epoch:'another:program:1'});
 assert.ok(a.frame().draftConflict);assert.equal(a.frame().draft,'本窗未保存');
 await a.input('本窗又修改');await a.click(button);
 assert.equal(a.frame().draft,'本窗又修改');assert.deepEqual(await disk(),before);
 assert.equal(sent.length,2);
});

test('a delayed local choice cannot overwrite an unseen second change in the other window',async t=>{
 const {a,b,sent,disk}=await collide(t);
 const button=a.button('local');
 await b.input('另一窗又修改');await b.surface.flush();
 const before=await disk();assert.equal(before.value,'另一窗又修改');
 await a.click(button);
 assert.equal(a.frame().draft,'本窗未保存');assert.deepEqual(await disk(),before);
 assert.equal(a.frame().draftConflict.saved.text,before.value);
 assert.notEqual(a.frame().draftConflict.id,JSON.parse(button.text).id);
 await a.click(a.button('saved'));await a.surface.flush();
 assert.equal(a.frame().draft,before.value);assert.ok(!a.frame().draftConflict);
 assert.equal(sent.length,2);
});

test('a delayed review read cannot discard typing or accept a second click while busy',async t=>{
 const {a,sent,disk}=await collide(t);
 const before=await disk(),button=a.button('saved');
 await a.whileReading(button,async()=>{
  assert.equal(a.frame().draftConflict.busy,true);
  await a.click(a.button('local'));
  await a.input('核对途中修改');
 });
 assert.equal(a.frame().draft,'核对途中修改');assert.deepEqual(await disk(),before);
 await assert.rejects(a.surface.flush());
 assert.equal(a.frame().draftConflict.local.text,'核对途中修改');
 await a.click(button);assert.equal(a.frame().draft,'核对途中修改');
 await a.click(a.button('local'));await a.surface.flush();
 assert.equal((await disk()).value,'核对途中修改');assert.equal(sent.length,2);
});

test('collapsing the program panel cancels a pending review choice',async t=>{
 const {a,sent,disk}=await collide(t);
 const before=await disk(),button=a.button('saved');
 await a.whileReading(button,async()=>{await a.click({...button,action:'close',text:''});});
 assert.equal(a.frame().expanded,false);assert.ok(!a.frame().draftConflict);
 assert.equal(a.frame().draft,'本窗未保存');assert.deepEqual(await disk(),before);
 assert.equal(a.surface.openChat('browser'),true);assert.ok(a.frame().draftConflict);
 await a.click(a.button('saved'));await a.surface.flush();
 assert.equal(a.frame().draft,same);assert.equal(sent.length,2);
});

test('a late receipt invalidates the earlier comparison without resurrecting the acknowledged entry',async t=>{
 const {a,sent,disk,remote}=await collide(t);
 const button=a.button('saved');
 a.ack(sent[0]);await a.surface.refresh();
 assert.deepEqual(a.ids(),[]);assert.equal(a.frame().draftConflict.local.pending.length,0);
 await a.click(button);assert.equal(a.frame().draft,'本窗未保存');
 await a.click(a.button('local'));await a.surface.flush();
 const saved=await disk();assert.equal(saved.value,'本窗未保存');
 assert.deepEqual(saved.outbox.map(e=>e.request_id),remote);assert.equal(sent.length,2);
});

for(const choice of ['local','saved'])test('an already observed receipt supersedes a still-pending disk entry when choosing '+choice,async t=>{
 const {a,b,sent,disk}=await collide(t,{acknowledged:false});
 const [first,second]=sent;
 a.ack(first);await a.surface.refresh();
 assert.deepEqual(a.ids(),[]);assert.deepEqual(b.ids(),[first,second]);
 assert.deepEqual((await disk()).outbox.map(e=>e.request_id),[first,second]);
 await a.click(a.button(choice));await a.surface.flush();
 const result=await disk();
 assert.ok(!a.frame().draftConflict);
 assert.deepEqual({visible:a.ids(),stored:result.outbox.map(e=>e.request_id)},{visible:[second],stored:[second]});
 assert.equal(result.value,choice==='local'?'本窗未保存':same);
 assert.equal(result.outbox[0].preserve_draft,choice==='local');
 assert.equal(sent.length,2);
});

test('closing and immediately reopening cannot reinstate an in-flight adoption',async t=>{
 const {a,sent,disk}=await collide(t);
 const before=await disk(),button=a.button('saved');
 await a.whileReading(button,async()=>{
  await a.click({...button,action:'close',text:''});
  assert.equal(a.frame().expanded,false);
  assert.equal(a.surface.openChat('browser'),true);
  assert.equal(a.frame().expanded,true);
 });
 assert.equal(a.frame().draft,'本窗未保存');
 assert.ok(a.frame().draftConflict);assert.deepEqual(await disk(),before);
 await a.click(a.button('saved'));await a.surface.flush();
 assert.ok(!a.frame().draftConflict);assert.equal(a.frame().draft,same);
 assert.equal(sent.length,2);
});

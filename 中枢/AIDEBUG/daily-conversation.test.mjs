import test from 'node:test';
import assert from 'node:assert/strict';
import {createDailyConversation} from '../../核心/OS/Client/Desktop/ui/daily-conversation.mjs';
import {createHealthMonitor} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';
import {setupComposerKeys} from '../../核心/OS/Client/Desktop/ui/composer-keyboard.mjs';
import {forAgent,outcomeText} from './situation.mjs';

// A transient mock renderer. No real events, API, user messages or files.
function fixture(t,beginOperation){
 function surface(){
  const callbacks=new Map();
  return {
   addEventListener(name,cb){callbacks.set(name,cb);},
   removeEventListener(name){callbacks.delete(name);},
   emit(name,props){callbacks.get(name)?.({currentTarget:this,type:name,...props});},
   count(){return callbacks.size;},
  };
 }
 const timers=new Map(),frames=new Map(),storage=new Map(),watching=new Set();
 let counter=0,seen=0;
 const win=Object.assign(surface(),{
  innerWidth:800,innerHeight:600,CSS:{escape:id=>id},
  localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
  requestAnimationFrame(callback){frames.set(++counter,callback);return counter;},
  cancelAnimationFrame:id=>frames.delete(id),
  setTimeout(callback){timers.set(++counter,callback);return counter;},
  clearTimeout:id=>timers.delete(id),
  IntersectionObserver:class{
   observe(el){watching.add(el);}
   unobserve(el){watching.delete(el);}
   disconnect(){watching.clear();}
  },
 });
 const tick=()=>{const work=[...frames.values()];frames.clear();for(const fn of work)fn();};
 const expire=()=>{for(const fn of [...timers.values()])fn();};
 const rect=top=>({top,bottom:top+30,left:40,right:440});
 const node=(id,top)=>{
  const row={dataset:{id}};
  return {isConnected:true,visible:true,top,row,dataset:{},
   checkVisibility(){return this.visible;},hasChildNodes:()=>true,
   closest:()=>row,contains(target){return target===this;},
   getBoundingClientRect(){return rect(this.top);},
   get textContent(){throw Error('receipt must not read DOM text');}
  };
 };
 const own=node('PRIVATE_INPUT',100),reply=node('PRIVATE_RESULT',210),voice=node('voice',320);
 voice.closest=()=>null;
 const chat=Object.assign(surface(),{
  getBoundingClientRect:()=>({top:50,bottom:400,left:20,right:600}),
  querySelector(selector){
   return [own,reply].find(el=>selector.includes('[data-id="'+el.row.dataset.id+'"]'))||null;
  }
 });
 const controls={conversation:chat,voice,'answer-stage':{dataset:{}},message:surface(),send:surface()};
 const doc=Object.assign(surface(),{hidden:false,focused:true,visibilityState:'visible',
  body:{dataset:{view:'home',chatExpanded:'true'}},hasFocus:()=>doc.focused,
  querySelector:()=>null,getElementById:id=>controls[id],
  elementFromPoint:(_,y)=>[own,reply,voice].find(el=>!el.covered&&y===el.top+15)
 });
 win.document=doc;
 const monitor=createHealthMonitor(win,{outcomeSince:Date.now()});
 monitor.subscribe(reason=>{if(reason==='outcome')seen++;});
 const observer=createDailyConversation(win,beginOperation?{
  beginOperation,get enabled(){return monitor.enabled;},
  subscribe:fn=>monitor.subscribe(fn),recordOutcome:(...args)=>monitor.recordOutcome(...args)
 }:monitor);
 t.after(()=>{
  observer.close();monitor.close();
  assert.equal(watching.size+timers.size+frames.size+chat.count(),0);
 });
 const user={id:'PRIVATE_INPUT',from:'user',to:'matrix',generation:7,agent_id:'PRIVATE_AGENT',state:'delivered'};
 const final={id:'PRIVATE_RESULT',from:'matrix',to:'user',generation:7,agent_id:user.agent_id,turn_id:user.id,state:'completed'};
 for(const message of [user,final])Object.defineProperty(message,'text',{get(){throw Error('receipt must not read message text');}});
 const row={id:final.id,turnID:user.id,from:'eyra',generation:7};
 const snap={ready:true,session_id:'PRIVATE_SESSION',root_id:'PRIVATE_SESSION',core_epoch:'PRIVATE_EPOCH',messages:[user]};
 const aliases=new Map();
 const arm=(isTrusted=true)=>observer.arm({type:'click',currentTarget:controls.send,isTrusted},snap,user.id);
 const paint=()=>{observer.paint(snap,[row],aliases,true);tick();};
 const complete=()=>{user.state='completed';snap.messages=[user,final];paint();};
 return {monitor,observer,win,doc,controls,storage,watching,user,final,own,reply,voice,chat,row,snap,aliases,arm,paint,complete,tick,expire,seen:()=>seen};
}

function tracked(t){
 const turns=[];
 const f=fixture(t,(...args)=>{
  const log=[...args];
  turns.push(log);
  return {
   observe(...steps){log.push(...steps);},
   fail(...steps){log.push('fail',...steps);},
   close(...args){log.push('close',...args);}
  };
 });
 return {...f,turns};
}

test('the five steps require separate evidence; queueing, occlusion and repeated frames add no steps',t=>{
 const f=tracked(t);
 f.arm(false);f.paint();
 assert.deepEqual(f.turns,[]);
 f.arm();f.user.state='queued';f.paint();
 assert.deepEqual(f.turns,[['eyra.turn','input']]);
 f.user.state='delivered';f.own.covered=true;f.paint();f.paint();
 assert.deepEqual(f.turns[0],['eyra.turn','input','accepted']);
 f.own.covered=false;f.chat.emit('scrollend');f.tick();
 f.reply.covered=true;f.complete();f.paint();
 assert.deepEqual(f.turns[0],['eyra.turn','input','accepted','userVisible','completed']);
 assert.equal(f.seen(),0);
 f.reply.covered=false;f.chat.emit('transitionend');f.tick();f.paint();
 assert.deepEqual(f.turns,[['eyra.turn','input','accepted','userVisible','completed','replyVisible','close']]);
 assert.equal(f.seen(),1);
});

test('a visible final voice cannot stand in for seeing the original user row',t=>{
 const f=tracked(t);
 f.arm();f.own.covered=true;
 f.controls['answer-stage'].dataset.kind='final';f.voice.dataset.bodyId=f.final.id;
 f.complete();f.paint();
 assert.deepEqual(f.turns,[['eyra.turn','input','accepted','completed']]);
 assert.equal(f.seen(),0);
 f.own.covered=false;f.chat.emit('scrollend');f.tick();
 assert.deepEqual(f.turns,[['eyra.turn','input','accepted','completed','userVisible','replyVisible','close']]);
 assert.equal(f.seen(),1);
});

test('only an explicit rejection for this unaccepted request and task can fail acceptance',t=>{
 const f=tracked(t);
 const receipt={request_id:f.user.id,task_id:f.snap.session_id,code:'not_admitted'};
 f.snap.messages=[];f.arm();
 for(const patch of [{task_id:'other'},{request_id:'other'},{code:'local_save_failed'},{code:'timeout'}])
  f.observer.rejected(f.snap,{...receipt,...patch});
 assert.deepEqual(f.turns,[['eyra.turn','input']]);
 f.observer.rejected(f.snap,receipt);f.observer.rejected(f.snap,receipt);
 f.arm();f.observer.rejected(f.snap,{...receipt,code:'attachment_rejected'});
 f.arm();f.snap.messages=[f.user];f.observer.rejected(f.snap,receipt);f.paint();
 f.observer.rejected(f.snap,receipt);f.expire();
 assert.deepEqual(f.turns,[
  ['eyra.turn','input','fail','accepted','close'],['eyra.turn','input','fail','accepted','close'],
  ['eyra.turn','input','accepted','userVisible','close']
 ]);
 assert.equal(f.seen(),0);
});

test('completion failure requires a matching terminal for the same input, agent and generation',t=>{
 const f=tracked(t);
 for(const patch of [{turn_id:'sibling'},{agent_id:'other'},{generation:8},{state:'cancelled'},{state:'completed'},{}]){
  f.user.state='delivered';f.snap.messages=[f.user];f.arm();f.paint();
  f.user.state='failed';f.snap.messages.push({...f.final,state:'failed',...patch});f.paint();f.expire();
  const failure=Object.keys(patch).length?[]:['fail','completed'];
  assert.deepEqual(f.turns.at(-1),['eyra.turn','input','accepted','userVisible',...failure,'close']);
 }
 assert.equal(f.seen(),0);
});

test('the monitor keeps uncertain, rejected and failed turns separate without persisting identifiers',t=>{
 const f=fixture(t);
 f.snap.messages=[];f.arm();f.expire();
 f.user.id='PRIVATE_REJECTED';f.arm();
 f.observer.rejected(f.snap,{task_id:f.snap.session_id,request_id:f.user.id,code:'not_admitted'});
 f.user.id=f.final.turn_id='PRIVATE_FAILED';
 f.user.state=f.final.state='timed_out';
 f.snap.messages=[f.user,f.final];f.arm();f.paint();
 const {operations}=f.monitor.snapshot();
 assert.deepEqual(operations.map(({observed,failed})=>[observed,failed]),[
  [['input','accepted'],'completed'],[['input'],'accepted'],[['input'],undefined]
 ]);
 assert.ok(!JSON.stringify([operations,...f.storage.values()]).includes('PRIVATE'));
 assert.equal(f.seen(),0);
});

test('a superseding arm cancels the old frame and scope changes close each handle exactly once',t=>{
 const f=tracked(t);
 f.arm();f.user.state='completed';f.snap.messages.push(f.final);
 f.observer.paint(f.snap,[f.row],f.aliases,true);
 f.user.id='NEW_INPUT';f.arm();f.tick();f.paint();f.expire();
 assert.deepEqual(f.turns,[
  ['eyra.turn','input','accepted','completed','close'],
  ['eyra.turn','input','accepted','close']
 ]);
 for(const interrupt of [()=>f.win.emit('blur'),()=>f.doc.emit('visibilitychange'),()=>f.doc.emit('workspace-view-before-change'),
   ()=>f.expire(),()=>f.monitor.reset(),()=>{f.snap.core_epoch+='-moved';},()=>f.monitor.setEnabled(false),()=>f.observer.close()]){
  f.arm();interrupt();f.paint();f.observer.rejected(f.snap,{});f.expire();
  assert.deepEqual(f.turns.at(-1),['eyra.turn','input','close']);
  f.monitor.setEnabled(true);
 }
 assert.equal(f.turns.length,10);
 assert.equal(f.seen(),0);
});

test('an unavailable or throwing operation recorder does not suppress the original receipt',t=>{
 let closed=0;
 for(const start of [()=>undefined,()=>{throw Error('offline');},()=>({observe(){throw Error('step');},close(){closed++;throw Error('close');}})]){
  const f=fixture(t,start);
  f.arm();f.paint();f.complete();
  assert.equal(f.seen(),1);
 }
 assert.equal(closed,1);
});

test('a locally submitted user row and later final voice emit one categorical receipt',t=>{
 const f=fixture(t);
 f.arm();f.paint();
 assert.equal(f.seen(),0);
 f.own.top=-200;
 f.controls['answer-stage'].dataset.kind='final';
 f.voice.dataset.bodyId=f.final.id;
 f.complete();f.paint();
 assert.equal(f.seen(),1);
 const feedback=forAgent(f.monitor.snapshot()).outcomes[0];
 const [operation]=f.monitor.snapshot().operations;
 assert.equal(operation.scenario,'eyra.turn');
 assert.deepEqual(operation.observed,['input','accepted','userVisible','completed','replyVisible']);
 assert.ok(!JSON.stringify(operation).includes('PRIVATE'));
 assert.deepEqual(feedback,{node:'os.home',kind:'conversation',result:'ok',at:feedback.at,status:'ok',origin:'foreground-input'});
 assert.match(outcomeText(feedback),/同一轮/);
 assert.ok(!JSON.stringify([...f.storage.values()]).includes('PRIVATE'));
 assert.equal(f.chat.count()+f.watching.size,0);
});

test('real keyboard handler passes the activation, a settled work row can own the final reply',t=>{
 const f=fixture(t);
 const unbind=setupComposerKeys(f.controls.message,{doc:f.doc,send:e=>f.observer.arm(e,f.snap,f.user.id)});
 f.controls.message.emit('keydown',{key:'Enter',ctrlKey:true,isTrusted:true,preventDefault(){}});
 f.paint();
 f.row.id=f.reply.row.dataset.id='PRIVATE_WORK';
 f.aliases.set(f.user.id,f.row.id);
 f.row.work={};
 f.complete();
 assert.equal(f.seen(),0);
 delete f.row.work;
 f.paint();
 assert.equal(f.seen(),1);
 unbind();
});

test('a covered or offscreen row does not count until it actually enters the viewport',t=>{
 const f=fixture(t);
 f.arm();f.own.top=460;f.reply.covered=true;f.complete();
 assert.equal(f.seen(),0);
 f.own.top=100;f.chat.emit('scrollend');f.tick();
 assert.equal(f.seen(),0);
 f.own.top=-200;f.reply.covered=false;f.chat.emit('transitionend');f.tick();
 assert.equal(f.seen(),1);
});

test('replay, commands, stale scopes, unknown ownership, failed and interrupted turns stay silent',t=>{
 const f=fixture(t);
 f.complete();f.arm(false);f.complete();
 f.observer.arm(undefined,f.snap,f.user.id);f.complete();
 f.monitor.recordOutcome('os.home','conversation','ok',undefined,'foreground-input');
 assert.equal(f.seen(),0);
 for(const patch of [{turn_id:null},{turn_id:'other'},{agent_id:'other'},{generation:3},{from:'tool'},{state:'failed'},{state:'commentary'}]){
  const prior={...f.final};
  Object.assign(f.final,patch);
  f.arm();f.complete();f.expire();
  Object.assign(f.final,prior);
 }
 for(const interrupt of [()=>f.win.emit('blur'),()=>f.doc.emit('visibilitychange'),()=>f.doc.emit('workspace-view-before-change'),
   ()=>f.expire(),()=>f.monitor.setEnabled(false),()=>f.monitor.reset(),()=>{f.snap.core_epoch+='-moved';},
   ()=>{f.doc.focused=false;},()=>{f.controls['answer-stage'].dataset.kind='thinking';f.row.streaming=true;}]) {
  f.arm();f.user.state='delivered';f.snap.messages=[f.user];f.paint();
  interrupt();f.complete();f.expire();
  f.monitor.setEnabled(true);f.doc.focused=true;
 }
 assert.equal(f.seen(),0);
});

test('pending draft, queued-only message, mismatched visible reply and a native mirror cannot prove a turn',t=>{
 const f=fixture(t);
 f.arm();f.user.state='queued';f.snap.messages.push(f.final);f.paint();
 f.expire();f.arm();f.row.id='unrelated';
 f.controls['answer-stage'].dataset.kind='final';f.voice.dataset.bodyId='different';f.complete();
 f.expire();f.doc.body.dataset.homeNativeChat='true';f.row.id=f.final.id;f.arm();f.complete();
 assert.equal(f.seen(),0);
});

test('a superseded snapshot cannot emit a visible reply from the previous frame',t=>{
 const f=fixture(t);
 f.arm();f.user.state='completed';f.snap.messages.push(f.final);
 f.observer.paint(f.snap,[f.row],f.aliases,true);
 f.snap.messages=[f.user];
 f.observer.paint(f.snap,[f.row],f.aliases,true);
 f.tick();
 assert.equal(f.seen(),0);
});

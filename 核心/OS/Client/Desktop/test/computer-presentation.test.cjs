// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: fixture
// Impact: python -B scripts/code-atlas.py show Client/Desktop/test/computer-presentation.test.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{EventEmitter}=require('node:events'),{Writable}=require('node:stream');
function fixture(failPipe=false){
 const calls=[],pending=[],identity={pid:77,handle:'12',path:'C:\\fixture.exe',started:'1',session:1,window_state:{foreground:true}};
 const spawn=()=>{
  const child=new EventEmitter();child.stdout=new EventEmitter();child.stderr=new EventEmitter();
  const finish=data=>{if(child.done)return;child.done=true;child.stdout.emit('data',Buffer.from(JSON.stringify(data)));child.emit('close',0);};
  child.kill=()=>{child.killed=true;setImmediate(()=>{if(!child.done){child.done=true;child.emit('close',1);}});};
  child.stdin=new Writable({write(raw,_encoding,done){if(failPipe){failPipe=false;done(Object.assign(Error('closed pipe'),{code:'EPIPE'}));return;}const a=JSON.parse(raw);calls.push(a);if(a.action==='list')setImmediate(()=>finish({ok:true,windows:[identity]}));else if(a.action==='inspect')setImmediate(()=>finish({ok:true,identity,elements:[{id:'field'},{id:'protected',password:true}]}));else pending.push({child,finish,args:a});done();}});
  return child;
 };
 const module={exports:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/agent-computer.cjs'),'utf8'),{module,require:name=>name==='node:child_process'?{spawn}:name.startsWith('./')?require('../src/'+name.slice(2)):require(name),__dirname:path.join(__dirname,'../src'),process:{platform:'win32',env:{}},AbortSignal,AbortController,setTimeout,clearTimeout},{filename:'agent-computer.cjs'});
 return {sibling:()=>module.exports.createComputer('C:\\sibling-config.json'),computer:module.exports.createComputer('C:\\fixture-config.json'),calls,pending,identity};
}
test('desktop presentation gates dispatch, consumes observations before async input, and revokes pending input',async()=>{
 const f=fixture(),call=a=>f.computer.call('owner',a);try{
  const attached=await call({action:'attach',...f.identity}),window_id=attached.window_id;assert.equal(attached.presentation,'display');
  let observation=await call({action:'inspect',window_id});const before=f.calls.length;
  for(const action of ['click','set_value','keypress'])await assert.rejects(()=>call({action,window_id,revision:observation.revision,value:'a'}),/display_only/);
  assert.equal(f.calls.length,before,'display input reached the OS executor');
  await call({action:'presentation',window_id,presentation:'interactive'});
  await assert.rejects(()=>call({action:'click',window_id,revision:observation.revision}),/stale_snapshot/);
  observation=await call({action:'inspect',window_id});
  const first=call({action:'set_value',window_id,revision:observation.revision,element_id:'field',value:'a'});const cancelled=assert.rejects(first,/cancelled/);
  await assert.rejects(()=>call({action:'click',window_id,revision:observation.revision}),/stale_snapshot/);assert.equal(f.pending.length,1);
  await call({action:'presentation',window_id,presentation:'display'});await cancelled;assert.equal(f.pending[0].child.killed,true);
  observation=await call({action:'inspect',window_id});assert.equal(observation.presentation,'display');
  await assert.rejects(()=>f.computer.call('other',{action:'presentation',window_id,presentation:'interactive'}),/Unknown window/);
 }finally{f.computer.close();}
});

test('one writer per actual window lifetime including separate service instances and aliases',async()=>{
 const f=fixture(),second=f.sibling();
 try{
  const attach=(host,owner,presentation='interactive')=>host.call(owner,{action:'attach',...f.identity,presentation});
  const a=await attach(f.computer,'eyra');
  for(const owner of ['eyra','aria'])await assert.rejects(()=>attach(f.computer,owner),/window_busy/);
  await assert.rejects(()=>attach(second,'aria'),/window_busy/);
  const b=await attach(second,'aria','display');
  const mode=(presentation)=>second.call('aria',{action:'presentation',window_id:b.window_id,presentation});
  await assert.rejects(()=>mode('interactive'),/window_busy/);
  await mode('display'); // A reader cannot drop another session's lease.
  await assert.rejects(()=>mode('interactive'),/window_busy/);
  assert.equal(f.computer.release('eyra').released,1);
  assert.equal((await mode('interactive')).presentation,'interactive');
  f.identity.started='2'; // HWND and PID reused by a different instance.
  const next=await attach(f.computer,'eyra');
  assert.notEqual(a.window_id,next.window_id);
  await f.computer.call('eyra',{action:'detach',window_id:next.window_id});
  await attach(f.computer,'vera');
  f.computer.close();
  await attach(second,'another');
 }finally{f.computer.close();second.close();}
});

test('release cancels an in-flight lookup before it can capture the next owner’s window',async()=>{
 const f=fixture(),attach=owner=>f.computer.call(owner,{action:'attach',...f.identity,presentation:'interactive'});
 try{
  const pending=attach('eyra');
  f.computer.release('eyra');
  await assert.rejects(pending,/cancelled|closed/);
  assert.equal((await attach('vera')).state,'bound');
 }finally{f.computer.close();}
});

test('ending a session cancels its window enumeration without disturbing another owner',async()=>{
 const f=fixture();
 try{
  const old=f.computer.call('a',{action:'list'}),next=f.computer.call('b',{action:'list'});
  assert.equal(f.computer.release('a').released,0);
  const [ended,live]=await Promise.allSettled([old,next]);
  assert.equal(ended.status,'rejected');assert.match(ended.reason.message,/cancelled|closed/);
  assert.equal(live.status,'fulfilled');assert.equal(live.value.windows.length,1);
 }finally{f.computer.close();}
});

test('desktop input is never queued across windows and observations are host-owned',async()=>{
 const f=fixture(),call=a=>f.computer.call('eyra',a);
 try{
  const attach=()=>call({action:'attach',...f.identity,presentation:'interactive'});
  const a=await attach();f.identity.handle='13';const b=await attach();
  const inspect=w=>call({action:'inspect',window_id:w.window_id});
  const first=await inspect(a),second=await inspect(b);
  const input=w=>({action:'set_value',window_id:w.window_id,revision:w.revision,element_id:'field',value:'a',observed_foreground:false});
  for(const element_id of ['protected','unseen'])await assert.rejects(()=>call({...input(second),element_id}),/control not observed/);
  const sent=call(input(first));
  assert.equal(f.pending[0].args.observed_foreground,true);
  await assert.rejects(()=>call(input(second)),/desktop_busy/);
  assert.equal(f.pending.length,1);
  f.pending[0].finish({ok:true,performed:'set_value'});
  const r=await sent;
  assert.equal(r.target_kind,'windows_window');assert.equal(r.target_id,a.window_id);
  assert.equal(r.state,'dispatched');assert.equal(r.verified,false);
  assert.notEqual(r.request_id,first.request_id);
  await assert.rejects(()=>call(input(second)),/stale_snapshot/);
  const fresh=await inspect(b),rejected=call(input(fresh));
  f.pending[1].finish({ok:false,dispatched:false,error:'focus_changed: observe again'});
  const stopped=await rejected;
  assert.equal(stopped.state,'rejected');assert.equal(stopped.presentation,'display');
  await assert.rejects(()=>call(input(fresh)),/display_only/);
  await attach();
 }finally{f.computer.close();}
});

test('cancelled input retains the desktop until native close and cannot resume from a stale revision',async()=>{
 const f=fixture(),call=a=>f.computer.call('a',a);
 try{
  const {window_id}=await call({action:'attach',...f.identity,presentation:'interactive'});
  const {revision}=await call({action:'inspect',window_id});
  const input=call({action:'set_value',window_id,revision,element_id:'field',value:'test'});
  const done=assert.rejects(input,/cancelled/);
  const other=f.sibling();
  try{
   f.identity.handle='22';
   const b=await other.call('b',{action:'attach',...f.identity,presentation:'interactive'});
   const ask=()=>other.call('b',{action:'inspect',window_id:b.window_id});
   const seen=await ask();
   f.computer.release('a');
   await assert.rejects(()=>other.call('b',{action:'set_value',window_id:b.window_id,revision:seen.revision,value:'other'}),/desktop_busy/);
   await done;
   await assert.rejects(()=>call({action:'inspect',window_id}),/Unknown window/);
   assert.equal((await ask()).state,'observed');
  }finally{other.close();}
 }finally{f.computer.close();}
});

// Resolve even an unexpected dispatch so a broken guard fails immediately.
async function mustStop(f,run,pattern){
 const count=f.pending.length,result=run();
 if(f.pending.length!==count)f.pending.at(-1).finish({ok:true});
 await assert.rejects(result,pattern);
 assert.equal(f.pending.length,count);
}

test('a completed input invalidates earlier observations even after focus returns to the other window',async()=>{
 const f=fixture(),call=a=>f.computer.call('eyra',a);
 try{
  const attach=()=>call({action:'attach',...f.identity,presentation:'interactive'});
  const a=await attach();f.identity.handle='33';const b=await attach();
  const inspect=w=>call({action:'inspect',window_id:w.window_id});
  const focus=w=>call({action:'focus',window_id:w.window_id,revision:w.revision});
  const first=await inspect(a),before=await inspect(b);
  const sent=focus(first);f.pending[0].finish({ok:true,performed:'focus'});
  assert.equal((await sent).state,'dispatched');
  await mustStop(f,()=>focus(before),/stale_snapshot/);
  const fresh=await inspect(b),next=focus(fresh);
  f.pending[1].finish({ok:true,performed:'focus'});
  assert.equal((await next).state,'dispatched');
 }finally{f.computer.close();}
});

test('a successor cannot use an observation made while the released native writer is winding down',async()=>{
 const f=fixture(),other=f.sibling(),call=a=>f.computer.call('a',a),next=a=>other.call('b',a);
 try{
  const attach={action:'attach',...f.identity,presentation:'interactive'};
  const a=await call(attach),old=await call({action:'inspect',window_id:a.window_id});
  const sent=call({action:'click',window_id:a.window_id,revision:old.revision,element_id:'field'});
  const pending=f.pending[0];pending.child.kill=()=>{}; // hold native close until after inspection
  const cancelled=assert.rejects(sent,/cancelled/);
  assert.equal(f.computer.release('a').released,1);await cancelled;
  const {window_id}=await next(attach),seen=await next({action:'inspect',window_id});
  pending.finish({ok:true,performed:'click'});
  const click=revision=>next({action:'click',window_id,revision,element_id:'field'});
  await mustStop(f,()=>click(seen.revision),/stale_snapshot/);
  const fresh=await next({action:'inspect',window_id}),accepted=click(fresh.revision);
  f.pending[1].finish({ok:true,performed:'click'});
  assert.equal((await accepted).state,'dispatched');
 }finally{other.close();f.computer.close();}
});

test('native evidence of human input or target loss releases control even after a partial dispatch',async()=>{
 const f=fixture(),call=a=>f.computer.call('a',a);
 try{
  const {window_id}=await call({action:'attach',...f.identity});
  for(const error of ['Target is not the foreground window','Release held modifiers and mouse buttons first',
   'Pointer moved, observe again','Window process changed, attach again','Window changed or hidden, attach again']){
   await call({action:'presentation',window_id,presentation:'interactive'});
   const {revision}=await call({action:'inspect',window_id});
   const sent=call({action:'keypress',window_id,revision,key:'Enter'});
   f.pending.at(-1).finish({ok:false,dispatched:null,error:'Exception calling "Ready": '+error});
   const stopped=await sent;
   assert.equal(stopped.state,'unknown');assert.equal(stopped.presentation,'display',error);
   const read=await call({action:'inspect',window_id});
   await mustStop(f,()=>call({action:'focus',window_id,revision:read.revision}),/display_only/);
   const other=await f.computer.call('b',{action:'attach',...f.identity,presentation:'interactive'});
   await f.computer.call('b',{action:'detach',window_id:other.window_id});
  }
 }finally{f.computer.close();}
});

test('an omitted set_value cannot be coerced to a native clear, while an explicit empty value is valid',async()=>{
 const f=fixture(),call=a=>f.computer.call('a',a);
 try{
  const {window_id}=await call({action:'attach',...f.identity,presentation:'interactive'});
  const {revision}=await call({action:'inspect',window_id});
  const input={action:'set_value',window_id,revision,element_id:'field'};
  await mustStop(f,()=>call(input),/value/);
  await mustStop(f,()=>call({...input,value:null}),/value/);
  const sent=call({...input,value:''});assert.equal(f.pending[0].args.value,'');
  f.pending[0].finish({ok:true,performed:'set_value'});
  assert.equal((await sent).state,'dispatched');
 }finally{f.computer.close();}
});

test('a named control cannot silently fall back to foreground input or an implicit target',async()=>{
 const f=fixture(),call=a=>f.computer.call('a',a);
 try{
  const {window_id}=await call({action:'attach',...f.identity,presentation:'interactive'});
  const {revision}=await call({action:'inspect',window_id});
  const args={window_id,revision};
  await mustStop(f,()=>call({...args,action:'focus',element_id:'field'}),/element_id/);
  await mustStop(f,()=>call({...args,action:'type_text',text:'text',element_id:'field'}),/element_id/);
  await mustStop(f,()=>call({...args,action:'set_value',value:'text'}),/element_id/);
  await mustStop(f,()=>call({...args,action:'keypress',key:'Enter',element_id:'field',x:1,y:1}),/coordinates/);
  await mustStop(f,()=>call({...args,action:'keypress',element_id:'field'}),/key/);
  await mustStop(f,()=>call({...args,action:'click'}),/element_id/);
  const sent=call({...args,action:'keypress',key:'Enter',element_id:'field'});
  f.pending[0].finish({ok:true,performed:'keypress'});
  assert.equal((await sent).state,'dispatched');
 }finally{f.computer.close();}
});

test('a closed computer request pipe reports failure without crashing and a later request still works',async()=>{
 const f=fixture(true);
 try{
  await assert.rejects(()=>f.computer.call('owner',{action:'list'}),/pipe closed; outcome unknown/);
  const next=await f.computer.call('owner',{action:'list'});
  assert.equal(next.ok,true);assert.equal(next.windows[0].pid,f.identity.pid);assert.equal(f.calls.length,1);
 }finally{f.computer.close();}
});

test('the host owns the helper paths, target and latest revision',async()=>{
 const f=fixture(),call=a=>f.computer.call('owner',a);
 try{
  await assert.rejects(()=>call({action:'attach',...f.identity,started:'older'}),/match list/);
  await assert.rejects(()=>call({action:'list',pid:-1}),/process identity/);
  const {window_id,identity}=await call({action:'attach',...f.identity,presentation:'interactive'});
  identity.handle='changed';
  const observed=await call({action:'inspect',window_id,identity:{},capture_path:'caller',cancel_path:'caller',observation:{width:400}});
  const sent=f.calls.at(-1);
  assert.equal(sent.identity.handle,'12');
  assert.equal(sent.observation,null);
  for(const field of ['capture_path','cancel_path'])assert(!Object.hasOwn(sent,field));
  await assert.rejects(()=>call({action:'click',window_id,revision:observed.revision,x:1,y:2}),/screenshot_required/);
  const next=await call({action:'inspect',window_id});
  assert.notEqual(observed.revision,next.revision);
  await assert.rejects(()=>call({action:'focus',revision:observed.revision,window_id}),/stale_snapshot/);
  await call({action:'detach',window_id});
  await assert.rejects(()=>call({action:'inspect',window_id}),/Unknown window/);
 }finally{f.computer.close();}
 await assert.rejects(()=>call({action:'list'}),/closed/);
});

test('task windows bind owner and browser data before asynchronous startup',t=>{
 const temp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'matrix-window-test-'));
 t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
 const {prepare,confirm}=require('../src/matrix-window-profile.cjs');
 const owner={port:21201,token:'a'.repeat(64),task_id:'',session_id:'',config:path.join(temp,'config.json')};
 const slots=[],app={setPath:(k,v)=>{assert.equal(k,'userData');assert(fs.statSync(v).isDirectory());slots.push(v);}};
 fs.writeFileSync(owner.config,'{}');
 prepare(app,owner);confirm(owner,{...owner});
 assert(slots[0].startsWith(temp+path.sep));
 const scoped={...owner,session_id:'b'.repeat(32),task_id:'c'.repeat(32)};
 prepare(app,scoped);
 assert.notEqual(slots[0],slots[1]);
 assert(slots[1].endsWith(path.join(scoped.session_id,'task-windows',scoped.task_id)));
 for(const key of ['session_id','config','task_id'])assert.throws(()=>confirm(scoped,{...scoped,[key]:'changed'}),/owner/);
 for(const patch of [{token:'malformed'},{port:0},{session_id:''},{task_id:'..'},{config:'relative'}])assert.throws(()=>prepare(app,{...scoped,...patch}));
 assert.equal(slots.length,2);
});

test('closing the run only forgets observations belonging to its owner',async()=>{
 const f=fixture();
 try{
  const attach=owner=>f.computer.call(owner,{action:'attach',...f.identity});
  const a=await attach('eyra'),b=await attach('aria');
  const inspect=({window_id})=>({action:'inspect',window_id});
  assert.equal(f.computer.release('').released,0);
  assert.equal(f.computer.release('eyra').released,1);
  assert.equal(f.computer.release('eyra').released,0);
  await assert.rejects(()=>f.computer.call('eyra',inspect(a)),/Unknown window/);
  assert.equal((await f.computer.call('aria',inspect(b))).ok,true);
  const abort=new AbortController();abort.abort();
  await assert.rejects(()=>f.computer.call('aria',{action:'presentation',window_id:b.window_id,presentation:'interactive'},abort.signal),/cancelled/);
  assert.equal((await f.computer.call('aria',inspect(b))).presentation,'display');
  for(let i=0;i<35;i++){
   await attach('short-lived');
   assert.equal(f.computer.release('short-lived').released,1);
  }
  assert.equal(f.computer.release('aria').released,1);
 }finally{f.computer.close();}
});

test('desktop runtime contains all Windows computer dependencies',()=>{
 const root=path.join(__dirname,'../src');
 const helper=fs.readFileSync(path.join(root,'computer-use.ps1'),'utf8');
 assert.equal(helper.charCodeAt(0),0xfeff,'Windows PowerShell 5.1 must read Unicode');
 assert.match(helper,/computer-input\.cs/);
 const native=fs.readFileSync(path.join(root,'computer-input.cs'),'utf8');
 for(const [,name] of helper.matchAll(/\[AgentInput\]::(\w+)\(/g)){
  assert.match(native,new RegExp('public static (?:extern )?\\w+ '+name+'\\('));
 }
});

test('agent-computer cleans up abort listener on spawn error and rejects non-array windows without TypeError',async()=>{
 let mode='error';
 const spawn=()=>{
  const child=new EventEmitter();child.stdout=new EventEmitter();child.stderr=new EventEmitter();
  child.kill=()=>{child.killed=true;};
  child.stdin=new Writable({write(_raw,_enc,done){
   if(mode==='error')setImmediate(()=>child.emit('error',Object.assign(Error('ENOENT'),{code:'ENOENT'})));
   else setImmediate(()=>{child.stdout.emit('data',Buffer.from(JSON.stringify({ok:true,windows:null})));child.emit('close',0);});
   done();
  }});
  return child;
 };
 const mod={exports:{}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/agent-computer.cjs'),'utf8'),{module:mod,require:name=>name==='node:child_process'?{spawn}:name.startsWith('./')?require('../src/'+name.slice(2)):require(name),__dirname:path.join(__dirname,'../src'),process:{platform:'win32',env:{}},AbortSignal,AbortController,setTimeout,clearTimeout},{filename:'agent-computer.cjs'});
 const computer=mod.exports.createComputer('C:\\fixture-config.json');
 try{
  const ac=new AbortController();
  let removed=0;
  const origRemove=ac.signal.removeEventListener.bind(ac.signal);
  ac.signal.removeEventListener=(...args)=>{removed++;return origRemove(...args);};
  await assert.rejects(()=>computer.call('owner',{action:'list'},ac.signal),/runtime unavailable/);
  assert.equal(removed,1,'spawn error must invoke cleanup() and remove abort listener');
  mode='null-windows';
  await assert.rejects(()=>computer.call('owner',{action:'attach',pid:77,handle:'12',path:'C:\\app.exe'}),/match list/);
 }finally{computer.close();}
});

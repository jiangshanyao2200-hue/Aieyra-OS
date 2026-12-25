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
 const calls=[],pending=[],identity={pid:77,handle:'12',path:'C:\\fixture.exe',started:'1'};
 const spawn=()=>{
  const child=new EventEmitter();child.stdout=new EventEmitter();child.stderr=new EventEmitter();
  const finish=data=>{if(child.done)return;child.done=true;child.stdout.emit('data',Buffer.from(JSON.stringify(data)));child.emit('close',0);};
  child.kill=()=>{child.killed=true;setImmediate(()=>{if(!child.done){child.done=true;child.emit('close',1);}});};
  child.stdin=new Writable({write(raw,_encoding,done){if(failPipe){failPipe=false;done(Object.assign(Error('closed pipe'),{code:'EPIPE'}));return;}const a=JSON.parse(raw);calls.push(a);if(a.action==='list')setImmediate(()=>finish({ok:true,windows:[identity]}));else if(a.action==='inspect')setImmediate(()=>finish({ok:true,elements:[]}));else pending.push({child,finish,args:a});done();}});
  return child;
 };
 const module={exports:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../src/agent-computer.cjs'),'utf8'),{module,require:name=>name==='node:child_process'?{spawn}:name.startsWith('./')?require('../src/'+name.slice(2)):require(name),__dirname:path.join(__dirname,'../src'),process:{platform:'win32',env:{}},AbortSignal,AbortController,setTimeout,clearTimeout},{filename:'agent-computer.cjs'});
 return {computer:module.exports.createComputer('C:\\fixture-config.json'),calls,pending,identity};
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
  const first=call({action:'set_value',window_id,revision:observation.revision,value:'a'});const cancelled=assert.rejects(first,/cancelled/);
  await assert.rejects(()=>call({action:'click',window_id,revision:observation.revision}),/stale_snapshot/);assert.equal(f.pending.length,1);
  await call({action:'presentation',window_id,presentation:'display'});await cancelled;assert.equal(f.pending[0].child.killed,true);
  observation=await call({action:'inspect',window_id});assert.equal(observation.presentation,'display');
  await assert.rejects(()=>f.computer.call('other',{action:'presentation',window_id,presentation:'interactive'}),/Unknown window/);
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

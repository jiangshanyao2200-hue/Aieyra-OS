'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');

test('a stable facade follows validated changes and retains the last working implementation',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-check-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const {createLiveServices}=require('../host/live-services.cjs');
 const {setTimeout:pause}=require('node:timers/promises');
 const errors=[],manager=createLiveServices({onError:e=>errors.push(e)});
 const file=path.join(dir,'fixture.cjs');
 const save=v=>fs.writeFileSync(file,'exports.make=()=>({read:()=>'+v+'});');
 t.after(()=>{manager.close();delete require.cache[file]});
 save(1);
 const {read}=manager.open(file,'make',[],candidate=>assert.ok(candidate.read()>0));
 async function until(done){
  const stop=Date.now()+5000;
  while(!done()&&Date.now()<stop)await pause(25);
  assert.ok(done());
 }
 assert.equal(read(),1);
 save(2);
 await until(()=>read()===2);
 save(-1);
 await until(()=>errors.length>0);
 assert.equal(read(),2);
});

const {EventEmitter}=require('node:events');
const {setTimeout:pause}=require('node:timers/promises');
const {createLiveServices}=require('../host/live-services.cjs');

function text(version){
 return 'exports.make=()=>({version:'+version+', read(){return this.version}, async later(gate){await gate;return this.read()}})';
}
async function until(done){
 const stop=Date.now()+5000;
 while(!done()&&Date.now()<stop)await pause(15);
 assert.ok(done());
}
function setup(t,options={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-live-'));
 const files=['profile.cjs','settings.cjs'].map(name=>path.join(dir,name));
 const errors=[],batches=[];
 const manager=createLiveServices({onError:e=>errors.push(e),onBatch:event=>batches.push(event),...options});
 for(const file of files)fs.writeFileSync(file,text(1));
 t.after(()=>{
  manager.close();
  for(const file of files)delete require.cache[file];
  assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));
  fs.rmSync(dir,{recursive:true,force:true});
 });
 return {manager,dir,files,errors,batches};
}

// Deliver directory events in a fixed order without making assumptions
// about the local platform's notification coalescing.
function signals(t,onSubscribe){
 const listeners=[],polls=new Map();
 t.mock.method(fs,'watch',(dir,options,onEvent)=>{
  const watcher=new EventEmitter();
  watcher.close=()=>{watcher.closed=true;};
  listeners.push({dir,onEvent,watcher});
  onSubscribe?.();
  return watcher;
 });
 t.mock.method(fs,'watchFile',(file,opts,callback)=>polls.set(file,callback));
 t.mock.method(fs,'unwatchFile',(file,callback)=>{
  assert.equal(polls.get(file),callback);
  polls.delete(file);
 });
 return {listeners,polls,change(name){for(const row of listeners)row.onEvent('change',name);}};
}

test('native saves, delete and replace, rollback and calls straddling a commit',async t=>{
 const {manager,dir,files:[file],errors,batches}=setup(t);
 const facade=manager.open(file,'make',[],next=>next.read()>0);
 const {read,later}=facade;
 let resume;
 const started=later(new Promise(resolve=>resume=resolve));
 for(let i=2;i<=45;i++)fs.writeFileSync(file,text(i));
 const temp=path.join(dir,'editor.tmp');
 fs.writeFileSync(temp,text(46));
 fs.renameSync(temp,file);
 await until(()=>read()===46);
 assert.equal(facade.read,read);
 assert.equal(facade.later,later);
 assert.equal(facade.version,46);
 resume();
 assert.equal(await started,1);
 assert.equal(await later(Promise.resolve()),46);
 fs.renameSync(file,temp);
 await pause(120);
 assert.equal(read(),46);
 fs.writeFileSync(file,text(1));
 await until(()=>read()===1);
 assert.equal(errors.length,0);
 assert.deepEqual(batches.map(e=>e.generation),batches.map((_,i)=>i+1));
 assert.ok(batches.every(e=>e.kind==='services'&&e.applied===1&&e.failed===0&&e.files[0]===file));
});

test('one event for a batch, independent failures, ignored neighbors and missing filenames',async t=>{
 const events=signals(t);
 const {manager,files:[a,b],errors,batches}=setup(t);
 const first=manager.open(a,'make',[],next=>assert.ok(next.read()>0));
 const second=manager.open(b,'make',[],next=>next.read()>0);
 const before=require.cache[b];
 fs.writeFileSync(a,text(2));fs.writeFileSync(b,text(-1));
 events.change('editor.tmp');
 await pause(140);
 assert.equal(first.read(),1);
 assert.equal(batches.length,0);
 events.change(null);
 await until(()=>batches.length===1);
 assert.deepEqual({...batches[0],files:batches[0].files.slice().sort()},
   {kind:'services',files:[a,b].sort(),applied:1,failed:1,generation:1});
 assert.equal(first.read(),2);assert.equal(second.read(),1);
 assert.equal(require.cache[b],before);
 assert.equal(errors.length,1);
 events.change(null);events.polls.get(a)();events.polls.get(b)();
 await pause(140);
 assert.equal(batches.length,1);
 fs.writeFileSync(b,text(3));
 events.change(Buffer.from(path.basename(b)));
 await until(()=>second.read()===3);
 assert.deepEqual(batches[1],{kind:'services',files:[b],applied:1,failed:0,generation:2});
});

test('syntax, factory, interface and validation failures never replace a good module',async t=>{
 const events=signals(t);
 const {manager,files:[file],errors,batches}=setup(t);
 const {read}=manager.open(file,'make',[],next=>{
  if(next.read()===-3)return Promise.reject(Error('async result'));
  if(next.read()===-2)throw Error('rejected by readback');
  return next.read()>0;
 });
 const before=require.cache[file];
 const owner=require.cache[require.resolve('../host/live-services.cjs')];
 let generation=0;
 for(const source of ['this is not JS','exports.make=()=>{throw Error("bad")}',
   'exports.make=()=>({version:0,read:4})',text(-1),text(-2),text(-3)]){
  fs.writeFileSync(file,source);
  events.change(path.basename(file));
  generation++;
  await until(()=>batches.length===generation);
  assert.equal(batches.at(-1).failed,1);
  assert.equal(read(),1);
  assert.equal(require.cache[file],before);
  assert.deepEqual(owner.children.filter(m=>m.filename===file),[before]);
 }
 assert.equal(errors.length,generation);
 for(let id=2;id<=5;id++){
  fs.writeFileSync(file,text(id));events.change(null);
  await until(()=>read()===id);
  assert.deepEqual(owner.children.filter(m=>m.filename===file),[require.cache[file]]);
 }
});

test('a lost native watcher still refreshes via the registered file monitor',async t=>{
 t.mock.method(fs,'watch',()=>{throw Error('native events unavailable');});
 const {manager,files:[file],errors,batches}=setup(t);
 const {read}=manager.open(file,'make',[],()=>{});
 await pause(80);
 fs.writeFileSync(file,text(22));
 await until(()=>read()===22);
 assert.equal(errors.length,1);assert.equal(batches.length,1);
});

test('closing cancels both queued saves and late events while the last facade stays readable',async t=>{
 const events=signals(t);
 const {manager,files:[file],errors,batches}=setup(t);
 const {read}=manager.open(file,'make',[],()=>{});
 fs.writeFileSync(file,text(2));events.change(null);
 const late=events.polls.get(file);
 manager.close();manager.close();
 assert.equal(events.polls.size,0);
 assert.ok(events.listeners.every(entry=>entry.watcher.closed));
 late();events.change(null);
 await pause(420);
 assert.equal(read(),1);assert.deepEqual(errors,[]);assert.deepEqual(batches,[]);
 assert.throws(()=>manager.open(file,'make',[]),/closed/);
});

test('disabled mode uses ordinary require and never starts a watcher',t=>{
 const events=signals(t);
 const {manager,files:[file],batches}=setup(t,{enabled:false});
 const current=manager.open(file,'make',[]);
 fs.writeFileSync(file,text(2));
 assert.equal(current.read(),1);
 assert.equal(events.listeners.length+events.polls.size,0);
 assert.deepEqual(batches,[]);
});

test('a save between initial construction and subscription is reconciled once',async t=>{
 const {manager,files:[file],batches,errors}=setup(t);
 signals(t,()=>fs.writeFileSync(file,text(2)));
 const {read}=manager.open(file,'make',[],next=>next.read()>0);
 assert.equal(read(),1);
 await until(()=>read()===2);
 assert.deepEqual(batches,[{kind:'services',files:[file],applied:1,failed:0,generation:1}]);
 assert.deepEqual(errors,[]);
});

test('observer failures are isolated and shutdown during validation restores the cache',async t=>{
 const events=signals(t);
 let reports=0,notifications=0;
 const {manager,files:[file]}=setup(t,{
  onError(){reports++;throw Error('reporting unavailable');},
  async onBatch(){notifications++;throw Error('observer unavailable');}
 });
 const {read}=manager.open(file,'make',[],next=>{
  if(next.read()===3)manager.close();
 });
 fs.writeFileSync(file,text(2));events.change(null);
 await until(()=>reports===1);
 assert.equal(read(),2);
 const previous=require.cache[file];
 fs.writeFileSync(file,text(3));events.change(null);
 await until(()=>events.polls.size===0);
 assert.equal(read(),2);assert.equal(require.cache[file],previous);
 assert.equal(notifications,1);assert.equal(reports,1);
});

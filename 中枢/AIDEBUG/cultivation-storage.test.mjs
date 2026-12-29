import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {Worker} from 'node:worker_threads';
import * as store from './cultivation-store.mjs';
import {lookupVerified} from './cultivation-bench.mjs';

const network={nodes:[{id:'os.home',label:'首页'}]};
const snapshot={project:'os',op:'snapshot',view:'growth'};
function temporary(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'cultivation-storage-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 return dir;
}
test('first read stays in memory but an obstructed path must not masquerade as an empty ledger',t=>{
 const profile=temporary(t),storage=path.join(profile,'Cultivation');
 const db=store.openCultivation(profile,{network,readOnly:true});
 try{assert.equal(db.owner(snapshot).fleet.total,0);}finally{db.close();}
 assert.equal(fs.existsSync(storage),false);
 fs.writeFileSync(storage,'retain this file');
 assert.throws(()=>store.openCultivation(profile,{network,readOnly:true}).close());
 assert.equal(fs.readFileSync(storage,'utf8'),'retain this file');
});
test('the shared path check is read-only and rejects invalid directories and file slots',t=>{
 const profile=temporary(t),dir=path.join(profile,'Cultivation'),file=path.join(dir,'os.sqlite3');
 assert.equal(store.cultivationFile(profile),file);
 assert.equal(fs.existsSync(dir),false);
 assert.throws(()=>store.cultivationFile(''));
 fs.mkdirSync(file,{recursive:true});
 assert.throws(()=>store.cultivationFile(profile));
});
test('a future ledger is refused before changing its journal mode or bytes',t=>{
 const profile=temporary(t),dir=path.join(profile,'Cultivation'),file=path.join(dir,'os.sqlite3');
 fs.mkdirSync(dir);
 const db=new (process.getBuiltinModule('node:sqlite').DatabaseSync)(file);
 try{db.exec("PRAGMA journal_mode=DELETE; CREATE TABLE evidence(value TEXT); INSERT INTO evidence VALUES('retain'); PRAGMA user_version=2;");}finally{db.close();}
 const before=fs.readFileSync(file);
 assert.throws(()=>store.openCultivation(profile,{network}).close(),/版本过新/);
 assert.ok(fs.readFileSync(file).equals(before),'future database changed while refusing it');
});
test('missing graph keeps prior totals readable, without authorizing a writer',t=>{
 const profile=temporary(t);
 assert.throws(()=>store.openCultivation(profile).close());
 assert.equal(fs.existsSync(path.join(profile,'Cultivation')),false);
 const db=store.openCultivation(profile,{readOnly:true});
 try{
  const data=db.owner(snapshot);
  assert.equal(data.networkAvailable,false);
  assert.deepEqual(data.nodes,[]);
  assert.throws(()=>db.owner({...snapshot,refresh:true}));
 }finally{db.close();}
});
test('desktop workers retain actual receipts without inventing node matches when the bundled graph is lost',async t=>{
 const root=temporary(t),profile=path.join(root,'profile');
 const db=store.openCultivation(profile,{network}),secret='q'.repeat(40);
 try{
  const {id:sid}=db.agent({op:'register',project:'os',agent:'fixture',provider:'local',model:'fixture',version:'v1',secret});
  db.agent({op:'claim',sid,secret,project:'os',node:'os.home',request:'one',input:14,output:3});
 }finally{db.close();}
 for(const name of ['cultivation-store','cultivation-worker','cultivation-policy']){
  fs.copyFileSync(new URL('./'+name+'.mjs',import.meta.url),path.join(root,name+'.mjs'));
 }
 const invoke=request=>new Promise((resolve,reject)=>{
  const worker=new Worker(path.join(root,'cultivation-worker.mjs'),{workerData:{kind:'hub-cultivation',request,profile},execArgv:[]});
  let reply;
  worker.once('message',m=>{reply=m;});
  worker.once('error',reject);
  worker.once('exit',()=>resolve(reply));
 });
 const file=path.join(profile,'Cultivation','os.sqlite3'),before=fs.readFileSync(file);
 for(const graph of [null,'{','{"nodes":{}}']){
  if(graph!==null)fs.writeFileSync(path.join(root,'network.json'),graph);
  const result=await invoke(snapshot);
  assert.equal(result.ok,true);
  assert.equal(result.data.networkAvailable,false);
  assert.equal(result.data.sources.claimed.input,14);
  assert.equal(result.data.sources.claimed.output,3);
  assert.equal(result.data.unassigned,0);
  assert.equal(result.data.queue.unmappedPending,null);
  assert.deepEqual(result.data.nodes,[]);
  assert.equal((await invoke({op:'sync',project:'os'})).ok,false);
  assert.equal((await invoke({...snapshot,project:'other'})).ok,false);
  assert.ok(fs.readFileSync(file).equals(before));
 }
});

test('a pending owner confirmation cannot apply to a newer audit trail or bypass authorization',t=>{
 const profile=temporary(t),first=store.openCultivation(profile,{network}),second=store.openCultivation(profile,{network});
 const reg={project:'os',op:'register',agent:'fixture',provider:'local',model:'fixture',version:'v1',secret:'z'.repeat(40)};
 try{
  const {id:sid}=first.agent(reg);
  const snapshot=()=>first.owner({op:'snapshot',project:'os',sid});
  const old=snapshot().history[0].seq;
  const request={op:'status',project:'os',sid,state:'active',confirmed:true,reviewRevision:old};
  second.agent({...reg,agent:'another'});
  for(const reviewRevision of [old,null,-1,1.5,Number.MAX_SAFE_INTEGER+1,String(old+1)]){
   assert.throws(()=>first.owner({...request,reviewRevision}),/复核记录已变化/);
  }
  assert.equal(snapshot().selected.status,'pending');
  assert.equal(snapshot().history.length,1);
  const current={...request,reviewRevision:old+1};
  assert.throws(()=>first.owner({...current,confirmed:false}),/授权/);
  assert.throws(()=>first.agent({...current,secret:reg.secret}),/授权/);
  assert.equal(first.owner(current).selected.status,'active');
  assert.throws(()=>first.owner({...current,state:'paused'}),/复核记录已变化/);
  assert.equal(second.owner({op:'status',project:'os',sid,state:'paused',confirmed:true}).selected.status,'paused');
 }finally{first.close();second.close();}
});
const identity={model:'Test',version:'20260101'},now=1800000000000;
const row={checked:true,model_display:'Test',model_release_date:'20260101',agent:'mini-SWE-agent',
 'mini-swe-agent_version':'1.2',resolved:42,date:'2026-01-01'};
const response=rows=>({ok:true,body:[Buffer.from(JSON.stringify({leaderboards:[{name:'Verified',results:rows}]}))]});
const offline=async()=>{throw Error('offline');};
test('first successful benchmark lookup persists a reusable cache without creating a ledger',async t=>{
 const profile=temporary(t);
 assert.equal((await lookupVerified(profile,identity,{fetcher:async()=>response([row]),now})).status,'matched');
 const again=await lookupVerified(profile,identity,{fetcher:offline,now:now+10});
 assert.equal(again.status,'matched');
 assert.equal(again.fetched,now);
 assert.equal(fs.existsSync(path.join(profile,'Cultivation','os.sqlite3')),false);
});
test('damaged benchmarks cannot invent a negative match, emit private fields or throw',async t=>{
 const profile=temporary(t),dir=path.join(profile,'Cultivation');
 fs.mkdirSync(dir);
 for(const rows of [[],[null],[{...identity,release:identity.version,score:-1,harness:'hidden-marker'}]]){
  fs.writeFileSync(path.join(dir,'swe-verified-v1.json'),JSON.stringify({at:now,rows}));
  const lookup=await lookupVerified(profile,identity,{fetcher:offline,now});
  assert.equal(lookup.status,'unavailable');
  assert.doesNotMatch(JSON.stringify(lookup),/hidden-marker/);
 }
});
test('a response larger than the cache reader accepts never replaces a usable offline reference',async t=>{
 const profile=temporary(t),dir=path.join(profile,'Cultivation'),file=path.join(dir,'swe-verified-v1.json');
 fs.mkdirSync(dir);
 await lookupVerified(profile,identity,{fetcher:async()=>response([row]),now});
 const previous=fs.readFileSync(file),later=now+86400001;
 const large=Array.from({length:4900},(_,i)=>({...row,model_display:'x'.repeat(105)+i}));
 await lookupVerified(profile,identity,{fetcher:async()=>response(large),now:later});
 assert.ok(fs.readFileSync(file).equals(previous),'oversized cache destroyed the last readable reference');
 const old=await lookupVerified(profile,identity,{fetcher:offline,now:later+1});
 assert.equal(old.status,'matched');
 assert.equal(old.offline,true);
 assert.equal(old.fetched,now);
});

test('cultivation worker binds ready unified profile marker so local metered Core usage rows are synced instead of empty',async t=>{
 const profile=temporary(t);
 fs.mkdirSync(path.join(profile,'Config'),{recursive:true});
 fs.writeFileSync(path.join(profile,'Config','config.json'),JSON.stringify({version:1}));
 fs.writeFileSync(path.join(profile,'.aieyra-userdata.json'),JSON.stringify({
  schema:'aieyra.user-data/1',
  id:'a'.repeat(32),
  state:'ready',
  config:'Config/config.json',
 }));
 const taskDir=path.join(profile,'Sessions','tasks','os-tasks','sess-meter-1');
 fs.mkdirSync(taskDir,{recursive:true});
 fs.writeFileSync(path.join(taskDir,'usage.jsonl'),JSON.stringify({
  session:'sess-meter-1',
  task:'t-1',
  role:'eyra',
  usage:{
   at:new Date(now).toISOString(),
   host:'api.example.com',
   model:'gpt-test',
   kind:'model',
   outcome:'succeeded',
   usage_status:'reported',
   usage_reported:true,
   input_tokens:1200,
   output_tokens:300,
   cached_tokens:400,
   duration_ms:850,
  },
 })+'\n');

 const workerUrl=new URL('./cultivation-worker.mjs',import.meta.url);
 const invoke=request=>new Promise((resolve,reject)=>{
  const worker=new Worker(workerUrl,{workerData:{kind:'hub-cultivation',request,profile},execArgv:[]});
  let reply;
  worker.once('message',m=>{reply=m;});
  worker.once('error',reject);
  worker.once('exit',()=>resolve(reply));
 });
 const refreshed=await invoke({op:'meter_changed',project:'os'});
 assert.equal(refreshed.ok,true);
 assert.equal(refreshed.data.read,1);
 assert.equal(refreshed.data.added,1);

 const flow=await invoke({op:'snapshot',project:'os',view:'growth'});
 assert.equal(flow.ok,true);
 assert.equal(flow.data.sources.metered.receipts,1);
 assert.equal(flow.data.sources.metered.input,1200);
 assert.equal(flow.data.sources.metered.output,300);
 assert.equal(flow.data.sources.metered.cached,400);
});

test('cultivationRequest single-seat next injects network.json nodePaths so occupiedScopes block conflicts and rejects secret echoes',async t=>{
 const {cultivationRequest}=await import('./cultivation-worker.mjs');
 const profile=temporary(t);
 const secret='sup-secret-token-for-unit-test-0123456789abcdef';
 const registered=await cultivationRequest(profile,{
  op:'register',project:'os',provider:'test',agent:'agy-unit',model:'demo',version:'20261226',secret,
 });
 const quality={
  buildId:'b'.repeat(32),
  queue:['hub.map'],
  nodes:{
   'hub.map':{
    id:'hub.map',label:'中枢主板',priority:3,state:'fail',failedChecks:1,missing:0,measured:1,confidence:50,
    critical:false,
    dimensions:[{id:'correct',state:'fail',score:0,pending:false,checks:['center.map']}],
    evidence:{'center.map':{state:'fail',source:'replay'}},
   },
  },
  evidence:{'center.map':{state:'fail'}},
 };
 // Pass occupiedScopes for 中枢/AIDEBUG/map.mjs WITHOUT context.nodePaths -> worker must inject entry.file from network.json.
 const plan=await cultivationRequest(profile,{
  op:'next',project:'os',sid:registered.id,secret,
  context:{
   project:'os',
   occupiedScopes:[{owner:'leader-seat',paths:['中枢/AIDEBUG/map.mjs']}],
  },
 },async()=>quality);
 assert.equal(plan.recommended.length,0,'occupied node must not be recommended when caller omits nodePaths');
 assert.ok(plan.unavailable.some(u=>u.node==='hub.map'&&u.kind==='occupied'),JSON.stringify(plan.unavailable));

 // Passing the supplier secret inside an echoed handoff field must be rejected before returning.
 await assert.rejects(()=>cultivationRequest(profile,{
  op:'next',project:'os',sid:registered.id,secret,
  context:{
   project:'os',
   actor:registered.id,
   tasks:[{task:'T-LEAK',owner:registered.id,phase:'doing',permission:true,remaining_steps:[secret],scope_paths:['中枢/AIDEBUG/map.mjs']}],
  },
 },async()=>quality),/注册凭据/);
});

test('claim accepts benign whole-word ask-/flask- request prefixes while still blocking sk- tokens',t=>{
 const profile=temporary(t),db=store.openCultivation(profile,{network}),secret='k'.repeat(40);
 try{
  const {id:sid}=db.agent({op:'register',project:'os',agent:'fixture',provider:'local',model:'fixture',version:'v1',secret});
  for(const req of ['stage56-core-ask-guard','ask-user-fix','flask-service-check']){
   const res=db.agent({op:'claim',sid,secret,project:'os',node:'os.home',request:req,usage:'unknown'});
   assert.match(res.id,/^[0-9a-f]{64}$/);
  }
  for(const bad of ['sk-live123456','xsk-123456','ask-sk-123456']){
   assert.throws(()=>db.agent({op:'claim',sid,secret,project:'os',node:'os.home',request:bad,usage:'unknown'}),/短标识/);
  }
 }finally{db.close();}
});

test('cultivation-store guards ROLLBACK in transact so auto-aborted transaction errors are never masked',()=>{
 const src=fs.readFileSync(new URL('./cultivation-store.mjs',import.meta.url),'utf8');
 assert.match(src,/catch\(err\)\{try\{db\.exec\('ROLLBACK'\);\}catch\{\}throw err;\}/);
});

test('cultivationRequest re-reads identity even when readQuality returns null so mid-flight revocation blocks resumption',async t=>{
 const {cultivationRequest}=await import('./cultivation-worker.mjs');
 const profile=temporary(t),db=store.openCultivation(profile,{network}),secret='r'.repeat(40);
 let sid;
 try{
  sid=db.agent({op:'register',project:'os',agent:'fixture',provider:'local',model:'fixture',version:'v1',secret}).id;
  db.owner({op:'status',project:'os',sid,state:'active',confirmed:true});
 }finally{db.close();}

 const res=await cultivationRequest(profile,{
  op:'next',project:'os',sid,secret,
  context:{
   project:'os',actor:sid,
   tasks:[{project:'os',task:'T-1',owner:sid,phase:'doing',permission:true,scope_paths:['中枢/AIDEBUG/map.mjs']}],
  },
 },async()=>{
  // Admin revokes supplier while quality read is in flight, and quality snapshot is unavailable (null).
  const admin=store.openCultivation(profile,{network});
  try{admin.owner({op:'status',project:'os',sid,state:'revoked',confirmed:true});}
  finally{admin.close();}
  return null;
 });
 assert.notEqual(res.identityState,'resumable','revoked supplier must not receive resumable plan when readQuality returns null');
 assert.deepEqual(res.resumable,[]);
});

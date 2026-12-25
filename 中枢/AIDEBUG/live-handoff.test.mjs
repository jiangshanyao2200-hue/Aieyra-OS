import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hotTarget,handoff} from './live-handoff.mjs';
const build={build_id:'a'.repeat(32),source_digest:'b'.repeat(64),built_at:'2026-12-25T00:00:00Z'};
function fixture(){
 const office={service:'aieyra-together-link',origin:'http://127.0.0.1:17936',pid:10,office_id:'c'.repeat(32),runtime_id:'d'.repeat(32)};
 const host=pid=>({online:true,pid,build,identity:{hostPid:pid,startedAt:String(pid),handoff:pid===20?'idle':'complete',reload:{enabled:true}}});
 let current=office,live=host(20),time=0;
 const calls=[];
 return {office,calls,read:()=>({state:'pass',build}),probe:async()=>live,
  open:async()=>{calls.push('desktop');live=host(21);},
  control:async(_exe,action,expected)=>{
   calls.push(action);
   if(action==='restart'){
    assert.equal(expected,office.runtime_id);
    current={...office,pid:11,runtime_id:'e'.repeat(32)};
   }
   return current;
  },now:()=>time,pause:async()=>{time+=1000;}};
}
const run=(target,opts)=>handoff(target,'exe','root',opts);
test('hot only accepts one explicit installed target, without arbitrary paths',()=>{
 assert.equal(hotTarget(['--json','desktop']),'desktop');
 assert.equal(hotTarget(['link']),'link');
 for(const args of [[],['link','desktop'],['--exe','link'],['link','--isolated'],['link','--json','--json'],['all']])
  assert.throws(()=>hotTarget(args));
});
test('a desktop replacement preserves the office and confirms the new host',async()=>{
 const f=fixture(),result=await run('desktop',f);
 assert.deepEqual(f.calls,['status','desktop','status']);
 assert.equal(result.office,result.previousOffice);assert.notEqual(result.host,result.previousHost);
 assert.equal(result.verified,true);
});
test('the office confirmation is tied to its original runtime and host',async()=>{
 const f=fixture(),result=await run('link',f);
 assert.deepEqual(f.calls,['status','restart','status']);assert.equal(result.host,result.previousHost);
 assert.notEqual(result.office,result.previousOffice);assert(!JSON.stringify(result).includes(f.office.office_id));
});
test('a mismatched receipt or uncertain office prevents the handoff and there is no force stop',async()=>{
 const f=fixture();
 await assert.rejects(run('desktop',{...f,read:()=>({state:'fail'})}));
 assert.deepEqual(f.calls,['status']);
 f.office.office_id=null;await assert.rejects(run('link',f));
 assert.deepEqual(f.calls,['status','status']);
});
test('an old host after timeout, changed office or same runtime is not accepted',async()=>{
 const f=fixture();
 await assert.rejects(run('desktop',{...f,open:async()=>{}}));
 await assert.rejects(run('link',{...f,control:async()=>f.office}));
 await assert.rejects(run('link',{...f,control:async(...args)=>{
  const s=await f.control(...args);
  return args[1]==='restart'?{...s,office_id:'f'.repeat(32)}:s;
 }}));
});

test('desktop verification waits for every window and refuses incomplete or unsupported restore evidence',async()=>{
 for(const handoff of ['partial','idle',undefined]){
  const f=fixture();
  await assert.rejects(run('desktop',{...f,probe:async()=>{
   const x=await f.probe();
   return x.pid===20?x:{...x,identity:{...x.identity,handoff}};
  }}),/恢复|宿主/);
  assert.deepEqual(f.calls,['status','desktop']);
 }
 const f=fixture();let reads=0;
 const result=await run('desktop',{...f,probe:async()=>{
  const x=await f.probe();
  if(x.pid===20||++reads===3)return x;
  return {...x,identity:{...x.identity,handoff:'restoring'}};
 }});
 assert.equal(reads,3);assert.equal(result.verified,true);
});
test('a second desktop publish cannot be verified under an earlier receipt',async()=>{
 for(const change of [{state:'blocked'},{binarySHA:'other'},{receiptSHA:'other'},{build:{...build,build_id:'f'.repeat(32)}}]){
  const f=fixture();let reads=0;
  await assert.rejects(run('desktop',{...f,read:()=>++reads===1?f.read():{...f.read(),...change}}),/磁盘版本/);
  assert.equal(reads,2);assert.deepEqual(f.calls,['status','desktop','status']);
 }
});

test('a new refusal stops the wait without treating a previous refusal as a new one',async()=>{
 const f=fixture();let probes=0;
 await assert.rejects(run('desktop',{...f,open:async()=>{},probe:async()=>{
  const x=await f.probe();
  return {...x,identity:{...x.identity,handoff:'blocked',handoffAttempt:++probes===3?4:3}};
 }}),/保留原窗口/);
 assert.equal(probes,3);
 for(const handoff of ['restoring','preparing','committed']){
  const g=fixture();
  await assert.rejects(run('desktop',{...g,probe:async()=>{
   const x=await g.probe();
   return {...x,identity:{...x.identity,handoff}};
  }}),/正在交接/);
  assert.deepEqual(g.calls,['status']);
 }
});

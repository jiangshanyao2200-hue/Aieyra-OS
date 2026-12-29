'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createProgramEvidence}=require('../host/program-evidence.cjs');
const {createCenterBridge}=require('../host/center-bridge.cjs');

test('Nova sees native Workspace cancellation and incomplete backups, not the outer transport flag',async()=>{
 const log=createProgramEvidence();
 for(const [action,value] of [['export',{cancelled:true}],['export_as',{cancelled:true}],['save',{revision:8,backupPending:true}],
  ['recover',{state:'accounting_failed'}],['cancel',{state:'cancelling'}],['recover',{state:'interrupted'}]]){
  const reply={ok:true,value:{...value,prompt:'private'}};
  assert.equal(await log.run('workspace',{action},()=>reply),reply);
 }
 const snap=log.snapshot();
 assert.deepEqual(snap.rows.map(r=>r.phase),['cancelled','cancelled','partial','partial','pending','unknown_effect']);
 assert.equal(snap.failures,3);
 assert.doesNotMatch(JSON.stringify(snap),/prompt|private|revision/);
});

test('Code receipt can confirm a write after a lost response without claiming uncertain writes succeeded',async()=>{
 const log=createProgramEvidence(),request_id='private-1234';
 const run=(action,fn)=>log.run('code',{action,request_id},fn);
 await run('document_preview',()=>({request_id}));
 await assert.rejects(run('document_apply',()=>{throw Error('文件已写入，但文件或入口状态已改变，请保留草稿并复核');}));
 await run('document_apply',()=>({saved:false,verified:true}));
 for(const state of ['missing','unconfirmed','current','changed']){
  await run('document_receipt',()=>({state,verified:state==='current',saved:state==='current'}));
 }
 const snap=log.snapshot();
 assert.deepEqual(snap.rows.map(r=>r.phase),['previewed','unknown_effect','unknown_effect','unknown_effect','unknown_effect','verified','stale_target']);
 assert.equal(new Set(snap.rows.map(r=>r.trace)).size,1);
 assert.doesNotMatch(JSON.stringify(snap),/private|文件/);
});

test('Matrix distinguishes verified files, trial runs, authorization changes and interrupted work',async()=>{
 const log=createProgramEvidence();
 for(const [action,value] of [['run',{state:'completed',verified:true}],['trial',{state:'completed',verified:false}],
  ['run',{state:'interrupted_unknown',verified:true}],['verify',{state:'unverified',verified:false}],['activate',null],['rollback',null]]){
  await log.run('matrix',{action},()=>({ok:true,value}));
 }
 assert.deepEqual(log.snapshot().rows.map(r=>r.phase),['verified','returned','unknown_effect','unknown_effect','returned','returned']);
});

test('Transport loss during a write is ambiguous and in-flight counters drain independently',async()=>{
 const log=createProgramEvidence();
 let release;
 const pending=log.run('code',{action:'document_apply'},()=>new Promise(resolve=>{release=resolve;}));
 const lost=log.run('code',{action:'document_apply'},async()=>{throw Error('连接断开 private');});
 const initial=log.snapshot();
 assert.equal(initial.in_flight[0].count,2);
 initial.in_flight[0].count=0;
 await assert.rejects(lost);
 assert.equal(log.snapshot().in_flight[0].count,1);
 release({cancelled:true});
 await pending;
 const final=log.snapshot();
 assert.deepEqual(final.in_flight,[]);
 assert.deepEqual(final.rows.map(r=>r.phase),['unknown_effect','cancelled']);
 assert.doesNotMatch(JSON.stringify(final),/private/);
});

test('Nova can see an ongoing Matrix request and link a cancellation without retaining the raw request in the snapshot',async t=>{
 const programEvidence=createProgramEvidence();
 const bridge=createCenterBridge({root:__dirname,edition:{can:()=>true},programEvidence,
  coreCall:async()=>[{program:'center',program_session:{id:'nova',state:'running'}}]});
 t.after(()=>bridge.close());
 const read=async()=> (await bridge.call('_center',{tool:'center_observe_live',args:{aspect:'usage'}},'nova')).data.program_operations;
 const request='private-request-01';
 let release;
 const running=programEvidence.run('matrix',{action:'prepare',request},()=>new Promise(resolve=>{release=resolve;}));
 try{
  await programEvidence.run('matrix',{action:'cancel',request},()=>({ok:true}));
  const during=await read();
  assert.deepEqual(during.in_flight,[{program:'matrix',operation:'prepare',count:1}]);
  assert.equal(during.rows[0].phase,'cancel_requested');
  assert.doesNotMatch(JSON.stringify(during),/private/);
 }finally{release({ok:true});await running;}
 const done=await read();
 assert.deepEqual(done.in_flight,[]);
 assert.equal(done.rows[0].trace,done.rows[1].trace);
 assert.equal(done.failures,0);
});

test('Nova reports missing sources independently without leaking Core errors or losing evidence',async t=>{
 const programEvidence=createProgramEvidence();
 await programEvidence.run('workspace',{action:'save'},()=>({ok:true,value:{revision:2}}));
 const bridge=createCenterBridge({root:__dirname,edition:{can:()=>true},programEvidence,
  coreCall:async method=>method==='workspace.turn_usage'?{ok:false,error:'private path'}:
   [{program:'center',program_session:{id:'nova',state:'running'}}]});
 t.after(()=>bridge.close());
 const read=async()=> (await bridge.call('_center',{tool:'center_observe_live',args:{aspect:'usage'}},'nova')).data;
 const partial=await read();
 assert.equal(partial.usage,null);
 assert.equal(partial.degraded_fallback,true);
 assert.deepEqual(partial.unavailable_sources,['usage','telemetry']);
 assert.equal(partial.program_operations.rows.length,1);
 programEvidence.snapshot=()=>{throw Error('private detail');};
 const lost=await read();
 assert.deepEqual(lost.unavailable_sources,['usage','telemetry','program_operations']);
 assert.equal(lost.program_operations,undefined);
 assert.doesNotMatch(JSON.stringify([partial,lost]),/private/);
});

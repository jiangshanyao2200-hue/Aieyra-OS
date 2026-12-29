import test from 'node:test';
import assert from 'node:assert/strict';
import {observeReceipts,observeUIOutcomes,safeOutcomes,shellGeometry} from '../../核心/OS/Client/Desktop/ui/ui-outcomes.mjs';

test('observeReceipts isolates per-program tool state across interleaved multi-program events',()=>{
 // 1. Interleaved polling from another program must NOT wipe prior and duplicate <15s settled receipts.
 {
  const seen=[],monitor={enabled:true,recordOutcome:(...r)=>seen.push(r)};
  const feed=observeReceipts(monitor);
  const now=Date.now();
  const irisItem={call_id:'call-iris-1',generation:3,started_at:now*1000,state:'completed',tool:'draw'};
  const codeItem={call_id:'call-code-1',generation:1,started_at:now*1000,state:'running',tool:'exec'};
  const irisEv={program:'iris',session:{id:'s-iris',generation:3},snapshot:{agent:{id:'s-iris'},activity:{items:[irisItem]}}};
  const codeEv={program:'workspace',session:{id:'s-code',generation:1},snapshot:{agent:{id:'s-code'},activity:{items:[codeItem]}}};
  feed(irisEv);
  feed(codeEv);
  feed(irisEv);
  assert.deepEqual(seen,[['workspace.canvas','tool','ok']],'interleaved program events must not re-emit already settled tool receipt');
 }

 // 2. Interleaved polling from another program must NOT drop a >15s long-running tool failure.
 {
  const seen=[],monitor={enabled:true,recordOutcome:(...r)=>seen.push(r)};
  const origNow=Date.now;
  let fakeNow=1_760_000_000_000;
  Date.now=()=>fakeNow;
  try{
   const feed=observeReceipts(monitor);
   const longItem={call_id:'call-long-1',generation:2,started_at:(fakeNow+1000)*1000,state:'running',tool:'exec'};
   const longEv={program:'workspace',session:{id:'s-code',generation:2},snapshot:{agent:{id:'s-code'},activity:{items:[longItem]}}};
   const otherEv={program:'iris',session:{id:'s-iris',generation:4},snapshot:{agent:{id:'s-iris'},activity:{items:[]}}};
   fakeNow+=1000;
   feed(longEv);
   feed(otherEv); // Other program polls while long tool is still running.
   fakeNow+=22000; // 22s later (>15s window), long tool fails.
   longItem.state='failed';
   feed(longEv);
   assert.deepEqual(seen,[['code.canvas','tool','failed']],'interleaved program poll must not wipe running state and drop >15s tool failure');
  }finally{
   Date.now=origNow;
  }
 }

 // 3. Invalid snapshot for one program must NOT wipe healthy tracking for other programs.
 {
  const seen=[],monitor={enabled:true,recordOutcome:(...r)=>seen.push(r)};
  const origNow=Date.now;
  let fakeNow=1_760_000_100_000;
  Date.now=()=>fakeNow;
  try{
   const feed=observeReceipts(monitor);
   const item={call_id:'call-healthy',generation:5,started_at:fakeNow*1000,state:'running',tool:'edit'};
   const healthyEv={program:'workspace',session:{id:'s-code',generation:5},snapshot:{agent:{id:'s-code'},activity:{items:[item]}}};
   const mismatchedEv={program:'iris',session:{id:'s-iris',generation:1},snapshot:{agent:{id:'other-id'},activity:{items:[]}}};
   feed(healthyEv);
   feed(mismatchedEv); // Bad snapshot on iris only!
   fakeNow+=20000;
   item.state='interrupted_unknown';
   feed(healthyEv);
   assert.deepEqual(seen,[['code.canvas','tool','unconfirmed']],'invalid snapshot on iris must not reset code.canvas tracking');
  }finally{
   Date.now=origNow;
  }
 }

 // 4. Small Go-QPC vs JS Date.now() positive clock skew (<=5s) must not drop brand-new tool verdict; far-future (>5s) stays rejected.
 {
  const seen=[],monitor={enabled:true,recordOutcome:(...r)=>seen.push(r)};
  const origNow=Date.now;
  const fakeNow=1_760_000_200_000;
  Date.now=()=>fakeNow;
  try{
   const feed=observeReceipts(monitor);
   const slightlyAhead={call_id:'c-skew',generation:1,started_at:(fakeNow+25)*1000,state:'failed',tool:'exec'};
   const farFuture={call_id:'c-future',generation:1,started_at:(fakeNow+10000)*1000,state:'failed',tool:'exec'};
   feed({program:'workspace',session:{id:'s1',generation:1},snapshot:{agent:{id:'s1'},activity:{items:[slightlyAhead,farFuture]}}});
   assert.deepEqual(seen,[['code.canvas','tool','failed']],'25ms positive skew must be accepted while far-future >5s stays rejected');
  }finally{
   Date.now=origNow;
  }
 }
});

test('safeOutcomes keeps newest-first tie precedence without resurrecting stale failures and preserves failure history across either order',()=>{
 const now=2_000_000;
 const ok={node:'code.canvas',kind:'tool',result:'ok',at:now};
 const fail={node:'code.canvas',kind:'tool',result:'failed',at:now};
 const monitored=n=>n==='code.canvas';

 // Same-millisecond newest-first order: a recovery recorded after a failure must stay ok while preserving failed/failedAt history.
 const recovered=safeOutcomes([ok,fail],monitored,now);
 assert.equal(recovered[0].result,'ok');
 assert.equal(recovered[0].failed,'failed');
 assert.equal(recovered[0].failedAt,now);

 // Conversely, a same-millisecond failure recorded after an ok stays failed.
 assert.equal(safeOutcomes([fail,ok],monitored,now)[0].result,'failed');

 // Strictly newer ok supersedes older failure while preserving failed/failedAt history in EITHER input order.
 const olderFail={node:'code.canvas',kind:'tool',result:'failed',at:now-500};
 const newerOk={node:'code.canvas',kind:'tool',result:'ok',at:now};
 for(const pair of [[olderFail,newerOk],[newerOk,olderFail]]){
  const merged=safeOutcomes(pair,monitored,now);
  assert.equal(merged[0].result,'ok');
  assert.equal(merged[0].failed,'failed');
  assert.equal(merged[0].failedAt,now-500);
 }
});

test('observeShell does not misattribute home-plane system program switches sharing view="home"',()=>{
 const doc=new EventTarget(),win=new EventTarget(),timers=new Map(),seen=[];
 let serial=0;
 let clipped=true;
 const panel={isConnected:true,clientWidth:100,get scrollWidth(){return clipped?180:100;},
  getBoundingClientRect:()=>({left:10,top:10,right:110,bottom:60,width:100,height:50})};
 Object.assign(doc,{
  body:{dataset:{view:'home',systemProgram:''}},
  defaultView:win,
  hidden:false,
  getElementById:()=>null,
  querySelector:s=>s==='#system-popover'?panel:null,
  querySelectorAll:s=>s==='#system-popover'?[panel]:[],
 });
 Object.assign(win,{
  document:doc,innerWidth:400,innerHeight:300,
  getComputedStyle:()=>({overflowX:'hidden'}),
  setTimeout(fn){timers.set(++serial,fn);return serial;},
  clearTimeout:id=>timers.delete(id),
 });
 const viewNode=body=>body.dataset.view==='home'&&body.dataset.systemProgram==='servers'?'os.servers':'os.home';
 const monitor={enabled:true,snapshot:()=>({outcomes:[]}),recordOutcome:(...r)=>seen.push(r),subscribe:()=>()=>{}};
 const tick=()=>{const work=[...timers.values()];timers.clear();for(const cb of work)cb();};
 const close=observeUIOutcomes(win,monitor,viewNode);

 // Pass 0 measures clipped on os.home.
 tick();
 assert.equal(seen.length,0);
 // Switch systemProgram on home plane (dataset.view stays 'home'!) before pass 1, and layout is now healthy!
 doc.body.dataset.systemProgram='servers';
 clipped=true; // Even if still clipped on first frame of os.servers, pass 0 belonged to os.home -> must rescan, NOT emit immediately!
 tick();
 assert.equal(seen.length,0,'switching systemProgram on view="home" must reset pass 0 instead of cross-attributing os.home transient to os.servers');
 close();
});

test('shellGeometry inspects all open modal dialogs so a clipped/outside stacked dialog is not hidden by an earlier healthy dialog',()=>{
 const makeDialog=({left=10,right=110,top=10,bottom=60,clientWidth=100,scrollWidth=100})=>({
  isConnected:true,clientWidth,scrollWidth,
  getBoundingClientRect:()=>({left,right,top,bottom,width:right-left,height:bottom-top}),
 });
 const healthy=makeDialog({});
 const outside=makeDialog({left:180,right:260});
 const doc={
  defaultView:{innerWidth:200,innerHeight:150,getComputedStyle:()=>({overflowX:'hidden'})},
  getElementById:()=>null,
  querySelector:s=>s==='dialog[open]:modal'?healthy:null,
  querySelectorAll:s=>s==='dialog[open]:modal'?[healthy,outside]:[],
 };
 assert.equal(shellGeometry(doc).layout,'outside','stacked second modal dialog outside viewport must be detected');
});

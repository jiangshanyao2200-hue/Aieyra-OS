// AI-CHAIN: hub.replays -> hub.sensing | 合成时间轴校验计分、断样与各入口的独立基线 | center | center.module-evidence
import test from 'node:test';
import assert from 'node:assert/strict';
import {replayHealth} from './health-replay.mjs';
import {createHealthMonitor,observe} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';

// Values in the original units. The plateau remains below a learned ceiling,
// the larger step exceeds it. Both are below the absolute guard.
const scales=[
 // kind, centre, jitter, plateau, step, absolute guard, critical
 ['input',20,1,31,48,65,200],
 ['frame',12,.5,16.6,23,33.34,90],
 ['switch',80,4,117,153,200,600],
 ['heap',200,8,283,405,512,1024],
 ['busy',95,4,148,166,180,320],
];
const start=1700000000000,gap=15*60000,expiry=7*86400000;
const baseline=s=>({samples:s.samples.slice(),ref:s.ref,ewma:s.ewma});

test('replay counts watches as misses, keeps early and recovery alerts and notices rejected writes',()=>{
 // A deliberately wrong detector tests scoring, not product performance.
 // Every cycle has 109 ramp positives, 80 step positives and 3 pairs of spikes.
 // One positive watch, four different kinds of writes on rejected observations.
 let alternatingState,mixedState,index=0;
 const trial=replayHealth(0,(s,_kind,_value,at)=>{
  alternatingState??=s;
  if(s===alternatingState){
   s.status=at<=10000+16*1500?'alert':'watch';
   return {anomaly:true};
  }
  mixedState??=s;
  assert.equal(s,mixedState);
  const i=index++;
  s.status=i===0?'steady':i===3*480+171?'watch':'alert';
  if(i===0)s.samples=[1];
  if(i===1)s.ref=1;
  if(i===2)s.ewma=2;
  if(i===3)s.samples[0]=3;
  if(i===4)s.samples.push(4);
  return {anomaly:i>0};
 });
 assert.deepEqual(trial.alternating,{total:284,alerts:0,watches:284});
 const m=trial.mixed;
 assert.equal(index,23040);
 assert.deepEqual([m.total,m.tp,m.fp,m.tn,m.fn],[23040,1169,21869,1,1]);
 assert.deepEqual(m.falseAlerts,{earlyDrift:270,recovery:360,other:21239});
 assert.equal(m.changedOnRejection,4);
});

for(const [kind,centre,jitter,plateau,step,guard,critical] of scales){
 test(kind+' protects cold start, isolates noise, detects a sub-guard step and recovers',()=>{
  const s={};
  let at=start;
  function take(value,status){
   const result=observe(s,kind,value,at+=3750);
   assert.equal(s.status,status,kind+' at '+at+' with '+value);
   return result;
  }
  assert.equal(take(guard-.01,'learning').anomaly,false);
  assert.equal(take(guard,'watch').critical,false);
  assert.equal(take(critical-.01,'alert').critical,false);
  assert.equal(s.samples.length,1);
  for(let i=0;i<6;i++)take(centre,'learning');
  assert.equal(take(critical,'alert').critical,true);
  assert.equal(s.samples.length,7);
  assert.equal(s.ref,undefined);
  // The near-guard startup reading lies outside the learned band for
  // four metrics. A long task at this scale is still inside its wider band.
  if(kind!=='busy'){
   take(centre,'learning');
   assert.deepEqual(s.samples,Array(7).fill(centre));
   assert.equal(s.ref,undefined);
  }
  take(centre,'steady');
  assert.equal(s.samples.length,8);
  assert.equal(s.samples[0],kind==='busy'?guard-.01:centre);
  assert.equal(s.ref,centre);
  const noise=Array.from({length:49},(_,i)=>centre+jitter*[0,1,-1,1,-1,0][i%6]);
  for(const value of noise)take(value,'steady');
  assert.deepEqual(s.samples,noise.slice(-32));
  const trained=baseline(s);
  assert.ok(step<guard);
  assert.equal(take(step,'watch').anomaly,true);
  take(step,'alert');
  take(step,'alert');
  assert.deepEqual(baseline(s),trained);
  take(centre,'steady');
  take(step,'watch');
  take(centre,'steady');
  assert.equal(take(critical,'alert').critical,true);
  take(centre,'steady');
  assert.equal(s.normalRun,1);
 });
 test(kind+' distinguishes a single below-ceiling shift from sustained drift',()=>{
  const s={};
  let at=start;
  const take=value=>observe(s,kind,value,at+=3750);
  for(let i=0;i<32;i++)take(centre);
  let watch=0,alert=0;
  for(let i=1;i<=25;i++){
   const before=baseline(s),result=take(plateau);
   assert.ok(plateau<result.ceiling);
   if(i===1)assert.equal(s.status,'steady');
   if(!result.anomaly)continue;
   assert.equal(result.trend,true);
   assert.deepEqual(baseline(s),before);
   if(s.status==='watch'&&!watch)watch=i;
   if(s.status==='alert'&&!alert)alert=i;
  }
  assert.ok(watch>1&&alert===watch+1,'expected a watch followed by an alert within 25 samples');
  assert.equal(s.status,'alert');
  take(centre);
  assert.equal(s.status,'steady');
 });
}

test('missing, invalid and late readings cannot advance the clock, reset training or clear a watch',()=>{
 const s={};
 for(let i=0;i<8;i++)observe(s,'frame',12,start+i);
 observe(s,'frame',24,start+8);
 const before=structuredClone(s);
 assert.equal(before.status,'watch');
 const farFuture=s.at+expiry+1;
 for(const value of [undefined,null,'12',NaN,Infinity,-1,1e7]){
  assert.equal(observe(s,'frame',value,farFuture),null);
 }
 for(const at of [undefined,NaN,-1,1.5,Number.MAX_SAFE_INTEGER+1,s.at-1]){
  assert.equal(observe(s,'frame',12,at),null);
 }
 assert.equal(observe(s,'unknown',12,farFuture),null);
 assert.deepEqual(s,before);
 observe(s,'frame',24,s.at+1);
 assert.equal(s.status,'alert');
 assert.equal(observe(s,'frame',0,s.at+1).anomaly,false);
 assert.equal(s.samples.at(-1),0);
});

test('a gap breaks the run at 15 minutes but rebuilds the baseline only after seven days',()=>{
 for(const [elapsed,status] of [[gap-1,'alert'],[gap,'watch'],[expiry,'watch'],[expiry+1,'learning']]){
  const s={};
  for(let i=0;i<8;i++)observe(s,'frame',12,start+i);
  observe(s,'frame',24,start+8);
  const previous=baseline(s);
  const result=observe(s,'frame',24,s.at+elapsed);
  assert.equal(s.status,status,'gap '+elapsed);
  if(elapsed<=expiry){
   assert.equal(result.ready,true);
   assert.deepEqual(baseline(s),previous);
  }else{
   assert.equal(result.ready,false);
   assert.deepEqual(s.samples,[24]);
   assert.equal(s.total,1);
   assert.equal(s.ref,undefined);
   assert.equal(s.latestAnomaly,undefined);
  }
 }
});

test('interleaved nodes and metrics expire and reopen independently without synthetic samples',t=>{
 let now=start,raw=null;
 t.mock.method(Date,'now',()=>now);
 const win=new EventTarget();
 win.localStorage={getItem:()=>raw,setItem:(_,value)=>{raw=value;}};
 let m=createHealthMonitor(win);
 t.after(()=>m.close());
 const hub='hub.map',code='code.canvas';
 const row=(node,kind)=>m.snapshot().rows.find(r=>r.node===node&&r.kind===kind);
 assert.deepEqual(m.snapshot().rows,[]);
 for(let i=0;i<10;i++){
  now++;
  m.record(hub,'frame',10);
  m.record(code,'frame',20);
  m.record(hub,'heap',190);
 }
 const heap=row(hub,'heap'),codeFrame=row(code,'frame');
 m.record(hub,'frame',19);
 assert.equal(row(hub,'frame').status,'watch');
 assert.deepEqual(row(code,'frame'),codeFrame);
 assert.deepEqual(row(hub,'heap'),heap);
 now++;
 m.record(code,'frame',19);
 m.record(hub,'frame',19);
 assert.equal(row(hub,'frame').status,'alert');
 assert.equal(row(code,'frame').status,'steady');
 const before=m.snapshot().rows;
 m.close();
 m=createHealthMonitor(win);
 assert.deepEqual(m.snapshot().rows,before);
 now+=gap-1;
 assert.equal(row(hub,'heap').status,'stale');
 assert.equal(row(hub,'frame').status,'alert');
 m.record(code,'frame',19);
 m.record(hub,'frame',null);
 m.record('unknown','frame',10);
 m.record(hub,'unknown',10);
 now++;
 assert.equal(row(hub,'frame').status,'stale');
 assert.equal(row(hub,'frame').n,12);
 assert.equal(row(code,'frame').status,'steady');
 assert.equal(m.snapshot().rows.length,3);
 m.record(hub,'frame',19);
 assert.equal(row(hub,'frame').status,'watch');
 assert.equal(row(hub,'frame').accepted,10);
 now+=expiry;
 m.close();
 m=createHealthMonitor(win);
 assert.deepEqual(m.snapshot().rows.map(r=>[r.node,r.kind,r.status]),[[hub,'frame','stale']]);
 now++;
 m.record(hub,'frame',19);
 assert.equal(row(hub,'frame').status,'learning');
 assert.equal(row(hub,'frame').accepted,1);
});

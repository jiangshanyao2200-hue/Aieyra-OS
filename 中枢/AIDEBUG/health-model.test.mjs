import test from 'node:test';
import assert from 'node:assert/strict';
import {createHealthMonitor,detect,measures,observe} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';
import {forAgent} from './situation.mjs';
import {hubMoments,hubGlyphs,programMoments} from './insights.mjs';

test('five domains use current counts and label historical notices separately',()=>{
 const row=hubMoments({orders:{active:1,waiting:2},ledger:{total:9},link:{seats:[{state:'working'},{state:'waiting'}]}},{state:'stale'});
 assert.equal(row.length,5);
 assert.equal(new Set(row.map(item=>item.id)).size,5);
 assert.ok(row.every(item=>hubGlyphs[item.icon]&&item.left&&item.right));
 assert.deepEqual(row.slice(0,2).map(r=>[r.id,r.value,r.tone]),[['art','1 进行 · 2 待核对','watch'],['team','1 工作 · 1 待确认','watch']]);
 assert.equal(row.find(r=>r.id==='feel').tone,'quiet');
 const service=row.find(r=>r.id==='service');
 assert.match(service.value,/历史|留存/);assert.equal(service.tone,'quiet');
 assert.notEqual(hubMoments({}).find(r=>r.id==='task').value,'空闲');
});
test('a real disconnect or active work is independent of local timing samples',()=>{
 const sample={tasks:{queued:1,running:2,cancelling:0},running:true,service:{state:'fail',label:'办公室'}};
 const moments=hubMoments(sample,{state:'paused'});
 assert.equal(moments[0].id,'service');assert.equal(moments[0].tone,'bad');assert.match(moments[0].value,/办公室离线/);
 const task=moments.find(r=>r.id==='task');
 assert.match(task.value,/2/);assert.match(task.value,/1/);
 assert.match(moments.find(r=>r.id==='feel').value,/暂停/);
 assert.match(hubMoments({...sample,service:{label:'办公室',state:'pass'},ledger:{total:12}}).find(r=>r.id==='service').value,/在线/);
 const separate=hubMoments({...sample,link:{office:'offline',seats:[{state:'working'}]}});
 assert.match(separate.find(r=>r.id==='team').value,/1 .*工作/);
 const memory=hubMoments({},{state:'alert',signals:[{node:'browser.surface',kind:'heap'}]});
 assert.equal(memory[0].id,'feel');assert.match(memory[0].value,/内存/);
});
test('a program overview follows its own seats and never includes messages or another group',()=>{
 const work={link:{office:'offline',seats:[{id:'executor',state:'working',running:2,label:'编程执行者',name:'private',events:['private']},
  {id:'workspace',state:'waiting',label:'项目观察者'},{id:'browser',state:'idle',label:'互联网'}]}};
 const code=programMoments('code.canvas',work);
 assert.deepEqual(code.map(m=>m.value),['2 项进行中','等待确认']);
 assert.equal(JSON.stringify(code).includes('private'),false);
 assert.deepEqual(programMoments('browser.surface',work).map(m=>m.value),['待命']);
 assert.deepEqual(programMoments('operations.canvas',work),[]);
});
import {replayHealth} from './health-replay.mjs';

const id='hub.map/frame';
test('the eighth accepted observation is immediately ready and spikes do not train the baseline',()=>{
 const s={};
 for(let i=1;i<=7;i++)observe(s,'frame',16,i);
 assert.equal(s.status,'learning');
 observe(s,'frame',2000,8);
 assert.equal(s.status,'alert');assert.equal(s.samples.length,7);
 observe(s,'frame',16,9);
 assert.equal(s.status,'steady');assert.equal(s.ref,16);
});
function storage(initial){
 const win=new EventTarget();
 let raw=initial&&JSON.stringify(initial),writes=0;
 win.localStorage={getItem:()=>raw,setItem:(_,value)=>{writes++;raw=value;}};
 return {win,stored:()=>JSON.parse(raw),writes:()=>writes};
}
const round=n=>Math.round(n*100)/100;
const median=a=>(a[(a.length-1)>>1]+a[a.length>>1])/2;
const sorted=a=>a.slice().sort((a,b)=>a-b);

test('bounded one-sort detector agrees with a direct MAD calculation for even, odd and tied windows',()=>{
 for(let n=8;n<=32;n++)for(let pattern=0;pattern<19;pattern++){
  const samples=Array.from({length:n},(_,i)=>round(7+((i*pattern+3)%17)*.21));
  const sortedSamples=sorted(samples),mid=median(sortedSamples);
  const mad=median(sorted(samples.map(v=>Math.abs(v-mid))));
  const q=.85*(n-1),lo=Math.floor(q),hi=Math.ceil(q);
  const upper=sortedSamples[lo]+(sortedSamples[hi]-sortedSamples[lo])*(q-lo);
  const s={samples:samples.slice()},result=detect(s,'frame',17);
  const margin=Math.max(5,.35*mid,3.5*mad/.6745,1.7*(upper-mid));
  assert.equal(result.mid,round(mid));
  assert.equal(result.ceiling,round(Math.min(33.34,mid+margin)));
  assert.deepEqual(s.samples,samples);
 }
});

test('holdout frame sequences report strict positives, misses and early alerts separately',()=>{
 for(const seed of [7777,20261218]){
  const {alternating,mixed:m}=replayHealth(seed);
  assert.equal(alternating.total,284);
  assert.equal(alternating.alerts,0);
  assert.equal(m.total,23040);
  assert.equal(m.tp+m.fn,1170);
  assert.equal(m.changedOnRejection,0);
  assert.equal(m.fp,m.falseAlerts.earlyDrift+m.falseAlerts.recovery+m.falseAlerts.other);
  assert.equal(m.falseAlerts.other,0);
  assert.equal(m.falseAlerts.recovery,0);
  assert(m.recall>=.96&&m.precision>=.95&&m.f1>=.965,JSON.stringify(m));
 }
});

test('long-task drift below the hard ceiling is detected while isolated spikes leave all five baselines intact',()=>{
 // The replay's sustained step lasts 25 observations. A partly filled
 // and a full window must both detect it before it ends.
 for(const warmup of [20,32]){
  const s={};
  for(let i=0;i<warmup;i++)observe(s,'busy',95,i);
  for(let i=0;i<25;i++)observe(s,'busy',148,warmup+i);
  assert.equal(s.status,'alert');
  assert(s.last<measures.busy.threshold);
 }
 for(const [kind,spec] of Object.entries(measures)){
  const series={};
  for(let i=0;i<40;i++)observe(series,kind,spec.threshold*.5+i%2,i);
  const accepted=structuredClone(series.samples),{ref,ewma}=series;
  assert.equal(accepted.length,32);
  const spike=observe(series,kind,spec.critical,40);
  assert(spike.critical&&spike.anomaly);
  assert.equal(series.status,'alert');
  assert.deepEqual(series.samples,accepted);
  assert.equal(series.ref,ref);
  assert.equal(series.ewma,ewma);
  assert.equal(series.drift,0);
  observe(series,kind,ref,41);
  assert.equal(series.status,'steady');
 }
});

test('closing and reopening a project monitor preserves learning across a sustained slowdown',()=>{
 const {win,stored}=storage();
 const control={};
 let monitor=createHealthMonitor(win);
 const record=(v,i)=>{
  const expected=observe(control,'frame',v,i);
  assert.deepEqual(monitor.record('hub.map','frame',v),expected);
  assert.equal(monitor.snapshot().rows[0].status,control.status);
 };
 for(let i=0;i<45;i++)record(12,i);
 for(let i=45;i<85;i++)record(15,i);
 assert.notEqual(control.ref,control.median);
 assert(control.drift>0);
 monitor.close();
 assert.equal(stored().series[id].ref,control.ref);
 monitor=createHealthMonitor(win);
 for(let i=85;i<92;i++)record(16.4,i);
 assert.equal(control.status,'alert');
 const snapshot=monitor.snapshot();
 assert(!Object.hasOwn(snapshot.rows[0],'ref'));
 assert(!Object.hasOwn(forAgent(snapshot).signals[0],'ref'));
 monitor.close();
});

test('legacy and corrupt reference fields reseed from accepted samples and cannot restore invalid drift',()=>{
 for(const ref of [undefined,-1,'12',1e6,measures.frame.threshold,null]){
  const existing={samples:[9,8,9,10,11,10,10,11],last:26,at:Date.now(),ref,drift:3,ewma:43,meta:'PRIVATE'};
  const {win,stored}=storage({schema:1,enabled:true,series:{[id]:existing}});
  const monitor=createHealthMonitor(win);
  monitor.setEnabled(true);
  const safe=stored().series[id];
  assert.equal(safe.ref,10);
  assert.deepEqual(safe.samples,existing.samples);
  assert(!safe.drift);
  assert(!Object.hasOwn(safe,'ewma'));
  assert(!Object.hasOwn(safe,'meta'));
  monitor.close();
 }
 const poisoned={samples:[9,9,10,10,10,11,11,90],last:90,at:Date.now(),ref:9};
 const {win}=storage({schema:1,enabled:true,series:{[id]:poisoned}});
 const monitor=createHealthMonitor(win);
 assert.equal(monitor.snapshot().rows.length,0);
 monitor.close();
});

test('pause, gaps, expiry and reset preserve only the intended state',()=>{
 const {win,stored,writes}=storage();
 const monitor=createHealthMonitor(win);
 for(let i=0;i<60;i++)monitor.record('hub.map','frame',12);
 assert(writes()<=1);
 monitor.setEnabled(false);
 assert.equal(stored().series[id].ref,12);
 assert.equal(stored().series[id].drift,0);
 const before=writes();
 assert.equal(monitor.record('hub.map','frame',100),undefined);
 assert.equal(writes(),before);
 monitor.setEnabled(true);
 monitor.reset();
 assert.deepEqual(stored().series,{});
 monitor.close();
 const s={};
 for(let i=0;i<20;i++)observe(s,'frame',12,i);
 observe(s,'frame',32,20);
 assert.equal(s.status,'watch');
 observe(s,'frame',32,900020);
 assert.equal(s.status,'watch');
 assert.equal(s.ref,12);
 observe(s,'frame',15,900021+7*86400000);
 assert.equal(s.status,'learning');
 assert(!Object.hasOwn(s,'ref'));
 assert.deepEqual(s.samples,[15]);
});

test('breaks and unresolved orders outrank timing; old failure remains available without stealing focus',()=>{
 const now=Date.now(),slow={state:'alert',signals:[{node:'hub.map',kind:'input'}]};
 const blocked={orders:{state:'等待核对',waiting:1,active:0}},failed={orders:{state:'失败',failedAt:now-2000}};
 assert.equal(hubMoments(blocked,slow,now)[0].id,'art');
 assert.equal(hubMoments(failed,slow,now)[0].id,'art');
 assert.equal(hubMoments(failed,slow,now+900000)[0].id,'feel');
 assert.equal(hubMoments({service:{label:'办公室',state:'fail'}},slow)[0].id,'service');
 const seats=['lost','error','waiting'].map(state=>({state}));
 const team=hubMoments({link:{seats}},slow)[0];
 assert.equal(team.id,'team');assert.match(team.value,/异常.*失联.*待确认/);
 assert.notEqual(hubMoments({tasks:{cancelling:1}},{}).find(r=>r.id==='task').tone,'good');
});

test('a broken artifact gets priority over delay, no undelivered job gets a green headline',()=>{
 const model=(stage)=>hubMoments({orders:{state:'已完成',waiting:0,active:0,delivery:{stage,iris:true}}},
  {state:'alert',signals:[{kind:'busy',node:'hub.map'}]});
 assert.equal(model('original')[0].right,'原图未通过核对');
 assert.equal(model('unplaced')[0].right,'落位待确认');
 for(const stage of ['recycled','detached','receipt','untrusted'])assert.equal(model(stage).find(m=>m.id==='art').tone,'quiet');
 for(const stage of ['saved','reopened'])assert.equal(model(stage).find(m=>m.id==='art').tone,'good');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {setupRuntimeImmune} from '../../核心/OS/Client/Desktop/ui/runtime-immune.mjs';
import {createHealthMonitor} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';
import {createChip} from './neural-chip.mjs';

function makeRuntimeEnv(t,{hidden=false,initialView='home'}={}){
 let raw=null,tDate=1_750_000_000_000,tPerf=1000,nextId=0,longCb=null;
 t.mock.method(Date,'now',()=>tDate);
 const cbs=new Map();
 class FakePO{
  static supportedEntryTypes=['longtask'];
  constructor(cb){longCb=cb;}
  observe(){}
  disconnect(){longCb=null;}
 }
 const win=Object.assign(new EventTarget(),{
  localStorage:{getItem:()=>raw,setItem:(_,v)=>{raw=v;}},
  performance:{now:()=>tPerf,memory:{usedJSHeapSize:120*1048576}},
  PerformanceObserver:FakePO,
  requestAnimationFrame:fn=>{cbs.set(++nextId,fn);return nextId;},
  cancelAnimationFrame:id=>cbs.delete(id),
 });
 const doc=win.document=new EventTarget();
 doc.body={dataset:{view:initialView}};
 doc.hidden=hidden;
 const step=dt=>{
  tPerf+=dt;tDate+=dt;
  const batch=[...cbs.values()];
  cbs.clear();
  for(const fn of batch)fn(tPerf);
 };
 const advance=dt=>{tPerf+=dt;tDate+=dt;};
 return {win,doc,cbs,step,advance,fireLong:(entries)=>longCb?.({getEntries:()=>entries}),perf:()=>tPerf,now:()=>tDate};
}

test('runtime-immune route switch aborts previous burst and clears cooldown so destination samples frame and heap without 12s starvation',t=>{
 const env=makeRuntimeEnv(t);
 const app=setupRuntimeImmune({win:env.win});
 // Complete initial burst on os.home.
 for(let i=0;i<70;i++)env.step(16);
 assert(app.baseline.snapshot().rows.some(r=>r.node==='os.home'&&r.kind==='frame'));
 // Sit idle past the 12s burst cooldown.
 env.advance(13000);
 // Pointerdown starts a burst on os.home, then click immediately switches route to code.canvas.
 env.win.dispatchEvent(new Event('pointerdown'));
 env.doc.body.dataset.view='code-module-view';
 env.doc.dispatchEvent(new Event('workspace-view-change'));
 // Old burst must be stopped (only switchFrame rAF should remain, not old burst tick).
 assert.equal(env.cbs.size,1,'route switch cancels in-flight burst rAF instead of burning 60 wasted frames');
 env.step(16);env.step(16); // finish double-rAF switch measurement
 // Two seconds later (<12s), user interacts on code.canvas -> must immediately sample frame and heap!
 env.advance(2000);
 env.win.dispatchEvent(new Event('pointerdown'));
 for(let i=0;i<70;i++)env.step(16);
 const codeKinds=new Set(app.baseline.snapshot().rows.filter(r=>r.node==='code.canvas').map(r=>r.kind));
 assert(codeKinds.has('switch'),'destination records switch');
 assert(codeKinds.has('frame'),'destination records frame without 12s burst starvation');
 assert(codeKinds.has('heap'),'destination records heap without 12s burst starvation');
 app.close();
 assert.equal(env.cbs.size,0);
});

test('runtime-immune respects saved pause at startup, on visibility changes and on input while still reporting errors',t=>{
 const env=makeRuntimeEnv(t);
 const saved=createHealthMonitor(env.win);
 saved.setEnabled(false);
 saved.close();
 const notices=[];
 const app=setupRuntimeImmune({win:env.win,onAlert:info=>notices.push(info)});
 t.after(()=>app.close());
 assert.equal(app.baseline.enabled,false);
 assert.equal(env.cbs.size,0,'saved pause skips initial sampling');
 for(const hidden of [true,false]){
  env.doc.hidden=hidden;
  env.doc.dispatchEvent(new Event('visibilitychange'));
  assert.equal(env.cbs.size,0,'visibility changes cannot start a paused burst');
 }
 for(const type of ['pointerdown','keydown','wheel']){
  env.advance(12001);
  env.win.dispatchEvent(new Event(type));
  assert.equal(env.cbs.size,0,type+' cannot schedule a frame while paused');
 }
 assert.equal(app.snapshot().sampledAt,0);
 env.win.dispatchEvent(Object.assign(new Event('error'),{message:'ResizeObserver loop limit exceeded'}));
 assert.equal(notices.length,1,'script errors still reach the user');
 env.win.dispatchEvent(Object.assign(new Event('unhandledrejection'),{reason:new Error('sample async exception')}));
 assert.equal(notices.length,2,'passive error reporting stays active');
});

test('runtime-immune does not combine long tasks across pauses or hidden windows into a single alert',t=>{
 const env=makeRuntimeEnv(t);
 const app=setupRuntimeImmune({win:env.win});
 t.after(()=>app.close());
 const heavy=()=>{
  const startTime=env.perf();
  env.advance(250);
  env.fireLong([{startTime,duration:250}]);
 };
 heavy();heavy();
 app.baseline.setEnabled(false);
 env.advance(500);
 app.baseline.setEnabled(true);
 heavy();heavy();
 assert.equal(app.snapshot().recentAlerts.length,0,'pause breaks a sequence');
 env.doc.hidden=true;
 env.doc.dispatchEvent(new Event('visibilitychange'));
 env.advance(500);
 env.doc.hidden=false;
 env.doc.dispatchEvent(new Event('visibilitychange'));
 heavy();heavy();
 assert.equal(app.snapshot().recentAlerts.length,0,'hiding breaks a sequence');
 heavy();
 assert.equal(app.snapshot().recentAlerts.length,1,'three new heavy tasks still produce one alert');
});

test('runtime-immune pause->resume clears burst cooldown and blocks pre-resume or hidden longtasks and stale pre-epoch input timestamps',t=>{
 const env=makeRuntimeEnv(t,{hidden:true});
 const app=setupRuntimeImmune({win:env.win});
 // Un-hide at tPerf=2000.
 env.advance(1000);
 env.doc.hidden=false;
 env.doc.dispatchEvent(new Event('visibilitychange'));
 // Buffered longtask that started while hidden (1500 < visibleAt=2000) and malformed NaN startTime must be ignored.
 env.fireLong([{startTime:1500,duration:450},{startTime:Number.NaN,duration:500}]);
 assert.equal(app.snapshot().longFrames,0,'invalid or hidden tasks cannot lower runtime health');
 // Queued pointerdown whose e.timeStamp predates un-hide (1700 < visibleAt=2000) must fall back to now instead of recording 321ms spike.
 env.advance(5);
 const staleEv=new Event('pointerdown');
 Object.defineProperty(staleEv,'timeStamp',{value:1700});
 env.win.dispatchEvent(staleEv);
 env.step(16);
 const afterUnhide=app.baseline.snapshot().rows;
 assert(!afterUnhide.some(r=>r.kind==='busy'),'hidden and NaN longtasks must not record busy alert');
 const inputRow=afterUnhide.find(r=>r.kind==='input');
 assert(inputRow&&inputRow.last<=25,`stale pre-visible e.timeStamp must clamp to current epoch, got ${inputRow?.last}`);

 // Pause, run a longtask while paused, then resume -> pre-resume longtask must not alert, while fresh post-resume longtask does.
 app.baseline.setEnabled(false);
 assert.equal(env.cbs.size,0,'pause cancels an active burst');
 env.advance(500);
 const pausedStart=env.perf();
 env.fireLong([{startTime:pausedStart,duration:450}]);
 assert.equal(app.snapshot().longFrames,0,'paused tasks stay out of runtime health');
 env.advance(500);
 app.baseline.setEnabled(true);
 assert.equal(env.cbs.size,0,'resume waits for real activity');
 // Pre-resume longtask delivered right after resume must be ignored.
 env.fireLong([{startTime:pausedStart,duration:420}]);
 assert.equal(app.snapshot().longFrames,0,'buffered tasks from the pause stay out of runtime health');
 assert(!app.baseline.snapshot().rows.some(r=>r.kind==='busy'),'pre-resume longtask must not fire post-resume busy alert');
 // Genuine post-resume longtask records normally, and a genuine task straddling route change attributes to ui.entry.
 const liveStart=env.perf()+10;
 env.advance(20);
 env.fireLong([{startTime:liveStart,duration:180}]);
 assert.equal(app.snapshot().longFrames,1,'new tasks count after resume');
 assert.equal(app.baseline.snapshot().rows.find(r=>r.kind==='busy')?.node,'os.home');
 // Resume also clears 12s burst cooldown so the first user interaction after resume samples frame/heap immediately.
 env.advance(200);
 env.win.dispatchEvent(new Event('pointerdown'));
 for(let i=0;i<70;i++)env.step(16);
 assert(app.baseline.snapshot().rows.some(r=>r.node==='os.home'&&r.kind==='frame'),'post-resume interaction samples frame immediately');
 assert(app.baseline.snapshot().rows.some(r=>r.node==='os.home'&&r.kind==='heap'),'post-resume interaction samples heap immediately');
 app.close();
});

test('runtime-immune discards mid-burst intervals if view changes silently without workspace-view-change',t=>{
 const env=makeRuntimeEnv(t);
 const app=setupRuntimeImmune({win:env.win});
 // Halfway through burst, flip view silently and flip back before 1000ms.
 for(let i=0;i<20;i++)env.step(16);
 env.doc.body.dataset.view='hub-view';
 env.step(160);
 env.doc.body.dataset.view='home';
 for(let i=0;i<60;i++)env.step(16);
 assert(!app.baseline.snapshot().rows.some(r=>r.node==='os.home'&&r.kind==='frame'),'silent cross-view flip invalidates contaminated frame burst');
 app.close();
});

test('neural-chip prioritizes active outcome alerts over healthy timing signals, resets swept on reset/stop, and respects hold during outcome bursts',t=>{
 let time=1_750_000_000_000,raw=null;
 t.mock.method(Date,'now',()=>time);
 const work=new Map();let next=0,anims=0,cancels=0;
 const win=Object.assign(new EventTarget(),{
  localStorage:{getItem:()=>raw,setItem:(_,v)=>{raw=v;}},
  setTimeout:(fn,ms)=>{work.set(++next,{fn,ms});return next;},
  clearTimeout:id=>work.delete(id),
 });
 const m=createHealthMonitor(win,{outcomeSince:time});
 win[Symbol.for('aieyra.runtime.immune')]={baseline:m};
 for(let i=0;i<8;i++)m.record('os.home','input',12);
 m.recordOutcome('code.canvas','drag','stuck');
 let layoutWrites=0;
 const el=()=>({
  dataset:{},style:{setProperty(){}},
  setAttribute(k,v){this['@'+k]=v;if(k==='aria-description')layoutWrites++;},
  getAttribute(k){return this['@'+k];},
  removeAttribute(){},append(){},replaceChildren(){},
  animate(){anims++;return {cancel(){cancels++;}};},
 });
 const chip=createChip({win,active:()=>true,reduced:()=>false}),group=el();
 chip.start();chip.mount(group,el);
 // Active outcome alert must win over healthy timing signal (never green steady!).
 assert.equal(group.dataset.health,'alert');
 assert.match(group['@aria-description'],/Code异常，顶栏拖不动/);
 assert(!/PRIVATE|ms|基线/.test(group['@aria-description']));

 // Same-ms reset must clear swept watermark so the next post-reset fresh sample triggers ECG sweep.
 const animsBeforeReset=anims;
 m.reset();
 m.record('os.home','input',12);
 // Coalesced sample refresh fires via update timer.
 const sampleTask=[...work].find(([,v])=>v.ms>=50&&v.ms<=900);
 assert(sampleTask,'coalesced refresh timer scheduled');
 work.delete(sampleTask[0]);sampleTask[1].fn();
 assert(anims>animsBeforeReset,'reset clears swept watermark so fresh same-ms event animates ECG');

 // While held during a map gesture, outcome events must not synchronously reflow SVG DOM; releasing hold refreshes cleanly.
 chip.hold(true);
 const writesWhileHeld=layoutWrites;
 m.recordOutcome('browser.surface','tool','failed');
 assert.equal(layoutWrites,writesWhileHeld,'outcome during active gesture defers DOM reflow until hold(false)');
 chip.hold(false);
 assert.equal(group.dataset.health,'alert');
 assert.match(group['@aria-description'],/浏览器异常，工具执行失败/);

 // Stop clears timers, cancels animations, and resets swept for next start().
 chip.stop();
 assert.equal(work.size,0);
 assert.equal(anims,cancels);
 m.close();
});

function nativeVisibility(env){
 const active=new Set();
 env.win.MutationObserver=class{
  constructor(cb){this.cb=cb;}
  observe(target,opts){
   if(target===env.doc.body&&opts.attributeFilter?.includes('data-visible'))active.add(this);
  }
  disconnect(){active.delete(this);}
 };
 return (...states)=>{
  const records=states.map(visible=>{
   const oldValue=env.doc.body.dataset.visible;
   env.doc.body.dataset.visible=String(visible);
   return {type:'attributes',attributeName:'data-visible',oldValue};
  });
  for(const observer of active)observer.cb(records);
 };
}
function moveView(env,view){
 env.doc.body.dataset.view=view;
 env.doc.dispatchEvent(new Event('workspace-view-change'));
}

test('native folding cancels both pending timings, ignores delayed long tasks and does not count background wait',t=>{
 const env=makeRuntimeEnv(t),show=nativeVisibility(env);
 const app=setupRuntimeImmune({win:env.win});
 t.after(()=>app.close());
 moveView(env,'hub-view');env.step(16);
 env.win.dispatchEvent(new Event('pointerdown'));
 const callbacks=[...env.cbs.values()];
 show(false);
 assert.equal(env.doc.hidden,false);
 assert.equal(env.cbs.size,0);
 const startTime=env.perf();
 env.advance(850);
 env.win.dispatchEvent(new Event('wheel'));
 env.fireLong([{startTime,duration:310}]);
 assert.equal(env.cbs.size,0);
 show(true);
 env.fireLong([{startTime,duration:310}]);
 for(const fn of callbacks)fn(env.perf());
 env.step(16);
 assert.deepEqual(app.baseline.snapshot().rows,[]);
 env.win.dispatchEvent(new Event('pointerdown'));env.step(14);
 assert.equal(app.baseline.snapshot().rows.find(r=>r.kind==='input').last,14);
});

test('both visibility channels must be open, including batched native changes and pause while folded',t=>{
 const env=makeRuntimeEnv(t),show=nativeVisibility(env);
 show(false);
 const app=setupRuntimeImmune({win:env.win});
 assert.equal(env.cbs.size,0);
 app.baseline.setEnabled(false);app.baseline.setEnabled(true);
 moveView(env,'hub-view');
 env.doc.hidden=true;env.doc.dispatchEvent(new Event('visibilitychange'));
 show(true);
 assert.equal(env.cbs.size,0);
 show(false);
 env.doc.hidden=false;env.doc.dispatchEvent(new Event('visibilitychange'));
 assert.equal(env.cbs.size,0);
 show(true);
 assert.equal(env.cbs.size,1);
 moveView(env,'home');env.step(16);show(false,true);env.step(16);
 assert.equal(app.baseline.snapshot().rows.length,0);
 moveView(env,'hub-view');show(true);env.step(12);env.step(22);
 assert.equal(app.baseline.snapshot().rows[0].last,34);
 app.close();
 show(false);show(true);
 assert.equal(env.cbs.size,0);
});

test('two existing frame callbacks distinguish first observation and return without persisting a visit history',t=>{
 const env=makeRuntimeEnv(t),app=setupRuntimeImmune({win:env.win});
 t.after(()=>app.close());
 const read=node=>app.baseline.snapshot().rows.find(r=>r.kind==='switch'&&r.node===node)?.switchTiming;
 moveView(env,'hub-view');env.step(13);env.step(19);
 assert.deepEqual(read('hub.map'),{visit:'first',firstMs:13,secondMs:19});
 moveView(env,'home');env.step(11);env.step(31);
 assert.deepEqual(read('os.home'),{visit:'return',firstMs:11,secondMs:31});
 moveView(env,'hub-view');env.step(17);env.step(22);
 assert.deepEqual(read('hub.map'),{visit:'return',firstMs:17,secondMs:22});
 assert.doesNotMatch(env.win.localStorage.getItem(),/visit|switchTiming|firstMs|secondMs/);
 const other=createHealthMonitor(env.win);
 assert(other.snapshot().rows.every(r=>!r.switchTiming));
 other.close();
 app.baseline.setEnabled(false);app.baseline.setEnabled(true);
 assert.equal(read('hub.map'),undefined);
 moveView(env,'home');env.step(16);env.step(16);
 assert.equal(read('os.home').visit,'first');
 app.baseline.reset();
 moveView(env,'hub-view');env.step(16);env.step(20);
 assert.equal(read('hub.map').visit,'first');
 env.advance(900000);
 assert.equal(read('hub.map'),undefined);
});

test('an updated switch without frame details cannot inherit the old split or leak into other metrics',t=>{
 const env=makeRuntimeEnv(t),m=createHealthMonitor(env.win);
 t.after(()=>m.close());
 const detail={visit:'return',firstMs:10.114,extra:'private'};
 m.record('hub.map','switch',32.118,0,detail);
 const read=()=>m.snapshot().rows.find(r=>r.kind==='switch');
 assert.deepEqual(read().switchTiming,{visit:'return',firstMs:10.11,secondMs:22.01});
 read().switchTiming.visit='first';
 assert.equal(read().switchTiming.visit,'return');
 env.advance(90000);
 m.record('hub.map','input',25,0,detail);
 assert.equal(read().switchTiming.visit,'return');
 m.record('hub.map','switch',32.118);
 assert(m.snapshot().rows.every(r=>!r.switchTiming));
});

test('zero animation IDs and a combined restore and application change cannot leave a hidden switch running',t=>{
 const env=makeRuntimeEnv(t,{hidden:true});
 let records;
 env.win.MutationObserver=class{
  constructor(cb){records=cb;}
  observe(){}
  disconnect(){}
 };
 let id=-1;
 env.win.requestAnimationFrame=cb=>{env.cbs.set(++id,cb);return id;};
 const app=setupRuntimeImmune({win:env.win});
 t.after(()=>app.close());
 env.doc.hidden=false;env.doc.dispatchEvent(new Event('visibilitychange'));
 assert(env.cbs.has(0));
 moveView(env,'hub-view');
 assert(!env.cbs.has(0));
 env.step(16);
 env.doc.body.dataset.view='home';env.doc.body.dataset.systemProgram='terminal';
 env.doc.body.dataset.visible='true';
 records([{attributeName:'data-visible',oldValue:'true'},{attributeName:'data-system-program'},{attributeName:'data-visible',oldValue:'false'}]);
 env.step(16);env.step(16);
 assert.equal(app.baseline.snapshot().rows.length,0);
 env.doc.body.dataset.systemProgram='servers';
 records([{attributeName:'data-system-program',oldValue:'terminal'}]);
 env.step(16);env.step(19);
 const [row]=app.baseline.snapshot().rows;
 assert.equal(row.node,'os.servers');
 assert.equal(row.last,35);
 assert.equal(row.switchTiming.visit,'first');
});

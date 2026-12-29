import test from 'node:test';
import assert from 'node:assert/strict';
import {createHealthMonitor,detect,measures,observe} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';
import {forAgent} from './situation.mjs';

function makeMultiWindowStorage(initial=null){
 let raw=initial?JSON.stringify(initial):null;
 let writes=0;
 const storageListeners=new Map();
 const makeWin=({dataset={},classes=[]}={})=>{
  const win=new EventTarget();
  const classSet=new Set(classes);
  win.document={
   body:{
    dataset:{...dataset},
    classList:{contains:name=>classSet.has(name)},
   },
  };
  win.localStorage={
   getItem:()=>raw,
   setItem:(k,v)=>{
    writes++;
    raw=v;
    for(const [other,fns] of storageListeners){
     if(other===win)continue;
     for(const fn of fns)fn({key:k});
    }
   },
  };
  const origAdd=win.addEventListener.bind(win);
  const origRemove=win.removeEventListener.bind(win);
  win.addEventListener=(type,fn)=>{
   if(type==='storage'){
    if(!storageListeners.has(win))storageListeners.set(win,new Set());
    storageListeners.get(win).add(fn);
   }
   return origAdd(type,fn);
  };
  win.removeEventListener=(type,fn)=>{
   if(type==='storage')storageListeners.get(win)?.delete(fn);
   return origRemove(type,fn);
  };
  return win;
 };
 return {
  makeWin,
  raw:()=>raw,
  stored:()=>raw?JSON.parse(raw):null,
  writes:()=>writes,
  deliverStorage:(target,key='aieyra.health.baseline.v1')=>{
   for(const fn of storageListeners.get(target)||[])fn({key});
  },
 };
}

test('a failed store write backs off for three minutes while sampling continues and explicit controls still flush',t=>{
 let time=1_750_000_000_000,reads=0,writes=0,deny=true;
 t.mock.method(Date,'now',()=>time);
 const env=makeMultiWindowStorage(),win=env.makeWin(),store=win.localStorage;
 const read=store.getItem,write=store.setItem;
 store.getItem=()=>{reads++;return read();};
 store.setItem=(key,value)=>{
  writes++;
  if(deny)throw Error('simulated quota');
  write(key,value);
 };
 const monitor=createHealthMonitor(win);
 const start=time;
 for(let i=0;i<100;i++){
  monitor.record('hub.map','busy',95);
  time+=120;
 }
 assert.equal(monitor.snapshot().rows[0].n,100);
 assert.equal(monitor.snapshot().persistent,false);
 assert.deepEqual([reads,writes],[2,1]);
 time=start+179999;
 monitor.record('hub.map','busy',350);
 monitor.recordOutcome('hub.map','connection','unreachable');
 assert.equal(forAgent(monitor.snapshot()).alerts,2);
 assert.deepEqual([reads,writes],[2,1],'urgent samples must respect the failed-write backoff');
 deny=false;
 time++;
 monitor.record('hub.map','busy',95);
 assert.deepEqual([reads,writes],[3,2]);
 assert.equal(monitor.snapshot().persistent,true);
 assert.equal(env.stored().series['hub.map/busy'].total,102);
 assert.equal(env.stored().outcomes[0].result,'unreachable');
 deny=true;
 time+=180000;
 monitor.record('hub.map','busy',95);
 deny=false;
 monitor.setEnabled(false);
 assert.equal(env.stored().enabled,false);
 monitor.close();
});

test('post-spike recovery: single non-critical spike must not saturate drift or lock normal recovery into false alert across all 5 metrics',()=>{
 for(const [kind,spec] of Object.entries(measures)){
  const s={};
  const baseVal=spec.threshold*0.35;
  for(let i=1;i<=20;i++)observe(s,kind,baseVal,i*1000);
  const beforeCeiling=s.ceiling;
  const spikeVal=Math.min(spec.critical-1,spec.threshold*1.15);
  const spike=observe(s,kind,spikeVal,21000);
  assert.equal(spike.anomaly,true,`${kind}: spike should be detected`);
  assert.equal(spike.critical,false,`${kind}: spike should be non-critical`);
  assert.equal(s.status,'watch',`${kind}: single non-critical spike should be watch`);

  // Recover below ceiling into upper normal jitter (ref + 0.9 * margin < ceiling).
  const margin=Math.max(spec.floor,spec.relative*s.ref);
  const mildVal=Math.min(beforeCeiling-0.5,s.ref+0.9*margin);
  const rec1=observe(s,kind,mildVal,22000);
  assert.equal(rec1.anomaly,false,`${kind}: recovered sample ${mildVal} (< ceiling ${beforeCeiling}) must not false-alert after single spike (drift=${s.drift})`);
  assert.equal(s.status,'steady',`${kind}: status must recover to steady`);

  // Negative/counterexample: two consecutive real spikes MUST still alert immediately.
  const s2={};
  for(let i=1;i<=20;i++)observe(s2,kind,baseVal,i*1000);
  observe(s2,kind,spikeVal,21000);
  observe(s2,kind,spikeVal,22000);
  assert.equal(s2.status,'alert',`${kind}: two consecutive spikes must still trigger alert`);
 }
});

test('sustained alert recovery: calm baseline sample followed by normal jitter must not falsely re-alert',()=>{
 const s={};
 for(let i=1;i<=20;i++)observe(s,'frame',12,i*1000);
 for(let i=21;i<=30;i++)observe(s,'frame',24,i*1000);
 assert.equal(s.status,'alert');
 const calm=observe(s,'frame',12,31000);
 assert.equal(calm.anomaly,false);
 assert.equal(s.status,'steady');
 const jitter1=observe(s,'frame',16.3,32000);
 assert.equal(jitter1.anomaly,false,`first recovered jitter should not trigger trend anomaly (drift=${s.drift})`);
 assert.equal(s.status,'steady');
});

test('cold-start outlier hygiene: 2 slow startup samples out of first 8 do not blind 2.5x regression across all 5 metrics',()=>{
 for(const [kind,spec] of Object.entries(measures)){
  const s={};
  const normal=spec.threshold*0.25;
  const coldSpike=spec.threshold*0.95;
  observe(s,kind,coldSpike,1000);
  observe(s,kind,coldSpike,2000);
  for(let i=3;i<=10;i++)observe(s,kind,normal,i*1000);
  assert.equal(s.status,'steady',`${kind}: should graduate steady once 8 clean samples arrive`);
  assert.ok(s.ceiling<spec.threshold,`${kind}: graduated ceiling (${s.ceiling}) must tighten below hard threshold (${spec.threshold})`);

  const regressed=Math.min(spec.threshold-1,normal*2.5);
  let alertAfter=-1;
  for(let i=11;i<=20;i++){
   observe(s,kind,regressed,i*1000);
   if(s.status==='alert'&&alertAfter<0)alertAfter=i-10;
  }
  assert.ok(alertAfter>0&&alertAfter<=3,`${kind}: 2.5x regression after cold-start spikes should alert within 3 samples, got ${alertAfter}`);
 }
});

test('normal bimodal distributions and genuinely slow machines remain protected with zero false alerts',()=>{
 // Normal bimodal across all 5 metrics.
 for(const [kind,lo,hi] of [
  ['input',8,22],['frame',7,13.5],['switch',45,95],['heap',110,175],['busy',95,135]
 ]){
  const s={};
  let alerts=0,watches=0;
  for(let i=1;i<=120;i++){
   const val=(Math.floor((i-1)/4)%2===0?lo:hi)+(i%3)*0.5;
   observe(s,kind,val,i*2000);
   if(i>16){
    if(s.status==='alert')alerts++;
    if(s.status==='watch')watches++;
   }
  }
  assert.equal(alerts,0,`bimodal ${kind} must produce 0 alerts`);
  assert.equal(watches,0,`bimodal ${kind} must produce 0 watches`);
 }
 // Extreme 50/50 4x bimodal (4 of 8 high) must NOT be trimmed during learning.
 {
  const s={};
  for(let i=1;i<=8;i++)observe(s,'switch',i%2?40:160,i*1000);
  assert.equal(s.status,'steady','50/50 wide bimodal must graduate at sample 8 without trimming');
  assert.equal(s.samples.length,8);
 }
 // Genuinely slow machine (all 8 learning samples slow) must learn its true baseline.
 {
  const s={};
  for(let i=1;i<=8;i++)observe(s,'switch',180+(i%3),i*1000);
  assert.equal(s.status,'steady');
  assert.equal(s.samples.length,8);
  assert.ok(s.ref>=180&&s.ref<=182);
 }
 // Late-learning jump at samples 7-8 ([50x6, 190, 190]) must NOT be trimmed as cold-start noise.
 {
  const s={};
  for(let i=1;i<=6;i++)observe(s,'switch',50,i*1000);
  observe(s,'switch',190,7000);
  observe(s,'switch',190,8000);
  assert.equal(s.status,'steady','unsettled late jump must not trigger cold-start trimming');
  assert.equal(s.samples.length,8);
 }
});

test('low-frequency operations (>15m gaps): sustained leaks/regressions alert while isolated pairs and sporadic jitter stay safe',()=>{
 // Persistent low-frequency leak/regression across >15m gaps must escalate to alert.
 for(const [kind,start,step] of [['heap',120,15],['switch',50,12],['input',14,3]]){
  const s={};
  for(let i=1;i<=16;i++)observe(s,kind,start,i*1000000);
  let alerts=0;
  for(let i=17;i<=32;i++){
   const val=Math.min(measures[kind].threshold-2,start+(i-16)*step);
   observe(s,kind,val,i*1000000);
   if(s.status==='alert')alerts++;
  }
  assert.ok(alerts>=3,`low-frequency sustained ${kind} degradation must alert, got alerts=${alerts}`);
 }
 // Counterexample 1: 2 isolated spikes 15m apart remain watch, then recover cleanly to steady.
 {
  const s={};
  for(let i=0;i<20;i++)observe(s,'frame',12,i);
  observe(s,'frame',32,20);
  assert.equal(s.status,'watch');
  observe(s,'frame',32,900020);
  assert.equal(s.status,'watch');
  observe(s,'frame',12,1800020);
  assert.equal(s.status,'steady');
 }
 // Counterexample 2: low-frequency normal operation with occasional single slow resume -> 0 alerts.
 {
  const s={};
  for(let i=1;i<=16;i++)observe(s,'switch',50,i*1000000);
  let alerts=0;
  for(let i=17;i<=40;i++){
   const val=i%5===0?140:52; // 1 isolated slow switch every ~83 minutes
   observe(s,'switch',val,i*1000000);
   if(s.status==='alert')alerts++;
  }
  assert.equal(alerts,0,'occasional isolated low-frequency slow resume must not alert');
 }
});

test('multi-window isolation: concurrent windows do not lose unflushed samples, clobber other nodes, pollute same-node baselines, or resurrect resets',()=>{
 // 1. Window B flush + storage event must not wipe Window A unflushed samples on a different node.
 {
  const env=makeMultiWindowStorage();
  const winA=env.makeWin({dataset:{desktopPage:'home',view:'home'}});
  const winB=env.makeWin({dataset:{desktopPage:'settings',view:'onboarding'}});
  const monA=createHealthMonitor(winA);
  const monB=createHealthMonitor(winB);
  for(let i=0;i<10;i++)monA.record('os.home','input',15);
  for(let i=0;i<10;i++)monB.record('settings.main','switch',60);
  monB.close();
  const rowA=monA.snapshot().rows.find(r=>r.node==='os.home'&&r.kind==='input');
  assert.equal(rowA?.n,10,'Window B storage flush must not wipe Window A unflushed os.home/input samples');
  monA.close();
  const stored=env.stored();
  assert.ok(Object.keys(stored.series).some(k=>k.startsWith('os.home/input')),'os.home/input must survive flush');
  assert.ok(Object.keys(stored.series).some(k=>k.startsWith('settings.main/switch')),'settings.main/switch must survive Window A flush');
 }

 // 2. Same-node detached window isolation: main renderer (360 MiB heap) vs detached canvas-window (55 MiB heap).
 {
  const env=makeMultiWindowStorage();
  const mainWin=env.makeWin({dataset:{desktopPage:'home',view:'workspace-module-view'}});
  const detachedWin=env.makeWin({dataset:{desktopPage:'workspace',view:'workspace-module-view'},classes:['canvas-window']});
  const monMain=createHealthMonitor(mainWin);
  const monDetached=createHealthMonitor(detachedWin);
  for(let i=0;i<12;i++){
   monMain.record('workspace.canvas','heap',360+(i%3));
   monDetached.record('workspace.canvas','heap',55+(i%3));
  }
  monDetached.close();
  monMain.close();
  const stored=env.stored();
  const mainSeries=stored.series['workspace.canvas/heap'];
  const detachedSeries=stored.series['workspace.canvas/heap@workspace'];
  assert.ok(mainSeries,'main window series must stay under workspace.canvas/heap');
  assert.ok(detachedSeries,'detached window series must be isolated under workspace.canvas/heap@workspace');
  assert.ok(mainSeries.median>=350&&mainSeries.median<=370,'main heap baseline unpolluted by detached window');
  assert.ok(detachedSeries.median>=50&&detachedSeries.median<=65,'detached heap baseline unpolluted by main window');
  assert.equal(mainSeries.status,'steady');
  assert.equal(detachedSeries.status,'steady');
 }

 // 3. Cross-window reset() fence: unflushed Window A must not resurrect series after Window B resets.
 {
  let raw=null;
  const makeIsolatedWin=()=>({
   addEventListener(){},
   removeEventListener(){},
   localStorage:{getItem:()=>raw,setItem:(_,v)=>{raw=v;}},
  });
  const monA=createHealthMonitor(makeIsolatedWin());
  const monB=createHealthMonitor(makeIsolatedWin());
  for(let i=0;i<10;i++)monA.record('os.home','frame',12);
  monB.reset(); // No storage event delivered to monA (worst-case race)!
  monA.close(); // Flushing monA must see remote resetAt and NOT resurrect os.home/frame.
  const stored=JSON.parse(raw);
  assert.deepEqual(stored.series,{},'delayed flush from Window A must not resurrect series cleared by Window B reset()');
  monB.close();
 }

 // 4. Cross-window setEnabled(false) fence + honest pause/resume awaitingSample semantics.
 {
  const env=makeMultiWindowStorage();
  const winA=env.makeWin(),winB=env.makeWin();
  const monA=createHealthMonitor(winA),monB=createHealthMonitor(winB);
  for(let i=0;i<12;i++)monA.record('hub.map','frame',12);
  monA.record('hub.map','frame',120); // critical alert before pause
  monA.close();
  const monA2=createHealthMonitor(winA);
  monB.setEnabled(false);
  monB.setEnabled(true);
  const resumedRow=monA2.snapshot().rows.find(r=>r.node==='hub.map'&&r.kind==='frame');
  assert.equal(resumedRow?.accepted,12,'trained baseline samples must be preserved across pause/resume');
  assert.equal(resumedRow?.status,'learning','resume without a fresh sample must not claim steady recovery');
  assert.equal(resumedRow?.awaitingSample,true,'resume row must explicitly expose awaitingSample:true until a new sample arrives');
  monA2.record('hub.map','frame',12);
  const freshRow=monA2.snapshot().rows.find(r=>r.node==='hub.map'&&r.kind==='frame');
  assert.equal(freshRow?.status,'steady','fresh healthy observation after resume transitions cleanly to steady');
  assert.equal(freshRow?.awaitingSample,undefined,'fresh observation clears awaitingSample');
  monA2.close();monB.close();
 }

 // 5. External localStorage.clear() (storage event with key=null and empty storage) clears local pending buffer.
 {
  const env=makeMultiWindowStorage();
  const win=env.makeWin();
  const mon=createHealthMonitor(win);
  for(let i=0;i<6;i++)mon.record('os.home','input',15);
  win.localStorage.setItem('aieyra.health.baseline.v1',null);
  env.deliverStorage(win,null);
  assert.equal(mon.snapshot().rows.length,0,'storage clear event must clear local buffered series');
  mon.close();
 }
});

test('privacy, per-node isolation, and storage size bounds hold under stress',()=>{
 // Reject unsafe/private custom scopes.
 {
  const env=makeMultiWindowStorage();
  const win=env.makeWin();
  const mon=createHealthMonitor(win,{scope:'PRIVATE/user@host'});
  for(let i=0;i<10;i++)mon.record('os.home','input',14);
  mon.close();
  assert.equal(env.raw().includes('PRIVATE'),false,'unsafe scope string must never enter storage');
 }
 // Per-node isolation: alerting os.home/frame must not disturb workspace.canvas/frame.
 {
  const env=makeMultiWindowStorage();
  const win=env.makeWin();
  const mon=createHealthMonitor(win);
  for(let i=0;i<12;i++){
   mon.record('os.home','frame',12);
   mon.record('workspace.canvas','frame',12);
  }
  mon.record('os.home','frame',80);
  mon.record('os.home','frame',85);
  const snap=mon.snapshot();
  assert.equal(snap.rows.find(r=>r.node==='os.home').status,'alert');
  assert.equal(snap.rows.find(r=>r.node==='workspace.canvas').status,'steady');
  mon.close();
 }
 // Bounded outcomes & payload size <= 65536 bytes even under heavy recording.
 {
  const env=makeMultiWindowStorage();
  const win=env.makeWin();
  const mon=createHealthMonitor(win);
  const nodes=['os.home','hub.map','code.canvas','workspace.canvas','link.canvas','operations.canvas','settings.main','browser.surface','contacts.session','contacts.groups','eyra.pages','ui.entry','os.matrix','os.servers','os.matrix-library'];
  const kinds=['usage','bell','drag','navigation','controls','layout','dock','tool','connection'];
  for(const node of nodes){
   for(const kind of Object.keys(measures)){
    for(let i=0;i<10;i++)mon.record(node,kind,measures[kind].threshold*0.3);
   }
   for(const kind of kinds)mon.recordOutcome(node,kind,'ok');
  }
  mon.close();
  assert.ok(env.raw().length<=65536,`serialized storage (${env.raw().length}) must stay <= 65536 bytes`);
  const reloaded=createHealthMonitor(win);
  assert.equal(reloaded.snapshot().invalid,false,'reloaded store must never self-brick into invalid:true');
  reloaded.close();
 }
});

test('cross-window pause/resume covers all 4 timing paths and prevents outcome alert resurrection',t=>{
 let time=1_750_000_000_000;
 t.mock.method(Date,'now',()=>time);

 // Path A: Previously steady baseline -> cross-window pause/resume -> awaitingSample -> first calm sample returns steady.
 {
  const env=makeMultiWindowStorage();
  const winA=env.makeWin(),winB=env.makeWin();
  const monA=createHealthMonitor(winA,{outcomeSince:time}),monB=createHealthMonitor(winB,{outcomeSince:time});
  for(let i=0;i<10;i++){time+=10;monA.record('os.home','input',12);}
  assert.equal(forAgent(monA.snapshot(),time).state,'steady');
  time+=50;monB.setEnabled(false);
  time+=50;monB.setEnabled(true);
  const resumed=forAgent(monA.snapshot(),time);
  assert.equal(resumed.state,'learning','previously steady series must wait for a fresh sample on cross-window resume');
  assert.equal(monA.snapshot().rows[0].awaitingSample,true);
  assert.equal(monA.snapshot().rows[0].accepted,10,'trained baseline retained');
  time+=50;monA.record('os.home','input',12);
  const afterFirst=forAgent(monA.snapshot(),time);
  assert.equal(afterFirst.state,'steady','first fresh calm sample after resume restores steady');
  assert.equal(afterFirst.trained,1);
  assert.equal(monA.snapshot().rows[0].awaitingSample,undefined);
  monA.close();monB.close();
 }

 // Path B: Previously alerting -> pause/resume -> awaitingSample (never steady) -> fresh calm sample recovers.
 {
  const env=makeMultiWindowStorage();
  const winA=env.makeWin(),winB=env.makeWin();
  const monA=createHealthMonitor(winA,{outcomeSince:time}),monB=createHealthMonitor(winB,{outcomeSince:time});
  for(let i=0;i<10;i++){time+=10;monA.record('hub.map','input',10);}
  time+=10;monA.record('hub.map','input',350);
  assert.equal(forAgent(monA.snapshot(),time).state,'alert');
  time+=50;monB.setEnabled(false);
  time+=50;monB.setEnabled(true);
  assert.equal(forAgent(monA.snapshot(),time).state,'learning');
  assert.equal(monA.snapshot().rows[0].awaitingSample,true);
  time+=50;monA.record('hub.map','input',11);
  assert.equal(forAgent(monA.snapshot(),time).state,'steady');
  monA.close();monB.close();
 }

 // Path C: Resume -> first frame STILL anomalous (both non-critical watch and critical alert) surfaces immediately against retained baseline.
 for(const [badVal,wantState] of [[45,'watch'],[350,'alert']]){
  const env=makeMultiWindowStorage();
  const winA=env.makeWin(),winB=env.makeWin();
  const monA=createHealthMonitor(winA,{outcomeSince:time}),monB=createHealthMonitor(winB,{outcomeSince:time});
  for(let i=0;i<10;i++){time+=10;monA.record('os.home','input',10);}
  time+=50;monB.setEnabled(false);
  time+=50;monB.setEnabled(true);
  assert.equal(monA.snapshot().rows[0].awaitingSample,true);
  time+=50;monA.record('os.home','input',badVal);
  const afterBad=forAgent(monA.snapshot(),time);
  assert.equal(afterBad.state,wantState,`first anomalous frame (${badVal}ms) after resume must surface ${wantState}`);
  assert.equal(monA.snapshot().rows[0].awaitingSample,undefined);
  monA.close();monB.close();
 }

 // Path D: Pre-pause UI outcome failure (even same-millisecond, with or without outcomeSince,
 // and even when peer pauses without prior storage sync!) must NOT resurrect as active alert on pause/resume,
 // while preserving failed/failedAt history, and a NEW post-resume failure or recovery works immediately.
 for(const withSince of [true,false]){
  const env=makeMultiWindowStorage();
  const winA=env.makeWin(),winB=env.makeWin();
  const opts=withSince?{outcomeSince:time}:{};
  const monA=createHealthMonitor(winA,opts),monB=createHealthMonitor(winB,opts);
  monA.recordOutcome('code.canvas','drag','stuck');
  assert.equal(forAgent(monA.snapshot(),time).state,'alert');
  // Even with ZERO clock advance (same-millisecond pause/resume from another window!), old error must not resurrect!
  monB.setEnabled(false);
  monB.setEnabled(true);
  const resumedA=forAgent(monA.snapshot(),time);
  assert.notEqual(resumedA.state,'alert','pre-pause outcome failure must not resurrect as active alert after pause/resume');
  assert.equal(resumedA.alerts,0);
  assert.equal(resumedA.outcomes[0].status,'unknown','pre-pause failure is demoted to unknown pending re-confirmation');
  assert.equal(resumedA.outcomes[0].failed,'stuck','historical failed evidence remains preserved');
  assert.equal(resumedA.outcomes[0].failedAt,time,'historical failedAt timestamp remains preserved');
  // A fresh post-resume failure DOES alert immediately.
  time+=10;
  monA.recordOutcome('code.canvas','drag','stuck');
  const postResumeFail=forAgent(monA.snapshot(),time);
  assert.equal(postResumeFail.state,'alert');
  assert.equal(postResumeFail.alerts,1);
  // A fresh post-resume ok marks recovery while preserving failed history.
  time+=10;
  monA.recordOutcome('code.canvas','drag','ok');
  const recovered=forAgent(monA.snapshot(),time);
  assert.equal(recovered.alerts,0);
  assert.equal(recovered.outcomes[0].status,'ok');
  assert.equal(recovered.outcomes[0].failed,'stuck');
  monA.close();monB.close();
 }

 // Path E: Dropped intermediate storage event (window B pauses & resumes before window A ever sees pause)
 // still cannot resurrect window A's buffered pre-pause alert or outcome failure, while preserving A's trained baseline.
 {
  let raw=null;
  const makeSilentWin=()=>Object.assign(new EventTarget(),{
   localStorage:{getItem:()=>raw,setItem:(_,v)=>{raw=v;}},
  });
  const winA=makeSilentWin(),winB=makeSilentWin();
  const monA=createHealthMonitor(winA,{outcomeSince:time}),monB=createHealthMonitor(winB,{outcomeSince:time});
  for(let i=0;i<10;i++){time+=10;monA.record('os.home','input',12);}
  time+=10;monA.recordOutcome('code.canvas','drag','stuck');
  // Window B pauses and resumes WITHOUT firing storage events on Window A.
  time+=10;monB.setEnabled(false);
  time+=10;monB.setEnabled(true);
  // Now Window A finally gets a storage notification (only seeing the resumed state, missing pause!).
  winA.dispatchEvent(Object.assign(new Event('storage'),{key:'aieyra.health.baseline.v1'}));
  const viewA=forAgent(monA.snapshot(),time);
  assert.equal(viewA.alerts,0,'missed-pause storage sync cannot resurrect pre-pause failure');
  assert.equal(viewA.state,'learning','missed-pause storage sync marks retained series awaitingSample');
  assert.equal(monA.snapshot().rows[0].accepted,10,'trained baseline survives missed-pause sync');
  assert.equal(viewA.outcomes[0].failed,'stuck','historical failure preserved across missed-pause sync');
  monA.close();monB.close();
 }
});

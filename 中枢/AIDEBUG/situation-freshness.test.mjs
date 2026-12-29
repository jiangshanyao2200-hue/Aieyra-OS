import test from 'node:test';
import assert from 'node:assert/strict';
import {createHealthMonitor} from '../../核心/OS/Client/Desktop/ui/health-model.mjs';
import {setupRuntimeImmune} from '../../核心/OS/Client/Desktop/ui/runtime-immune.mjs';
import {forAgent,measurementSnapshot,momentDeck,describeMoment} from './situation.mjs';

function fixture(t){
 let time=1_750_000_000_000,raw=null;
 t.mock.method(Date,'now',()=>time);
 const win=Object.assign(new EventTarget(),{localStorage:{getItem:()=>raw,setItem:(_,s)=>{raw=s;}}});
 function start(){
  const monitor=createHealthMonitor(win,{outcomeSince:time});
  t.after(()=>monitor.close());
  return monitor;
 }
 return {start,advance(ms){time+=ms;}};
}

test('a fresh long task behind 127 retained series reaches both map and agent',t=>{
 const time=1_750_000_000_000;
 t.mock.method(Date,'now',()=>time);
 const series={};
 for(let i=0;i<127;i++)series['hub.map/busy@w'+i]={at:time-900001,samples:[95],last:95,total:1,status:'learning'};
 let raw=JSON.stringify({schema:1,enabled:true,series});
 const win=Object.assign(new EventTarget(),{localStorage:{getItem:()=>raw,setItem:(_,value)=>{raw=value;}}});
 const monitor=createHealthMonitor(win);
 t.after(()=>monitor.close());
 monitor.record('os.home','busy',500);
 const source=monitor.snapshot();
 assert.equal(source.rows.length,128);
 assert.equal(measurementSnapshot(source).summary.alerts,1);
 assert.equal(forAgent(source).signals[0].value,500);
 monitor.record('settings.main','busy',450);
 const buffered=monitor.snapshot();
 assert.equal(buffered.rows.length,129,'new local samples coexist with the last stored batch until flush');
 assert.equal(forAgent(buffered).alerts,2);
});

function longTasks(t){
 let time=1_750_000_000_000,perf=1000,callback,raw=null;
 t.mock.method(Date,'now',()=>time);
 class Observer{
  static supportedEntryTypes=['longtask'];
  constructor(cb){callback=cb;}
  observe(){}
  disconnect(){}
 }
 const document=Object.assign(new EventTarget(),{body:{dataset:{view:'home'}},hidden:false});
 const win=Object.assign(new EventTarget(),{document,PerformanceObserver:Observer,performance:{now:()=>perf},
  localStorage:{getItem:()=>raw,setItem:(_,value)=>{raw=value;}},requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{}});
 const app=setupRuntimeImmune({win});
 t.after(()=>app.close());
 function advance(ms){time+=ms;perf+=ms;}
 function task(duration,lag=0){
  const startTime=perf;
  advance(duration+lag);
  callback({getEntries:()=>[{startTime,duration}]});
 }
 return {app,advance,task};
}

test('a delayed long-task observation expires from task completion rather than callback delivery',t=>{
 const {app,advance,task}=longTasks(t);
 task(350,900000);
 assert.equal(app.snapshot().longFrames,0);
 assert.equal(forAgent(app.baseline.snapshot()).state,'waiting');
 task(350,899999);
 assert.equal(forAgent(app.baseline.snapshot()).state,'alert');
 advance(1);
 assert.equal(forAgent(app.baseline.snapshot()).state,'stale');
});

test('long-task warnings require consecutive heavy work and report the actual maximum in that run',t=>{
 const {app,advance,task}=longTasks(t);
 task(350);task(250);advance(900000);task(230);
 assert.equal(app.snapshot().recentAlerts.length,0,'idle time ends the previous run');
 task(250);task(95);task(240);
 assert.equal(app.snapshot().recentAlerts.length,0,'a normal observation ends the previous run');
 task(320);task(230);
 assert.equal(app.snapshot().recentAlerts.length,1);
 assert.match(app.snapshot().recentAlerts[0].detail,/320ms/);
});

test('a new renderer keeps its baseline but does not inherit a current alert or a clean bill of health',t=>{
 const f=fixture(t),first=f.start();
 for(let i=0;i<8;i++)first.record('os.home','input',12);
 first.record('hub.map','busy',480);
 first.recordOutcome('hub.map','connection','unreachable');
 assert.equal(forAgent(first.snapshot()).alerts,2);
 first.close();
 f.advance(500);
 const second=f.start(),before=second.snapshot(),view=measurementSnapshot(before);
 assert.equal(view.summary.state,'stale');
 assert.equal(view.summary.alerts,0);
 assert.deepEqual(view.summary.signals,[]);
 assert.equal(view.summary.stale,2);
 assert.equal(view.summary.outcomes[0].status,'stale');
 assert.equal(view.history.length,2);
 assert.equal(before.rows.find(r=>r.kind==='busy').status,'alert');
 second.record('os.home','input',11);
 const live=forAgent(second.snapshot());
 assert.equal(live.state,'steady');
 assert.equal(live.signals.length,1);
 assert.equal(live.signals[0].samples,9);
 assert.equal(live.signals[0].baseline,12);
 second.record('hub.map','busy',480);
 assert.equal(forAgent(second.snapshot()).alerts,1);
});

test('a trained series cannot report recovery on resume until a new observation arrives',t=>{
 const f=fixture(t),m=f.start();
 for(let i=0;i<8;i++)m.record('os.home','input',10);
 m.record('os.home','input',350);
 assert.equal(forAgent(m.snapshot()).state,'alert');
 m.setEnabled(false);
 assert.equal(forAgent(m.snapshot()).state,'paused');
 f.advance(100);
 m.setEnabled(true);
 const resumed=forAgent(m.snapshot());
 assert.equal(resumed.state,'learning');
 assert.equal(resumed.trained,0);
 assert.equal(resumed.signals[0].baseline,null);
 assert.doesNotMatch(describeMoment(momentDeck(resumed.signals,Date.now())[0],resumed.state).join(''),/差不多/);
 m.record('os.home','input',11);
 assert.equal(forAgent(m.snapshot()).state,'steady');
});

test('a retained baseline is distinct from current evidence while waiting for a fresh sample',()=>{
 const now=2_000_000;
 const base={node:'os.home',kind:'input',last:12,at:now-100,status:'steady',accepted:10,median:12,ceiling:32};
 const summary=fields=>forAgent({enabled:true,rows:[{...base,...fields}]},now);
 for(const row of [{awaitingSample:true},{last:350},{last:42}]){
  const view=summary(row);
  assert.equal(view.state,'learning');
  assert.equal(view.trained,0);
  assert.equal(view.signals[0].baseline,null);
 }
 assert.equal(summary({status:'alert',last:350}).state,'alert');
 assert.equal(summary({status:'stale',awaitingSample:true}).state,'stale');
 assert.equal(summary({at:now-900000,awaitingSample:true}).state,'stale');
 assert.equal(summary({awaitingSample:false}).state,'steady');
 assert.equal(summary({last:12,at:now}).trained,1);
});

test('newest sample wins within one series, other current risks survive, expiry and missing evidence stay explicit',()=>{
 const now=2_000_000,since=now-500;
 const row={node:'os.home',kind:'input',last:10,at:since,status:'steady',accepted:9,median:10};
 const older={...row,at:since-1,last:440,status:'alert'};
 const risk={...row,kind:'busy',last:400,at:now-20,status:'alert'};
 for(const rows of [[older,row,row,risk],[risk,row,older,row]]){
  const summary=measurementSnapshot({enabled:true,outcomeSince:since,rows},now).summary;
  assert.equal(summary.alerts,1);
  assert.equal(summary.series,2);
  assert.equal(summary.signals[0].kind,'busy');
  assert.equal(summary.signals[1].status,'steady');
 }
 assert.equal(forAgent(null,now).state,'unavailable');
 assert.equal(forAgent({enabled:true,rows:[]},now).state,'waiting');
 assert.equal(forAgent({enabled:true,rows:[row]},since+900000).state,'stale');
 assert.equal(forAgent({enabled:true,rows:[risk],outcomeSince:now+1},now).state,'alert');
});

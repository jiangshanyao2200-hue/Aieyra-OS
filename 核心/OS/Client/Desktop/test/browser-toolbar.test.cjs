'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createToolbarIdle,chromeInset}=require('../../../Program/official/browser/ui/browser-toolbar.js');
const {createPageActivity}=require('../../../Program/official/browser/service/browser-toolbar.cjs');

test('a 44px toolbar at 150% reserves 66 physical pixels, fractional motion still rounds up',()=>{
 assert.equal(chromeInset(44.000003814697266)*1.5,66);
 assert.equal(chromeInset(0.000003),0);
 assert.equal(chromeInset(17.015625),18);
});
function fixture(){
 let now=0,holds=false,folds=0;
 const timers=new Map();
 function schedule(fn,ms){timers.set(fn,now+ms);return fn;}
 const idle=createToolbarIdle({now:()=>now,schedule,cancel:id=>timers.delete(id),protectedNow:()=>holds,fold:()=>folds++});
 return {idle,timers,get folds(){return folds;},hold(v){holds=v;idle.check();},
  tick(ms,awake=true){now+=ms;if(awake)for(const [fn,time] of [...timers])if(time<=now){timers.delete(fn);fn();}}};
}
test('no timer until opened, one fold at 600000ms, old deadlines cannot close a new toolbar',()=>{
 const f=fixture();f.tick(700000);assert.equal(f.timers.size,0);
 f.idle.open();const [late]=f.timers.keys();f.tick(599999);assert.equal(f.folds,0);
 f.tick(1);assert.equal(f.folds,1);assert.equal(f.timers.size,0);
 f.idle.open();f.idle.close();f.idle.open();late();assert.equal(f.timers.size,1);
 f.tick(599999);assert.equal(f.folds,1);f.tick(1);assert.equal(f.folds,2);
});
test('page input at 599 seconds renews only its own deadline, no periodic work',()=>{
 const a=fixture(),b=fixture();a.idle.open();b.idle.open();
 a.tick(599000);for(let i=0;i<400;i++)a.idle.activity();
 assert.equal(a.timers.size,1);a.tick(1000);b.tick(600000);
 assert.equal(b.folds,1);assert.equal(a.folds,0);
 a.tick(598999);assert.equal(a.folds,0);a.tick(1);assert.equal(a.folds,1);
});
test('editing, composition, modal and drags defer expiry, resume checks wall clock',()=>{
 const f=fixture();f.idle.open();f.hold(true);f.tick(601000);
 assert.equal(f.folds,0);assert.equal(f.timers.size,0);
 f.idle.activity();f.hold(false);assert.equal(f.folds,0);
 f.tick(601000,false);f.idle.check();assert.equal(f.folds,1);
 f.idle.open();f.hold(true);f.tick(600000);f.hold(false);assert.equal(f.folds,2);
 f.idle.open();f.idle.close();f.idle.activity();f.tick(800000);assert.equal(f.folds,2);
});
test('page moves ignore jitter, coalesce bursts and keep the last timestamp without forwarding input',()=>{
 let t=2000,flush;const events=[];
 const activity=createPageActivity((...args)=>events.push(args),{now:()=>t,schedule:fn=>(flush=fn),cancel:()=>{flush=null;}});
 const move=x=>activity.input({type:'mouseMove',x,y:3});
 move(1);move(2);t+=5;move(15);t+=5;move(23);
 assert.deepEqual(events,[[2000]]);flush();assert.deepEqual(events,[[2000],[2010]]);
 activity.input({type:'keyDown',key:'not logged'});activity.input({type:'mouseWheel'});
 assert.deepEqual(events.slice(-2),[[2010],[2010]]);
 t+=10;move(30);activity.dispose();assert.equal(flush,null);
});

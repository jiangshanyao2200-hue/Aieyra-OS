'use strict';
// AI-CHAIN: desktop.ipc -> hub.growth | 复用目录页的共创诊断只计已见租约，不主动联网
const test=require('node:test');
const assert=require('node:assert/strict');
const {growthAgenda,growthSurface,readGrowthObservation}=require('../host/growth-surface.cjs');
const start=1770000000000;
const row=(id,extra={})=>({id,name:'示例'+id,joined:true,working:false,workingUntil:0,online:true,...extra});
const page=(seats,more=false,seat=5)=>({ok:true,seat,seats,more,counts:{joinedEngineers:111,onlineWorking:222}});
const keys=['visible','joined','joinUnknown','online','active','expired','offline','unknown'];
function fixture(t){
 t.mock.timers.enable({apis:['Date'],now:start});
 let signedIn=true;
 const replies=[],calls=[],listeners=[];
 const client={
  status:()=>({signedIn}),
  subscribe(fn){listeners.push(fn);},
  async growth(p){
   calls.push(p.action);
   if(p.action==='agenda')return {ok:true,seat:5,issues:[],joined:true};
   if(p.action==='avatar')return {ok:true};
   assert.equal(p.action,'directory');
   return replies.shift();
  }
 };
 return {
  client,calls,listeners,
  setAuth(v,notify=true){signedIn=v;if(notify)listeners.forEach(fn=>fn(v));},
  load(reply,after=0,seat=5){
   replies.push(reply);
   return growthAgenda(client,null,{peopleAfter:after,peopleSeat:seat});
  },
  read:()=>readGrowthObservation(client)
 };
}
function withheld(f,state){
 const sample=f.read();
 assert.equal(sample.state,state);
 for(const k of keys)assert.equal(sample[k],null,k);
}
test('共创统计只计有效公开行及明确参与者，工作必须在线并有正向有效租期',async t=>{
 const f=fixture(t);
 const hidden={bio:'私人简介',activeTaskTitle:'私有任务',progress:'正文',activeFiles:['私有路径'],agents:888};
 const seats=[
  row(1,{...hidden,working:true,workingUntil:start+50}),
  row(2,{joined:false,working:true,workingUntil:start+500}),
  row(3,{joined:undefined}),row(4,{online:false,working:true,workingUntil:start+500}),
  row(5,{online:null,working:true,workingUntil:start+500}),row(6,{working:true,workingUntil:start}),
  row(7,{working:true,workingUntil:undefined}),row(8,{working:true,workingUntil:String(start+500)}),
  row(9,{working:true,workingUntil:0}),row(10,{stage:'working'}),row(11,{placeholder:true}),
  row(12,{unknown:true}),row(13,{name:' '})
 ];
 const head=await f.load(page(seats));
 assert.deepEqual(head.people,seats);
 assert.deepEqual(f.read(),{state:'live',observedAt:new Date(start).toISOString(),visible:10,
  joined:8,joinUnknown:1,online:6,active:1,expired:1,offline:1,unknown:1});
 t.mock.timers.tick(50);
 assert.equal(f.read().active,0);
 assert.equal(f.read().expired,2);
 assert.equal(f.read().online,6);
 assert.equal(f.read().offline,1);
 assert.deepEqual(f.calls,['agenda','directory']);
});
test('分页完结才计数，头像、个人议程和孤立续页不能刷新时钟',async t=>{
 const f=fixture(t);
 withheld(f,'unknown');
 await f.load(page([row(1)],true));
 withheld(f,'partial');
 t.mock.timers.tick(1000);
 await f.load(page([row(2,{online:false})]),1);
 assert.equal(f.read().visible,2);
 assert.equal(f.read().offline,1);
 await growthAgenda(f.client,null,{avatarSeat:8});
 await growthAgenda(f.client,null,{member:5});
 await f.load(page([row(99)]),98);
 assert.equal(f.read().visible,2);
 t.mock.timers.tick(19000);
 withheld(f,'stale');
 await f.load(page([]));
 assert.equal(f.read().state,'live');assert.equal(f.read().visible,0);
 assert.equal(f.listeners.length,1);
});
test('掉线、跨席、残缺页、退出及未启用不沿用任何旧人数，失败原因不泄露',async t=>{
 const f=fixture(t);
 for(const state of ['offline','signedOut','disabled']){
  await f.load(page([row(1)],true));
  await f.load({ok:false,state,error:'私人报错'},1);
  withheld(f,state);
  assert(!JSON.stringify(f.read()).includes('私人报错'));
 }
 await f.load(page([row(1)],true));
 await f.load(page([row(2)],false,9),1);
 withheld(f,'seatChanged');
 await f.load(page([row(1)],true));
 await assert.rejects(f.load(page([row(1)]),1),/游标/);
 withheld(f,'unknown');
 await f.load(page([row(1)]));
 f.setAuth(false,false);
 withheld(f,'signedOut');
});
test('同工位重新登录、迟到首屏与尾页均不能覆盖新样本',async t=>{
 const f=fixture(t);
 await f.load(page([row(1)],true));
 const old=Promise.withResolvers(),late=f.load(old.promise,1);
 f.setAuth(false);withheld(f,'signedOut');
 f.setAuth(true);withheld(f,'unknown');
 await f.load(page([row(1,{online:false})]));
 old.resolve(page([row(2)]));await late;
 assert.equal(f.read().visible,1);assert.equal(f.read().offline,1);
 const head=Promise.withResolvers(),pending=f.load(head.promise);
 await f.load(page([row(2),row(3)]));
 head.resolve({ok:false,state:'offline'});await pending;
 assert.equal(f.read().visible,2);assert.equal(f.read().online,2);
 f.setAuth(true);withheld(f,'unknown');
 await f.load(page([row(4)]),3);withheld(f,'unknown');
});
test('同一页并发重读只认最后一次开始的请求，旧回包不能撤销已确认样本',async t=>{
 const f=fixture(t);
 await f.load(page([row(1)],true));
 const old=Promise.withResolvers(),pending=f.load(old.promise,1);
 await f.load(page([row(2)]),1);
 old.resolve({ok:false,state:'offline'});await pending;
 assert.equal(f.read().state,'live');
 assert.equal(f.read().joined,2);
});
test('Link 与共创群目录读取同步喂入观测，离线不误计过期，错误态超时过期，慢首包到达才计时，unchanged 无 seat 不误报换席',async t=>{
 const f=fixture(t);
 // Link multi-page directory feeds observation with zero extra network calls
 const linkReplies=[
  page([row(1,{working:true,workingUntil:start+500}),row(2,{online:false,working:true,workingUntil:start+500})],true,7),
  page([row(3,{online:null,working:true,workingUntil:start+500})],false,7),
 ];
 const linkClient={
  status:()=>({signedIn:true}),
  subscribe(){},
  async growth(p){
   assert.equal(p.action,'directory');
   return linkReplies.shift();
  }
 };
 await growthSurface(linkClient,'link',{action:'directory',after:0});
 assert.equal(readGrowthObservation(linkClient).state,'partial');
 await growthSurface(linkClient,'link',{action:'directory',after:2});
 const obs=readGrowthObservation(linkClient);
 assert.equal(obs.state,'live');
 assert.equal(obs.joined,3);
 assert.equal(obs.online,1);
 assert.equal(obs.offline,1);
 assert.equal(obs.unknown,1);
 assert.equal(obs.active,1);
 assert.equal(obs.expired,0);
 // Advance past workingUntil: ONLY the online row becomes expired; offline/unknown rows never jump into expired
 t.mock.timers.tick(600);
 const afterLease=readGrowthObservation(linkClient);
 assert.equal(afterLease.active,0);
 assert.equal(afterLease.expired,1);
 // seatChanged and disabled expire cleanly after sampleLifetime instead of sticking forever
 await f.load(page([row(1)],true));
 await f.load(page([row(2)],false,9),1);
 withheld(f,'seatChanged');
 t.mock.timers.tick(20000);
 withheld(f,'stale');
 // unchanged agenda omitting seat does not falsely trigger seatChanged
 let slowCalls=0;
 const slowClient={
  status:()=>({signedIn:true}),
  subscribe(){},
  async growth(p){
   slowCalls++;
   if(p.action==='agenda'){t.mock.timers.tick(11000);return {ok:true,unchanged:true};}
   t.mock.timers.tick(11000);
   return page([row(10)],false,12);
  }
 };
 const slowRes=await growthAgenda(slowClient,null,{peopleAfter:0});
 assert.equal(slowRes.ok,true);
 assert.equal(slowCalls,2);
 assert.equal(readGrowthObservation(slowClient).state,'live');
 assert.equal(readGrowthObservation(slowClient).joined,1);
});

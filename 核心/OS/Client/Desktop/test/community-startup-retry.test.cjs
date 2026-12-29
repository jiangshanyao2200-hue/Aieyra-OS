'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createCommunityClient}=require('../host/community.cjs');
const {readGrowthObservation}=require('../host/growth-surface.cjs');
const {account}=require('../../../Contracts/official-services.json');
const flush=()=>new Promise(resolve=>setImmediate(resolve));

function fixture(t,steps){
 const origin='https://cloud.invalid',timers=new Map(),calls=[],starts=[];
 let now=100000,user='A',id=0;
 const clock={
  setTimeout(fn,wait){const key=++id;timers.set(key,{fn,at:now+wait});return key;},
  clearTimeout(key){timers.delete(key);}
 };
 async function advance(ms){
  now+=ms;
  for(const [key,timer] of timers)if(timer.at<=now){timers.delete(key);timer.fn();}
  await flush();
 }
 function outcome(step){
  if(step==='down')throw new TypeError('fetch failed');
  if(step==='invalid')return Response.json({});
  if(typeof step==='number')return Response.json({error:'offline'},{status:step,headers:step===429?{'retry-after':'120'}:{}});
 }
 const session={fetch:async()=>{
  if(steps[0]?.stage==='authorization')return outcome(steps.shift().reply);
  return Response.json({callbackUrl:origin+'/auth/desktop-callback?state=f&code=c'});
 }};
 const start=()=>Response.json({flow:'f',authorizationUrl:account+'/aieyra/os/authorize?flow=f'});
 const client=createCommunityClient({origin,now:()=>now,timers:clock,fetchImpl:async(url,{signal})=>{
  const path=new URL(url).pathname;
  calls.push(path);
  if(path==='/api/v1/auth/start'){
   starts.push(now);
   const step=steps.shift();
   if(step==='stall')return new Promise((_,reject)=>signal.addEventListener('abort',()=>reject(Error('cancelled')),{once:true}));
   return outcome(step)||start();
  }
  if(path==='/api/v1/auth/exchange'){
   if(steps[0]?.stage==='exchange')return outcome(steps.shift().reply);
   return Response.json({user:{id:user},accessToken:'x'.repeat(43),expiresAt:now+600000,growth:1});
  }
  if(path==='/api/v1/auth/logout')return Response.json({ok:true});
  throw Error('unexpected request '+path);
 }});
 t.after(()=>client.close());
 return {client,advance,timers,starts,calls,connect:(who=user)=>{user=who;return client.connect({id:who},session);}};
}

test('cold exchange self-heals with no view, observation or replayed writes',async t=>{
 const f=fixture(t,['down',503,'ok']);
 await assert.rejects(f.connect());
 for(let i=0;i<65;i++)assert.equal(readGrowthObservation(f.client).state,'offline');
 await assert.rejects(f.client.growth({action:'discuss',request:'no-replay'}));
 assert.equal(f.starts.length,1);
 await f.advance(1999);assert.equal(f.starts.length,1);
 await f.advance(1);assert.equal(f.starts.length,2);
 await f.advance(3999);assert.equal(f.starts.length,2);
 await f.advance(1);assert.equal(f.client.growthState(),'live');
 assert.deepEqual(f.starts,[100000,102000,106000]);assert.equal(f.timers.size,0);
 assert.ok(f.calls.every(p=>p.startsWith('/api/v1/auth/')));
});

test('initial Retry-After applies to background, foreground and explicit refresh',async t=>{
 const f=fixture(t,[429,'ok']);
 await assert.rejects(f.connect(),{status:429});
 await f.advance(100);
 await f.client.growth({action:'availability'});
 await assert.rejects(f.connect());
 await f.advance(119899);assert.equal(f.starts.length,1);
 await f.advance(1);assert.equal(f.starts.length,2);assert.equal(f.client.growthState(),'live');
});

test('an early timer tick neither ignores the deadline nor drops recovery',async t=>{
 const f=fixture(t,['down','ok']);
 await assert.rejects(f.connect());
 await f.advance(1999);
 const [key,timer]=[...f.timers][0];
 f.timers.delete(key);timer.fn();await flush();
 assert.equal(f.starts.length,1);
 await f.advance(1);assert.equal(f.client.growthState(),'live');
});

test('a long outage keeps one bounded timer and recovers without an open view',async t=>{
 const f=fixture(t,['down',502,504,520,'down','down','down','ok']);
 await assert.rejects(f.connect());
 for(const ms of [2000,4000,8000,16000,32000,60000,60000]){
  assert.equal(f.client.connectionState().blocked,false);
  assert.equal(f.client.connectionState().retry_ms,ms);
  assert.equal(f.timers.size,1);
  await f.advance(ms);
 }
 assert.equal(f.starts.length,8);assert.equal(f.timers.size,0);
 assert.equal(f.client.growthState(),'live');assert.equal(f.calls.filter(p=>p.endsWith('exchange')).length,1);
});

test('a renewal interrupted during a gateway outage resumes without a second poll',async t=>{
 const f=fixture(t,['ok','ok',{stage:'authorization',reply:524},'ok']);
 await f.connect();await f.advance(600001);
 await f.client.growth({action:'availability'});await flush();
 assert.equal(f.client.connectionState().blocked,false);
 assert.equal(f.timers.size,1);
 await f.advance(2000);
 assert.equal(f.client.growthState(),'live');assert.equal(f.starts.length,3);
});

test('a slow read gets a full second budget with a fresh proof, a signed write is never retried',async t=>{
 const budgets=[],calls=[];
 t.mock.method(AbortSignal,'timeout',ms=>{budgets.push(ms);return new AbortController().signal;});
 const origin='https://cloud.invalid';
 const client=createCommunityClient({origin,fetchImpl:async(url,init)=>{
  if(url.endsWith('/start'))return Response.json({flow:'f',authorizationUrl:account+'/aieyra/os/authorize?flow=f'});
  if(url.endsWith('/exchange'))return Response.json({user:{id:'A'},accessToken:'x'.repeat(43),expiresAt:Date.now()+600000,growth:1});
  calls.push([new URL(url).pathname,init.headers['x-os-nonce'],budgets.at(-1)]);
  if(calls.length===2)return Response.json({ok:true,seat:7});
  throw Error('net::ERR_TIMED_OUT');
 }});
 t.after(()=>client.close());
 await client.connect({id:'A'},{fetch:async()=>Response.json({callbackUrl:origin+'/auth/desktop-callback?state=f&code=c'})});
 assert.equal((await client.growth({action:'agenda',seq:1})).seat,7);
 assert.ok(calls[1][2]>=15000);assert.notEqual(calls[0][1],calls[1][1]);
 await assert.rejects(client.growth({action:'join',seat:7,joined:true}),{code:'cloud_unavailable'});
 assert.deepEqual(calls.map(c=>c[0].split('/').at(-1)),['sync','sync','apply']);
 assert.equal(client.growthState(),'live');
});

test('rejected and malformed authorization never auto-retry on clock or growth reads',async t=>{
 for(const steps of [[401],[403],['ok',{stage:'authorization',reply:403}],['ok',{stage:'exchange',reply:401}],['invalid']]){
  const f=fixture(t,steps);
  await assert.rejects(f.connect());await f.advance(120000);
  await f.client.growth({action:'availability'});await flush();
  assert.equal(f.starts.length,1);assert.equal(f.timers.size,0);
 }
});

test('logout, close and account switch retire pending retries',async t=>{
 for(const op of ['logout','close','switch']){
  const f=fixture(t,['down','ok']);
  await assert.rejects(f.connect());assert.equal(f.timers.size,1);
  if(op==='switch')await f.connect('B');else await f.client[op]();
  assert.equal(f.timers.size,0);await f.advance(120000);
  assert.equal(f.starts.length,op==='switch'?2:1);
  assert.equal(f.client.status().user?.id,op==='switch'?'B':undefined);
 }
});

test('concurrent reads and refresh join one recovery; closing aborts it',async t=>{
 const f=fixture(t,['down','stall']);
 await assert.rejects(f.connect());await f.advance(2000);
 const pending=f.connect();
 await Promise.all(Array.from({length:10},()=>f.client.growth({action:'availability'})));
 assert.equal(f.starts.length,2);f.client.close();
 let settled=false;
 const checked=assert.rejects(pending,{code:'cloud_cancelled'}).then(()=>settled=true);
 await flush();
 assert.equal(settled,true,'shutdown must cancel the exchange before its own timeout');
 await checked;assert.equal(f.timers.size,0);
});

test('transport failure and HTTP 429 in the second or third exchange step use the same cooldown',async t=>{
 for(const stage of ['authorization','exchange']){
  for(const reply of ['down',429]){
   const f=fixture(t,['ok',{stage,reply},'ok']);
   await assert.rejects(f.connect());
   await f.advance(reply===429?119999:1999);assert.equal(f.starts.length,1);
   await f.advance(1);assert.equal(f.client.growthState(),'live',stage+' '+reply);
   assert.equal(f.starts.length,2);assert.equal(f.timers.size,0);
  }
 }
});


test('the OS can stay signed in through an authorization gateway timeout, without leaking account data',async t=>{
 const f=fixture(t,['ok',{stage:'authorization',reply:504},'ok']);
 const {growthSurface}=require('../host/growth-surface.cjs');
 await assert.rejects(f.connect(),{status:504});
 assert.deepEqual(f.client.connectionState(),{stage:'authorize',http:504,reason:'cloud_http',retry_ms:2000,blocked:false});
 for(const [surface,action] of [['contacts','room'],['hub','agenda']]){
  const state=await growthSurface(f.client,surface,{action});
  assert.deepEqual(state,{ok:false,state:'offline',connectionNotice:'账号已登录，共创响应超时，将自动重试',retryMs:2000});
 }
 assert.equal(f.starts.length,1);
 await f.advance(2000);
 assert.equal(f.client.growthState(),'live');
 assert.deepEqual(f.client.connectionState(),{stage:'connected'});
 await f.client.logout();
 assert.deepEqual(f.client.connectionState(),{stage:'none'});
 assert.deepEqual(await growthSurface(f.client,'contacts',{action:'room'}),{ok:false,state:'signedOut'});
});

test('failed start and exchange retain only sanitized stage and backoff diagnostics',async t=>{
 for(const [stage,steps] of [['start',['down']],['exchange',['ok',{stage:'exchange',reply:502}]]]){
  const f=fixture(t,steps);
  await assert.rejects(f.connect());
  const reason=f.client.connectionState();
  assert.equal(reason.stage,stage);assert.equal(reason.retry_ms,2000);
  assert.deepEqual(Object.keys(reason).sort(),['blocked','http','reason','retry_ms','stage']);
 }
});

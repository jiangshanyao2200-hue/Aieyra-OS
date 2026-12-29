'use strict';
// AI-CHAIN: desktop.ipc -> contacts.groups | Same-window and detached room reads across a cloud outage. | contacts
const test=require('node:test'),assert=require('node:assert/strict');
const {createCommunityClient}=require('../host/community.cjs');
const {createContactsRoom}=require('../host/contacts-room.cjs');
const {growthAgenda}=require('../host/growth-surface.cjs');
const {account}=require('../../../Contracts/official-services.json');

async function fixture(t){
 const origin='https://cloud.invalid',calls=[];
 let time=1000000,user,mode='offline';
 const client=createCommunityClient({origin,now:()=>time,fetchImpl:async(url,init)=>{
  const route=new URL(url).pathname;
  if(route==='/api/v1/auth/start')return Response.json({flow:'f',authorizationUrl:account+'/aieyra/os/authorize?flow=f'});
  if(route==='/api/v1/auth/exchange')return Response.json({user:{id:user},accessToken:'x'.repeat(43),expiresAt:time+600000,growth:1});
  if(route==='/api/v1/auth/logout')return Response.json({ok:true});
  const payload=JSON.parse(init.body);
  calls.push(payload);
  if(typeof mode==='function')return mode(payload);
  if(mode==='offline')throw Error('simulated offline');
  if(mode==='invalid')return new Response('not json');
  if(typeof mode==='number')return Response.json({error:'denied'},{status:mode});
  return Response.json({ok:true,seat:7,user,issues:[{id:9}],messages:[]});
 }});
 const login=async id=>{
  user=id;
  await client.connect({id},{fetch:async()=>Response.json({callbackUrl:origin+'/auth/desktop-callback?state=f&code=c'})});
 };
 t.after(()=>client.close());
 await login('test-a');
 return {client,calls,login,room:createContactsRoom(client),read:p=>growthAgenda(client,null,p),tick:ms=>{time+=ms},set:v=>{mode=v}};
}
const offline=v=>{
 assert.equal(v.ok,false);
 assert.equal(v.code,'cloud_unavailable');assert.equal(v.state,'offline');assert.ok(v.error);
};
test('16 identical room polls keep the first offline warning and do not re-fetch during cooldown',async t=>{
 const f=await fixture(t),poll=()=>f.room({action:'room',last:5});
 for(let i=0;i<16;i++)offline(await poll());
 t.diagnostic('16 polls · requests '+f.calls.length);
 assert.equal(f.calls.length,1);
 f.tick(999);offline(await poll());assert.equal(f.calls.length,1);
 f.tick(1);offline(await poll());assert.equal(f.calls.length,2);
 f.set('online');f.tick(1999);offline(await poll());assert.equal(f.calls.length,2);
 f.tick(1);assert.equal((await poll()).ok,true);
 assert.equal((await poll()).ok,true);assert.equal(f.calls.length,4);
 f.set('offline');offline(await poll());f.tick(1000);offline(await poll());assert.equal(f.calls.length,6);
});
test('4s agenda cadence backs off during long outages and recovers without background retries',async t=>{
 const f=await fixture(t),poll=()=>f.read({seq:9,validUntil:5000000});
 for(let i=0;i<16;i++){offline(await poll());f.tick(4000)}
 t.diagnostic('16 agenda polls at 4s · requests '+f.calls.length);
 assert.ok(f.calls.length<10);
 f.tick(30000);f.set('online');assert.equal((await poll()).ok,true);
});
test('concurrent reads share only exact requests and return independent objects',async t=>{
 const f=await fixture(t);f.set('online');
 const [a,b]=await Promise.all([f.read({seq:1}),f.read({seq:1})]);
 assert.equal(f.calls.length,1);
 a.issues[0].id=99;assert.equal(b.issues[0].id,9);
 await Promise.all([f.read({seq:2}),f.read({seq:3})]);
 assert.equal(f.calls.length,3);
});
test('manual refresh, review preflight, page change, writes and abort never rely on an offline poll',async t=>{
 const f=await fixture(t),poll=()=>f.room({action:'room',last:0});
 offline(await poll());offline(await f.read({seq:2,issue:9}));f.set('online');
 assert.equal((await f.room({action:'room'})).ok,true);
 assert.equal((await f.read({issue:9})).ok,true);
 assert.equal((await f.room({action:'room',last:1})).ok,true);
 f.set('offline');
 for(let i=0;i<2;i++)await assert.rejects(f.client.growth({action:'discuss',request:'same'}),{code:'cloud_unavailable'});
 assert.equal(f.calls.filter(p=>p.action==='discuss').length,2);
 offline(await poll());
 await assert.rejects(f.client.growth({action:'room',last:0},AbortSignal.abort()),{code:'cloud_cancelled'});
 f.set('online');assert.equal((await f.client.growth({action:'discuss',request:'same'})).ok,true);
 assert.equal((await poll()).ok,true);
});
test('HTTP status and invalid JSON propagate immediately and 401 revokes credentials',async t=>{
 const f=await fixture(t);
 for(const status of [502,429,'invalid',401]){
  f.set(status);
  await assert.rejects(f.read({seq:8}),status==='invalid'?{code:'cloud_response_invalid'}:{code:'cloud_http',status});
 }
 assert.equal(f.client.status().signedIn,false);
});
test('old credentials and returned errors cannot poison a replacement account or a new poll',async t=>{
 const f=await fixture(t),poll=()=>f.read({seq:12});
 let reject;
 f.set(()=>new Promise((_,r)=>{reject=r}));
 const stale=assert.rejects(poll(),{code:'cloud_cancelled'});
 await f.login('test-b');f.set('online');
 assert.equal((await poll()).user,'test-b');
 await stale;
 reject(Error('old network'));
 f.set('offline');const first=await poll();offline(first);first.error='edited';
 const second=await poll();offline(second);assert.notEqual(second.error,first.error);
 await f.login('test-c');f.set('online');assert.equal((await poll()).user,'test-c');
});
test('contacts initial room last:0 accepts immediate manual retry and still joins two windows in flight',async t=>{
 const f=await fixture(t),poll=()=>f.room({action:'room',last:0});
 offline(await poll());f.set('online');
 const [first,second]=await Promise.all([poll(),poll()]);
 assert.equal(first.ok,true);assert.equal(second.ok,true);
 assert.equal(first.draftSession,second.draftSession);
 assert.equal(f.calls.length,2);
});
test('full sync after an outage releases the old agenda cooldown for the next revision check',async t=>{
 const f=await fixture(t),poll=()=>f.read({seq:17});
 offline(await poll());f.set('online');
 assert.equal((await f.read({})).ok,true);
 assert.equal((await poll()).ok,true);
});
test('directory cursor and concurrent stale failures cannot reset a newer suppression window',async t=>{
 const f=await fixture(t),poll=after=>f.client.growth({action:'directory',after});
 offline(await poll(0));offline(await poll(0));assert.equal(f.calls.length,1);
 f.set('online');assert.equal((await poll(40)).ok,true);
 let reject;
 f.set(()=>new Promise((_,r)=>{reject=r}));
 const old=f.read({seq:100});f.set('offline');
 offline(await f.read({seq:101}));reject(Error('old network'));offline(await old);
 const attempts=f.calls.length;
 offline(await f.read({seq:101}));assert.equal(f.calls.length,attempts);
});

test('community signed routes reject dot-segment traversal and empty/slash identifiers before signing',async t=>{
 const origin='https://cloud.invalid',seen=[];
 let time=1000000;
 const client=createCommunityClient({origin,now:()=>time,fetchImpl:async(url,init)=>{
  const u=new URL(url);
  if(u.pathname==='/api/v1/auth/start')return Response.json({flow:'f',authorizationUrl:account+'/aieyra/os/authorize?flow=f'});
  if(u.pathname==='/api/v1/auth/exchange')return Response.json({user:{id:'u1'},accessToken:'y'.repeat(43),expiresAt:time+600000,growth:1});
  if(u.pathname==='/api/v1/auth/logout')return Response.json({ok:true});
  seen.push({method:init.method,pathname:u.pathname});
  return Response.json({ok:true});
 }});
 t.after(()=>client.close());
 await client.connect({id:'u1'},{fetch:async()=>Response.json({callbackUrl:origin+'/auth/desktop-callback?state=f&code=c'})});
 for(const bad of [
  {action:'reply_withdraw',id:'topic-1',reply_id:'..',request_id:'r1'},
  {action:'reply_withdraw',id:'topic-1',reply_id:'.',request_id:'r2'},
  {action:'reply_withdraw',id:'..',reply_id:'rep-1',request_id:'r3'},
  {action:'center_withdraw',id:'..',request_id:'r4'},
  {action:'withdraw',id:'..'},
  {action:'read',id:'a/b'},
  {action:'receipt',request_id:''},
  {action:'topic_read',id:undefined},
 ]){
  await assert.rejects(()=>client.call(bad),/无效/);
 }
 assert.equal(seen.length,0,'traversal or malformed IDs must never reach fetchImpl or Ed25519 signing');
 assert.equal((await client.call({action:'reply_withdraw',id:'topic-1',reply_id:'rep-1',request_id:'r-ok'})).ok,true);
 assert.deepEqual(seen,[{method:'POST',pathname:'/api/v1/matrix/topics/topic-1/replies/rep-1/withdraw'}]);
});

test('concurrent 401 on expiring token does not abort an in-flight same-account connect() refresh',async t=>{
 const origin='https://cloud.invalid';
 let time=1000000,tokenSeq=0,releaseAuth,authAborted=false;
 const authEntered=new Promise(r=>{releaseAuth=r;});
 let finishAuth;
 const authGate=new Promise(r=>{finishAuth=r;});
 const client=createCommunityClient({origin,now:()=>time,fetchImpl:async url=>{
  const route=new URL(url).pathname;
  if(route==='/api/v1/auth/start')return Response.json({flow:'f'+tokenSeq,authorizationUrl:account+'/aieyra/os/authorize?flow=f'+tokenSeq});
  if(route==='/api/v1/auth/exchange')return Response.json({user:{id:'u1'},accessToken:String(++tokenSeq).padStart(43,'z'),expiresAt:time+600000,growth:1});
  if(route==='/api/v1/auth/logout')return Response.json({ok:true});
  if(route==='/api/v1/community')return Response.json({error:'expired'},{status:401});
  return Response.json({ok:true});
 }});
 t.after(()=>client.close());
 let authStep=0;
 const accountSession={fetch:async(_url,init)=>{
  authStep++;
  if(authStep===1)return Response.json({callbackUrl:origin+'/auth/desktop-callback?state=f0&code=c1'});
  init.signal.addEventListener('abort',()=>{authAborted=true;});
  releaseAuth();
  await authGate;
  if(init.signal.aborted)throw Error('aborted');
  return Response.json({callbackUrl:origin+'/auth/desktop-callback?state=f1&code=c2'});
 }};
 await client.connect({id:'u1'},accountSession);
 const refresh=client.connect({id:'u1'},accountSession,true);
 await authEntered;
 await assert.rejects(()=>client.call({action:'list'}),{status:401});
 assert.equal(authAborted,false,'401 on old credential must not abort same-account desktopAuthorization');
 finishAuth();
 const refreshed=await refresh;
 assert.equal(refreshed.signedIn,true);
 assert.equal(client.status().signedIn,true);
});

test('coalesced themeRequest isolates single-caller abort and aborts network only when all waiters cancel',async t=>{
 const origin='https://cloud.invalid';
 let fetches=0,fetchAborted=false,finishFetch;
 const gate=new Promise(r=>{finishFetch=r;});
 const client=createCommunityClient({origin,fetchImpl:async(_url,init)=>{
  fetches++;
  init.signal.addEventListener('abort',()=>{fetchAborted=true;});
  await gate;
  if(init.signal.aborted)throw Error('aborted');
  return Response.json({items:[{id:'t1'}]});
 }});
 t.after(()=>client.close());
 const ac1=new AbortController(),ac2=new AbortController();
 const p1=client.themeRequest({action:'list',category:'background',signal:ac1.signal});
 const p2=client.themeRequest({action:'list',category:'background',signal:ac2.signal});
 await new Promise(r=>setImmediate(r));
 assert.equal(fetches,1);
 ac1.abort();
 await assert.rejects(p1,{code:'cloud_cancelled'});
 assert.equal(fetchAborted,false,'cancelling one waiter must keep coalesced request alive for peer waiter');
 finishFetch();
 const res2=await p2;
 assert.deepEqual(res2,{items:[{id:'t1'}]});

 // Counterexample: when all waiters abort, the underlying request aborts too.
 let fetch2Aborted=false;
 const ac3=new AbortController(),ac4=new AbortController();
 const client2=createCommunityClient({origin,fetchImpl:async(_url,init)=>new Promise((_,rej)=>{
  init.signal.addEventListener('abort',()=>{fetch2Aborted=true;rej(Error('aborted'));});
 })});
 t.after(()=>client2.close());
 const q1=client2.themeRequest({action:'list',category:'ui',signal:ac3.signal});
 const q2=client2.themeRequest({action:'list',category:'ui',signal:ac4.signal});
 await new Promise(r=>setImmediate(r));
 ac3.abort();
 await assert.rejects(q1,{code:'cloud_cancelled'});
 assert.equal(fetch2Aborted,false);
 ac4.abort();
 await assert.rejects(q2,{code:'cloud_cancelled'});
 assert.equal(fetch2Aborted,true);
});

test('Link, hub and contacts recover one verified binding after cloud expiry without replaying a write',async t=>{
 const f=await fixture(t),client=f.client;
 const {growthSurface,readGrowthObservation}=require('../host/growth-surface.cjs');
 f.set('online');f.tick(600001);
 assert.equal(client.status().signedIn,false);
 assert.equal(readGrowthObservation(client).state,'offline');
 await assert.rejects(client.growth({action:'discuss',request:'never-repeat'}),/请先登录/);
 let renewals=0;
 client.subscribe(signed=>{if(signed)renewals++;});
 const views=await Promise.all([growthSurface(client,'link',{action:'agenda'}),f.read({seq:0}),f.room({action:'room'})]);
 assert.deepEqual(views.map(v=>v.state),['offline','offline','offline']);
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(renewals,1);
 assert.equal((await growthSurface(client,'link',{action:'agenda'})).ok,true);
 assert.equal((await f.read({seq:0})).ok,true);
 assert.equal((await f.room({action:'room'})).ok,true);
 assert(!f.calls.some(p=>p.action==='discuss'));
 await client.logout();
 assert.equal((await f.read({seq:1})).state,'signedOut');
 assert.equal(readGrowthObservation(client).state,'signedOut');
 assert.equal(renewals,1);
});
test('a rejected cloud session reports an outage and rate-limits the next exchange until the OS signs out',async t=>{
 const f=await fixture(t);f.set(401);
 const poll=()=>f.client.growth({action:'agenda'});
 await assert.rejects(poll(),{status:401});
 assert.equal(f.client.growthState(),'offline');
 assert.equal((await poll()).state,'offline');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.client.status().signedIn,true);
 await assert.rejects(poll(),{status:401});
 for(let i=0;i<10;i++)assert.equal((await poll()).state,'offline');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(f.client.status().signedIn,false);
 f.tick(2001);f.set('online');
 assert.equal((await poll()).state,'offline');
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal((await poll()).ok,true);
 await f.client.logout();
 assert.equal((await poll()).state,'signedOut');
});

test('a disconnected room, agenda or directory gets one shared read recovery',async t=>{
 const f=await fixture(t);
 for(const p of [{action:'room',last:0},{action:'directory',after:0},{action:'agenda',seq:4}]){
  let n=0;
  f.set(()=>{
   if(!n++)throw Object.assign(Error('socket closed'),{cause:{code:'ECONNRESET'}});
   return Response.json({ok:true,seat:7,people:[],messages:[]});
  });
  const results=await Promise.all(Array.from({length:8},()=>f.client.growth(p)));
  assert.equal(n,2);assert.ok(results.every(row=>row.ok&&row.seat===7));
 }
});
test('recovery stops after one retry and never repeats a write or a server response',async t=>{
 const f=await fixture(t);
 const timeout=()=>{throw new DOMException('deadline','TimeoutError');};
 f.set(timeout);
 assert.equal((await f.client.growth({action:'agenda'})).state,'offline');
 assert.equal(f.calls.length,2);
 for(const action of ['discuss','feedback','profile']){
  const before=f.calls.length;
  await assert.rejects(f.client.growth({action}),{code:'cloud_unavailable'});
  assert.equal(f.calls.length,before+1);
 }
 for(const status of [429,502,504]){
  f.set(status);const before=f.calls.length;
  await assert.rejects(f.client.growth({action:'room',last:0}),{status});
  assert.equal(f.calls.length,before+1);
 }
});
test('a cancelled read or an expired identity cannot start the second attempt',async t=>{
 const f=await fixture(t),stop=new AbortController();
 f.set(()=>{stop.abort();throw Object.assign(Error(),{code:'ECONNRESET'});});
 await assert.rejects(f.client.growth({action:'room',last:0},stop.signal),{code:'cloud_cancelled'});
 assert.equal(f.calls.length,1);
 f.set(()=>{f.tick(700000);throw new DOMException('deadline','TimeoutError');});
 assert.equal((await f.client.growth({action:'directory',after:0})).state,'offline');
 assert.equal(f.calls.length,2);
});

'use strict';
// AI-CHAIN: desktop.ipc -> hub.map | Desktop exchange and growth reads under an unresponsive transport.
const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {createCommunityClient}=require('../host/community.cjs');
const {account}=require('../../../Contracts/official-services.json');
const origin='https://cloud.invalid',flush=()=>new Promise(resolve=>setImmediate(resolve));
const stall=()=>new Promise(()=>{});
function partial(finish=stall,status=200){
 return {ok:status===200,status,body:{
  async *[Symbol.asyncIterator](){yield Buffer.from('{"ok":');await finish();yield Buffer.from('true}');},
  cancel:stall
 }};
}
function fixture(t){
 const calls=[],deadlines=[],timers=new Map(),routes={},keys=crypto.generateKeyPairSync('ed25519');
 let time=100000,user='one';
 // Only the transport deadline is advanced by expire(). Retry timers use
 // the client's existing injectable clock, with no sockets or real delays.
 t.mock.method(AbortSignal,'timeout',ms=>{
  const controller=new AbortController();
  deadlines.push({controller,ms});
  return controller.signal;
 });
 async function expire(ms){
  await flush();
  const deadline=deadlines.at(-1);
  assert.equal(deadline.ms,ms);
  deadline.controller.abort(new DOMException('deadline','TimeoutError'));
 }
 async function advance(ms){
  time+=ms;
  for(const [fn,at] of timers)if(at<=time){timers.delete(fn);fn();}
  await flush();
 }
 function handle(route,init){
  calls.push({route,body:init.body&&JSON.parse(init.body),headers:init.headers});
  if(routes[route])return routes[route]();
  if(route==='start')return Response.json({flow:'f',authorizationUrl:account+'/aieyra/os/authorize?flow=f'});
  if(route==='authorize')return Response.json({callbackUrl:origin+'/auth/desktop-callback?state=f&code=c'});
  if(route==='exchange')return Response.json({user:{id:user},accessToken:'x'.repeat(43),expiresAt:time+600000,growth:1});
  return Response.json({ok:true,user});
 }
 const session={fetch:(_url,init)=>handle('authorize',init)};
 const client=createCommunityClient({origin,now:()=>time,installationKey:()=>keys,
  timers:{setTimeout(fn,ms){timers.set(fn,time+ms);return fn;},clearTimeout(fn){timers.delete(fn);}},
  fetchImpl:(url,init)=>handle(new URL(url).pathname.split('/').at(-1),init)
 });
 t.after(()=>client.close());
 return {client,routes,timers,expire,advance,requests:route=>calls.filter(row=>row.route===route),
  connect:(id=user)=>{user=id;return client.connect({id},session);}};
}

test('a stuck authorization body releases all waiters and starts one bounded recovery',async t=>{
 const f=fixture(t);
 f.routes.authorize=()=>partial();
 const checked=Promise.all([f.connect(),f.connect()].map(p=>assert.rejects(p,{code:'cloud_unavailable'})));
 await f.expire(20000);
 await checked;
 assert.deepEqual(f.client.connectionState(),{stage:'authorize',http:null,reason:'cloud_unavailable',retry_ms:2000,blocked:false});
 assert.equal(f.timers.size,1);
 delete f.routes.authorize;
 await f.advance(1999);assert.equal(f.requests('start').length,1);
 await f.advance(1);assert.equal(f.client.growthState(),'live');
 assert.equal(f.requests('start').length,2);assert.equal(f.requests('exchange').length,1);
});
test('broken authorization streams and a stuck json() recover, malformed callbacks stay blocked',async t=>{
 const f=fixture(t);
 f.routes.authorize=()=>partial(()=>{throw new TypeError('stream interrupted');});
 await assert.rejects(f.connect(),{code:'cloud_unavailable'});
 f.routes.authorize=()=>({ok:true,json:stall});
 await f.advance(2000);await f.expire(20000);await flush();
 assert.equal(f.client.connectionState().retry_ms,4000);
 f.routes.authorize=()=>Response.json({callbackUrl:origin+'/auth/desktop-callback?state=wrong&code=c'});
 await f.advance(4000);
 assert.equal(f.client.connectionState().blocked,true);
 assert.equal(f.timers.size,0);assert.equal(f.requests('exchange').length,0);
});
test('switching accounts cancels a hung exchange without waiting on the old transport',async t=>{
 const f=fixture(t);
 f.routes.exchange=stall;
 const old=assert.rejects(f.connect(),{code:'cloud_cancelled'});
 await flush();assert.equal(f.requests('exchange').length,1);
 delete f.routes.exchange;
 await f.connect('two');await old;
 assert.equal(f.client.status().user.id,'two');assert.equal(f.timers.size,0);
});
test('refused renewal stops polling until an explicit refresh even if body cancellation stalls',async t=>{
 const f=fixture(t);
 await f.connect();await f.advance(600001);
 f.routes.authorize=()=>partial(stall,403);
 const poll=()=>f.client.growth({action:'agenda'});
 await poll();await flush();
 assert.deepEqual(f.client.connectionState(),{stage:'authorize',http:403,reason:'cloud_http',retry_ms:0,blocked:true});
 await f.advance(60000);await poll();await flush();
 assert.equal(f.requests('start').length,2);
 delete f.routes.authorize;
 await f.connect();assert.equal((await poll()).ok,true);
});
test('a shared agenda retries one stuck body with a fresh proof, never a refusal',async t=>{
 const f=fixture(t);
 await f.connect();
 f.routes.sync=()=>partial();
 const poll=()=>f.client.growth({action:'agenda',seq:2});
 const both=Promise.all([poll(),poll()]);
 delete f.routes.sync;
 await f.expire(10000);
 assert.ok((await both).every(row=>row.ok));
 const sync=f.requests('sync');
 assert.equal(sync.length,2);assert.notEqual(sync[0].headers['x-os-nonce'],sync[1].headers['x-os-nonce']);
 f.routes.sync=()=>partial(stall,403);
 const denied=assert.rejects(poll(),{status:403,code:'cloud_http'});
 await f.expire(10000);await denied;
 assert.equal(f.requests('sync').length,3);
});
test('an interrupted read recovers once, an interrupted submission never replays',async t=>{
 const f=fixture(t);
 await f.connect();
 const broken=()=>partial(()=>{throw Error('disconnected');});
 f.routes.sync=()=>{delete f.routes.sync;return broken();};
 assert.equal((await f.client.growth({action:'directory',after:0})).ok,true);
 assert.equal(f.requests('sync').length,2);
 f.routes.apply=broken;
 await assert.rejects(f.client.growth({action:'submit'}),{code:'cloud_unavailable'});
 f.routes.apply=stall;
 const checked=assert.rejects(f.client.growth({action:'link_agenda'}),{code:'cloud_unavailable'});
 await f.expire(20000);await checked;
 assert.deepEqual(f.requests('apply').map(row=>row.body.action),['submit','link_agenda']);
 assert.equal(f.timers.size,0);
});
test('a timed-out installation binding waits for the next explicit read with its original signing key',async t=>{
 const f=fixture(t);
 await f.connect();
 f.routes.sync=stall;
 const read=()=>f.client.growth({action:'binding'});
 const pending=read();await f.expire(20000);
 assert.equal((await pending).state,'offline');assert.equal(f.requests('sync').length,1);
 delete f.routes.sync;
 assert.equal((await read()).ok,true);
 const [first,next]=f.requests('sync');
 assert.ok(next.body.installation.signature);
 assert.equal(first.body.installation.publicKey,next.body.installation.publicKey);
 assert.notEqual(first.headers['x-os-nonce'],next.headers['x-os-nonce']);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createOrderFeed,deliveryView,workspaceOperation} from './order-telemetry.mjs';

const now=1_850_000_000_000,changed=now-30_000;
const packet=(stage='saved',at=changed,projectId='p',id='canvas-a')=>({
 projectId,jobs:[{id,started:changed-90_000,changed:at,state:'completed'}],
 delivery:{id,changed:at,stage,iris:true}
});
async function summary(value){
 let orders;
 const feed=createOrderFeed(async()=>value,v=>{orders=v;});
 await feed.start();
 feed.stop();
 return orders;
}

test('only contiguous read-back evidence counts and a missing reopen is not a failure',async()=>{
 const steps=['receipt','canvas','original','reopened'];
 for(const [stage,count,failed] of [
  ['receipt',1],['unplaced',1],['snapshot',1,'canvas'],['mismatch',1,'canvas'],
  ['original',2,'original'],['saved',3],['reopened',4]
 ]){
  const value=packet(stage);
  value.delivery.otherVersion=true;
  const orders=await summary(value);
  const result=workspaceOperation(orders,now);
  assert.deepEqual(result,{scenario:'workspace.delivery',startedAt:changed,at:now,
   observed:steps.slice(0,count),...(failed?{failed}:{})},stage);
  result.observed.length=0;
  assert.equal(workspaceOperation(orders,now).observed.length,count);
  assert.equal(deliveryView(orders).stage,stage);
 }
 for(const stage of ['recycled','detached']){
  const orders=await summary(packet(stage));
  assert.equal(workspaceOperation(orders,now),null);
  assert.equal(deliveryView(orders).tone,'quiet');
 }
});

test('receipt change time bounds the observation even after a reread',async()=>{
 const orders=await summary(packet('saved',now-899_999));
 assert.equal(workspaceOperation(orders,now).startedAt,now-899_999);
 assert.equal(workspaceOperation(orders,now+1),null);
 assert.equal(workspaceOperation(await summary(packet('saved',now-900_001)),now),null);
 for(const invalid of [0,-1,NaN,1.5,now+1,Number.MAX_SAFE_INTEGER+1]){
  assert.equal(workspaceOperation(await summary(packet('saved',invalid)),now),null);
 }
 for(const invalid of [0,NaN,1.5,Infinity])assert.equal(workspaceOperation(orders,invalid),null);
 const legacy=packet();
 legacy.jobs[0].started=changed;
 delete legacy.jobs[0].changed;
 const old=await summary(legacy);
 assert.equal(deliveryView(old).stage,'saved');
 assert.equal(workspaceOperation(old,now),null);
});

test('proof stays private to the actual feed result and cannot be created by display fallback',async()=>{
 const value=packet();
 Object.assign(value.delivery,{prompt:'private',file:'local',projectId:'p'});
 const orders=await summary(value);
 assert.deepEqual(orders,{state:'已完成',waiting:0,active:0,delivery:{stage:'saved',iris:true,otherVersion:false}});
 assert.deepEqual(Reflect.ownKeys(orders),['state','waiting','active','delivery']);
 assert.equal(workspaceOperation(orders,now).startedAt,changed);
 for(const copy of [null,undefined,{...orders},JSON.parse(JSON.stringify(orders))]){
  assert.equal(workspaceOperation(copy,now),null);
 }
 orders.delivery.stage='reopened';
 assert.equal(workspaceOperation(orders,now),null);
 const only=packet();delete only.delivery;
 const pending=await summary(only);
 assert.equal(deliveryView(pending).stage,'receipt');
 assert.equal(workspaceOperation(pending,now),null);
});

test('reject cross-project, cross-order, changed-time, duplicate and unfinished evidence',async()=>{
 for(const change of [
  v=>v.delivery.projectId='other',v=>v.jobs[0].projectId='other',
  v=>v.delivery.id='canvas-b',v=>v.delivery.changed++,v=>v.delivery.stage='invalid',
  v=>v.jobs[0].id=v.delivery.id=['canvas-a'],
  v=>v.jobs.push({...v.jobs[0]}),v=>v.jobs[0].state='running',v=>v.jobs[0].state='failed',
  v=>v.jobs.push({...v.jobs[0],id:'canvas-b',state:'running'}),
  v=>v.jobs.push({...v.jobs[0],id:'canvas-b',changed:now})
 ]){
  const value=packet('reopened');change(value);
  assert.equal(workspaceOperation(await summary(value),now),null,String(change));
 }
});

test('verification requires the matching completed row, even with unchanged public labels',async()=>{
 let value=packet(),orders;
 const feed=createOrderFeed(async()=>value,v=>{orders=v;});
 await feed.start();
 assert.equal(workspaceOperation(orders,now).startedAt,changed);
 value={...packet(),jobs:packet('saved',changed,'p','canvas-b').jobs};
 await feed.verify('p');
 assert.equal(workspaceOperation(orders,now),null);
 value=packet();
 await feed.verify('p');
 assert.equal(workspaceOperation(orders,now+1000).startedAt,changed);
 value=packet('reopened',changed,'q');
 await feed.verify('p');
 assert.equal(workspaceOperation(orders,now),null);
 feed.stop();
});

test('a late project read cannot certify a replacement with the same order id and timestamp',async()=>{
 let orders;
 const pending=[];
 const feed=createOrderFeed(()=>new Promise(resolve=>pending.push(resolve)),v=>{orders=v;});
 const first=feed.start();
 pending.shift()(packet('saved'));await first;
 const previous=feed.verify('p'),next=feed.start();
 pending.pop()(packet('original',changed,'q'));await next;
 pending.shift()(packet('reopened'));await previous;
 assert.deepEqual(workspaceOperation(orders,now),{scenario:'workspace.delivery',startedAt:changed,
  at:now,observed:['receipt','canvas'],failed:'original'});
 feed.stop();
});

test('a live completion waits for its own read-back while an older read is still in flight',async()=>{
 let orders;
 const pending=[];
 const feed=createOrderFeed(()=>new Promise(resolve=>pending.push(resolve)),v=>{orders=v;});
 const open=feed.start();
 pending.shift()(packet('saved'));await open;
 const reading=feed.verify('p');
 const next=packet('saved',changed+1000,'p','canvas-b');
 feed.event({projectId:'p',job:next.jobs[0]});
 assert.equal(workspaceOperation(orders,now),null);
 pending.shift()(packet('reopened'));await Promise.resolve();
 assert.equal(workspaceOperation(orders,now),null);
 pending.shift()(next);await reading;
 assert.deepEqual(workspaceOperation(orders,now),{scenario:'workspace.delivery',startedAt:changed+1000,
  at:now,observed:['receipt','canvas','original']});
 const reopening=feed.verify('p');
 pending.shift()(packet('reopened',changed+1000,'p','canvas-b'));await reopening;
 assert.deepEqual(workspaceOperation(orders,now+50),{scenario:'workspace.delivery',startedAt:changed+1000,
  at:now+50,observed:['receipt','canvas','original','reopened']});
 feed.stop();
});

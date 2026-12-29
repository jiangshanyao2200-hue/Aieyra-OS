import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {createOrderFeed,deliveryView,orderBadge} from './order-telemetry.mjs';

test('newer statuses and active project win even if a previous disk snapshot returns last',async()=>{
 const callbacks=[],changes=[];
 const feed=createOrderFeed(()=>new Promise(r=>callbacks.push(r)),(...a)=>changes.push(a));
 const emit=(projectId,n,state,changed)=>feed.event({projectId,job:{id:'canvas-'+n,state,changed}});
 const old=feed.start();
 emit('p',0,'failed',21);
 const next=feed.start();
 emit('q',1,'completed',9);
 callbacks.pop()({projectId:'q',jobs:[{id:'canvas-1',state:'running',changed:8}]});await next;
 // The queued completion also triggers one read-back on the new project.
 // Resume the first request explicitly so the test cannot consume that read.
 assert.equal(callbacks.length,2);
 callbacks.shift()({projectId:'p',jobs:[{id:'canvas-1',state:'unknown',changed:5}]});await old;
 callbacks.shift()({projectId:'q',jobs:[{id:'canvas-1',state:'completed',changed:9}]});await Promise.resolve();
 const last=()=>changes.at(-1)[0];
 assert.equal(last().state,'已完成');
 const n=changes.length;
 emit('p',1,'failed',13);emit('q',1,'unknown',8);emit('q',1,'running',9);
 feed.event({projectId:'q',job:{projectId:'p',id:'canvas-1',state:'unknown',changed:13}});
 assert.equal(changes.length,n);
 emit('q',3,'prepared',11);emit('q',4,'unknown',6);
 assert.deepEqual(last(),{state:'等待核对',waiting:1,active:1});
 for(let i=10;i<301;i++)emit('q',i,'completed',i);
 assert.equal(last().waiting,1);
 emit('q',4,'completed',305);
 assert.equal(last().state,'进行中');
 emit('q',3,'failed',312);
 assert.equal(last().state,'失败');assert.equal(last().failedAt,312);
 assert.equal(changes.at(-1)[1],true);
 feed.stop();
 emit('q',3,'completed',313);
 assert.equal(last().state,'失败');
});
test('late data after leaving stays hidden and failed reads never claim completion',async()=>{
 let ready,shown=0;
 const feed=createOrderFeed(()=>new Promise(resolve=>{ready=resolve;}),()=>shown++);
 const task=feed.start();
 feed.stop();
 ready({projectId:'s',jobs:[{id:'canvas-1',state:'completed'}]});
 await task;
 assert.equal(shown,1);
 const states=[];
 const failed=createOrderFeed(async()=>{throw Error('not ready');},r=>states.push(r));
 await failed.start();assert.equal(states.at(-1).state,'记录待核验');
});

test('service completion and canvas delivery are separate, a late proof cannot cross a project or order',async()=>{
 const seen=[],pending=[],feed=createOrderFeed(()=>new Promise(r=>pending.push(r)),v=>seen.push(v));
 const packet=(projectId,id,changed,stage)=>({projectId,jobs:[{id,state:'completed',changed}],
    delivery:{id,changed,stage,iris:true,prompt:'private'}});
 const open=feed.start();
 pending.shift()(packet('a','canvas-1',5,'unplaced'));await open;
 assert.equal(deliveryView(seen.at(-1)).stage,'unplaced');
 const verifying=feed.verify('a');void feed.verify('a');
 assert.equal(pending.length,1);
 pending.shift()(packet('a','canvas-1',5,'saved'));await Promise.resolve();
 pending.shift()(packet('a','canvas-1',5,'reopened'));await verifying;
 assert.equal(deliveryView(seen.at(-1)).stage,'reopened');
 const old=feed.verify('a');
 const change=feed.start();pending.pop()(packet('b','canvas-2',8,'original'));await change;
 pending.shift()(packet('a','canvas-1',5,'saved'));await old;
 assert.equal(deliveryView(seen.at(-1)).stage,'original');
 const wrong=feed.verify('b');pending.shift()(packet('b','canvas-1',8,'saved'));await wrong;
 assert.equal(deliveryView(seen.at(-1)).stage,'receipt');
 assert(!JSON.stringify(seen).match(/canvas-|private/));
 feed.stop();
});

test('a completed service only shows a green check after canvas and original are verified',()=>{
 for(const stage of ['receipt','unplaced','unrecognized',undefined])assert.equal(orderBadge({state:'已完成',delivery:{stage}}),'等待核对');
 for(const stage of ['original','mismatch','snapshot'])assert.equal(orderBadge({state:'已完成',delivery:{stage}}),'验图异常');
 for(const stage of ['detached','recycled'])assert.equal(orderBadge({state:'已完成',delivery:{stage}}),'已移出');
 for(const stage of ['saved','reopened'])assert.equal(orderBadge({state:'已完成',delivery:{stage}}),'已完成');
 for(const state of ['已取消','进行中','失败','等待核对',''])assert.equal(orderBadge({state,delivery:{stage:'saved'}}),state);
});

test('transient read failure during verify preserves verified delivery proof while a real mismatch still updates it',async()=>{
 const seen=[];
 let failNext=false,nextPacket={projectId:'a',jobs:[{id:'canvas-1',state:'completed',started:10,changed:100}],delivery:{id:'canvas-1',changed:100,stage:'saved'}};
 const feed=createOrderFeed(async()=>{
  if(failNext){failNext=false;throw Error('transient disconnect');}
  return nextPacket;
 },v=>seen.push(v));
 await feed.start();
 assert.equal(deliveryView(seen.at(-1)).stage,'saved');
 assert.equal(orderBadge(seen.at(-1)),'已完成');
 // Brief disconnect during verify must NOT wipe already-verified delivery proof!
 failNext=true;
 await feed.verify('a');
 assert.equal(deliveryView(seen.at(-1)).stage,'saved','transient verify read failure must not erase verified delivery proof');
 assert.equal(orderBadge(seen.at(-1)),'已完成');
 // Counterexample: an actual readable snapshot proving original corruption DOES downgrade immediately.
 nextPacket={projectId:'a',jobs:[{id:'canvas-1',state:'completed',started:10,changed:100}],delivery:{id:'canvas-1',changed:100,stage:'original'}};
 await feed.verify('a');
 assert.equal(deliveryView(seen.at(-1)).stage,'original');
 assert.equal(orderBadge(seen.at(-1)),'验图异常');
 feed.stop();
});

test('late old receipt or retried running event cannot regress a terminal order or clobber a newer order on timestamp tie',async()=>{
 const seen=[];
 const packet={projectId:'p',jobs:[{id:'canvas-2',state:'completed',started:20,changed:100}],delivery:{id:'canvas-2',changed:100,stage:'saved'}};
 const feed=createOrderFeed(async()=>packet,v=>seen.push(v));
 await feed.start();
 assert.equal(deliveryView(seen.at(-1)).stage,'saved');
 // 1. Late/retried running or unknown receipt with skew/newer changed timestamp must NOT regress completed canvas-2.
 feed.event({projectId:'p',job:{id:'canvas-2',state:'running',started:20,changed:105}});
 feed.event({projectId:'p',job:{id:'canvas-2',state:'unknown',started:20,changed:106}});
 feed.event({projectId:'p',job:{id:'canvas-2',state:'failed',started:20,changed:107}});
 assert.equal(seen.at(-1).state,'已完成');
 assert.equal(seen.at(-1).active,0);
 assert.equal(seen.at(-1).waiting,0);
 assert.equal(deliveryView(seen.at(-1)).stage,'saved');
 // 2. Late older order canvas-1 tying on changed=100 (smaller started=10) must NOT clobber canvas-2 (started=20).
 feed.event({projectId:'p',job:{id:'canvas-1',state:'failed',started:10,changed:100}});
 assert.equal(seen.at(-1).state,'已完成');
 assert.equal(deliveryView(seen.at(-1)).stage,'saved');
 // 3. Counterexample: genuinely newer order canvas-3 (started=30, changed=100) DOES supersede canvas-2.
 feed.event({projectId:'p',job:{id:'canvas-3',state:'failed',started:30,changed:100}});
 assert.equal(seen.at(-1).state,'失败');
 assert.equal(seen.at(-1).failedAt,100);
 feed.stop();
});

test('live completion without private output still verifies delivery and blocked start recovers on verify',async()=>{
 const seen=[];
 let failFirst=true;
 const feed=createOrderFeed(async()=>{
  if(failFirst){failFirst=false;throw Error('temporary offline');}
  return {
   projectId:'p',
   jobs:[{id:'canvas-9',state:'completed',started:40,changed:50}],
   delivery:{id:'canvas-9',changed:50,stage:'saved'},
  };
 },v=>seen.push(v));
 await feed.start();
 assert.equal(seen.at(-1).state,'记录待核验');
 // Recovery via verify() after transient start() failure:
 await feed.verify('p');
 assert.equal(seen.at(-1).state,'已完成');
 assert.equal(deliveryView(seen.at(-1)).stage,'saved');

 // Live completion event carrying only public summary fields (no output field) triggers coalesced verify:
 let reads=0;
 const liveSeen=[];
 const liveFeed=createOrderFeed(async()=>{
  reads++;
  if(reads===1)return {projectId:'p',jobs:[{id:'canvas-9',state:'running',started:40,changed:45}]};
  return {projectId:'p',jobs:[{id:'canvas-9',state:'completed',started:40,changed:50}],delivery:{id:'canvas-9',changed:50,stage:'saved'}};
 },v=>liveSeen.push(v));
 await liveFeed.start();
 assert.equal(liveSeen.at(-1).state,'进行中');
 liveFeed.event({projectId:'p',job:{id:'canvas-9',state:'completed',started:40,changed:50}});
 await new Promise(r=>setTimeout(r,10));
 assert.equal(reads,2,'live completion without private output must still trigger delivery verification');
 assert.equal(deliveryView(liveSeen.at(-1)).stage,'saved');
 liveFeed.stop();
 feed.stop();
});

test('real orders.cjs activity() matches newest completed order and delivery proof deterministically on timestamp tie',async t=>{
 const req=createRequire(import.meta.url);
 const {createCanvasOrders}=req('../../核心/OS/Program/workspace/orders.cjs');
 const {writeOrder}=req('../../核心/OS/Program/workspace/order-records.cjs');
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'hub-order-tie-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 const ordersDir=path.join(dir,'orders');
 await fs.mkdir(ordersDir,{recursive:true});
 const base={
  projectId:'proj-tie',
  owner:{project_id:'proj-tie',actor_id:'artist-default',region_id:'artist-default',session_id:'sess-1'},
  model:{profile_id:'p1',model_id:'m1',config_revision:1},
  artifactId:'art-1',coord:'A1',prompt:'p',state:'completed',changed:1000,
 };
 // Two completed orders tying on changed=1000: canvas-a started later (500) than canvas-b (200),
 // while alphabetical order puts canvas-a before canvas-b. Both newest and last must pick canvas-a.
 await writeOrder(path.join(ordersDir,'canvas-a.json'),{...base,id:'canvas-a',started:500,output:{sha256:'a'.repeat(64)}});
 await writeOrder(path.join(ordersDir,'canvas-b.json'),{...base,id:'canvas-b',started:200,output:{sha256:'b'.repeat(64)}});
 const store={
  catalog:async()=>({current:'proj-tie'}),
  project:async()=>dir,
  serial:fn=>fn(),
  inspectDelivery:async job=>({stage:'saved',iris:false,checkedId:job.id}),
 };
 const orders=createCanvasOrders({store,imageCall:async()=>({})});
 const act=await orders.activity();
 assert.equal(act.projectId,'proj-tie');
 assert.equal(act.delivery?.id,'canvas-a');
 assert.equal(act.delivery?.stage,'saved');
 const feedSeen=[];
 const feed=createOrderFeed(async()=>act,v=>feedSeen.push(v));
 await feed.start();
 assert.equal(deliveryView(feedSeen.at(-1)).stage,'saved');
 assert.equal(orderBadge(feedSeen.at(-1)),'已完成');
 feed.stop();
});

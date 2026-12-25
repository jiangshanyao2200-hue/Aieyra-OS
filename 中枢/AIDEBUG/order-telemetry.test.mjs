import test from 'node:test';
import assert from 'node:assert/strict';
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

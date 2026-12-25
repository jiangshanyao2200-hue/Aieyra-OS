'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {pointer,trajectory,safeKey,scrollSteps}=require('../../../Program/official/browser/service/browser-actions.cjs');
const start={x:11,y:9},target={x:441,y:272},end={x:508,y:272};
function fixture(){
 const events=[],releases=[],waits=[];
 const host={start,guard(){},verify(){},delay(ms){waits.push(ms);},release(){releases.push(true);},send(e){events.push(e);}};
 return {host,events,releases,waits};
}
test('projected approach has bounded duration, ease, exact endpoints and straight drags',()=>{
 for(const point of [start,target,{x:3840,y:2160}]){
  const frames=trajectory(start,point);
  assert.deepEqual(frames,trajectory(start,point));
  assert.deepEqual(frames.at(-1),point);
  assert(frames.length<=12);
  assert(frames.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
 }
 assert(trajectory(target,end,true).every(p=>p.y===target.y));
});
test('every double-click has the matching press and release count and repeats the hit test',async()=>{
 const {events,host,releases}=fixture();
 let verified=0;host.verify=()=>verified++;
 await pointer('double_click',target,null,host);
 const moves=events.filter(e=>e.type==='mouseMoved');
 assert(moves.length>2);
 assert.deepEqual(moves.at(-1),{type:'mouseMoved',...target,buttons:0});
 assert.deepEqual(events.slice(-4).map(e=>[e.buttons,e.clickCount]),[[1,1],[0,1],[1,2],[0,2]]);
 assert.equal(verified,2);assert.equal(releases.length,0);
});
test('hover disclosure and a user interruption never cause another click',async()=>{
 const {events,host,releases}=fixture();
 host.verify=()=>{throw Error('obscured');};
 await assert.rejects(pointer('click',target,null,host),/obscured/);
 assert(events.every(e=>e.type==='mouseMoved'));
 events.length=0;host.verify=()=>{};
 host.guard=()=>{if(events.at(-1)?.buttons===1)throw Error('taken over');};
 await assert.rejects(pointer('drag',target,end,host),/taken over/);
 assert.equal(events.at(-1).type,'mousePressed');
 assert.equal(releases.length,1);
});
test('drag holds one button and releases exactly on the target',async()=>{
 const {events,host}=fixture();await pointer('drag',target,end,host);
 const held=events.filter(e=>e.type==='mouseMoved'&&e.buttons===1);
 assert(held.length>=6);
 assert.deepEqual(events.at(-1),{type:'mouseReleased',...end,button:'left',buttons:0,clickCount:1});
});
test('an ambiguous drag is rejected before sending any mouse event',async()=>{
 const {events,host}=fixture();
 await assert.rejects(pointer('drag',target,{...target,x:target.x+3},host),/unsafe_drag/);
 assert.deepEqual(events,[]);
});
test('scroll interpolation is exact, bounded and honours reduced motion',()=>{
 for(const y of [7,301,-301,10000]){
  const steps=scrollSteps(49,y,false);
  assert(steps.length<=10);
  assert.deepEqual(steps.reduce(([x,y],[u,v])=>[x+u,y+v],[0,0]),[49,y]);
  assert.deepEqual(scrollSteps(49,y,true),[[49,y]]);
 }
});
test('editing keys do not drive system shortcuts or clipboard transfers',()=>{
 for(const [key,modifiers] of [['v',2],['c',2],['x',2],['r',2],['l',4],['ArrowLeft',1]])
  assert.throws(()=>safeKey({key,modifiers}),/editing/);
 assert.equal(safeKey({key:'ArrowLeft',modifiers:2}).key,'ArrowLeft');
});

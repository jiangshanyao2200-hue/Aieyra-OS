import test from 'node:test';
import assert from 'node:assert/strict';
import {cancelGesture,gesture} from '../Program/workspace/gesture.mjs';

for(const reason of ['Escape','blur','pointercancel','lostpointercapture','hidden','pointerup']){
 test('a captured drag ends once and respects '+reason,()=>{
  const win=new EventTarget(),doc={defaultView:win},node=new EventTarget();
  let captured=false;
  Object.assign(node,{ownerDocument:doc,hasPointerCapture:()=>captured,
    setPointerCapture:()=>{captured=true;},releasePointerCapture:()=>{captured=false;}});
  const log=[],mouse=(type,id=7)=>node.dispatchEvent(Object.assign(new Event(type),{pointerId:id,clientX:14,clientY:17}));
  gesture({currentTarget:node,pointerId:7,clientX:10,clientY:10,button:0},{
    start:()=>log.push('start'),move:d=>log.push(d),cancel:()=>log.push('cancel'),end:()=>log.push('end')
  });
  mouse('pointermove',9);mouse('pointermove');mouse('pointerup',8);
  assert(captured);
  if(reason==='Escape'){
    const key=ime=>win.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key:reason,isComposing:ime}));
    assert(key(true));assert(captured);assert(!key(false));
  }else if(reason==='blur')win.dispatchEvent(new Event(reason));
  else if(reason==='hidden')cancelGesture(doc);
  else mouse(reason);
  assert(!captured);
  mouse('pointerup');cancelGesture(doc);
  assert.deepEqual(log,['start',{x:4,y:7},reason==='pointerup'?'end':'cancel']);
  win.dispatchEvent(new Event('pointerdown'));
 });
}

test('connection handle distinguishes release, hold and cancel with no delayed cut',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const win=new EventTarget(),doc={defaultView:win};
 function press({move=0,delay=0,cancel=false,pointer=5,late=false}={}){
  const calls=[],node=new EventTarget();
  Object.assign(node,{ownerDocument:doc,setPointerCapture(){},hasPointerCapture:()=>false});
  gesture({currentTarget:node,pointerId:pointer,clientX:20,clientY:20,button:0,timeStamp:10},
   {holdMs:240,start:()=>calls.push('start'),move:()=>calls.push('drag'),cancel:()=>calls.push('cancel'),
    end:()=>calls.push('end'),tap:()=>calls.push('tap')});
  if(!late)t.mock.timers.tick(delay);
  function dispatch(type){
   const e=Object.assign(new Event(type,{cancelable:true}),{pointerId:pointer,clientX:20+move,clientY:20});
   Object.defineProperty(e,'timeStamp',{value:10+delay});return node.dispatchEvent(e);
  }
  if(move)dispatch('pointermove');
  if(cancel)cancelGesture(doc);
  dispatch('pointerup');
  t.mock.timers.tick(270);
  if(dispatch('click'))calls.push('click');
  t.mock.timers.tick(300);
  return calls;
 }
 assert.deepEqual(press({delay:120,move:2}),['tap','click']);
 assert.deepEqual(press({delay:240}),['start','cancel']);
 assert.deepEqual(press({delay:750,move:1}),['start','cancel']);
 assert.deepEqual(press({delay:600,late:true}),['cancel']);
 assert.deepEqual(press({delay:600,move:20}),['start','drag','end']);
 assert.deepEqual(press({delay:30,move:8}),['start','drag','end']);
 assert.deepEqual(press({delay:90,cancel:true}),['cancel']);
});

// AI-CHAIN: ui.halo -> ui.entry | Idle is driven by user and visibility events, without a polling loop. | eyra | eyra.workflow
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHaloRest} from '../Halo/runtime/idle.mjs';

test('one quiet deadline, no reactivation on a duplicate frame, clear after leaving',()=>{
 const dataset={},events=new Map(),clock=new Map();
 let id=0;
 const doc={hidden:false,body:{dataset,hasAttribute:()=>!!dataset.haloRest,removeAttribute:()=>delete dataset.haloRest},
  addEventListener:(k,fn)=>events.set(k,fn),removeEventListener:(k,fn)=>{if(events.get(k)===fn)events.delete(k);},
  defaultView:{setTimeout(fn,ms){assert.equal(ms,7200);clock.set(++id,fn);return id;},clearTimeout:i=>clock.delete(i)}
 };
 const fire=()=>{assert.equal(clock.size,1);const fn=clock.get(id);clock.delete(id);fn();};
 const rest=createHaloRest(doc);
 rest.visibility();rest.visibility();assert.equal(id,1);
 rest.wake();assert.equal(id,2);fire();assert.equal(dataset.haloRest,'true');
 rest.visibility();assert.equal(clock.size,0);
 const element={contains:()=>false};
 events.get('pointerover')({type:'pointerover',target:{closest:()=>element}});
 assert.equal(dataset.haloRest,undefined);assert.equal(clock.size,1);
 doc.hidden=true;rest.visibility();rest.wake();assert.equal(clock.size,0);
 doc.hidden=false;dataset.visible='false';rest.visibility();assert.equal(clock.size,0);
 dataset.visible='true';rest.visibility();assert.equal(clock.size,1);
 rest.close();assert.equal(clock.size,0);assert.equal(events.size,0);
 rest.wake();rest.visibility();assert.equal(clock.size,0);
});

// AI-CHAIN: hub.map -> lib.domain | Camera query order, moving atlas bounds and bitmap lifetime. | center | center.neural, center.wheel
import test from 'node:test';
import assert from 'node:assert/strict';
import {indexSites,coversMotion,motionImages} from './neural-zoom.mjs';
import {createNeuralRenderer} from './neural-renderer.mjs';

test('indexed file marks preserve paint order across negative cell boundaries',()=>{
 const points=[[-256,-.1],[0,0],[-256.1,-120],[900,900],[-.1,-256],[-129,-256.1]];
 const files=Array.from({length:96},(_,id)=>{
  const [x,y]=points[id%points.length];
  return {id,p:{x,y}};
 });
 const query=indexSites(files,f=>f.p);
 const expected=(...columns)=>files.filter(f=>columns.includes(f.id%points.length));
 assert.deepEqual(query(-257,-256,-1,-1),expected(0,2,4));
 assert.deepEqual(query(-256,-256,-.1,-.1),expected(0,4));
 assert.deepEqual(query(-255,-128,-2,-2),expected(0,4));
 assert.deepEqual(query(-256,-257,-1,-1),expected(0,4,5));
 assert.deepEqual(query(0,0,1,1),expected(1));
 assert.deepEqual(query(-800,-800,-513,-513),[]);
 assert.equal(query(-1024,-1024,1024,1024),files);
});

test('small, single-cell and dense views use the original list without corrupting later queries',()=>{
 const sites=Array.from({length:100},(_,id)=>({id,x:id<65?1:id===65?256:512,y:0}));
 assert.equal(indexSites(sites.slice(-63)),null);
 assert.equal(indexSites(sites.slice(0,65)),null);
 const query=indexSites(sites);
 assert.deepEqual(query(0,0,255,1),sites.slice(0,65));
 assert.equal(query(0,0,256,1),sites);
 assert.equal(query(0,0,256,1),sites);
 assert.deepEqual(query(256,0,511,1),[sites[65]]);
 assert.deepEqual(query(0,0,255,1),sites.slice(0,65));
});

const tile=(x=0,level=1,full=false)=>({x,y:-40,endX:x+128,endY:100,level,demand:1,full});
test('motion coverage respects detail, density, exact edges and clipped empty viewports',()=>{
 const a=tile(-30);
 const fits=(px,...bounds)=>coversMotion(a,1,px,...bounds);
 assert.equal(coversMotion(null,1,1,0,0,1,1),false);
 assert.equal(coversMotion(a,0,1,0,0,1,1),false);
 for(const px of [.39,1,2.2])assert.equal(fits(px,-30,-40,98,100),true);
 for(const px of [.389,2.201])assert.equal(fits(px,0,0,1,1),false);
 for(const bounds of [[-31,0,1,1],[0,-41,1,1],[0,0,99,1],[0,0,1,101]])assert.equal(fits(1,...bounds),false);
 assert.equal(fits(1,120,0,120,1),true);
 assert.equal(fits(1,0,120,1,110),true);
 assert.equal(coversMotion({...a,full:true},1,.1,0,0,1,1),true);
 assert.equal(coversMotion({...a,full:true},1,2.3,0,0,1,1),false);
});

// Resolve captures explicitly so races with invalidation do not depend on timing.
function surface(){
 const jobs=[],calls=[];
 const host={createImageBitmap(source){
  return new Promise((resolve,reject)=>{
   const image={closed:0,close(){this.closed++;}};
   jobs.push({source,image,reject,finish:async()=>{resolve(image);await Promise.resolve();}});
  });
 }};
 const canvas=Object.assign(new EventTarget(),{ownerDocument:{defaultView:host},width:640,height:360,style:{},dataset:{}});
 const ctx={canvas,resetTransform(){calls.push('reset');},clearRect(...args){calls.push(['clear',...args]);},
  drawImage(...args){calls.push(['draw',...args]);}};
 const cache=motionImages(canvas);
 const read=v=>cache.restore(ctx,v.level,v.demand,v.x,v.y,v.endX,v.endY);
 return {jobs,calls,host,canvas,ctx,cache,read};
}

test('motion captures are bounded, promote the last restored view and restore its exact backing size',async()=>{
 const {cache,canvas,ctx,calls,jobs,read}=surface();
 const a=tile(),b=tile(200),c=tile(400);
 cache.remember(a);canvas.width=320;canvas.height=200;cache.remember(b);cache.remember(c);
 assert.equal(jobs.length,2);
 assert.equal(jobs[0].source,canvas);
 assert.equal(read(a),null);
 await jobs[1].finish();await jobs[0].finish();
 assert.equal(read(c),null);assert.deepEqual(calls,[]);
 ctx.globalAlpha=.2;
 assert.equal(read(a),a);
 assert.deepEqual([canvas.width,canvas.height,ctx.globalAlpha],[640,360,1]);
 assert.deepEqual(calls,['reset',['clear',0,0,640,360],['draw',jobs[0].image,0,0]]);
 cache.remember(c);
 assert.equal(jobs[1].image.closed,1);
 assert.equal(read(b),null);
 await jobs[2].finish();
 assert.equal(read(c),c);assert.equal(read(a),a);
 cache.clear();cache.clear();
 assert.deepEqual(jobs.map(job=>job.image.closed),[1,1,1]);
});

test('a new overview replaces its earlier level while retaining the older close-up',async()=>{
 const {cache,read,jobs}=surface();
 const detail=tile(180),old=tile(0,0,true),next=tile(0,0,true);
 cache.remember(detail);cache.remember(old);
 await jobs[0].finish();await jobs[1].finish();
 cache.remember(next);
 assert.equal(jobs[1].image.closed,1);
 await jobs[2].finish();
 assert.equal(read(next),next);
 assert.equal(read(detail),detail);
 cache.clear();
});

test('late captures and failures after clear cannot revive or evict a new generation',async()=>{
 const {cache,jobs,read}=surface();
 const old=tile(),a=tile(200),b=tile(400);
 cache.remember(old);cache.remember(tile(120));cache.clear();
 cache.remember(a);cache.remember(b);
 await jobs[2].finish();await jobs[3].finish();
 jobs[1].reject(new Error('stale'));await jobs[0].finish();
 assert.equal(jobs[0].image.closed,1);
 assert.equal(read(old),null);
 assert.equal(read(a),a);assert.equal(read(b),b);
 cache.clear();
 assert.equal(jobs[0].image.closed,1);
});

test('unsupported, oversized, empty and failed captures fall back without blocking later frames',async()=>{
 const {cache,host,canvas,jobs,read}=surface(),view=tile();
 const capture=host.createImageBitmap;
 delete host.createImageBitmap;
 cache.remember(view);
 host.createImageBitmap=()=>{throw new Error('unsupported');};
 cache.remember(view);
 host.createImageBitmap=capture;
 for(const [width,height] of [[0,100],[100,0],[2321,1000]]){
  Object.assign(canvas,{width,height});cache.remember(view);
 }
 assert.equal(jobs.length,0);assert.equal(read(view),null);
 Object.assign(canvas,{width:2320,height:1000});
 cache.remember(view);jobs[0].reject(new Error('capture failed'));await Promise.resolve();
 assert.equal(read(view),null);
 cache.remember(view);cache.remember(tile(200));
 assert.equal(jobs.length,3);
 await jobs[1].finish();await jobs[2].finish();
 assert.equal(read(view),view);
 cache.clear();
});

test('reversing zoom reuses a moving image, while rest, invalidation and shutdown use fresh state',async()=>{
 const {canvas,ctx,calls,jobs}=surface();
 canvas.getContext=()=>new Proxy(ctx,{get:(target,key)=>target[key]??(()=>{})});
 const renderer=createNeuralRenderer(canvas,()=>{});
 const site={id:'card',x:120,y:100,radius:14,color:'#6ab6ff'};
 renderer.load(new Map([[site.id,site]]),[]);
 const lens={zoom:1,tx:0,ty:0};
 const paint=(moving,scale=1)=>renderer.paint(lens,{x:0,y:0,width:320,height:180,scale,relative:scale,ratio:2},{moving});
 paint(true);await jobs[0].finish();
 paint(true,1.7);await jobs[1].finish();
 paint(true);
 assert.equal(jobs.length,2);
 assert.deepEqual(calls.filter(call=>call[0]==='draw'),[['draw',jobs[0].image,0,0]]);
 calls.length=0;
 paint(false);
 assert.deepEqual([canvas.width,canvas.height,canvas.style.transform],[640,360,'']);
 assert.equal(calls.some(call=>call[0]==='draw'),false);
 renderer.invalidateLayout();
 assert.deepEqual(jobs.map(job=>job.image.closed),[1,1]);
 paint(true);renderer.suspend();await jobs[2].finish();
 paint(true);renderer.dispose();await jobs[3].finish();
 assert.deepEqual(jobs.map(job=>job.image.closed),[1,1,1,1]);
});

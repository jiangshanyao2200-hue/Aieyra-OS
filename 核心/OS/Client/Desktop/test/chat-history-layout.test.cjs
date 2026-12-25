'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const moduleUnderTest=()=>import('../ui/chat-history-layout.mjs');

function scene(){
 let report,id=0;
 const waiting=new Set(),frames=new Map();
 class ResizeObserver{
  constructor(f){report=f;}
  observe(row){waiting.add(row);}
  unobserve(row){waiting.delete(row);}
  disconnect(){waiting.clear();}
 }
 const row=()=>{
  const keys=new Map(),attrs=new Set();
  return {isConnected:true,attrs,keys,
   style:{setProperty:(k,v)=>keys.set(k,v),removeProperty:k=>keys.delete(k)},
   toggleAttribute:(k,v)=>v?attrs.add(k):attrs.delete(k),removeAttribute:k=>attrs.delete(k)};
 };
 const win={ResizeObserver,CSS:{supports:()=>true},
  requestAnimationFrame(callback){frames.set(++id,callback);return id;},
  cancelAnimationFrame(key){frames.delete(key);}
 };
 return {root:{ownerDocument:{defaultView:win}},row,waiting,frames,
  paint(){for(const [key,run] of [...frames])if(frames.delete(key))run();},
  emit:(target,height,border)=>report([{target,contentRect:{height},borderBoxSize:[{blockSize:border}]}])};
}

test('archive rows start only at depth and leave current replies fully laid out',async()=>{
 const {archiveCutoff,createArchiveLayout}=await moduleUnderTest();
 assert.deepEqual([0,200,239,240,300,2000].map(archiveCutoff),[0,0,0,192,252,1952]);
 assert.equal(createArchiveLayout({}),undefined);
 const {root,row,waiting,emit,paint,frames}=scene(),archive=createArchiveLayout(root);
 const sample=row();
 for(const type of ['work','live','streaming','operation','operations','greeting','thought','subprocess','talk','brief','stopRun','problem','retryable']){
  archive.track(sample,{[type]:true},true);assert.equal(waiting.size,0,type);
 }
 for(const e of [{from:'user'},{memberCards:[{}]},{artifacts:[{}]},{attachments:[{}]}])archive.track(sample,e,true);
 archive.track(sample,{from:'assistant'},false);assert.equal(waiting.size,0);
 archive.track(sample,{},true);archive.track(sample,{},true);
 assert.equal(waiting.size,1);
 for(const invalid of [0,NaN,-10,Infinity]){emit(sample,invalid);assert.equal(sample.keys.size,0);}
 assert.equal(frames.size,0);
 emit(sample,84.625);assert.equal(sample.keys.size,0);assert.equal(frames.size,1);
 paint();assert.equal(sample.keys.get('--chat-retained-size'),'84.625px');
 assert.equal(waiting.size,0);assert(sample.attrs.has('data-chat-measured'));
 archive.track(sample,{streaming:true},true);assert.equal(sample.keys.size,0);
 assert.equal(sample.attrs.size,0);emit(sample,56);assert.equal(sample.keys.size,0);
 archive.clear();
});

test('clearing or changing a row invalidates a queued size without losing later observations',async()=>{
 const {createArchiveLayout}=await moduleUnderTest();
 const {root,row,waiting,emit,paint}=scene(),archive=createArchiveLayout(root),a=row(),b=row();
 archive.track(a,{},true);archive.track(b,{},true);
 archive.reset(a);emit(a,125);assert(!a.keys.size);
 b.isConnected=false;emit(b,42);assert(!b.attrs.size);assert.equal(waiting.size,1);
 archive.clear();b.isConnected=true;emit(b,160);assert(!b.keys.size);assert(!waiting.size);
 archive.track(b,{},true);emit(b,91);paint();assert(b.attrs.has('data-chat-measured'));
 archive.track(b,{},false);assert(!b.attrs.size);assert(!b.keys.size);
});

test('fractional border precision survives Windows DPI rounding and transforms are ignored',async()=>{
 const {createArchiveLayout}=await moduleUnderTest();
 const {root,row,waiting,emit,paint}=scene(),archive=createArchiveLayout(root);
 const check=(raw,expected)=>{
  const a=row();
  a.getBoundingClientRect=()=>({height:raw});
  archive.track(a,{},true);
  emit(a,142.84375,158.84375);paint();
  const css=parseFloat(a.keys.get('--chat-retained-size'));
  assert(Math.abs(css-expected)<.001);
  assert.equal(waiting.size,0);
 };
 check(158.85000610351562,142.85);
 check(211.5,142.84375);
 archive.clear();
});

test('archive batches one frame and discards queued writes for changed or detached rows',async()=>{
 const {createArchiveLayout}=await moduleUnderTest();
 const {root,row,emit,frames,paint}=scene(),archive=createArchiveLayout(root);
 const a=row(),b=row(),c=row();
 for(const r of [a,b,c]){archive.track(r,{},true);emit(r,71);assert.equal(r.keys.size,0);}
 assert.equal(frames.size,1);
 archive.track(a,{streaming:true},true);b.isConnected=false;
 paint();assert.equal(frames.size,0);
 assert.equal(a.keys.size,0);assert.equal(b.keys.size,0);
 assert.equal(c.keys.get('--chat-retained-size'),'71px');
 archive.track(a,{},true);emit(a,79);assert.equal(frames.size,1);
 archive.clear();assert.equal(frames.size,0);paint();assert.equal(a.keys.size,0);
});

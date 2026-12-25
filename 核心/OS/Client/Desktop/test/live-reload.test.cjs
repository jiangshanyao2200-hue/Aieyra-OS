'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {createReloadMonitor}=require('../host/live-reload-status.cjs');
async function canvas(){
 const {createCanvasUpdate}=await import('../../../Program/official/link/product/office/web/canvas-update.mjs');
 let time=0,id=0,swaps=0,reads=0,move=false,text='';
 const timers=new Map(),doc=new EventTarget(),win=new EventTarget();
 doc.documentElement={dataset:{}};doc.querySelector=()=>null;
 win.setTimeout=fn=>{timers.set(++id,fn);return id;};
 win.clearTimeout=k=>timers.delete(k);
 win.getSelection=()=>text;
 const guard=createCanvasUpdate({doc,win,now:()=>time,blocked:()=>move,wake:()=>reads++,replace:()=>swaps++});
 return {win,doc,guard,timers,get swaps(){return swaps;},get reads(){return reads;},select:v=>text=v,drag:v=>move=v,
  advance(){time+=1000;for(const [key,fn]of [...timers]){timers.delete(key);fn();}}};
}
test('Link rechecks a stable generation and coalesces fast edits before handing over',async()=>{
 const api=await canvas();
 for(let n=0;n<300;n++)assert.equal(api.guard.observe('version-'+n),false);
 assert.equal(api.timers.size,1);
 api.advance();
 assert.equal(api.reads,1);assert.equal(api.swaps,0);
 api.guard.observe('');api.advance();assert.equal(api.swaps,0);
 api.guard.observe('last');api.advance();
 assert(api.guard.observe('last'));api.guard.observe('last');
 assert.equal(api.swaps,1);api.guard.close();assert.equal(api.timers.size,0);
});
test('Link protects in-flight pointer, text composition, copy, motion, panels, and a blurred draft',async()=>{
 const h=await canvas(),observe=()=>h.guard.observe('change');
 observe();h.advance();
 h.win.dispatchEvent(Object.assign(new Event('pointerdown'),{pointerId:7}));
 h.win.dispatchEvent(Object.assign(new Event('pointercancel'),{pointerId:9}));
 assert.equal(observe(),false);
 h.win.dispatchEvent(Object.assign(new Event('pointerup'),{pointerId:7}));
 h.doc.dispatchEvent(new Event('compositionstart'));assert.equal(observe(),false);
 h.doc.dispatchEvent(new Event('compositionend'));
 h.select('选区');assert.equal(observe(),false);h.select('');
 h.drag(true);assert.equal(observe(),false);h.drag(false);
 h.doc.querySelector=()=>({});assert.equal(observe(),false);h.doc.querySelector=()=>null;
 h.doc.activeElement={matches:()=>true};assert.equal(observe(),false);h.doc.activeElement=null;
 const field={matches:()=>true,isConnected:true,value:'尚未发出的输入',defaultValue:''};
 const input=new Event('input');Object.defineProperty(input,'target',{value:field});h.doc.dispatchEvent(input);
 assert.equal(observe(),false);assert.equal(h.swaps,0);field.value='';
 h.doc.hidden=true;assert.equal(observe(),false);h.doc.hidden=false;
 assert(observe());assert.equal(h.swaps,1);h.guard.close();
});
test('Link protects an active text-control selection across two consecutive hot-reload revisions until cleared or hidden',async()=>{
 const h=await canvas();
 const field={isConnected:true,hidden:false,selectionStart:1,selectionEnd:5,closest:()=>null};
 h.doc.querySelectorAll=()=>[field];
 assert.equal(h.guard.observe('rev-b'),false);
 h.advance();
 assert.equal(h.guard.observe('rev-b'),false);
 assert.equal(h.swaps,0);
 assert.equal(h.doc.documentElement.dataset.reloadState,'waiting');
 // Second consecutive update supersedes pending rev-b while still preserving selection.
 assert.equal(h.guard.observe('rev-c'),false);
 h.advance();
 assert.equal(h.guard.observe('rev-c'),false);
 assert.equal(h.swaps,0);
 // A hidden control or collapsed selection no longer blocks the latest update.
 field.hidden=true;
 assert.equal(h.guard.observe('rev-c'),true);
 assert.equal(h.swaps,1);
 h.guard.close();
});
test('queued Link wake cannot replace a page that has been retired',async()=>{
 const h=await canvas();h.guard.observe('old');h.guard.close();h.advance();h.guard.observe('new');
 assert.equal(h.reads+h.swaps,0);
});
test('read-only reload summary counts actual outcomes and bounds history without paths outside the project',async t=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'os-reload-'));
 t.after(()=>fs.rmSync(base,{recursive:true,force:true}));
 const root=path.join(base,'core','OS');
 let calls=0;
 const officeContents=()=>({isDestroyed:()=>false,getURL:()=>'https://example.invalid',executeJavaScript:()=>calls++});
 const s=createReloadMonitor({root,enabled:true,officeContents});
 t.after(()=>s.close());
 const file=path.join(root,'Client/Desktop/ui/x.mjs');
 for(let generation=1;generation<=120;generation++)s.onBatch({kind:'styles',generation,files:[file,path.resolve(base,'../not-here.mjs')],scripts:[{file,applied:false}]});
 let r=await s.snapshot();
 assert.equal(r.latest.state,'reopen');assert.equal(r.history.length,20);assert.equal(r.sequence,120);
 assert.deepEqual(r.latest.files,['core/OS/Client/Desktop/ui/x.mjs']);
 assert.equal(calls,0);
 s.onBatch({kind:'services',files:[file],applied:1,failed:1});
 assert.equal((await s.snapshot()).latest.state,'mixed');
 s.onBatch({kind:'services',files:[file],applied:0,failed:1});
 assert.equal((await s.snapshot()).latest.state,'failed');
 s.close();s.onBatch({kind:'services',files:[file],applied:2});
 r=await s.snapshot();assert.equal(r.sequence,122);assert(!r.enabled);
});
test('a reported office save is pending until a new, connected document answers',async t=>{
 let result={ready:true,connected:true,lastPoll:Date.now(),revision:'0123456789abcdef',visible:true};
 let wc;const open=()=>{wc={isDestroyed:()=>false,getURL:()=>'http://127.0.0.1:1234/',executeJavaScript:async()=>({...result})};};
 open();
 const root=path.resolve(__dirname,'../../..'),s=createReloadMonitor({root,enabled:true,officeContents:()=>wc,
  watch:()=>({on(){},close(){}})});
 t.after(()=>s.close());
 const file=path.join(root,'Program/official/link/product/office/web/link.mjs');
 assert.equal((await s.snapshot()).link.state,'ready');
 s.onBatch({kind:'styles',generation:1,files:[file],officeScripts:[file]});
 assert.equal((await s.snapshot()).pending,1);
 result={...result,pending:'waiting'};open();assert.equal((await s.snapshot()).link.state,'waiting');
 result.visible=false;open();
 assert.equal((await s.snapshot()).link.state,'paused');
 result.visible=true;result.lastPoll=Date.now()-11000;open();
 assert.equal((await s.snapshot()).link.state,'stale');
 result.connected=false;open();
 const offline=(await s.snapshot()).link;
 assert.equal(offline.state,'offline');assert.equal(offline.update,'waiting');
 result={...result,pending:undefined,lastPoll:Date.now(),connected:false,revision:'abcdef0123456789'};open();
 assert.equal((await s.snapshot()).pending,1);
 result.connected=true;open();
 const r=await s.snapshot();assert.equal(r.latest.kind,'office');assert.equal(r.pending,0);assert.equal(r.latest.applied,1);
});
test('presentation handlers acknowledge only opted-in files, ignore superseded loads and retire listeners',async t=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'os-module-'));
 const original=global.window;global.window=new EventTarget();
 t.after(()=>{if(original)global.window=original;else delete global.window;fs.rmSync(base,{recursive:true,force:true});});
 const {watchPresentation}=await import('../ui/live-presentation.mjs');
 const file=path.join(base,'view.mjs'),url=pathToFileURL(file),changes=[];
 fs.writeFileSync(file,'export const value=1');
 const stop=watchPresentation(url,mod=>{changes.push(mod.value);});
 const fire=(name=url.href)=>{
  const detail=[name];detail.receipts=[];
  global.window.dispatchEvent(Object.assign(new Event('aieyra:presentation-updated'),{detail}));
  return Promise.all(detail.receipts);
 };
 assert.deepEqual(await fire('file:///other.mjs'),[]);
 const [first,second]=await Promise.all([fire(),fire()]);
 assert.equal(first[0].applied,false);assert.equal(second[0].applied,true);
 assert.deepEqual(changes,[1]);
 fs.writeFileSync(file,'export const value=2');
 assert.equal((await fire())[0].applied,true);assert.deepEqual(changes,[1,2]);
 const waiting=fire();stop();assert.equal((await waiting)[0].applied,false);assert.deepEqual(await fire(),[]);
});

test('Link keeps an open agenda, hidden editor or pending agenda action until explicitly finished',async()=>{
 for(const selector of ['#growth-details:not([hidden])','#growth-details[aria-busy=true]','#growth-details .gl-editor:not(:empty)']){
  const h=await canvas();let holding=true;
  h.doc.querySelector=query=>holding&&query.split(',').includes(selector)?{}:null;
  h.guard.observe('b');h.advance();
  assert.equal(h.guard.observe('b'),false,selector);
  assert.equal(h.swaps,0);assert.equal(h.doc.documentElement.dataset.reloadState,'waiting');
  h.guard.observe('c');h.advance();
  assert.equal(h.guard.observe('c'),false);
  holding=false;
  assert.equal(h.guard.observe('c'),true);
  assert.equal(h.swaps,1);h.guard.close();
 }
});

test('a later save cannot use an earlier unobserved Link reload as its receipt',async t=>{
 const root=path.resolve(__dirname,'../../..');
 const file=path.join(root,'Program/official/link/product/office/web/link.mjs');
 let revision='aaaaaaaaaaaaaaaa';
 const open=()=>({isDestroyed:()=>false,getURL:()=>'http://127.0.0.1:1234/',
  executeJavaScript:async()=>({ready:true,connected:true,visible:true,lastPoll:Date.now(),revision})});
 let wc=open();
 const s=createReloadMonitor({root,enabled:true,officeContents:()=>wc,watch:()=>({on(){},close(){}})});
 t.after(()=>s.close());
 const save=n=>s.onBatch({kind:'styles',generation:n,files:[file],officeScripts:[file]});
 assert.equal((await s.snapshot()).link.state,'ready');
 save(1);
 assert.equal((await s.snapshot()).pending,1);
 // The office completed the first save while no observer was polling.
 // The second save has not made it into a new document yet.
 revision='bbbbbbbbbbbbbbbb';wc=open();save(2);
 const previous=await s.snapshot();
 assert.equal(previous.link.revision,revision);
 assert.equal(previous.pending,1,'earlier revision must stay the baseline, not a receipt for the new save');
 assert(!previous.history.some(row=>row.kind==='office'&&row.generation===2));
 revision='cccccccccccccccc';wc=open();
 const applied=await s.snapshot();
 assert.equal(applied.pending,0);
 assert.equal(applied.latest.kind,'office');
 assert.equal(applied.latest.generation,2);
 assert.equal(applied.latest.state,'applied');
});

test('a cached probe cannot establish a later save baseline, even on the same WebContents',async t=>{
 const root=path.resolve(__dirname,'../../..'),file=path.join(root,'Program/official/link/product/office/web/link.mjs');
 let revision='aaaaaaaaaaaaaaaa',reads=0;
 const wc={isDestroyed:()=>false,getURL:()=>'http://127.0.0.1:1234/',executeJavaScript:async()=>{
  reads++;return {ready:true,connected:true,visible:true,revision,lastPoll:Date.now()};
 }};
 const s=createReloadMonitor({root,enabled:true,officeContents:()=>wc,watch:()=>({on(){},close(){}})});
 t.after(()=>s.close());
 await s.snapshot();
 revision='bbbbbbbbbbbbbbbb';
 s.onBatch({kind:'styles',generation:7,files:[file],officeScripts:[file]});
 const current=await s.snapshot();
 assert.equal(current.link.revision,revision);assert.equal(current.pending,1);
 assert.equal(reads,2);
});
test('a detached office reply cannot close the current Link update',async t=>{
 const root=path.resolve(__dirname,'../../..'),file=path.join(root,'Program/official/link/product/office/web/link.mjs');
 const value=revision=>({ready:true,connected:true,visible:true,revision,lastPoll:Date.now()});
 let release,wc;
 const open=read=>{wc={isDestroyed:()=>false,getURL:()=>'http://127.0.0.1:1234/',executeJavaScript:read};};
 const s=createReloadMonitor({root,enabled:true,officeContents:()=>wc,watch:()=>({on(){},close(){}})});
 t.after(()=>s.close());
 open(async()=>value('aaaaaaaaaaaaaaaa'));
 s.onBatch({kind:'styles',generation:3,files:[file],officeScripts:[file]});
 assert.equal((await s.snapshot()).pending,1);
 open(()=>new Promise(resolve=>{release=resolve;}));
 const detached=s.snapshot();await Promise.resolve();
 open(async()=>value('aaaaaaaaaaaaaaaa'));
 release(value('bbbbbbbbbbbbbbbb'));
 const result=await detached;
 assert.equal(result.pending,1);assert.equal(result.link.state,'unknown');
 assert.equal((await s.snapshot()).pending,1);
 open(async()=>value('cccccccccccccccc'));
 const ready=await s.snapshot();
 assert.equal(ready.pending,0);assert.equal(ready.latest.generation,3);
});

test('Link matches the actual script graph, including a same-content save and a late older revision',async t=>{
 const base=fs.mkdtempSync(path.join(os.tmpdir(),'os-reload-graph-')),root=path.join(base,'core','OS');
 const product=path.join(root,'Program/official/link');
 const put=(name,bytes)=>{
  const file=path.join(product,name);
  fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,bytes);return file;
 };
 put('os-assets.json','\uFEFF'+JSON.stringify({'/共用.mjs':'shared.mjs','/look.css':'look.css'}));
 const shared=path.join(base,'shared.mjs');
 fs.writeFileSync(shared,'shared-A');
 put('product/desktop/link-preload.cjs','preload');
 put('product/office/web/index.html','page');
 put('product/office/web/vendor/library.js','vendor');
 const file=put('product/office/web/link.mjs','A');
 // Fixture revisions computed independently using the service byte ordering.
 let revision='8514be679424fcd7',visible=true;
 const wc=()=>({isDestroyed:()=>false,getURL:()=>'http://127.0.0.1:1234/',
  executeJavaScript:async()=>({ready:true,connected:true,visible,lastPoll:Date.now(),revision})});
 const s=createReloadMonitor({root,officeProduct:product,enabled:true,officeContents:()=>active,
  watch:()=>({on(){},close(){}})});
 let active=wc();
 t.after(()=>{s.close();fs.rmSync(base,{recursive:true,force:true});});
 const save=(generation,source=file)=>s.onBatch({kind:'styles',files:[source],officeScripts:[source],generation});
 async function readUntil(done){
  for(let i=0;i<100;i++){
   active=wc();const current=await s.snapshot();
   if(done(current))return current;
   await new Promise(resolve=>setTimeout(resolve,10));
  }
  assert.fail('Link did not settle on the expected document');
 }
 save(1);
 const same=await readUntil(r=>!r.pending);
 assert.equal(same.latest.state,'matched');assert.equal(same.latest.applied,0);
 fs.writeFileSync(file,'C');save(2);
 assert.equal((await s.snapshot()).pending,1);
 revision='6ac0766e0c4883ea';active=wc();
 assert.equal((await s.snapshot()).pending,1);
 revision='7954c4dbdcd9da7a';visible=false;active=wc();
 assert.equal((await s.snapshot()).pending,1);
 visible=true;
 const applied=await readUntil(r=>!r.pending);
 assert.equal(applied.latest.state,'applied');assert.equal(applied.latest.generation,2);
 fs.writeFileSync(shared,'shared-B');save(3,shared);
 active=wc();assert.equal((await s.snapshot()).pending,1);
 revision='d1b5960bcce9d02f';
 assert.equal((await readUntil(r=>!r.pending)).latest.generation,3);
 // A missing import is never confirmed by an unrelated revision.
 fs.unlinkSync(shared);save(4,shared);await s.snapshot();
 await new Promise(resolve=>setTimeout(resolve,35));
 revision='8514be679424fcd7';active=wc();assert.equal((await s.snapshot()).pending,1);
 fs.writeFileSync(shared,'shared-A');save(5,shared);active=wc();await s.snapshot();
 revision='7954c4dbdcd9da7a';
 assert.equal((await readUntil(r=>!r.pending)).latest.generation,5);
});

'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const reading=()=>import('../ui/chat-reading.mjs');

test('an upward gesture ignores trailing layout scrolls until a return gesture or send',async()=>{
 const {createChatReadingIntent}=await reading();
 for(const event of [{type:'wheel',deltaY:-6},{type:'keydown',key:'PageUp'},{type:'keydown',key:'ArrowUp'},{type:'keydown',key:'Home'}]){
  let time=0;
  const reader=createChatReadingIntent({now:()=>time});
  assert.equal(reader.input(event),true);
  assert.equal(reader.following,false);
  reader.scrolled(true); // A queued follow tick can precede the first compositor wheel delta.
  assert.equal(reader.following,false);
  assert.equal(reader.input({type:'wheel',deltaY:0}),false);
  assert.equal(reader.input({type:'wheel',deltaY:5,target:{closest:()=>true}}),false);
  for(const ignoredSel of ['button','a[href]','summary','.raw-receipt pre','.aieyra-tool-stream']){
   const ctrlTarget={closest:sel=>sel.split(',').includes(ignoredSel)?{}:null};
   assert.equal(reader.input({type:'pointerdown',target:ctrlTarget}),false);
   assert.equal(reader.input({type:'wheel',deltaY:-24,target:ctrlTarget}),false);
  }
  reader.scrolled(false);reader.scrolled(true);
  assert.equal(reader.following,false);
  reader.input({type:'wheel',deltaY:26});reader.scrolled(true);
  assert.equal(reader.following,true);
  reader.input(event);reader.reset();
  assert.equal(reader.scrolled(false),false);
  assert.equal(reader.following,true);
  reader.input(event);reader.input({type:'pointerdown'});reader.scrolled(true);
  assert.equal(reader.following,true);
  time+=801;
  assert.equal(reader.scrolled(false),false);
 }
});

test('a long scrollbar drag stays live until release, and a selection cancels a pending drag',async()=>{
 const {createChatReadingIntent}=await reading();
 const view=new EventTarget();
 let current=0;
 const reader=createChatReadingIntent({now:()=>current});
 const down={type:'pointerdown',pointerId:7,target:{ownerDocument:{defaultView:view}}};
 reader.input(down);current+=5000;
 assert.equal(reader.scrolled(false),true);assert.equal(reader.following,false);
 view.dispatchEvent(Object.assign(new Event('pointerup'),{pointerId:4}));
 current+=5000;assert.equal(reader.scrolled(true),true);assert.equal(reader.following,true);
 view.dispatchEvent(Object.assign(new Event('pointerup'),{pointerId:7}));
 current+=900;assert.equal(reader.scrolled(false),false);assert.equal(reader.following,true);
 reader.input(down);reader.input({type:'aieyra:brief-reading'});view.dispatchEvent(new Event('blur'));
 assert.equal(reader.scrolled(true),false);assert.equal(reader.following,false);
 reader.input(down);reader.reset();view.dispatchEvent(new Event('blur'));assert.equal(reader.scrolled(false),false);

 // Hiding the document mid-drag must clear drag state so later layout scrolls cannot detach following.
 const doc=Object.assign(new EventTarget(),{defaultView:view,hidden:false});
 const downWithDoc={type:'pointerdown',pointerId:9,target:{ownerDocument:doc}};
 reader.reset(true);
 reader.input(downWithDoc);
 doc.hidden=true;
 doc.dispatchEvent(new Event('visibilitychange'));
 current+=10;
 assert.equal(reader.scrolled(false),false,'visibilitychange(hidden) must clear scrollbar drag state');
 assert.equal(reader.following,true);
 reader.close();
});

test('repainting an unchanged reading anchor does not interrupt a native scroll',async()=>{
 const {restoreChatReading}=await reading();
 const calls=[],root={scrollTop:200.5,getBoundingClientRect:()=>({top:42}),scrollTo:value=>calls.push(value)};
 const anchor={node:{isConnected:true,getBoundingClientRect:()=>({top:59})},offset:17};
 restoreChatReading(root,anchor);restoreChatReading(root,{top:200.5});
 assert.deepEqual(calls,[]);
 anchor.offset=12;
 restoreChatReading(root,anchor);restoreChatReading(root,{top:112});
 assert.deepEqual(calls,[{top:205.5,behavior:'instant'},{top:112,behavior:'instant'}]);
});

test('stream repaint never announces an unchanged chat expansion',async()=>{
 const {ChatLayerState}=await import('../ui/layered-chat.mjs');
 const state=new ChatLayerState(true),writes=[];
 const data=new Proxy({},{set(d,k,v){writes.push([k,v]);d[k]=v;return true;}});
 state.syncFlags(data,true);
 assert.deepEqual({...data},{chatLayer:'true',chatExpanded:'true',chatClosing:'false'});
 writes.length=0;
 for(let i=0;i<100;i++)state.syncFlags(data,true);
 assert.deepEqual(writes,[]);
 state.set(false);state.syncFlags(data,true);state.syncFlags(data,true);
 state.settle(state.transition);state.syncFlags(data,true);
 state.set(true);state.syncFlags(data,true);
 state.syncFlags(data,false);
 assert.deepEqual(writes,[['chatExpanded','false'],['chatClosing','true'],['chatClosing','false'],['chatExpanded','true'],['chatLayer','false']]);
});

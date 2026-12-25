import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate} from 'node:timers/promises';
import {setupSystemNotices} from '../ui/system-notices.mjs';

function bell(t){
 const doc=new EventTarget(),win=Object.assign(new EventTarget(),{innerWidth:1080,innerHeight:720});
 const rect={x:700,y:8,width:28,height:28};
 function element(){
  const attributes=new Map();
  return Object.assign(new EventTarget(),{
   dataset:{},children:[],ownerDocument:doc,classList:{add(){},toggle(){}},style:{setProperty(){},removeProperty(){}},
   getAttribute:k=>attributes.get(k),setAttribute:(k,v)=>attributes.set(k,v),
   focus(){doc.activeElement=this;},append(){},remove(){},replaceChildren(){this.children=[];},insertBefore(node){this.children.push(node);},
   matches:()=>false,contains:()=>false,closest:()=>null,
   getBoundingClientRect:()=>({...rect,left:rect.x,right:rect.x+rect.width,bottom:36,toJSON:()=>rect}),
  });
 }
 const bubble=element(),popover=element();
 popover.hidden=true;
 const nodes={'status-anchor':element(),'system-slot':element(),'system-bubble':bubble,'system-popover':popover};
 Object.assign(doc,{defaultView:win,body:element(),getSelection:()=>null,getElementById:id=>nodes[id],createElement:element});
 doc.body.dataset.view='code-module-view';
 globalThis.window=win;globalThis.document=doc;
 const requests=[],actions=[],reads=[];
 const notices=setupSystemNotices({
  nativeOpen:async p=>{
   if(p.action){actions.push(p);return {ok:true};}
   assert.deepEqual(p.anchor,rect);
   return new Promise(resolve=>requests.push({...p,resolve}));
  },
  load:document=>new Promise(resolve=>reads.push((content='test')=>resolve({document,content}))),
 });
 t.after(()=>{notices.dispose();delete globalThis.document;delete globalThis.window;});
 notices.paint('run',[{kind:'system',id:'one',title:'test'}]);
 return {doc,bubble,requests,actions,reads,notices};
}

test('rapid bell open/close/open ignores the old native response and late hydration',async t=>{
 const {doc,bubble,requests,actions,reads,notices}=bell(t);
 const first=bubble.onclick();
 assert.equal(bubble.getAttribute('aria-expanded'),'true');
 await bubble.onclick();
 assert.equal(notices.visible,false);
 assert.deepEqual(actions.map(p=>[p.action,p.request_id]),[['dismiss',requests[0].request_id]]);
 const next=bubble.onclick();
 assert.equal(requests.length,2);
 requests[0].resolve(null);
 reads[0]();
 await first;await setImmediate();
 assert.equal(actions.length,1);
 assert.equal(notices.visible,true);
 assert.equal(bubble.getAttribute('aria-expanded'),'true');
 reads[1]();
 await setImmediate();
 assert.equal(actions[1].action,'update');
 assert.equal(actions[1].request_id,requests[1].request_id);
 doc.dispatchEvent(new Event('workspace-view-before-change'));
 assert.equal(notices.visible,false);
 assert.equal(bubble.getAttribute('aria-expanded'),'false');
 assert.equal(actions[2].action,'dismiss');
 assert.equal(actions[2].request_id,requests[1].request_id);
 requests[1].resolve(null);
 await next;
});

test('Escape and clicking an adjacent control dismiss the bell exactly once per open',async t=>{
 const {doc,bubble,requests,actions}=bell(t);
 for(const e of [Object.assign(new Event('keydown'),{key:'Escape'}),
  Object.defineProperty(new Event('pointerdown'),'target',{value:doc.body})]){
  const pending=bubble.onclick();
  doc.dispatchEvent(e);
  assert.equal(bubble.getAttribute('aria-expanded'),'false');
  requests.at(-1).resolve(null);
  await pending;
 }
 assert.deepEqual(actions.map(p=>p.action),['dismiss','dismiss']);
 assert.deepEqual(actions.map(p=>p.request_id),requests.map(p=>p.request_id));
});

test('a late read from a dismissed bell cannot overwrite a new batch in the same scope',async t=>{
 const {bubble,requests,actions,reads}=bell(t);
 const first=bubble.onclick();await bubble.onclick();
 const second=bubble.onclick();
 reads[1]('fresh');await setImmediate();
 reads[0]('stale');await setImmediate();
 requests[0].resolve(null);requests[1].resolve(null);
 await Promise.all([first,second]);
 const third=bubble.onclick();await setImmediate();
 const updates=actions.filter(p=>p.action==='update');
 assert.deepEqual(updates.map(p=>p.request_id),[requests[1].request_id,requests[2].request_id]);
 assert.deepEqual(updates.map(p=>p.rows[0].content),['fresh','fresh']);
 requests[2].resolve(null);await third;
});

test('openBell batches native hydration updates instead of issuing one IPC per notice',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const {bubble,requests,actions,reads,notices}=bell(t);
 const forty=Array.from({length:40},(_,i)=>({kind:'system',id:`n-${i}`,title:`notice ${i}`}));
 notices.paint('batch-run',forty);
 const pending=bubble.onclick();
 // Freeze the timeout to measure size-based batching independently of runner load.
 for(let start=0;start<forty.length;start+=4){
  const batch=reads.splice(0);
  assert.equal(batch.length,4);
  for(const resolveRead of batch)resolveRead();
  await setImmediate();
 }
 const updates=actions.filter(p=>p.action==='update');
 const delivered=new Set(updates.flatMap(u=>u.rows.map(r=>r.id)));
 assert.equal(delivered.size,40,'all 40 hydrated notices must be delivered');
 assert.deepEqual(updates.map(p=>p.rows.length),[16,16,8]);
 requests.at(-1).resolve(null);
 await pending;
});

test('a slow reader cannot delay the first partial batch or send updates after dismissal',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const {bubble,requests,actions,reads,notices}=bell(t);
 notices.paint('slow',[{kind:'system',id:'a'},{kind:'system',id:'b'},{kind:'system',id:'c'}]);
 const pending=bubble.onclick();
 reads[0]();await setImmediate();
 t.mock.timers.tick(31);assert.equal(actions.length,0);
 t.mock.timers.tick(1);assert.deepEqual(actions[0].rows.map(r=>r.id),['a']);
 reads[1]();await setImmediate();await bubble.onclick();
 t.mock.timers.tick(32);reads[2]();await setImmediate();
 assert.deepEqual(actions.map(p=>p.action),['update','dismiss']);
 requests[0].resolve(null);await pending;
});

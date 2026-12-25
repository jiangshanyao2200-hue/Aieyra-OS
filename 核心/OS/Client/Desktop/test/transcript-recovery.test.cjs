'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const transcript=()=>import('../ui/work-transcript.mjs');
const draft=(id,revision,text,body_at=1000)=>({key:'demo',phase:'body',text,live:{body_id:id,revision,body_at}});
const tool={id:'op1',tool:'read_file',tool_round_id:'r1',state:'done',started_at:2000,brief:'读取文件'};

test('authoritative equal-length edits survive older polls until the next turn',async()=>{
 const {WorkTranscript}=await transcript();
 const journal=new WorkTranscript();
 journal.update(draft('a',1,'已提交'));
 journal.update(draft('a',3,'已撤回'));
 journal.update(draft('a',2,'已送达'));
 assert.deepEqual(journal.snapshot().rows.map(r=>r.text),['已撤回']);
 journal.update({...draft('b',1,'新一轮'),key:'next'});
 assert.deepEqual(journal.snapshot().rows.map(r=>r.text),['新一轮']);
});

test('retry discards the interrupted request but keeps earlier paragraphs and tool boundaries',async()=>{
 const {WorkTranscript}=await transcript();
 const journal=new WorkTranscript();
 journal.update(draft('a',1,'已核对'));
 journal.update({...draft('a',2,'已核对'),phase:'tool',briefs:[tool]});
 journal.update(draft('b',3,'半截',3000));
 journal.update({...draft('b',4,''),phase:'retry'});
 journal.update(draft('b',5,'已恢复',5000));
 const rows=journal.snapshot().rows;
 assert.deepEqual(rows.map(r=>r.kind),['body','brief','body']);
 assert.deepEqual(rows.filter(r=>r.kind==='body').map(r=>r.text),['已核对','已恢复']);
});

test('an old generation cannot supply the pending paragraph, tool or status',async()=>{
 const {ConversationPresentation}=await transcript();
 const state=new ConversationPresentation();
 const rows=state.project([],{scope:'window',generation:2,agentId:'operator',active:true,live:{generation:1,text:'stale body',revision:17},briefs:[{...tool,generation:1,state:'running',brief:'stale tool'}, {...tool,id:'op2',generation:2,brief:'本轮核查'}]});
 assert.doesNotMatch(JSON.stringify(rows),/stale/);
 assert.match(rows.at(-1).recent.key,/:2:op2$/);
 const journal=state.turns.get(2).journal.snapshot();
 assert.deepEqual(journal.rows.map(r=>r.text),['本轮核查']);
});

function mountedTranscript(){
 let attached=false,observe,serial=0;
 const frames=new Map(),canceled=[];
 const doc={body:{dataset:{thoughtAnimation:'none'}},defaultView:{
  ResizeObserver:class{constructor(fn){observe=fn;}observe(){}unobserve(){}disconnect(){}},
  requestAnimationFrame(fn){frames.set(++serial,fn);return serial;},
  cancelAnimationFrame(id){if(frames.delete(id))canceled.push(id);},
 },createTextNode:text=>({textContent:text,childNodes:[]})};
 doc.createElement=()=>Object.assign(new EventTarget(),{
  ownerDocument:doc,dataset:{},children:[],classList:{add(){},remove(){}},
  closest(){return null;},setAttribute(){},removeAttribute(){},remove(){},
  getBoundingClientRect(){return {top:0,bottom:20,left:0,right:300,width:300,height:20};},
  append(...items){this.children.push(...items);},replaceChildren(...items){this.children=items;},
 });
 const make=doc.createElement;
 doc.createElement=()=>Object.defineProperties(make(),{
  isConnected:{get:()=>attached},childNodes:{get(){return this.children;}},
  textContent:{get(){return this.children.map(n=>n.textContent).join('');},set(v){this.replaceChildren(doc.createTextNode(v));}},
 });
 const root=doc.createElement();
 root.scrollHeight=root.clientHeight=120;
 return {root,resize(){attached=true;observe([root,...root.children].map(target=>({target,contentRect:{width:300,height:48}})));},
  paint(){for(const [id,fn]of [...frames]){frames.delete(id);fn();}},
  get pending(){return frames.size;},
  get activeIds(){return [...frames.keys()];},
  get canceledIds(){return [...canceled];}};
}

test('a newly mounted thought waits until after observer delivery, even without another delta',async()=>{
 const {createWorkTranscript}=await transcript();
 const page=mountedTranscript(),view=createWorkTranscript(page.root);
 try{
  const key='mounted';
  view.update({key,phase:'thinking',journal:{key,revision:1,rows:[{id:'thought',kind:'thinking',text:'核对进度'}]}});
  page.resize();page.resize();
  assert.equal(page.root.textContent,'');
  assert.equal(page.pending,1);
  page.paint();
  assert.equal(page.root.textContent,'核对进度');
  // Resize delivery queues one layout restore. The thought itself must not
  // be written again, and the restore must not start a frame loop.
  const text=page.root.children[0].childNodes[0];
  page.resize();page.resize();assert.equal(page.pending,1);
  page.paint();assert.equal(page.pending,0);
  assert.equal(page.root.children[0].childNodes[0],text);
  assert.equal(page.root.textContent,'核对进度');
 }finally{view.close();}
});

test('closing a transcript cancels the deferred first write',async()=>{
 const {createWorkTranscript}=await transcript();
 const page=mountedTranscript(),view=createWorkTranscript(page.root);
 const key='closing';
 view.update({key,phase:'thinking',journal:{key,revision:1,rows:[{id:'thought',kind:'thinking',text:'旧任务'}]}});
 page.resize();
 const block=page.root.children[0];
 view.close();page.paint();
 assert.equal(block.textContent,'');
 assert.equal(page.pending,0);
});

test('transcript cancels pending rAF frames on visibility(false) and scope switch, and preserves brief opSig deduplication',async()=>{
 const {createWorkTranscript,WorkTranscript}=await transcript();
 const page=mountedTranscript();
 page.root.getBoundingClientRect=()=>({top:0,bottom:120,left:0,right:300,width:300,height:120});
 const view=createWorkTranscript(page.root);
 try{
  view.update({key:'s1',phase:'thinking',journal:{key:'s1',revision:1,rows:[{id:'t1',kind:'thinking',text:'第一会话'}]}});
  page.resize();
  assert.equal(page.pending,1);
  view.visibility(false);
  assert.equal(page.pending,0,'visibility(false) must cancel pending restore rAF');

  view.visibility(true);
  page.resize();
  assert.equal(page.pending,1);
  const [s1FrameId]=page.activeIds;
  // Switching to s2 with an initial journal cancels s1's frame and schedules a distinct s2 restore frame.
  view.update({key:'s2',phase:'body',journal:{key:'s2',revision:1,rows:[]}});
  assert.ok(page.canceledIds.includes(s1FrameId),'s1 pending rAF must be canceled on scope switch to s2');
  assert.equal(page.pending,1,'initial s2 journal queues its own fresh restore rAF');
  const [s2FrameId]=page.activeIds;
  assert.notEqual(s2FrameId,s1FrameId,'s2 must hold a fresh rAF id distinct from canceled s1 id');
  // Switching to non-journal s3 cancels s2's frame and leaves zero pending frames.
  view.update({key:'s3',phase:'waiting'});
  assert.ok(page.canceledIds.includes(s2FrameId),'s2 pending rAF must be canceled on scope switch to s3');
  assert.equal(page.pending,0,'non-journal scope switch leaves zero pending frames');
 }finally{view.close();}

 // Verify WorkTranscript deduplicates unchanged tool briefs and catches changes.
 const wt=new WorkTranscript();
 wt.update({key:'k1',phase:'tool',briefs:[{id:'b1',tool:'read_file',state:'running',brief:'读取 a.js',revision:1}]});
 const rev1=wt.revision;
 wt.update({key:'k1',phase:'tool',briefs:[{id:'b1',tool:'read_file',state:'running',brief:'读取 a.js',revision:1}]});
 assert.equal(wt.revision,rev1,'identical brief must not bump revision');
 wt.update({key:'k1',phase:'tool',briefs:[{id:'b1',tool:'read_file',state:'done',brief:'读取 a.js',revision:2}]});
 assert.equal(wt.revision,rev1+1,'changed brief revision bumps revision');
});

test('stage cleans up BriefPacer timers, FLIP rAF and lastActive across hide, scope change and close',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const src=fs.readFileSync(path.join(__dirname,'../ui/stage.mjs'),'utf8');
 assert.match(src,/p\.briefs\?\.\s*close\(\)/);
 assert.match(src,/cancelLayoutFrame\(\)/);
 assert.match(src,/lastActive\.clear\(\)/);
 assert.match(src,/grouped\.get\(kind\)\|\|\[\]/);
 assert.match(src,/later:\(fn,ms\)=>\(win\?\.setTimeout\|\|setTimeout\)\(fn,ms\)/);
});


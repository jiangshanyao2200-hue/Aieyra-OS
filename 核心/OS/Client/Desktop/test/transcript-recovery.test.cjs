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
 const frames=new Map();
 const doc={body:{dataset:{thoughtAnimation:'none'}},defaultView:{
  ResizeObserver:class{constructor(fn){observe=fn;}observe(){}unobserve(){}disconnect(){}},
  requestAnimationFrame(fn){frames.set(++serial,fn);return serial;},
  cancelAnimationFrame(id){frames.delete(id);},
 },createTextNode:text=>({textContent:text,childNodes:[]})};
 doc.createElement=()=>Object.assign(new EventTarget(),{
  ownerDocument:doc,dataset:{},children:[],classList:{add(){},remove(){}},
  closest(){return null;},setAttribute(){},removeAttribute(){},remove(){},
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
  get pending(){return frames.size;}};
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
  page.resize();assert.equal(page.pending,0);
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


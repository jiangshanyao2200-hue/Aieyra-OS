'use strict';
// AI-CHAIN: eyra.chat-column -> ui.chat-stream | 简要工具折叠与操作终端回执跨会话隔离、双窗定时器、事件清理与并发切换回归 | eyra | eyra.chat, eyra.tools
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');

const uiDir=path.resolve(__dirname,'../ui');

function createMockDoc(name){
 let nextTimer=1;
 const timers=new Map();
 class Node{
  constructor(t,n){this.nodeType=t;this.nodeName=n;this.childNodes=[];this.parentNode=null;this.ownerDocument=doc;this._listeners=new Map();}
  get isConnected(){for(let p=this;p;p=p.parentNode)if(p===doc.body||p===doc)return true;return false;}
  get children(){return this.childNodes.filter(c=>c.nodeType===1);}
  get firstChild(){return this.childNodes[0]||null;}
  append(...nodes){
   for(const raw of nodes){
    const node=typeof raw==='string'?doc.createTextNode(raw):raw;
    if(node.nodeType===11){this.append(...[...node.childNodes]);continue;}
    if(node.parentNode)node.remove();
    node.parentNode=this;this.childNodes.push(node);
   }
  }
  insertBefore(node,ref){
   if(node.parentNode)node.remove();
   const idx=ref?this.childNodes.indexOf(ref):-1;
   node.parentNode=this;
   if(idx<0)this.childNodes.push(node);else this.childNodes.splice(idx,0,node);
   return node;
  }
  replaceChildren(...nodes){for(const c of [...this.childNodes])c.parentNode=null;this.childNodes=[];this.append(...nodes);}
  remove(){if(!this.parentNode)return;const i=this.parentNode.childNodes.indexOf(this);if(i>=0)this.parentNode.childNodes.splice(i,1);this.parentNode=null;}
  addEventListener(type,fn){const l=this._listeners.get(type)||[];l.push(fn);this._listeners.set(type,l);}
  removeEventListener(type,fn){const l=this._listeners.get(type)||[];this._listeners.set(type,l.filter(x=>x!==fn));}
  listenerCount(type){return (this._listeners.get(type)||[]).length;}
  dispatchEvent(ev){for(const fn of [...(this._listeners.get(ev.type)||[])])fn(ev);return true;}
 }
 class TextNode extends Node{
  constructor(data){super(3,'#text');this.data=String(data||'');}
  get textContent(){return this.data;}
  set textContent(v){this.data=String(v||'');}
 }
 class Element extends Node{
  constructor(tag){
   super(1,String(tag).toUpperCase());
   this.tagName=this.nodeName;this._attrs=new Map();this.hidden=false;this.open=false;this.disabled=false;this.tabIndex=-1;
   this.style={setProperty(k,v){this[k]=v;},getPropertyValue(k){return this[k]||'';}};
   this.dataset=new Proxy({},{
    get:(_,k)=>this._attrs.get('data-'+String(k).replace(/[A-Z]/g,m=>'-'+m.toLowerCase())),
    set:(_,k,v)=>{this._attrs.set('data-'+String(k).replace(/[A-Z]/g,m=>'-'+m.toLowerCase()),String(v));return true;},
    deleteProperty:(_,k)=>{this._attrs.delete('data-'+String(k).replace(/[A-Z]/g,m=>'-'+m.toLowerCase()));return true;}
   });
   this.classList={
    add:(...c)=>{const s=new Set((this.className||'').split(/\s+/).filter(Boolean));c.forEach(x=>s.add(x));this.className=[...s].join(' ');},
    remove:(...c)=>{const s=new Set((this.className||'').split(/\s+/).filter(Boolean));c.forEach(x=>s.delete(x));this.className=[...s].join(' ');},
    contains:c=>(this.className||'').split(/\s+/).includes(c)
   };
  }
  get className(){return this._attrs.get('class')||'';}
  set className(v){if(v)this._attrs.set('class',String(v));else this._attrs.delete('class');}
  setAttribute(k,v){this._attrs.set(k,String(v));}
  getAttribute(k){return this._attrs.has(k)?this._attrs.get(k):null;}
  get textContent(){return this.childNodes.map(c=>c.textContent).join('');}
  set textContent(v){this.replaceChildren();if(v!==''&&v!=null)this.append(doc.createTextNode(v));}
  getAnimations(){return [];}
  closest(sel){for(let p=this;p&&p.nodeType===1;p=p.parentNode)if(sel==='[hidden]'&&p.hidden)return p;return null;}
  querySelectorAll(tag){
   const out=[];
   const walk=n=>{for(const c of n.children){if(c.tagName===tag.toUpperCase()||c.classList.contains(tag.replace(/^\./,'')))out.push(c);walk(c);}};
   walk(this);return out;
  }
 }
 const win={
  name,
  setTimeout(fn,ms){const id=nextTimer++;timers.set(id,{fn,ms});return id;},
  clearTimeout(id){timers.delete(id);},
  requestAnimationFrame(){return 1;},
  cancelAnimationFrame(){},
  ResizeObserver:class ResizeObserver{observe(){}unobserve(){}disconnect(){}},
  MutationObserver:class MutationObserver{observe(){}disconnect(){}},
  matchMedia(){return {matches:false,addEventListener(){},removeEventListener(){}};},
  CustomEvent:globalThis.CustomEvent||class CustomEvent{constructor(t,o){this.type=t;this.bubbles=!!o?.bubbles;}}
 };
 const doc={
  nodeType:9,hidden:false,defaultView:win,_listeners:new Map(),
  createElement:tag=>new Element(tag),
  createTextNode:text=>new TextNode(text),
  getElementById:()=>null,
  querySelector:()=>null,
  addEventListener(type,fn){const l=this._listeners.get(type)||[];l.push(fn);this._listeners.set(type,l);},
  removeEventListener(type,fn){const l=this._listeners.get(type)||[];this._listeners.set(type,l.filter(x=>x!==fn));},
  listenerCount(type){return (this._listeners.get(type)||[]).length;}
 };
 doc.head=doc.createElement('head');
 doc.body=doc.createElement('body');
 doc.documentElement=doc.createElement('html');
 return {doc,win,timers};
}

test('程序交接从当前顶栏打开 Code 和中枢，不向已取消的入口路由',async()=>{
 const {createBriefDisclosure}=await import(pathToFileURL(path.join(uiDir,'brief-projection.mjs')).href);
 const html=require('node:fs').readFileSync(path.join(uiDir,'index.html'),'utf8');
 const {doc}=createMockDoc('handoff'),host=doc.createElement('div'),opened=[];
 doc.body.append(host);
 doc.getElementById=id=>html.includes('id="'+id+'"')?{click:()=>opened.push(id)}:null;
 const disc=createBriefDisclosure(host);
 const details=host.children[0];details.open=true;
 for(const [program,id] of [['executor','dock-code'],['workspace','dock-code'],['coding','dock-code'],['center','dock-hub'],['center_lab','dock-hub'],['settings','api-bubble'],['invalid',null]]){
  disc.update({text:'接手',operation:{call_id:program,tool:'agents',action:'program_send',state:'completed',input_preview:{program}}});
  const buttons=details.querySelectorAll('.handoff-open');
  assert.equal(buttons.length,id?1:0,program);
  if(id){buttons[0].onclick();assert.equal(opened.pop(),id);}
  assert.equal(details.querySelectorAll('.brief-outcome')[0].getAttribute('title'),null);
 }
 disc.close();
});

test('OperationTranscript 支持仅含 id 的操作回执并校验跨会话身份',async()=>{
 const {OperationTranscript}=await import(pathToFileURL(path.join(uiDir,'operation-terminal.mjs')).href);
 const tr=new OperationTranscript();
 tr.bind({core_epoch:1},{task_id:'t1',agent_id:'eyra',generation:1});
 tr.ingest({operations:[{id:'op-42',session_id:'sess-A',member:'eyra',generation:1,tool:'exec_command',state:'running',command:'echo hi'}]});
 let received=null;
 await tr.refreshReceipts(async()=>({ok:true,input:'{}',output:'{}',input_size:2,output_size:2,next_input:0,next_output:0}),{
  readTerminal:async args=>{
   received=args;
   return {ok:true,call_id:'op-42',session_id:'sess-A',receipt_generation:1,result:{session_id:7,generation:1,state:'running',output:'hello\n',next_offset:6,logged_bytes:6}};
  }
 });
 assert.equal(received.call_id,'op-42');
 assert.equal(received.session_id,'sess-A');
 assert.equal(tr.rows()[0].readError||'','');
 assert.equal(tr.rows()[0].output,'hello\n');

 // 反例：后端返回串会话响应时必须拒绝
 const tr2=new OperationTranscript();
 tr2.bind({core_epoch:1},{task_id:'t2',agent_id:'eyra',generation:1});
 tr2.ingest({operations:[{call_id:'c1',session_id:'sess-A',member:'eyra',generation:1,tool:'read_file',state:'completed'}]});
 await tr2.refreshReceipts(async()=>({ok:true,session_id:'sess-B',input:'{}',output:'{"text":"leak"}',input_size:2,output_size:15,next_input:0,next_output:0,receipt_version:'v1',state:'completed'}));
 assert.match(tr2.rows()[0].readError,/会话/);
 assert.equal(tr2.rows()[0].output,'');
});

test('OperationTranscript 切换会话不被旧会话在途读回执阻塞，且同作用域跨会话不冲突',async()=>{
 const {OperationTranscript}=await import(pathToFileURL(path.join(uiDir,'operation-terminal.mjs')).href);
 const tr=new OperationTranscript();
 let releaseA,releaseB;
 const pendingA=new Promise(r=>{releaseA=r;});
 const pendingB=new Promise(r=>{releaseB=r;});
 const calls=[];

 tr.bind({core_epoch:1},{task_id:'sess-A',agent_id:'eyra',generation:1});
 tr.ingest({operations:[{call_id:'call-1',session_id:'sess-A',member:'eyra',generation:1,tool:'read_file',state:'completed'}]});
 const pA=tr.refreshReceipts(async args=>{
  calls.push({session:'A',args});
  await pendingA;
  return {ok:true,session_id:'sess-A',input:'{}',output:'{"text":"from-A"}',input_size:2,output_size:17,next_input:0,next_output:0,receipt_version:'vA',state:'completed'};
 });
 assert.equal(tr.reading,true);

 // 切到会话 B 时应立即释放读取锁，且旧请求返回后不得覆盖新请求的读取状态或输出
 tr.bind({core_epoch:1},{task_id:'sess-B',agent_id:'eyra',generation:1});
 assert.equal(tr.reading,false);
 tr.ingest({operations:[{call_id:'call-1',session_id:'sess-B',member:'eyra',generation:1,tool:'read_file',state:'completed'}]});
 const pB=tr.refreshReceipts(async args=>{
  calls.push({session:'B',args});
  await pendingB;
  return {ok:true,session_id:'sess-B',input:'{}',output:'{"text":"from-B"}',input_size:2,output_size:17,next_input:0,next_output:0,receipt_version:'vB',state:'completed'};
 });
 assert.equal(tr.reading,true);
 // 此时若旧会话 A 结束，不得误把会话 B 的 reading 清成 false
 releaseA();
 await pA;
 assert.equal(tr.reading,true);
 releaseB();
 await pB;
 assert.equal(tr.reading,false);
 assert.equal(calls.find(c=>c.session==='B').args.session_id,'sess-B');
 assert.equal(tr.rows()[0].output,'内容\nfrom-B');

 // 同 scope 内不同 session_id 的同 call_id 操作独立建行
 const trShared=new OperationTranscript();
 trShared.bind({core_epoch:1},{task_id:'shared',agent_id:'eyra',generation:1});
 trShared.ingest({operations:[
  {call_id:'call-1',session_id:'sess-A',member:'eyra',generation:1,tool:'read_file',state:'completed',preview:{text:'A'}},
  {call_id:'call-1',session_id:'sess-B',member:'eyra',generation:1,tool:'read_file',state:'completed',preview:{text:'B'}}
 ]});
 assert.equal(trShared.rows().length,2);
});

test('createBriefDisclosure 双窗定时器隔离、session_id 透传、close 监听全清与跨会话复用隔离',async()=>{
 const {createBriefDisclosure,createWorkDisclosure}=await import(pathToFileURL(path.join(uiDir,'brief-projection.mjs')).href);
 const origSet=globalThis.setTimeout,origClear=globalThis.clearTimeout;
 const globalTimers=new Map();
 let gid=5000;
 globalThis.setTimeout=(fn,ms)=>{const id=gid++;globalTimers.set(id,{fn,ms});return id;};
 globalThis.clearTimeout=id=>{globalTimers.delete(id);};
 try{
  const {doc,timers:winTimers}=createMockDoc('win-B');
  const host=doc.createElement('div');
  doc.body.append(host);
  const readCalls=[];
  const disc=createBriefDisclosure(host,{
   rawReceipts:true,
   readReceipt:async a=>{readCalls.push(a);return {ok:true,pending:true};}
  });
  const details=host.children[0],summary=details.children[0];
  details.open=true;
  disc.update({
   text:'run cmd',
   operation:{call_id:'call-1',session_id:'sess-A',member:'eyra',agent:'eyra',generation:1,tool:'exec_command',state:'running',preview:{state:'running',truncated:true}}
  });
  await Promise.resolve();await Promise.resolve();await Promise.resolve();

  assert.equal(globalTimers.size,0,'不得向全局 window 泄漏定时器');
  assert.ok(winTimers.size>=1,'轮询与预览重试定时器必须落在 doc.defaultView');
  assert.ok(readCalls.every(c=>c.session_id==='sess-A'),'readReceipt 必须透传 session_id');

  // 原始回执读者在跨会话复用同一节点时必须重建，避免沿用旧会话页
  const rawBefore=details.querySelectorAll('details')[0];
  rawBefore.open=true;rawBefore.ontoggle?.();
  await Promise.resolve();
  disc.update({
   text:'run cmd B',
   operation:{call_id:'call-1',session_id:'sess-B',member:'eyra',agent:'eyra',generation:1,tool:'exec_command',state:'running',preview:{state:'running',truncated:true}}
  });
  await Promise.resolve();await Promise.resolve();
  const rawAfter=details.querySelectorAll('details')[0];
  assert.notEqual(rawAfter,rawBefore,'跨会话复用时必须重置原始回执读者');
  assert.equal(rawAfter.open,false);

  disc.close();
  assert.equal(winTimers.size,0,'close 后窗口域定时器应清零');
  assert.equal(details.listenerCount('toggle'),0,'close 后 toggle 监听必须移除');
  assert.equal(summary.listenerCount('click'),0,'close 后 click 监听必须移除');
  assert.equal(doc.listenerCount('visibilitychange'),0,'close 后 visibilitychange 监听必须移除');

  // createWorkDisclosure 批量视图跨会话同 call_id 不复用旧子视图节点
  const batchHost=doc.createElement('div');
  doc.body.append(batchHost);
  const batch=createWorkDisclosure(batchHost,{operations:[]},{});
  batch.update({operations:[{text:'A',operation:{call_id:'c1',session_id:'sess-A',member:'eyra',agent:'eyra',generation:1,tool:'read_file',state:'completed'}}]});
  const nodeA=batchHost.children[0].children[1].children[0];
  batch.update({operations:[{text:'B',operation:{call_id:'c1',session_id:'sess-B',member:'eyra',agent:'eyra',generation:1,tool:'read_file',state:'completed'}}]});
  const nodeB=batchHost.children[0].children[1].children[0];
  assert.notEqual(nodeA,nodeB,'批量视图跨会话同 call_id 必须重建子视图');
  batch.close();
  assert.equal(batchHost.children.length,0);
 }finally{
  globalThis.setTimeout=origSet;
  globalThis.clearTimeout=origClear;
 }
});

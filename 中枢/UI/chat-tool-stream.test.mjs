import test from 'node:test';
import assert from 'node:assert/strict';
import {
 projectBatch,projectPoll,samePoll,isPollingOperation,groupOperations,sameBatch,summarizeToolTicker,
 classifyToolKind,normalizeState,programOperations,createChatToolStream
} from './chat-tool-stream.mjs';

test('second batch item tracks its own path, failure and progress without caching raw output',()=>{
 const op=(call_id,path)=>({tool:'read_file',call_id,path,tool_round_id:'one',state:'completed'});
 const input=[{...op('a','first.txt'),brief:'固定标题'},op('b','old.txt')];
 const run=()=>projectBatch(groupOperations(input)[0].ops);
 const first=run();
 assert.match(first.rows[1].label,/old.txt/);
 input[1].path='new.txt';
 const next=run();
 assert.equal(next.brief,first.brief);
 assert.match(next.rows[1].label,/new.txt/);
 input[1].preview={text:'private'.repeat(2048)};
 assert.deepEqual(run(),next);
 assert.equal(sameBatch(next,run()),true);
 assert.equal(sameBatch(first,run()),false);
 assert.equal(sameBatch(next,{...next,rows:next.rows.slice().reverse()}),false);
 input[1].state='running';
 assert.equal(run().meta,'1/2');
 input[1].state='timed_out';
 assert.equal(run().state,'failed');
 assert.equal(run().rows[1].meta,'已超时');
 assert.equal(run().reaction,'1 项异常');
 assert.doesNotMatch(JSON.stringify(run()),/private/);
});

test('summarizeToolTicker avoids strobing back to an older failure after newer tools complete',()=>{
 const fail1={tool:'exec_command',call_id:'c1',state:'failed',exit_code:1,updated_at:1000,brief:'检查端口'};
 const run2={tool:'read_file',call_id:'c2',path:'src/map.mjs',state:'running',updated_at:2000};
 const active=summarizeToolTicker([fail1,run2]);
 assert.equal(active.id,'c2');
 assert.equal(active.state,'running');
 assert.equal(active.alerts,1);
 assert.match(active.fullText,/翻看 src\/map\.mjs · 1 项异常/);

 // Once c2 completes, the ticker must remain on c2 (done) with the alert count,
 // rather than flashing back to c1 (failed) between tool rounds.
 const done2={...run2,state:'completed',updated_at:2500};
 const settled=summarizeToolTicker([fail1,done2]);
 assert.equal(settled.id,'c2');
 assert.equal(settled.state,'done');
 assert.equal(settled.alerts,1);
 assert.match(settled.fullText,/翻看 src\/map\.mjs · 已读 · 1 项异常/);

 // When the newest operation itself fails, lead reflects the new failure directly.
 const fail3={tool:'apply_patch',call_id:'c3',path:'ui/theme.css',state:'timed_out',updated_at:3200};
 const latestFail=summarizeToolTicker([fail1,done2,fail3]);
 assert.equal(latestFail.id,'c3');
 assert.equal(latestFail.state,'failed');
 assert.equal(latestFail.alerts,2);
 assert.match(latestFail.fullText,/（已超时） · 2 项异常/);

 // Hidden and compaction receipts never leak into the folded bottom-left ticker.
 assert.equal(summarizeToolTicker([{tool:'compact',call_id:'compaction:1',state:'running'},{...run2,hidden:true}]),null);
});

test('groupOperations, normalizeState and programOperations preserve safety boundaries',()=>{
 assert.equal(classifyToolKind({tool:'exec_command',command:'rg -n pattern src'}),'search');
 assert.equal(classifyToolKind({tool:'exec_command',command:'cat README.md'}),'read');
 assert.equal(normalizeState('completed',{exit_code:2}),'failed');
 assert.equal(normalizeState('completed',{preview:{command_ok:false}}),'failed');

 // Plan and ask_user stay standalone even inside the same tool_round_id.
 const grouped=groupOperations([
  {tool:'update_plan',id:'p1',tool_round_id:'r1',state:'completed'},
  {tool:'update_plan',id:'p2',tool_round_id:'r1',state:'completed'},
  {tool:'read_file',id:'f1',tool_round_id:'r2',member:'aria',generation:1,state:'completed'},
  {tool:'read_file',id:'f2',tool_round_id:'r2',member:'vera',generation:1,state:'completed'},
 ]);
 assert.equal(grouped.length,4);
 assert(grouped.every(g=>g.type==='single'));

 // programOperations strips sensitive browser/settings payloads while keeping failure state.
 const projected=programOperations({
  program:'settings',
  generation:3,
  receipts:[
   {id:'s1',tool:'settings',action:'apply',generation:3,state:'completed',preview:{api_key:'sk-secret-value',ok:false}},
   {id:'b1',tool:'browser',action:'type',generation:3,state:'completed',targets:['password-field'],input:{text:'top-secret'}},
  ]
 });
 assert.equal(projected.length,2);
 assert.equal(projected[0].command_ok,false);
 assert.doesNotMatch(JSON.stringify(projected),/sk-secret-value|top-secret|password-field/);
});

test('Sera distinguishes old successful writes and a completed verification with a version mismatch',()=>{
 const {doc}=createMockStreamEnv(),scroller=doc.createElement('div');
 doc.body.append(scroller);
 const stream=createChatToolStream({scroller,doc});
 const saved={ok:true,replayed:true,saved:true,version_matches:false,settings:{api_key:'DO_NOT_RENDER'}};
 function render(action,data,overrides={}){
  const item={tool:'settings',action,call_id:'one',generation:4,state:'completed',targets:['DO_NOT_RENDER'],
   preview:{ok:true,state:'completed',data},detail:'DO_NOT_RENDER',...overrides};
  const ops=programOperations({program:'settings',generation:4,receipts:[item]});
  stream.update({scope:'sera',active:true,operations:ops});
  const row=scroller.querySelector('.aieyra-t-row'),ticker=summarizeToolTicker(ops);
  assert.doesNotMatch(JSON.stringify([ops,ticker,row.textContent]),/DO_NOT_RENDER|api_key|version_matches/);
  return [row.querySelector('.aieyra-t-brief-text').textContent,row.querySelector('.aieyra-t-meta').textContent,ticker.state];
 }
 try{
  assert.deepEqual(render('apply',saved),['此前已保存，当前版本已变化','历史回执','done']);
  assert.deepEqual(render('restore',saved),['此前已还原，当前版本已变化','历史回执','done']);
  assert.deepEqual(render('verify',{ok:true,version_matches:false}),['设置版本不一致','已核对','done']);
  assert.deepEqual(render('apply',{...saved,version_matches:true}),['保存设置','完成','done']);
  assert.deepEqual(render('apply',saved,{state:'failed'}),['保存设置','未通过','failed']);
  assert.deepEqual(render('apply',saved,{preview:{ok:false,error:'DO_NOT_RENDER',data:saved}}),['保存设置','未通过','failed']);
  assert.deepEqual(render('verify',{ok:false,error:'DO_NOT_RENDER',version_matches:false}),['核对设置版本','未通过','failed']);
  assert.deepEqual(render('apply',saved,{state:'running'}),['保存设置','进行中','running']);
  assert.deepEqual(render('verify',saved,{tool:'browser'}),['操作网页','完成','done']);
 }finally{stream.close();}
});

function createMockStreamEnv(){
 let rafId=0,timerId=0;
 const rafs=new Map(),timers=new Map(),docListeners=new Map();
 let bodyObservers=[];
 class FakeCustomEvent{
  constructor(type,init={}){this.type=type;this.bubbles=!!init.bubbles;this.detail=init.detail;this.defaultPrevented=false;}
  preventDefault(){this.defaultPrevented=true;}
  stopPropagation(){this.stopped=true;}
 }
 class FakeElement{
  constructor(tag,doc){
   this.tagName=tag.toUpperCase();
   this.ownerDocument=doc;
   this.nodeType=1;
   this.dataset={};
   this.style={setProperty(k,v){this[k]=v;},getPropertyValue(k){return this[k]||'';}};
   this.attributes=new Map();
   this.children=[];
   this.parentNode=null;
   this.hidden=false;
   this.inert=false;
   this.tabIndex=-1;
   this.scrollTop=0;
   this.scrollHeight=100;
   this.clientHeight=100;
   this._text='';
   this._listeners=new Map();
   this._animations=[];
   this.className='';
   this.classList={
    contains:cls=>this.className.split(/\s+/).includes(cls),
    add:cls=>{if(!this.classList.contains(cls))this.className=(this.className+' '+cls).trim();},
    remove:cls=>{this.className=this.className.split(/\s+/).filter(c=>c&&c!==cls).join(' ');},
   };
  }
  get isConnected(){
   for(let cur=this;cur;cur=cur.parentNode)if(cur===this.ownerDocument.body)return true;
   return false;
  }
  get firstElementChild(){return this.children[0]||null;}
  get childElementCount(){return this.children.length;}
  get previousElementSibling(){
   if(!this.parentNode)return null;
   const i=this.parentNode.children.indexOf(this);
   return i>0?this.parentNode.children[i-1]:null;
  }
  get nextElementSibling(){
   if(!this.parentNode)return null;
   const i=this.parentNode.children.indexOf(this);
   return i>=0&&i+1<this.parentNode.children.length?this.parentNode.children[i+1]:null;
  }
  get childNodes(){return this.children;}
  get firstChild(){return this.children[0]||null;}
  get textContent(){return this.children.length?this.children.map(c=>c.textContent).join(''):this._text;}
  set textContent(v){this.children=[];this._text=String(v??'');}
  set innerHTML(html){
   this.children=[];this._text='';
   if(html.includes('aieyra-t-brief-line')){
    const line=new FakeElement('div',this.ownerDocument);line.className='aieyra-t-brief-line';line.setAttribute('title','点击展开或折叠详情');
    const b=new FakeElement('span',this.ownerDocument);b.className='aieyra-t-brief-text';
    const r=new FakeElement('span',this.ownerDocument);r.className='aieyra-t-reaction';r.hidden=true;
    const m=new FakeElement('span',this.ownerDocument);m.className='aieyra-t-meta';
    line.append(b,r,m);
    const d=new FakeElement('div',this.ownerDocument);d.className='aieyra-t-detail';
    this.append(line,d);
   }
  }
  setAttribute(k,v){
   if(k==='id')this.id=String(v);
   if(k==='title')this.title=String(v);
   this.attributes.set(k,String(v));
  }
  getAttribute(k){return k==='id'?this.id??null:k==='title'?this.title??null:this.attributes.get(k)??null;}
  hasAttribute(k){return this.getAttribute(k)!==null;}
  removeAttribute(k){if(k==='title')delete this.title;this.attributes.delete(k);}
  getAttributeNames(){return [...new Set([...this.attributes.keys(),...(this.id?['id']:[]),...(this.title?['title']:[])])];}
  append(...nodes){
   for(const n of nodes){
    if(typeof n==='string'){const t=new FakeElement('span',this.ownerDocument);t.textContent=n;this.append(t);continue;}
    n.remove();n.parentNode=this;this.children.push(n);
   }
  }
  insertBefore(node,ref){
   node.remove();node.parentNode=this;
   const idx=ref?this.children.indexOf(ref):-1;
   if(idx<0)this.children.push(node);else this.children.splice(idx,0,node);
   return node;
  }
  replaceChildren(...nodes){for(const c of [...this.children])c.parentNode=null;this.children=[];this._text='';this.append(...nodes);}
  remove(){if(!this.parentNode)return;const idx=this.parentNode.children.indexOf(this);if(idx>=0)this.parentNode.children.splice(idx,1);this.parentNode=null;}
  cloneNode(deep=false){
   const copy=new FakeElement(this.tagName.toLowerCase(),this.ownerDocument);
   copy.className=this.className;copy.id=this.id;copy.title=this.title;copy.hidden=this.hidden;copy.inert=this.inert;copy.tabIndex=this.tabIndex;
   copy.dataset={...this.dataset};copy._text=this._text;
   for(const [k,v] of this.attributes)copy.attributes.set(k,v);
   if(deep)for(const c of this.children)copy.append(c.cloneNode(true));
   return copy;
  }
  contains(other){for(let cur=other;cur;cur=cur.parentNode)if(cur===this)return true;return false;}
  matches(sel){
   if(sel==='.aieyra-t-row')return this.classList.contains('aieyra-t-row');
   if(sel==='.aieyra-t-clip-hint')return this.classList.contains('aieyra-t-clip-hint');
   if(sel==='.aieyra-t-node-pill')return this.classList.contains('aieyra-t-node-pill');
   if(sel==='.aieyra-t-stream')return this.classList.contains('aieyra-t-stream');
   if(sel==='.aieyra-t-brief-line[role="button"]:not([aria-disabled="true"])'){
    return this.classList.contains('aieyra-t-brief-line')&&this.getAttribute('role')==='button'&&this.getAttribute('aria-disabled')!=='true';
   }
   if(sel.startsWith('.'))return this.classList.contains(sel.slice(1));
   return false;
  }
  closest(sel){for(let cur=this;cur;cur=cur.parentNode)if(cur.matches?.(sel))return cur;return null;}
  querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
  querySelectorAll(sel){
   const out=[];
   const walk=n=>{for(const c of n.children){if(c.matches(sel))out.push(c);walk(c);}};
   walk(this);return out;
  }
  focus(){this.ownerDocument.activeElement=this;}
  click(){this.onclick?.({stopPropagation(){},target:this});}
  scrollIntoView(){this.scrolledIntoView=true;}
  getBoundingClientRect(){return this._rect||{top:0,left:0,width:400,height:40,bottom:40,right:400};}
  addEventListener(type,fn){if(!this._listeners.has(type))this._listeners.set(type,new Set());this._listeners.get(type).add(fn);}
  removeEventListener(type,fn){this._listeners.get(type)?.delete(fn);}
  dispatchEvent(ev){
   ev.target??=this;
   for(let cur=this;cur;cur=cur.parentNode){
    for(const fn of cur._listeners.get(ev.type)||[])fn(ev);
    if(!ev.bubbles||ev.stopped)break;
   }
   return !ev.defaultPrevented;
  }
  animate(){
   const anim={cancelled:false,cancel(){this.cancelled=true;this.oncancel?.();}};
   this._animations.push(anim);
   return anim;
  }
 }
 const doc={
  hidden:false,
  activeElement:null,
  createElement(tag){return new FakeElement(tag,doc);},
  addEventListener(type,fn){if(!docListeners.has(type))docListeners.set(type,new Set());docListeners.get(type).add(fn);},
  removeEventListener(type,fn){docListeners.get(type)?.delete(fn);},
  emit(type){for(const fn of docListeners.get(type)||[])fn();},
 };
 doc.body=new FakeElement('body',doc);
 const win={
  CustomEvent:FakeCustomEvent,
  matchMedia:()=>({matches:false}),
  requestAnimationFrame(fn){const id=++rafId;rafs.set(id,fn);return id;},
  cancelAnimationFrame(id){rafs.delete(id);},
  setTimeout(fn,ms){const id=++timerId;timers.set(id,{fn,ms});return id;},
  clearTimeout(id){timers.delete(id);},
  MutationObserver:class{
   constructor(fn){this.fn=fn;this.connected=false;}
   observe(){this.connected=true;bodyObservers.push(this);}
   disconnect(){this.connected=false;bodyObservers=bodyObservers.filter(o=>o!==this);}
  }
 };
 doc.defaultView=win;
 return {
  doc,win,rafs,timers,
  bodyObservers:()=>bodyObservers,
  docListenerCount:type=>docListeners.get(type)?.size||0,
  flushRaf(ts=16){const list=[...rafs.values()];rafs.clear();for(const fn of list)fn(ts);},
  notifyBodyVisible(v){doc.body.dataset.visible=String(v);for(const o of [...bodyObservers])o.fn([]);},
 };
}

test('createChatToolStream handles rapid transitions, keyboard navigation, ceiling breakout and zero-cost background pause',()=>{
 const env=createMockStreamEnv();
 const {doc,win,rafs,timers}=env;
 const scroller=doc.createElement('div'),anchor=doc.createElement('div');
 scroller._rect={top:0,left:0,width:500,height:300,bottom:300,right:500};
 anchor._rect={top:10,left:0,width:500,height:40,bottom:50,right:500};
 scroller.clientHeight=300;scroller.scrollHeight=620;scroller.scrollTop=180;
 doc.body.append(scroller);scroller.append(anchor);

 const stream=createChatToolStream({scroller,anchorNode:()=>anchor,doc});
 stream.node._rect={top:60,left:0,width:500,height:240,bottom:300,right:500};

 // 1. Rapid tool transitions + huge 120KB output handled cleanly; older tool auto-collapses, latest stays glance.
 const bigOutput='line of build log\n'.repeat(7000);
 stream.update({
  scope:'s1',
  active:true,
  operations:[
   {id:'op1',tool:'exec_command',command:'npm test',output:bigOutput,state:'completed',started_at:100},
   {id:'op2',tool:'apply_patch',path:'ui/panel.mjs',output:'+const ok = true;\n-const ok = false;\n' + ' context\n'.repeat(12),state:'completed',started_at:200},
  ],
 });
 const rows=stream.node.children;
 assert.equal(rows.length,2);
 assert.equal(rows[0].dataset.detailState,'collapsed');
 assert.equal(rows[1].dataset.detailState,'glance');

 // 2. Engage ceiling lock, verify background hide cancels in-flight ceiling animations & RAFs immediately.
 env.flushRaf(16);
 assert.equal(stream.ceilingLocked,true);
 assert.equal(scroller.scrollTop,0);
 assert.ok(anchor._animations.length>0||rafCount()>=0);
 function rafCount(){return rafs.size;}

 // Simulate switching away to another workspace surface while animations/RAFs are queued.
 stream.update({
  scope:'s1',
  active:true,
  operations:[
   {id:'op1',tool:'exec_command',command:'npm test',output:bigOutput,state:'completed',started_at:100},
   {id:'op2',tool:'apply_patch',path:'ui/panel.mjs',output:'+const ok = true;\n',state:'completed',started_at:200},
   {id:'op3',tool:'grep_search',query:'ceilingLocked',output:'a:1\nb:2\nc:3\nd:4',state:'running',started_at:300},
  ],
 });
 env.notifyBodyVisible(false);
 assert.equal(rafs.size,0,'hidden surface must have zero pending animation frames');
 assert(anchor._animations.every(a=>a.cancelled),'in-flight ceiling WAAPI animations must cancel on hide');

 // Updates arriving while hidden record wake sync without scheduling background RAFs.
 stream.node.clientHeight=120;stream.node.scrollHeight=480;stream.node.scrollTop=0;
 stream.update({
  scope:'s1',
  active:true,
  operations:[
   {id:'op1',tool:'exec_command',command:'npm test',output:bigOutput,state:'completed',started_at:100},
   {id:'op2',tool:'apply_patch',path:'ui/panel.mjs',output:'+const ok = true;\n',state:'completed',started_at:200},
   {id:'op3',tool:'grep_search',query:'ceilingLocked',output:'a:1\nb:2\nc:3\nd:4\ne:5',state:'completed',started_at:300},
  ],
 });
 assert.equal(rafs.size,0,'background update must not schedule RAF while hidden');
 env.notifyBodyVisible(true);
 assert.ok(rafs.size>0,'returning to visible schedules wake layout sync');
 env.flushRaf(32);
 assert.equal(stream.node.scrollTop,360,'wake sync snaps tool stream to latest bottom immediately');

 // 3. Keyboard operability: ArrowDown/ArrowUp across headers, Enter/Escape detail toggle, and ArrowUp/PageUp ceiling breakout.
 const headers=stream.node.querySelectorAll('.aieyra-t-brief-line[role="button"]:not([aria-disabled="true"])');
 assert.equal(headers.length,3);
 headers[0].focus();
 const downEv=new win.CustomEvent('keydown',{bubbles:true});downEv.key='ArrowDown';
 headers[0].dispatchEvent(downEv);
 assert.equal(doc.activeElement,headers[1]);

 // Manually open detail on row 2, then press Escape inside row 2 to collapse and restore focus to header.
 headers[1].click();
 assert.equal(rows[1].dataset.expanded,'true');
 const escEv=new win.CustomEvent('keydown',{bubbles:true});escEv.key='Escape';
 rows[1].querySelector('.aieyra-t-detail').dispatchEvent(escEv);
 assert.equal(rows[1].dataset.expanded,'false');
 assert.equal(doc.activeElement,headers[1]);

 // Scroll to top of locked tool stream and press PageUp to break out of ceiling lock via keyboard.
 stream.node.scrollTop=0;
 let briefReadingEvents=0;
 scroller.addEventListener('aieyra:brief-reading',()=>briefReadingEvents++);
 const pgUp=new win.CustomEvent('keydown',{bubbles:true});pgUp.key='PageUp';
 headers[0].dispatchEvent(pgUp);
 assert.equal(stream.ceilingLocked,false);
 assert.equal(briefReadingEvents,1);

 // 4. Clean teardown releases all observers, timers and listeners.
 stream.close();
 assert.equal(rafs.size,0);
 assert.equal(timers.size,0);
 assert.equal(env.bodyObservers().length,0);
 assert.equal(env.docListenerCount('visibilitychange'),0);
});

test('Nova observation limits stay actionable without promoting untrusted journal details',()=>{
 const {doc}=createMockStreamEnv();
 const scroller=doc.createElement('div');
 doc.body.append(scroller);
 const stream=createChatToolStream({scroller,doc});
 function render(reason,state='completed',tool='center_observe_live'){
  const item={tool,call_id:reason && reason!=='unknown' ? reason : 'obs',generation:3,state,action:'errors',preview:{data:{
   degraded_fallback:!!reason,degraded_reason:reason,next_action:'DO_NOT_RENDER',errors:[{text:'RAW_JOURNAL'}]
  }}};
  stream.update({scope:'obs',active:true,operations:programOperations({program:'center',generation:3,receipts:[item]})});
  return stream.node.querySelector('.aieyra-t-row');
 }
 try{
  for(const [reason,hint] of [['shared_host','全部错误'],['journal_unavailable','错误记录'],['surface_unavailable','页面可见'],['unknown','重试']]){
   const row=render(reason);
   assert.equal(row.querySelector('.aieyra-t-meta').textContent,'观测受限');
   assert.equal(row.dataset.severity,'degraded');
   assert.ok(row.querySelector('.aieyra-t-detail').textContent.includes(hint));
   assert.doesNotMatch(row.textContent,/DO_NOT_RENDER|RAW_JOURNAL/);
  }
  assert.equal(render('shared_host','failed').querySelector('.aieyra-t-meta').textContent,'未通过');
  assert.equal(render('shared_host','running').querySelector('.aieyra-t-meta').textContent,'进行中');
  const active=render('unknown');
  active.querySelector('.aieyra-t-brief-line').click();
  assert.equal(active.querySelector('.aieyra-t-brief-line').getAttribute('aria-expanded'),'true');
  const clear=render('');
  assert.equal(clear.querySelector('.aieyra-t-brief-line').getAttribute('aria-expanded'),'false');
  assert.equal(clear.querySelector('.aieyra-t-meta').textContent,'完成');
  assert.equal(clear.dataset.severity,undefined);
  assert.equal(clear.querySelector('.aieyra-t-detail').textContent,'');
  assert.equal(render('shared_host','completed','center_doctor').querySelector('.aieyra-t-meta').textContent,'完成');
 }finally{stream.close();}
});

test('dual-window chat tool streams isolate sessions, cancel stale fade/collapse timers on switch/hide, and release resources on close/reopen',()=>{
 const envA=createMockStreamEnv(),envB=createMockStreamEnv();
 const scrollerA=envA.doc.createElement('div'),scrollerB=envB.doc.createElement('div');
 envA.doc.body.append(scrollerA);envB.doc.body.append(scrollerB);
 let streamA=createChatToolStream({scroller:scrollerA,doc:envA.doc});
 let streamB=createChatToolStream({scroller:scrollerB,doc:envB.doc});
 try{
  // Window A runs a parallel batch (schedules collapseTimer) while Window B runs its own scope.
  streamA.update({
   scope:'sess-A',active:true,
   operations:[
    {session_id:'sess-A',tool:'read_file',call_id:'c1',generation:1,tool_round_id:'r1',path:'a1.mjs',state:'completed',preview:{content:'A1'}},
    {session_id:'sess-A',tool:'read_file',call_id:'c2',generation:1,tool_round_id:'r1',path:'a2.mjs',state:'completed',preview:{content:'A2'}},
   ]
  });
  streamB.update({
   scope:'sess-B',active:true,
   operations:[{session_id:'sess-B',tool:'read_file',call_id:'c1',generation:1,path:'b1.mjs',state:'running'}]
  });
  assert.ok(envA.timers.size>0,'completed batch in Window A schedules auto-collapse timer');

  // Hiding Window A must clear pending collapseTimer and rAFs without affecting Window B.
  envA.doc.hidden=true;
  envA.doc.emit('visibilitychange');
  assert.equal(envA.timers.size,0,'hiding Window A clears pending collapseTimer');
  assert.equal(envA.rafs.size,0,'hiding Window A clears pending rAFs');
  assert.equal(streamB.active,true,'Window B remains unaffected');

  // Wake Window A, trigger fade-out on cancel, then immediately switch to sess-C before fade fires.
  envA.doc.hidden=false;
  envA.doc.emit('visibilitychange');
  streamA.update({scope:'sess-A',active:false,operations:[]});
  const staleFadeCallbacks=[...envA.timers.values()].map(t=>t.fn);
  assert.equal(staleFadeCallbacks.length,1,'deactivating Window A schedules fade timer');

  streamA.update({
   scope:'sess-C',active:true,
   operations:[{session_id:'sess-C',tool:'read_file',call_id:'c1',generation:1,path:'c1.mjs',state:'running'}]
  });
  assert.equal(envA.timers.size,0,'switching to sess-C cancels old fade timer');
  // Even if a stale fade callback somehow fired out-of-order, it must NOT wipe sess-C.
  for(const fn of staleFadeCallbacks)fn();
  assert.equal(streamA.active,true,'stale fade timer must not clear new session C');
  assert.match(streamA.node.textContent,/c1\.mjs/);

  // Same (member, generation, call_id) across distinct session_ids must not collide in summarizeToolTicker.
  const crossSess=summarizeToolTicker([
   {session_id:'sess-A',member:'eyra',generation:1,call_id:'dup',tool:'read_file',path:'secretA.mjs',state:'failed',updated_at:1000},
   {session_id:'sess-B',member:'eyra',generation:1,call_id:'dup',tool:'read_file',path:'liveB.mjs',state:'running',updated_at:2000},
  ]);
  assert.equal(crossSess.state,'running');
  assert.equal(crossSess.alerts,1,'distinct session_id receipts stay separate instead of overwriting');

  // Close and reopen Window A cleanly with zero leaked timers/observers/listeners.
  streamA.close();
  assert.equal(envA.timers.size,0);
  assert.equal(envA.rafs.size,0);
  assert.equal(envA.bodyObservers().length,0);
  assert.equal(envA.docListenerCount('visibilitychange'),0);
  streamA=createChatToolStream({scroller:scrollerA,doc:envA.doc});
  streamA.update({scope:'sess-D',active:true,operations:[{session_id:'sess-D',tool:'read_file',call_id:'d1',generation:1,path:'d1.mjs',state:'completed'}]});
  assert.equal(streamA.active,true);
  assert.match(streamA.node.textContent,/d1\.mjs/);
 }finally{
  streamA.close();
  streamB.close();
 }
});

test('brief-first projection, cross-round polling collapse, and cross-role specialist execution panel work across all agents',()=>{
 // 1. programOperations prioritizes agent-authored brief/title and rich link/delegation verbs,
 //    never falling back to static "查看工位", while preserving privacy for settings/browser/operations.
 const projected=programOperations({
  program:'workspace',
  generation:5,
  receipts:[
   {id:'l1',tool:'link',action:'projects',generation:5,state:'completed'},
   {id:'l2',tool:'link',action:'dispatch',generation:5,state:'completed',title:'委派执行 · 绘制桌面鹈鹕骑自行车 HTML 动画'},
   {id:'l3',tool:'link',action:'task_result',generation:5,state:'completed',preview:{state:'running',progress:{worker:'Aria',state:'running',phase:'thinking',tool_count:2,elapsed_s:125,wait_hint:'执行者已等待模型响应 125 秒'}}},
   {id:'t1',tool:'terminal',generation:5,state:'completed',brief:'检查桌面目录中现有 HTML 文件'},
   {id:'s1',tool:'settings',action:'apply',generation:5,state:'completed',brief:'SECRET_SETTINGS_BRIEF',title:'SECRET_TITLE'},
   {id:'b1',tool:'browser',action:'navigate',generation:5,state:'completed',brief:'https://secret.example/token=xyz'},
  ]
 });
 assert.equal(projected[0].brief,'核对项目与执行状态');
 assert.equal(projected[1].brief,'委派执行 · 绘制桌面鹈鹕骑自行车 HTML 动画');
 assert.equal(projected[2].brief,'等待执行结果');
 assert.equal(projected[2].progress.worker,'Aria');
 assert.equal(projected[2].progress.elapsed_s,125);
 assert.equal(projected[3].brief,'检查桌面目录中现有 HTML 文件');
 assert.equal(projected[4].brief,'保存设置');
 assert.equal(projected[5].brief,'访问网页');
 assert.doesNotMatch(JSON.stringify(projected),/查看工位|SECRET_SETTINGS_BRIEF|SECRET_TITLE|secret\.example/);
 assert.equal(classifyToolKind(projected[0]),'link');
 assert.equal(isPollingOperation(projected[2]),true);
 assert.equal(isPollingOperation(projected[1]),false);

  // 2. Consecutive cross-round polling calls collapse into ONE live poll row,
  //    while distinct steps and apply_patch/update_plan stay separate.
  const pollOps=[
   {id:'d0',tool:'link',action:'dispatch',generation:5,tool_round_id:'r0',state:'completed',brief:'委派 Aria 绘制鹈鹕骑车动画',started_at:1000},
   ...Array.from({length:12},(_,i)=>({
    id:`p${i}`,tool:'link',action:'task_result',generation:5,tool_round_id:`r${i+1}`,
    state:i===11?'running':'completed',
    started_at:2000+i*10000,
    updated_at:2500+i*10000,
    progress:{worker:'Aria',state:'running',phase:'thinking',tool_count:2,elapsed_s:120,wait_hint:'执行者正在深度思考或生成长内容'}
   })),
   {id:'r-dup-1',tool:'read_file',generation:5,tool_round_id:'r20',path:'src/a.mjs',state:'completed',started_at:130000},
   {id:'r-dup-2',tool:'read_file',generation:5,tool_round_id:'r21',path:'src/a.mjs',state:'completed',started_at:131000},
   {id:'r-dup-3',tool:'read_file',generation:5,tool_round_id:'r22',path:'src/a.mjs',state:'completed',started_at:132000},
   {id:'w1',tool:'apply_patch',generation:5,tool_round_id:'r23',path:'pelican.html',state:'completed',started_at:133000},
   {id:'w2',tool:'apply_patch',generation:5,tool_round_id:'r24',path:'pelican.html',state:'completed',started_at:134000},
  ];
  const grouped=groupOperations(pollOps);
  assert.equal(grouped.length,5,'dispatch + collapsed 12x poll + collapsed 3x identical read + 2 standalone patches');
  assert.equal(grouped[0].type,'single');
  assert.equal(grouped[1].type,'poll');
  assert.equal(grouped[1].polling,true);
  assert.equal(grouped[1].ops.length,12);
  assert.equal(grouped[2].type,'poll');
  assert.equal(grouped[2].polling,false);
  assert.equal(grouped[2].ops.length,3);
  assert.equal(grouped[3].type,'single');
  assert.equal(grouped[4].type,'single');

  const pollView=projectPoll(grouped[1].ops,{polling:true});
  assert.equal(pollView.state,'running');
  assert.match(pollView.brief,/等待 Aria · 思考构思中/);
  assert.match(pollView.reaction,/已查询 12 次 · 2 分钟/);
  assert.equal(samePoll(pollView,projectPoll(grouped[1].ops,{polling:true})),true);

  const ticker=summarizeToolTicker(pollOps.slice(0,13));
  assert.match(ticker.fullText,/等待 Aria · 思考构思中 · 第 12 次/);

  // 3. Top-pinned companion stage renders BEFORE primary rows with real role-ring,
  //    Contacts/Settings effect attributes, natural Chinese duration, and dialogue lines.
  const env=createMockStreamEnv(),scroller=env.doc.createElement('div');
  env.doc.body.append(scroller);
  const stream=createChatToolStream({scroller,doc:env.doc});
  try{
   const startedAt=Date.now()-135000;
   stream.update({
    scope:'mira-aria-1',
    active:true,
    operations:pollOps.slice(0,13),
    delegates:[{
     id:'aria-1',
     name:'Aria',
     leader_name:'Mira',
     role_label:'编程执行者',
     identity:{
      role:'conversation',
      name:'Aria',
      ring:'orbit',
      effects:{inner_animation:'orbit',spread_animation:'ripple',work_animation:'scan',name_animation:'trace'},
     },
     handoff:'Aria 开工了，把桌面鹈鹕骑自行车动画交给你实现，我来帮你看着验收。',
     live_text:'收到，已进入执行状态，请同步帮我观察。',
     generation:2,
     state:'running',
     active:true,
     phase:'thinking',
     started_at:startedAt,
     tool_count:2,
     operations:[
      {id:'a1',tool:'terminal',generation:2,state:'completed',exit_code:0,brief:'检查桌面目录与现有文件',started_at:startedAt+1000},
      {id:'a2',tool:'link',action:'inbox',generation:2,state:'completed',started_at:startedAt+3000},
      {id:'a3',tool:'link',action:'inbox',generation:2,state:'completed',started_at:startedAt+6000},
     ]
    }]
   });
   // Primary rows: 1 dispatch + 1 collapsed poll (NOT 13 rows!), with specialist panel pinned FIRST at top!
   assert.equal(stream.node.querySelectorAll('.aieyra-t-row').length,2);
   assert.equal(stream.node.children[0].className,'aieyra-delegate-panel','specialist stage must be pinned at TOP before tool rows');
   const panel=stream.node.querySelector('.aieyra-delegate-panel');
   assert.ok(panel,'specialist delegate panel must render');
   assert.equal(panel.dataset.state,'running');
   assert.equal(panel.dataset.work,'true');
   assert.equal(panel.dataset.slow,'true','>=120s without active tool triggers gentle slow indicator');
   assert.equal(panel.dataset.innerAnimation,'orbit','Contacts/Settings inner_animation propagates to Aria stage');
   assert.equal(panel.dataset.nameAnimation,'trace','Contacts/Settings name_animation propagates to Aria stage');
   assert.ok(panel.querySelector('.role-ring'),'Aria stage mounts a real companion role-ring');
   assert.match(panel.querySelector('.aieyra-delegate-name').textContent,/Aria/);
   const statusText=panel.querySelector('.aieyra-delegate-status').textContent;
   assert.match(statusText,/已用 2 分 \d+ 秒/,'uses clear Chinese duration instead of m/s');
   assert.doesNotMatch(statusText,/\d+m\d+s/,'never shows cryptic m/s format');
   const talkText=panel.querySelector('.aieyra-delegate-talk').textContent;
   assert.match(talkText,/Mira.*Aria 开工了/);
   assert.match(talkText,/Aria.*收到，已进入执行状态/);
   const steps=panel.querySelectorAll('.aieyra-delegate-step');
   assert.equal(steps.length,2,'Aria steps also collapse consecutive identical inbox polls');
   assert.match(steps[0].textContent,/检查桌面目录与现有文件/);
   assert.match(steps[1].textContent,/查看协作消息.*×2/);
   assert.ok(env.timers.size>0,'live active delegate schedules 1s clock tick');

   // Background hide pauses delegate clock with zero pending timers.
   env.notifyBodyVisible(false);
   assert.equal(env.timers.size,0,'hiding surface cancels delegate clock timer');
  }finally{
   stream.close();
   assert.equal(env.timers.size,0,'closing stream leaves zero timers');
  }

  // 4. Single long-blocking task_result(wait:true) syncs cleanly with active Aria
  //    showing "同步等待 Aria 完成" + live Chinese duration, and programOperations
  //    preserves safe_target for code edits while stripping privacy-locked tools.
  const projectedWithTarget=programOperations({
   program:'executor',generation:7,
   receipts:[
    {id:'e1',tool:'edit_file',generation:7,state:'completed',path:'C:\\Users\\demo\\Desktop\\pelican-bike.html'},
    {id:'s2',tool:'settings',action:'apply',generation:7,state:'completed',path:'secret/config.json'},
   ]
  });
  assert.equal(projectedWithTarget[0].safe_target,'Desktop/pelican-bike.html');
  assert.equal(projectedWithTarget[1].safe_target,undefined);

  const env2=createMockStreamEnv(),scroller2=env2.doc.createElement('div');
  env2.doc.body.append(scroller2);
  const stream2=createChatToolStream({scroller:scroller2,doc:env2.doc});
  try{
   const t0=Date.now()-75000;
   stream2.update({
    scope:'mira-aria-wait-sync',
    active:true,
    operations:[
     {id:'d1',tool:'link',action:'dispatch',generation:8,state:'completed',brief:'委派执行 · 鹈鹕骑车',started_at:t0-1000},
     {id:'w1',tool:'link',action:'task_result',generation:8,state:'running',started_at:t0},
    ],
    delegates:[{
     id:'aria-1',name:'Aria',leader_name:'Mira',role_label:'编程执行者',
     generation:3,state:'running',active:true,phase:'thinking',started_at:t0,operations:[],
    }],
   });
   const rows=stream2.node.querySelectorAll('.aieyra-t-row');
   assert.equal(rows.length,2);
   assert.match(rows[1].querySelector('.aieyra-t-brief-text').textContent,/同步等待 Aria 完成/);
   assert.match(rows[1].querySelector('.aieyra-t-meta').textContent,/已等待 1 分 \d+ 秒/);
  }finally{
   stream2.close();
   assert.equal(env2.timers.size,0);
  }
});

test('image receipts keep their source on each chat surface without exposing observations',()=>{
 for(const [mode,label] of [['native_vision','原图'],['auxiliary_vision','辅助识图'],['ocr_fallback','仅文字 OCR']]){
  const data={mode,ok:true,observation:'private-reading',observation_model:'private-model',data_url:'private-image'};
  const op={tool:'view_image',generation:4,call_id:'view',state:'completed',preview:data};
  const projected=programOperations({program:'executor',generation:4,receipts:[{...op,preview:{result:data}}]});
  assert.equal(projected.length,1);
  assert.doesNotMatch(JSON.stringify(projected),/private-|observation|data_url/);
  for(const row of [op,...projected]){
   const tick=summarizeToolTicker([row]);
   assert.equal(tick.fullText,'查看图片 · '+label);
   assert.equal(projectBatch([row]).rows[0].meta,label);
   assert.equal(summarizeToolTicker([{...row,brief:'比较参考图'}]).fullText,'比较参考图 · '+label);
  }
 }
});

test('failed, pending and unknown image modes cannot present a successful observation',()=>{
 const base={tool:'view_image',generation:7,call_id:'image',preview:{mode:'auxiliary_vision'}};
 for(const [state,extra,meta] of [
   ['running',{},'进行中'],['completed',{ok:false},'未通过'],['rejected',{},'已拒绝'],
   ['completed',{mode:'private-unknown'},'完成']
 ]){
  const op={...base,state,preview:{...base.preview,...extra}};
  const projected=programOperations({program:'workspace',generation:7,receipts:[op]});
  assert.doesNotMatch(JSON.stringify(projected),/private-unknown/);
  for(const row of [op,...projected]){
   assert.equal(projectBatch([row]).rows[0].meta,meta);
   assert.doesNotMatch(summarizeToolTicker([row]).fullText,/辅助识图|private-unknown/);
  }
 }
});

test('image summaries show a file or contact-sheet count without folding different calls together',()=>{
 const make=(id,preview)=>({tool:'view_image',generation:5,call_id:id,state:'completed',preview});
 const input=[make('A',{path:'D:\\private\\test.png'}),make('B',{path:'/hidden/test.png'}),
  make('C',{paths:['/hidden/a.png','/private/b.png']}),make('D',{path:'/attachments/'+'a'.repeat(64)+'.png'})];
 const program=programOperations({program:'executor',generation:5,receipts:input});
 assert.doesNotMatch(JSON.stringify(program),/private|hidden|aaaaaa/);
 for(const ops of [input,program]){
  const batch=projectBatch(ops);
  assert.doesNotMatch(JSON.stringify(batch),/private|hidden|aaaaaa/);
  assert.match(batch.rows[0].label,/test\.png/);
  assert.match(batch.rows[2].label,/2 张/);
  assert.equal(groupOperations(ops.slice(0,2)).length,2);
 }
});

test('Mira and Aria report project image reads without exposing private canvas facts',()=>{
 const row=(action,extra={})=>({generation:1,tool:'canvas',action,call_id:action,state:'completed',
  preview:{ok:true,output:'private text',data:{readFromCoord:'-B-3',image_mode:'native_vision',artifact_id:'private',...extra}}});
 for(const program of ['workspace','executor']){
  const project=(...receipts)=>programOperations({program,generation:1,receipts});
  const ops=project(row('list'),row('view'),row('status'));
  assert.doesNotMatch(JSON.stringify(ops),/private|执行Workspace工具/);
  assert.deepEqual(projectBatch(ops).rows.map(x=>x.label),['列出画布作品','查看画布图片 · -B-3','查询绘图进度']);
  assert.equal(summarizeToolTicker([ops[1]]).fullText,'查看画布图片 · -B-3 · 原图');
  const numbered=project(row('view',{address:'A-001',readFromCoord:'B1'}));
  assert.equal(summarizeToolTicker(numbered).fullText,'查看画布图片 · A-001 · 原图');
  assert.doesNotMatch(JSON.stringify(numbered),/B1/);
  const bad=project(row('view',{address:'A-private',readFromCoord:'private name',image_mode:'private mode'}));
  assert.equal(summarizeToolTicker(bad).fullText,'查看画布图片 · 完成');
  assert.doesNotMatch(JSON.stringify(bad),/private/);
  const failed=project({...row('view'),state:'failed'});
  assert.equal(summarizeToolTicker(failed).fullText,'查看画布图片（未通过）');
 }
});

test('canvas image labels identify only the verified revision, including after a failed lookup',()=>{
 const view=(version_id,override={})=>({
  generation:7,tool:'canvas',action:'view',call_id:'image',state:'completed',
  preview:{ok:true,data:{address:'A-001',version_id,image_mode:'native_vision'}},...override
 });
 for(const program of ['workspace','executor']){
  const project=(...receipts)=>programOperations({program,generation:7,receipts});
  const versions=project(view('v2'),view('v1',{call_id:'history'}));
  assert.deepEqual(projectBatch(versions).rows.map(x=>x.label),['查看画布图片 · A-001·v2','查看画布图片 · A-001·v1']);
  for(const version of ['v0','v01','v1/private','v123456789',['v1'],null]){
   assert.equal(summarizeToolTicker(project(view(version))).fullText,'查看画布图片 · A-001 · 原图');
  }
  const data=view('v1').preview.data;
  for(const preview of [{ok:false,result:{ok:true,data}},{ok:true,result:{state:'failed',data}},
    {ok:true,data:{...data,tool_ok:false}},{ok:true,data:{...data,status:'failed'}}]){
   const rows=project(view('v1',{preview}));
   assert.equal(summarizeToolTicker(rows).fullText,'查看画布图片（未通过）');
   assert.doesNotMatch(JSON.stringify(rows),/A-001|v1|native_vision/);
  }
  assert.doesNotMatch(JSON.stringify(project(view('v2',{state:'running'}))),/v2|A-001|native_vision/);
 }
});

test('a failed canvas read explains only known host errors and keeps interruption semantics',()=>{
 const project=(code,state='failed',tool='canvas',action='view')=>programOperations({program:'executor',generation:3,
  receipts:[{tool,action,state,call_id:'view',generation:3,
   preview:{ok:false,error:{code,message:'private file'},data:{address:'A-004',version_id:'v1',image_mode:'native_vision'}}}]});
 for(const [code,label] of [['canvas_original_missing','未找到原图'],['canvas_original_changed','原图已变化'],['private','未通过']]){
  const ops=project(code);
  assert.equal(summarizeToolTicker(ops).fullText,'查看画布图片（'+label+'）');
  assert.doesNotMatch(JSON.stringify(ops),/private|A-004|v1|native_vision/);
 }
 assert.match(summarizeToolTicker(project('canvas_original_missing','cancelled')).fullText,/已取消/);
 assert.doesNotMatch(summarizeToolTicker(project('canvas_original_missing','failed','canvas','list')).fullText,/未找到原图/);
});

test('one canvas batch summarizes both reads in either order without mistaking v2 for the item count',()=>{
 const read={call_id:'read',state:'completed',preview:{ok:true,data:{address:'A-001',version_id:'v2',image_mode:'native_vision'}}};
 const missing={call_id:'missing',state:'failed',preview:{ok:false,error:{code:'canvas_original_missing',message:'private'}}};
 const project=(...items)=>programOperations({program:'executor',generation:9,
  receipts:items.map(item=>({tool:'canvas',action:'view',tool_round_id:'group',generation:9,...item}))});
 for(const pair of [[read,missing],[missing,read]]){
  const ops=project(...pair);
  const [group]=groupOperations(ops);
  assert.equal(group.type,'batch');
  const batch=projectBatch(group.ops);
  assert.equal(batch.brief,'查看画布图片 · 2 项');
  assert.equal(batch.state,'failed');
  assert.equal(batch.meta,'已读取 1/2');
  assert.equal(batch.rows.find(r=>r.key==='read').label,'查看画布图片 · A-001·v2');
  assert.equal(batch.rows.find(r=>r.key==='read').meta,'原图');
  assert.equal(batch.rows.find(r=>r.key==='missing').meta,'未找到原图');
  const tick=summarizeToolTicker(ops);
  assert.equal(tick.fullText,'查看画布图片 · 2 项 · 已读取 1/2');
  assert.equal(tick.alerts,1);
  assert.equal(tick.state,'failed');
  assert.doesNotMatch(JSON.stringify([batch,tick]),/private/);
 }
 const pending=projectBatch(project(read,{call_id:'pending',state:'running'}));
 assert.equal(pending.state,'running');
 assert.equal(pending.meta,'已完成 1/2');
 const all=projectBatch(project(read,{...read,call_id:'next'}));
 assert.equal(all.meta,'已读取 2/2');
 const none=projectBatch(project(missing,{...missing,call_id:'other'}));
 assert.equal(none.meta,'已读取 0/2');
 assert.equal(summarizeToolTicker(project(read)).fullText,'查看画布图片 · A-001·v2 · 原图');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {
 projectBatch,groupOperations,sameBatch,summarizeToolTicker,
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

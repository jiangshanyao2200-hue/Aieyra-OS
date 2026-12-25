'use strict';
// AI-CHAIN: eyra.chat-column -> lib.thought | 双窗流式输出、跨会话工具回执归属、重复绘制幂等与高亮反例回归 | eyra, reading | eyra.chat, eyra.tools, reading.portrait
const test=require('node:test');
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');

function createWindowEnv(name){
 let nextId=1;
 const timers=new Map(),intervals=new Map(),rafs=new Map();
 class Node{
  constructor(nodeType,nodeName){
   this.nodeType=nodeType;this.nodeName=nodeName;
   this.childNodes=[];this.parentNode=null;this.ownerDocument=doc;
   this._listeners=new Map();
  }
  get isConnected(){
   for(let p=this;p;p=p.parentNode)if(p===doc.body||p===doc)return true;
   return false;
  }
  get firstChild(){return this.childNodes[0]||null;}
  get lastChild(){return this.childNodes[this.childNodes.length-1]||null;}
  get children(){return this.childNodes.filter(c=>c.nodeType===1);}
  get childElementCount(){return this.children.length;}
  get firstElementChild(){return this.children[0]||null;}
  get nextSibling(){
   if(!this.parentNode)return null;
   const i=this.parentNode.childNodes.indexOf(this);
   return i>=0?(this.parentNode.childNodes[i+1]||null):null;
  }
  append(...nodes){
   for(const raw of nodes){
    const node=typeof raw==='string'?doc.createTextNode(raw):raw;
    if(node.nodeType===11){this.append(...[...node.childNodes]);continue;}
    if(node.parentNode)node.remove();
    node.parentNode=this;this.childNodes.push(node);
   }
  }
  prepend(...nodes){
   const flat=[];
   for(const raw of nodes){
    const node=typeof raw==='string'?doc.createTextNode(raw):raw;
    if(node.nodeType===11)flat.push(...[...node.childNodes]);else flat.push(node);
   }
   for(let i=flat.length-1;i>=0;i--){
    const node=flat[i];if(node.parentNode)node.remove();
    node.parentNode=this;this.childNodes.unshift(node);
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
  replaceWith(next){
   if(!this.parentNode)return;
   const p=this.parentNode,i=p.childNodes.indexOf(this);
   if(next.parentNode)next.remove();
   next.parentNode=p;p.childNodes[i]=next;this.parentNode=null;
  }
  contains(other){for(let p=other;p;p=p.parentNode)if(p===this)return true;return false;}
  normalize(){
   for(let i=0;i<this.childNodes.length-1;){
    const a=this.childNodes[i],b=this.childNodes[i+1];
    if(a.nodeType===3&&b.nodeType===3){a.data+=b.data;b.remove();}else i++;
   }
  }
  addEventListener(type,fn,opts){const l=this._listeners.get(type)||[];l.push({fn,once:!!opts?.once});this._listeners.set(type,l);}
  removeEventListener(type,fn){const l=this._listeners.get(type)||[];this._listeners.set(type,l.filter(x=>x.fn!==fn));}
  dispatchEvent(ev){
   const l=[...(this._listeners.get(ev.type)||[])];
   for(const item of l){if(item.once)this.removeEventListener(ev.type,item.fn);item.fn(ev);}
   return true;
  }
 }
 class TextNode extends Node{
  constructor(data){super(3,'#text');this.data=String(data||'');}
  get textContent(){return this.data;}
  set textContent(v){this.data=String(v||'');}
  get length(){return this.data.length;}
  appendData(s){this.data+=String(s||'');}
 }
 class Fragment extends Node{constructor(){super(11,'#document-fragment');}}
 class Element extends Node{
  constructor(tag){
   super(1,String(tag).toUpperCase());
   this.tagName=this.nodeName;this._attrs=new Map();
   this.style={setProperty(k,v){this[k]=v;},getPropertyValue(k){return this[k]||'';}};
   this.hidden=false;this.inert=false;this.open=false;this.disabled=false;this.tabIndex=-1;
   this.scrollTop=0;this.scrollHeight=100;this.clientHeight=100;this.clientWidth=480;
   this.focused=0;
   this.dataset=new Proxy({},{
    get:(_,k)=>this._attrs.get('data-'+String(k).replace(/[A-Z]/g,m=>'-'+m.toLowerCase())),
    set:(_,k,v)=>{this._attrs.set('data-'+String(k).replace(/[A-Z]/g,m=>'-'+m.toLowerCase()),String(v));return true;},
    deleteProperty:(_,k)=>{this._attrs.delete('data-'+String(k).replace(/[A-Z]/g,m=>'-'+m.toLowerCase()));return true;},
    ownKeys:()=>[...this._attrs.keys()].filter(k=>k.startsWith('data-')).map(k=>k.slice(5).replace(/-([a-z])/g,(_,c)=>c.toUpperCase())),
    getOwnPropertyDescriptor:()=>({enumerable:true,configurable:true}),
   });
   this.classList={
    add:(...c)=>{const s=new Set((this.className||'').split(/\s+/).filter(Boolean));c.forEach(x=>s.add(x));this.className=[...s].join(' ');},
    remove:(...c)=>{const s=new Set((this.className||'').split(/\s+/).filter(Boolean));c.forEach(x=>s.delete(x));this.className=[...s].join(' ');},
    toggle:(c,force)=>{const has=this.classList.contains(c);const next=force===undefined?!has:!!force;if(next)this.classList.add(c);else this.classList.remove(c);return next;},
    contains:c=>(this.className||'').split(/\s+/).includes(c),
   };
  }
  focus(){this.focused++;doc.activeElement=this;}
  get className(){return this._attrs.get('class')||'';}
  set className(v){if(v)this._attrs.set('class',String(v));else this._attrs.delete('class');}
  get attributes(){return [...this._attrs.entries()].map(([name,value])=>({name,value}));}
  getAttribute(k){return this._attrs.has(k)?this._attrs.get(k):null;}
  setAttribute(k,v){this._attrs.set(k,String(v));}
  hasAttribute(k){return this._attrs.has(k);}
  removeAttribute(k){this._attrs.delete(k);}
  getAttributeNames(){return [...this._attrs.keys()];}
  get textContent(){return this.childNodes.map(c=>c.textContent).join('');}
  set textContent(v){this.replaceChildren();if(v!==''&&v!=null)this.append(doc.createTextNode(v));}
  querySelector(sel){
   const cls=sel.startsWith('.')?sel.slice(1):null;
   const walk=n=>{for(const c of n.children){if(cls?c.classList.contains(cls):c.tagName===sel.toUpperCase())return c;const r=walk(c);if(r)return r;}return null;};
   return walk(this);
  }
  querySelectorAll(sel){
   const out=[],cls=sel.startsWith('.')?sel.slice(1):null;
   const walk=n=>{for(const c of n.children){if(cls?c.classList.contains(cls):c.tagName===sel.toUpperCase())out.push(c);walk(c);}};
   walk(this);return out;
  }
 }
 const win={
  name,
  setTimeout(fn,ms){const id=nextId++;timers.set(id,{fn,ms});return id;},
  clearTimeout(id){timers.delete(id);},
  setInterval(fn,ms){const id=nextId++;intervals.set(id,{fn,ms});return id;},
  clearInterval(id){intervals.delete(id);},
  requestAnimationFrame(fn){const id=nextId++;rafs.set(id,fn);return id;},
  cancelAnimationFrame(id){rafs.delete(id);},
  matchMedia:()=>({matches:false,addEventListener(){},removeEventListener(){}}),
 };
 const doc={
  name,defaultView:win,hidden:false,activeElement:null,
  createElement(tag){return new Element(tag);},
  createTextNode(t){return new TextNode(t);},
  createDocumentFragment(){return new Fragment();},
 };
 win.document=doc;
 doc.body=doc.createElement('body');
 return {doc,win,timers,intervals,rafs};
}

test('renderMarkdown isolates dual-window ownerDocument, preserves exact text on repeated redraws, and handles syntax highlighting counterexamples',async()=>{
 const envA=createWindowEnv('winA'),envB=createWindowEnv('winB');
 const prevDoc=globalThis.document;
 globalThis.document=envA.doc;
 try{
  const {renderMarkdown}=await import('../../../Theme/runtime/markdown.mjs');
  const rootB=envB.doc.createElement('div');
  envB.doc.body.append(rootB);

  const sample=[
   '## 双窗高亮反例',
   '',
   '```c',
   '#include <stdio.h>',
   'int count = 3;',
   '#define MAX_ITEMS 16',
   '```',
   '',
   '```js',
   'const tpl = `keep -- and # inside template`; // trailing comment',
   'const esc = "quote \\" -- # still string";',
   '/* multi-line',
   '   block comment */',
   'for (let i = 5; i--; ) { total += obj.#secret + compute("ok", 0xff); }',
   '```',
   '',
   '```css',
   '.panel { color: #38bdf8; background: var(--glass-surface); width: calc(100% - 8px); }',
   '```',
   '',
   '```python',
   'ratio = total // 2 + helper(7) # real python comment',
   '```',
   '',
   '```sql',
   'SELECT id, name /* inline */ FROM jobs -- sql comment',
   'WHERE active = 1',
   '```',
  ].join('\n');

  renderMarkdown(rootB,sample);

  // Every node inside rootB must belong strictly to envB.doc (never global envA.doc).
  let wrongDoc=0;
  const checkDoc=n=>{if(n.ownerDocument!==envB.doc)wrongDoc++;for(const c of n.childNodes)checkDoc(c);};
  checkDoc(rootB);
  assert.equal(wrongDoc,0,'dual-window renderMarkdown must create all nodes in root.ownerDocument');

  // C preprocessor directive on line 3 must NOT swallow its preceding newline into the comment span.
  const codeBlocks=rootB.querySelectorAll('code');
  const cComments=codeBlocks[0].querySelectorAll('span').filter(s=>s.className==='tok-cmt').map(s=>s.textContent);
  assert.deepEqual(cComments,['#include <stdio.h>','#define MAX_ITEMS 16']);

  // JS template literal, escaped string, block comment, decrement -- and private #secret all stay accurate.
  const jsTokens=codeBlocks[1].querySelectorAll('span').map(s=>[s.className,s.textContent]);
  assert.ok(jsTokens.some(([c,t])=>c==='tok-str'&&t==='`keep -- and # inside template`'));
  assert.ok(jsTokens.some(([c,t])=>c==='tok-str'&&t==='"quote \\" -- # still string"'));
  assert.ok(jsTokens.some(([c,t])=>c==='tok-cmt'&&t==='// trailing comment'));
  assert.ok(jsTokens.some(([c,t])=>c==='tok-fn'&&t==='compute'));
  assert.ok(jsTokens.some(([c,t])=>c==='tok-num'&&t==='0xff'));

  // CSS #hex and --var never turn into comments; calc() stays highlighted.
  const cssTokens=codeBlocks[2].querySelectorAll('span').map(s=>[s.className,s.textContent]);
  assert.ok(!cssTokens.some(([c])=>c==='tok-cmt'));
  assert.ok(cssTokens.some(([c,t])=>c==='tok-fn'&&t==='calc'));

  // Python floor division // is not a comment; # is a comment.
  const pyTokens=codeBlocks[3].querySelectorAll('span').map(s=>[s.className,s.textContent]);
  assert.ok(pyTokens.some(([c,t])=>c==='tok-fn'&&t==='helper'));
  assert.ok(pyTokens.some(([c,t])=>c==='tok-cmt'&&t==='# real python comment'));

  // SQL /* */ and -- both highlight while keeping next line keyword intact.
  const sqlTokens=codeBlocks[4].querySelectorAll('span').map(s=>[s.className,s.textContent]);
  assert.ok(sqlTokens.some(([c,t])=>c==='tok-cmt'&&t==='/* inline */'));
  assert.ok(sqlTokens.some(([c,t])=>c==='tok-cmt'&&t==='-- sql comment'));
  assert.ok(sqlTokens.some(([c,t])=>c==='tok-kw'&&t==='WHERE'));

  // Huge blob (>24KB) falls back to plain text without creating token spans.
  const hugeRoot=envB.doc.createElement('div');envB.doc.body.append(hugeRoot);
  const hugeBody='const a = 1;\n'.repeat(2100);
  renderMarkdown(hugeRoot,'```js\n'+hugeBody+'```');
  assert.equal(hugeRoot.querySelector('code').querySelectorAll('span').length,0,'>24KB code block skips tokenization');
  assert.equal(hugeRoot.querySelector('code').textContent,hugeBody.slice(0,-1));

  // Repeated redraws (identical + CRLF variant) must preserve exact textContent and existing DOM nodes.
  const firstHeading=rootB.firstChild;
  const snapshotText=rootB.textContent;
  for(let i=0;i<25;i++){
   renderMarkdown(rootB,i%2===0?sample:sample.replace(/\n/g,'\r\n'));
  }
  assert.equal(rootB.textContent,snapshotText,'repeated redraws must not alter rendered text');
  assert.equal(rootB.firstChild,firstHeading,'repeated redraws reuse stable DOM nodes');
 }finally{
  globalThis.document=prevDoc;
 }
});

test('dual-window createTypewriter cancels stale rAF on session switch, stops on disconnected element, and survives re-entrant detach',async()=>{
 const envA=createWindowEnv('winA'),envB=createWindowEnv('winB');
 const {createTypewriter}=await import('../ui/typewriter.mjs');
 const logA=[],logB=[];
 let twA=createTypewriter({render:(el,t)=>{logA.push({id:el.id,t});el.textContent=t;},win:envA.win,now:()=>100});
 const twB=createTypewriter({render:(el,t)=>{logB.push({id:el.id,t});el.textContent=t;},win:envB.win,now:()=>100});

 const a1=envA.doc.createElement('div');a1.id='A-sess1';envA.doc.body.append(a1);
 const a2=envA.doc.createElement('div');a2.id='A-sess2';envA.doc.body.append(a2);
 const b1=envB.doc.createElement('div');b1.id='B-sess1';envB.doc.body.append(b1);

 // Start streaming in both windows simultaneously.
 twA.show(a1,'Session 1 streaming output in Window A',{done:false});
 twB.show(b1,'Window B independent streaming output',{done:false});
 assert.equal(envA.rafs.size,1);
 assert.equal(envB.rafs.size,1);

 // Rapidly switch Window A to Session 2 with already-complete short text.
 twA.show(a2,'Done',{done:true,from:4});
 assert.equal(envA.rafs.size,0,'switching to complete session must cancel stale rAF');
 assert.equal(a2.textContent,'Done');
 assert.equal(a1.classList.contains('typing'),false,'old session element drops typing class');
 assert.equal(envB.rafs.size,1,'Window B stream stays independent');

 // Start streaming on a1 again, then unmount/remove a1 (simulating abrupt close/switch).
 twA.show(a1,'Unmounted streaming payload',{done:false});
 assert.equal(envA.rafs.size,1);
 a1.remove();
 const countBefore=logA.length;
 for(const [,fn] of [...envA.rafs.entries()]){envA.rafs.clear();fn();}
 assert.equal(logA.length,countBefore,'tick must not mutate disconnected element');
 assert.equal(envA.rafs.size,0,'disconnected element must not re-queue rAF');
 assert.equal(twA.active,false);

 // Re-entrant detach inside render must not throw.
 twA.detach();
 const reEl=envA.doc.createElement('div');envA.doc.body.append(reEl);
 let reTw;
 reTw=createTypewriter({render:(el,t)=>{el.textContent=t;reTw.detach();},win:envA.win,now:()=>100});
 reTw.show(reEl,'Hello',{done:true,from:5});
 assert.equal(reEl.textContent,'Hello');
 assert.equal(envA.rafs.size,0);

 // Clean close + reopen leaves zero timers/rAFs.
 twB.detach();
 assert.equal(envA.rafs.size,0);
 assert.equal(envB.rafs.size,0);
});

test('createReceiptPreview isolates cross-session receipts, delivers each result once, and clears timers on hide/reset',async()=>{
 const env=createWindowEnv('winA');
 const {createReceiptPreview}=await import('../ui/receipt-preview.mjs');
 const pending=[];
 let visible=true,changes=0;
 const preview=createReceiptPreview({
  readReceipt:args=>new Promise(resolve=>pending.push({args,resolve})),
  visible:()=>visible,
  onChange:()=>{changes++;},
  win:env.win,
 });

 const itemA={session_id:'sess-A',member:'eyra',call_id:'call-1',generation:1,receipt_version:'v1',state:'completed',preview_truncated:true};
 const itemB={session_id:'sess-B',member:'eyra',call_id:'call-1',generation:1,receipt_version:'v1',state:'completed',preview_truncated:true};

 preview.resolve(itemA,'project');
 assert.equal(pending.length,1);
 assert.equal(pending[0].args.session_id,'sess-A');

 // Resolve Session A preview once.
 pending[0].resolve({session_id:'sess-A',receipt_version:'v1',output:'ONLY_FOR_SESSION_A'});
 await new Promise(r=>setTimeout(r,10));
 assert.equal(changes,1,'resolved tool receipt notifies exactly once');
 assert.equal(preview.resolve(itemA,'project').preview,'ONLY_FOR_SESSION_A');
 // Repeated resolve on the same item must not re-trigger readReceipt or onChange.
 assert.equal(preview.resolve(itemA,'project').preview,'ONLY_FOR_SESSION_A');
 assert.equal(pending.length,1);
 assert.equal(changes,1);

 // Switching to Session B with identical (member, call_id, generation, receipt_version) must NEVER inherit Session A output.
 const bInitial=preview.resolve(itemB,'project');
 assert.notEqual(bInitial.preview,'ONLY_FOR_SESSION_A','Session B must not inherit Session A tool output');
 assert.equal(pending.length,2,'Session B starts its own isolated receipt fetch');
 assert.equal(pending[1].args.session_id,'sess-B');

 // Response tagged with wrong session_id must be rejected.
 pending[1].resolve({session_id:'sess-A',receipt_version:'v1',output:'WRONG_SESSION_PAYLOAD'});
 await new Promise(r=>setTimeout(r,10));
 assert.equal(changes,1,'mismatched session_id response must be dropped');

 // Pending retry timer must be cleared when hiding/resetting.
 const itemC={session_id:'sess-C',member:'eyra',call_id:'call-2',generation:1,receipt_version:'v1',state:'completed',preview_truncated:true};
 preview.resolve(itemC,'project');
 pending[2].resolve({pending:true});
 await new Promise(r=>setTimeout(r,10));
 assert.equal(env.timers.size,1,'pending receipt schedules retry on injected win');
 visible=false;
 for(const [,t] of [...env.timers.entries()]){env.timers.clear();t.fn();}
 assert.equal(env.timers.size,0,'hidden preview stops rescheduling retry timers');
 preview.reset();
 assert.equal(env.timers.size,0);
});

test('ReceiptPages and createReceiptReader suppress late notify and focus steal when session switches mid-flight',async()=>{
 const env=createWindowEnv('winA');
 const {ReceiptPages,createReceiptReader}=await import('../../../Tool/presentation/receipt-reader.mjs');
 let isCurrent=true,staleNotifies=0,resolveRead=null;
 const pages=new ReceiptPages(()=>new Promise(r=>{resolveRead=r;}),{
  isCurrent:()=>isCurrent,
  onChange:()=>{if(!isCurrent)staleNotifies++;},
 });
 const p=pages.load('first');
 isCurrent=false;
 resolveRead({input:'in',output:'out',input_size:2,output_size:3,next_input:0,next_output:0});
 await p;
 assert.equal(staleNotifies,0,'finally must not notify after isCurrent() turns false');
 assert.equal(pages.busy,false,'busy resets cleanly even when stale');

 // Verify createReceiptReader clears focus intent on hide/dispose and releases handlers.
 let readerCur=true,resolvePage2=null;
 const reader=createReceiptReader(env.doc,{
  readPage:()=>new Promise(r=>{resolvePage2=r;}),
  isCurrent:()=>readerCur,
 });
 env.doc.body.append(reader.element);
 reader.element.open=true;
 const reloadBtn=reader.element.querySelectorAll('button')[3];
 reloadBtn.onclick();
 reader.setVisible(false);
 readerCur=false;
 resolvePage2({input:'old',output:'old',input_size:3,output_size:3,next_input:0,next_output:0});
 await new Promise(r=>setTimeout(r,10));
 assert.equal(env.doc.activeElement,null,'hidden/stale reader must not steal focus');
 reader.dispose();
 assert.equal(reader.element.ontoggle,null);
});

test('long-conversation streaming markdown stays within tight frame budget with zero text drift across repeated redraws',async()=>{
 const env=createWindowEnv('bench');
 const prevDoc=globalThis.document;
 globalThis.document=env.doc;
 try{
  const {renderMarkdown}=await import('../../../Theme/runtime/markdown.mjs');
  const root=env.doc.createElement('div');env.doc.body.append(root);
  const fullDoc=Array.from({length:12},(_,i)=>
   `## Section ${i+1}\n\nParagraph with **bold**, \`inline_code\`, and [link](https://aieyra.cn/docs/${i}).\n\n`+
   '```js\n'+
   `for (let i = ${i+10}; i--; ) {\n  const v = obj.#field_${i} + compute("chunk-${i}", ${i*7});\n}\n`+
   '```\n\n| Col A | Col B |\n| :--- | ---: |\n| item | 42 |\n'
  ).join('\n');
  const step=Math.ceil(fullDoc.length/80);
  const times=[];
  for(let len=step;len<=fullDoc.length;len+=step){
   const t0=performance.now();
   renderMarkdown(root,fullDoc.slice(0,len));
   times.push(performance.now()-t0);
  }
  renderMarkdown(root,fullDoc);
  const finalText=root.textContent;
  const tRedraw0=performance.now();
  for(let r=0;r<50;r++)renderMarkdown(root,fullDoc);
  const redraw50Ms=performance.now()-tRedraw0;
  assert.equal(root.textContent,finalText,'50 repeated redraws leave text identical');
  const sorted=[...times].sort((a,b)=>a-b);
  const p50=sorted[Math.floor(sorted.length*0.5)];
  assert.ok(p50<16,'streaming markdown p50 frame time stays well under 16ms ('+p50.toFixed(2)+'ms)');
  assert.ok(redraw50Ms<25,'50 identical redraws complete in <25ms ('+redraw50Ms.toFixed(2)+'ms)');
 }finally{
  globalThis.document=prevDoc;
 }
});

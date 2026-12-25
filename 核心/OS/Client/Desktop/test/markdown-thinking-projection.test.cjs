'use strict';
// AI-CHAIN: eyra.chat-column -> lib.thought | Markdown 高亮边界、思考流定时器与裁剪竞态及工具投影跨窗口计时器回归 | foundation, eyra | foundation.thought, eyra.chat, eyra.tools
const test=require('node:test');
const assert=require('node:assert/strict');

function createMiniDom(){
 class Node{
  constructor(nodeType,nodeName){
   this.nodeType=nodeType;this.nodeName=nodeName;this.childNodes=[];this.parentNode=null;
   this.ownerDocument=null;this.listeners=new Map();
  }
  get isConnected(){let p=this;while(p){if(p===doc.body||p===doc)return true;p=p.parentNode;}return false;}
  get firstChild(){return this.childNodes[0]||null;}
  get lastChild(){return this.childNodes[this.childNodes.length-1]||null;}
  get children(){return this.childNodes.filter(c=>c.nodeType===1);}
  get childElementCount(){return this.children.length;}
  get firstElementChild(){return this.children[0]||null;}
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
  normalize(){
   for(let i=0;i<this.childNodes.length-1;){
    const a=this.childNodes[i],b=this.childNodes[i+1];
    if(a.nodeType===3&&b.nodeType===3){a.data+=b.data;b.remove();}else i++;
   }
  }
  addEventListener(type,fn,opts){
   const list=this.listeners.get(type)||[];
   list.push({fn,once:!!opts?.once});this.listeners.set(type,list);
  }
  dispatch(type){
   const list=[...(this.listeners.get(type)||[])];
   for(const item of list){
    if(item.once){const cur=this.listeners.get(type)||[];this.listeners.set(type,cur.filter(x=>x!==item));}
    item.fn({type,target:this});
   }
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
   this.tagName=this.nodeName;this._attrs=new Map();this.style={};this.hidden=false;this.offsetHeight=24;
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
    contains:c=>(this.className||'').split(/\s+/).includes(c),
   };
  }
  get className(){return this._attrs.get('class')||'';}
  set className(v){if(v)this._attrs.set('class',String(v));else this._attrs.delete('class');}
  get attributes(){return [...this._attrs.entries()].map(([name,value])=>({name,value}));}
  getAttribute(k){return this._attrs.has(k)?this._attrs.get(k):null;}
  setAttribute(k,v){this._attrs.set(k,String(v));}
  hasAttribute(k){return this._attrs.has(k);}
  removeAttribute(k){this._attrs.delete(k);}
  getAttributeNames(){return [...this._attrs.keys()];}
  get textContent(){return this.childNodes.map(c=>c.textContent).join('');}
  set textContent(v){this.replaceChildren(v===''?[]:doc.createTextNode(v));}
  closest(sel){
   if(sel==='[data-thought-animation]'){let p=this;while(p){if(p._attrs?.has('data-thought-animation'))return p;p=p.parentNode;}}
   return null;
  }
  querySelector(sel){
   const cls=sel.startsWith('.')?sel.slice(1):null;
   const walk=n=>{
    for(const c of n.children){
     if(cls&&c.classList.contains(cls))return c;
     if(!cls&&c.tagName===sel.toUpperCase())return c;
     const sub=walk(c);if(sub)return sub;
    }
    return null;
   };
   return walk(this);
  }
  querySelectorAll(sel){
   const out=[],cls=sel.startsWith('.')?sel.slice(1):null;
   const walk=n=>{for(const c of n.children){if((cls&&c.classList.contains(cls))||(!cls&&c.tagName===sel.toUpperCase()))out.push(c);walk(c);}};
   walk(this);return out;
  }
 }
 let nextId=1;
 const timers=new Map(),intervals=new Map(),rafs=new Map();
 const win={
  setTimeout(fn,ms){const id=nextId++;timers.set(id,{fn,ms});return id;},
  clearTimeout(id){timers.delete(id);},
  setInterval(fn,ms){const id=nextId++;intervals.set(id,{fn,ms});return id;},
  clearInterval(id){intervals.delete(id);},
  requestAnimationFrame(fn){const id=nextId++;rafs.set(id,fn);return id;},
  cancelAnimationFrame(id){rafs.delete(id);},
 };
 const doc={
  defaultView:win,
  createElement(tag){const el=new Element(tag);el.ownerDocument=doc;return el;},
  createTextNode(t){const n=new TextNode(t);n.ownerDocument=doc;return n;},
  createDocumentFragment(){const f=new Fragment();f.ownerDocument=doc;return f;},
 };
 doc.body=doc.createElement('body');
 return {doc,win,timers,intervals,rafs};
}

test('markdown syntax highlighter preserves highlighting after # and -- in JS/CSS and // in Python',async()=>{
 const {doc}=createMiniDom();
 const prevDoc=globalThis.document;
 globalThis.document=doc;
 try{
  const {renderMarkdown}=await import('../../../Theme/runtime/markdown.mjs');
  const root=doc.createElement('div');
  doc.body.append(root);

  // JS line with decrement `--` and private field `#secret` followed by keyword, string, number and call
  const jsMd='```js\nfor (let i = 10; i--; ) { const x = obj.#secret + compute("ok", 42); }\n```';
  renderMarkdown(root,jsMd);
  const jsCode=root.querySelector('code');
  assert.equal(jsCode.textContent,'for (let i = 10; i--; ) { const x = obj.#secret + compute("ok", 42); }');
  const jsTokens=jsCode.querySelectorAll('span').map(s=>[s.className,s.textContent]);
  assert.ok(jsTokens.some(([c,t])=>c==='tok-kw'&&t==='const'),'const after i-- must still be highlighted');
  assert.ok(jsTokens.some(([c,t])=>c==='tok-fn'&&t==='compute'),'compute() after #secret must still be highlighted');
  assert.ok(jsTokens.some(([c,t])=>c==='tok-str'&&t==='"ok"'),'string after #secret must still be highlighted');
  assert.ok(jsTokens.some(([c,t])=>c==='tok-num'&&t==='42'),'number after #secret must still be highlighted');

  // CSS line with hex color `#fff` and custom property `--glass-surface`
  const cssRoot=doc.createElement('div');doc.body.append(cssRoot);
  renderMarkdown(cssRoot,'```css\n.card { color: #fff; background: var(--glass-surface); width: calc(100% - 12px); }\n```');
  const cssTokens=cssRoot.querySelector('code').querySelectorAll('span').map(s=>[s.className,s.textContent]);
  assert.ok(!cssTokens.some(([c])=>c==='tok-cmt'),'CSS #fff and --glass-surface must not become comments');
  assert.ok(cssTokens.some(([c,t])=>c==='tok-kw'&&t==='var'),'var after #fff must remain highlighted');
  assert.ok(cssTokens.some(([c,t])=>c==='tok-fn'&&t==='calc'),'calc() after --glass-surface must remain highlighted');

  // Python floor division `//` must not become a C-style comment, while `#` remains comment
  const pyRoot=doc.createElement('div');doc.body.append(pyRoot);
  renderMarkdown(pyRoot,'```python\nval = total // 2 + calc(3) # note\n```');
  const pyTokens=pyRoot.querySelector('code').querySelectorAll('span').map(s=>[s.className,s.textContent]);
  assert.ok(pyTokens.some(([c,t])=>c==='tok-fn'&&t==='calc'),'Python call after // must not be swallowed as comment');
  assert.ok(pyTokens.some(([c,t])=>c==='tok-cmt'&&t==='# note'),'Python # comment must be highlighted');

  // SQL `--` comment works while keeping subsequent lines intact
  const sqlRoot=doc.createElement('div');doc.body.append(sqlRoot);
  renderMarkdown(sqlRoot,'```sql\nSELECT 1 -- keep\nFROM users\n```');
  const sqlTokens=sqlRoot.querySelector('code').querySelectorAll('span').map(s=>[s.className,s.textContent]);
  assert.ok(sqlTokens.some(([c,t])=>c==='tok-cmt'&&t==='-- keep'));
  assert.ok(sqlTokens.some(([c,t])=>c==='tok-kw'&&t==='FROM'));
 }finally{
  globalThis.document=prevDoc;
 }
});

test('createThoughtView clears title timers and cipher intervals on detach and prevents trim/animationend text resurrection',async()=>{
 const {doc,timers,intervals,rafs}=createMiniDom();
 doc.body.dataset.thoughtAnimation='fade';
 const {createThoughtView}=await import('../../../Theme/runtime/thinking.mjs');
 const host=doc.createElement('div');doc.body.append(host);
 const tv=createThoughtView({doc,reduced:()=>false,motion:{allowed:()=>true,duration:()=>120}});
 tv.attach(host);

 // Transition titles to schedule an outgoing-title removal timer, then stream fade text within MAX_TAIL to schedule cipher intervals.
 tv.update('**阶段一**\n第一段思考内容');
 tv.update('**阶段二**\n' + '甲'.repeat(80));
 assert.equal(timers.size,1,'outgoing title removal uses doc.defaultView.setTimeout');

 let body='甲'.repeat(80);
 for(let i=0;i<3;i++){
  body+='乙'.repeat(60);
  tv.update('**阶段二**\n'+body);
  while(rafs.size){const entries=[...rafs.entries()];rafs.clear();for(const [,fn] of entries)fn();}
 }
 assert.ok(intervals.size>0,'fade mode schedules cipher decode intervals');

 // Let cipher decode intervals finish and settle, then trigger animationend.
 const textEl=host.querySelector('.tv-text');
 for(let tick=0;tick<4;tick++){for(const [,item] of [...intervals.entries()])item.fn();}
 assert.equal(intervals.size,0,'cipher intervals self-clean once settled');
 assert.equal(textEl.textContent,body,'settled cipher text matches exact body');
 for(const span of [...textEl.children])span.dispatch('animationend');
 assert.equal(textEl.textContent,body,'animationend preserves settled text');

 // Stream one more chunk so an active cipher interval + new title timer are both in-flight, then detach.
 tv.update('**阶段三**\n'+'丙'.repeat(40));
 tv.update('**阶段三**\n'+'丙'.repeat(40)+'丁'.repeat(50));
 while(rafs.size){const entries=[...rafs.entries()];rafs.clear();for(const [,fn] of entries)fn();}
 assert.ok(timers.size>0,'in-flight title timer exists before detach');
 assert.ok(intervals.size>0,'in-flight cipher interval exists before detach');

 // Detach must clear every scheduled title timeout, cipher interval, and rAF.
 tv.detach();
 assert.equal(timers.size,0,'detach clears title removal timers');
 assert.equal(intervals.size,0,'detach clears cipher decode intervals');
 assert.equal(rafs.size,0,'detach clears pending animation frames');
});

test('createToolProjection clears and reschedules program timers on doc.defaultView without touching global timers',async()=>{
 const {doc,timers}=createMiniDom();
 const {createToolProjection}=await import('../../../Tool/presentation/projection.mjs');
 let reads=0;
 const proj=createToolProjection(doc,{
  kind:'browser',
  loadProgram:async()=>({ok:true,available:true,program:'browser',profile:'default',control:'agent'}),
 });
 doc.body.append(proj.element);
 proj.update({call_id:'c1',state:'running',revision:1});
 await new Promise(r=>setTimeout(r,20));
 assert.equal(timers.size,1,'refreshProgram schedules next poll on doc.defaultView');
 // Switching source must clear previous doc.defaultView timer cleanly.
 proj.update({call_id:'c2',state:'running',revision:2});
 await new Promise(r=>setTimeout(r,20));
 assert.equal(timers.size,1,'switching source replaces doc.defaultView timer without leak');
 // Closing clears doc.defaultView timer and stops rescheduling.
 proj.close();
 assert.equal(timers.size,0,'close clears doc.defaultView timer');
 reads++;
 assert.ok(reads===1);
});

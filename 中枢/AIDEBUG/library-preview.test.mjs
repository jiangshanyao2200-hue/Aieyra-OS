import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

function makePreviewDOM(){
 const timers=new Set();
 const rafs=new Map();
 const observers=new Set();
 let nextId=1;

 class FakeStyle{
  constructor(){this._props=new Map();}
  setProperty(k,v){this._props.set(k,String(v));}
  getPropertyValue(k){return this._props.get(k)||'';}
  removeProperty(k){this._props.delete(k);}
 }

 class FakeEl{
  constructor(tag,doc){
   this.tagName=tag.toUpperCase();
   this.nodeType=1;
   this.ownerDocument=doc;
   this.children=[];
   this.parentNode=null;
   this.dataset={};
   this.attrs=new Map();
   this.listeners=new Map();
   this.style=new FakeStyle();
   this._className='';
   this.hidden=false;
   this.disabled=false;
   this.inert=false;
   this.open=false;
   this._value='';
   this.textContent='';
   this._innerHTML='';
   this.clientWidth=360;
   this.clientHeight=200;
   this.offsetWidth=320;
   this.offsetHeight=160;
   this.scrollHeight=240;
   this.scrollTop=0;
   this.scrollWidth=360;
   this.scrollLeft=0;
   this.tabIndex=0;
   this.selectionStart=0;
   this.selectionEnd=0;
   this.selectionDirection='none';
   this.classList={
    add:(...cs)=>{const s=new Set(this._className.split(/\s+/).filter(Boolean));for(const c of cs)if(c)s.add(c);this._className=[...s].join(' ');},
    remove:(...cs)=>{const s=new Set(this._className.split(/\s+/).filter(Boolean));for(const c of cs)s.delete(c);this._className=[...s].join(' ');},
    toggle:(c,force)=>{const has=this.classList.contains(c);const on=force===undefined?!has:!!force;if(on)this.classList.add(c);else this.classList.remove(c);return on;},
    contains:c=>this._className.split(/\s+/).includes(c),
   };
  }
  get value(){return this._value;}
  set value(v){this._value=String(v??'');}
  get options(){return this.children.filter(c=>c.tagName==='OPTION');}
  get selectedIndex(){return this._selectedIndex??0;}
  set selectedIndex(v){this._selectedIndex=v;const opt=this.options[v];if(opt)this.value=opt.value||opt.textContent;}
  get selectedOptions(){const opt=this.options[this.selectedIndex];return opt?[opt]:[];}
  after(...nodes){if(!this.parentNode)return;const idx=this.parentNode.children.indexOf(this);for(let i=0;i<nodes.length;i++){const n=nodes[i];if(!n||typeof n==='string')continue;if(n.parentNode)n.remove();n.parentNode=this.parentNode;this.parentNode.children.splice(idx+1+i,0,n);}}
  before(...nodes){if(!this.parentNode)return;const idx=this.parentNode.children.indexOf(this);for(let i=0;i<nodes.length;i++){const n=nodes[i];if(!n||typeof n==='string')continue;if(n.parentNode)n.remove();n.parentNode=this.parentNode;this.parentNode.children.splice(idx+i,0,n);}}
  get childNodes(){return this.children;}
  get className(){return this._className;}
  set className(v){this._className=String(v||'');}
  get innerHTML(){return this._innerHTML;}
  set innerHTML(v){this._innerHTML=String(v||'');}
  get firstChild(){return this.children[0]||null;}
  get firstElementChild(){return this.children[0]||null;}
  get lastElementChild(){return this.children[this.children.length-1]||null;}
  get nextSibling(){if(!this.parentNode)return null;const i=this.parentNode.children.indexOf(this);return i>=0?this.parentNode.children[i+1]||null:null;}
  get isConnected(){let p=this;while(p){if(p===this.ownerDocument.body)return true;p=p.parentNode;}return false;}
  append(...nodes){
   for(const n of nodes){
    if(n==null)continue;
    if(typeof n==='string'){this.textContent+=n;continue;}
    if(n.parentNode)n.remove();
    n.parentNode=this;
    this.children.push(n);
   }
  }
  appendChild(n){this.append(n);return n;}
  prepend(...nodes){
   for(const n of [...nodes].reverse()){
    if(!n||typeof n==='string')continue;
    if(n.parentNode)n.remove();
    n.parentNode=this;
    this.children.unshift(n);
   }
  }
  insertBefore(n,ref){
   if(n.parentNode)n.remove();
   n.parentNode=this;
   const idx=ref?this.children.indexOf(ref):-1;
   if(idx<0)this.children.push(n);else this.children.splice(idx,0,n);
   return n;
  }
  replaceChildren(...nodes){for(const c of this.children)c.parentNode=null;this.children=[];this.append(...nodes);}
  remove(){if(!this.parentNode)return;this.parentNode.children=this.parentNode.children.filter(c=>c!==this);this.parentNode=null;}
  setAttribute(k,v){this.attrs.set(k,String(v));if(k==='class')this._className=String(v);if(k==='id')this.id=String(v);}
  getAttribute(k){if(k==='id'&&this.id)return this.id;return this.attrs.get(k)??null;}
  removeAttribute(k){this.attrs.delete(k);}
  hasAttribute(k){return this.attrs.has(k);}
  cloneNode(deep=false){
   const copy=new FakeEl(this.tagName,this.ownerDocument);
   copy._className=this._className;
   copy.textContent=this.textContent;
   copy.attrs=new Map(this.attrs);
   copy.dataset={...this.dataset};
   if(deep)for(const c of this.children)copy.append(c.cloneNode(true));
   return copy;
  }
  addEventListener(type,fn){if(!this.listeners.has(type))this.listeners.set(type,[]);this.listeners.get(type).push(fn);}
  removeEventListener(type,fn){this.listeners.set(type,(this.listeners.get(type)||[]).filter(x=>x!==fn));}
  dispatchEvent(ev){for(const fn of this.listeners.get(ev.type)||[])fn(ev);return true;}
  contains(node){let p=node;while(p){if(p===this)return true;p=p.parentNode;}return false;}
  matches(sel){
   if(sel===':popover-open')return !!this._popoverOpen;
   if(sel.startsWith('.'))return this.classList.contains(sel.slice(1));
   if(sel.startsWith('[')){const k=sel.slice(1,-1).split('=')[0];return this.attrs.has(k);}
   return this.tagName===sel.toUpperCase();
  }
  closest(sel){let p=this;while(p){if(p.matches?.(sel))return p;p=p.parentNode;}return null;}
  querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
  querySelectorAll(sel){
   const out=[];
   const walk=node=>{
    for(const c of node.children){
     if(sel.split(',').some(part=>{
      const s=part.trim();
      if(s.startsWith('#'))return c.id===s.slice(1);
      if(s.startsWith('.'))return c.classList.contains(s.slice(1));
      if(s.startsWith('['))return c.attrs.has(s.slice(1,-1).split('=')[0]);
      return c.tagName===s.toUpperCase();
     }))out.push(c);
     walk(c);
    }
   };
   walk(this);
   return out;
  }
  getBoundingClientRect(){return {left:0,top:0,right:this.clientWidth,bottom:this.clientHeight,width:this.clientWidth,height:this.clientHeight,x:0,y:0};}
  insertAdjacentHTML(){}
  insertAdjacentElement(pos,el){this.append(el);return el;}
  focus(){this.ownerDocument.activeElement=this;}
  blur(){if(this.ownerDocument.activeElement===this)this.ownerDocument.activeElement=this.ownerDocument.body;}
  click(){this.onclick?.({target:this,currentTarget:this,preventDefault(){},stopPropagation(){}});}
  showModal(){this.open=true;}
  showPopover(){this._popoverOpen=true;}
  hidePopover(){this._popoverOpen=false;}
  close(){this.open=false;}
  animate(){const anim={cancel(){},finish(){},finished:Promise.resolve()};return anim;}
  getAnimations(){return [];}
  setPointerCapture(){}
  releasePointerCapture(){}
  setSelectionRange(a,b,dir){this.selectionStart=a;this.selectionEnd=b;this.selectionDirection=dir||'none';}
 }

 class FakeResizeObserver{
  constructor(cb){this.cb=cb;this.targets=new Set();observers.add(this);}
  observe(el){this.targets.add(el);}
  unobserve(el){this.targets.delete(el);}
  disconnect(){this.targets.clear();observers.delete(this);}
 }
 class FakeMutationObserver{
  constructor(cb){this.cb=cb;observers.add(this);}
  observe(){}
  disconnect(){observers.delete(this);}
 }

 const win={
  crypto:{randomUUID:()=>`uuid-${nextId++}`},
  matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}}),
  getComputedStyle:()=>({getPropertyValue:()=>''}),
  ResizeObserver:FakeResizeObserver,
  MutationObserver:FakeMutationObserver,
  requestAnimationFrame(cb){const id=nextId++;rafs.set(id,cb);return id;},
  cancelAnimationFrame(id){rafs.delete(id);},
  setTimeout(cb){const id=nextId++;timers.add(id);return id;},
  clearTimeout(id){timers.delete(id);},
  addEventListener(){},
  removeEventListener(){},
  innerWidth:1280,
  innerHeight:800,
  devicePixelRatio:1,
  performance:{now:()=>0},
  HTMLSelectElement:FakeEl,
 };
 const doc={
  defaultView:win,
  hidden:false,
  listeners:new Map(),
  createElement(tag){return new FakeEl(tag,doc);},
  createElementNS(ns,tag){const el=new FakeEl(tag,doc);el.namespaceURI=ns;return el;},
  createTextNode(text){const n=new FakeEl('#text',doc);n.nodeType=3;n.textContent=String(text??'');return n;},
  createDocumentFragment(){return new FakeEl('fragment',doc);},
  addEventListener(type,fn){if(!doc.listeners.has(type))doc.listeners.set(type,[]);doc.listeners.get(type).push(fn);},
  removeEventListener(type,fn){doc.listeners.set(type,(doc.listeners.get(type)||[]).filter(x=>x!==fn));},
  getElementById(){return null;},
  getSelection(){return {type:'None',isCollapsed:true};},
  querySelector(){return null;},
  querySelectorAll(){return [];},
 };
 doc.documentElement=new FakeEl('html',doc);
 doc.body=new FakeEl('body',doc);
 doc.activeElement=doc.body;
 win.document=doc;
 return {doc,win,timers,rafs,observers};
}

test('library-preview covers 100% of registry.json components and cleanly mounts & tears down every sample in both modes',async()=>{
 const registry=JSON.parse(fs.readFileSync(new URL('./知识库/素材库/registry.json',import.meta.url),'utf8'));
 const registryIds=registry.components.map(c=>c.id);
 assert.ok(registryIds.length>=35,`expected >=35 registered UI components, got ${registryIds.length}`);

 // Ensure global window/document/HTMLSelectElement exist before importing modules that inspect them at load time.
 const prevWin=globalThis.window,prevDoc=globalThis.document,prevMatch=globalThis.matchMedia,prevGCS=globalThis.getComputedStyle,prevSel=globalThis.HTMLSelectElement,prevEl=globalThis.Element,prevHtmlEl=globalThis.HTMLElement,prevMO=globalThis.MutationObserver,prevRO=globalThis.ResizeObserver;
 const {doc,win,timers,rafs,observers}=makePreviewDOM();
 globalThis.window=win;
 globalThis.document=doc;
 globalThis.matchMedia=win.matchMedia;
 globalThis.getComputedStyle=win.getComputedStyle;
 globalThis.HTMLSelectElement=win.HTMLSelectElement;
 globalThis.Element=win.HTMLSelectElement;
 globalThis.HTMLElement=win.HTMLSelectElement;
 globalThis.MutationObserver=win.MutationObserver;
 globalThis.ResizeObserver=win.ResizeObserver;

 const {mountLibraryPreview,SAMPLE_IDS}=await import('./library-preview.mjs');
 const sampleSet=new Set(SAMPLE_IDS);
 const missing=registryIds.filter(id=>!sampleSet.has(id));
 assert.deepEqual(missing,[],'every component in registry.json must have a live preview in library-preview.mjs');

 try{
  for(const glance of [true,false]){
   for(const id of registryIds){
    // First pass mounts & exercises interactive handlers (warming any document-level singletons like setupMotion/setupTooltips).
    const first=mountLibraryPreview(doc,id,{glance});
    doc.body.append(first.view);
    assert.equal(first.view.dataset.component,id);
    assert.equal(first.view.inert,glance,`glance=${glance} must set view.inert accordingly for ${id}`);
    if(!glance&&(id==='fb.toast'||id==='fb.busy-control')){
     const btn=first.view.querySelector('button');
     assert.ok(btn,`expected interactive button in ${id}`);
     btn.click();
     assert.ok(timers.size>0,`${id} must schedule timer on doc.defaultView.setTimeout`);
    }
    first.cleanup();
    first.view.remove();
    assert.equal(timers.size,0,`${id} (glance=${glance}) leaked ${timers.size} timers after cleanup`);
    assert.equal(rafs.size,0,`${id} (glance=${glance}) leaked ${rafs.size} animation frames after cleanup`);

    // Second pass verifies zero per-mount observer/timer/raf leaks after singletons are warm.
    const obsBefore=observers.size;
    const second=mountLibraryPreview(doc,id,{glance});
    doc.body.append(second.view);
    if(!glance&&(id==='fb.toast'||id==='fb.busy-control'))second.view.querySelector('button')?.click();
    second.cleanup();
    second.view.remove();
    assert.equal(timers.size,0,`${id} (glance=${glance}) leaked timers on repeat mount`);
    assert.equal(rafs.size,0,`${id} (glance=${glance}) leaked animation frames on repeat mount`);
    const obsDelta=observers.size-obsBefore;
    assert.equal(obsDelta,0,`${id} (glance=${glance}) leaked ${obsDelta} observers on repeat mount`);
   }
  }

  // Unknown component ID falls back gracefully without throwing.
  const unknown=mountLibraryPreview(doc,'unknown.component');
  assert.match(unknown.view.querySelector('output').textContent,/暂无预览/);
  unknown.cleanup();
 }finally{
  globalThis.window=prevWin;
  globalThis.document=prevDoc;
  globalThis.matchMedia=prevMatch;
  globalThis.getComputedStyle=prevGCS;
  globalThis.HTMLSelectElement=prevSel;
  globalThis.Element=prevEl;
  globalThis.HTMLElement=prevHtmlEl;
  globalThis.MutationObserver=prevMO;
  globalThis.ResizeObserver=prevRO;
 }
});

test('an inert thought preview paints complete text on its first frame even when motion is enabled',async()=>{
 const {doc,win,rafs}=makePreviewDOM();
 win.matchMedia=()=>({matches:false,addEventListener(){},removeEventListener(){}});
 const {mountLibraryPreview}=await import('./library-preview.mjs');
 const sample=mountLibraryPreview(doc,'id.thought-view',{glance:true});
 doc.body.append(sample.view);
 try{
  assert.equal(rafs.size,1);
  for(const [id,cb] of [...rafs]){rafs.delete(id);cb(16);}
  const text=sample.view.querySelector('.tv-text');
  assert.equal(text.childNodes.map(n=>n.textContent).join(''),'检查共用画布的原生布局。');
  assert.equal(text.querySelector('.tv-new'),null);
  assert.equal(rafs.size,0,'a static preview should not wait for a streaming animation');
 }finally{
  sample.cleanup();sample.view.remove();
 }
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url));

test('createArchiveLayout defers content-visibility attribute writes out of ResizeObserver delivery and honors reset/clear',async()=>{
 const {createArchiveLayout}=await import('../ui/chat-history-layout.mjs');
 const frames=new Map();let seq=0,roCallback=null,observed=new Set();
 const win={
  CSS:{supports:()=>true},
  ResizeObserver:class{
   constructor(fn){roCallback=fn;}
   observe(el){observed.add(el);}
   unobserve(el){observed.delete(el);}
   disconnect(){observed.clear();}
  },
  requestAnimationFrame:fn=>{frames.set(++seq,fn);return seq;},
  cancelAnimationFrame:id=>frames.delete(id),
 };
 const root={ownerDocument:{defaultView:win}};
 const layout=createArchiveLayout(root);
 assert.ok(layout);
 const makeRow=()=>{
  const attrs=new Map(),styles=new Map();
  return {
   isConnected:true,attrs,styles,
   getBoundingClientRect:()=>({height:120}),
   toggleAttribute(k,v){if(v)attrs.set(k,'');else attrs.delete(k);},
   removeAttribute(k){attrs.delete(k);},
   style:{setProperty:(k,v)=>styles.set(k,v),removeProperty:k=>styles.delete(k)}
  };
 };
 const r1=makeRow(),r2=makeRow();
 const entry={from:'matrix',text:'done'};
 layout.track(r1,entry,true);
 layout.track(r2,entry,true);
 assert.equal(observed.size,2);
 roCallback([
  {target:r1,contentRect:{height:120},borderBoxSize:[{blockSize:120}]},
  {target:r2,contentRect:{height:84},borderBoxSize:[{blockSize:84}]},
 ]);
 // No synchronous DOM writes during ResizeObserver callback.
 assert.equal(r1.attrs.has('data-chat-measured'),false);
 assert.equal(r2.attrs.has('data-chat-measured'),false);
 assert.equal(observed.size,0);
 assert.equal(frames.size,1);
 // Resetting r2 before the rAF flush cancels its pending commit.
 layout.reset(r2);
 for(const fn of [...frames.values()]){frames.clear();fn();}
 assert.equal(r1.attrs.has('data-chat-measured'),true);
 assert.equal(r1.styles.get('--chat-retained-size'),'120px');
 assert.equal(r2.attrs.has('data-chat-measured'),false);
 assert.equal(r2.styles.has('--chat-retained-size'),false);
 layout.clear();
});

test('program-wallpaper defers obstacle ResizeObserver layout to rAF and cancels cleanly on destroy',async()=>{
 const {mountWallpaper}=await import('../../../../../中枢/UI/program-wallpaper.mjs');
 const frames=new Map();let seq=0,roCallback=null,setProps=[];
 class FakeNode{
  constructor(tag,doc){
   this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.nodeType=1;this.children=[];this.parentNode=null;
   this.dataset={};this.attributes=new Map();this._listeners=[];this.hidden=false;this.className='';this.value='0';
   this.isConnected=true;
   this.style={
    setProperty(k,v){setProps.push([k,v]);this[k]=v;},
    removeProperty(k){delete this[k];},
    getPropertyValue(k){return this[k]||'';}
   };
   this.classList={contains:()=>false};
  }
  set innerHTML(_v){
   const keys=new FakeNode('div',this.ownerDocument);keys.className='paper-keys';
   for(const k of ['veil','blur']){const b=new FakeNode('button',this.ownerDocument);b.dataset.wall=k;keys.append(b);}
   const fly=new FakeNode('div',this.ownerDocument);fly.hidden=true;
   const out=new FakeNode('output',this.ownerDocument),inp=new FakeNode('input',this.ownerDocument);
   fly.append(out,inp);
   const note=new FakeNode('span',this.ownerDocument);
   this.children=[keys,fly,note];for(const c of this.children)c.parentNode=this;
  }
  append(...ns){for(const n of ns){n.parentNode=this;this.children.push(n);}}
  prepend(n){n.parentNode=this;this.children.unshift(n);}
  remove(){this.isConnected=false;if(!this.parentNode)return;const i=this.parentNode.children.indexOf(this);if(i>=0)this.parentNode.children.splice(i,1);this.parentNode=null;}
  contains(n){for(let c=n;c;c=c.parentNode)if(c===this)return true;return false;}
  closest(){return null;}
  matches(){return false;}
  querySelector(){return null;}
  querySelectorAll(){return [];}
  checkVisibility(){return true;}
  getBoundingClientRect(){return {left:1100,top:620,right:1240,bottom:700,width:140,height:80};}
  setAttribute(k,v){this.attributes.set(k,String(v));}
  getAttribute(k){return this.attributes.get(k)??null;}
  removeAttribute(k){this.attributes.delete(k);}
  hasAttribute(k){return this.attributes.has(k);}
  toggleAttribute(k,v){if(v)this.attributes.set(k,'');else this.attributes.delete(k);}
  addEventListener(type,fn,opts){
   const e={type,fn};this._listeners.push(e);
   opts?.signal?.addEventListener?.('abort',()=>{const i=this._listeners.indexOf(e);if(i>=0)this._listeners.splice(i,1);});
  }
 }
 const doc={
  hidden:false,activeElement:null,
  createElement(t){return new FakeNode(t,doc);},
  createElementNS(_ns,t){return new FakeNode(t,doc);},
  getElementById(){return null;},
  querySelector(){return null;},
  addEventListener(t,fn,opts){this.documentElement.addEventListener(t,fn,opts);},
 };
 doc.documentElement=new FakeNode('html',doc);
 doc.body=new FakeNode('body',doc);doc.body.dataset={view:'hub-view',visible:'true'};
 const obstacleEl=new FakeNode('div',doc);
 const win={
  innerWidth:1280,innerHeight:720,AbortController,
  performance:{now:()=>100},
  ResizeObserver:class{constructor(fn){roCallback=fn;}observe(){}disconnect(){}},
  MutationObserver:class{observe(){}disconnect(){}},
  requestAnimationFrame:fn=>{frames.set(++seq,fn);return seq;},
  cancelAnimationFrame:id=>frames.delete(id),
  queueMicrotask:fn=>fn(),
  setTimeout:()=>1,clearTimeout(){},
  addEventListener(t,fn,opts){doc.documentElement.addEventListener('win:'+t,fn,opts);},
 };
 doc.defaultView=win;
 const host=mountWallpaper({
  doc,body:doc.body,api:{programWallpaper:async()=>({ok:true,values:{blur:0,veil:0},defaults:{blur:6,veil:.2}})},
  program:()=>'home',obstacle:()=>obstacleEl
 });
 // Flush initial mount frame.
 for(const fn of [...frames.values()]){frames.clear();fn();}
 setProps=[];
 // Fire obstacle RO multiple times synchronously: must coalesce into one rAF and not write synchronously.
 assert.ok(roCallback);
 roCallback();roCallback();
 assert.equal(setProps.length,0,'no synchronous CSS var writes inside ResizeObserver');
 assert.equal(frames.size,1);
 host.destroy();
 assert.equal(frames.size,0,'destroy cancels pending rAF layout');
});

test('tooltip sweep skips querySelectorAll on leaf elements while still absorbing titles on containers',async()=>{
 const {setupTooltips}=await import('../ui/tooltip.mjs');
 let moCallback=null,qsaCalls=0;
 const makeEl=(tag,{title=null,children=[],ns=null}={})=>{
  const attrs=new Map();if(title!==null)attrs.set('title',title);
  const el=Object.assign(new EventTarget(),{
   tagName:tag,namespaceURI:ns||'http://www.w3.org/1999/xhtml',nodeType:1,dataset:{},hidden:false,
   isConnected:true,textContent:'',removed:false,
   get childElementCount(){return children.length;},
   hasAttribute:k=>attrs.has(k),
   getAttribute:k=>attrs.get(k)??null,
   setAttribute:(k,v)=>attrs.set(k,String(v)),
   removeAttribute:k=>attrs.delete(k),
   remove(){el.removed=true;},
   querySelectorAll(sel){qsaCalls++;return sel==='[title]'?children.filter(c=>c.hasAttribute('title')):children.filter(c=>c.tagName==='title');},
   closest:()=>null,matches:()=>false,contains:()=>false,
  });
  return el;
 };
 const body=makeEl('BODY');body.classList={contains:()=>false};
 const docEl=makeEl('HTML');
 const win=Object.assign(new EventTarget(),{
  innerWidth:1280,innerHeight:720,
  MutationObserver:class{constructor(fn){moCallback=fn;}observe(){}disconnect(){}},
  setTimeout:()=>1,clearTimeout(){},
 });
 const doc=Object.assign(new EventTarget(),{
  defaultView:win,body,documentElement:docEl,hidden:false,hasFocus:()=>true,
  createElement:tag=>makeEl(tag.toUpperCase()),
 });
 const tip=setupTooltips(doc);
 try{
  qsaCalls=0;
  // Insert 50 leaf spans without title: must execute zero querySelectorAll calls.
  const leaves=Array.from({length:50},()=>makeEl('SPAN'));
  moCallback([{type:'childList',target:body,addedNodes:leaves,removedNodes:[]}]);
  assert.equal(qsaCalls,0,'leaf node insertions must not trigger querySelectorAll');
  // Leaf SVG <title> is still stripped without querySelectorAll.
  const svgTitle=makeEl('title',{ns:'http://www.w3.org/2000/svg'});
  moCallback([{type:'childList',target:body,addedNodes:[svgTitle],removedNodes:[]}]);
  assert.equal(svgTitle.removed,true);
  assert.equal(qsaCalls,0);
  // Container with titled child still gets swept.
  const child=makeEl('BUTTON',{title:'设置'});
  const container=makeEl('DIV',{children:[child]});
  moCallback([{type:'childList',target:body,addedNodes:[container],removedNodes:[]}]);
  assert.equal(child.dataset.tip,'设置');
  assert.equal(child.hasAttribute('title'),false);
 }finally{tip.close();}
});

test('theme layout snapshot only reads and restores actually scrolled nodes',async()=>{
 const src=fs.readFileSync(path.join(here,'../../../Theme/runtime/layout.mjs'),'utf8');
 assert.match(src,/if\(n\.scrollTop\|\|n\.scrollLeft\)scroll\.push/);
 assert.match(src,/if\(n\.isConnected\)\{if\(n\.scrollTop!==top\)n\.scrollTop=top;if\(n\.scrollLeft!==left\)n\.scrollLeft=left;\}/);
});

test('app bootstrap applies appearance and profile before first snapshot paint and avoids attachment scan on text input',()=>{
 const appSrc=fs.readFileSync(path.join(here,'../../../Program/os/app.mjs'),'utf8');
 const appearIdx=appSrc.indexOf('applyAppearance(document.body,initial.appearance.settings,initial.appearance.fields)');
 const initIdx=appSrc.indexOf('await companion.initialize(initial.profile)');
 const acceptIdx=appSrc.indexOf('accept(initial.snapshot)');
 assert.ok(appearIdx>0&&initIdx>appearIdx&&acceptIdx>initIdx,'bootstrap must apply appearance -> profile -> snapshot in single unified paint order');
 assert.match(appSrc,/addEventListener\('input',\s*\(\)\s*=>\s*saveDraft\(\{syncAttachments:false\}\)\)/);
 assert.doesNotMatch(appSrc,/snapshot\.identity,snapshot\.link,/,'paintScene must summarize snapshot.link instead of full JSON.stringify');

 const histSrc=fs.readFileSync(path.join(here,'../ui/history.mjs'),'utf8');
 assert.doesNotMatch(histSrc,/JSON\.stringify\(\[pager\.scope,pager\.rows,getProfile\(\)\]\)/,'history render must not serialize full profile/wallpaper');

 const shellSrc=fs.readFileSync(path.join(here,'../ui/shell-workspace.mjs'),'utf8');
 assert.match(shellSrc,/new win\.ResizeObserver\(scheduleFit\)/,'xterm fit must be rAF-deferred out of ResizeObserver');

 const wtSrc=fs.readFileSync(path.join(here,'../ui/work-transcript.mjs'),'utf8');
 assert.match(wtSrc,/scheduleRestore\(\);\s*\}\);resize\.observe\(root\);/,'work-transcript RO must defer via scheduleRestore');

 const foldSrc=fs.readFileSync(path.join(here,'../ui/folded-surface.mjs'),'utf8');
 assert.match(foldSrc,/if\(event\?\.type==='resize'\)\{[\s\S]*requestAnimationFrame/,'folded-surface window resize must be rAF-throttled');
});

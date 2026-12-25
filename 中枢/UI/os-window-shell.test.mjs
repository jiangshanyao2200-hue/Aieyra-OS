import {test} from 'node:test';
import assert from 'node:assert/strict';
import {OSWindowShell,floatingWindow,savedWindow,moveWindow,windowBounds,defaultCardSize,expandedCard} from './os-window-shell.mjs';

const area={width:1200,height:700},free={left:180,top:48,width:800,height:500};
const minimum={width:420,height:280};
test('restored windows keep only geometry, preserve free bounds and fit a smaller screen',()=>{
 const safe={version:1,free,maximized:true};
 assert.deepEqual(savedWindow({...safe,free:{...free,role:'other'},autoStart:true,session_id:9}),safe);
 for(const bad of [null,{}, {...safe,version:2},{...safe,maximized:1},{...safe,free:{...free,left:-1}},
    {...safe,free:{...free,width:Infinity}},{...safe,free:{...free,height:'500'}}])assert.equal(savedWindow(bad),null);
 assert.deepEqual(windowBounds(free,area,true),{left:0,top:0,...area});
 const tiny={width:300,height:170};
 assert.deepEqual(windowBounds(free,tiny,false,minimum),{left:0,top:0,...tiny});
 assert.deepEqual(windowBounds(free,area),free);
});
test('a maximized title restores under the original pointer fraction, only after intentional drag',()=>{
 const g={start:free,edge:'',maximized:true,anchorX:900,ratio:.75,anchorY:15,grabY:15};
 assert.equal(moveWindow(g,1,2,area),null);
 assert.deepEqual(moveWindow(g,-124,60,area),{...free,left:176,top:60});
 assert.deepEqual(moveWindow({...g,changed:true},0,0,area),{...free,left:300,top:0});
 assert.deepEqual(moveWindow(g,270,700,area),{...free,left:400,top:200});
 assert.equal(moveWindow({...g,edge:'se'},120,130,area),null);
});
test('all eight handles clamp within the work area, preserving the opposing edge',()=>{
 for(const edge of ['e','w','n','s','ne','nw','sw','se']){
  const g={edge,start:free};
  for(const dx of [-1500,-221,0,367,1350])for(const dy of [-1200,-107,0,195,1250]){
   const b=moveWindow(g,dx,dy,area,minimum);
   assert(b.left>=0&&b.top>=0&&b.width>=minimum.width&&b.height>=minimum.height);
   assert(b.left+b.width<=area.width&&b.top+b.height<=area.height);
   if(edge.includes('w'))assert.equal(b.left+b.width,free.left+free.width);
   else assert.equal(b.left,free.left);
   if(edge.includes('n'))assert.equal(b.top+b.height,free.top+free.height);
   else assert.equal(b.top,free.top);
   if(!/[we]/.test(edge))assert.equal(b.width,free.width);
   if(!/[ns]/.test(edge))assert.equal(b.height,free.height);
  }
  assert.deepEqual(moveWindow(g,0,0,area,minimum),free);
 }
});

test('canvas cards cross the initial viewport and resize from a negative origin',()=>{
 const plane={...area,infinite:true},start={...free,left:-520,top:-130};
 assert.deepEqual(moveWindow({start:free,edge:''},-700,-178,plane),start);
 assert.deepEqual(moveWindow({start,edge:'nw'},20,10,plane),{left:-500,top:-120,width:780,height:490});
 assert.deepEqual(windowBounds(start,plane,true),{left:0,top:0,...area});
});

test('程序局部缩放后八个拉伸方向跟随指针，另一侧保持原位',()=>{
 const plane={width:8192,height:8192,infinite:true};
 for(const k of [.55,1,2])for(const edge of ['e','w','n','s','ne','nw','sw','se']){
  const b=moveWindow({start:free,edge,localScale:k},44,22,plane);
  assert.equal(b.left,free.left+(edge.includes('w')?44:0));
  assert.equal(b.top,free.top+(edge.includes('n')?22:0));
  assert(Math.abs(b.left+b.width*k-free.left-free.width*k-(edge.includes('e')?44:0))<1e-7);
  assert(Math.abs(b.top+b.height*k-free.top-free.height*k-(edge.includes('s')?22:0))<1e-7);
 }
 assert.deepEqual(moveWindow({start:free,edge:'',localScale:2},44,22,plane),{...free,left:224,top:70});
});

test('a fresh launcher card follows the pane without clamping an explicit canvas size',()=>{
 const minimum={width:474,height:326},wide={width:1180,height:602},narrow={width:636,height:501};
 const before=defaultCardSize(wide,minimum);
 assert.equal(Math.round(before.width),776);
 assert.deepEqual(defaultCardSize(narrow,minimum),{width:616,height:377});
 assert.deepEqual(defaultCardSize(wide,minimum),before);
 assert.deepEqual(defaultCardSize({width:390,height:250},minimum),minimum);
 assert.deepEqual(expandedCard(narrow,{direction:'down',x:12,y:-86},{width:920,height:1200},minimum),
  {left:12,top:-86,width:920,height:1200});
});

function createWindowDom(){
 let raf=null;
 const docListeners=[],winListeners=[];
 class Node{
  constructor(tag,doc){
   this.tagName=tag.toUpperCase();this.ownerDocument=doc;this.children=[];this.parentNode=null;
   this.dataset={};this.attributes=new Map();this._listeners=[];this.inert=false;this.disabled=false;this.hidden=false;this.tabIndex=-1;
   const writes={};this._styleWrites=writes;
   this.style=new Proxy({},{set(t,k,v){writes[k]=(writes[k]||0)+1;t[k]=v;return true;},get(t,k){return t[k]||'';}});
   this.className='';
   this.classList={add:c=>{this.className=(this.className+' '+c).trim();}};
   this._captured=new Set();
  }
  get isConnected(){for(let c=this;c;c=c.parentNode)if(c===this.ownerDocument.root)return true;return false;}
  get firstElementChild(){return this.children[0]||{firstElementChild:{setAttribute(){}}};}
  append(...ns){for(const n of ns){if(n&&typeof n==='object'){n.parentNode=this;this.children.push(n);}}}
  remove(){if(!this.parentNode)return;const i=this.parentNode.children.indexOf(this);if(i>=0)this.parentNode.children.splice(i,1);this.parentNode=null;}
  setAttribute(k,v){this.attributes.set(k,String(v));if(k==='data-moving')this.dataset.moving=String(v);}
  removeAttribute(k){this.attributes.delete(k);if(k==='data-moving')delete this.dataset.moving;}
  toggleAttribute(k,v){const on=v===undefined?!this.attributes.has(k):!!v;if(on)this.setAttribute(k,'');else this.removeAttribute(k);return on;}
  contains(n){for(let c=n;c;c=c.parentNode)if(c===this)return true;return false;}
  closest(sel){
   for(let c=this;c;c=c.parentNode){
    if(sel.includes('button')&&c.tagName==='BUTTON')return c;
    if(sel.includes('[hidden]')&&c.hidden)return c;
    if(sel.includes('[inert]')&&c.inert)return c;
   }
   return null;
  }
  querySelectorAll(){
   const out=[];
   const walk=n=>{for(const c of n.children){if(['BUTTON','INPUT'].includes(c.tagName)||c.tabIndex>=0)out.push(c);walk(c);}};
   walk(this);return out;
  }
  getClientRects(){return this.hidden?[]:[1];}
  getBoundingClientRect(){return {left:parseFloat(this.style.left)||0,top:parseFloat(this.style.top)||0,width:parseFloat(this.style.width)||400,height:parseFloat(this.style.height)||300,x:0,y:0};}
  focus(){this.ownerDocument.activeElement=this;}
  setPointerCapture(id){this._captured.add(id);}
  releasePointerCapture(id){this._captured.delete(id);}
  hasPointerCapture(id){return this._captured.has(id);}
  addEventListener(type,fn,opts){
   const e={type,fn};this._listeners.push(e);
   opts?.signal?.addEventListener?.('abort',()=>{const i=this._listeners.indexOf(e);if(i>=0)this._listeners.splice(i,1);});
  }
  emit(type,ev={}){for(const l of [...this._listeners])if(l.type===type)l.fn({type,target:this,preventDefault(){},stopPropagation(){},...ev});}
 }
 const doc={
  hidden:false,activeElement:null,
  createElement(t){return new Node(t,doc);},
  getElementById(){return null;},
  addEventListener(type,fn,opts){
   const e={type,fn};docListeners.push(e);
   opts?.signal?.addEventListener?.('abort',()=>{const i=docListeners.indexOf(e);if(i>=0)docListeners.splice(i,1);});
  },
  emit(type,ev={}){for(const l of [...docListeners])if(l.type===type)l.fn({type,preventDefault(){},stopPropagation(){},...ev});},
 };
 const win={
  AbortController,Event,
  requestAnimationFrame(fn){raf=fn;return 1;},
  cancelAnimationFrame(){raf=null;},
  addEventListener(type,fn,opts){
   const e={type,fn};winListeners.push(e);
   opts?.signal?.addEventListener?.('abort',()=>{const i=winListeners.indexOf(e);if(i>=0)winListeners.splice(i,1);});
  },
  emit(type,ev={}){for(const l of [...winListeners])if(l.type===type)l.fn({type,...ev});},
 };
 doc.defaultView=win;
 doc.root=new Node('div',doc);
 return {doc,win,flushRaf(){const f=raf;raf=null;f?.();}};
}

test('floatingWindow caches drag area without per-move reflows, skips width/height writes on pan and aborts cleanly',()=>{
 const {doc,win,flushRaf}=createWindowDom();
 let areaReads=0;
 const saves=[];
 const host=floatingWindow({
  parent:doc.root,
  label:'任务',
  content:doc.createElement('div'),
  icon:doc.createElement('span'),
  area:()=>{areaReads++;return {width:1200,height:800};},
  previous:{version:1,free:{left:100,top:80,width:500,height:360},maximized:false},
  save:record=>saves.push(record),
 });
 const initialWidthWrites=host.frame._styleWrites.width;
 const initialHeightWrites=host.frame._styleWrites.height;

 // High-rate pointermove burst: zero synchronous area() reads during move, zero width/height rewrites.
 host.head.emit('pointerdown',{button:0,isPrimary:true,pointerId:1,clientX:200,clientY:100});
 const readsAtPress=areaReads;
 for(let i=1;i<=12;i++)host.head.emit('pointermove',{pointerId:1,clientX:200+i*10,clientY:100+i*5});
 assert.equal(areaReads,readsAtPress,'pointermove burst must not re-query host clientWidth/clientHeight');
 flushRaf();
 assert.equal(host.frame._styleWrites.width,initialWidthWrites,'pure translation must not rewrite width on container');
 assert.equal(host.frame._styleWrites.height,initialHeightWrites,'pure translation must not rewrite height on container');
 assert.equal(host.frame.style.left,'220px');
 assert.equal(host.frame.style.top,'140px');

 // View switch mid-drag cancels uncommitted move, clears data-moving and never saves.
 doc.emit('workspace-view-before-change');
 assert.equal(host.frame.style.left,'100px');
 assert.equal(host.frame.style.top,'80px');
 assert.equal(host.frame.dataset.moving,undefined);
 assert.equal(saves.length,0);

 // Intentional drag followed by pointerup commits once; suspend mid-drag aborts cleanly.
 host.head.emit('pointerdown',{button:0,isPrimary:true,pointerId:2,clientX:150,clientY:100});
 host.head.emit('pointermove',{pointerId:2,clientX:180,clientY:120});
 host.head.emit('pointerup',{pointerId:2,clientX:180,clientY:120});
 assert.equal(saves.length,1);
 assert.deepEqual(saves[0].free,{left:130,top:100,width:500,height:360});

 host.head.emit('pointerdown',{button:0,isPrimary:true,pointerId:3,clientX:180,clientY:120});
 host.head.emit('pointermove',{pointerId:3,clientX:260,clientY:200});
 host.suspend();
 assert.equal(host.layer.inert,true);
 assert.equal(host.frame.style.left,'130px');
 assert.equal(saves.length,1);
 host.destroy();
});

test('局部缩放锚定世界坐标，最大化和还原独立，适配时还原，未写入窗口尺寸',()=>{
 const {doc}=createWindowDom(),saves=[];
 const host=floatingWindow({parent:doc.root,label:'终端',content:doc.createElement('div'),icon:doc.createElement('span'),
  area:()=>area,anchor:()=>({direction:'down',x:-100,y:30}),canvasScale:()=>.75,
  previous:{version:1,free,maximized:false},save:v=>saves.push(v)});
 const {frame}=host,at={x:200,y:80};
 frame.dataset.window='terminal';host.place();
 const initial=host.rect;
 frame.zoomCard(2,at);
 assert.deepEqual(host.rect,{x:-400,y:-20,width:1600,height:1000});
 assert.equal(frame.style.width,'800px');assert.equal(saves.length,0);
 frame.zoomCard(.5,at);
 assert.deepEqual(host.rect,initial);assert.equal(frame.style.transform,'');
 frame.zoomCard(2,at);host.zoom();
 assert.deepEqual(host.rect,{x:0,y:0,...area});
 frame.zoomCard(.1,at);assert.equal(frame.dataset.windowScale,'0.55');
 host.zoom();assert.equal(frame.dataset.windowScale,'2');
 assert(saves.every(s=>s.free.width===800&&s.free.height===500));
 frame.zoomCard();assert.deepEqual(host.rect,initial);
 assert.equal(frame.style.transform,'');host.destroy();
});

test('OSWindowShell modal focus trap skips disabled controls and restores sibling inert and opener focus',()=>{
 const {doc}=createWindowDom();
 const sibling=doc.createElement('div'),opener=doc.createElement('button');
 doc.root.append(sibling,opener);opener.focus();
 const modal=OSWindowShell({parent:doc.root,label:'查看',modal:true});
 assert.equal(sibling.inert,true);
 const disabledInput=doc.createElement('input');disabledInput.disabled=true;disabledInput.tabIndex=0;
 const firstBtn=doc.createElement('button');firstBtn.tabIndex=0;
 const lastBtn=doc.createElement('button');lastBtn.tabIndex=0;
 modal.frame.append(disabledInput,firstBtn,lastBtn);

 lastBtn.focus();
 let prevented=false;
 modal.frame.emit('keydown',{key:'Tab',shiftKey:false,preventDefault(){prevented=true;}});
 assert.equal(prevented,true);
 assert.equal(doc.activeElement,firstBtn,'Tab wrap must skip disabled input and land on first enabled button');

 modal.destroy(true);
 assert.equal(sibling.inert,false);
 assert.equal(doc.activeElement,opener);
});

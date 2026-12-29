import {test} from 'node:test';
import {getEventListeners} from 'node:events';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {bindChatSurface} from '../ui/chat-layout.mjs';
import {bindDockReveal} from '../ui/desktop-shell.mjs';
import {setupSettingsWindow} from '../ui/settings.mjs';
import {setupSettingsPage,visibleViewportBounds} from '../ui/settings-page.mjs';
import {setupSessionStatus} from '../ui/session-status.mjs';
import {setupChatLayer} from '../ui/layered-chat.mjs';
import {setupBrowser} from '../ui/browser.mjs';
import {setupImageView} from '../../../Tool/base/official/view_image/presentation/desktop.mjs';
import {setupSearchView} from '../../../Tool/base/official/web_search/presentation/desktop.mjs';
import {createBriefLines} from '../../../Program/official/link/product/office/web/station-glance.mjs';
import {bindInboxReading} from '../../../Program/contacts/inbox-reading.mjs';
import {positionMenu} from '../ui/interaction.mjs';
import {createThemeViewport} from '../ui/theme-library-viewer.mjs';
import {createSpatialDomain,expansionPlacement,attachPanelResize} from '../../../../../中枢/UI/spatial-domain.mjs';
import {containViewport} from '../../../../../中枢/UI/infinite-canvas.mjs';
import {eyraLayout} from '../ui/eyra-float.mjs';
import {createChatViewport} from '../ui/chat-viewport.mjs';
import {clampFloatingPtyGeometry,setupShellWorkspace} from '../ui/shell-workspace.mjs';
import {setupSubconscious} from '../ui/subconscious.mjs';

function makeStyle(){
 const props=new Map();
 return {
  height:'',left:'',top:'',bottom:'',transform:'',
  setProperty(k,v){props.set(k,String(v));},
  getPropertyValue(k){return props.get(k)||'';},
  removeProperty(k){props.delete(k);},
  _props:props,
 };
}

function makeNode(doc,tag='div'){
 const classes=new Set();
 const attrs=new Map();
 return Object.assign(new EventTarget(),{
  tagName:tag.toUpperCase(),
  ownerDocument:doc,
  dataset:{},
  style:makeStyle(),
  children:[],
  hidden:false,
  disabled:false,
  isConnected:true,
  clientWidth:800,
  clientHeight:600,
  classList:{
   add(...names){for(const n of names)classes.add(n);},
   remove(...names){for(const n of names)classes.delete(n);},
   contains(n){return classes.has(n);},
   toggle(n,force){const on=force===undefined?!classes.has(n):!!force;if(on)classes.add(n);else classes.delete(n);return on;},
  },
  setAttribute(k,v){attrs.set(k,String(v));},
  getAttribute(k){return attrs.has(k)?attrs.get(k):null;},
  hasAttribute(k){return attrs.has(k);},
  removeAttribute(k){attrs.delete(k);},
  append(...items){for(const child of items){this.children.push(child);child.parentElement=this;}},
  replaceChildren(...items){this.children=[];this.append(...items);},
  insertAdjacentHTML(){},
  cloneNode(){return makeNode(doc,tag);},
  remove(){this.isConnected=false;},
  contains(node){return node===this||this.children.some(c=>c.contains?.(node));},
  closest(){return null;},
  matches(){return false;},
  querySelector(){return null;},
  querySelectorAll(){return [];},
  getBoundingClientRect(){return {x:0,y:0,left:0,top:0,right:this.clientWidth,bottom:this.clientHeight,width:this.clientWidth,height:this.clientHeight};},
 });
}

test('bindChatSurface coalesces ResizeObserver margin writes into rAF and cancels on close',()=>{
 const doc=new EventTarget(),frames=new Map();
 let seq=0,onResize=null;
 const win=Object.assign(new EventTarget(),{
  requestAnimationFrame(fn){frames.set(++seq,fn);return seq;},
  cancelAnimationFrame(id){frames.delete(id);},
  ResizeObserver:class{constructor(fn){onResize=fn;}observe(){}disconnect(){}},
  getComputedStyle(){return {fontSize:'16px',getPropertyValue:()=>''};},
 });
 doc.defaultView=win;
 doc.body=makeNode(doc,'body');
 const root=makeNode(doc,'section');
 root.clientWidth=960;
 let writes=0;
 const origSet=root.style.setProperty.bind(root.style);
 root.style.setProperty=(k,v)=>{writes++;return origSet(k,v);};
 const surface=bindChatSurface(root,()=>({chatLayout:{maxWidth:640,position:50}}));
 const initialWrites=writes;
 assert.ok(initialWrites>0,'initial mount computes margins once');
 root.clientWidth=840;
 onResize();onResize();onResize();
 assert.equal(writes,initialWrites,'ResizeObserver must not synchronously write layout styles');
 assert.equal(frames.size,1,'burst resizes coalesce to one animation frame');
 for(const fn of [...frames.values()]){frames.clear();fn();}
 assert.ok(writes>initialWrites,'scheduled frame applies updated margins');
 const afterFrame=writes;
 root.clientWidth=720;
 onResize();
 assert.equal(frames.size,1);
 surface.close();
 assert.equal(frames.size,0,'close cancels pending animation frame');
 assert.equal(writes,afterFrame);
});

test('setupSettingsWindow defers ResizeObserver overlay writes to rAF and cancels cleanly on close',async()=>{
 const doc=new EventTarget(),frames=new Map();
 let seq=0,onResize=null,disconnected=false;
 const win=Object.assign(new EventTarget(),{
  requestAnimationFrame(fn){frames.set(++seq,fn);return seq;},
  cancelAnimationFrame(id){frames.delete(id);},
  ResizeObserver:class{constructor(fn){onResize=fn;}observe(){}disconnect(){disconnected=true;}},
 });
 doc.defaultView=win;
 doc.body=makeNode(doc,'body');
 const bodyCol=makeNode(doc,'div');
 const navCol=makeNode(doc,'div');
 const pane=makeNode(doc,'dialog');
 pane.querySelector=sel=>sel==='.onboard-header'?navCol:null;
 const nodes={
  onboarding:pane,
  'settings-extension-placement':makeNode(doc,'button'),
  'settings-extension-position':makeNode(doc,'span'),
  'settings-extension-home':makeNode(doc,'button'),
  'settings-body':bodyCol,
  'view-surface':makeNode(doc,'div'),
  'status-anchor':makeNode(doc,'div'),
  'close-onboarding':makeNode(doc,'button'),
  'close-window':makeNode(doc,'button'),
  'minimize-window':makeNode(doc,'button'),
  'maximize-window':makeNode(doc,'button'),
 };
 doc.getElementById=id=>nodes[id]||null;
 doc.querySelector=()=>null;
 doc.querySelectorAll=()=>[];
 let stateListener=()=>{};
 const extension={
  describe:async()=>({ok:true,placement:'attached',visible:true,overlayClearance:{bottom:80,left:0,right:200}}),
  onState(fn){stateListener=fn;return()=>{};},
  onVisibility(){return()=>{};},
 };
 const ctrl=setupSettingsWindow({},extension,{doc});
 await ctrl.initialize();
 let propWrites=0;
 const origSet=bodyCol.style.setProperty.bind(bodyCol.style);
 bodyCol.style.setProperty=(k,v)=>{propWrites++;return origSet(k,v);};
 onResize();onResize();
 assert.equal(propWrites,0,'ResizeObserver must not synchronously write --settings-overlay-space');
 assert.equal(frames.size,1,'burst ResizeObserver callbacks coalesce into one rAF');
 for(const fn of [...frames.values()]){frames.clear();fn();}
 assert.equal(propWrites,1,'overlay clearance applies cleanly inside rAF');
 onResize();
 assert.equal(frames.size,1);
 ctrl.close();
 assert.equal(frames.size,0,'close cancels queued overlay rAF');
 assert.equal(disconnected,true);
});

test('visibleViewportBounds rejects collapsed, out-of-window and fractional-zoom sliver rectangles without throwing',()=>{
 const win={innerWidth:160,innerHeight:28};
 assert.equal(visibleViewportBounds({x:0,y:56,width:160,height:1},win),null);
 assert.equal(visibleViewportBounds({x:160,y:0,width:100,height:28},win),null);
 assert.equal(visibleViewportBounds({x:-200,y:0,width:100,height:28},win),null);
 assert.equal(visibleViewportBounds({x:0,y:0,width:1,height:28},win),null);
 // Fractional-zoom slivers (<4 CSS px) would collapse after ceil/floor at 0.8x-1.5x zoom.
 assert.equal(visibleViewportBounds({x:0,y:60,width:320,height:0.4},{innerWidth:390,innerHeight:60.4}),null);
 assert.equal(visibleViewportBounds({x:0,y:60.25,width:320,height:2.1},{innerWidth:390,innerHeight:62.35}),null);
 assert.deepEqual(visibleViewportBounds({x:0,y:56,width:800,height:544},{innerWidth:800,innerHeight:600}),{x:0,y:56,width:800,height:544});
 // Minimal mocks without innerWidth/innerHeight still enforce >=4px minimum size.
 assert.equal(visibleViewportBounds({x:0,y:54,width:820,height:0},new EventTarget()),null);
 assert.deepEqual(visibleViewportBounds({x:0,y:54,width:820,height:458},new EventTarget()),{x:0,y:54,width:820,height:458});
});

test('setupSettingsPage skips collapsed/minimized bounds and recovers cleanly after pendingBounds restore',async t=>{
 const doc=new EventTarget(),frames=new Map(),surfaceCalls=[],errors=[];
 let seq=0,onResize=null;
 const win=Object.assign(new EventTarget(),{
  innerWidth:160,
  innerHeight:28,
  requestAnimationFrame(fn){frames.set(++seq,fn);return seq;},
  cancelAnimationFrame(id){frames.delete(id);},
  getComputedStyle(){return {getPropertyValue:k=>k==='--titlebar-height'?'56px':''};},
 });
 const oldRO=Object.getOwnPropertyDescriptor(globalThis,'ResizeObserver');
 globalThis.ResizeObserver=class{constructor(fn){onResize=fn;}observe(){}disconnect(){}};
 t.after(()=>{if(oldRO)Object.defineProperty(globalThis,'ResizeObserver',oldRO);else delete globalThis.ResizeObserver;});
 doc.defaultView=win;
 doc.body=makeNode(doc,'body');
 const host=makeNode(doc,'section'),entry=makeNode(doc,'button');
 host.getBoundingClientRect=()=>({x:0,y:56,width:160,height:1});
 doc.getElementById=id=>id==='settings-surface'?host:id==='api-bubble'?entry:null;
 doc.querySelector=()=>null;
 let currentView='';
 const navigation={
  request(){},
  open(id){currentView=id;},
  resume(){currentView='home';},
  is(id){return currentView===id;},
 };
 let pendingBounds=false;
 const api={
  extensionOpen:async()=>({ok:true,placement:'attached',visible:false}),
  extensionSurface:async p=>{
   surfaceCalls.push(p);
   if(p.visible&&pendingBounds)return {ok:true,prepared:false,skipped:true,pendingBounds:true};
   return {ok:true,prepared:true};
  },
 };
 const page=setupSettingsPage(api,navigation,{doc,onError:e=>errors.push(e)});
 t.after(()=>page.close());
 // Opening while minimized (160x28, titlebar 56) must NOT send out-of-window bounds.
 await page.open();
 assert.equal(surfaceCalls.some(c=>c.prepare||c.visible),false);
 assert.deepEqual(errors,[]);

 // Restoring to real dimensions lets open() prepare and show cleanly.
 surfaceCalls.length=0;
 win.innerWidth=1024;win.innerHeight=700;
 host.getBoundingClientRect=()=>({x:0,y:56,width:1024,height:644});
 await page.open();
 assert.equal(currentView,'settings-view');
 assert.equal(surfaceCalls.filter(c=>c.prepare).length,1);
 assert.equal(surfaceCalls.filter(c=>c.visible).length,1);

 // A subsequent host pendingBounds response clears signature and recovers on restore.
 surfaceCalls.length=0;
 pendingBounds=true;
 host.getBoundingClientRect=()=>({x:0,y:56,width:900,height:644});
 onResize();
 for(const fn of [...frames.values()]){frames.clear();fn();}
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(surfaceCalls.length,1);
 assert.equal(surfaceCalls[0].visible,true);

 // Window restores and fires visibilitychange -> re-presents the same rectangle without staying stuck.
 pendingBounds=false;
 doc.dispatchEvent(new Event('visibilitychange'));
 for(const fn of [...frames.values()]){frames.clear();fn();}
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(surfaceCalls.length,2);
 assert.equal(surfaceCalls[1].visible,true);
 assert.deepEqual(errors,[]);
});

test('setupSessionStatus coalesces menu ResizeObserver repositioning into rAF and cancels on close',()=>{
 const doc=new EventTarget(),frames=new Map();
 let seq=0,onResize=null;
 const win=Object.assign(new EventTarget(),{
  CustomEvent,
  clearTimeout,
  requestAnimationFrame(fn){frames.set(++seq,fn);return seq;},
  cancelAnimationFrame(id){frames.delete(id);},
  ResizeObserver:class{constructor(fn){onResize=fn;}observe(){}disconnect(){}},
 });
 doc.defaultView=win;
 doc.body=makeNode(doc,'body');
 const dialog=makeNode(doc,'dialog');
 dialog.open=true;
 dialog.showModal=()=>{dialog.open=true;};
 dialog.close=()=>{dialog.open=false;};
 const button=makeNode(doc,'button'),indicators=makeNode(doc,'div');
 doc.createElement=tag=>tag==='dialog'?dialog:makeNode(doc,tag);
 doc.getElementById=id=>id==='model-display'?button:id==='session-indicators'?indicators:null;
 const status=setupSessionStatus({conversation:async()=>({sessions:[]})},{current:'home',is:()=>false},{doc});
 onResize();onResize();
 assert.equal(frames.size,1,'ResizeObserver bursts schedule a single reposition frame');
 status.close();
 assert.equal(frames.size,0,'close cancels queued menu reposition frame');
});

test('setupChatLayer defers regionObserver repositioning to rAF and cancels on close',()=>{
 const doc=new EventTarget(),frames=new Map(),observers=[];
 let seq=0;
 const win=Object.assign(new EventTarget(),{
  Event,
  innerWidth:1180,
  innerHeight:720,
  requestAnimationFrame(fn){frames.set(++seq,fn);return seq;},
  cancelAnimationFrame(id){frames.delete(id);},
  ResizeObserver:class{constructor(fn){this.fn=fn;this.targets=[];observers.push(this);}observe(el){this.targets.push(el);}disconnect(){this.disconnected=true;}},
  MutationObserver:class{observe(){}disconnect(){}},
  matchMedia(){return {matches:false,addEventListener(){},removeEventListener(){}};},
  getComputedStyle(){return {getPropertyValue:()=>''};},
 });
 doc.defaultView=win;
 doc.body=makeNode(doc,'body');
 const stage=makeNode(doc,'aside');stage.id='stage';
 doc.getElementById=id=>id==='stage'?stage:null;
 doc.createElement=tag=>makeNode(doc,tag);
 doc.querySelector=()=>null;
 doc.querySelectorAll=()=>[];
 const layer=setupChatLayer({nodes:[],doc,container:doc.body,initialOpen:false});
 const regionObs=observers.find(o=>o.targets.includes(doc.body));
 assert.ok(regionObs,'regionObserver observes container');
 const mini=doc.body.children.at(-1);
 mini.hidden=false;
 let transformWrites=0;
 let currentTransform='';
 Object.defineProperty(mini.style,'transform',{
  get(){return currentTransform;},
  set(v){transformWrites++;currentTransform=v;},
 });
 regionObs.fn();regionObs.fn();
 assert.equal(transformWrites,0,'regionObserver must not synchronously mutate mini.style.transform');
 assert.equal(frames.size,1,'burst region resizes coalesce to a single rAF');
 for(const fn of [...frames.values()]){frames.clear();fn();}
 assert.equal(transformWrites,1,'rAF flush applies the updated position once');
 regionObs.fn();
 assert.equal(frames.size,1);
 layer.close();
 assert.equal(frames.size,0,'close cancels queued region reposition frame');
 assert.equal(regionObs.disconnected,true);
});

test('desktop shell batches dock ResizeObserver callbacks and releases queued work on teardown',()=>{
 const doc=new EventTarget(),frames=new Map(),cancelled=[];
 let resize,observed,disconnected=0,reads=0,nextFrame=1;
 const win=doc.defaultView=Object.assign(new EventTarget(),{
  ResizeObserver:class{
   constructor(callback){resize=callback;}
   observe(target){observed=target;}
   disconnect(){disconnected++;}
  },
  // The second scheduling request deliberately returns a valid handle of zero.
  requestAnimationFrame(callback){const id=nextFrame--;frames.set(id,callback);return id;},
  cancelAnimationFrame(id){cancelled.push(id);frames.delete(id);},
 });
 doc.body=makeNode(doc,'body');
 const dock=makeNode(doc),tab=makeNode(doc,'button');
 doc.getElementById=id=>id==='desktop-dock'?dock:null;
 dock.append(tab);
 dock.clientWidth=120;dock.scrollWidth=300;dock.scrollLeft=0;
 dock.querySelector=selector=>selector==='[aria-current=page]'?tab:null;
 tab.getBoundingClientRect=()=>{reads++;return {left:130,right:170};};
 const stop=bindDockReveal(doc);
 assert.equal(observed,dock);
 resize();resize();resize();
 assert.equal(reads,0);
 assert.equal(dock.scrollLeft,0);
 assert.equal(frames.size,1);
 const [paint]=frames.values();frames.clear();paint();
 assert.equal(reads,1);
 assert.ok(dock.scrollLeft>0);
 resize();resize();
 assert.equal(frames.size,1);
 const late=frames.get(0);
 stop();stop();
 assert.deepEqual(cancelled,[0]);
 assert.equal(frames.size,0);
 assert.equal(disconnected,1);
 for(const [target,event] of [[doc,'workspace-view-change'],[dock,'module-order-ready'],[dock,'focusin'],[win,'pagehide']]){
  assert.equal(getEventListeners(target,event).length,0,event);
 }
 resize();late();
 assert.equal(frames.size,0);
 assert.equal(reads,1);
});

test('conversation, theme-library, look, computer, browser-shell, link, partners, library-preview and agent-dock ResizeObservers schedule via rAF and cancel on teardown',()=>{
 const uiDir=path.resolve(import.meta.dirname,'../ui');
 const lookPath=path.resolve(import.meta.dirname,'../../../Program/settings/look.mjs');
 const computerPath=path.resolve(import.meta.dirname,'../../../Program/os/computer.mjs');
 const browserShellPath=path.resolve(import.meta.dirname,'../../../Program/official/browser/ui/browser-shell.js');
 const linkWebDir=path.resolve(import.meta.dirname,'../../../Program/official/link/product/office/web');
 const libraryPreviewPath=path.resolve(import.meta.dirname,'../../../../../中枢/AIDEBUG/library-preview.mjs');
 const checks=[
  [path.join(uiDir,'conversation.mjs'),/new ResizeObserver\(scheduleResize\)/,/cancelAnimationFrame\(resizeFrame\)/],
  [path.join(uiDir,'theme-library.mjs'),/new ResizeObserver\(scheduleGridResize\)/,/cancelAnimationFrame\?\.\(gridFrame\)/],
  [path.join(uiDir,'agent-dock.mjs'),/new ResizeObserver\(scheduleFixedDock\)/,/cancelAnimationFrame\?\.\(fixedDockFrame\)/],
  [lookPath,/new ResizeObserver\(scheduleStatusWidth\)/,/cancelAnimationFrame\?\.\(statusFrame\)/],
  [lookPath,/replicaFrame=win\.requestAnimationFrame/,/cancelAnimationFrame\?\.\(replicaFrame\)/],
  [computerPath,/new window\.ResizeObserver\(scheduleSizing\)/,/cancelAnimationFrame\?\.\(sizingFrame\)/],
  [browserShellPath,/resizeFrame=requestAnimationFrame\(flushResize\)/,/cancelAnimationFrame\(resizeFrame\)/],
  [path.join(linkWebDir,'partners.mjs'),/new ResizeObserver\(scheduleMeasure\)/,/cancelAnimationFrame\(measureFrame\)/],
  [path.join(linkWebDir,'link.mjs'),/new ResizeObserver\(schedulePlaceTools\)/,/toolSize\.disconnect\(\)/],
  [path.join(linkWebDir,'link.mjs'),/surfaceSizeFrame=requestAnimationFrame\(applySurfaceResize\)/,/surfaceSize\.disconnect\(\)/],
  [path.join(linkWebDir,'link.mjs'),/routeGapsFrame=requestAnimationFrame\(applyRouteGaps\)/,/cancelAnimationFrame\(routeGapsFrame\)/],
  [libraryPreviewPath,/new win\.ResizeObserver\(scheduleFit\)/,/cancelAnimationFrame\?\.\(fitFrame\)/],
  [libraryPreviewPath,/new win\.ResizeObserver\(scheduleUpdate\)/,/cancelAnimationFrame\?\.\(sizeFrame\)/],
  [libraryPreviewPath,/planeFrame=win\.requestAnimationFrame\(syncPlane\)/,/cancelAnimationFrame\?\.\(planeFrame\)/],
 ];
 for(const [file,schedulePattern,cancelPattern] of checks){
  const source=fs.readFileSync(file,'utf8');
  assert.match(source,schedulePattern,`expected rAF-scheduled ResizeObserver in ${path.basename(file)}`);
  assert.match(source,cancelPattern,`expected rAF cancellation on teardown in ${path.basename(file)}`);
 }
});

test('setupBrowser hides on hidden/collapsed/sliver bounds and recovers after pendingBounds restore',async t=>{
 const doc=new EventTarget(),frames=new Map(),surfaceCalls=[];
 let seq=0,onResize=null,pendingBounds=false,rect={x:0,y:60,width:160,height:1};
 const win=Object.assign(new EventTarget(),{
  innerWidth:160,innerHeight:28,
  getComputedStyle(){return {backgroundColor:'',backdropFilter:'',fontFamily:'sans-serif',fontSize:'14px',getPropertyValue:()=>''};}
 });
 const globals={
  document:doc,
  window:win,
  getComputedStyle:win.getComputedStyle,
  MutationObserver:class{observe(){}disconnect(){}},
  ResizeObserver:class{constructor(fn){onResize=fn;}observe(){}disconnect(){}},
  requestAnimationFrame(fn){frames.set(++seq,fn);return seq;},
  cancelAnimationFrame(id){frames.delete(id);},
 };
 for(const [k,v] of Object.entries(globals)){
  const old=Object.getOwnPropertyDescriptor(globalThis,k);
  Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:v});
  t.after(()=>{if(old)Object.defineProperty(globalThis,k,old);else delete globalThis[k];});
 }
 doc.defaultView=win;doc.hidden=false;doc.body=makeNode(doc,'body');
 const nodes=new Map();
 doc.getElementById=id=>{
  if(!nodes.has(id)){
   const n=makeNode(doc,id==='browser-bubble'?'button':'div');
   if(id==='browser-surface')n.getBoundingClientRect=()=>rect;
   nodes.set(id,n);
  }
  return nodes.get(id);
 };
 doc.createElement=tag=>makeNode(doc,tag);
 doc.querySelector=()=>null;
 const flush=async()=>{for(const fn of [...frames.values()]){frames.clear();fn();}await new Promise(r=>setImmediate(r));};
 let notify;
 const ui=setupBrowser({
  browserUser:async()=>({}),
  browserStatus:async()=>({selected:'g1',groups:[{id:'g1',owner:'program/browser',profile:'default',count:1,detached:false}]}),
  browserSurface:async p=>{
   surfaceCalls.push(p);
   if(p.visible&&pendingBounds)return {ok:true,skipped:true,pendingBounds:true};
   return {ok:true};
  },
  onBrowserChanged:fn=>{notify=fn;return()=>{};}
 },{is:id=>id==='browser-view',open(){}},doc);
 try{
  notify({selected:'g1',groups:[{id:'g1',owner:'program/browser',profile:'default',count:1,detached:false}]});
  await flush();
  // Collapsed 160x28 window (y=60 > vh=28) must send visible:false, never out-of-window bounds.
  assert.equal(surfaceCalls.some(c=>c.visible===true),false);
  // Fractional 0.8x sliver must also stay hidden.
  win.innerWidth=390;win.innerHeight=62.35;rect={x:0,y:60.25,width:320,height:2.1};
  onResize();await flush();
  assert.equal(surfaceCalls.some(c=>c.visible===true),false);
  // Restore to full size while host temporarily replies skipped/pendingBounds.
  win.innerWidth=1024;win.innerHeight=700;rect={x:0,y:56,width:1024,height:644};
  pendingBounds=true;onResize();await flush();
  const sentWhilePending=surfaceCalls.filter(c=>c.visible===true).length;
  assert.equal(sentWhilePending,1);
  // Restoring focus/visibility after pendingBounds recovers with identical rectangle.
  pendingBounds=false;win.dispatchEvent(new Event('focus'));await flush();
  assert.equal(surfaceCalls.filter(c=>c.visible===true).length,2);
  // Document hidden suppresses visible surface cleanly.
  doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));await flush();
  assert.equal(surfaceCalls.at(-1).visible,false);
 }finally{ui.close();}
});

test('view_image and web_search defer ResizeObserver compact toggles to rAF and cancel on suspend',()=>{
 const doc=new EventTarget(),frames=new Map(),observers=[];
 let seq=0;
 const win=Object.assign(new EventTarget(),{
  clearInterval(){},setInterval(){return 1;},
  requestAnimationFrame(fn){frames.set(++seq,fn);return seq;},
  cancelAnimationFrame(id){frames.delete(id);},
  ResizeObserver:class{constructor(fn){this.fn=fn;observers.push(this);}observe(){}disconnect(){this.disconnected=true;}},
 });
 doc.defaultView=win;
 doc.createElement=tag=>makeNode(doc,tag);
 doc.createElementNS=(_ns,tag)=>makeNode(doc,tag);
 doc.createTextNode=text=>({textContent:text});
 const make=(tag,cls='',text='')=>{const n=makeNode(doc,tag);if(cls)n.classList.add(...cls.split(' '));n.textContent=text;return n;};

 const imgCtrl=setupImageView({load:async()=>({ok:false}),scopeOf:()=>null,doc,make,activityOutcome:()=>''});
 const pImg={node:make('div'),state:make('span'),body:make('div')};
 pImg.body.getBoundingClientRect=()=>({width:240,height:200});
 imgCtrl.fill(pImg,[{id:'i1',state:'running',revision:1,title:'t'}],{},{});
 const imgObs=observers[0];
 imgObs.fn();imgObs.fn();
 assert.equal(pImg.view.view.classList.contains('compact'),false,'image RO must not synchronously toggle compact');
 assert.equal(frames.size,1,'burst image RO coalesces to one rAF');
 for(const fn of [...frames.values()]){frames.clear();fn();}
 assert.equal(pImg.view.view.classList.contains('compact'),true,'rAF applies compact class cleanly');
 imgObs.fn();assert.equal(frames.size,1);
 imgCtrl.suspend(pImg);
 assert.equal(frames.size,0,'suspend cancels pending image compact frame');

 const searchCtrl=setupSearchView({doc,make,reduced:()=>true,motionAllowed:()=>false,activityOutcome:()=>''});
 const pSearch={node:make('div'),state:make('span'),body:make('div')};
 pSearch.body.getBoundingClientRect=()=>({width:320,height:120});
 searchCtrl.fill(pSearch,[{id:'s1',state:'running',revision:1,title:'q'}],'scope-1');
 const searchObs=observers[1];
 searchObs.fn();searchObs.fn();
 assert.equal(pSearch.searchList.classList.contains('compact'),false,'search RO must not synchronously toggle compact');
 assert.equal(frames.size,1,'burst search RO coalesces to one rAF');
 for(const fn of [...frames.values()]){frames.clear();fn();}
 assert.equal(pSearch.searchList.classList.contains('compact'),true,'rAF applies search compact class cleanly');
 searchObs.fn();assert.equal(frames.size,1);
 searchCtrl.suspend(pSearch);
 assert.equal(frames.size,0,'suspend cancels pending search compact frame');
});

test('station-glance createBriefLines defers data-scroll writes to rAF and cancels on disconnect',t=>{
 const doc=new EventTarget(),frames=new Map();
 let seq=0,onResize=null,disconnected=false;
 const globals={
  document:doc,
  ResizeObserver:class{constructor(fn){onResize=fn;}observe(){}unobserve(){}disconnect(){disconnected=true;}},
  requestAnimationFrame(fn){frames.set(++seq,fn);return seq;},
  cancelAnimationFrame(id){frames.delete(id);},
 };
 for(const [k,v] of Object.entries(globals)){
  const old=Object.getOwnPropertyDescriptor(globalThis,k);
  Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:v});
  t.after(()=>{if(old)Object.defineProperty(globalThis,k,old);else delete globalThis[k];});
 }
 doc.createElement=tag=>Object.assign(makeNode(doc,tag),{offsetWidth:260});
 const box=Object.assign(makeNode(doc,'div'),{clientWidth:120});
 const toggled=[];
 box.closest=sel=>sel==='.seat-brief'?box:null;
 box.toggleAttribute=(k,on)=>{toggled.push([k,!!on]);if(on)box.setAttribute(k,'');else box.removeAttribute(k);};
 Object.defineProperty(box,'firstElementChild',{get:()=>box.children[0]||null});

 const brief=createBriefLines();
 brief.set(box,'长工位简报文字');
 onResize([{target:box},{target:box.firstElementChild}]);
 onResize([{target:box}]);
 assert.equal(toggled.length,0,'createBriefLines RO must not synchronously toggle data-scroll');
 assert.equal(frames.size,1,'burst brief resizes coalesce to one rAF');
 for(const fn of [...frames.values()]){frames.clear();fn();}
 assert.deepEqual(toggled,[['data-scroll',true]]);
 assert.equal(box.firstElementChild.style.getPropertyValue('--travel'),'-140px');
 onResize([{target:box}]);
 assert.equal(frames.size,1);
 brief.disconnect();
 assert.equal(frames.size,0,'disconnect cancels queued brief measurement frame');
 assert.equal(disconnected,true);
});

test('bindInboxReading coalesces ResizeObserver restores into rAF and cancels on close',async()=>{
 const doc=new EventTarget(),frames=new Map();
 let seq=0,onResize=null,disconnected=false,rowTop=240;
 const win=Object.assign(new EventTarget(),{
  setTimeout,clearTimeout,
  requestAnimationFrame(fn){frames.set(++seq,fn);return seq;},
  cancelAnimationFrame(id){frames.delete(id);},
  ResizeObserver:class{constructor(fn){onResize=fn;}observe(){}disconnect(){disconnected=true;}},
 });
 doc.defaultView=win;
 const list=Object.assign(makeNode(doc,'div'),{scrollTop:0,clientHeight:400});
 list.getBoundingClientRect=()=>({top:100});
 const rowNode=makeNode(doc,'div');rowNode.dataset.key='k1';
 rowNode.getBoundingClientRect=()=>({top:rowTop});
 const ctrl=bindInboxReading(list,async()=>({rows:[{key:'k1',y:20}]}),{
  ready:()=>true,rows:()=>[{node:rowNode}],onError:e=>{throw e;}
 });
 await new Promise(r=>setImmediate(r));
 assert.equal(list.scrollTop,120,'initial restore aligns reading row');
 rowTop=260;
 onResize();onResize();
 assert.equal(list.scrollTop,120,'RO must not synchronously rewrite list.scrollTop');
 assert.equal(frames.size,1,'burst inbox RO coalesces to one rAF');
 for(const fn of [...frames.values()]){frames.clear();fn();}
 assert.equal(list.scrollTop,260,'rAF flush aligns updated reading row');
 onResize();assert.equal(frames.size,1);
 ctrl.close();
 assert.equal(frames.size,0,'close cancels pending inbox restore rAF');
 assert.equal(disconnected,true);
});

test('bindInboxReading settles immediately when preference omits rows, skips NaN y, and suppresses post-close errors',async()=>{
 const doc=new EventTarget();
 const win=Object.assign(new EventTarget(),{setTimeout,clearTimeout});
 doc.defaultView=win;
 const list=Object.assign(makeNode(doc,'div'),{scrollTop:80,clientHeight:400});
 list.getBoundingClientRect=()=>({top:0});
 const rowNode=makeNode(doc,'div');rowNode.dataset.key='k1';
 rowNode.getBoundingClientRect=()=>({top:40});
 const writes=[],errors=[];
 let rejectFlush=false;
 const ctrl=bindInboxReading(list,async payload=>{
  if(!payload.rows)return {};
  writes.push(payload.rows);
  if(rejectFlush)throw Error('late write failure');
 },{ready:()=>true,rows:()=>[{node:rowNode}],onError:e=>errors.push(e)});
 await new Promise(r=>setImmediate(r));
 // Scroll event must now be captured even without user wheel/pointerdown because missing rows settled cleanly.
 list.dispatchEvent(new Event('scroll'));
 await ctrl.flush();
 assert.equal(writes.length,1,'scrolling after empty preference object must persist bookmark');
 assert.equal(writes[0][0].key,'k1');
 // Post-close flush rejection must not invoke onError.
 rejectFlush=true;
 list.scrollTop=120;
 rowNode.getBoundingClientRect=()=>({top:10});
 list.dispatchEvent(new Event('scroll'));
 ctrl.close();
 await new Promise(r=>setImmediate(r));
 assert.deepEqual(errors,[],'errors after close() must be suppressed');

 // Counterexample: non-finite y in saved rows must not turn scrollTop into NaN.
 const list2=Object.assign(makeNode(doc,'div'),{scrollTop:50,clientHeight:400});
 list2.getBoundingClientRect=()=>({top:0});
 const ctrl2=bindInboxReading(list2,async()=>({rows:[{key:'k1',y:Number.NaN}]}),{
  ready:()=>true,rows:()=>[{node:rowNode}],onError:e=>{throw e;}
 });
 await new Promise(r=>setImmediate(r));
 assert.equal(list2.scrollTop,50,'non-finite saved y must not corrupt scrollTop to NaN');
 ctrl2.close();
});

test('positionMenu keeps popups inside 160x28 collapsed and visualViewport-zoomed bounds',()=>{
 const win={innerWidth:160,innerHeight:28};
 const doc={defaultView:win};
 const anchor={getBoundingClientRect:()=>({left:10,right:90,top:4,bottom:24,width:80,height:20})};
 const menu={ownerDocument:doc,style:{},getBoundingClientRect:()=>({width:140,height:120})};
 positionMenu(menu,anchor);
 const top=parseFloat(menu.style.top),maxH=parseFloat(menu.style.maxHeight);
 const left=parseFloat(menu.style.left),maxW=parseFloat(menu.style.maxWidth);
 assert.ok(top>=0&&top<28,`top (${top}) must stay inside 28px viewport`);
 assert.ok(maxH>0&&top+maxH<=28,`top+maxH (${top+maxH}) must not exceed 28px viewport`);
 assert.ok(left>=0&&left+maxW<=160,`left+maxW (${left+maxW}) must stay inside 160px viewport`);

 // Respect visualViewport offset & shrunk dimensions under browser zoom.
 const zWin={innerWidth:320,innerHeight:560,visualViewport:{offsetLeft:12,offsetTop:8,width:214,height:375}};
 const zDoc={defaultView:zWin};
 const zMenu={ownerDocument:zDoc,style:{},getBoundingClientRect:()=>({width:260,height:200})};
 const zAnchor={getBoundingClientRect:()=>({left:190,right:220,top:340,bottom:368,width:30,height:28})};
 positionMenu(zMenu,zAnchor,{align:'end'});
 assert.ok(parseFloat(zMenu.style.left)>=12,'respects visualViewport.offsetLeft');
 assert.ok(parseFloat(zMenu.style.left)+parseFloat(zMenu.style.maxWidth)<=12+214,'stays inside visualViewport width');
 assert.ok(parseFloat(zMenu.style.top)>=8,'respects visualViewport.offsetTop');
});

test('createThemeViewport preserves pan position across 0x0 shrink and defers ResizeObserver to rAF',t=>{
 const frames=new Map();
 let seq=0,roCb=null,disconnected=false;
 const oldRO=Object.getOwnPropertyDescriptor(globalThis,'ResizeObserver');
 globalThis.ResizeObserver=class{constructor(fn){roCb=fn;}observe(){}disconnect(){disconnected=true;}};
 t.after(()=>{if(oldRO)Object.defineProperty(globalThis,'ResizeObserver',oldRO);else delete globalThis.ResizeObserver;});
 const win={
  requestAnimationFrame(fn){frames.set(++seq,fn);return seq;},
  cancelAnimationFrame(id){frames.delete(id);},
 };
 const listeners=new Map();
 const mkEl=()=>({
  className:'',dataset:{},style:{},children:[],
  replaceChildren(...c){this.children=c;},
  addEventListener(type,fn){listeners.set(type,fn);},
  removeEventListener(){},
  getBoundingClientRect:()=>({left:0,top:0,width:viewport.clientWidth,height:viewport.clientHeight}),
  hasPointerCapture:()=>false,setPointerCapture(){},releasePointerCapture(){},
  closest:()=>null,remove(){}
 });
 const viewport=Object.assign(mkEl(),{clientWidth:400,clientHeight:300,ownerDocument:{createElement:mkEl,defaultView:win}});
 const tv=createThemeViewport(viewport);
 const img=Object.assign(mkEl(),{tagName:'IMG',naturalWidth:1600,naturalHeight:900,offsetWidth:533,offsetHeight:300});
 tv.replace(img);
 tv.zoomIn();
 listeners.get('pointerdown')({button:0,pointerId:1,clientX:200,clientY:150,target:viewport,preventDefault(){}});
 listeners.get('pointermove')({pointerId:1,clientX:280,clientY:190});
 listeners.get('pointerup')({pointerId:1});
 const before=viewport.children[0].style.transform;
 assert.equal(before,'translate(80px,40px) scale(1.5)');

 // Burst ResizeObserver at 0x0 coalesces into one rAF and does not wipe pan state.
 viewport.clientWidth=0;viewport.clientHeight=0;
 roCb();roCb();
 assert.equal(frames.size,1,'burst ResizeObserver coalesces to one rAF');
 for(const fn of [...frames.values()]){frames.clear();fn();}
 assert.equal(viewport.children[0].style.transform,before,'0x0 shrink keeps pan transform untouched');
 assert.notEqual(img.style.width,'0px','0x0 shrink does not zero image cover width');

 // Restore to 400x300 preserves exact pan transform.
 viewport.clientWidth=400;viewport.clientHeight=300;
 roCb();
 for(const fn of [...frames.values()]){frames.clear();fn();}
 assert.equal(viewport.children[0].style.transform,before,'restore keeps exact pan position');

 roCb();assert.equal(frames.size,1);
 tv.destroy();
 assert.equal(frames.size,0,'destroy cancels pending ResizeObserver rAF');
 assert.equal(disconnected,true);
});

test('code canvas guards collapsed sizes, map tracing releases listeners and glass-select cleans up',async()=>{
 const codeDir=path.resolve(import.meta.dirname,'../../../Program/code');
 const uiDir=path.resolve(import.meta.dirname,'../ui');
 const codeSrc=fs.readFileSync(path.join(codeDir,'code.mjs'),'utf8');
 assert.match(codeSrc,/if\(!width\|\|!height\)return;/,'code.mjs skips 0x0 collapsed stage resize');
 assert.doesNotMatch(codeSrc,/createCanvasToolbar|setupCodeDesk|code-project-bar/,'observer canvas never installs a toolbar or editor');
 assert.match(codeSrc,/x:p\.x\+\(width-w\)\/2,y:p\.y\+\(height-h\)\/2/,'manual camera stays centered when resized');
 assert.match(codeSrc,/observer\.observe\(model\.stage\)/,'resize follows the visible map stage');
 // Dependency tracing no longer owns a floating inspector or a resize frame.
 // Exercise selection and teardown while the viewport has no geometry.
 const {setupMapInspection}=await import('../../../Program/code/map-inspection.mjs');
 const doc=Object.assign(new EventTarget(),{defaultView:new EventTarget()});
 const viewport=Object.assign(new EventTarget(),{ownerDocument:doc,dataset:{},clientWidth:0,clientHeight:0});
 const node={dataset:{inspect:'file:zero.ts',file:'zero.ts'},setAttribute(){}};
 viewport.closest=()=>node;
 const model={targets:new Map([['file:zero.ts',node]]),trace:()=>{}};
 const controller=new AbortController();
 const inspection=setupMapInspection(viewport,()=>model,()=>true,controller.signal);
 viewport.dispatchEvent(new Event('click'));
 assert.equal(inspection.selected,'file:zero.ts');
 controller.abort();
 viewport.dispatchEvent(new Event('click'));
 assert.equal(inspection.selected,'');
 assert.equal(node.dataset.selected,undefined);
 const selectSrc=fs.readFileSync(path.join(uiDir,'glass-select.mjs'),'utf8');
 assert.match(selectSrc,/vw < 80 \|\| vh < 60/,'glass-select dismisses on collapsed 160x28 viewport');
 assert.match(selectSrc,/visualViewport\?\.removeEventListener\('resize',schedule\)/,'glass-select cleans up visualViewport resize listener');
});

test('spatial-domain and infinite-canvas handle 0x0 shrink without NaN and clamp narrow panel resize when min > max',()=>{
 const ep=expansionPlacement({x:100,y:100,width:40,height:40},{width:0,height:0},{x:0,y:0,width:320,height:560});
 assert.equal(Number.isFinite(ep.cost),true,'expansionPlacement 0x0 cost must stay finite');
 const cv=containViewport({left:0,top:0,width:320,height:560},0,0);
 assert.equal(Number.isFinite(cv.x)&&Number.isFinite(cv.y)&&Number.isFinite(cv.scale),true,'containViewport 0x0 stays finite');
 assert.equal(cv.scale,1);

 const doc=new EventTarget();
 const win=new EventTarget();
 doc.defaultView=win;
 const panel=Object.assign(makeNode(doc,'div'),{offsetWidth:300,offsetHeight:200});
 doc.createElement=tag=>makeNode(doc,tag);
 let applied=null;
 const rz=attachPanelResize(panel,{
  limits:()=>({minWidth:354,maxWidth:296,minHeight:154,maxHeight:100}),
  apply:v=>{applied=v;}
 });
 rz.grip.onkeydown({key:'ArrowRight',shiftKey:false,preventDefault(){},stopPropagation(){}});
 assert.deepEqual(applied,{width:296,height:100},'narrow viewport maxWidth/maxHeight caps panel instead of overflowing to minWidth');
 rz.destroy();
});

test('attachPanelResize keyboard ignores modifier combos, respects axis restriction and flips data-left/data-top',()=>{
 const doc=new EventTarget();doc.defaultView=new EventTarget();
 doc.createElement=tag=>makeNode(doc,tag);
 const panel=Object.assign(makeNode(doc,'div'),{offsetWidth:300,offsetHeight:200});
 const calls=[];
 const rzX=attachPanelResize(panel,{axis:'x',limits:()=>({minWidth:100,maxWidth:600,minHeight:100,maxHeight:600}),apply:v=>calls.push(v)});
 rzX.grip.setAttribute('data-left','');
 // 1. Alt/Ctrl/Meta combos must never be intercepted or call apply.
 for(const mod of [{altKey:true},{ctrlKey:true},{metaKey:true}]){
  let prevented=false;
  rzX.grip.onkeydown({key:'ArrowLeft',...mod,preventDefault(){prevented=true;},stopPropagation(){}});
  rzX.grip.onkeydown({key:'Home',...mod,preventDefault(){prevented=true;},stopPropagation(){}});
  assert.equal(prevented,false,'modifier key combo must not be hijacked');
 }
 assert.equal(calls.length,0);
 // 2. Non-active axis (ArrowUp/ArrowDown when axis==='x') must not preventDefault or fire apply.
 let upPrevented=false;
 rzX.grip.onkeydown({key:'ArrowUp',preventDefault(){upPrevented=true;},stopPropagation(){}});
 assert.equal(upPrevented,false,'axis=x must not swallow ArrowUp');
 assert.equal(calls.length,0);
 // 3. data-left flips ArrowLeft to expand (+8px) and ArrowRight to shrink (-8px), matching pointer drag.
 rzX.grip.onkeydown({key:'ArrowLeft',preventDefault(){},stopPropagation(){}});
 assert.deepEqual(calls.at(-1),{width:308,height:200});
 rzX.grip.onkeydown({key:'ArrowRight',preventDefault(){},stopPropagation(){}});
 assert.deepEqual(calls.at(-1),{width:292,height:200});
 rzX.destroy();

 // data-top + axis='y': ArrowLeft is ignored; ArrowUp expands (+8px) height.
 calls.length=0;
 const rzY=attachPanelResize(panel,{axis:'y',limits:()=>({minWidth:100,maxWidth:600,minHeight:100,maxHeight:600}),apply:v=>calls.push(v)});
 rzY.grip.setAttribute('data-top','');
 let leftPrevented=false;
 rzY.grip.onkeydown({key:'ArrowLeft',preventDefault(){leftPrevented=true;},stopPropagation(){}});
 assert.equal(leftPrevented,false,'axis=y must not swallow ArrowLeft');
 rzY.grip.onkeydown({key:'ArrowUp',preventDefault(){},stopPropagation(){}});
 assert.deepEqual(calls,[{width:300,height:208}]);
 rzY.destroy();
});

test('eyraLayout stays non-negative on 160x28 shrink and caps wroom inside 320px@1.5x viewport',()=>{
 const tiny=eyraLayout({width:160,height:28,lift:70});
 assert.ok(tiny.y>=0&&tiny.ay>=0&&tiny.x>=0,'160x28 shrink must never produce negative ball/anchor y');
 assert.ok(tiny.wroom<=160&&tiny.room<=28,'160x28 bubble room must not exceed viewport');
 const narrowZoom=eyraLayout({width:213,height:375,lift:56});
 assert.ok(narrowZoom.ax+narrowZoom.wroom<=213,'320px@1.5x wroom must stay inside 213px width');
 // Normal 1180x720 desktop layout stays unchanged.
 const wide=eyraLayout({width:1180,height:720,lift:70});
 assert.equal(wide.x,50);
 assert.equal(wide.y,600);
 assert.equal(wide.v,'above');
 assert.equal(wide.h,'left');
});

test('createChatViewport preserves reading anchor and unread count across 0x0 collapse scroll events',()=>{
 const win=new EventTarget();
 win.performance={now:()=>100};
 win.devicePixelRatio=1;
 const doc=new EventTarget();
 doc.hidden=false;doc.defaultView=win;
 doc.createElement=tag=>makeNode(doc,tag);
 const root=Object.assign(makeNode(doc,'div'),{
  isConnected:true,hidden:false,clientHeight:300,scrollHeight:1800,scrollTop:600,
  children:[],
  querySelectorAll(){return [];},
  after(){},
 });
 let pinned=0,restored=0;
 const liveRuns=new Map();
 const vp=createChatViewport(root,{
  following:()=>(root.scrollHeight-root.scrollTop-root.clientHeight)<=32,
  remember:()=>{pinned++;return {id:'row-12',top:600};},
  restore:(_r,a)=>{restored++;root.scrollTop=a.top;},
  stop(){},
  liveRuns,
 });
 vp.pin();
 assert.equal(pinned,1);
 // Collapse container to 0x0 (display:none/minimized) where scrollHeight-scrollTop-clientHeight === 0 <= 32
 root.clientHeight=0;root.scrollHeight=0;root.scrollTop=0;
 root.dispatchEvent(new Event('scroll'));
 // Restore container dimensions with scrollTop reset to 0; settle() must restore the saved anchor!
 root.clientHeight=300;root.scrollHeight=1800;root.scrollTop=0;
 vp.settle();
 assert.equal(restored,1,'0x0 collapse scroll must not clear pinned anchor');
 assert.equal(root.scrollTop,600);
 vp.close();
});

test('clampFloatingPtyGeometry keeps floating PTY strictly inside narrow/zoomed/160x28 viewports and skips 0x0',()=>{
 assert.equal(clampFloatingPtyGeometry({left:100,top:80,width:680,height:420},{width:0,height:0}),null);
 const narrowZoom=clampFloatingPtyGeometry({left:500,top:400,width:680,height:420},{width:215,height:375});
 assert.ok(narrowZoom.left>=0&&narrowZoom.left+narrowZoom.width<=215,'320@1.5x floating PTY must stay within 215px width');
 assert.ok(narrowZoom.top>=0&&narrowZoom.top+narrowZoom.height<=375,'320@1.5x floating PTY must stay within 375px height');
 const narrow390=clampFloatingPtyGeometry({width:680,height:420},{width:390,height:640});
 assert.ok(narrow390.left+narrow390.width<=390,'390px floating PTY must not overflow right to 420px');
 const shrink160=clampFloatingPtyGeometry({left:12,top:40,width:680,height:420},{width:160,height:28});
 assert.ok(shrink160.top>=0&&shrink160.top+shrink160.height<=28&&shrink160.left+shrink160.width<=160,'160x28 shrink keeps PTY inside bounds');
 // Normal 1280x800 desktop preserves requested 680x420 size.
 const wide=clampFloatingPtyGeometry({width:680,height:420},{width:1280,height:800});
 assert.equal(wide.width,680);
 assert.equal(wide.height,420);
});

test('PTY keeps the drag handle below the caption and fits fractional CSS viewports',()=>{
 const geom={left:400,top:-40,width:680,height:420};
 for(const [width,height] of [[214.67,374.67],[320,560],[820,400],[390,161],[160,28]]){
  const box=clampFloatingPtyGeometry(geom,{width,height,titlebarHeight:60});
  assert.ok(box.top>=(height>140?60:0));
  assert.ok(box.left>=0&&box.left+box.width<=width&&box.top+box.height<=height);
 }
 assert.equal(clampFloatingPtyGeometry(geom,{width:0,height:520}),null);
 assert.deepEqual(geom,{left:400,top:-40,width:680,height:420});
});

test('closing shell and diary releases shared event targets, observers and late reads',async()=>{
 const doc=new EventTarget(),nodes=new Map(),frames=new Set();
 let observers=0,seq=0;
 const win=Object.assign(new EventTarget(),{
  visualViewport:new EventTarget(),clearTimeout,clearInterval,
  requestAnimationFrame(){frames.add(++seq);return seq;},cancelAnimationFrame:id=>frames.delete(id),
  setTimeout(){return 1;},
  ResizeObserver:class{constructor(){observers++;}observe(){}disconnect(){observers--;}},
  MutationObserver:class{constructor(){observers++;}observe(){}disconnect(){observers--;}},
 });
 doc.defaultView=win;
 doc.body=makeNode(doc,'body');
 doc.createElement=tag=>makeNode(doc,tag);
 doc.getElementById=id=>{
  if(!nodes.has(id))nodes.set(id,makeNode(doc));
  return nodes.get(id);
 };
 const stage=makeNode(doc);
 const listeners=(target,names)=>names.flatMap(name=>getEventListeners(target,name)).length;
 for(let cycle=0;cycle<3;cycle++){
  const sw=setupShellWorkspace(stage,{},{doc});
  const head=stage.children[2].children[0];
  const resize=stage.children[2].children[2];
  let finish;
  const diary=setupSubconscious({diary:()=>new Promise(resolve=>{finish=resolve;})},{doc});
  diary.update({session_id:'test',subconscious:{diary:{id:7,title:'测试'}}});
  doc.getElementById('diary-ball').dispatchEvent(new Event('click'));
  assert.equal(typeof finish,'function');
  assert.ok(frames.size>0);
  assert.equal(getEventListeners(win.visualViewport,'resize').length,1);
  sw.close();diary.close();sw.close();diary.close();
  finish({diary:{id:7,title:'迟到的回执'}});
  await Promise.resolve();
  assert.equal(doc.getElementById('diary-pop-title').textContent,undefined);
  assert.equal(frames.size,0);
  assert.equal(observers,0);
  assert.equal(listeners(win,['resize','blur','keydown','pagehide','pointermove','pointerup','pointercancel']),0);
  assert.equal(listeners(doc,['pointerdown','keydown','visibilitychange','workspace-view-before-change']),0);
  assert.equal(listeners(win.visualViewport,['resize']),0);
  for(const node of [head,resize,...nodes.values()])assert.equal(listeners(node,['pointerdown','lostpointercapture','click']),0);
 }
});


// A fixture without a task scope drives the production pane and input handlers,
// but cannot instantiate xterm or send a terminal request.
function floatingShellFixture(){
 const doc=new EventTarget(),writes=[];
 const saved={left:85,top:112,width:572,height:336},caption={offsetHeight:60};
 const win=Object.assign(new EventTarget(),{
  visualViewport:Object.assign(new EventTarget(),{width:1200,height:780}),
  localStorage:{getItem:()=>JSON.stringify(saved),setItem:(key,value)=>writes.push(JSON.parse(value))},
  setTimeout:()=>1,setInterval:()=>1,clearTimeout(){},clearInterval(){},requestAnimationFrame:()=>1,
  ResizeObserver:class{observe(){}disconnect(){}},
 });
 doc.defaultView=win;
 doc.body=makeNode(doc);doc.body.classList.add('reduce-motion');
 doc.createElement=tag=>Object.assign(makeNode(doc,tag),{querySelector:s=>s==='.sw-pty-pill-label'?{}:null});
 doc.getElementById=id=>id==='status-anchor'?caption:null;
 const root=makeNode(doc),sw=setupShellWorkspace(root,{},{doc});
 sw.setPreviewFixture({snapshot:{roles:[]},ptyMode:'floating',sessions:[{session_id:7,tty:true,state:'running'}]});
 const pane=root.children[2],head=pane.children[0],grip=pane.children[2],pill=root.children[3];
 const point=(node,type,x,y,buttons=1)=>node.dispatchEvent(Object.assign(new Event(type),{pointerId:1,button:0,buttons,clientX:x,clientY:y}));
 return {doc,win,sw,pane,head,grip,pill,point,writes,saved};
}

test('PTY cancels a drag when a native view consumed pointerup and hover cannot persist geometry',()=>{
 const {win,sw,pane,head,point,writes}=floatingShellFixture();
 try{
  point(head,'pointerdown',90,120);
  point(win,'pointermove',120,160);
  assert.equal(pane.style.left,'115px');
  point(win,'pointermove',300,280,0);
  point(win,'pointerup',300,280,0);
  assert.deepEqual(writes,[]);
  assert.equal(pane.style.left,'85px');
  assert.equal(pane.dataset.dragging,undefined);
 }finally{sw.close();}
});

test('PTY refuses to start dragging if pointer capture is already lost',()=>{
 const {win,sw,pane,head,point,writes}=floatingShellFixture();
 try{
  head.setPointerCapture=()=>{};head.hasPointerCapture=()=>false;
  point(head,'pointerdown',90,120);
  point(win,'pointermove',110,140);
  point(win,'pointerup',110,140,0);
  assert.deepEqual(writes,[]);
  assert.equal(pane.dataset.dragging,undefined);
 }finally{sw.close();}
});

test('PTY preserves geometry after blur, page switch, minimize and re-open',()=>{
 const {win,doc,sw,pane,head,grip,pill,point,writes}=floatingShellFixture();
 const minimize=head.children[4].children[3];
 try{
  for(const interrupt of [
   ()=>win.dispatchEvent(new Event('blur')),
   ()=>doc.dispatchEvent(new Event('workspace-view-before-change')),
   ()=>{doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));doc.hidden=false;},
   ()=>{minimize.onclick();pill.onclick();},
   ()=>point(grip,'lostpointercapture',0,0,0),
  ]){
   point(grip,'pointerdown',657,448);
   point(win,'pointermove',710,500);
   assert.equal(pane.style.width,'625px');
   interrupt();
   point(win,'pointermove',900,560);
   point(win,'pointerup',900,560,0);
   assert.equal(pane.style.width,'572px');
   assert.equal(pane.style.height,'336px');
   assert.deepEqual(writes,[]);
  }
 }finally{sw.close();}
});

test('PTY drag beyond the opposite corner stays at the minimum, preserving the other coordinate',()=>{
 const {win,sw,pane,grip,point,writes,saved}=floatingShellFixture();
 try{
  point(grip,'pointerdown',657,448);
  point(win,'pointermove',120,448);
  assert.equal(pane.style.width,'420px');
  point(win,'pointermove',25,448);
  point(win,'pointerup',25,448,0);
  assert.deepEqual(writes,[{...saved,width:420}]);
 }finally{sw.close();}
});

test('PTY on a short viewport clears the caption when a complete header still fits',()=>{
 const {win,sw,pane,writes}=floatingShellFixture();
 try{
  win.visualViewport.height=132;
  win.visualViewport.dispatchEvent(new Event('resize'));
  assert.ok(parseFloat(pane.style.top)>=60,'header under the caption at '+pane.style.top);
  win.visualViewport.height=780;
  win.visualViewport.dispatchEvent(new Event('resize'));
  assert.equal(pane.style.top,'112px');
  assert.equal(pane.style.height,'336px');
  assert.deepEqual(writes,[]);
 }finally{sw.close();}
});

test('createSpatialDomain destroy resets phase/open cleanly and attachPanelResize guards non-positive/NaN scale',()=>{
 const phases=[];
 let released=0;
 const dom=createSpatialDomain({
  nodes:()=>[],
  mount(){},
  release(){released++;},
  state:p=>phases.push(p),
 });
 dom.set(true);
 assert.equal(dom.open,true);
 assert.equal(dom.phase,'expanding');
 dom.destroy();
 assert.equal(dom.open,false,'destroy must reset open to false');
 assert.equal(dom.phase,'collapsed','destroy must reset phase to collapsed');
 assert.equal(phases.at(-1),'collapsed');
 assert.equal(released,1);

 const doc=new EventTarget();
 const win=new EventTarget();
 win.AbortController=AbortController;
 win.requestAnimationFrame=fn=>{fn();return 1;};
 win.cancelAnimationFrame=()=>{};
 doc.defaultView=win;
 doc.createElement=tag=>makeNode(doc,tag);
 const panel=Object.assign(makeNode(doc,'div'),{offsetWidth:300,offsetHeight:200});
 const applied=[];
 const rz=attachPanelResize(panel,{
  scale:()=>-2,
  limits:()=>({minWidth:100,maxWidth:600,minHeight:100,maxHeight:600}),
  apply:(v,commit)=>applied.push({v,commit}),
 });
 rz.grip.onpointerdown({button:0,isPrimary:true,pointerId:1,clientX:100,clientY:100,preventDefault(){},stopPropagation(){}});
 rz.grip.onpointermove({pointerId:1,clientX:120,clientY:110});
 rz.grip.onpointerup({pointerId:1,clientX:120,clientY:110});
 assert.deepEqual(applied.at(-1),{v:{width:320,height:210},commit:true},'negative scale must fall back to 1 instead of inverting resize');
 rz.destroy();
});


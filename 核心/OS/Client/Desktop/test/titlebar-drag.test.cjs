'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {createTitlebarDrag}=require('../host/titlebar-drag.cjs');

function frame({ignore=false,maximized=false}={}){
 const owner=new EventEmitter(),wc=new EventEmitter(),log=[];
 wc.getZoomFactor=()=>1;
 const normal={x:160,y:90,width:1010,height:660};
 let b=maximized?{x:0,y:0,width:1640,height:980}:{...normal};
 Object.assign(owner,{webContents:wc,getBounds:()=>({...b}),getNormalBounds:()=>({...normal}),
  isMinimized:()=>false,isFullScreen:()=>false,isDestroyed:()=>false,isVisible:()=>true,
  isMaximized:()=>maximized,unmaximize(){maximized=false;b={...normal};},
  setBounds(next){log.push(next);if(!ignore)b={...next};}});
 const drag=createTitlebarDrag(owner,{getDisplayNearestPoint:p=>({
  workArea:{x:p.x<0?-1440:0,y:0,width:p.x<0?1440:1640,height:980}
 })});
 const send=(phase,values={},o=owner,c=wc)=>drag({phase,token:1,origin:{x:700,y:112},dx:36,dy:24,...values},o,c);
 return {owner,wc,send,log};
}
test('accept the owning shell and the pressed top strip only',()=>{
 const {send,owner,log}=frame();
 assert.equal(send('begin',{},null).ok,false);
 assert.equal(send('begin',{},owner,{}).ok,false);
 for(const payload of [{origin:{x:10,y:100}},{origin:{x:180,y:290}},{dx:Infinity},{dy:NaN},{token:'old'}])
  assert.equal(send('begin',payload).ok,false);
 for(const condition of ['isMinimized','isFullScreen','isDestroyed']){
  owner[condition]=()=>true;assert(!send('begin').ok);owner[condition]=()=>false;
 }
 owner.isVisible=()=>false;assert(!send('begin').ok);
 assert.equal(log.length,0);
});
test('stale release cannot end a new drag and idle moves never shift the frame',()=>{
 const {send,owner,log}=frame();
 assert(!send('move').ok);assert(send('begin').ok);
 assert.deepEqual(owner.getBounds(),{x:196,y:114,width:1010,height:660});
 assert(send('move').ok);assert.equal(log.length,1);
 assert(send('begin',{token:2}).ok);assert(!send('end').ok);
 assert(send('move',{token:2,dx:53}).ok);
 assert.equal(send('end',{token:2}).result,'ok');
 assert(!send('move',{token:2}).ok);
});
test('a corner clamped at the work area is distinct from an ignored, valid move',()=>{
 const {send}=frame({ignore:true});
 assert(send('begin').ok);assert.equal(send('end').result,'stuck');
 const f=frame();
 f.send('begin',{dy:-500});f.send('end');
 assert.equal(f.owner.getBounds().y,0);
 f.send('begin',{origin:{x:400,y:25},dx:0,dy:-40});
 assert.equal(f.send('end').result,'unknown');
});
test('release after losing the window or starting navigation is harmless',()=>{
 for(const name of ['blur','hide','closed','minimize','did-start-navigation']){
  const {wc,send,owner,log}=frame();
  assert(send('begin').ok);
  (name==='did-start-navigation'?wc:owner).emit(name);
  assert(!send('move',{dx:200}).ok);assert(!send('end').ok);assert.equal(log.length,1);
 }
});
test('maximized frame restores size, can enter a negative screen and keeps a grip visible',()=>{
 const {send,owner}=frame({maximized:true});
 assert(send('begin',{origin:{x:800,y:27}}).ok);assert(!owner.isMaximized());
 assert.equal(owner.getBounds().width,1010);assert.equal(owner.getBounds().x,343);
 send('move',{dx:-1120,dy:-140});assert.equal(owner.getBounds().y,0);
 assert(owner.getBounds().x<0);
 send('move',{dx:-9000,dy:5000});
 assert.deepEqual(owner.getBounds(),{x:-2354,y:932,width:1010,height:660});
});
test('a second move never accumulates fractional DPI rounding',()=>{
 const {send,owner,log}=frame();
 const bounds=owner.getBounds;
 owner.getBounds=()=>({...bounds(),width:bounds().width+1,height:bounds().height+1});
 send('begin');
 for(let dx=40;dx<200;dx+=3)send('move',{dx});
 assert(log.length>50&&log.every(row=>row.width===1011&&row.height===661));
 send('end');
 for(let n=0;n<10;n++){
  const b=owner.getBounds();
  assert(send('begin',{origin:{x:b.x+70,y:b.y+22}}).ok);
  assert.equal(send('end').result,'ok');
 }
 assert.equal(log.at(-1).height,661);
 owner.emit('will-resize');
 const b=owner.getBounds();
 send('begin',{origin:{x:b.x+70,y:b.y+22}});
 assert.equal(log.at(-1).height,b.height);
});
test('controls, modal, secondary and untrusted presses stay inert. Escape, missing buttons and blur release the grip',async()=>{
 const {installTitlebarDrag}=await import('../ui/titlebar-drag.mjs');
 class Target{
  events={};
  addEventListener(t,fn,opts){this.events[t]=fn;if(t==='blur')this.captureBlur=!!opts?.capture;}
  on(t,props){this.events[t]({type:t,...props});}
 }
 const win=new Target(),doc=new Target(),bar=new Target(),sent=[],results=[];
 Object.assign(win,{AbortController,CustomEvent:class{constructor(_,e){this.detail=e.detail;}}});
 Object.assign(doc,{body:{dataset:{view:'hub-view'}},defaultView:win,getElementById:()=>bar,
  dispatchEvent:e=>results.push(e.detail.result),querySelector:()=>null});
 let captured=null;
 Object.assign(bar,{contains:n=>n===bar||n===button,closest:()=>null,setPointerCapture:id=>{captured=id;},
  hasPointerCapture:id=>captured===id,releasePointerCapture:()=>{captured=null;}});
 const button={closest:()=>button};
 const stop=installTitlebarDrag(doc,{dragWindow:async p=>{sent.push(p.phase);return {ok:true,result:'ok'};}});
 const e={pointerId:4,button:0,isPrimary:true,isTrusted:true,target:bar,screenX:200,screenY:82,buttons:1};
 assert.equal(win.captureBlur,false,'A child input blurring on press must not cancel its window drag');
 for(const extra of [{target:button},{isPrimary:false},{isTrusted:false},{target:{}},{button:1}]){
  bar.on('pointerdown',{...e,...extra});assert.equal(captured,null);
 }
 doc.querySelector=()=>({});bar.on('pointerdown',e);assert.equal(captured,null);doc.querySelector=()=>null;
 for(const action of ['pointercancel','lostpointercapture','blur','escape','missing','pointerup']){
  bar.on('pointerdown',e);
  doc.on('pointermove',{...e,screenX:202});assert.equal(captured,4);
  doc.on('pointermove',{...e,screenX:223});
  if(action==='blur')win.on('blur',{});
  else if(action==='escape')doc.on('keydown',{key:'Escape'});
  else if(action==='missing')doc.on('pointermove',{...e,buttons:0});
  else doc.on(action,e);
  doc.on('pointermove',{...e,screenY:140});assert.equal(captured,null);
 }
 await Promise.resolve();stop();
 assert.deepEqual(sent,Array(6).fill(['begin','end']).flat());
 assert.deepEqual(results,Array(6).fill('ok'));
});

'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {mountSettingsCanvas}=require('../../../Program/settings/settings-canvas.mjs');

// Exercise the actual mounted controls and wheel listener. The DOM double
// lets the dispatched target differ from the current hit during one burst.
function fixture(t,reduced=true){
 const doc=new EventTarget(),win=new EventTarget(),frames=new Map(),captured=new Set();
 let now=0,token=0,resize;
 Object.assign(win,{AbortController,performance:{now:()=>now},getComputedStyle:n=>n.style,
  requestAnimationFrame(fn){frames.set(++token,fn);return token;},
  cancelAnimationFrame(t){frames.delete(t);},
  ResizeObserver:class{constructor(fn){resize=fn;}observe(){}disconnect(){}}});
 const node=tag=>Object.assign(new EventTarget(),{
  tag,ownerDocument:doc,dataset:{},style:{scale:''},children:[],attrs:{},classList:{add(){},remove(){}},
  append(...items){for(const child of items){this.children.push(child);child.parentElement=this;}},
  replaceChildren(...items){this.children=[];this.append(...items);},remove(){this.parentElement=null;},
  setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},
  toggleAttribute(k,v){if(v)this.setAttribute(k,'');else this.removeAttribute(k);},
  contains(n){return n===this||this.children.some(c=>c.contains(n));},
  closest(selector){return selector.split(',').includes(tag)?this:this.parentElement?.closest(selector)||null;},
  hasPointerCapture:id=>captured.has(id),setPointerCapture:id=>captured.add(id),releasePointerCapture:id=>captured.delete(id),
  scrollBy(x,y){this.scrollTop=Math.max(0,Math.min(this.scrollHeight-this.clientHeight,this.scrollTop+y));this.scrollLeft+=x;}
 });
 const body=node('body'),view=node('#view-content'),pane=node('#onboarding'),list=node('.list'),button=node('button'),input=node('input');
 body.classList.contains=k=>reduced&&k==='reduce-motion';
 const section=node('#settings-body > section'),heading=node('h2');
 body.append(view);view.append(pane);pane.append(section);section.append(heading,list,button);list.append(input);
 Object.assign(doc,{defaultView:win,body,createElement:node,createElementNS:(_,tag)=>node(tag),querySelector:()=>null,
  getElementById:id=>id==='view-content'?view:pane,elementFromPoint:()=>doc.hit});
 Object.assign(view,{clientWidth:1201,clientHeight:760,getBoundingClientRect:()=>({left:12,top:30})});
 pane.getBoundingClientRect=()=>{
  const [,x=0,y=0,s=1]=pane.style.transform?.match(/translate\((.*?)px,(.*?)px\) scale\((.*?)\)/)||[];
  return {left:12+(view.clientWidth-1060)/2+Number(x),top:30+Number(y),width:1060*s,height:view.clientHeight*s};
 };
 Object.assign(list,{clientHeight:300,scrollHeight:300,clientWidth:400,scrollWidth:400,scrollTop:0,scrollLeft:0,
  style:{overflowY:'auto',overflowX:'auto'}});
 const mounted=mountSettingsCanvas(doc);
 t.after(()=>mounted.close());
 function emit(type,target,options={}){
  const e=Object.assign(new Event(type,{cancelable:true}),{pointerId:1,pointerType:'mouse',button:0,clientX:501,clientY:240,deltaX:0,deltaY:0},options);
  Object.defineProperty(e,'target',{value:target});
  (type==='keydown'?doc:type==='focusin'?pane:view).dispatchEvent(e);
  return e.defaultPrevented;
 }
 const wheel=(target,deltaY,options={},under=target)=>{doc.hit=under;return emit('wheel',target,{deltaY,...options});};
 const tick=step=>{now+=step;const ready=[...frames.values()];frames.clear();ready.forEach(f=>f(now));};
 const [minus,,plus]=body.children[1].children[0].children,reset=body.children[1].children[1];
 const click=target=>{emit('pointerdown',target);emit('pointerup',target);emit('click',target,{detail:1});};
 return {doc,view,pane,section,heading,list,button,input,frames,captured,mounted,emit,wheel,tick,resize,click,reset,
  key:(target,key,opts)=>emit('keydown',target,{key,...opts}),minus,plus};
}

test('settings wheel preserves a fractional pane origin, including after reverse and window resize',t=>{
 const {view,pane,list,wheel,resize,key,button,plus,minus}=fixture(t);
 assert(wheel(list,-120));
 const b=pane.getBoundingClientRect(),scale=b.width/1060;
 assert(scale>1);
 assert(Math.abs(b.left+(501-12-70.5)*scale-501)<.001);
 assert(Math.abs(b.top+(240-30)*scale-240)<.001);
 assert(wheel(list,120));assert.equal(pane.style.transform,'');
 for(const delta of [90,55,45,120,.5]){
  wheel(button,delta);assert.notEqual(pane.style.transform,'');
  wheel(button,-delta);assert.equal(pane.style.transform,'');
 }
 plus.onclick();assert.equal(view.dataset.camera.split(',')[2],'1.2500');
 view.clientWidth=1341;resize();
 const next=pane.getBoundingClientRect();
 assert.equal(next.left+next.width/2,12+view.clientWidth/2);
 minus.onclick();assert.equal(pane.style.transform,'');
 assert(key(button,'+'));assert(key(button,'0'));assert.equal(pane.style.transform,'');
});

test('hovering controls, both ends of a list and latched wheel targets always zoom the canvas',t=>{
 const {list,button,input,pane,wheel,view}=fixture(t);
 list.scrollHeight=590;
 assert(wheel(input,-120));assert.notEqual(pane.style.transform,'');
 list.scrollTop=290;
 assert(wheel(input,120));assert.equal(pane.style.transform,'');
 list.scrollWidth=600;
 for(const [target,dy,opts,under] of [[input,-120,{ctrlKey:true}],[button,-3,{deltaMode:1},input],[button,0,{deltaX:38},input],[input,80,{},button]]){
  const before=view.dataset.camera;
  assert(wheel(target,dy,opts,under));assert.notEqual(view.dataset.camera,before);
  assert.deepEqual([list.scrollTop,list.scrollLeft],[290,0]);
 }
});

test('settings titles and fields never arm local zoom; the sidebar and editor share a camera',t=>{
 const {doc,view,pane,list,section,input,button,heading,click,wheel,reset,mounted,emit}=fixture(t);
 const camera=view.dataset.camera;
 const unchanged=()=>{
  assert(!Object.hasOwn(section.attrs,'data-canvas-focus'));
  assert.equal(section.style.scale,'');
  assert.equal(doc.activeElement,input);
  assert.equal(list.scrollTop,84);
 };
 list.scrollHeight=900;list.scrollTop=84;doc.activeElement=input;
 assert(!view.attrs['aria-label'].includes('单独缩放'));
 for(const target of [heading,heading,section,list,input,button,pane]){
  click(target);unchanged();assert.equal(view.dataset.camera,camera);
  assert(wheel(input,-120));unchanged();
  assert.notEqual(view.dataset.camera,camera);
  assert.match(pane.style.transform,/scale\(/);
  click(heading);unchanged();
  reset.onclick();unchanged();assert.equal(view.dataset.camera,camera);
 }
 emit('pointerdown',heading);emit('pointermove',heading,{clientX:540});emit('pointerup',heading);
 emit('click',heading,{detail:1});unchanged();
 mounted.hide();unchanged();
});

test('Tab reveals a clipped control without changing zoom or taking over mouse focus',t=>{
 const {view,doc,button,input,plus,frames,emit,tick}=fixture(t);
 plus.onclick();
 const pose=()=>view.dataset.camera.split(',').map(Number);
 const [x,y,scale]=pose();
 doc.activeElement=input;input.getBoundingClientRect=()=>({left:-18,right:100,top:786,bottom:820});
 emit('focusin',input);assert.equal(frames.size,0);
 doc.body.dataset.inputMode='keys';emit('focusin',input);tick(16);
 const [nx,ny,s]=pose();
 assert(Math.abs(nx-x-42)<.2);assert.equal(ny-y,-42);assert.equal(s,scale);
 doc.activeElement=button;button.getBoundingClientRect=()=>({left:100,right:180,top:200,bottom:240});
 emit('focusin',button);tick(16);
 assert.deepEqual(pose(),[nx,ny,s]);
});

test('moving from canvas zoom into scrollable content keeps the same camera',t=>{
 const {pane,input,list,wheel,tick,frames}=fixture(t,false);
 wheel(pane,-110);tick(12);
 const pose=pane.style.transform;
 list.scrollHeight=500;
 assert(wheel(input,80));tick(200);
 assert.notEqual(pane.style.transform,pose);assert.equal(frames.size,0);assert.equal(list.scrollTop,0);
});

test('a press freezes zoom before a slider drag, and editing or composing never takes keyboard zoom',t=>{
 const {input,pane,view,wheel,emit,key,frames,tick}=fixture(t,false);
 wheel(input,-3);tick(12);
 assert('data-zooming' in view.attrs);
 const pose=pane.style.transform;
 emit('pointerdown',input);emit('pointermove',input,{clientX:550});
 wheel(input,120,{buttons:1});emit('pointerup',input);tick(270);
 assert.equal(frames.size,0);assert.equal(pane.style.transform,pose);
 assert(!('data-zooming' in view.attrs));
 for(const keyName of ['0','+','-','Escape'])assert(!key(input,keyName));
 assert(!key(pane,'0',{isComposing:true}));assert(!key(pane,'0',{ctrlKey:true}));
 assert(key(pane,'Escape'));tick(200);assert.equal(pane.style.transform,'');
});

test('background pan crosses four screen pixels, pinch survives capture transfer, hide cancels pending work',t=>{
 const {view,pane,wheel,emit,tick,captured,mounted,frames}=fixture(t,false);
 emit('pointerdown',pane);emit('pointermove',pane,{clientX:505});
 assert.equal(view.dataset.camera,'0.0,0.0,1.0000');
 emit('pointermove',pane,{clientX:508});emit('pointerup',pane);
 assert.equal(view.dataset.camera,'7.0,0.0,1.0000');
 assert(emit('click',pane,{detail:1}));assert(!emit('click',pane,{detail:1}));
 captured.clear();
 emit('pointerdown',pane,{pointerType:'touch'});
 emit('pointerdown',pane,{pointerType:'touch',pointerId:2,clientX:601});
 emit('lostpointercapture',pane,{pointerType:'touch'});
 emit('pointermove',pane,{pointerType:'touch',pointerId:2,clientX:626});
 assert.equal(view.dataset.camera.split(',')[2],'1.2500');
 mounted.hide();assert.equal(captured.size,0);
 const before=pane.style.transform;
 wheel(pane,-120);mounted.hide();tick(200);
 assert.equal(frames.size,0);assert.equal(pane.style.transform,before);
});

test('expanded glass-select allows native wheel inside its popup list while freezing background zoom and pan',t=>{
 const {doc,view,pane,list,wheel,emit,key,tick,frames}=fixture(t,false);
 const popup=doc.createElement('.glass-select-list'),selectBtn=doc.createElement('button');
 pane.append(popup);
 list.scrollHeight=520;
 wheel(pane,-120);tick(12);
 const midZoom=pane.style.transform;
 assert.notEqual(midZoom,'');
 doc.querySelector=sel=>sel.includes('.glass-select[aria-expanded=true]')?selectBtn:null;
 // Wheeling inside the open popup stops in-flight camera zoom without blocking native popup scrolling
 assert.equal(wheel(popup,80),false);
 tick(200);
 assert.equal(frames.size,0);
 assert.equal(pane.style.transform,midZoom);
 // Wheeling over background canvas or scrollable pane while dropdown is open is blocked
 assert.equal(wheel(pane,-120),true);
 assert.equal(wheel(list,80),true);
 assert.equal(list.scrollTop,0);
 assert.equal(pane.style.transform,midZoom);
 // Background drag pan and keyboard zoom shortcuts stay quiescent until dropdown closes
 const camBefore=view.dataset.camera;
 emit('pointerdown',pane);emit('pointermove',pane,{clientX:560});emit('pointerup',pane);
 assert.equal(view.dataset.camera,camBefore);
 assert.equal(key(pane,'0'),false);
});

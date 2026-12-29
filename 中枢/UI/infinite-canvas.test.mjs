import assert from 'node:assert/strict';
import {test} from 'node:test';
import {bindCanvasFocus,canvasWheelFactor} from './infinite-canvas.mjs';

test('focus follows a deliberate click, survives wheel bursts and releases without touching keyboard focus',()=>{
 const doc=new EventTarget(),surface=new EventTarget(),controller=new AbortController();
 const jobs=new Map();let serial=0,connected=true,selected=false,which;
 const clock={setTimeout(fn,ms){assert.equal(ms,6000);jobs.set(++serial,fn);return serial;},clearTimeout(id){jobs.delete(id);}};
 const card={style:{scale:''},setAttribute(){selected=true;},removeAttribute(){selected=false;},contains:()=>true};
 surface.ownerDocument=doc;surface.contains=n=>connected&&n===card;
 const fire=(type,details={},target=surface)=>target.dispatchEvent(Object.assign(new Event(type),details));
 const click=(n,dx=0)=>{
  which=n;
  fire('pointerdown',{pointerId:3,button:0,clientX:1,clientY:2});
  fire('pointermove',{pointerId:3,clientX:1+dx,clientY:2});
  fire('pointerup',{pointerId:3,clientX:1,clientY:2});
  fire('click',{detail:1,button:0});
 };
 const focus=bindCanvasFocus(surface,{resolve:()=>which,signal:controller.signal,clock});
 click(card,8);assert.equal(focus.target,null);
 click(card,3);assert(selected);
 const timer=serial;
 assert(focus.zoom(1.25));assert.equal(card.style.scale,'1.25');assert(!jobs.has(timer));
 click(undefined);assert(selected);click(card);assert(!selected&&!jobs.size);
 click(card);click(null);assert(!selected);assert(!focus.zoom(1.2));
 click(card);fire('keydown',{key:'Escape',isComposing:true},doc);assert(selected);
 fire('keydown',{key:'Escape'},doc);assert(!selected);
 click(card);jobs.get(serial)();assert(!selected);
 click(card);connected=false;assert(!focus.zoom(.9));assert(!selected);
 connected=true;click(card);controller.abort();assert(!selected&&!jobs.size);assert.equal(card.style.scale,'');
 click(card);assert.equal(focus.target,null);
 assert.equal(canvasWheelFactor({deltaMode:1,deltaY:3}),canvasWheelFactor({deltaY:48}));
 assert.equal(canvasWheelFactor({deltaMode:2,deltaY:1},900),canvasWheelFactor({deltaY:320}));
 assert.equal(canvasWheelFactor({deltaY:NaN}),1);
});
import {canvasScrollOwner,onCanvasScrollbar,canvasControl,bindCanvasPan, containViewport, createCanvasCamera, createCanvasToolbar, createLevelReveal, frameBounds, levelAt, project, unproject, wheelPixels, zoomAt}
  from './infinite-canvas.mjs';

const near = (a,b) => assert(Math.abs(a-b) < 1e-9,`${a} ≠ ${b}`);
const at = (actual,expected) => { near(actual.x,expected.x);near(actual.y,expected.y); };

test('canvas toolbar follows zoom bounds, wraps without shrinking and releases its controls',()=>{
 const calls=[],actions={offsetWidth:68};
 const doc={createElement(tag){return {
   tag,ownerDocument:doc,disabled:false,classList:{add(){}},children:[],offsetWidth:tag==='div'?112:34,
   append(...nodes){this.children.push(...nodes);},setAttribute(k,v){this[k]=v;},
   toggleAttribute(k,v){this[k]=v;},removeAttribute(k){delete this[k];},remove(){this.removed=true;},
   querySelector:()=>actions
  };},defaultView:{getComputedStyle:()=>({getPropertyValue:()=>'13px'})}};
 const root=doc.createElement('div');
 const toolbar=createCanvasToolbar(root,{min:.09,max:4,setControlIcon:(el,name,label)=>{el.title=label;},
   zoom:value=>calls.push(value),fit:()=>calls.push('all')});
 const {scale,minus,plus,fit}=toolbar.controls;
 assert.equal(scale.textContent,'100%');
 minus.onclick();plus.onclick();fit.onclick();
 assert.deepEqual(calls,[.8,1.25,'all']);
 toolbar.update(.09);assert.equal(scale.textContent,'9%');assert(minus.disabled&&!plus.disabled);
 toolbar.update(4);assert.equal(scale.textContent,'400%');assert(plus.disabled&&!minus.disabled);
 toolbar.update(.656);assert.equal(scale.textContent,'66%');assert(!plus.disabled&&!minus.disabled);
 toolbar.fitWidth(226);assert.equal(root['data-stacked'],true);
 toolbar.fitWidth(227);assert.equal(root['data-stacked'],false);
 toolbar.destroy();assert(root.children.every(c=>c.removed));assert.equal(fit.onclick,null);
});

test('a 240-step zoom reuses its text node and still synchronizes exact button bounds and workspace overrides',()=>{
 let replacements=0;
 const doc={createElement(){return {
  ownerDocument:doc,classList:{add(){}},setAttribute(){},append(){},remove(){},removeAttribute(){},disabled:false,
  set textContent(value){replacements++;this.firstChild=this.lastChild={nodeType:3,data:value};},
  get textContent(){return this.firstChild?.data;}
 };}};
 const bar=createCanvasToolbar(doc.createElement(),{min:.09,max:4,setControlIcon(){}});
 const {scale,plus,minus}=bar.controls,initial=scale.firstChild;
 for(let i=1;i<=240;i++)bar.update(1+i/100);
 assert.equal(scale.textContent,'340%');
 assert.equal(scale.firstChild,initial);
 assert.equal(replacements,1);
 bar.update(.09);assert(minus.disabled);
 bar.update(.091);assert.equal(scale.textContent,'9%');assert(!minus.disabled);
 bar.update(1);plus.disabled=minus.disabled=true;
 bar.update(1);assert(!plus.disabled&&!minus.disabled);
 scale.firstChild=scale.lastChild=null;
 bar.update(4);assert.equal(scale.textContent,'400%');assert(plus.disabled);
 bar.destroy();
});

function frames() {
  let time=0, id=0;
  const pending=new Map();
  return {
    performance:{now:()=>time}, requestAnimationFrame(fn){pending.set(++id,fn);return id;},
    cancelAnimationFrame(token){pending.delete(token);},
    next(at){time=at;const ready=[...pending.values()];pending.clear();for(const fn of ready)fn(time);},
    take(){const [token,fn]=pending.entries().next().value;pending.delete(token);return fn;},
    count:()=>pending.size,
  };
}

test('cursor stays on the same world point under existing translation and non-unit scale',()=>{
  const from={x:-291,y:37,scale:.71}, anchor={x:184,y:263};
  const target=unproject(anchor,from);
  at(project(target,zoomAt(from,anchor,2.43)),anchor);
  at(project(target,zoomAt(from,anchor,.22)),anchor);
  const metrics=containViewport({left:11,top:31,width:640,height:510},1280,620);
  assert.deepEqual(metrics,{x:11,y:131,scale:.5});
  assert.equal(wheelPixels({deltaMode:1,deltaY:-3},510),-48);
});

test('fit centers the union rather than only the node; both edges fit a narrow viewport',()=>{
  const result=frameBounds({left:-86,right:1078,top:-203,bottom:326},
    {left:24,top:12,width:592,height:548},{max:1.12});
  const hi=project({x:1078,y:326},result), lo=project({x:-86,y:-203},result);
  near(lo.x,24);near(hi.x,616);
  near((lo.y+hi.y)/2,286);
  assert(lo.y>=12&&hi.y<=560);
});

test('hysteresis remembers which side of each boundary was entered',()=>{
  const levels=[[.32,.38],[.55,.61],[.82,.90]];
  for(const [index,[outward,inward]] of levels.entries()){
    const middle=(outward+inward)/2;
    assert.equal(levelAt(middle,index,levels),index);
    assert.equal(levelAt(middle,index+1,levels),index+1);
    assert.equal(levelAt(outward-.001,index+1,levels),index);
    assert.equal(levelAt(inward,index,levels),index+1);
  }
  assert.equal(levelAt(.2,3,levels),0);
  assert.equal(levelAt(1.3,0,levels),3);
});

test('view input supersedes pending animation, even if a cancelled frame fires; long frames settle',()=>{
  const clock=frames(), painted=[];
  const camera=createCanvasCamera({min:.2,max:4,clock,paint:value=>painted.push(value)});
  camera.go({x:385,y:104,scale:2.23},300);
  clock.next(76);
  const oldFrame=clock.take(), user={x:-42,y:166,scale:.9};
  camera.set(user);
  oldFrame(900);
  assert.deepEqual(camera.state,user);
  assert.deepEqual(painted.at(-1),user);
  assert.equal(clock.count(),0);
  camera.go({x:999,y:-31,scale:3.13},240);
  clock.next(820);
  assert.deepEqual(camera.state,{x:999,y:-31,scale:3.13});
  assert.equal(clock.count(),0);
});

test('return starts on card release and never rewinds on a stale frame timestamp',()=>{
  const clock=frames(), poses=[];
  const camera=createCanvasCamera({min:.2,max:4,clock,paint:p=>poses.push(p.x)});
  const start=clock.performance.now();
  clock.next(48);
  const destination={x:48,y:0,scale:1.4};
  camera.go(destination,210,start);
  assert.equal(poses.length,1);
  assert(poses[0]>3&&poses[0]<12);
  clock.take()(32);
  assert.equal(camera.state.x,poses[0]);
  clock.next(96);
  assert(camera.state.x>poses[0]&&camera.state.x<48);
  clock.next(330);
  assert.deepEqual(camera.state,destination);
  assert.equal(clock.count(),0);
  clock.next(1200);
  camera.go({x:0,y:0,scale:1},210,340);
  assert(camera.state.x>36&&camera.state.x<48);
  camera.cancel();assert.equal(clock.count(),0);
});

test('late return frames reuse one callback and skip duplicate draws while explicit redraws and final paints survive',()=>{
 const clock=frames(),callbacks=new Set(),request=clock.requestAnimationFrame,poses=[];
 clock.requestAnimationFrame=fn=>{callbacks.add(fn);return request(fn);};
 let reduced=false;
 const camera=createCanvasCamera({min:.2,max:4,clock,reduced:()=>reduced,paint:p=>poses.push([p.x,camera.moving])});
 clock.next(50);
 camera.go({x:100,y:20,scale:2},210,40);
 assert.equal(poses.length,1);
 clock.take()(43); // Predates the synchronous lead.
 assert.equal(poses.length,1);assert.equal(clock.count(),1);
 camera.repaint();
 assert.equal(poses.length,2);
 clock.next(76);assert(poses.at(-1)[0]>poses[0][0]);
 clock.next(76);assert.equal(poses.length,3);
 reduced=true;
 clock.next(76);assert.deepEqual(poses.at(-1),[100,false]);
 assert.equal(clock.count(),0);assert.equal(callbacks.size,1);
 reduced=false;
 camera.zoom(1.2,{x:50,y:50},100);
 clock.next(90);clock.next(120);clock.next(190);
 assert.equal(callbacks.size,2);
 assert.equal(camera.state.scale,2.4);assert(!camera.moving);
});

test('moving the wheel mid-flight anchors the displayed point and reverses on the next frame',()=>{
  const clock=frames(), camera=createCanvasCamera({min:.09,max:4,clock,paint(){}});
  camera.set({x:200,y:-41,scale:.8});
  camera.zoom(1.8,{x:55,y:30},120);
  clock.next(15);
  const anchor={x:771,y:462}, here=unproject(anchor,camera.state);
  camera.zoom(1.2,anchor,120);
  near(camera.zoomScale,.8*1.8*1.2);
  clock.next(25);
  at(project(here,camera.state),anchor);
  const peak=camera.state.scale;
  camera.zoom(.97,anchor,120);
  clock.next(42);
  assert(camera.state.scale<peak);
  at(project(here,camera.state),anchor);
  clock.next(152);
  near(camera.state.scale,peak*.97);
  at(project(here,camera.state),anchor);
});

test('wheel steps accumulate scale without moving their anchor; reduced motion and invalid poses',()=>{
  const clock=frames();
  let reduced=false;
  const camera=createCanvasCamera({min:.2,max:4,clock,paint(){},reduced:()=>reduced});
  const anchor={x:115,y:71}, point=unproject(anchor,camera.state);
  camera.zoom(1.5,anchor,100);
  clock.next(40);
  at(project(point,camera.state),anchor);
  camera.zoom(1.5,anchor,100);
  reduced=true;
  clock.next(41);
  assert.equal(camera.state.scale,2.25);
  at(project(point,camera.state),anchor);
  camera.zoom(9,anchor,100);
  assert.equal(camera.state.scale,4);
  const before=camera.state;
  camera.set({x:NaN,y:0,scale:1});camera.go({x:0,y:0,scale:0},240);
  assert.equal(camera.state,before);
  assert.equal(clock.count(),0);
});

test('aggregate reveal is finite, interruptible and dormant with reduced motion or hidden scenes',()=>{
  let reduced=false, launched=0, cancelled=0;
  const reveal=createLevelReveal(()=>reduced);
  const icon={isConnected:true,ownerDocument:{hidden:false},animate(frames,options){
    assert.equal(options.iterations??1,1);
    assert.equal(frames.at(-1).scale,'1');
    launched++;
    return {cancel(){cancelled++;this.oncancel();}};
  }};
  reveal.enter([icon,icon]);
  reveal.enter([icon],true);
  assert.equal(cancelled,2);
  reveal.stop();
  reduced=true;reveal.enter([icon]);
  reduced=false;icon.ownerDocument.hidden=true;reveal.enter([icon]);
  assert.equal(launched,3);
  assert.equal(cancelled,3);
});

test('moving from a group projects its members together and bounds travel',()=>{
 const starts=[];
 const reveal=createLevelReveal();
 const icon={isConnected:true,animate(frames,options){
   starts.push([frames[0],options]);
   return {cancel(){}};
 }};
 reveal.enter([icon,icon],true,()=>({x:-3000,y:4000}));
 assert.deepEqual(starts[0],starts[1]);
 const [start,timing]=starts[0];
 const [x,y]=start.translate.split(' ').map(parseFloat);
 assert.ok(x<0&&y>0&&Math.hypot(x,y)<=32.01);
 assert.equal(timing.delay,0);assert.ok(timing.duration<=200&&start.opacity>=.6);
 reveal.enter([icon],false,()=>({x:0,y:0}));
 assert.ok(Number(starts[2][0].scale)>1);
 reveal.stop();
});

test('continuous wheel input makes progress when frame timestamps lag input dispatch',()=>{
 let time=150,callback;
 const clock={performance:{now:()=>time},requestAnimationFrame(fn){callback=fn;return 1;},cancelAnimationFrame(){callback=null;}};
 const camera=createCanvasCamera({min:.2,max:4,clock,paint(){}});
 const anchor={x:260,y:118},point=unproject(anchor,camera.state);
 for(let i=0;i<6;i++){
  const before=camera.state.scale;
  camera.zoom(1.1,anchor,130);
  time+=12;callback(time-16);
  assert(camera.state.scale>before);at(project(point,camera.state),anchor);
 }
 time+=132;callback(time);
 assert(Math.abs(camera.state.scale-1.1**6)<1e-8);
 assert.equal(camera.moving,false);
});

test('ten wheel samples per frame share one request and preserve their full distance',()=>{
 let time=100,count=0,cancelled=0,frame;
 const clock={performance:{now:()=>time},
  requestAnimationFrame(fn){frame=fn;return ++count;},
  cancelAnimationFrame(){++cancelled;frame=null;}};
 const camera=createCanvasCamera({min:.26,max:2.5,clock,paint(){}});
 const anchor={x:240,y:110};
 for(let i=0;i<24;i++){
  const before=camera.state.scale;
  for(let j=0;j<10;j++){
   ++time;
   camera.zoom(Math.exp(.0018),anchor,112);
  }
  frame(time-1);
  assert(camera.state.scale>before);
  at(project(anchor,camera.state),anchor);
 }
 assert.equal(count,25);assert.equal(cancelled,0);
 frame(time+130);
 near(camera.state.scale,Math.exp(.0018*240));
 assert.equal(camera.moving,false);
});

test('moving the pointer while approaching a scale limit steers only the remaining motion',()=>{
 const clock=frames(),camera=createCanvasCamera({min:.26,max:2.5,clock,paint(){}});
 camera.zoom(4,{x:200,y:50},120);
 clock.next(25);
 const cursor={x:460,y:250},point=unproject(cursor,camera.state);
 camera.zoom(1.1,cursor,120);
 clock.next(64);
 at(project(point,camera.state),cursor);
 clock.next(170);
 at(project(point,camera.state),cursor);near(camera.state.scale,2.5);
 assert.equal(clock.count(),0);
});

test('opposite wheel sweeps at a fixed point restore the same view at low and high refresh rates',()=>{
  for(const hz of [30,60,90,144,240])for(const sign of [-1,1]){
    const clock=frames(),camera=createCanvasCamera({min:.25,max:4,clock,paint(){}});
    const start={x:31,y:-72,scale:1},anchor={x:482,y:241},here=unproject(anchor,start);
    camera.set(start);
    let now=clock.performance.now();
    for(let cycle=0;cycle<3;cycle++){
      for(let i=0;i<36;i++){
        const direction=(i<18?1:-1)*sign,previous=camera.state.scale;
        camera.zoom(Math.exp(.048*direction),anchor,130);
        clock.next(now+=1000/hz);
        assert((camera.state.scale-previous)*direction>0,'wheel should respond immediately at '+hz+' Hz');
        at(project(here,camera.state),anchor);
      }
      clock.next(now+=230);
      near(camera.state.scale,start.scale);at(camera.state,start);
    }
  }
});

test('rapid back-to-back sweeps return to the original view without settling between cycles',()=>{
  for(const hz of [30,60,90,144,240])for(const sign of [-1,1])for(const steps of [2,15]){
    const clock=frames(),camera=createCanvasCamera({min:.26,max:72,clock,paint(){}});
    const start={x:31,y:-72,scale:1},anchor={x:482,y:241},point=unproject(anchor,start);
    camera.set(start);
    let now=0;
    for(let cycle=0;cycle<4;cycle++){
      for(let i=0;i<steps*2;i++){
        const dir=sign*(i<steps?1:-1),before=camera.state.scale;
        camera.zoom(Math.exp(.048*dir),anchor,125);
        clock.next(now+=1000/hz);
        assert((camera.state.scale-before)*dir>0,'input should take effect on the next frame');
        at(project(point,camera.state),anchor);
      }
      near(camera.zoomScale,start.scale);
    }
    clock.next(now+150);
    near(camera.state.scale,start.scale);at(camera.state,start);
    assert.equal(clock.count(),0);
  }
});

test('a short opposite sweep can cancel before the earlier return has caught up',()=>{
  for(const sign of [-1,1]){
    const clock=frames(),camera=createCanvasCamera({min:.26,max:4,clock,paint(){}});
    const anchor={x:174,y:320};
    let now=0;
    for(const length of [15,-2]){
      for(let i=0;i<Math.abs(length)*2;i++){
        const dir=sign*Math.sign(length)*(i<Math.abs(length)?1:-1),before=camera.state.scale;
        camera.zoom(Math.exp(.048*dir),anchor,125);
        clock.next(now+=1000/240);
        assert((camera.state.scale-before)*dir>=-1e-10);
      }
      near(camera.zoomScale,1);
    }
    clock.next(now+150);
    near(camera.state.scale,1);at(camera.state,{x:0,y:0});
    assert.equal(clock.count(),0);
  }
});

test('240 immediate movement samples check pointer capture only on acquisition and keep the pinch midpoint anchored',()=>{
 for(const touch of [false,true]){
  const surface=new EventTarget(),captured=new Set();
  let checks=0,paints=0,measures=0;
  surface.hasPointerCapture=id=>{checks++;return captured.has(id);};
  surface.setPointerCapture=id=>captured.add(id);
  const camera=createCanvasCamera({min:.2,max:4,paint(){paints++;}});
  const pan=bindCanvasPan(surface,camera,{screenPixels:true,point:p=>{measures++;return {x:p.x-47,y:p.y+20};}});
  const emit=(type,id,x)=>surface.dispatchEvent(Object.assign(new Event(type),
   {button:0,buttons:1,pointerType:touch?'touch':'mouse',pointerId:id,clientX:x,clientY:100}));
  emit('pointerdown',1,100);
  if(touch)emit('pointerdown',2,300);
  for(let i=1;i<=240;i++){
   if(touch){
    emit('pointermove',2,300+i);
    at(project({x:153,y:120},camera.state),{x:153+i/2,y:120});
   }else{
    emit('pointermove',1,100+i);
    near(camera.state.x,i>4?i:0);
   }
  }
  assert.equal(paints,touch?240:236);
  assert.equal(measures,touch?2:1);
  assert.equal(captured.size,touch?2:1);
  assert(checks<=2*captured.size);
  if(touch){
   emit('pointerup',2,540);
   const prior=camera.state;
   emit('pointermove',1,115);
   near(camera.state.x,prior.x+15);near(camera.state.scale,prior.scale);
  }
  emit('pointerup',1,touch?115:340);pan.destroy();
 }
});

test('failed pointer capture retries until confirmed and a real loss ends movement',()=>{
 const surface=new EventTarget();
 let tries=0,captured=false;
 surface.hasPointerCapture=()=>captured;
 surface.setPointerCapture=()=>{
  if(++tries===1)throw Error('temporarily unavailable');
  if(tries>2)captured=true;
 };
 const camera=createCanvasCamera({min:.2,max:4,paint(){}});
 const pan=bindCanvasPan(surface,camera,{point:p=>p});
 const emit=(type,x)=>surface.dispatchEvent(Object.assign(new Event(type),
  {button:0,buttons:1,pointerType:'pen',pointerId:5,clientX:x,clientY:0}));
 emit('pointerdown',0);
 for(let i=1;i<=8;i++)emit('pointermove',10*i);
 assert.equal(tries,3);assert(captured);near(camera.state.x,80);
 captured=false;emit('lostpointercapture',80);emit('pointermove',120);
 assert(!pan.active);near(camera.state.x,80);
 pan.destroy();
});

test('bindCanvasPan accepts custom pan buttons without swallowing the next left click', () => {
 const listeners = [];
 const captured = new Set();
 const surface = {
  addEventListener(type, fn, opts) { listeners.push({type, fn, capture: !!opts?.capture}); },
  setPointerCapture(id) { captured.add(id); },
  releasePointerCapture(id) { captured.delete(id); },
  hasPointerCapture(id) { return captured.has(id); },
 };
 const dispatch = (type, event) => {
  for (const item of listeners) if (item.type === type) item.fn(event);
 };
 const clock = frames();
 const camera = createCanvasCamera({min: 0.2, max: 4, clock, paint() {}});
 const pan = bindCanvasPan(surface, camera, {
  point: p => p,
  accept: ev => ev.button === 0 || ev.button === 2,
 });
 // Right-drag pans camera.
 dispatch('pointerdown', {button: 2, pointerId: 7, pointerType: 'mouse', clientX: 100, clientY: 100});
 dispatch('pointermove', {button: 2, pointerId: 7, pointerType: 'mouse', clientX: 140, clientY: 120});
 dispatch('pointerup', {button: 2, pointerId: 7, pointerType: 'mouse', clientX: 140, clientY: 120});
 near(camera.state.x, 40);
 near(camera.state.y, 20);
 // Next real left click must NOT be suppressed after right-drag.
 let prevented = false;
 dispatch('click', {detail: 1, preventDefault() { prevented = true; }, stopImmediatePropagation() { prevented = true; }});
 assert.equal(prevented, false);
 // Primary drag still suppresses its trailing click.
 dispatch('pointerdown', {button: 0, pointerId: 8, pointerType: 'mouse', clientX: 100, clientY: 100});
 dispatch('pointermove', {button: 0, pointerId: 8, pointerType: 'mouse', clientX: 120, clientY: 100});
 dispatch('pointerup', {button: 0, pointerId: 8, pointerType: 'mouse', clientX: 120, clientY: 100});
 near(camera.state.x, 60);
 dispatch('click', {detail: 1, preventDefault() { prevented = true; }, stopImmediatePropagation() { prevented = true; }});
 assert.equal(prevented, true);
 pan.destroy();
});

test('wheel follows real scroll extents and drag ownership follows the control under the pointer',()=>{
 const surface={},style={overflowX:'hidden',overflowY:'auto'};
 const list={parentElement:surface,scrollTop:0,offsetWidth:206,clientWidth:200,clientHeight:100,offsetHeight:100,scrollWidth:200,
  scrollHeight:100,clientLeft:0,clientTop:0,getBoundingClientRect:()=>({left:0,top:0,width:103,height:50}),
  ownerDocument:{defaultView:{getComputedStyle:()=>style}}};
 const child={parentElement:list,clientHeight:10,scrollHeight:10},wheel={deltaY:120,deltaX:0};
 assert.equal(canvasScrollOwner(child,surface,wheel),null);
 list.scrollHeight=320;
 for(const y of [0,100,220]){list.scrollTop=y;assert.equal(canvasScrollOwner(child,surface,wheel),list);}
 assert(onCanvasScrollbar({target:list,clientX:102,clientY:10}));
 assert(!onCanvasScrollbar({target:list,clientX:96,clientY:10}));
 style.borderRightWidth='1px';
 assert(!onCanvasScrollbar({target:list,clientX:102.8,clientY:10}));
 style.overflowY='hidden';assert.equal(canvasScrollOwner(child,surface,wheel),null);
 assert(!onCanvasScrollbar({target:list,clientX:102,clientY:10}));
 assert(!canvasControl({closest:s=>s.includes('.ws-studio')}));
 for(const name of ['input','select','button','[role=slider]','.chat-text'])assert(canvasControl({closest:s=>s.includes(name)}));
});

import {spreadRects,createSpatialDomain} from './spatial-domain.mjs';
test('card neighbours avoid the source as well as one another and the projection is reversible',()=>{
 const area={x:0,y:0,width:360,height:248},source={x:-68,y:0,width:52,height:52};
 const items=Array.from({length:28},(_,i)=>({id:i,x:i%7*54,y:Math.floor(i/7)*52,width:42,height:38}));
 const before=structuredClone(items),moved=spreadRects(items,area,8,[source]);
 const rects=[area,source];
 for(const r of items){
  const d=moved.get(r.id)||{x:0,y:0},q={...r,x:r.x+d.x,y:r.y+d.y};
  for(const p of rects)assert.ok(q.x>=p.x+p.width+8||p.x>=q.x+q.width+8||q.y>=p.y+p.height+8||p.y>=q.y+q.height+8);
  rects.push(q);
 }
 assert.deepEqual(spreadRects(items,area,8,[source]),moved);assert.deepEqual(items,before);
 assert.equal(spreadRects(items,{...area,x:980}).size,0);
});
test('reversing collapse keeps exactly one live region and reduced motion releases once',async()=>{
 let mounts=0,releases=0,quiet=false;
 const node={ownerDocument:{defaultView:{getComputedStyle:()=>({opacity:'.73',scale:'.9'})}},
  animate(){return {finished:Promise.resolve(),cancel(){}};}};
 const domain=createSpatialDomain({nodes:()=>[node],mount:()=>mounts++,release:()=>releases++,reduced:()=>quiet});
 domain.set(true);domain.set(false);domain.set(true);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(mounts,1);assert.equal(releases,0);assert.equal(domain.phase,'expanded');
 quiet=true;domain.set(false);assert.equal(releases,1);assert.equal(domain.phase,'collapsed');
});

import {expansionPlacement,spreadAlong,attachPanelResize} from './spatial-domain.mjs';
test('four-way expansion keeps the source on screen even with a dense graph and stable input',()=>{
 const view={x:0,y:0,width:800,height:800},size={width:380,height:380};
 for(const [x,y,direction] of [[8,380,'right'],[730,380,'left'],[380,8,'down'],[380,730,'up']]){
  const anchor={x,y,width:56,height:56},dense=Array.from({length:250},()=>({x:200,y:200,width:400,height:400}));
  const r=expansionPlacement(anchor,size,view,dense);
  assert.equal(r.direction,direction);
  assert(r.x>=0&&r.y>=0&&r.x+r.width<=800&&r.y+r.height<=800);
  assert.deepEqual(expansionPlacement(anchor,size,view,dense),r);
 }
});
test('a right expansion only displaces the intersecting strip and preserves relative order',()=>{
 const items=[0,1,2,3,4].map(i=>({id:i,x:i*112,y:0,width:100,height:100}));
 items.push({id:5,x:112,y:140,width:100,height:100});
 const offsets=spreadAlong(items,{x:112,y:0,width:176,height:110},'right');
 assert.deepEqual([...offsets.keys()],[1,2,3,4]);
 for(const [i,delta] of offsets){
  assert.equal(delta.y,0);assert.equal(items[i].x+delta.x,298+(i-1)*110);
 }
});

test('bindCanvasPan cleans up on pointercancel, blur, visibilitychange, view switch and orphaned press',()=>{
 const surfListeners=[],docListeners=[],winListeners=[],captured=new Set();
 const doc={
  hidden:false,
  addEventListener(type,fn,opts){
   const entry={type,fn};docListeners.push(entry);
   opts?.signal?.addEventListener('abort',()=>{const i=docListeners.indexOf(entry);if(i>=0)docListeners.splice(i,1);});
  },
 };
 const win={
  addEventListener(type,fn,opts){
   const entry={type,fn};winListeners.push(entry);
   opts?.signal?.addEventListener('abort',()=>{const i=winListeners.indexOf(entry);if(i>=0)winListeners.splice(i,1);});
  },
 };
 doc.defaultView=win;
 const surface={
  ownerDocument:doc,
  addEventListener(type,fn,opts){
   const entry={type,fn};surfListeners.push(entry);
   opts?.signal?.addEventListener('abort',()=>{const i=surfListeners.indexOf(entry);if(i>=0)surfListeners.splice(i,1);});
  },
  setPointerCapture(id){captured.add(id);},
  releasePointerCapture(id){captured.delete(id);},
  hasPointerCapture(id){return captured.has(id);},
 };
 const emit=(list,type,ev={})=>{for(const l of [...list])if(l.type===type)l.fn({type,...ev});};
 const clock=frames(),camera=createCanvasCamera({min:.2,max:4,clock,paint(){}});
 let moves=0,ends=0;
 const pan=bindCanvasPan(surface,camera,{point:p=>p,onMove:()=>moves++,onEnd:()=>ends++});

 // Sub-threshold move (<= 4px) preserves click and never captures pointer.
 emit(surfListeners,'pointerdown',{button:0,pointerId:1,pointerType:'mouse',clientX:50,clientY:50});
 emit(surfListeners,'pointermove',{button:0,pointerId:1,pointerType:'mouse',clientX:52,clientY:52});
 assert.equal(pan.moved,false);assert.equal(captured.size,0);
 emit(surfListeners,'pointerup',{button:0,pointerId:1,pointerType:'mouse',clientX:52,clientY:52});
 let clickSuppressed=false;
 emit(surfListeners,'click',{detail:1,preventDefault(){clickSuppressed=true;},stopImmediatePropagation(){}});
 assert.equal(clickSuppressed,false);

 // Orphaned uncaptured press (e.g. popup swallowed pointerup) must not brick subsequent drag.
 emit(surfListeners,'pointerdown',{button:0,pointerId:1,pointerType:'mouse',clientX:10,clientY:10});
 assert.equal(pan.active,true);
 emit(surfListeners,'pointerdown',{button:0,pointerId:1,pointerType:'mouse',clientX:100,clientY:100});
 emit(surfListeners,'pointermove',{button:0,pointerId:1,pointerType:'mouse',clientX:130,clientY:110});
 assert.equal(pan.moved,true);assert(captured.has(1));
 near(camera.state.x,30);near(camera.state.y,10);

 // Visibility hide mid-drag releases capture and ends cleanly without suppressing next click.
 doc.hidden=true;emit(docListeners,'visibilitychange');doc.hidden=false;
 assert.equal(pan.active,false);assert.equal(pan.moved,false);assert.equal(captured.size,0);
 emit(surfListeners,'click',{detail:1,preventDefault(){clickSuppressed=true;},stopImmediatePropagation(){}});
 assert.equal(clickSuppressed,false);

 // Workspace view switch mid-drag also ends cleanly.
 emit(surfListeners,'pointerdown',{button:0,pointerId:2,pointerType:'mouse',clientX:0,clientY:0});
 emit(surfListeners,'pointermove',{button:0,pointerId:2,pointerType:'mouse',clientX:20,clientY:0});
 assert.equal(pan.active,true);
 emit(docListeners,'workspace-view-before-change');
 assert.equal(pan.active,false);assert.equal(captured.size,0);

 // A native popup swallowed pointerup. Hover cannot restart an old drag.
 for(const pointerType of ['mouse','pen']){
  camera.set({x:0,y:0,scale:1});
  const oldEnds=ends;
  const event={button:0,pointerType,pointerId:7,clientX:0,clientY:0,buttons:1};
  surface.releasePointerCapture=id=>{
   captured.delete(id);
   emit(surfListeners,'lostpointercapture',{pointerId:id,target:surface});
  };
  emit(surfListeners,'pointerdown',event);
  emit(surfListeners,'pointermove',{...event,clientX:24});
  assert(pan.active&&captured.has(7));
  emit(surfListeners,'pointermove',{...event,buttons:0,clientX:111});
  near(camera.state.x,24);
  assert.equal(pan.active,false);assert.equal(captured.size,0);
  assert.equal(ends,oldEnds+1);
 }
 // Two-finger touch pinch scales around midpoint and rebases when one finger lifts.
 camera.set({x:0,y:0,scale:1});
 emit(surfListeners,'pointerdown',{button:0,pointerId:10,pointerType:'touch',clientX:100,clientY:100});
 emit(surfListeners,'pointerdown',{button:0,pointerId:11,pointerType:'touch',clientX:200,clientY:100});
 emit(surfListeners,'pointermove',{button:0,pointerId:11,pointerType:'touch',clientX:300,clientY:100});
 near(camera.state.scale,2);
 emit(surfListeners,'pointerup',{button:0,pointerId:11,pointerType:'touch',clientX:300,clientY:100});
 assert.equal(pan.active,true);
 emit(surfListeners,'pointercancel',{button:0,pointerId:10,pointerType:'touch',clientX:100,clientY:100});
 assert.equal(pan.active,false);
 assert(moves>=3&&ends>=4);

 pan.destroy();
 assert.equal(surfListeners.length,0);assert.equal(docListeners.length,0);assert.equal(winListeners.length,0);
});

test('createSpatialDomain avoids getComputedStyle from rest/hidden and attachPanelResize cancels cleanly',()=>{
 let styleReads=0;
 const body={dataset:{visible:'true'}};
 const node={
  ownerDocument:{hidden:false,body,defaultView:{getComputedStyle(){styleReads++;return {opacity:'.5',scale:'.85'};}}},
  animate(){return {finished:new Promise(()=>{}),cancel(){}};},
 };
 const domain=createSpatialDomain({nodes:()=>[node],mount(){},release(){}});
 domain.set(true);
 assert.equal(styleReads,0,'opening from rest must not force synchronous getComputedStyle');
 domain.set(false);
 assert.equal(styleReads,1,'interrupting mid-flight samples live computed style once');
 domain.finish();

 // Hidden WebContentsView (data-visible="false") skips WAAPI animations altogether.
 body.dataset.visible='false';
 domain.set(true);
 assert.equal(domain.phase,'expanded');
 assert.equal(styleReads,1);
 const reveal=createLevelReveal();
 let revealLaunched=0;
 reveal.enter([{isConnected:true,ownerDocument:{hidden:false,body},animate(){revealLaunched++;return {cancel(){}};}}]);
 assert.equal(revealLaunched,0,'hidden WebContentsView must not spawn reveal WAAPI animations');

 // attachPanelResize commits keyboard tweaks and reverts uncommitted drag on Escape / view switch.
 const winListeners=[],docListeners=[],captured=new Set();
 const doc={
  hidden:false,
  createElement(){
   return {dataset:{},className:'',style:{},setAttribute(){},hasAttribute:()=>false,remove(){this.removed=true;},
    setPointerCapture(id){captured.add(id);},releasePointerCapture(id){captured.delete(id);},hasPointerCapture(id){return captured.has(id);}};
  },
  addEventListener(type,fn,opts){
   const e={type,fn};docListeners.push(e);
   opts?.signal?.addEventListener('abort',()=>{const i=docListeners.indexOf(e);if(i>=0)docListeners.splice(i,1);});
  },
 };
 let raf=null;
 const win={
  AbortController,
  requestAnimationFrame(fn){raf=fn;return 1;},
  cancelAnimationFrame(){raf=null;},
  addEventListener(type,fn,opts){
   const e={type,fn};winListeners.push(e);
   opts?.signal?.addEventListener('abort',()=>{const i=winListeners.indexOf(e);if(i>=0)winListeners.splice(i,1);});
  },
 };
 doc.defaultView=win;
 const panel={ownerDocument:doc,offsetWidth:300,offsetHeight:200,dataset:{},append(g){this.grip=g;},removeAttribute(k){if(k==='data-resizing')delete this.dataset.resizing;}};
 const applied=[];
 const handle=attachPanelResize(panel,{apply:(val,commit,cancelled)=>applied.push({val,commit,cancelled})});
 handle.grip.onpointerdown({button:0,isPrimary:true,pointerId:5,clientX:100,clientY:100,preventDefault(){},stopPropagation(){}});
 handle.grip.onpointermove({pointerId:5,clientX:160,clientY:140});
 raf();
 assert.deepEqual(applied.at(-1),{val:{width:360,height:240},commit:false,cancelled:undefined});
 // Escape cancels and restores initial 300x200 without committing.
 for(const l of [...winListeners])if(l.type==='keydown')l.fn({key:'Escape',preventDefault(){},stopImmediatePropagation(){}});
 assert.deepEqual(applied.at(-1),{val:{width:300,height:200},commit:false,cancelled:true});
 assert.equal(captured.size,0);assert.equal(panel.dataset.resizing,undefined);
 // Keyboard Shift+ArrowRight nudges width by 48px and commits.
 handle.grip.onkeydown({key:'ArrowRight',shiftKey:true,preventDefault(){},stopPropagation(){}});
 assert.deepEqual(applied.at(-1),{val:{width:348,height:200},commit:true,cancelled:undefined});
 handle.destroy();
 assert.equal(handle.grip.removed,true);
});

test('bindCanvasPan guards missing hasPointerCapture, expires stale suppressClick after drag, and CSS honors body.reduce-motion',async()=>{
 const fs=await import('node:fs');
 const listeners=[];
 const surface={
  ownerDocument:{defaultView:{addEventListener(){},removeEventListener(){}},addEventListener(){},removeEventListener(){}},
  addEventListener(type,fn,opts){
   const rec={type,fn,capture:!!opts?.capture};
   listeners.push(rec);
   opts?.signal?.addEventListener?.('abort',()=>{const i=listeners.indexOf(rec);if(i>=0)listeners.splice(i,1);});
  },
 };
 const emit=(type,extra={})=>{
  const e={type,target:surface,pointerId:1,pointerType:'mouse',button:0,buttons:1,clientX:0,clientY:0,detail:1,defaultPrevented:false,preventDefault(){this.defaultPrevented=true;},stopImmediatePropagation(){},...extra};
  for(const l of listeners.filter(x=>x.type===type))l.fn(e);
  return e;
 };
 const cam=createCanvasCamera({min:0.2,max:4,paint(){}});
 const pan=bindCanvasPan(surface,cam,{point:p=>p});

 // 1. pointerleave / lostpointercapture without hasPointerCapture must not throw.
 assert.doesNotThrow(()=>emit('pointerleave'));
 assert.doesNotThrow(()=>emit('lostpointercapture'));

 // 2. Immediate synthetic click right after drag IS suppressed (counterexample).
 emit('pointerdown',{clientX:10,clientY:10});
 emit('pointermove',{clientX:30,clientY:10});
 emit('pointerup',{clientX:30,clientY:10});
 assert.equal(emit('click',{detail:1}).defaultPrevented,true,'immediate post-drag synthetic click is suppressed');

 // 3. Drag ending without synthetic click expires suppressClick on the next macrotask so a later child button click is NOT swallowed.
 emit('pointerdown',{clientX:10,clientY:10});
 emit('pointermove',{clientX:30,clientY:10});
 emit('pointerup',{clientX:30,clientY:10});
 await new Promise(r=>setTimeout(r,10));
 assert.equal(emit('click',{detail:1}).defaultPrevented,false,'later real click after drag with no synthetic click must not be swallowed');

 pan.destroy();
 const css=fs.readFileSync(new URL('./infinite-canvas.css',import.meta.url),'utf8');
 assert.match(css,/body\.reduce-motion \[data-spatial-card\]\{transition:none!important;animation:none!important\}/);
});

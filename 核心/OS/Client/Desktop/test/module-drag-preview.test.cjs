'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const {createModuleDragPreview}=require('../host/module-drag-preview.cjs');
const load=()=>import('../ui/module-gestures.mjs');
test('detach is a capped, reversible function of distance outside the dock',async()=>{
 const {moduleDragDistance:distance}=await load(),bounds={top:20,bottom:60,left:10,right:500};
 for(const [x,y,value] of [[12,28,0],[488,55,0],[50,76,.5],[50,92,1],[50,800,1],[50,84,.75],[50,60,0],[524,40,.5],[548,30,1],[-14,20,1],[30,-4,1]]){
  assert.deepEqual(distance(x,y,bounds),{progress:value,out:value===1});
 }
});
test('same square preview coalesces identical frames, does not steal input and ignores late work',async()=>{
 const win=new EventEmitter(),windows=[],frames=[],ready=[];
 class Preview{
  constructor(options){
   this.options=options;windows.push(this);
   this.webContents=Object.assign(new EventEmitter(),{setWindowOpenHandler(){},send:(_name,frame)=>frames.push(frame)});
  }
  setIgnoreMouseEvents(v){this.ignores=v;}setPosition(x,y){this.position=[x,y];}isVisible(){return this.shown;}
  showInactive(){this.shown=true;}destroy(){this.gone=true;}isDestroyed(){return this.gone;}
  loadURL(url){this.url=url;return new Promise(resolve=>ready.push(resolve));}
 }
 const preview=createModuleDragPreview({electron:{BrowserWindow:Preview},win});
 const art='data:image/png;base64,AAAA';
 const start=id=>preview.call({action:'begin',id,module:'browser',x:22,y:9,size:20,art,reduced:true});
 assert.equal(preview.call({action:'begin',module:'settings',id:42,x:1,y:2,art:'file:///no'}).ok,false);
 assert.throws(()=>preview.call({action:'begin',module:'home',id:42,x:1,y:2,art}));
 start(1);start(2);ready[0]();await Promise.resolve();
 assert(windows[0].gone&&!windows[0].shown);assert.equal(frames.length,0);
 const move=(progress,out=false)=>preview.call({action:'move',id:2,x:50,y:80,out,progress});
 move(.5);ready[1]();await Promise.resolve();const target=windows[1];
 assert(target.shown&&target.ignores&&!target.options.focusable&&target.options.webPreferences.sandbox);
 assert.equal(target.options.width,target.options.height);assert.equal(target.url.includes('AAAA'),false);
 assert.deepEqual(frames[0],{art,size:20,reduced:true,level:50});
 move(1,true);move(1,true);move(.3);assert.deepEqual(frames.slice(1),[{level:100},{level:30}]);
 preview.call({action:'end',id:1});assert(!target.gone);win.emit('blur');assert(target.gone);
 assert.equal(move(1,true).ok,false);preview.close();assert.equal(win.listenerCount('hide'),0);
});
test('only releasing an armed drag outside commits, escape and stale pointer loss do not',async()=>{
 const {setupModuleGestures}=await load(),committed=[],frames=[],bindings=new Map();
 const cls={add(){},remove(){},toggle(){},contains(){return false;}};
 const doc={body:{classList:cls},addEventListener(type,f){bindings.set(type,f);},removeEventListener(){},defaultView:{requestAnimationFrame(f){frames.push(f);return frames.length;},cancelAnimationFrame(){}}};
 const tab={style:{setProperty(){}},classList:cls,dataset:{},addEventListener:doc.addEventListener,removeEventListener(){},
  getBoundingClientRect(){return {left:5,right:41,top:6,bottom:42,width:36};},setAttribute(){}};
 const gestures=setupModuleGestures({entries:[['link',tab]],doc,detach:id=>committed.push(id),preview(){}});
 const emit=(type,y=24,pointerId=8)=>bindings.get(type)({type,pointerId,button:0,clientX:20,clientY:y,screenX:30,screenY:y,key:'Escape',preventDefault(){},stopPropagation(){}});
 for(const cancel of ['keydown','pointercancel','lostpointercapture']){
  emit('pointerdown');emit('pointermove',90);emit(cancel);emit('pointerup',90);
 }
 emit('pointerdown');emit('pointermove',90);emit('pointerup',25);assert.deepEqual(committed,[]);
 emit('pointerdown');emit('pointermove',90);emit('lostpointercapture',90,2);emit('pointerup',90);emit('pointerup',90);
 frames.forEach(run=>run());assert.deepEqual(committed,['link']);gestures.close();
});

test('visible dock reordering preserves menu slots and the current host registry, and can be restored',async()=>{
 const {mergeModuleOrder}=await load();
 const {createModuleOrder}=require('../host/module-order.cjs');
 const host=createModuleOrder(),before=host.read();
 const visible=before.filter(id=>id!=='contacts');
 const swapped=visible.map(id=>id==='link'?'hub':id==='hub'?'link':id);
 assert.throws(()=>host.write(swapped));
 const order=mergeModuleOrder(before,swapped);
 assert.equal(order.indexOf('contacts'),before.indexOf('contacts'));
 assert.deepEqual(host.write(order).filter(id=>id!=='contacts'),swapped);
 assert.deepEqual(host.write(mergeModuleOrder(host.read(),visible)),before);
 assert.deepEqual(mergeModuleOrder(['home','a','hidden','b'],['home','b','a']),['home','b','hidden','a']);
 assert.throws(()=>mergeModuleOrder(before,['home','other']));
 assert.throws(()=>mergeModuleOrder(before,['home','home']));
 assert.equal(mergeModuleOrder(before,['link','home'])[before.indexOf('home')],'link');
 assert.throws(()=>mergeModuleOrder(before,['link','link']));
});

async function dockFixture(t,delay=320,ids=['link','hub'],fixedFirst=false){
 const {setupModuleGestures}=await load();
 const frames=new Map(),actions=[],saved=[],detached=[];
 let seq=0;
 function classes(){
  const names=new Set();
  return {add:k=>names.add(k),remove:(...keys)=>keys.forEach(k=>names.delete(k)),toggle:(k,on)=>on?names.add(k):names.delete(k),contains:k=>names.has(k)};
 }
 const win=Object.assign(new EventTarget(),{requestAnimationFrame(fn){frames.set(++seq,fn);return seq;},cancelAnimationFrame:id=>frames.delete(id)});
 const doc=Object.assign(new EventTarget(),{defaultView:win,body:{classList:classes()},hidden:false});
 function button(x){
  const attrs=new Map();
  return Object.assign(new EventTarget(),{style:{setProperty(){}},classList:classes(),dataset:{},
   getBoundingClientRect:()=>({left:x,right:x+36,top:6,bottom:42,width:36}),
   setAttribute:(k,v)=>attrs.set(k,v),getAttribute:k=>attrs.get(k),removeAttribute:k=>attrs.delete(k),
   setPointerCapture(id){this.capture=id;},releasePointerCapture(){this.capture=null;},hasPointerCapture(id){return id===this.capture;},
   contains(node){return node===this;},
  });
 }
 const a=button(5),b=button(49);
 const entries=[[ids[0],a],[ids[1],b]],fixed=fixedFirst?[entries.shift()]:[];
 const gestures=setupModuleGestures({entries,fixed,doc,delay,
  detach:id=>detached.push(id),save:order=>{saved.push(order);return {order};},preview:p=>actions.push(p)});
 t.after(()=>gestures.close());
 function emit(type,target=a,x=22,y=20,buttons=1,pointerId=8){
  const event=Object.assign(new Event(type,{cancelable:true}),{button:0,pointerId,buttons,clientX:x,clientY:y,screenX:x,screenY:y});
  Object.defineProperty(event,'target',{value:target});
  doc.dispatchEvent(event);
  if(target!==doc)target.dispatchEvent(event);
  return event;
 }
 function flush(){for(const [id,fn] of frames){frames.delete(id);fn();}}
 return {a,b,win,doc,actions,detached,saved,gestures,emit,flush};
}

test('fixed Contacts hamburger shares program previews without joining reorder or swallowing a later click',async t=>{
 const {a,b,win,doc,actions,saved,detached,emit,flush}=await dockFixture(t,5,['contacts','workspace'],true);
 a.setAttribute('aria-description','会话');
 for(const interrupt of [
  ()=>win.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key:'Escape'})),
  ()=>win.dispatchEvent(new Event('blur')),
  ()=>emit('pointercancel',a),
  ()=>emit('lostpointercapture',a),
  ()=>emit('pointermove',a,22,92,0),
  ()=>{doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));doc.hidden=false;},
  ()=>emit('pointerup',a,22,20,0)
 ]){
  emit('pointerdown');emit('pointermove',a,22,96);flush();
  assert.equal(actions.at(-1).module,'contacts');
  assert.equal(actions.at(-1).out,true);
  interrupt();emit('pointerup',a,22,96,0);flush();
  assert.equal(actions.at(-1).action,'end');assert.equal(actions.at(-1).drop,false);
  assert.equal(emit('click').defaultPrevented,true);
  assert.equal(a.getAttribute('aria-description'),'会话');
  assert.equal(a.getAttribute('aria-grabbed'),undefined);
  assert.equal(doc.body.classList.contains('module-dragging'),false);
 }
 emit('pointerdown');emit('pointermove',a,75,20);emit('pointerup',a,75,20,0);
 assert.deepEqual(saved,[]);assert.deepEqual(detached,[]);
 assert.equal(a.style.order,undefined);assert.equal(b.style.order,'1');
 emit('pointerdown');await new Promise(resolve=>setTimeout(resolve,18));
 assert.equal(actions.at(-1).action,'begin');emit('pointerup');
 assert.equal(emit('click').defaultPrevented,false);
 emit('pointerdown');emit('pointermove',a,22,96);emit('pointerup',a,22,96,0);
 assert.deepEqual(detached,['contacts']);assert.equal(actions.at(-1).drop,true);
 assert.equal(emit('click').defaultPrevented,true);
 emit('pointerdown');emit('pointerup');assert.equal(emit('click').defaultPrevented,false);
});

test('Code and Workspace preserve clicks and use their own long-press drag preview and drop',async t=>{
 const {a,b,actions,detached,emit}=await dockFixture(t,5,['code','workspace']);
 for(const [button,id,x] of [[a,'code',22],[b,'workspace',67]]){
  emit('pointerdown',button,x);emit('pointerup',button,x);
  assert.equal(emit('click',button,x).defaultPrevented,false);
  emit('pointerdown',button,x);await new Promise(resolve=>setTimeout(resolve,18));
  assert.equal(actions.at(-1).module,id);
  emit('pointermove',button,x,130);emit('pointerup',button,x,130);
  assert.equal(emit('click',button,x).defaultPrevented,true);
 }
 assert.deepEqual(detached,['code','workspace']);
});

test('failed capture cannot arm the preview or block the next click, long press and drag',async t=>{
 const {a,actions,detached,emit}=await dockFixture(t,8);
 const capture=a.setPointerCapture;
 for(const fail of [()=>{throw Error('pointer gone');},()=>{}]){
  a.setPointerCapture=fail;
  emit('pointerdown');
  await new Promise(resolve=>setTimeout(resolve,18));
  assert.equal(actions.length,0);
  assert.equal(emit('click').defaultPrevented,false);
 }
 a.setPointerCapture=capture;
 emit('pointerdown');
 await new Promise(resolve=>setTimeout(resolve,18));
 assert.equal(a.getAttribute('aria-grabbed'),'true');
 emit('pointerup');
 assert.deepEqual(actions.map(p=>p.action),['begin','end']);
 assert.equal(emit('click').defaultPrevented,false);
 emit('pointerdown');emit('pointermove',a,22,90);emit('pointerup',a,22,90);
 assert.deepEqual(detached,['link']);
 assert.equal(emit('click').defaultPrevented,true);
 emit('pointerdown');emit('pointerup');
 assert.equal(emit('click').defaultPrevented,false);
});

test('a missed release, lost target, hidden document or blur rolls back the armed reorder and preview',async t=>{
 const {a,b,doc,win,actions,saved,detached,emit,flush}=await dockFixture(t);
 for(const interrupt of [
  ()=>emit('pointermove',a,22,90,0),
  ()=>emit('pointerup',doc,22,90,0),
  ()=>{doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));doc.hidden=false;},
  ()=>win.dispatchEvent(new Event('blur')),
  ()=>emit('pointercancel',doc),
  ()=>emit('lostpointercapture',a),
 ]){
  emit('pointerdown');emit('pointermove',a,80);flush();
  assert.equal(a.style.order,'2');
  emit('pointermove',a,22,90);interrupt();flush();
  assert.equal(a.style.order,'1');
  assert.equal(a.getAttribute('aria-grabbed'),undefined);
  assert.equal(doc.body.classList.contains('module-dragging'),false);
  assert.equal(actions.at(-1).action,'end');
  assert.equal(actions.at(-1).drop,false);
  emit('pointerup',a,22,90);
  assert.deepEqual(detached,[]);
  assert.deepEqual(saved,[]);
 }
 emit('pointerdown');emit('pointermove',a,80);emit('pointerup',a,80);
 assert.deepEqual(saved,[['hub','link']]);
 assert.equal(b.style.order,'1');
});

test('a new press supersedes a missing release, but a different pointer cannot steal the drag',async t=>{
 const {a,b,emit,detached,actions,gestures}=await dockFixture(t);
 emit('pointerdown');emit('pointermove',a,22,90);
 emit('pointerdown',b,60,20,1,10);emit('pointerup',b,60,90,0,10);
 assert.equal(a.getAttribute('aria-grabbed'),'true');
 emit('pointerdown',b,60);
 assert.equal(actions.at(-1).action,'end');
 assert.equal(actions.at(-1).drop,false);
 emit('pointermove',b,60,90);emit('pointerup',b,60,90);
 assert.deepEqual(detached,['hub']);
 gestures.close();
 emit('pointerdown');emit('pointermove',a,22,90);emit('pointerup',a,22,90);
 assert.deepEqual(detached,['hub']);
});

test('a legacy bar gains Operations in its old visual position and keeps a moved Home after restart',t=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'dock-order-'));
 t.after(()=>fs.rmSync(tmp,{recursive:true,force:true}));
 const file=path.join(tmp,'order.json');
 const {createModuleOrder}=require('../host/module-order.cjs');
 const original=createModuleOrder().read();
 assert.equal(original[0],'home');assert.equal(original[1],'operations');
 const legacy=original.filter(id=>id!=='operations');
 fs.writeFileSync(file,JSON.stringify({order:legacy}));
 const open=()=>createModuleOrder(null,file);
 assert.deepEqual(open().read(),original);
 const moved=[...original.slice(2),'operations','home'];
 open().write(moved);
 assert.deepEqual(open().read(),moved);
 assert.throws(()=>open().write([...moved.slice(1),'home']));
 assert.deepEqual(open().read(),moved);
});

test('all pairs accept an exact center from either direction and leave hidden entries in place',async()=>{
 const {placedOrder}=await load();
 const ids=['home','operations','code','workspace','browser','contacts','link','hub','settings'];
 const visible=ids.filter(x=>x!=='contacts');
 const slots=visible.map((id,i)=>({id,center:36.4+i*38.25}));
 for(const {id} of slots)for(const {center,id:to} of slots){
  const next=placedOrder(ids,slots,id,Math.round(center));
  const want=visible.slice();
  want.splice(visible.indexOf(id),1);want.splice(visible.indexOf(to),0,id);
  assert.deepEqual(next.filter(x=>x!=='contacts'),want);
  assert.equal(next.indexOf('contacts'),ids.indexOf('contacts'));
 }
});

test('Home and Operations can move in the bar, never detach or turn a drop into a click',async t=>{
 for(const id of ['operations','home']){
  const {a,win,actions,saved,detached,emit}=await dockFixture(t,320,[id,'link']);
  emit('pointerdown');emit('pointermove',a,67);emit('pointerup',a,67);
  assert.deepEqual(saved,[['link',id]]);
  assert.equal(actions[0].reorderOnly,true);
  const click=Object.assign(new Event('click',{cancelable:true}),{detail:1});
  Object.defineProperty(click,'target',{value:a});
  win.dispatchEvent(click);assert.equal(click.defaultPrevented,true);
  emit('pointerdown');emit('pointermove',a,22,135);emit('pointerup',a,22,135);
  assert.deepEqual(saved,[['link',id]]);assert.deepEqual(detached,[]);
  assert.equal(actions.at(-1).drop,false);
 }
});

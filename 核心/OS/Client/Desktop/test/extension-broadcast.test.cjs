'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {createExtensions}=require('../host/extensions.cjs');
test('a shell receives one settings update per change, closed shells receive none',t=>{
 const owner=new EventEmitter(),screen=new EventEmitter(),ipcMain=new EventEmitter();
 ipcMain.handle=ipcMain.on;ipcMain.removeHandler=ipcMain.removeAllListeners;
 let closes=0;
 const ext=createExtensions({electron:{screen,ipcMain},owner:()=>owner,hub:{close(){closes++;}}});
 t.after(()=>ext.close());
 function open(id){
  const sent=[];
  const contents={isDestroyed:()=>false,send:(channel,value)=>sent.push([channel,value.method])};
  const host=Object.assign(new EventEmitter(),{id,isDestroyed:()=>false,webContents:contents});
  return {host,sent,release:ext.attachShell({kind:'test-shell',host,control:{}})};
 }
 const a=open(1),b=open(2);
 const send=method=>ext.broadcast('settingsChanged',{method});
 send('halo');a.host.emit('closed');send('saveProfile');b.release();b.release();send('halo');
 assert.deepEqual(a.sent,[['extension:settingsChanged','halo']]);
 assert.deepEqual(b.sent,[['extension:settingsChanged','halo'],['extension:settingsChanged','saveProfile']]);
 ext.close();ext.close();
 assert.equal(closes,1);
 for(const emitter of [owner,screen,ipcMain])assert.deepEqual(emitter.eventNames(),[]);
});

const {prepareSettingsFrame}=require('../host/extensions.cjs');
const vm=require('node:vm');

function settingsFixture(run){
 const window=Object.assign(new EventEmitter(),{
  isDestroyed:()=>false,prepareSurface(value){this.preparing=value;},
  webContents:{executeJavaScript:run}
 });
 return {window,loadGeneration:1,placement:'attached'};
}

test('the settings bootstrap is shared and a newer viewport owns the only successful first frame',async()=>{
 let settled,calls=0;
 const rec=settingsFixture(()=>{calls++;return new Promise(resolve=>{settled=resolve;});});
 const begin=key=>prepareSettingsFrame(rec,key,()=>true);
 const first=begin('old');
 assert.equal(begin('old'),first);
 await Promise.resolve();
 const finishOld=settled,second=begin('new');
 assert.equal((await first).prepared,false);
 finishOld(true);
 assert.equal(rec.preparedOnce,undefined);
 settled(true);
 assert.equal((await second).prepared,true);
 assert.equal(rec.preparedViewport,'new');
 assert.equal(calls,2);
 assert.equal(rec.window.listenerCount('closed'),0);
});

test('leaving or replacing a settings document retires its old response but a current failure still rejects',async()=>{
 for(const change of ['hidden','reload','close','none']){
  let usable=true,fail;
  const rec=settingsFixture(()=>new Promise((_,reject)=>{fail=reject;}));
  const pending=prepareSettingsFrame(rec,'v',()=>usable);
  await Promise.resolve();
  if(change==='hidden')usable=false;
  if(change==='reload')rec.loadGeneration++;
  if(change==='close')rec.window.emit('closed');
  fail(Error('probe timeout'));
  if(change==='none')await assert.rejects(pending,/probe timeout/);
  else assert.equal((await pending).prepared,false);
  assert.equal(rec.window.preparing,false);
  assert.equal(rec.preparedOnce,undefined);
 }
});

test('settings can use a measured editor when fonts or frames stall, never a blank or uninitialized view',async()=>{
 for(const state of ['ready','no-frame','blank','uninitialized']){
  const timers=new Map(),callbacks=[];
  const context={
   MutationObserver:class {observe(){} disconnect(){}},innerWidth:800,innerHeight:600,
   requestAnimationFrame:()=>1,cancelAnimationFrame(){},
   setTimeout(fn,ms){timers.set(ms,fn);return ms;},clearTimeout(ms){timers.delete(ms);},
   document:{fonts:{ready:state==='no-frame'?Promise.resolve():new Promise(()=>{})},
    getElementById(key){return key==='status-anchor'?{dataset:{ready:String(state!=='uninitialized')}}:
     {getBoundingClientRect(){callbacks.push('layout');return {width:state==='blank'?0:800,height:600};}};}}
  };
  const rec=settingsFixture(script=>vm.runInNewContext(script,context));
  const pending=prepareSettingsFrame(rec,'real',()=>true);
  await Promise.resolve();await Promise.resolve();
  timers.get(200)?.();
  if(state==='ready'||state==='no-frame'){
   assert.equal((await pending).prepared,true);
   assert.deepEqual(callbacks,['layout']);
  }else{
   timers.get(5000)();
   await assert.rejects(pending,/设置页面准备超时/);
   assert.equal(rec.preparedOnce,undefined);
  }
  assert.equal(timers.size,0);
 }
});

test('a late nonzero editor size wakes the original preparation and releases the probe',async()=>{
 for(const observer of [false,true]){
  const timers=new Map();
  let width=0,notify,observing=false;
  const editor={getBoundingClientRect:()=>({width,height:320})};
  const context={
   MutationObserver:class {observe(){} disconnect(){}},innerWidth:640,innerHeight:320,
   requestAnimationFrame:()=>1,cancelAnimationFrame(){},
   setTimeout(fn,ms){timers.set(ms,fn);return ms;},clearTimeout(ms){timers.delete(ms);},
   document:{fonts:{ready:new Promise(()=>{})},
    getElementById:key=>key==='status-anchor'?{dataset:{ready:'true'}}:editor}
  };
  if(observer)context.ResizeObserver=class {
   constructor(fn){notify=fn;} observe(el){assert.equal(el,editor);observing=true;} disconnect(){observing=false;}
  };
  const rec=settingsFixture(script=>vm.runInNewContext(script,context));
  const pending=prepareSettingsFrame(rec,'late',()=>true);
  await Promise.resolve();await Promise.resolve();
  timers.get(200)();assert.equal(rec.preparedOnce,undefined);
  assert.equal(observing,observer);width=640;
  if(observer)notify([{contentRect:editor.getBoundingClientRect()}]);
  else timers.get(200)();
  assert.equal((await pending).prepared,true);
  assert.equal(rec.preparedViewport,'late');
  assert.equal(observing,false);assert.equal(timers.size,0);
 }
});

function linkFixture(t){
 const state={minimized:false,width:1024,height:638,zoom:1.25};
 const main=Object.assign(new EventEmitter(),{
  isDestroyed:()=>false,isMinimized:()=>state.minimized,isVisible:()=>true,
  getContentSize:()=>[state.width,state.height],getBounds:()=>({x:0,y:0,width:state.width,height:state.height}),
  contentView:{addChildView(){},removeChildView(){}},webContents:{getZoomFactor:()=>state.zoom,send(){}}
 });
 const screen=Object.assign(new EventEmitter(),{getDisplayMatching:()=>({workArea:main.getBounds()})});
 const ipcMain=new EventEmitter();ipcMain.handle=ipcMain.on;ipcMain.removeHandler=ipcMain.removeAllListeners;
 class WebContentsView{
  constructor(){this.webContents=Object.assign(new EventEmitter(),{isDestroyed:()=>false,send(){},close(){},setWindowOpenHandler(){}});}
  setBackgroundColor(){}
  setVisible(value){this.visible=value;}
  setBounds(bounds){this.bounds=bounds;}
 }
 const ext=createExtensions({electron:{screen,ipcMain,WebContentsView},owner:()=>main,hub:{close(){}}});
 t.after(()=>ext.close());
 const link=ext.nativePage({key:'link',title:'Link',url:'about:blank'});
 ext.context({page:'link'});
 return {ext,link,state};
}

test('a late Link authorization cannot reveal its old view after leaving or revisiting Link',async t=>{
 const {ext,link}=linkFixture(t);
 const payload={key:'link',visible:true,bounds:{x:0,y:54,width:820,height:458}};
 for(const revisit of [false,true]){
  ext.context({page:'link'});
  let finish;
  const pending=ext.present(payload,apply=>new Promise(resolve=>{finish=()=>resolve(apply());}));
  ext.context({page:'home'});
  if(revisit)ext.context({page:'link'});
  finish();
  assert.equal((await pending).skipped,true);
  assert.equal(link.shown(),false);
 }
 assert.throws(()=>ext.present({...payload,bounds:{...payload.bounds,y:700}},apply=>apply()),/超出主窗口/);
 assert.throws(()=>ext.present({...payload,bounds:{...payload.bounds,width:0}},apply=>apply()),/显示区域无效/);
});

test('a minimized Link waits for real geometry instead of resyncing the page each frame',async t=>{
 const {setupModulePage}=await import('../ui/module-page.mjs');
 const {ext,link,state}=linkFixture(t);
 Object.assign(state,{minimized:true,width:160,height:28});
 const frames=new Map(),errors=[];
 let seq=0,resize,requests=0,contexts=0,height=0;
 const doc=Object.assign(new EventTarget(),{
  defaultView:new EventTarget(),querySelector:()=>null,getElementById:()=>({append(){}}),
  createElement:()=>({getBoundingClientRect:()=>({x:0,y:54,width:820,height})})
 });
 const globals={
  ResizeObserver:class{constructor(fn){resize=fn;}observe(){}disconnect(){}},
  requestAnimationFrame:fn=>{frames.set(++seq,fn);return seq;},cancelAnimationFrame:id=>frames.delete(id)
 };
 for(const [name,value] of Object.entries(globals)){
  const old=Object.getOwnPropertyDescriptor(globalThis,name);
  t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name];});
  globalThis[name]=value;
 }
 const frame=async()=>{const batch=[...frames.values()];frames.clear();for(const fn of batch)fn();await new Promise(resolve=>setImmediate(resolve));};
 const api={
  extensionOpen:async p=>ext.open(p),extensionContext:async p=>{contexts++;return ext.context(p);},
  extensionSurface:async p=>{requests++;return p.visible?ext.present(p,apply=>apply()):ext.surface(p);}
 };
 const page=setupModulePage(api,{request(){},register(){},open(){},is:()=>true},{doc,key:'link',title:'Link',onError:e=>errors.push(e)});
 try{
  await page.open();await frame();
  assert.equal(requests,0,'an empty DOM proxy has no measurable area');
  height=458;resize();await frame();await frame();
  assert.deepEqual([requests,contexts,frames.size,link.shown()],[1,1,0,false]);
  Object.assign(state,{minimized:false,width:1024,height:638});
  doc.dispatchEvent(new Event('visibilitychange'));await frame();
  assert.deepEqual([requests,contexts,frames.size,link.shown()],[2,1,0,true]);
  assert.deepEqual(link.view.bounds,{x:0,y:68,width:1024,height:570});
  assert.deepEqual(errors,[]);
 }finally{page.close();}
});

test('prepareSettingsFrame disables background throttling while preparing and restores it only when idle',async()=>{
 const throttled=[];
 let resolveFirst,resolveSecond,rejectSecond;
 let call=0;
 const window=Object.assign(new EventEmitter(),{
  isDestroyed:()=>false,
  prepareSurface(value){this.preparing=value;},
  webContents:{
   isDestroyed:()=>false,
   setBackgroundThrottling(value){throttled.push(value);},
   executeJavaScript(){
    call++;
    if(call===1)return new Promise(resolve=>{resolveFirst=resolve;});
    return new Promise((resolve,reject)=>{resolveSecond=resolve;rejectSecond=reject;});
   }
  }
 });
 const rec={window,loadGeneration:1,placement:'attached'};
 const first=prepareSettingsFrame(rec,'v1',()=>true);
 assert.deepEqual(throttled,[false]);
 await Promise.resolve();
 const second=prepareSettingsFrame(rec,'v2',()=>true);
 assert.equal((await first).prepared,false);
 // First preparation settling must not re-enable throttling while second is still preparing.
 assert.deepEqual(throttled,[false,false]);
 await Promise.resolve();
 resolveFirst(true);
 await Promise.resolve();
 assert.deepEqual(throttled,[false,false]);
 rejectSecond(Error('probe failed'));
 await assert.rejects(second,/probe failed/);
 assert.equal(throttled.at(-1),true);
});

test('setupConversationSurface skips zero or clipped bounds and recovers after minimize without changing size',async t=>{
 const {setupConversationSurface}=await import('../ui/conversation-surface.mjs');
 const frames=new Map(),errors=[],calls=[];
 let seq=0,onNav,resize,minimized=true,barBottom=56,innerHeight=40,rect={x:0,y:56,width:820,height:458};
 const win=Object.assign(new EventTarget(),{
  innerWidth:1024,
  ResizeObserver:class{constructor(fn){resize=fn;}observe(){}disconnect(){}},
  requestAnimationFrame:fn=>{frames.set(++seq,fn);return seq;},
  cancelAnimationFrame:id=>frames.delete(id)
 });
 Object.defineProperty(win,'innerHeight',{get:()=>innerHeight});
 const host={ownerDocument:null,getBoundingClientRect:()=>rect};
 const doc=Object.assign(new EventTarget(),{
  defaultView:win,hidden:false,body:{dataset:{}},querySelector:()=>null,
  getElementById(id){
   if(id==='conversation-surface')return host;
   if(id==='status-anchor')return {getBoundingClientRect:()=>({bottom:barBottom})};
   return null;
  }
 });
 host.ownerDocument=doc;
 const frame=async()=>{const batch=[...frames.values()];frames.clear();for(const fn of batch)fn();await new Promise(resolve=>setImmediate(resolve));};
 let activeView='';
 const navigation={
  open(id){activeView=id;},is:id=>activeView===id,title(){}
 };
 const api={
  onNavigate(fn){onNav=fn;return()=>{};},
  onExtensionState(){return()=>{};},
  async extensionSurface(payload){
   calls.push(payload);
   if(payload.visible&&minimized)return {ok:true,prepared:false,skipped:true,pendingBounds:true};
   return {ok:true,visible:payload.visible};
  }
 };
 const surface=setupConversationSurface(api,navigation,{doc,onError:e=>errors.push(e)});
 t.after(()=>surface.close());
 onNav({page:'conversation:'+'a'.repeat(32)});
 await frame();
 // innerHeight (40) <= barBottom (56) => height <= 0 must not invoke extensionSurface with invalid bounds.
 assert.equal(calls.length,0);
 innerHeight=638;resize();await frame();
 assert.equal(calls.length,1);
 assert.equal(calls[0].visible,true);
 // Window restores with identical bounds; cleared signature lets focus re-attach the native view.
 minimized=false;
 win.dispatchEvent(new Event('focus'));
 await frame();
 assert.equal(calls.length,2);
 assert.deepEqual(calls[1].bounds,{x:0,y:56,width:820,height:582});
 // Clipped offscreen rect is skipped cleanly without emitting errors.
 rect={x:1200,y:56,width:820,height:582};resize();await frame();
 assert.equal(calls.length,2);
 assert.deepEqual(errors,[]);
});

test('setupModulePage skips out-of-viewport bounds instead of triggering host out-of-window errors',async t=>{
 const {setupModulePage}=await import('../ui/module-page.mjs');
 const {ext,link}=linkFixture(t);
 const frames=new Map(),errors=[];
 let seq=0,resize,requests=0,y=700;
 const win=Object.assign(new EventTarget(),{innerWidth:1024,innerHeight:638});
 const host={ownerDocument:null,getBoundingClientRect:()=>({x:0,y,width:820,height:458})};
 const doc=Object.assign(new EventTarget(),{
  defaultView:win,querySelector:()=>null,getElementById:()=>({append(){}}),
  createElement:()=>host
 });
 host.ownerDocument=doc;
 const globals={
  ResizeObserver:class{constructor(fn){resize=fn;}observe(){}disconnect(){}},
  requestAnimationFrame:fn=>{frames.set(++seq,fn);return seq;},cancelAnimationFrame:id=>frames.delete(id)
 };
 for(const [name,value] of Object.entries(globals)){
  const old=Object.getOwnPropertyDescriptor(globalThis,name);
  t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name];});
  globalThis[name]=value;
 }
 const frame=async()=>{const batch=[...frames.values()];frames.clear();for(const fn of batch)fn();await new Promise(resolve=>setImmediate(resolve));};
 const api={
  extensionOpen:async p=>ext.open(p),extensionContext:async p=>ext.context(p),
  extensionSurface:async p=>{requests++;return p.visible?ext.present(p,apply=>apply()):ext.surface(p);}
 };
 const page=setupModulePage(api,{request(){},register(){},open(){},is:()=>true},{doc,key:'link',title:'Link',onError:e=>errors.push(e)});
 try{
  await page.open();await frame();
  assert.equal(requests,0,'y=700 outside innerHeight=638 is skipped cleanly');
  assert.deepEqual(errors,[]);
  y=54;resize();await frame();
  assert.equal(requests,1);
  assert.equal(link.shown(),true);
  assert.deepEqual(errors,[]);
 }finally{page.close();}
});

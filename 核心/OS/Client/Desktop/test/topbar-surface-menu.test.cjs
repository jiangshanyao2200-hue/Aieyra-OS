const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {setImmediate}=require('node:timers/promises');
const {EventEmitter}=require('node:events');
const {createSurfaceMenu}=require('../host/surface-menu.cjs');
const {createWindowTheme}=require('../host/window-theme.cjs');

function fixture(t){
 let handle,popup,frame;
 const contents=()=>Object.assign(new EventEmitter(),{
  isDestroyed:()=>false,getZoomFactor:()=>1.25,setZoomFactor(){},setWindowOpenHandler(){},
  setBackgroundThrottling(){},send(_,data){if(data.items?.length)frame=data;},
  async loadURL(url){this.mainFrame={url};},
 });
 const child=contents(),owner=Object.assign(new EventEmitter(),{
  isDestroyed:()=>false,isFocused:()=>true,webContents:contents(),contentView:{children:[{webContents:child}]},
  getContentBounds:()=>({x:25,y:25,width:1200,height:800}),
 });
 const electron={
  BrowserWindow:class extends EventEmitter{
   constructor(){super();popup=this;this.webContents=contents();this.hideCount=0;}
   hide(){this.hideCount++;}destroy(){}setBounds(){}setParentWindow(){}isDestroyed(){return false;}isFocused(){return false;}
  },
  ipcMain:{handle(_,fn){handle=fn;},removeHandler(){}},
  screen:{getCursorScreenPoint:()=>({x:0,y:0}),getDisplayMatching:()=>({workArea:{x:0,y:0,width:1920,height:1080}})},
 };
 const menu=createSurfaceMenu({electron,win:owner,offscreen:true});
 t.after(()=>menu.close());
 function open(request_id){
  const pending=menu.open({request_id,x:10,y:50,anchor:{x:600,y:0,width:24,height:40},
   items:[{id:'read:notice'}],rows:[],attachment:{kind:'topbar',width:400,maxHeight:450}});
  const sender=popup.webContents;
  if(!frame)sender.emit('did-finish-load');
  const command=(action,options)=>handle({sender,senderFrame:sender.mainFrame},
   {id:frame.id,revision:frame.revision,action,...options});
  assert.ok(command('size',{width:400,height:300}).ok);
  assert.ok(command('painted').ok);
  return pending;
 }
 const press=(x=760,wc=owner.webContents,type='mouseDown')=>wc.emit('before-mouse-event',{},{type,x,y:20,button:'left'});
 return {open,menu,owner,child,press,blur:()=>popup.emit('blur'),getPopup:()=>popup,makeContents:contents};
}

test('a native blur and the owning button press are one toggle at fractional zoom',async t=>{
 const {open,menu,owner,press,blur}=fixture(t);
 for(const order of ['blur-first','press-first']){
  let settled=false;
  const pending=open(order).then(()=>{settled=true;});
  if(order==='blur-first')blur();
  press();
  if(order==='press-first')blur();
  press(760,owner.webContents,'mouseUp');
  menu.dismiss('old',owner);
  menu.dismiss(order,{});
  await setImmediate();
  assert.equal(settled,false);
  menu.dismiss(order,owner);
  await pending;
  assert.equal(settled,true);
  assert.equal(owner.webContents.listenerCount('before-mouse-event'),0);
 }
});

test('adjacent buttons, page clicks, dragged releases, and outside blur still dismiss the native menu',async t=>{
 const {open,press,blur,child}=fixture(t);
 for(const [i,act] of [()=>press(780),()=>press(760,child),()=>{press();press(740,undefined,'mouseUp');},blur].entries()){
  let settled=false;
  open('menu-'+i).then(()=>{settled=true;});
  act();
  await setImmediate();
  assert.equal(settled,true);
 }
});

test('destroyed child webContents during finish never throws or hangs the open promise',async t=>{
 const {open,menu,owner,child,getPopup}=fixture(t);
 const pending=open('destroyed-child');
 // Simulate Electron throwing when a child WebContents is destroyed while menu is open.
 child.isDestroyed=()=>true;
 child.removeListener=()=>{throw new Error('Object has been destroyed');};
 assert.doesNotThrow(()=>menu.dismiss('destroyed-child',owner));
 const settled=await Promise.race([pending,new Promise(r=>setTimeout(()=>r('HANG'),50))]);
 assert.equal(settled,null,'menu.open promise must resolve null even when child WebContents was destroyed');
 assert.ok(getPopup().hideCount>=1,'popup.hide() must still execute after cleanup');
});

test('destroyed detached owner window settles menu cleanly and recovers back to defaultOwner',async t=>{
 const {open,menu,makeContents}=fixture(t);
 let detachedDestroyed=false;
 const detached=Object.assign(new EventEmitter(),{
  isDestroyed:()=>detachedDestroyed,
  isFocused:()=>!detachedDestroyed,
  webContents:makeContents(),
  contentView:{children:[]},
  getContentBounds:()=>({x:100,y:100,width:900,height:600}),
 });
 const origRemove=detached.removeListener.bind(detached);
 detached.removeListener=(ev,fn)=>{
  if(detachedDestroyed)throw new Error('Object has been destroyed');
  return origRemove(ev,fn);
 };
 const pending=menu.open({request_id:'detached-1',owner:detached,x:10,y:50,items:[{id:'one'}]});
 detachedDestroyed=true;
 detached.emit('closed');
 const settled=await Promise.race([pending,new Promise(r=>setTimeout(()=>r('HANG'),50))]);
 assert.equal(settled,null,'closing a detached owner must settle pending menu promise');
 // Subsequent open on defaultOwner must succeed cleanly without touching destroyed detached owner.
 const next=open('recovered-default');
 assert.doesNotThrow(()=>menu.dismiss('recovered-default'));
 assert.equal(await next,null);
});

test('createWindowTheme deduplicates fs.watchFile watchers across subscribers and unregisters cleanly',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-theme-watch-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const configPath=path.join(dir,'config.json');
 fs.writeFileSync(configPath,'{}');

 const watchCalls=[],unwatchCalls=[],activeWatchers=new Map();
 const origWatch=fs.watchFile,origUnwatch=fs.unwatchFile;
 fs.watchFile=(file,opts,listener)=>{
  watchCalls.push(file);
  if(!activeWatchers.has(file))activeWatchers.set(file,new Set());
  activeWatchers.get(file).add(listener);
 };
 fs.unwatchFile=(file,listener)=>{
  unwatchCalls.push(file);
  activeWatchers.get(file)?.delete(listener);
 };
 t.after(()=>{fs.watchFile=origWatch;fs.unwatchFile=origUnwatch;});

 const themeA=createWindowTheme(configPath);
 const themeB=createWindowTheme(configPath);
 const seenA=[],seenB=[];
 const stopA=themeA.watch(v=>seenA.push(v));
 const stopB=themeB.watch(v=>seenB.push(v));

 assert.equal(watchCalls.length,2,'two watch() callers on same config dir must share 1 watcher per file (2 total, not 4)');
 const profileFile=path.join(dir,'companion-profile.json');
 fs.writeFileSync(profileFile,JSON.stringify({backgroundBlur:18}));
 for(const fn of activeWatchers.get(profileFile))fn();
 assert.equal(seenA.length,1);
 assert.equal(seenB.length,1);
 assert.equal(seenA[0].backgroundBlur,18);
 assert.equal(seenB[0].backgroundBlur,18);

 // Unsubscribing once (and idempotently repeating) keeps watcher alive for remaining subscriber.
 stopA();stopA();
 assert.equal(unwatchCalls.length,0,'watcher must stay active while second subscriber remains');
 for(const fn of activeWatchers.get(profileFile))fn();
 assert.equal(seenA.length,1);
 assert.equal(seenB.length,2);

 // Final unsubscribe releases underlying fs.watchFile watchers.
 stopB();
 assert.equal(unwatchCalls.length,2,'all fs.watchFile handles must be released once last subscriber stops');
});

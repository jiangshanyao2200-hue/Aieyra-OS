'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const {EventEmitter}=require('node:events');
const {pathToFileURL}=require('node:url');
const {acquireBrowserStorage}=require('../../../Program/official/browser/service/browser-storage-lease.cjs');
const {createBookmarks}=require('../../../Program/official/browser/service/browser-bookmarks.cjs');
const {createProfiles}=require('../../../Program/official/browser/service/browser-profiles.cjs');
const {createBrowserRuntime}=require('../../../Program/official/browser/service/browser-runtime.cjs');
const {atomicWriteJson}=require('../host/json-storage.cjs');

const sha=buf=>crypto.createHash('sha256').update(buf).digest('hex');
const deferred=()=>{let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j;});return {promise,resolve,reject};};
const settle=()=>new Promise(resolve=>setImmediate(resolve));

function runtimeFixture(t,options={}){
 const storage=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-bruntime-w3-'));
 const groups=[],views=[],ipcMain=new EventEmitter(),sessions=new Map();
 const cdpGates=[];
 class Contents extends EventEmitter{
  constructor(){
   super();this.dead=false;this.location='about:blank';this.sent=[];this.mainFrame={url:''};this.zoom=1;
   this.navigationHistory={canGoBack:()=>false,canGoForward:()=>false};this.debugger=new EventEmitter();
   Object.assign(this.debugger,{
    isAttached:()=>true,attach(){},
    sendCommand:async(method,args)=>{
     if(method==='Page.setInterceptFileChooserDialog'&&cdpGates.length){
      const gate=cdpGates.shift();
      await gate.promise;
     }
     if(method==='Page.getFrameTree')return {frameTree:{frame:{id:'frame',url:this.location}}};
     if(method==='Page.createIsolatedWorld')return {executionContextId:1};
     if(method==='Runtime.evaluate')return {result:{value:args?.expression?.includes('function observe(')?{elements:[],total:0,text:''}:null}};
     return {};
    }
   });
  }
  isDestroyed(){return this.dead;}
  close(){if(!this.dead){this.dead=true;this.emit('destroyed');}}
  send(name,value){if(this.dead)throw Error('native contents destroyed');this.sent.push({name,value});}
  setWindowOpenHandler(){}setZoomFactor(z){this.zoom=z;}getZoomFactor(){return this.zoom;}focus(){}
  getTitle(){return this.location;}getURL(){return this.location;}isLoadingMainFrame(){return false;}
  async loadFile(){return undefined;}
  async loadURL(u){this.location=u;this.emit('did-start-navigation',{},u,false,true);this.emit('did-stop-loading');}
  async capturePage(){return {isEmpty:()=>false,getSize:()=>({width:640,height:400}),toDataURL:()=>'ok'};}
 }
 class View{
  constructor(opts){this.webContents=new Contents();this.webContents.session=opts?.webPreferences?.session;this.bounds={x:0,y:0,width:640,height:500};this.children=[];views.push(this);}
  setBackgroundColor(){}setVisible(v){this.visible=v;}setBounds(b){this.bounds={...b};}getBounds(){return {...this.bounds};}
  addChildView(v){this.children=this.children.filter(x=>x!==v);this.children.push(v);}removeChildView(v){this.children=this.children.filter(x=>x!==v);}
 }
 class Window extends EventEmitter{
  constructor(){super();this.webContents=new Contents();this.aieyraPresentation='interactive';}
  isDestroyed(){return false;}isVisible(){return true;}isFocused(){return false;}showInactive(){}
 }
 const getSession=id=>{
  if(!sessions.has(id)){
   sessions.set(id,Object.assign(new EventEmitter(),{
    getUserAgent:()=>'Chrome/130.0',setUserAgent(){},setPermissionCheckHandler(){},setPermissionRequestHandler(){},
    async clearStorageData(opts){if(options.onClearCookies)await options.onClearCookies(id,opts);},
    cookies:{async flushStore(){}}
   }));
  }
  return sessions.get(id);
 };
 const defaultSession=getSession('default-session');
 const runtime=createBrowserRuntime({
  storage,defaultSite:'https://browser.test/',preloadDir:storage,interfaceConfig:{},
  atomicWriteJson:options.atomicWriteJson===undefined?atomicWriteJson:options.atomicWriteJson,
  electron:{app:new EventEmitter(),WebContentsView:View,BrowserWindow:Window,ipcMain,session:{defaultSession,fromPath:p=>getSession(path.basename(p))},shell:{},Menu:{}},
  presentation:{mode:()=>'interactive',apply(){}},
  zoomService:{forConfig:()=>({attach(){},input(){}})},
  mount(){
   const win=new Window(),shell=new Contents(),container=new View();
   shell.mainFrame.url=pathToFileURL(require.resolve('../../../Program/official/browser/ui/browser-shell.html')).href+'?embedded=1';
   const group={win,shell,container,embedded:true,ready:Promise.resolve(),dispose(){shell.close();},visible:()=>true};
   groups.push(group);return group;
  }
 });
 t.after(async()=>{try{await runtime.close();}catch{}fs.rmSync(storage,{recursive:true,force:true});});
 const dispatch=(group,name,value)=>ipcMain.emit(name,{sender:group.shell,senderFrame:group.shell.mainFrame},value);
 return {runtime,storage,groups,views,ipcMain,cdpGates,dispatch,
  command:(g,a)=>dispatch(g,'agent-browser:command',a),
  page:()=>views.filter(v=>v.webContents.getURL().startsWith('http')).at(-1)?.webContents
 };
}

function holdWindowsLock(filePath,holdMs,shareMode='Read'){
 const script=`
  [System.Threading.Thread]::Sleep(1)
  $share = [System.IO.FileShare]::($env:AIEYRA_LOCK_SHARE)
  $access = if ($env:AIEYRA_LOCK_SHARE -eq 'None') { [System.IO.FileAccess]::ReadWrite } else { [System.IO.FileAccess]::Read }
  $fs = [System.IO.File]::Open($env:AIEYRA_LOCK_FILE, [System.IO.FileMode]::Open, $access, $share)
  try {
   [Console]::Out.WriteLine('LOCKED')
   [Console]::Out.Flush()
   [System.Threading.Thread]::Sleep([int]$env:AIEYRA_LOCK_MS)
  } finally {
   $fs.Dispose()
  }
 `;
 return new Promise((resolve,reject)=>{
  const child=spawn('powershell.exe',['-NoProfile','-NonInteractive','-WindowStyle','Hidden','-Command',script],{
   stdio:['ignore','pipe','pipe'],windowsHide:true,
   env:{...process.env,AIEYRA_LOCK_FILE:filePath,AIEYRA_LOCK_MS:String(holdMs),AIEYRA_LOCK_SHARE:shareMode}
  });
  let out='',err='',settled=false;
  const done=new Promise(res=>child.once('close',code=>res(code)));
  child.stdout.on('data',chunk=>{
   out+=chunk.toString('utf8');
   if(!settled&&out.includes('LOCKED')){settled=true;resolve({child,done});}
  });
  child.stderr.on('data',chunk=>{err+=chunk.toString('utf8');});
  child.once('error',e=>{if(!settled){settled=true;reject(e);}});
  child.once('close',code=>{if(!settled){settled=true;reject(Error(`lock helper exited ${code}: ${err}`));}});
 });
}

test('browser-storage-lease release retries transient Windows EPERM instead of causing permanent self-lockout',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-blease-retry-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const lockFile=path.join(dir,'.browser-host.lock');
 const release=acquireBrowserStorage(dir);
 const origUnlink=fs.unlinkSync;
 let unlinkAttempts=0;
 fs.unlinkSync=function(p){
  if(p===lockFile&&++unlinkAttempts<3)throw Object.assign(Error('transient av lock'),{code:'EPERM'});
  return origUnlink.call(this,p);
 };
 t.after(()=>{fs.unlinkSync=origUnlink;});
 release();
 assert.equal(unlinkAttempts,3);
 assert.equal(fs.existsSync(lockFile),false,'lock file must be removed after transient EPERM');
 const release2=acquireBrowserStorage(dir);
 release2();
 assert.equal(fs.existsSync(lockFile),false);
});

test('browser-storage-lease recover retries transient EBUSY read on stale dead-PID lock',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-blease-read-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const lockFile=path.join(dir,'.browser-host.lock');
 const dead=require('node:child_process').spawnSync(process.execPath,['-e','process.stdout.write(String(process.pid))'],{encoding:'utf8',windowsHide:true});
 const deadPid=Number(dead.stdout);
 fs.writeFileSync(lockFile,JSON.stringify({pid:deadPid,token:'a'.repeat(48)}));
 const origRead=fs.readFileSync;
 let readAttempts=0;
 fs.readFileSync=function(p,...rest){
  if(p===lockFile&&++readAttempts<3)throw Object.assign(Error('busy'),{code:'EBUSY'});
  return origRead.call(this,p,...rest);
 };
 t.after(()=>{fs.readFileSync=origRead;});
 const release=acquireBrowserStorage(dir);
 t.after(()=>release());
 assert.ok(readAttempts>=3);
 const owner=JSON.parse(fs.readFileSync(lockFile,'utf8'));
 assert.equal(owner.pid,process.pid);
});

test('browser-bookmarks survives Windows short lock, preserves original on sustained lock with zero .tmp residue, and aborts concurrent rewrite on retry',async t=>{
 if(process.platform!=='win32')return;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-bmarks-lock-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const file=path.join(dir,'bookmarks.json');
 const store=createBookmarks(dir);
 store.toggle('work','https://example.test/1','First');
 const v1Hash=sha(fs.readFileSync(file));

 // 1. Short FileShare.Read lock (60ms) recovers cleanly.
 const shortLock=await holdWindowsLock(file,60,'Read');
 try{
  store.toggle('work','https://example.test/2','Second');
 }finally{
  await shortLock.done;
 }
 assert.equal(store.list('work').length,2);
 const v2Hash=sha(fs.readFileSync(file));
 assert.notEqual(v2Hash,v1Hash);
 assert.deepEqual(fs.readdirSync(dir).filter(n=>n.includes('.tmp')),[]);

 // 2. Sustained FileShare.Read lock (800ms) fails explicitly, preserves v2 byte-for-byte, and leaves zero .tmp files.
 const longLock=await holdWindowsLock(file,800,'Read');
 try{
  assert.throws(()=>store.toggle('work','https://example.test/3','Blocked'));
 }finally{
  await longLock.done;
 }
 assert.equal(sha(fs.readFileSync(file)),v2Hash,'original bookmarks.json must remain byte-for-byte intact');
 assert.equal(store.list('work').length,2,'in-memory cache must stay aligned with disk after failed save');
 assert.deepEqual(fs.readdirSync(dir).filter(n=>n.includes('.tmp')),[]);

 // 3. Concurrent rewrite during rename retry aborts instead of overwriting newer bookmarks.
 const origRename=fs.renameSync;
 let calls=0;
 const externalData=JSON.stringify({version:1,profiles:{work:[{id:'f'.repeat(16),url:'https://concurrent.test/',title:'Concurrent'}]}},null,2);
 fs.renameSync=function(from,to){
  if(to===file&&++calls===1){
   fs.writeFileSync(file,externalData);
   throw Object.assign(Error('busy'),{code:'EBUSY'});
  }
  return origRename.call(this,from,to);
 };
 t.after(()=>{fs.renameSync=origRename;});
 assert.throws(()=>store.toggle('work','https://example.test/4','Stale'),/concurrent|CAS|变化/i);
 assert.equal(calls,1);
 assert.equal(fs.readFileSync(file,'utf8'),externalData);
 assert.deepEqual(fs.readdirSync(dir).filter(n=>n.includes('.tmp')),[]);
});

test('browser-profiles survives Windows short lock, preserves original on sustained lock, and aborts concurrent rewrite on retry',async t=>{
 if(process.platform!=='win32')return;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-bprof-lock-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const store=createProfiles(dir,'Chromium/148');
 store.create({profile:'work',label:'Initial'});
 const file=path.join(dir,'profiles','work.json');

 // 1. Short FileShare.Read lock (60ms) recovers cleanly.
 const shortLock=await holdWindowsLock(file,60,'Read');
 try{
  store.update('work',{label:'Updated',proxy:''});
 }finally{
  await shortLock.done;
 }
 assert.equal(store.read('work').label,'Updated');
 const v2Hash=sha(fs.readFileSync(file));

 // 2. Sustained FileShare.Read lock (800ms) fails explicitly, preserves v2 byte-for-byte, zero .tmp residue.
 const longLock=await holdWindowsLock(file,800,'Read');
 try{
  assert.throws(()=>store.update('work',{label:'Blocked',proxy:''}));
 }finally{
  await longLock.done;
 }
 assert.equal(sha(fs.readFileSync(file)),v2Hash);
 assert.deepEqual(fs.readdirSync(path.dirname(file)).filter(n=>n.includes('.tmp')),[]);

 // 3. Concurrent rewrite during rename retry aborts instead of overwriting newer profile.
 const origRename=fs.renameSync;
 let calls=0;
 const externalProfile=JSON.stringify({...JSON.parse(fs.readFileSync(file,'utf8')),label:'ConcurrentLabel'},null,2)+'\n';
 fs.renameSync=function(from,to){
  if(to===file&&++calls===1){
   fs.writeFileSync(file,externalProfile);
   throw Object.assign(Error('busy'),{code:'EBUSY'});
  }
  return origRename.call(this,from,to);
 };
 t.after(()=>{fs.renameSync=origRename;});
 assert.throws(()=>store.update('work',{label:'StaleLabel',proxy:''}),/concurrent|CAS|变化/i);
 assert.equal(calls,1);
 assert.equal(fs.readFileSync(file,'utf8'),externalProfile);
 assert.deepEqual(fs.readdirSync(path.dirname(file)).filter(n=>n.includes('.tmp')),[]);
});

test('browser-runtime saveDownloads uses atomicWriteJson, survives Windows short lock, and leaves zero .tmp on sustained lock',async t=>{
 if(process.platform!=='win32')return;
 let atomicCalls=0;
 const f=runtimeFixture(t,{
  atomicWriteJson:(p,v,opts)=>{atomicCalls++;return atomicWriteJson(p,v,opts);}
 });
 await f.runtime.user('owner',{action:'open',url:'http://local.test/dl'});
 const page=f.page();
 const dlFile=path.join(f.storage,'download-history.json');
 const makeItem=name=>Object.assign(new EventEmitter(),{
  getFilename:()=>name,getURL:()=>'http://local.test/'+name,setSavePath(){},
  getReceivedBytes:()=>10,getTotalBytes:()=>10,cancel(){}
 });
 page.session.emit('will-download',{},makeItem('first.txt'),page);
 assert.ok(atomicCalls>=1,'saveDownloads must route through injected atomicWriteJson');
 const v1Hash=sha(fs.readFileSync(dlFile));

 const shortLock=await holdWindowsLock(dlFile,60,'Read');
 try{
  page.session.emit('will-download',{},makeItem('second.txt'),page);
 }finally{
  await shortLock.done;
 }
 const rows=JSON.parse(fs.readFileSync(dlFile,'utf8'));
 assert.equal(rows.length,2);
 const v2Hash=sha(fs.readFileSync(dlFile));
 assert.notEqual(v2Hash,v1Hash);
 assert.deepEqual(fs.readdirSync(f.storage).filter(n=>n.includes('.tmp')),[]);

 const longLock=await holdWindowsLock(dlFile,800,'Read');
 try{
  assert.throws(()=>page.session.emit('will-download',{},makeItem('blocked.txt'),page));
 }finally{
  await longLock.done;
 }
 assert.equal(sha(fs.readFileSync(dlFile)),v2Hash,'original download-history.json must stay byte-for-byte intact');
 assert.deepEqual(fs.readdirSync(f.storage).filter(n=>n.includes('.tmp')),[]);
});

test('browser-runtime close keeps storage lease until pending settings task finishes even when saveDownloads fails',async t=>{
 const gate=deferred(),entered=deferred();
 let failSave=false;
 const f=runtimeFixture(t,{
  onClearCookies:async()=>{entered.resolve();await gate.promise;},
  atomicWriteJson:(p,v)=>{
   if(failSave&&path.basename(p)==='download-history.json')throw Error('simulated download save failure');
   return atomicWriteJson(p,v);
  }
 });
 const opened=await f.runtime.user('owner',{action:'open',url:'http://local.test/settings'});
 const pendingSettings=f.runtime.user('owner',{action:'settings',tab_id:opened.tab_id,settings:{},clear_cookies:true});
 await entered.promise;

 // Force saveDownloads() to throw during close() while settings:default is still in flight.
 failSave=true;
 const dlFile=path.join(f.storage,'download-history.json');
 const origRename=fs.renameSync;
 fs.renameSync=function(from,to){
  if(failSave&&to===dlFile)throw Object.assign(Error('simulated download rename failure'),{code:'EIO'});
  return origRename.call(this,from,to);
 };
 t.after(()=>{fs.renameSync=origRename;});

 const lockFile=path.join(f.storage,'.browser-host.lock');
 let syncThrew=false,closeRet=null;
 try{
  closeRet=f.runtime.close();
 }catch{
  syncThrew=true;
 }
 assert.equal(syncThrew,false,'close() with pending settings must wait for settlement rather than throwing synchronously after releasing lease');
 assert.equal(fs.existsSync(lockFile),true,'.browser-host.lock must remain held while pending settings:* task is running');
 assert.throws(()=>acquireBrowserStorage(f.storage),/in use/,'second host must be excluded until pending settings settles');

 gate.resolve();
 await pendingSettings;
 await assert.rejects(()=>Promise.resolve(closeRet),/simulated download/);
 assert.equal(fs.existsSync(lockFile),false,'.browser-host.lock must be released once pending settings finishes');
});

test('browser-runtime setControl keeps switchingControl barrier until the latest overlapping CDP switch settles',async t=>{
 const f=runtimeFixture(t);
 await f.runtime.user('owner',{action:'open',url:'http://local.test/ctrl'});
 const group=f.groups[0];
 const g1=deferred(),g2=deferred();
 f.cdpGates.push(g1,g2);

 // First transition: agent -> human (starts CDP call #1).
 f.command(group,{action:'takeover'});
 assert.equal(group.switchingControl,true);
 // Second overlapping transition: human -> agent (chains CDP call #2).
 f.command(group,{action:'release'});
 assert.equal(group.switchingControl,true);

 // Finish CDP call #1 while CDP call #2 is still in flight.
 g1.resolve();
 await settle();
 await settle();
 assert.equal(group.switchingControl,true,'barrier must stay active until the latest overlapping setControl completes');

 // Now finish CDP call #2.
 g2.resolve();
 await group.controlReady;
 await settle();
 assert.equal(group.switchingControl,false,'barrier must clear once the latest setControl settles');
 assert.equal(group.control,'agent');
});

test('browser-runtime closing active tab while deferred release is pending hands control back to agent instead of stranding human control',async t=>{
 const f=runtimeFixture(t);
 const first=await f.runtime.user('owner',{action:'open',url:'http://local.test/tab1'});
 const second=await f.runtime.user('owner',{action:'open',url:'http://local.test/tab2'});
 const group=f.groups[0];
 assert.equal(group.active,second.tab_id);

 // Hold controlReady briefly so human close command enters humanQueue with humanPending > 0,
 // then request release while the close command is still running.
 const gate=deferred();
 f.cdpGates.push(gate);
 f.command(group,{action:'close',tab_id:second.tab_id});
 assert.equal(group.control,'human');
 assert.equal(group.humanPending,1);

 // Simulate timer or user requesting release before close completes.
 f.command(group,{action:'release'});
 assert.equal(group.releasePending,true);

 gate.resolve();
 await group.humanQueue;
 await group.controlReady;
 await settle();
 assert.equal(group.active,first.tab_id,'remaining tab should become active');
 assert.equal(group.releasePending,false,'deferred release should be consumed');
 assert.equal(group.control,'agent','closing active tab must not strand control permanently in human mode');
});

test('browser-storage-lease release retry aborts if a replacement owner replaces the lock mid-retry',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-blease-replace-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const lockFile=path.join(dir,'.browser-host.lock');
 const release=acquireBrowserStorage(dir);
 const replacement=JSON.stringify({pid:process.pid,token:'c'.repeat(48)});
 const origUnlink=fs.unlinkSync;
 let unlinkAttempts=0;
 fs.unlinkSync=function(p){
  if(p===lockFile&&++unlinkAttempts===1){
   fs.writeFileSync(lockFile,replacement);
   throw Object.assign(Error('transient lock'),{code:'EPERM'});
  }
  return origUnlink.call(this,p);
 };
 t.after(()=>{fs.unlinkSync=origUnlink;});
 release();
 assert.equal(unlinkAttempts,1,'release must stop unlinking once replacement token is observed');
 assert.equal(fs.readFileSync(lockFile,'utf8'),replacement,'replacement host lock must remain intact');
});

test('browser-runtime saveDownloads fallback (without atomicWriteJson) survives short lock and aborts concurrent rewrite',async t=>{
 if(process.platform!=='win32')return;
 const f=runtimeFixture(t,{atomicWriteJson:null});
 await f.runtime.user('owner',{action:'open',url:'http://local.test/dl-fb'});
 const page=f.page();
 const dlFile=path.join(f.storage,'download-history.json');
 const makeItem=name=>Object.assign(new EventEmitter(),{
  getFilename:()=>name,getURL:()=>'http://local.test/'+name,setSavePath(){},
  getReceivedBytes:()=>10,getTotalBytes:()=>10,cancel(){}
 });
 page.session.emit('will-download',{},makeItem('one.txt'),page);
 const shortLock=await holdWindowsLock(dlFile,60,'Read');
 try{page.session.emit('will-download',{},makeItem('two.txt'),page);}
 finally{await shortLock.done;}
 assert.equal(JSON.parse(fs.readFileSync(dlFile,'utf8')).length,2);
 assert.deepEqual(fs.readdirSync(f.storage).filter(n=>n.includes('.tmp')),[]);

 const origRename=fs.renameSync;
 let calls=0;
 const external=JSON.stringify([{id:'e'.repeat(16),owner:'owner',path:path.join(f.storage,'downloads','e'.repeat(16),'x.txt'),state:'completed'}]);
 fs.renameSync=function(from,to){
  if(to===dlFile&&++calls===1){fs.writeFileSync(dlFile,external);throw Object.assign(Error('busy'),{code:'EBUSY'});}
  return origRename.call(this,from,to);
 };
 t.after(()=>{fs.renameSync=origRename;});
 assert.throws(()=>page.session.emit('will-download',{},makeItem('three.txt'),page),/concurrent/i);
 assert.equal(calls,1);
 assert.equal(fs.readFileSync(dlFile,'utf8'),external);
 assert.deepEqual(fs.readdirSync(f.storage).filter(n=>n.includes('.tmp')),[]);
});

test('browser-runtime program/browser closing last tab spawns replacement and honors deferred release',async t=>{
 const f=runtimeFixture(t);
 const first=await f.runtime.user('program/browser',{action:'open',url:'http://local.test/only'});
 const group=f.groups[0];
 const gate=deferred();
 f.cdpGates.push(gate);
 f.command(group,{action:'close',tab_id:first.tab_id});
 f.command(group,{action:'release'});
 assert.equal(group.releasePending,true);
 gate.resolve();
 await group.humanQueue;
 await group.controlReady;
 await settle();
 assert.notEqual(group.active,first.tab_id,'replacement tab should be active');
 assert.equal(group.releasePending,false);
 assert.equal(group.control,'agent');
});

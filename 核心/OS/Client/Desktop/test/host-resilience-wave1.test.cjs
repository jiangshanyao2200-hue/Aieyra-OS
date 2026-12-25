'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {spawn}=require('node:child_process');
const {EventEmitter}=require('node:events');
const {atomicWriteBytesAsync,atomicWriteJson,commitStage,inspectJson,stageJson}=require('../host/json-storage.cjs');

function holdWindowsLock(filePath,holdMs,shareMode='Read'){
 // Open the target file with an explicit Windows FileShare mode in an isolated
 // PowerShell process so Windows kernel genuinely blocks rename (Read) or both
 // read and rename (None) until the handle is disposed.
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

test('commitStage retries transient Windows EBUSY/EPERM errors on rename and snapshot read',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-json-retry-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const target=path.join(dir,'state.json');
 const initial=atomicWriteJson(target,{v:1});

 let readAttempts=0,renameAttempts=0,waits=0;
 const stage=stageJson(target,{v:2});
 const committed=commitStage(stage,{
  expectedInputSha256:initial.outputSha256,
  waitForRetry(){waits++;},
  readFileSync(p){
   readAttempts++;
   if(readAttempts<3)throw Object.assign(Error('locked'),{code:'EBUSY'});
   return fs.readFileSync(p);
  },
  renameSync(from,to){
   renameAttempts++;
   if(renameAttempts<3)throw Object.assign(Error('busy'),{code:renameAttempts===1?'EBUSY':'EPERM'});
   fs.renameSync(from,to);
  },
 });
 // 3 initial snapshot attempts + 2 concurrent-rewrite guard re-reads before rename retries.
 assert.equal(readAttempts,5);
 assert.equal(renameAttempts,3);
 assert.equal(waits,4);
 assert.equal(committed.created,false);
 assert.deepEqual(inspectJson(target).value,{v:2});
});

test('commitStage preserves original file on sustained lock and removes temp residue',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-json-exhaust-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const target=path.join(dir,'state.json');
 const original=atomicWriteJson(target,{v:'original',keep:true});
 const stage=stageJson(target,{v:'overwrite'});
 let renameAttempts=0,waits=0;
 assert.throws(()=>commitStage(stage,{
  expectedInputSha256:original.outputSha256,
  waitForRetry(){waits++;},
  renameSync(){renameAttempts++;throw Object.assign(Error('still busy'),{code:'EBUSY'});},
 }),err=>err.code==='JSON_STORAGE_COMMIT_FAILED');
 assert.equal(renameAttempts,5);
 assert.equal(waits,4);
 assert.equal(fs.existsSync(stage.tempPath),false);
 const after=inspectJson(target);
 assert.equal(after.status,'valid');
 assert.equal(after.sha256,original.outputSha256);
 assert.deepEqual(after.value,{v:'original',keep:true});
});

test('commitStage does not retry non-transient rename errors and preserves original file',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-json-nontransient-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const target=path.join(dir,'state.json');
 const original=atomicWriteJson(target,{v:'keep'});
 const stage=stageJson(target,{v:'new'});
 let renameAttempts=0,waits=0;
 assert.throws(()=>commitStage(stage,{
  waitForRetry(){waits++;},
  renameSync(){renameAttempts++;throw Object.assign(Error('cross-device'),{code:'EXDEV'});},
 }),err=>err.code==='JSON_STORAGE_COMMIT_FAILED');
 assert.equal(renameAttempts,1);
 assert.equal(waits,0);
 assert.equal(fs.existsSync(stage.tempPath),false);
 assert.equal(inspectJson(target).sha256,original.outputSha256);
});

test('concurrent rewrite during commitStage retry aborts instead of overwriting later edit (with and without CAS)',t=>{
 for(const withCas of [true,false]){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-json-race-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const target=path.join(dir,'state.json');
  const v1=atomicWriteJson(target,{version:1,author:'initial'});
  const stageA=stageJson(target,{version:2,author:'stale-writer-A'});
  let renameAttempts=0,later=null;
  assert.throws(()=>commitStage(stageA,{
   ...(withCas?{expectedInputSha256:v1.outputSha256}:{}),
   waitForRetry(){
    // Another writer commits a newer edit while Writer A backs off on EBUSY.
    if(!later)later=atomicWriteJson(target,{version:2,author:'later-writer-B'});
   },
   renameSync(from,to){
    renameAttempts++;
    if(renameAttempts===1)throw Object.assign(Error('busy'),{code:'EBUSY'});
    fs.renameSync(from,to);
   },
  }),err=>err.code==='JSON_STORAGE_CAS_MISMATCH',`withCas=${withCas} must fail closed on concurrent rewrite`);
  assert.equal(renameAttempts,1,'must not issue second rename after detecting concurrent rewrite');
  assert.equal(fs.existsSync(stageA.tempPath),false);
  const after=inspectJson(target);
  assert.equal(after.sha256,later.outputSha256);
  assert.deepEqual(after.value,{version:2,author:'later-writer-B'});
 }
});

test('atomicWriteBytesAsync aborts retry instead of overwriting a concurrent edit',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-async-race-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const target=path.join(dir,'state.json');
 const v1=atomicWriteJson(target,{v:1});
 const fsp=require('node:fs/promises');
 let renameAttempts=0,later=null;
 const storage={
  mkdir:(...a)=>fsp.mkdir(...a),
  writeFile:(...a)=>fsp.writeFile(...a),
  open:(...a)=>fsp.open(...a),
  rm:(...a)=>fsp.rm(...a),
  lstat:(...a)=>fsp.lstat(...a),
  readFile:(...a)=>fsp.readFile(...a),
  async rename(from,to){
   renameAttempts++;
   if(renameAttempts===1){
    later=atomicWriteJson(target,{v:2,author:'later-B'});
    throw Object.assign(Error('busy'),{code:'EBUSY'});
   }
   return fsp.rename(from,to);
  },
 };
 await assert.rejects(
  atomicWriteBytesAsync(target,Buffer.from(JSON.stringify({v:2,author:'stale-A'})+'\n'),{storage,expectedInputSha256:v1.outputSha256}),
  err=>err.code==='JSON_STORAGE_CAS_MISMATCH'
 );
 assert.equal(renameAttempts,1);
 const after=inspectJson(target);
 assert.equal(after.sha256,later.outputSha256);
 assert.deepEqual(after.value,{v:2,author:'later-B'});
 const leftovers=fs.readdirSync(dir).filter(n=>n.endsWith('.tmp'));
 assert.deepEqual(leftovers,[]);
});

test('real Windows lock (FileShare.Read & FileShare.None): short lock recovers and sustained lock fails while preserving original bytes',async t=>{
 if(process.platform!=='win32')return;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-win-lock-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const target=path.join(dir,'live.json');
 const v1=atomicWriteJson(target,{phase:'v1',payload:'keep-safe'});

 // 1. Short real Windows reader lock (FileShare.Read ~60ms): snapshot reads, rename retries and recovers cleanly.
 const shortReadLock=await holdWindowsLock(target,60,'Read');
 try{
  const v2=atomicWriteJson(target,{phase:'v2',payload:'recovered-read-lock'},{expectedInputSha256:v1.outputSha256});
  assert.equal(v2.created,false);
  assert.deepEqual(inspectJson(target).value,{phase:'v2',payload:'recovered-read-lock'});
 }finally{
  await shortReadLock.done;
 }
 const v2Snap=inspectJson(target);

 // 2. Short real Windows exclusive lock (FileShare.None ~60ms): read retries and recovers cleanly.
 const shortExclLock=await holdWindowsLock(target,60,'None');
 try{
  const v3=atomicWriteJson(target,{phase:'v3',payload:'recovered-excl-lock'},{expectedInputSha256:v2Snap.sha256});
  assert.equal(v3.created,false);
  assert.deepEqual(inspectJson(target).value,{phase:'v3',payload:'recovered-excl-lock'});
 }finally{
  await shortExclLock.done;
 }
 const v3Snap=inspectJson(target);

 // 3. Sustained real Windows lock (FileShare.Read & FileShare.None, 800ms > 300ms budget):
 //    must fail explicitly with JSON_STORAGE_COMMIT_FAILED, remove .tmp, and preserve v3 byte-for-byte.
 for(const mode of ['Read','None']){
  const longLock=await holdWindowsLock(target,800,mode);
  try{
   const stage=stageJson(target,{phase:`must-fail-${mode}`});
   assert.throws(()=>commitStage(stage,{expectedInputSha256:v3Snap.sha256}),err=>err.code==='JSON_STORAGE_COMMIT_FAILED',`sustained ${mode} lock must fail explicitly`);
   assert.equal(fs.existsSync(stage.tempPath),false,`failed staged temp file must be removed (${mode})`);
  }finally{
   await longLock.done;
  }
  const snap=inspectJson(target);
  assert.equal(snap.status,'valid');
  assert.equal(snap.sha256,v3Snap.sha256,`original file must remain byte-for-byte identical after sustained ${mode} lock`);
  assert.deepEqual(snap.value,{phase:'v3',payload:'recovered-excl-lock'});
 }
 assert.deepEqual(fs.readdirSync(dir).filter(n=>n.endsWith('.tmp')),[]);
});

test('wrapBrowserElectron zeroes all webContents and session listeners on destroy, download redirect and timeout',async()=>{
 const Module=require('node:module');
 const origLoad=Module._load;
 const fakeElectron={
  safeStorage:{isEncryptionAvailable:()=>false},
  WebContentsView:class BaseView{
   constructor(wc){this.webContents=wc;}
  },
 };
 Module._load=function(request,parent,isMain){
  if(request==='electron')return fakeElectron;
  return origLoad.apply(this,arguments);
 };
 delete require.cache[require.resolve('../src/browser-runtime.cjs')];
 let mod;
 try{
  mod=require('../src/browser-runtime.cjs');
 }finally{
  Module._load=origLoad;
 }
 const {wrapBrowserElectron,isRemoteHttp}=mod;
 assert.equal(isRemoteHttp('https://example.com/file.bin'),true);
 assert.equal(isRemoteHttp('http://127.0.0.1:17936/'),false);
 assert.equal(isRemoteHttp('http://localhost:8080/'),false);
 assert.equal(isRemoteHttp('file:///C:/test.html'),false);

 const wrapped=wrapBrowserElectron(fakeElectron,{timeoutMs:40});
 const wcEvents=['did-navigate','dom-ready','did-finish-load','did-fail-load','destroyed'];
 const assertZeroListeners=(wc,session,label)=>{
  for(const ev of wcEvents)assert.equal(wc.listenerCount(ev),0,`${label}: wc.${ev} listener must be 0`);
  assert.equal(session.listenerCount('will-download'),0,`${label}: session.will-download listener must be 0`);
 };

 // 1. Destroying webContents while remote loadURL is pending zeroes ALL wc & session listeners.
 {
  const session=new EventEmitter();
  let destroyed=false,stopped=0;
  const wc=Object.assign(new EventEmitter(),{
   session,
   isDestroyed:()=>destroyed,
   stop(){stopped++;},
   loadURL:()=>new Promise(()=>{}),
  });
  const view=new wrapped.WebContentsView(wc);
  const pending=view.webContents.loadURL('https://example.com/slow');
  assert.equal(session.listenerCount('will-download'),1);
  destroyed=true;
  wc.emit('destroyed');
  await assert.rejects(pending,err=>err.code==='ERR_ABORTED');
  assertZeroListeners(wc,session,'after destroyed');
  assert.equal(stopped,0);
 }

 // 2. Redirected remote download matched via getURLChain cancels timeout and zeroes all listeners on settle.
 {
  const session=new EventEmitter();
  let stopped=0,resolveLoad;
  const wc=Object.assign(new EventEmitter(),{
   session,
   isDestroyed:()=>false,
   stop(){stopped++;},
   loadURL:()=>new Promise(resolve=>{resolveLoad=resolve;}),
  });
  const view=new wrapped.WebContentsView(wc);
  const pending=view.webContents.loadURL('https://example.com/latest.zip');
  session.emit('will-download',{}, {
   getURL:()=>'https://cdn.example.com/objects/abc123/latest.zip',
   getURLChain:()=>['https://example.com/latest.zip','https://cdn.example.com/objects/abc123/latest.zip'],
  });
  await new Promise(resolve=>setTimeout(resolve,70));
  assert.equal(stopped,0,'redirected download must not be stopped by remote load timeout');
  resolveLoad('downloaded');
  assert.equal(await pending,'downloaded');
  assertZeroListeners(wc,session,'after redirected download');
 }

 // 3. Genuinely stalled remote load times out with ERR_TIMED_OUT, stops navigation and zeroes all listeners.
 {
  const session=new EventEmitter();
  let stopped=0;
  const wc=Object.assign(new EventEmitter(),{
   session,
   isDestroyed:()=>false,
   stop(){stopped++;},
   loadURL:()=>new Promise(()=>{}),
  });
  const view=new wrapped.WebContentsView(wc);
  await assert.rejects(view.webContents.loadURL('https://example.com/hang'),err=>err.code==='ERR_TIMED_OUT');
  assert.equal(stopped,1);
  assertZeroListeners(wc,session,'after timeout');
 }
});

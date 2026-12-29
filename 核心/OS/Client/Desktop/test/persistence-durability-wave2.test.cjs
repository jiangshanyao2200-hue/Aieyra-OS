'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const {spawn}=require('node:child_process');
const {version,withWriteLock,replaceConfigFile}=require('../../../Core/platform/config-file.cjs');
const {createComposerDraft}=require('../host/composer-draft.cjs');
const {createGroupDraftStore}=require('../host/group-draft.cjs');
const {createAttachmentReferences}=require('../host/attachment-references.cjs');

const sha=buf=>crypto.createHash('sha256').update(buf).digest('hex');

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

test('config-file withWriteLock & replaceConfigFile recover from Windows short exclusive/reader locks and preserve original on sustained lock',async t=>{
 if(process.platform!=='win32')return;
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-cfg-lock-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const file=path.join(dir,'config.json');
 fs.writeFileSync(file,'{"v":1}\n');
 const v1=version(file);

 // 1. Short FileShare.None lock (60ms): version() inside withWriteLock & replaceConfigFile must recover.
 const shortNone=await holdWindowsLock(file,60,'None');
 try{
  const tmp=file+'.v2.tmp';
  withWriteLock(file,v1,()=>{
   fs.writeFileSync(tmp,'{"v":2}\n');
   replaceConfigFile(tmp,file,v1);
  });
  assert.equal(fs.readFileSync(file,'utf8'),'{"v":2}\n');
 }finally{
  await shortNone.done;
 }
 const v2=version(file);
 assert.equal(fs.existsSync(file+'.write-lock'),false);

 // 2. Sustained FileShare.Read lock (800ms): must fail explicitly, keep original file byte-for-byte, and remove lock.
 const longRead=await holdWindowsLock(file,800,'Read');
 try{
  const tmp=file+'.v3.tmp';
  assert.throws(()=>withWriteLock(file,v2,()=>{
   fs.writeFileSync(tmp,'{"v":3}\n');
   try{replaceConfigFile(tmp,file,v2);}
   finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}
  }),err=>['EPERM','EBUSY','EACCES'].includes(err.code));
  assert.equal(fs.existsSync(tmp),false);
 }finally{
  await longRead.done;
 }
 assert.equal(version(file),v2);
 assert.equal(fs.readFileSync(file,'utf8'),'{"v":2}\n');
 assert.equal(fs.existsSync(file+'.write-lock'),false);
});

test('config-file withWriteLock retries transient lock-file unlink failure instead of leaking permanent .write-lock',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-cfg-unlink-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const file=path.join(dir,'config.json');
 fs.writeFileSync(file,'{"v":1}\n');
 const origUnlink=fs.unlinkSync;
 let unlinkAttempts=0;
 fs.unlinkSync=function(p){
  if(String(p).endsWith('.write-lock')&&++unlinkAttempts<3){
   throw Object.assign(Error('transient av lock'),{code:'EPERM'});
  }
  return origUnlink.call(this,p);
 };
 t.after(()=>{fs.unlinkSync=origUnlink;});
 const result=withWriteLock(file,version(file),()=>'saved');
 assert.equal(result,'saved');
 assert.equal(unlinkAttempts,3);
 assert.equal(fs.existsSync(file+'.write-lock'),false,'lock file must be removed after transient unlink retry');
 // Subsequent write must not be permanently blocked by config_busy.
 assert.equal(withWriteLock(file,version(file),()=>'saved-again'),'saved-again');
});

test('composer-draft survives Windows short locks (Read/None), preserves original draft+outbox on sustained lock, and recovers afterward',async t=>{
 if(process.platform!=='win32')return;
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-composer-lock-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const config=path.join(root,'config.json');
 fs.writeFileSync(config,'{}');
 const store=createComposerDraft(config,root);
 t.after(()=>store.close().catch(()=>{}));
 const {token}=await store.open();
 const outbox=[{session_id:'a'.repeat(32),request_id:'req-1',text:'unsent important message',delivery:'pending',attachments:[]}];
 await store.save({token,sequence:1,draft:{value:'draft-v1',pastes:'',attachments:[],outbox}});
 const v1Hash=sha(fs.readFileSync(store.file));

 // 1. Short Windows FileShare.Read lock (60ms) during save must recover cleanly.
 const shortRead=await holdWindowsLock(store.file,60,'Read');
 try{
  const res=await store.save({token,sequence:2,draft:{value:'draft-v2',pastes:'',attachments:[],outbox}});
  assert.equal(res.ok,true);
 }finally{
  await shortRead.done;
 }
 const v2Hash=sha(fs.readFileSync(store.file));
 assert.notEqual(v2Hash,v1Hash);

 // 2. Short Windows FileShare.None lock (60ms) during read & save must recover cleanly.
 const shortNone=await holdWindowsLock(store.file,60,'None');
 try{
  const res=await store.save({token,sequence:3,draft:{value:'draft-v3',pastes:'',attachments:[],outbox}});
  assert.equal(res.ok,true);
 }finally{
  await shortNone.done;
 }
 const v3Hash=sha(fs.readFileSync(store.file));

 // 3. Sustained Windows FileShare.Read lock (800ms) must fail explicitly, keep draft-v3 intact, leave zero .tmp, and allow next save after unlock.
 const longRead=await holdWindowsLock(store.file,800,'Read');
 try{
  await assert.rejects(
   store.save({token,sequence:4,draft:{value:'draft-v4-blocked',pastes:'',attachments:[],outbox}}),
   err=>['EPERM','EBUSY','EACCES'].includes(err.code)
  );
 }finally{
  await longRead.done;
 }
 assert.equal(sha(fs.readFileSync(store.file)),v3Hash,'original draft+outbox must remain byte-for-byte intact');
 assert.deepEqual(fs.readdirSync(path.dirname(store.file)).filter(n=>n.endsWith('.tmp')),[]);
 const recovered=await store.save({token,sequence:5,draft:{value:'draft-v5-after-unlock',pastes:'',attachments:[],outbox}});
 assert.equal(recovered.ok,true);
 assert.equal((await store.inspect()).value,'draft-v5-after-unlock');
});

test('group-draft survives Windows short locks on save/clear and preserves original pending draft on sustained lock',async t=>{
 if(process.platform!=='win32')return;
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-group-lock-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const config=path.join(root,'config.json');
 fs.writeFileSync(config,'{}');
 const store=createGroupDraftStore(config);
 const gid='b'.repeat(32);
 const reqId=crypto.randomUUID();
 const pending=[{request_id:reqId,message:'hello group',after:0,at:new Date().toISOString()}];
 const s1=await store.save({id:gid,text:'hello group',pending,owner:reqId,expected_revision:'missing'});
 assert.equal(s1.ok,true);
 const draftFile=path.join(require('../src/paths.cjs').privatePath(config,'runtime'),'group-drafts',gid+'.json');

 // 1. Short FileShare.Read lock (60ms) during save must recover cleanly.
 const shortRead=await holdWindowsLock(draftFile,60,'Read');
 let s2;
 try{
  s2=await store.save({id:gid,text:'hello group',pending,owner:reqId,expected_revision:s1.revision});
  assert.equal(s2.ok,true);
 }finally{
  await shortRead.done;
 }
 const v2Hash=sha(fs.readFileSync(draftFile));

 // 2. Sustained FileShare.Read lock (800ms) must fail explicitly and preserve original group draft + pending.
 const longRead=await holdWindowsLock(draftFile,800,'Read');
 try{
  await assert.rejects(
   store.save({id:gid,text:'blocked-update',pending:[],owner:'',expected_revision:s2.revision}),
   err=>['EPERM','EBUSY','EACCES'].includes(err.code)
  );
 }finally{
  await longRead.done;
 }
 assert.equal(sha(fs.readFileSync(draftFile)),v2Hash);
 assert.deepEqual(fs.readdirSync(path.dirname(draftFile)).filter(n=>n.endsWith('.tmp')),[]);

 // 3. Short FileShare.Read lock (60ms) during clearing (unlink) must recover cleanly.
 const shortClear=await holdWindowsLock(draftFile,60,'Read');
 try{
  const cleared=await store.save({id:gid,text:'',pending:[],owner:'',expected_revision:s2.revision});
  assert.equal(cleared.ok,true);
  assert.equal(cleared.revision,'missing');
 }finally{
  await shortClear.done;
 }
 assert.equal(fs.existsSync(draftFile),false);
});

test('attachment-references durableJSON survives Windows short lock and preserves original journal on sustained lock',async t=>{
 if(process.platform!=='win32')return;
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-attref-lock-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const config=path.join(root,'config.json');
 fs.writeFileSync(config,'{}');
 const owner='c'.repeat(32);
 const refs=createAttachmentReferences(config,owner);
 const h1='1'.repeat(64),h2='2'.repeat(64),h3='3'.repeat(64);
 await refs.pinSend('send-1',[h1]);
 const refFile=path.join(require('../src/paths.cjs').privatePath(config,'attachments'),'references-v2',owner+'.json');

 // 1. Short FileShare.Read lock (60ms) during pinSend must recover cleanly.
 const shortRead=await holdWindowsLock(refFile,60,'Read');
 try{
  await refs.pinSend('send-2',[h2]);
 }finally{
  await shortRead.done;
 }
 const v2Raw=fs.readFileSync(refFile);
 const v2Hash=sha(v2Raw);
 assert.deepEqual(JSON.parse(v2Raw.toString('utf8')).sends['send-2'],[h2]);

 // 2. Sustained FileShare.Read lock (800ms) must fail explicitly, preserve original journal, and clean .tmp.
 const longRead=await holdWindowsLock(refFile,800,'Read');
 try{
  await assert.rejects(refs.pinSend('send-3',[h3]),err=>['EPERM','EBUSY','EACCES'].includes(err.code));
 }finally{
  await longRead.done;
 }
 assert.equal(sha(fs.readFileSync(refFile)),v2Hash);
 assert.deepEqual(fs.readdirSync(path.dirname(refFile)).filter(n=>n.endsWith('.tmp')),[]);
});

test('concurrent modification during rename retry aborts with conflict instead of overwriting later edit in config-file & group-draft',async t=>{
 // 1. config-file replaceConfigFile concurrent rewrite -> version_conflict
 {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-cfg-race-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const file=path.join(dir,'config.json');
  fs.writeFileSync(file,'{"v":1}\n');
  const v1=version(file);
  const tmp=file+'.stale.tmp';
  fs.writeFileSync(tmp,'{"v":"stale"}\n');
  const origRename=fs.renameSync;
  let calls=0;
  fs.renameSync=function(from,to){
   if(from===tmp&&++calls===1){
    fs.writeFileSync(file,'{"v":"newer-concurrent"}\n');
    throw Object.assign(Error('busy'),{code:'EBUSY'});
   }
   return origRename.call(this,from,to);
  };
  t.after(()=>{fs.renameSync=origRename;});
  assert.throws(()=>replaceConfigFile(tmp,file,v1),err=>err.code==='version_conflict');
  assert.equal(calls,1);
  assert.equal(fs.readFileSync(file,'utf8'),'{"v":"newer-concurrent"}\n');
 }

 // 2. group-draft save concurrent rewrite during rename retry -> GROUP_DRAFT_CONFLICT
 {
  const fsp=require('node:fs/promises');
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-grp-race-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const config=path.join(root,'config.json');
  fs.writeFileSync(config,'{}');
  const store=createGroupDraftStore(config);
  const gid='d'.repeat(32);
  const s1=await store.save({id:gid,text:'v1',expected_revision:'missing'});
  assert.equal(s1.ok,true);
  const draftFile=path.join(require('../src/paths.cjs').privatePath(config,'runtime'),'group-drafts',gid+'.json');
  const origRename=fsp.rename;
  let calls=0;
  const newerPayload=JSON.stringify({version:2,group_id:gid,text:'later-concurrent',pending:[],owner:''});
  fsp.rename=async function(from,to){
   if(to===draftFile&&++calls===1){
    fs.writeFileSync(draftFile,newerPayload);
    throw Object.assign(Error('busy'),{code:'EBUSY'});
   }
   return origRename.call(this,from,to);
  };
  t.after(()=>{fsp.rename=origRename;});
  const conflict=await store.save({id:gid,text:'stale-A',expected_revision:s1.revision});
  assert.equal(conflict.ok,false);
  assert.equal(conflict.code,'GROUP_DRAFT_CONFLICT');
  assert.equal(calls,1);
  assert.equal(fs.readFileSync(draftFile,'utf8'),newerPayload);
 }
});

test('attachment-references preserves multi-window refs, prunes stale pending receipts, rejects falsy JSON, and handles Windows case aliases',async t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-attref-w9-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const config=path.join(root,'config.json');
 fs.writeFileSync(config,'{}');
 const owner='e'.repeat(32);
 const refs=createAttachmentReferences(config,owner);
 const h1='1'.repeat(64),h2='2'.repeat(64);
 const refFile=path.join(require('../src/paths.cjs').privatePath(config,'attachments'),'references-v2',owner+'.json');

 // 1) Multi-window begin()/sync(): Window B opening and syncing [] must NOT wipe Window A's pinned h1.
 const tA=refs.begin();
 const s1=await refs.stage(async()=>[{sha256:h1}]);
 await refs.sync({token:tA,sequence:1,hashes:[h1],receipts:[s1.receipt]});
 const tB=refs.begin();
 await refs.sync({token:tB,sequence:1,hashes:[],receipts:[]});
 let disk=JSON.parse(fs.readFileSync(refFile,'utf8'));
 assert.deepEqual(disk.refs,[h1],'opening window B must not unpin window A live attachment');

 // 2) Out-of-order stale sync on same view still prunes acknowledged pending receipts instead of leaking forever.
 const s2=await refs.stage(async()=>[{sha256:h2}]);
 await refs.sync({token:tA,sequence:3,hashes:[h1],receipts:[]});
 const stale=await refs.sync({token:tA,sequence:2,hashes:[h1,h2],receipts:[s2.receipt]});
 assert.equal(stale.stale,true);
 disk=JSON.parse(fs.readFileSync(refFile,'utf8'));
 assert.equal(Object.hasOwn(disk.pending,s2.receipt),false,'stale sync from known view must still prune pending receipt');

 // 3) Falsy/corrupt JSON journal fails closed without silently overwriting.
 const badOwner='f'.repeat(32);
 const badFile=path.join(path.dirname(refFile),badOwner+'.json');
 for(const raw of ['null','false','0','""','{broken']){
  fs.writeFileSync(badFile,raw);
  const badRefs=createAttachmentReferences(config,badOwner);
  await assert.rejects(badRefs.pinSend('s1',[h1]),/损坏/);
  assert.equal(fs.readFileSync(badFile,'utf8'),raw);
 }

 // 4) Windows drive/folder case difference must NOT falsely trigger redirected directory error.
 if(process.platform==='win32'){
  const {ordinaryDirectory}=require('../host/attachment-references.cjs');
  const lowerDir=root.replace(/^[A-Z]:/,m=>m.toLowerCase());
  await assert.doesNotReject(ordinaryDirectory(lowerDir));
 }
});

test('attachments blocks symlinks, self-heals interrupted GC metadata EEXIST, enforces chooseBatch TOTAL_LIMIT, and tolerates Windows case',async t=>{
 const {createAttachmentStore}=require('../host/attachments.cjs');
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-att-w9-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const config=path.join(root,'config.json');
 fs.writeFileSync(config,'{}');
 const owner='a'.repeat(32);
 const store=createAttachmentStore(config,{managed:true,owner});

 // 1) Interrupted GC leaves v2/<sha>.json behind while v2/<sha> was deleted -> re-staging must succeed instead of EEXIST!
 const payload=Buffer.from('hello-world-attachment');
 const first=(await store.stageFileBytes({name:'a.txt',bytes:payload}))[0];
 fs.unlinkSync(first.asset);
 assert.equal(fs.existsSync(first.asset+'.json'),true);
 const restaged=(await store.stageFileBytes({name:'a.txt',bytes:payload}))[0];
 assert.equal(restaged.sha256,first.sha256);
 assert.equal(fs.existsSync(first.asset),true);

 // 2) Windows case-normalized readVerified.
 if(process.platform==='win32'){
  const lowerEntry={...restaged,asset:restaged.asset.replace(/^[A-Z]:/,m=>m.toLowerCase())};
  const verified=await store.readVerified(lowerEntry);
  assert.deepEqual(verified,payload);
 }

 // 3) chooseBatch enforces cumulative TOTAL_LIMIT (64 MiB) across multiple valid 25 MiB files.
 const bigFiles=[];
 for(let i=0;i<3;i++){
  const f=path.join(root,`big-${i}.bin`);
  const buf=Buffer.alloc(25*1024*1024,i+1);
  fs.writeFileSync(f,buf);
  bigFiles.push(f);
 }
 const batch=await store.chooseBatch(bigFiles);
 assert.equal(batch.attachments.length,2,'2x25MiB=50MiB fits, 3rd file (75MiB) must be rejected');
 assert.equal(batch.warnings.length,1);
 assert.match(batch.warnings[0],/64 MiB/);
});

test('config-file blocks symlinked/junctioned ancestor directory even when expected is undefined and preserves write() errors',t=>{
 const cfgFile=require('../../../Core/platform/config-file.cjs');
 const outer=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-cfg-anc-'));
 const target=fs.mkdtempSync(path.join(os.tmpdir(),'aieyra-cfg-tgt-'));
 t.after(()=>{fs.rmSync(outer,{recursive:true,force:true});fs.rmSync(target,{recursive:true,force:true});});
 const linked=path.join(outer,'Config');
 fs.symlinkSync(target,linked,process.platform==='win32'?'junction':'dir');
 const file=path.join(linked,'config.json');
 assert.throws(()=>cfgFile.version(file),err=>err.code==='config_symlink');
 assert.throws(()=>cfgFile.withWriteLock(file,undefined,()=>{}),err=>err.code==='config_symlink');
 assert.deepEqual(fs.readdirSync(target),[]);
 // Counterexample: ordinary directory works and preserves primary error thrown inside write().
 const realDir=path.join(outer,'RealConfig');
 fs.mkdirSync(realDir);
 const realFile=path.join(realDir,'config.json');
 assert.throws(()=>cfgFile.withWriteLock(realFile,undefined,()=>{throw Object.assign(Error('primary-boom'),{code:'PRIMARY'});}),err=>err.code==='PRIMARY');
 assert.equal(fs.existsSync(realFile+'.write-lock'),false);
});


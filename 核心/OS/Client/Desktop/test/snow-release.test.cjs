'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const {localRelease}=require('../src/release-check.cjs');
const {createManagedUpdates}=require('../src/managed-updates.cjs');
const files=require('../src/managed-update-files.cjs');
function folder(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'snow-release-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;
}
test('local running and installed identities are compared against the on-disk digest',async t=>{
 const root=folder(t),executable=path.join(root,'fake.bin'),build={build_id:'a'.repeat(32)};
 const s=localRelease({executable,build});
 assert.equal((await s.verify()).state,'unknown');
 fs.writeFileSync(executable,'demo');
 const receipt=build=>fs.writeFileSync(executable+'.build.json',JSON.stringify({build,binarySHA:files.fileHash(executable)}));
 receipt(build);assert.equal((await s.verify()).state,'current');
 receipt({build_id:'b'.repeat(32)});assert.equal((await s.verify()).state,'restart');
 fs.writeFileSync(executable,'different');assert.equal((await s.verify()).state,'damaged');
});
test('local signed update check rejects changed metadata and never installs when baseline is absent',async t=>{
 const root=folder(t),{privateKey,publicKey}=crypto.generateKeyPairSync('ed25519');
 const release={product:'aieyra-os',sequence:2,version:'1.0.1',channel:'stable',id:'snow.test',publishedAt:new Date().toISOString(),artifacts:[{kind:'portable',purpose:'full',name:'test.zip',size:1,sha256:'1'.repeat(64)}]};
 const encode=()=>{
  const payload=Buffer.from(JSON.stringify(release));
  return {algorithm:'Ed25519',payload:payload.toString('base64'),signature:crypto.sign(null,payload,privateKey).toString('base64')};
 };
 let envelope=encode(),count=0;
 const updates=createManagedUpdates({root,platform:'win32',publicKey,signedIn:()=>true,fetchImpl:async()=>{count++;return new Response(JSON.stringify(envelope));}});
 t.after(()=>updates.close());
 assert.equal((await updates.call({action:'check'})).phase,'available');
 assert.equal(count,1);
 envelope.signature='1'.repeat(40);await assert.rejects(updates.call({action:'check'}),/签名/);
 release.sequence=1;envelope=encode();await assert.rejects(updates.call({action:'check'}),/旧序列/);
 release.sequence=2;release.version='1.0.2';envelope=encode();await assert.rejects(updates.call({action:'check'}),/变化/);
 await assert.rejects(updates.call({action:'review'}));
 assert.equal(updates.status().release.version,'1.0.1');
 assert.notEqual(updates.status().phase,'waiting_idle');
});
// Stored ZIP fixture. It never contains an executable. Use the production reader, signature
// verifier, local inventory, three-way comparison and transaction preparation end to end.
function zip(parts){
 const header=[],central=[];let offset=0;
 for(const [key,raw]of Object.entries(parts)){
  const n=Buffer.from(key),data=Buffer.from(raw),crc=require('node:zlib').crc32(data);
  const h=Buffer.alloc(30),c=Buffer.alloc(46);
  h.writeUInt32LE(0x04034b50);h.writeUInt16LE(20,4);h.writeUInt32LE(crc,14);
  h.writeUInt32LE(data.length,18);h.writeUInt32LE(data.length,22);h.writeUInt16LE(n.length,26);
  c.writeUInt32LE(0x02014b50);c.writeUInt16LE(20,4);h.copy(c,6,4,30);c.writeUInt32LE(offset,42);
  header.push(h,n,data);central.push(c,n);offset+=h.length+n.length+data.length;
 }
 const end=Buffer.alloc(22),size=Object.keys(parts).length;
 end.writeUInt32LE(0x06054b50);end.writeUInt16LE(size,8);end.writeUInt16LE(size,10);
 end.writeUInt32LE(Buffer.concat(central).length,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...header,...central,end]);
}
async function packageFixture(t,mode,exercise){
 const root=folder(t),{privateKey,publicKey}=crypto.generateKeyPairSync('ed25519');
 function signed(obj){
  const payload=Buffer.from(JSON.stringify({product:'aieyra-os',...obj}));
  return JSON.stringify({algorithm:'Ed25519',payload:payload.toString('base64'),signature:crypto.sign(null,payload,privateKey).toString('base64')});
 }
 const info=v=>({size:Buffer.byteLength(v),sha256:files.hash(v)});
 const baseline=(sequence,contents)=>signed({schema:'aieyra-os-baseline-v1',sequence,version:'1.0.'+sequence,files:Object.fromEntries(Object.entries(contents).map(([k,v])=>[k,info(v)]))});
 const name='Config/official-baseline.json',base={'README.md':'original',LICENSE:'before'},next={...base,LICENSE:'after'};
 fs.mkdirSync(path.join(root,'Config'));fs.writeFileSync(path.join(root,name),baseline(1,base));
 fs.writeFileSync(path.join(root,'README.md'),mode==='custom'?'personal':base['README.md']);
 fs.writeFileSync(path.join(root,'LICENSE'),['conflict','active-merge'].includes(mode)?'local':base.LICENSE);
 fs.writeFileSync(path.join(root,'config.json'),'private');
 if(mode.startsWith('pending-'))fs.writeFileSync(path.join(root,'Aieyra OS.exe'),'fixture only');
 const b=baseline(2,next),packages={'all.zip':zip({...next,[name]:b}),'delta.zip':zip({LICENSE:next.LICENSE,[name]:b})};
 if(mode==='bad-extract')packages['delta.zip']=zip({LICENSE:'wrong',[name]:b});
 const artifacts=Object.entries(packages).map(([name,buf])=>({name,...info(buf),kind:name==='all.zip'?'portable':'delta',fromSequence:1}));
 if(mode==='cross-platform')artifacts[1].platform='darwin';
 if(mode==='full-only'||mode==='retry-full')artifacts.splice(1);
 const makeRelease=(sequence,id='snow.'+sequence)=>signed({sequence,sourceCommit:mode==='installed-receipt'?'a'.repeat(40):undefined,version:'1.0.'+sequence,channel:'stable',id,publishedAt:new Date().toISOString(),artifacts});
 let release=makeRelease(mode==='current'?1:2,'snow.fixture');
 if(exercise)return exercise({root,packages,release,publicKey,signed,info});
 const downloads=[];
 const update=createManagedUpdates({root,platform:'win32',publicKey,signedIn:()=>true,fetchImpl:async url=>{
  if(url.endsWith('/stable'))return new Response(release);
  downloads.push(path.basename(url));
  if((mode==='expired'||mode==='active-gone'&&downloads.length>1)&&url.endsWith('delta.zip'))return new Response(null,{status:410});
  if(mode==='forbidden'&&url.endsWith('delta.zip'))return new Response(null,{status:403});
  const data=packages[path.basename(url)];
  return new Response(mode==='truncated'?data.subarray(0,32):data);
 }});
 t.after(()=>update.close());
 const call=action=>update.call({action});
 const first=await call('check');
 if(mode==='current'){
  assert.equal(first.phase,'idle');assert.equal(first.release,null);
  assert(first.checkedAt);assert.deepEqual(downloads,[]);return;
 }
 const fullOnly=mode==='cross-platform'||mode==='full-only'||mode==='retry-full';
 assert.equal(first.release.download.kind,fullOnly?'full':'delta');
 assert.equal(first.release.download.bytes,packages[fullOnly?'all.zip':'delta.zip'].length);
 assert.equal(first.release.download.fullBytes,packages['all.zip'].length);
 assert.equal(downloads.length,0);
 if(mode.startsWith('installed-')){
  const store=path.join(root,'.aieyra-updates'),marker=path.join(store,'pending.json'),receipt=path.join(store,'transaction.json');
  if(mode!=='installed-available')await call('review');
  if(mode==='installed-defer')await update.call({action:'decide',decision:'defer'});
  if(mode==='installed-next'){
   release=makeRelease(3);
   assert.equal((await call('check')).nextRelease.sequence,3);
  }
  if(mode==='installed-receipt'){
   await call('prepare');
   fs.writeFileSync(marker,JSON.stringify({plan:path.join(store,'snow.fixture','apply.json')}));
  }
  // Another installer can finish between a check and the next action.
  fs.writeFileSync(path.join(root,name),b);
  if(mode==='installed-prepare'){
   await assert.rejects(call('prepare'),/已安装|重新核对/);
   assert(!fs.existsSync(path.join(store,'snow.fixture','candidate')));return;
  }
  fs.writeFileSync(path.join(root,'LICENSE'),next.LICENSE);
  if(mode==='installed-down'){
   release=makeRelease(1);await assert.rejects(call('check'),/旧序列/);return;
  }
  if(mode==='installed-receipt'){
   assert.equal((await call('check')).phase,'prepared');
   fs.writeFileSync(receipt,JSON.stringify({release:'snow.fixture',phase:'committed',reason:'ok',at:'2026-01-02'}));
   fs.unlinkSync(marker);
   const done=await call('check');assert.equal(done.phase,'committed');
   assert.equal(done.lastResult.phase,'committed');
   release=makeRelease(3);
   const newer=await call('check');
   assert.equal(newer.release.sequence,3);
   assert.deepEqual(newer.lastResult,{id:'snow.fixture',sequence:2,version:'1.0.2',sourceCommit:'a'.repeat(40),phase:'committed',reason:'ok'});return;
  }
  const actual=await call('check');
  if(mode==='installed-next'){
   assert.equal(actual.release.sequence,3);assert.equal(actual.phase,'available');
  }else{
   assert.equal(actual.phase,'idle');assert.equal(actual.release,null);
  }
  assert.equal(actual.nextRelease,null);assert.equal(actual.reviewDigest,'');
  assert(!actual.lastResult||actual.lastResult.phase!=='committed');
  assert.equal(fs.readFileSync(path.join(root,'config.json'),'utf8'),'private');
  assert.deepEqual(downloads,mode==='installed-available'?[]:['delta.zip']);return;
 }
 if(mode==='moved'){
  release=makeRelease(3,'snow.fixture');
  await assert.rejects(call('check'),/标识/);
  release=makeRelease(3);
  await assert.rejects(update.call({action:'review',release_id:'snow.fixture'}),{code:'update_changed'});
  assert.equal(downloads.length,0);
  assert.equal(update.status().release.id,'snow.3');
  return;
 }
 if(mode==='bad-extract'){
  await assert.rejects(call('review'),/候选包文件校验失败/);
  await assert.rejects(call('review'),/候选包文件校验失败/);
  assert.equal(update.status().phase,'available');
  assert.deepEqual(downloads,['delta.zip']);
  assert(!fs.existsSync(path.join(root,'.aieyra-updates','snow.fixture','extracted-delta.json')));
  assert.equal(fs.readFileSync(path.join(root,'LICENSE'),'utf8'),'before');return;
 }
 if(mode==='truncated'||mode==='forbidden'){
  await assert.rejects(call('review'),mode==='truncated'?/摘要/:/403/);
  assert.equal(update.status().phase,'available');
  assert.deepEqual(downloads,['delta.zip']);
  assert(!fs.existsSync(path.join(root,'.aieyra-updates','snow.fixture','delta.zip.part')));
 }else{
  const r=await call('review');
  assert.equal(r.transfer.kind,fullOnly||['custom','expired'].includes(mode)?'full':'delta');
  if(fullOnly)assert.deepEqual(downloads,['all.zip']);
  if(mode==='expired')assert.deepEqual(downloads,['delta.zip','all.zip']);
  if(mode.startsWith('pending-')){
   const prepared=await call('prepare');assert.equal(prepared.phase,'prepared');
   const store=path.join(root,'.aieyra-updates'),dir=path.join(store,'snow.fixture');
   const marker=path.join(store,'pending.json'),plan=path.join(dir,'apply.json'),helper=path.join(dir,'update-helper.exe');
   const statePath=path.join(store,'state.json'),saved=JSON.parse(fs.readFileSync(statePath));
   // Simulate the persisted result of the version check. Never run an executable.
   update.close();saved.phase='validated';fs.writeFileSync(statePath,JSON.stringify(saved));
   const app=createManagedUpdates({root,platform:'win32',publicKey,signedIn:()=>true,fetchImpl:async()=>{throw Error('unexpected network');}});
   t.after(()=>app.close());
   const approve=()=>app.call({action:'decide',decision:'apply',candidate_digest:prepared.candidateDigest});
   const send=()=>app.call({action:'handoff',session_id:'fixture',config:path.join(root,'config.json'),workdir:root});
   if(mode==='pending-receipt-in-flight'||mode==='pending-no-helper'){
    assert.equal((await approve()).phase,'waiting_idle');
    if(mode==='pending-receipt-in-flight'){
     const inventory=files.inventoryAsync;
     t.mock.method(files,'inventoryAsync',async(...args)=>{
      const result=await inventory(...args);
      if(args[0]===path.join(dir,'candidate'))fs.writeFileSync(path.join(store,'transaction.json'),JSON.stringify({
       release:'snow.fixture',phase:'rolled_back',at:'2026-01-02',reason:'late terminal receipt'
      }));
      return result;
     });
    }else fs.unlinkSync(path.join(root,'Aieyra OS.exe'));
    await assert.rejects(send());
    t.mock.restoreAll();
    const state=app.status();
    assert.equal(state.phase,mode==='pending-receipt-in-flight'?'rolled_back':'validated');
    assert(!fs.existsSync(plan));assert(!fs.existsSync(helper));
    await assert.rejects(send(),/尚未授权交接/);
    assert.equal(fs.readFileSync(path.join(root,'config.json'),'utf8'),'private');return;
   }
   if(mode==='pending-stale-request'){
    await assert.rejects(app.call({action:'decide',decision:'apply',candidate_digest:'stale'}),/当前已验证/);
    assert.equal(app.status().phase,'validated');
    assert.equal(app.status().candidateDigest,prepared.candidateDigest);return;
   }
   if(mode.startsWith('pending-change-')){
    const draft=path.join(dir,'candidate','LICENSE'),local=path.join(root,'LICENSE');
    if(mode!=='pending-change-approval')assert.equal((await approve()).phase,'waiting_idle');
    if(mode==='pending-change-local')fs.writeFileSync(local,'personal edit');
    else if(mode==='pending-change-missing')fs.unlinkSync(path.join(dir,'candidate',name));
    else if(mode==='pending-change-incoming')fs.unlinkSync(path.join(dir,'incoming-delta',name));
    else fs.writeFileSync(draft,'late edit');
    await assert.rejects(mode==='pending-change-approval'?approve():send());
    const reset=app.status();
    assert.equal(reset.phase,mode==='pending-change-local'?'available':'reviewed');
    assert.equal(reset.candidateDigest,'');assert.equal(reset.evidence,null);
    assert.match(reset.reason,/重新/);
    assert(!fs.existsSync(plan));assert(!fs.existsSync(helper));
    assert.equal(fs.readFileSync(path.join(root,'config.json'),'utf8'),'private');
    assert.equal(fs.readFileSync(local,'utf8'),mode==='pending-change-local'?'personal edit':'before');
    await assert.rejects(send(),/尚未授权交接/);
    app.close();
    const reopened=createManagedUpdates({root,platform:'win32',publicKey,signedIn:()=>true,fetchImpl:async url=>{
     assert(url.endsWith('/stable'));return new Response(release);
    }});
    t.after(()=>reopened.close());
    assert.equal(reopened.status().phase,reset.phase);
    const fresh=await reopened.call({action:'review'});
    if(mode==='pending-change-local'){assert.equal(fresh.conflicts,1);return;}
    assert.equal(fresh.reviewDigest,r.reviewDigest);
    const replacement=await reopened.call({action:'prepare'});
    assert.equal(replacement.phase,'prepared');assert.notEqual(replacement.candidateDigest,prepared.candidateDigest);return;
   }
   const old=JSON.stringify({phase:'applying',release:'snow.fixture',applied:['LICENSE']});
   const mark=mode==='pending-torn'?'{':JSON.stringify({plan:mode==='pending-other'?path.join(store,'other','apply.json'):plan});
   fs.writeFileSync(plan,old);
   if(mode==='pending-early'){
    fs.writeFileSync(marker,mark);
    await assert.rejects(approve(),{code:'update_pending'});
   }else{
    assert.equal((await approve()).phase,'waiting_idle');
    if(mode==='pending-clear'){
     const handoff=await send();
     assert.equal(handoff.plan,plan);assert.equal(JSON.parse(fs.readFileSync(plan)).phase,'ready');
     assert.equal(fs.readFileSync(helper,'utf8'),'fixture only');
     await assert.rejects(send(),/尚未授权交接/);return;
    }
    // Another attempt can become pending after the user's decision.
    if(mode==='pending-race'){
     // Delivery of the marker between inventory reads and publication.
     const inventory=files.inventoryAsync;
     t.mock.method(files,'inventoryAsync',async(...args)=>{
      const result=await inventory(...args);
      if(args[0]===path.join(dir,'candidate'))fs.writeFileSync(marker,mark);
      return result;
     });
    }else fs.writeFileSync(marker,mark);
    const error=await send().then(()=>null,e=>e);
    if(mode==='pending-race')t.mock.restoreAll();
    assert.equal(fs.readFileSync(plan,'utf8'),old,'pending plan was overwritten');
    assert.equal(error?.code,'update_pending');
   }
   assert.equal(app.status().phase,'validated');
   assert.equal(fs.readFileSync(marker,'utf8'),mark);assert.equal(fs.readFileSync(plan,'utf8'),old);
   assert(!fs.existsSync(helper));assert.equal(fs.readFileSync(path.join(root,'config.json'),'utf8'),'private');
   fs.unlinkSync(marker);await assert.rejects(send(),/尚未授权交接/);
   assert.equal((await approve()).phase,'waiting_idle');assert.equal((await send()).plan,plan);return;
  }
  if(mode.startsWith('active-')){
   const dir=path.join(root,'.aieyra-updates','snow.fixture'),incoming=path.join(dir,'incoming-delta');
   let active=r;
   if(mode==='active-merge'){
    assert.equal(r.conflicts,1);
    active=await update.call({action:'resolve_file',review_digest:r.reviewDigest,path:'LICENSE',choice:'merged',text:'personal + official',reason:'keep both'});
    assert.notEqual(active.reviewDigest,r.reviewDigest);
    release=makeRelease(3);
   }
   if(mode==='active-lost'||mode==='active-gone'){
    fs.unlinkSync(path.join(dir,'delta.zip'));fs.unlinkSync(path.join(incoming,'LICENSE'));
    if(mode==='active-gone'){
     await assert.rejects(call('review'),/410/);
     assert.deepEqual(downloads,['delta.zip','delta.zip']);
     assert.equal(update.status().reviewDigest,r.reviewDigest);
     assert.equal(update.status().phase,'reviewed');return;
    }
   }
   if(mode==='active-warm')fs.unlinkSync(path.join(dir,'delta.zip'));
   if(mode==='active-baseline')fs.unlinkSync(path.join(incoming,name));
   if(mode==='active-edited')fs.writeFileSync(path.join(incoming,'LICENSE'),'wrong');
   if(mode==='active-missing'||mode==='active-merge')fs.unlinkSync(path.join(incoming,'LICENSE'));
   if(mode==='active-local'){
    fs.writeFileSync(path.join(root,'README.md'),'edited');
    await assert.rejects(call('review'),/本地内容已变化/);
    assert.equal(update.status().reviewDigest,'');
    assert.equal(fs.readFileSync(path.join(root,'README.md'),'utf8'),'edited');return;
   }
   const warm=await call('review');
   assert.equal(warm.reviewDigest,active.reviewDigest);assert.equal(warm.release.id,'snow.fixture');
   if(mode==='active-merge')assert.equal(warm.nextRelease.sequence,3);
   assert.equal(warm.conflicts,0);
   assert.equal((await call('prepare')).phase,'prepared');
   assert.equal(fs.readFileSync(path.join(dir,'candidate','LICENSE'),'utf8'),mode==='active-merge'?'personal + official':'after');
   assert.equal(fs.readFileSync(path.join(incoming,'LICENSE'),'utf8'),'after');
   assert.equal(fs.readFileSync(path.join(root,'LICENSE'),'utf8'),mode==='active-merge'?'local':'before');
   assert.equal(fs.readFileSync(path.join(root,'config.json'),'utf8'),'private');
   assert.deepEqual(downloads,mode==='active-lost'?['delta.zip','delta.zip']:['delta.zip']);return;
  }
  if(mode.startsWith('retry-')){
   const store=path.join(root,'.aieyra-updates','snow.fixture');
   const delta=!fullOnly,marker=path.join(store,delta?'extracted-delta.json':'extracted.json');
   const incoming=path.join(store,delta?'incoming-delta':'incoming');
   const archive=delta?'delta.zip':'all.zip';
   // Simulate a retry after deferral, without touching the live installation.
   await update.call({action:'decide',decision:'defer'});
   if(mode==='retry-signature'){
    fs.writeFileSync(path.join(incoming,name),JSON.stringify({...JSON.parse(b),signature:'invalid'}));
    await assert.rejects(call('review'),/签名/);
    assert.deepEqual(downloads,[archive]);
    assert.equal(update.status().phase,'deferred');return;
   }
   if(mode==='retry-archive'){
    fs.writeFileSync(path.join(store,'delta.zip'),'damaged');
    fs.unlinkSync(path.join(incoming,'LICENSE'));
   }
   if(mode==='retry-marker')fs.writeFileSync(marker,'{"names":');
   if(mode==='retry-file'||mode==='retry-full')fs.unlinkSync(path.join(incoming,'LICENSE'));
   if(mode==='retry-content')fs.writeFileSync(path.join(incoming,'LICENSE'),'wrong');
   if(mode==='retry-baseline')fs.unlinkSync(path.join(incoming,name));
   const reviewed=await call('review');
   assert.equal(reviewed.phase,'reviewed');assert.equal(reviewed.reviewDigest,r.reviewDigest);
   assert.equal((await call('prepare')).phase,'prepared');
   assert.equal(fs.readFileSync(path.join(store,'candidate','LICENSE'),'utf8'),'after');
   assert.deepEqual(downloads,mode==='retry-archive'?[archive,archive]:[archive]);
   assert.equal(fs.readFileSync(path.join(root,'config.json'),'utf8'),'private');
   assert.equal(fs.readFileSync(path.join(root,'LICENSE'),'utf8'),'before');return;
  }
  if(mode==='queue'){
   for(let seq=3;seq<=34;seq++){
    release=makeRelease(seq);
    const latest=await call('check');
    assert.equal(latest.release.id,'snow.fixture');assert.equal(latest.nextRelease.sequence,seq);
    assert.equal(latest.reviewDigest,r.reviewDigest);
   }
   assert.deepEqual(downloads,['delta.zip']);
   await update.call({action:'decide',decision:'defer',reason:'稍后处理'});
   assert.equal((await call('check')).release.sequence,34);
   assert.equal(downloads.length,1);return;
  }
  if(mode==='conflict'){
   assert.equal(r.conflicts,1);assert.deepEqual(r.impact.conflicts,['LICENSE']);
   await assert.rejects(call('prepare'),/冲突/);
  }else if(mode==='changed'){
   fs.writeFileSync(path.join(root,'README.md'),'edited during review');
   await assert.rejects(call('prepare'),/重新核对/);
  }else{
   const result=await call('prepare');assert.equal(result.phase,'prepared');
   assert.equal(fs.readFileSync(path.join(result.candidatePath,'README.md'),'utf8'),mode==='custom'?'personal':'original');
   assert.equal(fs.readFileSync(path.join(result.candidatePath,'LICENSE'),'utf8'),'after');
   assert(!fs.existsSync(path.join(result.candidatePath,'config.json')));
   await assert.rejects(call('verify')); // no executable in this synthetic release
   assert.notEqual(update.status().phase,'waiting_idle');
  }
 }
 assert.equal(fs.readFileSync(path.join(root,'config.json'),'utf8'),'private');
 assert.equal(fs.readFileSync(path.join(root,'LICENSE'),'utf8'),mode==='conflict'?'local':'before');
}
for(const mode of ['current','direct','custom','conflict','changed','truncated','expired','forbidden','full-only','cross-platform','moved','queue','retry-marker','retry-baseline','retry-file','retry-content','retry-full','retry-signature','retry-archive','bad-extract',
 'active-warm','active-baseline','active-edited','active-missing','active-merge','active-local','active-lost','active-gone',
 'pending-early','pending-late','pending-torn','pending-other','pending-clear','pending-race',
 'installed-available','installed-defer','installed-next','installed-prepare','installed-down','installed-receipt',
 'pending-stale-request','pending-change-approval','pending-change-handoff','pending-change-missing','pending-change-incoming','pending-change-local','pending-receipt-in-flight','pending-no-helper'])test('signed local package '+mode,t=>packageFixture(t,mode));

// A logout and a new login can happen while a settings action is queued.
// Even the same valid offer must wait for a new click.
for(const action of ['quick','review_update','check']){
 test('queued '+action+' belongs to one login and may be explicitly retried',async t=>{
  const {createSettingsUpdates}=require('../host/settings-updates.cjs');
  let signed=true,changed,approved=0;
  const updater=createManagedUpdates({root:folder(t),publicKey:'unused',platform:'win32',
   signedIn:()=>signed,subscribe(fn){changed=fn;return ()=>{};},fetchImpl:async()=>{throw Error('unexpected fetch')}});
  t.after(()=>updater.close());
  const seen=[];
  const state={ok:true,phase:'validated',release:{id:'offer'},candidateDigest:'local'};
  const page=createSettingsUpdates({home:()=>({session_id:'local'}),onApproved(){approved++;},
   updates:{status:()=>({...state}),withManualChecks:updater.withManualChecks,async call(p){
    seen.push(p.action);return {...state,phase:p.action==='decide'?'waiting_idle':'validated'};
   }}});
  const trigger=()=>page({action,release_id:state.release.id});
  const old=trigger();
  signed=false;changed();signed=true;changed();
  if(action==='quick')await old;else await assert.rejects(old,/重新确认/);
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(seen,[]);assert.equal(approved,0);
  const current=await page({action:'status'});
  if(action==='quick')assert.equal(current.quick?.step,'failed');
  const fresh=trigger();changed();changed();await fresh;
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(seen,action==='quick'?['check','decide']:action==='check'?['check']:['review']);
  assert.equal(approved,action==='quick'?1:0);
 });
}

// A terminated host can leave a prefix without an extraction marker. A fresh
// review must still validate the signed release and the entire final archive.
for(const mode of ['replaced-in-place','replaced','replaced-200','replaced-416','partial','full-package','complete','ignored','different-etag','wrong-range','bad-prefix','unsatisfiable']){
 test('restart download '+mode,t=>packageFixture(t,mode==='full-package'?'full-only':'direct',async({root,packages,release,publicKey})=>{
  const full=mode==='full-package',name=full?'all.zip':'delta.zip',data=packages[name];
  const dir=path.join(root,'.aieyra-updates','snow.fixture');
  const dest=path.join(dir,full?'download.zip':'delta.zip'),part=dest+'.part';
  const offset=Math.floor(data.length*3/4),tag='"'+files.hash(data)+'"';
  fs.mkdirSync(dir,{recursive:true});
  const prefix=Buffer.from(data.subarray(0,mode==='complete'?data.length:offset));
  if(mode==='bad-prefix')prefix[0]^=1;
  fs.writeFileSync(part,prefix);
  let calls=0;
  const updater=createManagedUpdates({root,publicKey,platform:'win32',signedIn:()=>true,fetchImpl:async(url,options)=>{
   if(url.endsWith('/stable'))return new Response(release);
   assert.equal(path.basename(url),name);
   if(++calls>1){
    assert.equal(options.headers?.range,undefined);
    return new Response(data);
   }
   assert.notEqual(mode,'complete');
   assert.equal(options.headers?.range,'bytes='+offset+'-');
   assert.equal(options.headers['if-range'],tag);
   if(mode.startsWith('replaced')){
    if(mode!=='replaced-in-place')fs.renameSync(part,part+'.previous');
    fs.writeFileSync(part,data);
    if(mode==='replaced-416')return new Response(null,{status:416});
    if(mode==='replaced-200')return new Response(data);
   }
   if(mode==='ignored')return new Response(data);
   if(mode==='unsatisfiable')return new Response(null,{status:416});
   const start=mode==='wrong-range'?offset-1:offset;
   const headers={etag:mode==='different-etag'?'"other"':tag,'content-length':String(data.length-offset),
    'content-range':'bytes '+start+'-'+(data.length-1)+'/'+data.length};
   return new Response(data.subarray(offset),{status:206,headers});
  }});
  t.after(()=>updater.close());
  await updater.call({action:'check'});
  const review=()=>updater.call({action:'review',release_id:'snow.fixture'});
  if(mode.startsWith('replaced')){
   await assert.rejects(review(),/临时文件已变化|416/);
   assert(!fs.existsSync(dest));
   assert.deepEqual(fs.readFileSync(part),data);
   // The next explicit review may use the new complete file after validation.
  }
  const failed=['different-etag','wrong-range','bad-prefix','unsatisfiable'].includes(mode);
  if(failed){
   await assert.rejects(review(),/续传范围|摘要不一致|416/);
   assert.equal(calls,1);
   assert.equal(updater.status().phase,'available');
   for(const file of [dest,part,path.join(dir,'extracted-delta.json')])assert(!fs.existsSync(file));
  }
  assert.equal((await review()).phase,'reviewed');
  assert.equal(calls,failed?2:mode==='complete'?0:1);
  assert.deepEqual(fs.readFileSync(dest),data);
  assert(!fs.existsSync(part));
  assert.equal(fs.readFileSync(path.join(root,'LICENSE'),'utf8'),'before');
 }));
}

// A partial download must not need space for a second copy of its invalid
// cache. A verified file waiting to be renamed is still useful after restart.
for(const mode of ['corrupt','oversize','rename','resume-rename']){
 test('download cache '+mode,t=>packageFixture(t,'direct',async({root,packages,release,publicKey})=>{
  const data=packages['delta.zip'],offset=mode==='resume-rename'?Math.floor(data.length/2):0;
  const dir=path.join(root,'.aieyra-updates','snow.fixture'),dest=path.join(dir,'delta.zip'),part=dest+'.part';
  const rename=fs.renameSync,low=mode==='corrupt'||mode==='oversize';
  fs.mkdirSync(dir,{recursive:true});
  let blocked=0,calls=0,spaceChecked=0;
  if(low){
   fs.writeFileSync(part,Buffer.alloc(data.length+(mode==='oversize'?1:0)));
   const statfs=fs.statfsSync;
   t.mock.method(fs,'statfsSync',(target,options)=>{
    if(path.resolve(target)!==dir)return statfs(target,options);
    spaceChecked++;
    return {bsize:1n,bavail:64n*1024n*1024n+BigInt(data.length)-(fs.existsSync(part)?BigInt(fs.statSync(part).size):0n)};
   });
  }else{
   if(offset)fs.writeFileSync(part,data.subarray(0,offset));
   t.mock.method(fs,'renameSync',(from,to)=>{
    if(from===part&&to===dest&&!blocked++){
     throw Object.assign(Error('rename busy'),{code:'EBUSY'});
    }
    return rename(from,to);
   });
  }
  const updater=createManagedUpdates({root,publicKey,platform:'win32',signedIn:()=>true,fetchImpl:async(url,options)=>{
   if(url.endsWith('/stable'))return new Response(release);
   assert.equal(path.basename(url),'delta.zip');
   assert.equal(++calls,1);
   if(!offset)return new Response(data);
   assert.equal(options.headers.range,'bytes='+offset+'-');
   return new Response(data.subarray(offset),{status:206,headers:{
    etag:'"'+files.hash(data)+'"','content-length':String(data.length-offset),
    'content-range':'bytes '+offset+'-'+(data.length-1)+'/'+data.length}});
  }});
  t.after(()=>updater.close());
  const review=()=>updater.call({action:'review',release_id:'snow.fixture'});
  await updater.call({action:'check'});
  if(!low){
   await assert.rejects(review(),{code:'EBUSY'});
   assert(!fs.existsSync(dest));
   assert.deepEqual(fs.readFileSync(part),data);
   assert.equal(updater.status().phase,'available');
  }
  assert.equal((await review()).phase,'reviewed');
  if(low)assert(spaceChecked>0);
  assert.equal(calls,1);
  assert.deepEqual(fs.readFileSync(dest),data);
  assert(!fs.existsSync(part));
  assert.equal(fs.readFileSync(path.join(root,'LICENSE'),'utf8'),'before');
 }));
}

test('cached download changed at end of verification is kept for recheck',t=>packageFixture(t,'direct',async({root,packages,release,publicKey})=>{
 const data=packages['delta.zip'],dir=path.join(root,'.aieyra-updates','snow.fixture');
 const dest=path.join(dir,'delta.zip'),part=dest+'.part';
 fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(part,data);
 const stream=fs.createReadStream,changed=Buffer.alloc(data.length,7);
 let altered=false,requests=0;
 t.mock.method(fs,'createReadStream',(file,options)=>{
  const actual=stream(file,options);
  if(file===part&&!altered)actual.once('end',()=>{
   altered=true;
   fs.writeFileSync(part,changed);
   fs.utimesSync(part,new Date(),new Date(Date.now()+5000));
  });
  return actual;
 });
 const updater=createManagedUpdates({root,publicKey,platform:'win32',signedIn:()=>true,fetchImpl:async url=>{
  if(url.endsWith('/stable'))return new Response(release);
  assert.equal(path.basename(url),'delta.zip');
  requests++;return new Response(data);
 }});
 t.after(()=>updater.close());
 await updater.call({action:'check'});
 const review=()=>updater.call({action:'review',release_id:'snow.fixture'});
 await assert.rejects(review(),/临时文件已变化/);
 assert(altered);assert.equal(requests,0);
 assert(!fs.existsSync(dest));
 assert.deepEqual(fs.readFileSync(part),changed);
 assert.equal((await review()).phase,'reviewed');
 assert.equal(requests,1);
 assert.deepEqual(fs.readFileSync(dest),data);
}));

for(const logout of [false,true]){
 test('resume stream '+(logout?'logout discards bytes':'two drops only request the suffix'),t=>
  packageFixture(t,'direct',async({root,packages,publicKey,release})=>{
   const data=packages['delta.zip'],dir=path.join(root,'.aieyra-updates','snow.fixture');
   fs.mkdirSync(dir,{recursive:true});
   const part=path.join(dir,'delta.zip.part'),half=Math.floor(data.length/2);
   fs.writeFileSync(part,data.subarray(0,half));
   const offsets=[];
   let online=true,notify;
   const updater=createManagedUpdates({root,publicKey,platform:'win32',signedIn:()=>online,
    subscribe:fn=>{notify=fn;return ()=>{}},fetchImpl:async(url,options)=>{
     if(url.endsWith('/stable'))return new Response(release);
     assert.equal(path.basename(url),'delta.zip');
     const offset=Number(options.headers?.range?.match(/^bytes=(\d+)-$/)?.[1]||0);
     offsets.push(offset);
     if(!offset)return new Response(data);
     const headers=new Headers({etag:'"'+files.hash(data)+'"','content-length':String(data.length-offset),
      'content-range':'bytes '+offset+'-'+(data.length-1)+'/'+data.length});
     if(offsets.length>2)return new Response(data.subarray(offset),{status:206,headers});
     return {ok:true,status:206,headers,body:(async function*(){
      yield data.subarray(offset,offset+13);
      if(logout){online=false;notify();online=true;notify();}
      throw Error('connection closed');
     })()};
    }});
   t.after(()=>updater.close());
   await updater.call({action:'check'});
   const review=()=>updater.call({action:'review',release_id:'snow.fixture'});
   for(let i=1;i<=(logout?1:2);i++){
    await assert.rejects(review(),/connection closed/);
    assert.equal(offsets.length,i);
    assert.equal(updater.status().phase,'available');
    if(logout)assert(!fs.existsSync(part));
    else assert.deepEqual(fs.readFileSync(part),data.subarray(0,half+13*i));
   }
   assert.equal((await review()).phase,'reviewed');
   assert.deepEqual(offsets,logout?[half,0]:[half,half+13,half+26]);
   assert.deepEqual(fs.readFileSync(path.join(dir,'delta.zip')),data);
   assert.equal(fs.readFileSync(path.join(root,'LICENSE'),'utf8'),'before');
  }));
}

// Simulate a first response that ends with a transport error. Partial bytes
// are usable only for the selected signed archive and an explicit retry.
for(const mode of ['delta','full','complete','no-ranges','weak','wrong-size','encoded','misplaced','logout','encoded-tail']){
 test('first download interruption '+mode,t=>packageFixture(t,mode==='full'?'full-only':'direct',async({root,packages,release,publicKey})=>{
  const full=mode==='full',file=full?'all.zip':'delta.zip',data=packages[file],size=data.length;
  const dest=path.join(root,'.aieyra-updates','snow.fixture',full?'download.zip':'delta.zip');
  const part=dest+'.part',cut=mode==='complete'?size:Math.floor(size*3/4),tag='"'+files.hash(data)+'"';
  let signed=true,changed;
  const calls=[];
  const updater=createManagedUpdates({root,publicKey,platform:'win32',signedIn:()=>signed,
   subscribe:fn=>{changed=fn;return ()=>{}},fetchImpl:async(url,options)=>{
    if(url.endsWith('/stable'))return new Response(release);
    assert.equal(path.basename(url),file);
    const range=options.headers?.range;
    calls.push(range??null);
    const headers=new Headers({etag:tag,'content-length':String(size),'accept-ranges':'bytes'});
    if(calls.length===1){
     if(mode==='no-ranges')headers.delete('accept-ranges');
     if(mode==='weak')headers.set('etag','W/'+tag);
     if(mode==='wrong-size')headers.set('content-length',String(size+1));
     if(mode==='encoded')headers.set('content-encoding','gzip');
     if(mode==='misplaced')headers.set('content-range','bytes 0-'+(size-1)+'/'+size);
     return {ok:true,status:200,headers,body:(async function*(){
      yield data.subarray(0,cut);
      if(mode==='logout'){signed=false;changed();signed=true;changed();}
      throw Error('first connection lost');
     })()};
    }
    if(!range)return new Response(data,{headers});
    assert.equal(options.headers['if-range'],tag);
    headers.set('content-range','bytes '+cut+'-'+(size-1)+'/'+size);
    headers.set('content-length',String(size-cut));
    if(mode==='encoded-tail')headers.set('content-encoding','gzip');
    return new Response(data.subarray(cut),{status:206,headers});
   }});
  t.after(()=>updater.close());
  await updater.call({action:'check'});
  const review=()=>updater.call({action:'review',release_id:'snow.fixture'});
  await assert.rejects(review(),/first connection lost/);
  assert.deepEqual(calls,[null]);
  assert.equal(updater.status().phase,'available');
  const resume=['delta','full','encoded-tail'].includes(mode);
  if(resume||mode==='complete')assert.deepEqual(fs.readFileSync(part),data.subarray(0,cut));
  else assert.equal(fs.existsSync(part),false);
  if(mode==='encoded-tail'){
   await assert.rejects(review(),/续传/);
   assert(!fs.existsSync(dest));assert(!fs.existsSync(part));
  }
  assert.equal((await review()).phase,'reviewed');
  const expected=[null];
  if(resume)expected.push('bytes='+cut+'-');
  if((!resume&&mode!=='complete')||mode==='encoded-tail')expected.push(null);
  assert.deepEqual(calls,expected);
  assert.deepEqual(fs.readFileSync(dest),data);
  assert(!fs.existsSync(part));
  assert.equal(fs.readFileSync(path.join(root,'LICENSE'),'utf8'),'before');
 }));
}

// A stale cache can occupy the last usable bytes of a download or extraction.
// Use real files and control only the free-space reading and competing writes.
for(const full of [false,true])for(const mode of [
 'reclaim','prefix','too-small','unknown-space','still-full','plenty','changed-on-read',
 'repair-after-release','new-target','repair-during-hash','changed-prefix','shortened',
 'stale-part','repaired-part','good-part','usable-prefix','linked-cache'
]){
 test('archive pressure '+(full?'full ':'delta ')+mode,t=>packageFixture(t,full?'full-only':'direct',async({root,packages,release,publicKey})=>{
  const dir=path.join(root,'.aieyra-updates','snow.fixture'),dest=path.join(dir,full?'download.zip':'delta.zip'),part=dest+'.part';
  const other=path.join(dir,full?'delta.zip':'download.zip'),manual=path.join(dir,'candidate','LICENSE');
  const name=full?'all.zip':'delta.zip',data=packages[name],size=data.length,half=Math.floor(size/2),bad=Buffer.alloc(size,7);
  const valid=['stale-part','repaired-part','good-part','usable-prefix'].includes(mode);
  const resume=['prefix','changed-prefix','shortened','usable-prefix'].includes(mode);
  fs.mkdirSync(path.dirname(manual),{recursive:true});
  fs.writeFileSync(manual,'manual edit');fs.writeFileSync(other,'other package');
  if(mode!=='new-target')fs.writeFileSync(dest,valid?data:bad);
  if(mode==='linked-cache')fs.linkSync(dest,dest+'.link');
  if(resume)fs.writeFileSync(part,data.subarray(0,half));
  else if(valid||mode==='repair-during-hash')fs.writeFileSync(part,['good-part','repair-during-hash'].includes(mode)?data:bad);
  let checks=0,requests=0,repaired;
  function repair(){
   if(mode==='changed-on-read'){
    fs.writeFileSync(dest,data);fs.utimesSync(dest,new Date(),new Date(Date.now()+5000));
   }else{
    fs.writeFileSync(dest+'.new',data);fs.renameSync(dest+'.new',dest);
   }
   repaired=fs.lstatSync(dest,{bigint:true}).ino;
  }
  const statfs=fs.statfsSync,stream=fs.createReadStream;
  const cap=mode==='too-small'?size-1:mode==='plenty'?size*4:2*size-32;
  const bytes=file=>fs.existsSync(file)?fs.statSync(file).size:0;
  t.mock.method(fs,'statfsSync',(folder,opt)=>{
   if(path.resolve(folder)!==dir)return statfs(folder,opt);
   checks++;
   if(mode==='unknown-space')throw Error('unavailable');
   const used=mode==='still-full'?size:bytes(dest)+bytes(part);
   return {bsize:1n,bavail:BigInt(64*1024*1024+cap-used)};
  });
  t.mock.method(fs,'createReadStream',(file,opt)=>{
   const s=stream(file,opt);
   if((mode==='changed-on-read'&&file===dest)||(mode==='repair-during-hash'&&file===part))s.once('end',repair);
   if(mode==='repaired-part'&&file===part)s.once('end',()=>{
    fs.writeFileSync(part,data);fs.utimesSync(part,new Date(),new Date(Date.now()+5000));
   });
   return s;
  });
  const updater=createManagedUpdates({root,publicKey,platform:'win32',signedIn:()=>true,fetchImpl:async(url,opts)=>{
   if(url.endsWith('/stable'))return new Response(release);
   requests++;assert.equal(path.basename(url),name);
   if(mode==='shortened'&&requests===2){assert.equal(opts.headers?.range,undefined);return new Response(data);}
   assert.equal(opts.headers?.range,resume?'bytes='+half+'-':undefined);
   if(mode==='plenty')assert.deepEqual(fs.readFileSync(dest),bad);
   else assert(!fs.existsSync(dest));
   if(mode==='repair-after-release'||mode==='new-target')repair();
   if(mode==='shortened')fs.writeFileSync(part,'changed');
   if(mode==='changed-prefix'){
    fs.writeFileSync(part,Buffer.alloc(half,3));fs.utimesSync(part,new Date(),new Date(Date.now()+5000));
   }
   return resume?new Response(data.subarray(half),{status:206,headers:{etag:'"'+files.hash(data)+'"',
    'content-range':'bytes '+half+'-'+(size-1)+'/'+size,'content-length':String(size-half)}}):new Response(data);
  }});
  t.after(()=>updater.close());
  await updater.call({action:'check'});
  const review=()=>updater.call({action:'review',release_id:'snow.fixture'});
  if(['too-small','unknown-space','still-full','good-part','usable-prefix'].includes(mode)){
   await assert.rejects(review(),mode==='unknown-space'?/无法核对/:/空间不足/);
   if(mode==='still-full'){assert.equal(checks,2);assert(!fs.existsSync(dest));}
   else assert.deepEqual(fs.readFileSync(dest),valid?data:bad);
   if(valid)assert.deepEqual(fs.readFileSync(part),resume?data.subarray(0,half):data);
  }else if(mode==='linked-cache'){
   await assert.rejects(review(),/缓存不可用/);assert.deepEqual(fs.readFileSync(dest),bad);
  }else if(['repair-after-release','new-target','repair-during-hash','changed-on-read'].includes(mode)){
   await assert.rejects(review(),/缓存已变化/);
   assert.equal(fs.lstatSync(dest,{bigint:true}).ino,repaired);
   if(mode!=='changed-on-read')assert.deepEqual(fs.readFileSync(part),data);
  }else if(mode==='shortened'){
   await assert.rejects(review(),/临时文件已变化/);
   assert.equal(fs.readFileSync(part,'utf8'),'changed');
   assert.equal((await review()).phase,'reviewed');
   assert.deepEqual(fs.readFileSync(dest),data);
  }else if(mode==='changed-prefix'||mode==='repaired-part'){
   await assert.rejects(review(),/临时文件已变化/);
   assert.deepEqual(fs.readFileSync(part),mode==='changed-prefix'?Buffer.alloc(half,3):data);
  }else{
   assert.equal((await review()).phase,'reviewed');
   assert.deepEqual(fs.readFileSync(dest),data);assert(!fs.existsSync(part));
  }
  assert.equal(requests,mode==='shortened'?2:Number(['reclaim','prefix','plenty','repair-after-release','new-target','changed-prefix'].includes(mode)));
  assert.equal(fs.readFileSync(manual,'utf8'),'manual edit');
  assert.equal(fs.readFileSync(other,'utf8'),'other package');
  assert.equal(fs.readFileSync(path.join(root,'LICENSE'),'utf8'),'before');
 }));
}

// The review and user approval belong to one release and one active review.
// Use temporary installations. Simulate a completed probe, never execute a ZIP.
for(const mode of ['defer','reject','rollback','commit','during-resolve','during-prepare',
 'during-approval','while-approved','login-resolve','login-approve','login-reopen',
 'same-release','new-release','new-release-reopen','legacy','queue','multiple','reverted-edit',
 'apply-target','defer-target','reject-target','switch-target','rollback-target','available-target',
 'interrupted-waiting','interrupted-handoff','damaged-candidate','local-edit','unrelated-edit']){
 test('review lifetime '+mode,t=>packageFixture(t,'conflict',async({root,packages,release,publicKey,signed,info})=>{
  const store=path.join(root,'.aieyra-updates'),stateFile=path.join(store,'state.json');
  const state=()=>JSON.parse(fs.readFileSync(stateFile,'utf8'));
  let app,notify,online=true,current=release;
  function open(){
   app=createManagedUpdates({root,publicKey,platform:'win32',signedIn:()=>online,
    subscribe:fn=>{notify=fn;return ()=>{}},fetchImpl:async url=>new Response(url.endsWith('/stable')?current:packages[path.basename(url)])});
  }
  function offerNext(readme='original'){
   const files={'README.md':readme,LICENSE:'next official'};
   const baseline=signed({schema:'aieyra-os-baseline-v1',sequence:3,version:'1.0.2',
    files:Object.fromEntries(Object.entries(files).map(([name,v])=>[name,info(v)]))});
   const bytes=packages['next.zip']=zip({...files,'Config/official-baseline.json':baseline});
   current=signed({sequence:3,version:'1.0.2',sourceCommit:'b'.repeat(40),id:'snow.next',channel:'stable',
    publishedAt:new Date().toISOString(),artifacts:[{kind:'portable',name:'next.zip',...info(bytes)}]});
  }
  function switchLogin(){online=false;notify();online=true;notify();}
  const call=(action,params)=>app.call({action,...params});
  const merge=(digest,text)=>call('resolve_file',{review_digest:digest,path:'LICENSE',choice:'merged',text,reason:'local changes'});
  const apply=digest=>call('decide',{decision:'apply',candidate_digest:digest,reason:'explicit'});
  const receipt=()=>fs.writeFileSync(path.join(store,'transaction.json'),JSON.stringify({
   release:'snow.fixture',phase:mode==='commit'?'committed':'rolled_back',reason:'helper finished'}));
  async function validate(){
   const prepared=await call('prepare');assert.equal(prepared.phase,'prepared');
   const snapshot=state();app.close();snapshot.phase='validated';
   fs.writeFileSync(stateFile,JSON.stringify(snapshot));open();
   assert.equal(app.status().phase,'validated');
   return prepared.candidateDigest;
  }
  open();t.after(()=>app.close());
  if(mode==='multiple'){
   fs.writeFileSync(path.join(root,'README.md'),'personal');offerNext('new readme');
   const initial=await call('review',{release_id:'snow.next'});assert.equal(initial.conflicts,2);
   const first=await merge(initial.reviewDigest,'mine');assert.deepEqual(first.impact.conflicts,['README.md']);
   const second=digest=>call('resolve_file',{path:'README.md',choice:'local',reason:'keep edits',review_digest:digest});
   await assert.rejects(second(initial.reviewDigest),/核对修订已失效/);
   const both=await second(first.reviewDigest);assert.equal(both.conflicts,0);
   assert.notEqual(both.reviewDigest,first.reviewDigest);
   assert.equal((await call('review')).reviewDigest,both.reviewDigest);
   await assert.rejects(merge(first.reviewDigest,'stale'),/核对修订已失效/);
   const {candidatePath}=await call('prepare');
   assert.equal(fs.readFileSync(path.join(candidatePath,'LICENSE'),'utf8'),'mine');
   assert.equal(fs.readFileSync(path.join(candidatePath,'README.md'),'utf8'),'personal');
   assert.equal(fs.readFileSync(path.join(root,'LICENSE'),'utf8'),'local');return;
  }
  await call('check');
  if(mode==='available-target'){
   const target={release_id:'snow.fixture',review_digest:'',candidate_digest:''};
   await assert.rejects(call('decide',{decision:'defer',...target,review_digest:null}),{code:'update_changed'});
   assert.equal((await call('decide',{decision:'defer',...target})).phase,'deferred');return;
  }
  const a=await call('review',{release_id:'snow.fixture'});
  const active=await merge(a.reviewDigest,'mine');
  const old=await validate(),original=state().candidateFiles;
  function retained(){
   assert.equal(state().resolutions.LICENSE.text,'mine');
   assert.equal(fs.readFileSync(path.join(root,'LICENSE'),'utf8'),'local');
   assert.equal(fs.readFileSync(path.join(root,'config.json'),'utf8'),'private');
   for(const id of ['snow.fixture','snow.next'])assert(!fs.existsSync(path.join(store,id,'apply.json')));
  }
  if(mode.startsWith('interrupted-')||mode==='damaged-candidate'){
   if(mode==='damaged-candidate'){
    fs.writeFileSync(path.join(store,'snow.fixture','candidate','LICENSE'),'later edit');
    await assert.rejects(apply(old),/临时文件已变化/);
    assert.equal(app.status().phase,'reviewed');
   }else{
    await apply(old);
    // Simulate persisted state from a process that could not close cleanly.
    const snapshot=state();app.close();
    if(mode==='interrupted-handoff')snapshot.phase='handoff';
    fs.writeFileSync(stateFile,JSON.stringify(snapshot));open();
    assert.equal(app.status().phase,'prepared');
   }
   assert.equal(app.status().candidateDigest,'');retained();
   const fresh=await validate();
   assert.deepEqual(state().candidateFiles,original);assert.notEqual(fresh,old);
   await assert.rejects(apply(old));assert.equal((await apply(fresh)).phase,'waiting_idle');retained();return;
  }
  if(mode==='local-edit'||mode==='unrelated-edit'){
   const file=mode==='local-edit'?'LICENSE':'README.md';
   fs.writeFileSync(path.join(root,file),'personal');
   await assert.rejects(apply(old),/本地内容已变化/);app.close();open();
   const fresh=await call('review');assert.notEqual(fresh.reviewDigest,active.reviewDigest);
   await assert.rejects(merge(active.reviewDigest,'stale'),/核对修订已失效/);
   if(mode==='local-edit'){
    assert.equal(fresh.conflicts,1);assert(!state().resolutions.LICENSE);
    await assert.rejects(call('prepare'),/未解决冲突/);await merge(fresh.reviewDigest,'personal');
   }else{
    assert.equal(fresh.conflicts,0);retained();
   }
   const replacement=await validate();
   assert.equal(fs.readFileSync(path.join(root,file),'utf8'),'personal');
   assert.equal(fs.readFileSync(path.join(store,'snow.fixture','candidate',file),'utf8'),'personal');
   await assert.rejects(apply(old));assert.equal((await apply(replacement)).phase,'waiting_idle');return;
  }
  if(mode==='reverted-edit'){
   const changed=await merge(active.reviewDigest,'second draft');
   assert.equal(changed.phase,'reviewed');assert.equal(changed.candidateDigest,'');assert.equal(changed.evidence,null);
   assert.doesNotMatch(changed.reason,/已准备|检查通过/);
   await merge(changed.reviewDigest,'mine');
   const currentApproval=await validate();assert.deepEqual(state().candidateFiles,original);
   await assert.rejects(merge(active.reviewDigest,'stale'),/核对修订已失效/);
   await assert.rejects(apply(old));assert.notEqual(currentApproval,old);
   assert.equal((await apply(currentApproval)).phase,'waiting_idle');retained();return;
  }
  if(mode.endsWith('-target')){
   const target={release_id:a.release.id,review_digest:active.reviewDigest,candidate_digest:old};
   const decide=(decision,fields)=>call('decide',{decision,...target,...fields});
   if(mode==='switch-target'||mode==='rollback-target'){
    if(mode==='switch-target')switchLogin();
    else {receipt();assert.equal(app.status().phase,'rolled_back');await call('review');await validate();}
    app.close();open();
    await assert.rejects(decide('reject'),{code:'update_changed'});
    assert.equal(app.status().phase,'validated');
    assert.equal((await apply(app.status().candidateDigest)).phase,'waiting_idle');retained();return;
   }
   const decision=mode.split('-')[0];
   if(decision!=='apply')await apply(old);
   for(const fields of [{release_id:'snow.next'},{release_id:''},{review_digest:a.reviewDigest},{review_digest:''},
     ...(decision==='apply'?[]:[{candidate_digest:'stale'},{candidate_digest:''}])]){
    await assert.rejects(decide(decision,fields),{code:'update_changed'});
    assert.equal(app.status().phase,decision==='apply'?'validated':'waiting_idle');
    assert.equal(app.status().candidateDigest,old);
   }
   assert.equal((await decide(decision)).phase,{apply:'waiting_idle',defer:'deferred',reject:'rejected'}[decision]);
   retained();return;
  }
  if(mode==='queue'){
   offerNext();await call('check');
   assert.equal(app.status().nextRelease.id,'snow.next');
   assert.equal((await apply(old)).phase,'waiting_idle');retained();return;
  }
  if(mode.startsWith('during-')){
   let seen=false;
   const inventory=files.inventoryAsync;
   t.mock.method(files,'inventoryAsync',async(...args)=>{
    const result=await inventory(...args);
    if(!seen&&args[0]===root){seen=true;receipt();}
    return result;
   });
   await assert.rejects(mode==='during-prepare'?call('prepare'):mode==='during-resolve'?merge(active.reviewDigest,'late'):apply(old));
   assert(seen);assert.equal(app.status().phase,'rolled_back');retained();return;
  }
  if(mode==='while-approved'){
   await apply(old);
   await assert.rejects(merge(active.reviewDigest,'late'));await assert.rejects(call('prepare'));
   assert.equal(app.status().phase,'waiting_idle');retained();return;
  }
  if(mode==='legacy'){
   const snapshot=state();app.close();delete snapshot.reviewRound;delete snapshot.reviewBase;
   snapshot.candidateDigest=files.hash(JSON.stringify(original));
   fs.writeFileSync(stateFile,JSON.stringify(snapshot));open();
   assert.equal(app.status().phase,'prepared');
   await assert.rejects(apply(snapshot.candidateDigest));retained();
   assert.equal((await apply(await validate())).phase,'waiting_idle');return;
  }
  if(mode.startsWith('login-')){
   switchLogin();
   if(mode==='login-reopen'){app.close();open();}
   assert.equal(app.status().phase,'validated');
   await assert.rejects(mode==='login-resolve'?merge(active.reviewDigest,'late'):apply(old));
   retained();assert.equal((await apply(app.status().candidateDigest)).phase,'waiting_idle');return;
  }
  if(mode==='rollback'||mode==='commit')receipt();
  else await call('decide',{decision:mode==='defer'?'defer':'reject'});
  if(['rollback','commit','defer','reject'].includes(mode)){
   const phase=app.status().phase;
   assert.equal(app.status().reviewDigest,'');assert.equal(app.status().candidateDigest,'');
   await assert.rejects(merge(active.reviewDigest,'late'));await assert.rejects(call('prepare'));
   assert.equal(app.status().phase,phase);retained();return;
  }
  if(mode!=='same-release')offerNext();
  await call('check');
  const b=await call('review',{release_id:mode==='same-release'?'snow.fixture':'snow.next'});
  assert.equal(b.release.version,a.release.version);assert.notEqual(b.reviewDigest,a.reviewDigest);
  assert.notEqual(b.reviewDigest,active.reviewDigest);
  await assert.rejects(merge(active.reviewDigest,'late'));
  if(mode==='same-release')retained();
  await merge(b.reviewDigest,'mine');
  const currentApproval=await validate();
  if(mode==='new-release-reopen'){receipt();app.close();open();}
  assert.deepEqual(state().candidateFiles,original);
  assert.notEqual(currentApproval,old);
  await assert.rejects(apply(old));assert.equal(app.status().phase,'validated');retained();
  assert.equal((await apply(currentApproval)).phase,'waiting_idle');retained();
 }));
}

for(const boundary of ['login','defer-review','reject-review','available-login']){
 const available=boundary==='available-login';
 for(const action of available?['defer']:['quick','defer']){
  test('same clean review / '+boundary+' / delayed '+action+' requires a new click',t=>packageFixture(t,'direct',async({root,publicKey,release,packages})=>{
   const {createSettingsUpdates}=require('../host/settings-updates.cjs');
   const {setupUpdates}=await import('../../../Program/settings/updates.mjs');
   const file=path.join(root,'.aieyra-updates','state.json');
   const read=()=>JSON.parse(fs.readFileSync(file,'utf8'));
   let service,notify,online=true,task,approved=0;
   function open(){
    service=createManagedUpdates({root,publicKey,platform:'win32',signedIn:()=>online,
     subscribe:fn=>{notify=fn;return ()=>{};},fetchImpl:async url=>new Response(url.endsWith('/stable')?release:packages[path.basename(url)])});
   }
   open();t.after(()=>service.close());
   const original=await service.call({action:available?'check':'review'}),prior=read();
   assert.equal(original.conflicts,0);assert.equal(original.phase,available?'available':'reviewed');
   const calls=[];
   const api=createSettingsUpdates({home:()=>({session_id:'settings'}),onApproved:()=>approved++,updates:{
    status:()=>service.status(),withManualChecks:fn=>(task=service.withManualChecks(fn)),
    async call(p){
     calls.push(p.action);
     if(p.action!=='verify')return service.call(p);
     // No executable in this fixture. Use the same persisted validated
     // checkpoint as the review lifetime tests. All decisions run normally.
     const state=read();assert.equal(state.phase,'prepared');
     service.close();state.phase='validated';fs.writeFileSync(file,JSON.stringify(state));open();
     return service.status();
    }
   }});
   const el=()=>({append(){},replaceChildren(){},dataset:{}}),nodes=new Map();
   const doc={createElement:el,getElementById(id){if(!nodes.has(id))nodes.set(id,el());return nodes.get(id);}};
   let interrupt=true;
   const page=setupUpdates({settingsUpdates:async p=>{
    if(p.action===action&&interrupt){
     interrupt=false;
     if(available||boundary==='login'){online=false;notify();online=true;notify();}
     else{
      await service.call({action:'decide',decision:boundary.split('-')[0]});
      await service.call({action:'review'});
     }
     const now=read();
     assert.equal(now.phase,prior.phase);assert.equal(now.reviewDigest,prior.reviewDigest);
     if(!available)assert.notEqual(now.reviewRound,prior.reviewRound);
    }
    return api(p);
   }},doc);
   t.after(()=>page.close());
   page.visibility(true);await new Promise(r=>setImmediate(r));
   const button=doc.getElementById('update-'+action);
   const click=async()=>{assert(!button.hidden&&!button.disabled);await button.onclick();await task;};
   await click();
   assert.equal(interrupt,false);assert.equal(approved,0);
   assert.deepEqual(calls,[]);assert.equal(read().phase,prior.phase);
   assert(prior.reviewRound);assert.notEqual(read().reviewRound,prior.reviewRound);
   assert.match(doc.getElementById('release-message').textContent,/重新确认/);
   await assert.rejects(service.call({action:'decide',decision:'defer',review_round:prior.reviewRound}),{code:'update_changed'});
   await click();
   assert.equal(approved,Number(action==='quick'));
   assert.equal(calls.filter(op=>op==='decide').length,1);
   assert.equal(read().phase,action==='quick'?'waiting_idle':'deferred');
  }));
 }
}

test('managed-updates close() preserves handoff phase on clean exit while sign-out demotes and clears evidence',t=>packageFixture(t,'clean',async({root,packages,release,publicKey})=>{
 fs.writeFileSync(path.join(root,'Aieyra OS.exe'),'fixture only');
 const store=path.join(root,'.aieyra-updates'),stateFile=path.join(store,'state.json');
 const read=()=>JSON.parse(fs.readFileSync(stateFile,'utf8'));
 let online=true,notify;
 const open=()=>createManagedUpdates({root,publicKey,platform:'win32',signedIn:()=>online,
  subscribe:fn=>{notify=fn;return ()=>{};},
  fetchImpl:async url=>new Response(url.endsWith('/stable')?release:packages[path.basename(url)])});
 let app=open();
 t.after(()=>app.close());
 await app.call({action:'check'});
 await app.call({action:'review'});
 const prepared=await app.call({action:'prepare'});
 // Persist validated phase + sample verification evidence without launching an exe.
 const snap=read();app.close();snap.phase='validated';snap.evidence={ok:true,probe:'fixture'};
 fs.writeFileSync(stateFile,JSON.stringify(snap));
 app=open();
 await app.call({action:'decide',decision:'apply',candidate_digest:prepared.candidateDigest,reason:'explicit'});
 await app.call({action:'handoff',session_id:'fixture',config:path.join(root,'config.json'),workdir:root});
 assert.equal(read().phase,'handoff');

 // Clean exit after arming helper must NOT overwrite handoff with bogus logout reason.
 app.close();
 const afterExit=read();
 assert.equal(afterExit.phase,'handoff');
 assert.doesNotMatch(afterExit.reason||'',/登录状态改变/);

 // If helper never wrote transaction.json, next boot recovers interrupted handoff cleanly.
 app=open();
 assert.equal(app.status().phase,'prepared');
 assert.equal(app.status().evidence,null);
 assert.match(app.status().reason,/上次替换未完成/);

 // Counterexample: sign-out while running (!closed) DOES demote handoff and clear evidence.
 const prepared2=await app.call({action:'prepare'});
 const snap2=read();app.close();snap2.phase='validated';snap2.evidence={ok:true,probe:'fixture2'};
 fs.writeFileSync(stateFile,JSON.stringify(snap2));
 app=open();
 await app.call({action:'decide',decision:'apply',candidate_digest:prepared2.candidateDigest,reason:'explicit'});
 await app.call({action:'handoff',session_id:'fixture',config:path.join(root,'config.json'),workdir:root});
 online=false;notify();
 assert.equal(read().phase,'prepared');
 assert.equal(read().evidence,null);
 assert.match(read().reason,/登录状态改变/);
}));


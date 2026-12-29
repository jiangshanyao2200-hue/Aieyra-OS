// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: path; f; fs; OFFICIAL; createManagedUpdates; bounded; run
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/managed-updates.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const path=require('node:path'),crypto=require('node:crypto'),{spawn}=require('node:child_process');
const {StringDecoder}=require('node:string_decoder');
const f=require('./managed-update-files.cjs');
const fs=f.diskFS;
const OFFICIAL=require('../../../Contracts/official-services.json'),ORIGIN=OFFICIAL.updates;
// Use one selection rule for the initial byte estimate and the actual transfer.
// Deltas target an exact signed baseline, never a chain of intermediate releases.
function selectPackages(release,platform,arch,baseSequence){
 const candidates=release.artifacts.filter(a=>(!a.platform||a.platform===platform)&&(!a.arch||a.arch===arch));
 const fulls=candidates.filter(a=>a.kind==='portable');
 const full=fulls.find(a=>a.purpose==='full')||fulls.find(a=>a.name===`AieyraOS-${release.version}-windows-x64.zip`)||fulls[0];
 const delta=Number.isSafeInteger(baseSequence)&&baseSequence>0&&baseSequence<release.sequence
  ?candidates.filter(a=>a.kind==='delta'&&a.fromSequence===baseSequence&&(!full||a.size<full.size)).sort((a,b)=>a.size-b.size)[0]:null;
 return {delta,full};
}
function createManagedUpdates({root,fetchImpl=fetch,origin=ORIGIN,publicKey,notify=async()=>{},now=Date.now,signedIn=()=>false,subscribe=()=>()=>{},platform=process.platform,arch=process.arch,storePath}){
 root=path.resolve(root);const store=storePath||path.join(root,'.aieyra-updates'),stateFile=path.join(store,'state.json');
 const key=publicKey||f.read(f.plainPath(root,'Config/release.pub.pem'),65536).toString('utf8');
 let state;try{const parsed=JSON.parse(f.read(stateFile).toString());state=parsed&&typeof parsed==='object'&&!Array.isArray(parsed)?parsed:{schema:1,phase:'idle',sequence:0};}catch{state={schema:1,phase:'idle',sequence:0};}
 let operation=null,busy=false,closed=false,started=false,pendingCheck=false,eventController,operationController,pollTimer,eventTimer,lifecycle=0;
 let backgroundCheck=null,manualChecks=0;
 const inventoryCache=new Map();
 // If a prefix was truncated or rewritten during fetch, leave it alone.
 // Only an explicit retry against that same snapshot can start from zero.
 let changedPrefix;
 const requireLogin=()=>{if(closed)throw Error('更新服务已关闭');if(operationController?.signal.aborted)throw Error('更新操作已中断，请重新检查');if(!signedIn())throw Error('请先登录 Aieyra 后接收更新');};
 const requestSignal=timeout=>AbortSignal.any([AbortSignal.timeout(timeout),...(operationController?[operationController.signal]:[])]);
 const receiptFile=path.join(store,'transaction.json');
 const persist=()=>f.atomicJSON(stateFile,state);
 function lastOutcome(phase,reason){
  const {id,sequence,sourceCommit,version}=state.release;
  return {id,sequence,sourceCommit,version,phase,reason};
 }
 // The restarted UI can precede the helper's final receipt. Observe it again
 // before displaying state or deciding whether a newer release must queue.
 function refreshReceipt(){
  let receipt;try{receipt=JSON.parse(f.read(receiptFile));}catch{return;}
  if(!state.release?.id||!receipt||typeof receipt!=='object'||Array.isArray(receipt)||receipt.release!==state.release.id||!['committed','rolled_back'].includes(receipt.phase))return;
  const reason=typeof receipt.reason==='string'?receipt.reason:'',id=f.hash(JSON.stringify([receipt.release,receipt.phase,reason,receipt.at||'']));
  if(state.appliedReceipt===id)return;
  state.appliedReceipt=id;state.phase=receipt.phase;state.reason=reason;
  state.lastResult=lastOutcome(receipt.phase,reason);
  // transaction.json is already durable; subsequent actions persist this
  // observed identity so an old rollback cannot undo a deliberate retry.
 }
 refreshReceipt();
 // 重启后重新核对磁盘内容；临时事务不形成另一个运行版本。
 if(['waiting_idle','handoff'].includes(state.phase)){
  renewReview();
  state.phase='prepared';state.reason='上次替换未完成，需重新核对临时文件后继续更新';state.candidateDigest='';state.evidence=null;persist();
 }
 const editable=()=>['reviewed','needs_build','prepared','validated'].includes(state.phase);
 const activeReview=()=>editable()||state.phase==='waiting_idle'||state.phase==='handoff';
 // The same merged bytes may belong to two distinct releases. Approve only
 // the signed release under review, never the latest queued sequence.
 function approvalDigest(files){
  const {id,sequence,sourceCommit}=state.release;
  return f.hash(JSON.stringify(['approval-v2',id,sequence,sourceCommit,state.reviewDigest,state.reviewRound,files]));
 }
 function renewReview(){
  state.reviewRound=crypto.randomUUID();
  // File choices are a property of the local three-way review. Keep them,
  // but do not accept a late resolution from an earlier review or login.
  if(state.rows?.some(row=>row.choice==='conflict')){
   state.reviewDigest=f.hash(JSON.stringify([state.reviewBase||state.reviewDigest,state.reviewRound]));
  }
 }
 // Legacy content-only approvals cannot authorize a new handoff.
 if(editable()&&state.reviewDigest&&!state.reviewRound){
  renewReview();
  if(state.phase==='validated')state.phase='prepared';
  state.candidateDigest='';state.evidence=null;persist();
 }
 // The settings page offers a retry for conflict-free rollbacks. An expired
 // review with conflicts needs the explicit review action instead.
 function visibleReview(){
  if(!activeReview()&&state.rows?.some(row=>row.choice==='conflict'))return '';
  return state.reviewDigest||'';
 }
 // A pending offer already has a defer button, before a file comparison
 // exists. Bind that decision to its own round without showing a review.
 if(state.phase==='available'&&!state.reviewRound){renewReview();persist();}
 const decisionRound=()=>state.phase==='available'||visibleReview()?state.reviewRound||'':'';
 const impact=()=>{
  if(!state.reviewDigest||!state.rows)return null;
  const counts={config:0,extensions:0,source:0,compiled:0},conflicts=[];
  for(const row of state.rows){
   if(f.same(row.base,row.incoming)&&f.same(row.base,row.local))continue;
   const group=/^Config\//i.test(row.name)?'config':/^(?:Mods|Packages|Extensions)\//i.test(row.name)?'extensions':/\.(?:exe|dll|asar|pak|bin)$/i.test(row.name)?'compiled':'source';
   counts[group]++;
   if(row.choice==='conflict'&&!state.resolutions?.[row.name]&&conflicts.length<16)conflicts.push(row.name);
  }
  return {counts,conflicts};
 };
 function publication(release){
  if(!release)return null;
  const {id,version,sequence,sourceCommit}=release;
  if(platform!=='win32')return {id,version,sequence,sourceCommit};
  const {delta,full}=selectPackages(release,platform,arch,state.baseSequence);
  const download={kind:delta?'delta':full?'full':'unavailable',bytes:(delta||full)?.size??null,
   fullBytes:full?.size??null,baseSequence:state.baseSequence??null,requiresBaseline:!state.baseSequence};
  return {id,version,sequence,sourceCommit,download};
 }
 const status=()=>{refreshReceipt();return !signedIn()?({ok:true,phase:'login_required',release:null,notified:true,reason:'登录后接收更新'}):({ok:true,operation:operation?{...operation}:null,checkedAt:state.checkedAt||'',lastResult:state.lastResult||null,platform,arch,manual:platform!=='win32',downloadUrl:platform!=='win32'?OFFICIAL.download:'',phase:state.phase,impact:impact(),release:publication(state.release),nextRelease:publication(state.nextRelease?.release),notified:state.notified===state.release?.id,reason:state.reason||'',conflicts:state.rows?.filter(r=>r.choice==='conflict'&&!state.resolutions?.[r.name]).length||0,localChanges:state.rows?.filter(r=>!f.same(r.base,r.local)).length||0,reviewDigest:visibleReview(),reviewRound:decisionRound(),candidateDigest:activeReview()?state.candidateDigest||'':'',evidence:activeReview()?state.evidence||null:null});};
 function baseline(){
  let envelope;
  try{envelope=JSON.parse(f.read(path.join(root,'Config/official-baseline.json')).toString());}
  catch(error){
   if(error.code==='ENOENT')throw Object.assign(Error('当前安装缺少官方文件清单，无法核对本地修改'),{code:'update_baseline_missing'});
   if(error instanceof SyntaxError)throw Error('当前安装的官方文件清单不完整，请先核对本机版本');
   throw error;
  }
  return f.verifySigned(envelope,key,'baseline');
 }
 function notifyPending(){if(!closed&&signedIn()&&state.release&&state.phase==='available'&&state.notified!==state.release.id){const release=state.release,epoch=lifecycle;return Promise.resolve().then(()=>{if(!closed&&signedIn()&&epoch===lifecycle)return notify(release);}).then(ok=>{if(ok&&!closed&&signedIn()&&epoch===lifecycle&&state.release===release&&state.phase==='available'){state.notified=release.id;persist();}}).catch(()=>{});}return Promise.resolve();}
 async function json(url){const r=await fetchImpl(url,{redirect:'error',credentials:'omit',signal:requestSignal(20000)});if(!r.ok){await r.body?.cancel?.().catch?.(()=>{});throw Error('云服务暂时不可用（'+r.status+'）');}const bytes=await bounded(r,6*1024*1024);requireLogin();return JSON.parse(bytes);}
 async function check(){
  requireLogin();refreshReceipt();
  const envelope=await json(origin+'/api/v1/releases/stable'),release=f.verifySigned(envelope,key,'release');
  let installed=0,baseSequence=null;
  try{baseSequence=installed=baseline().sequence;}
  catch{try{installed=JSON.parse(f.read(f.plainPath(root,'Config/release.json'),65536).toString('utf8')).sequence||0;}catch{}}
  requireLogin();refreshReceipt();
  if(release.sequence<Math.max(installed,state.sequence||0))throw Error('拒绝旧序列版本');
  for(const saved of [state,state.nextRelease]){
   const previous=saved?.release;
   if(previous&&(previous.sequence===release.sequence||previous.id===release.id)&&saved.envelope?.payload!==envelope.payload)throw Error('发布标识内容发生变化');
  }
  // A separate installation can satisfy a pending offer. Only a signed
  // baseline retires it. A helper still settling its receipt retains ownership.
  if(baseSequence&&state.release&&state.release.sequence<=baseSequence&&state.phase!=='handoff'
    &&!(state.phase==='committed'&&state.release.sequence===baseSequence)&&!recoveryPending()){
   state={schema:1,phase:'idle',sequence:Math.max(state.sequence||0,baseSequence),lastResult:state.lastResult};
  }
  if(release.sequence>installed&&state.release?.id!==release.id){
   // A notification cannot replace an in-progress review, its resolutions or
   // the exact bytes already approved for handoff. Keep only the newest next
   // release; it becomes current after this transaction is completed/deferred.
   if(state.release&&['reviewed','needs_build','prepared','validated','waiting_idle','handoff'].includes(state.phase)){
    state.nextRelease={release,envelope};state.sequence=release.sequence;
   }else {const lastResult=state.release&&['committed','rolled_back','deferred','rejected'].includes(state.phase)?lastOutcome(state.phase,state.reason||''):state.lastResult;state={schema:1,phase:'available',reviewRound:crypto.randomUUID(),sequence:release.sequence,release,envelope,lastResult,reason:platform==='win32'?'发现新版，可在设置中请 Sera 核对':'发现新版，请从官网下载与此 Mac 匹配的应用包；保留用户配置与历史'};}
  }
  state.baseSequence=baseSequence;
  if(state.phase==='deferred'&&now()>=(state.reconsiderAt||0)){state.phase='available';renewReview();state.notified='';state.reason='暂缓期已到，可重新核对';persist();}
  state.checkedAt=new Date(now()).toISOString();persist();await notifyPending();requireLogin();return status();
 }
 async function download(artifact,dest){
  if(!artifact||!/^[a-zA-Z0-9._-]{1,180}$/.test(artifact.name)||!/^[a-f0-9]{64}$/.test(artifact.sha256)||!Number.isSafeInteger(artifact.size)||artifact.size<1||artifact.size>2**31)throw Error('下载清单无效');
  // Hash existing bytes in bounded chunks so a large archive does not hold
  // the host event loop or prevent a sign-out from interrupting review.
  async function matches(file){
   const pre=fs.lstatSync(file,{bigint:true});
   if(!pre.isFile()||pre.isSymbolicLink()||pre.nlink!==1n||pre.size!==BigInt(artifact.size))return false;
   const flags=fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0);
   const fd=fs.openSync(file,flags);
   let stream=null;
   try{
    const fst=fs.fstatSync(fd,{bigint:true});
    if(!fst.isFile()||fst.nlink!==1n||fst.size!==BigInt(artifact.size)||f.fileIdentity(pre)!==f.fileIdentity(fst))return false;
    stream=fs.createReadStream(file,{fd,autoClose:true,highWaterMark:1024*1024});
    const hash=crypto.createHash('sha256');
    let total=0;
    for await(const chunk of stream){
     requireLogin();
     total+=chunk.length;
     if(total>artifact.size)return false;
     hash.update(chunk);
    }
    requireLogin();
    return total===artifact.size&&hash.digest('hex')===artifact.sha256;
   }finally{
    if(!stream){try{fs.closeSync(fd);}catch{}}
   }
  }
  // A running download can lose ownership of either path. Check both at
  // publication, including a target that was absent or reclaimed earlier.
  const temp=dest+'.part',stat=(file=temp)=>fs.lstatSync(file,{throwIfNoEntry:false,bigint:true});
  const single=entry=>entry?.isFile()&&entry.nlink===1n;
  const unchanged=(a,b)=>single(a)&&single(b)&&f.fileIdentity(a)===f.fileIdentity(b);
  const covers=(entry,error)=>single(entry)&&error.code==='update_space'&&
   Number.isSafeInteger(error.shortfall)&&error.shortfall>0&&entry.size>=BigInt(error.shortfall);
  let cached=stat(dest),partial=stat(),bytes=Number(partial?.size??0n);
  const checkCache=()=>{
   const current=stat(dest);
   if(cached ? !unchanged(cached,current) : current)throw Error('更新缓存已变化，请重新核对');
  };
  if(cached){
   if(!single(cached))throw Error('更新缓存不可用');
   const valid=cached.size===BigInt(artifact.size)&&await matches(dest);
   checkCache();
   if(valid){
    // Defer inspecting a leftover file until extraction actually runs out
    // of space. Preserve valid duplicates and resumable prefixes.
    if(bytes<artifact.size||!single(partial))return;
    return async error=>{
     if(!covers(partial,error)||!unchanged(partial,stat()))throw error;
     if(bytes===artifact.size&&await matches(temp))throw error;
     requireLogin();checkCache();
     if(!unchanged(partial,stat()))throw Error('更新临时文件已变化');
     fs.unlinkSync(temp);
    };
   }
  }
  // Never trust a prefix until the entire ZIP verifies.
  let owner=partial,writing=false;
  // A late response belongs to this file only. Another process may have
  // replaced it during fetch or while the cached bytes were being hashed.
  const ours=entry=>owner&&entry?.isFile()&&entry.nlink===1n&&entry.dev===owner.dev&&entry.ino===owner.ino;
  const discard=()=>{
   const current=stat();
   // Leave a concurrently advanced download for the next explicit review.
   if(!ours(current))return;
   if(!writing&&!unchanged(owner,current)){
    if(current.size<=owner.size)changedPrefix={temp,entry:current};
    return;
   }
   fs.rmSync(temp,{force:true});
  };
  const publish=()=>{
   const current=stat();
   if(!unchanged(owner,current)||current.size!==BigInt(artifact.size))throw Error('更新临时文件已变化');
   requireLogin();checkCache();
   fs.renameSync(temp,dest);
  };
  if(partial&&!ours(partial))throw Error('更新临时文件不可用');
  // Recheck the file after asynchronous hashing, for both reuse and removal.
  // An invalid or oversized cache must give up its space before a fresh fetch.
  if(bytes>=artifact.size){
   const valid=bytes===artifact.size&&await matches(temp);
   const current=stat();
   if(!unchanged(partial,current))throw Error('更新临时文件已变化');
   if(valid){publish();return;}
   fs.unlinkSync(temp);owner=partial=undefined;bytes=0;
  }
  const restart=changedPrefix?.temp===temp&&unchanged(changedPrefix.entry,partial);
  const offset=restart?0:bytes,tag='"'+artifact.sha256+'"';
  const reserve=()=>f.requireSpace(path.dirname(dest),artifact.size-bytes);
  try{reserve();}catch(error){
   // Keep the old cache unless its verified invalid bytes can cover the
   // shortfall. Sparse files may free less than their size, so check again.
   if(!covers(cached,error))throw error;
   requireLogin();checkCache();
   if(partial ? !unchanged(partial,stat()) : stat())throw Error('更新临时文件已变化');
   fs.unlinkSync(dest);cached=undefined;reserve();
  }
  const headers=offset?{range:'bytes='+offset+'-','if-range':tag}:undefined;
  const response=await fetchImpl(origin+'/downloads/'+artifact.name,{headers,redirect:'error',credentials:'omit',signal:requestSignal(20*60*1000)});requireLogin();
  if(!response.ok){
   await response.body?.cancel?.();
   if(offset&&response.status===416)discard();
   throw Object.assign(Error('下载未成功（'+response.status+'）'),{code:'update_download',status:response.status});
  }
  // A server that ignores Range sends a complete body. Start from byte zero.
  const append=response.status===206;
  // Byte offsets refer to the signed archive on disk. An encoded response
  // can have a different length after the HTTP client decodes it.
  const header=name=>response.headers?.get?.(name);
  const encoding=header('content-encoding');
  const byteExact=encoding==null||encoding.toLowerCase()==='identity';
  const sameArchive=byteExact&&header('etag')===tag;
  if(append&&(!offset||!sameArchive||
    header('content-range')!=='bytes '+offset+'-'+(artifact.size-1)+'/'+artifact.size||
    header('content-length')!==String(artifact.size-offset))){
   await response.body?.cancel?.();
   if(offset)discard();
   throw Error('续传范围与更新清单不符，请重新下载');
  }
  // Keep an interrupted initial transfer only if this server can resume it.
  const resumableStart=!offset&&response.status===200&&sameArchive&&
   header('accept-ranges')?.toLowerCase()==='bytes'&&header('content-length')===String(artifact.size)&&
   header('content-range')==null;
  let size=append?offset:0,keepOnDisconnect=false;
  if(operation)Object.assign(operation,{received:size,total:artifact.size});
  const digest=append?null:crypto.createHash('sha256');
  try{
   // Open without truncation or symlink following. Check the actual handle before writing,
   // even for a server falling back to 200 or a new download starting from zero.
   const openFlags=partial
    ?(fs.constants.O_RDWR|(fs.constants.O_NOFOLLOW||0))
    :(fs.constants.O_WRONLY|fs.constants.O_CREAT|fs.constants.O_EXCL|(fs.constants.O_NOFOLLOW||0));
   const fd=fs.openSync(temp,openFlags,0o600);
   try{
    const opened=fs.fstatSync(fd,{bigint:true});
    if(!partial)owner=opened;
    if(!unchanged(owner,opened))throw Error('更新临时文件已变化');
    writing=true;
    if(!append&&bytes)fs.ftruncateSync(fd,0);
    // Keep a partial file only while awaiting the next chunk. An initial
    // response must have written data. Never keep a failed write or cancellation.
    keepOnDisconnect=append;
    for await(const chunk of response.body){
     keepOnDisconnect=false;
     size+=chunk.length;if(operation)operation.received=size;
     if(size>artifact.size)throw Error('下载超过签名大小');
     if(fs.writeSync(fd,chunk,0,chunk.length,size-chunk.length)!==chunk.length)throw Error('更新包写入不完整');
     digest?.update(chunk);
     keepOnDisconnect=append||(resumableStart&&size>0);
    }
    keepOnDisconnect=false;
    fs.fsyncSync(fd);
   }finally{fs.closeSync(fd);}
   requireLogin();
   // Windows can finalize write timestamps when the handle closes.
   const written=stat();
   if(!ours(written)||written.size!==BigInt(size)){
    writing=false;
    throw Error('更新临时文件已变化');
   }
   owner=written;writing=false;
   if(size!==artifact.size||!(append?await matches(temp):digest.digest('hex')===artifact.sha256))throw Error('下载摘要不一致');
  }catch(error){
   try{await response.body?.cancel?.();}catch{}
   // Still untrusted. The next explicit review rechecks the signed package
   // and must verify the entire archive before use, even after the last byte.
   if(!keepOnDisconnect||closed||operationController?.signal.aborted||!signedIn())discard();
   throw error;
  }
  // A transient rename failure should not turn verified bytes into a new
  // download. The next explicit review must still verify the entire file.
  publish();
 }
 function paths(){if(!state.release)throw Error('尚无待核对版本');const dir=path.join(store,state.release.id);return {dir,incoming:path.join(dir,state.transfer?.kind==='delta'?'incoming-delta':'incoming'),candidate:path.join(dir,'candidate')};}
 async function inventory(dir,names,{fresh=false}={}){
  if(inventoryCache.size>20000)inventoryCache.clear();
  const files=await f.inventoryAsync(dir,names,{cache:inventoryCache,fresh,signal:operationController?.signal});
  requireLogin();return files;
 }
 function localInventory(base,incoming){return inventory(root,[...Object.keys(base.files),...Object.keys(incoming.files),...f.sourceNames(root)]);}
 function requireReview(){if(!state.reviewDigest||!state.rows)throw Error('请先 review 核对三方变化');}
 // Retire the approval, not the user's files. A changed installation needs
 // another three-way review. Staging damage keeps the reviewed choices.
 function invalidateCandidate(reason,local=false){
  state.phase=local?'available':'reviewed';
  state.reason=reason;state.candidateDigest='';state.evidence=null;
  delete state.candidateFiles;
  if(local){state.reviewDigest='';delete state.rows;}
  else renewReview(); // Rebuilding identical bytes must not revive withdrawn approval.
  persist();
 }
 function ensureReview(edit=false){
  requireLogin();refreshReceipt();
  if(!(edit?editable():activeReview()))throw Error('更新状态已变化，请重新核对');
 }
 async function verifyLocal(){
  ensureReview();
  requireReview();const {incoming}=paths(),base=baseline();
  if(base.sequence>=state.release.sequence)throw Error('此版本或更新版本已安装，请重新核对');
  let next;
  try{next=f.verifySigned(JSON.parse(f.read(path.join(incoming,'Config/official-baseline.json')).toString()),key,'baseline');}
  catch(error){
   if(['prepared','validated','waiting_idle'].includes(state.phase))invalidateCandidate('暂存基线不可用，请重新核对更新');
   throw error;
  }
  const current=await localInventory(base,next);ensureReview();
  if(f.hash(JSON.stringify(current))!==state.localDigest){
   const reason='本地内容已变化，需要重新核对';
   invalidateCandidate(reason,true);throw Error(reason);
  }
  return {base,next,current};
 }
 async function approvedInventory(){
  try{
   const files=await candidateInventory();
   ensureReview();
   if(approvalDigest(files)!==state.candidateDigest)throw Error('临时文件已变化，请重新验证');
   return files;
  }catch(error){
   ensureReview();
   invalidateCandidate('临时文件已变化或无法读取，请重新准备和验证');
   throw error;
  }
 }
 const reviewStatus=()=>({...status(),transfer:state.transfer||null,files:(state.rows||[]).map(r=>({path:r.name,choice:r.choice,localChanged:!f.same(r.base,r.local),incomingChanged:!f.same(r.base,r.incoming)}))});
 async function receive(artifact,base,dir,kind,{recheck=false}={}){
  const delta=kind==='delta',incoming=path.join(dir,delta?'incoming-delta':'incoming');
  const archive=path.join(dir,delta?'delta.zip':'download.zip'),marker=path.join(dir,delta?'extracted-delta.json':'extracted.json');
  let reclaim=recheck?undefined:await download(artifact,archive);
  async function inspect(extracted){
   if(extracted?.sha256!==artifact.sha256)throw Error('解压记录不匹配');
   const envelope=JSON.parse(f.read(path.join(incoming,'Config/official-baseline.json')).toString()),next=f.verifySigned(envelope,key,'baseline');
   if(next.sequence!==state.release.sequence||next.version!==state.release.version)throw Error('包与发布清单不匹配');
   const names=Object.keys(next.files),delivered=delta?names.filter(n=>!f.same(base.files[n],next.files[n])):names;
   const expected=new Set([...delivered,'Config/official-baseline.json']);
   if(!Array.isArray(extracted.names)||extracted.names.length!==expected.size||!extracted.names.every(n=>expected.delete(n)))throw Error('包含未签名文件或缺少签名文件');
   const incomingFiles=await inventory(incoming,delivered,{fresh:!recheck});
   if(!delivered.every(n=>f.same(next.files[n],incomingFiles[n])))return null;
   return {next,names,incomingFiles};
  }
  // An interrupted cleanup can leave the marker without its files. Rebuild
  // once from the verified ZIP, never by silently changing the release.
  let staged;
  if(fs.existsSync(marker)){
   try{staged=await inspect(JSON.parse(f.read(marker)));}
   catch(error){if(error.code!=='ENOENT'&&!(error instanceof SyntaxError))throw error;}
  }
  if(!staged){
   requireLogin();
   fs.mkdirSync(dir,{recursive:true});
   if(recheck)reclaim=await download(artifact,archive);
   requireLogin();
   if(fs.existsSync(incoming)){if(fs.lstatSync(incoming).isSymbolicLink())throw Error('候选目录不能是链接');fs.rmSync(incoming,{recursive:true});}
   const extract=()=>require('./managed-update-archive.cjs').extractArchive(archive,incoming);
   let names;
   try{names=await extract();}
   catch(error){
    if(!reclaim||error.code!=='update_space')throw error;
    await reclaim(error);
    // Check the actual free space again, once, before writing any entries.
    names=await extract();
   }
   requireLogin();
   const extracted={names,sha256:artifact.sha256};
   staged=await inspect(extracted);
   if(!staged)throw Error('候选包文件校验失败');
   f.atomicJSON(marker,extracted);
  }
  if(recheck)return;
  const {next,names,incomingFiles}=staged;
  const local=await localInventory(base,next);
  if(delta&&names.some(n=>!Object.hasOwn(incomingFiles,n)&&!f.same(next.files[n],local[n])))return null;
  state.transfer={kind,bytes:artifact.size,sparse:delta};
  return {next,local};
 }
 // Reuse only the choice for the same signed release, baseline and three
 // inputs at this path. A change elsewhere still retires the whole approval.
 function resolutionDigest(row,baseSequence){
  return f.hash(JSON.stringify([state.release.id,state.release.sequence,baseSequence,row]));
 }
 async function review(expected=state.release?.id){
  await check();
  if(expected&&state.release?.id!==expected)throw Object.assign(Error('待更新版本已变化，请重新查看发布内容'),{code:'update_changed'});
  if(state.reviewDigest&&['reviewed','needs_build','prepared','validated','waiting_idle','handoff'].includes(state.phase)){
   // Repair only the already selected package. A queued release cannot
   // replace an active review or clear decisions the user has already made.
   if(state.transfer&&['reviewed','needs_build','prepared'].includes(state.phase)){
    const pinned=f.verifySigned(state.envelope,key,'release'),base=baseline(),kind=state.transfer.kind;
    const packages=selectPackages(pinned,platform,arch,base.sequence);
    const artifact=kind==='delta'?packages.delta:kind==='full'?packages.full:null;
    if(!artifact||pinned.id!==state.release.id||pinned.sequence!==state.release.sequence)throw Error('原核对版本或基线已变化，请重新核对');
    await receive(artifact,base,paths().dir,kind,{recheck:true});
   }
   await verifyLocal();return reviewStatus();
  }
  const base=baseline();if(!state.release||state.release.sequence<=base.sequence)return status();
  const receipt=state.appliedReceipt,{dir}=paths();fs.mkdirSync(dir,{recursive:true});
  const {delta,full}=selectPackages(state.release,platform,arch,base.sequence);
  let received;
  if(delta){
   try{received=await receive(delta,base,dir,'delta');}
   catch(error){
    // Old deltas may expire first. Never reinterpret a bad signature, digest,
    // authentication failure or an interrupted connection as an expired delta.
    if(!full||error.code!=='update_download'||![404,410].includes(error.status))throw error;
   }
  }
  if(!received){
   if(!full)throw Error('缺少匹配当前平台和基线的完整包，请重新检查发布版本');
   requireLogin();received=await receive(full,base,dir,'full');
  }
  requireLogin();refreshReceipt();
  if(state.appliedReceipt!==receipt)throw Error('更新状态已变化，请重新核对');
  const {next,local}=received,rows=f.compare(base.files,local,next.files);
  const localDigest=f.hash(JSON.stringify(local));
  const reviewBase=f.hash(JSON.stringify({id:state.release.id,base:base.sequence,next:next.sequence,local:localDigest,rows}));
  if(state.reviewBase!==reviewBase){
   const previous=state.resolutions;
   state.resolutions={};
   if(previous)for(const row of rows){
    const saved=previous[row.name];
    if(row.choice==='conflict'&&saved?.inputDigest&&saved.inputDigest===resolutionDigest(row,base.sequence))state.resolutions[row.name]=saved;
   }
  }
  Object.assign(state,{rows,localDigest,reviewBase,reviewDigest:reviewBase});
  renewReview();
  state.phase='reviewed';state.reason='三方变化已核对';state.candidateDigest='';state.evidence=null;
  persist();return reviewStatus();
 }
 const incomingRoot=row=>state.transfer?.sparse&&f.same(row.base,row.incoming)?root:paths().incoming;
 async function readFile(p){requireReview();const row=state.rows.find(r=>r.name===p.path);if(!row)throw Error('不在核对清单');const side=p.side||'local';if(!['base','local','incoming'].includes(side))throw Error('读取支持 base/local/incoming');if(!row[side])return {ok:true,path:row.name,side,deleted:true};if(side==='base'){const base=baseline(),text=base.texts?.[row.name];if(typeof text!=='string'||f.hash(Buffer.from(text))!==row.base.sha256)throw Error('旧版基线未附带此文本，请延期并保留本地文件');return {ok:true,path:row.name,side,sha256:row.base.sha256,text};}const dir=side==='local'?root:incomingRoot(row);const bytes=f.read(f.plainPath(dir,row.name),1024*1024);if(f.hash(bytes)!==row[side].sha256)throw Error('核对文件已变化，请重新核对');if(bytes.includes(0))throw Error('二进制文件不能作为文本合并');return {ok:true,path:row.name,side,sha256:row[side].sha256,text:bytes.toString('utf8')};}
 async function resolve(p){
  const check=()=>{
   ensureReview(true);
   if(!p.review_digest||p.review_digest!==state.reviewDigest)throw Error('核对修订已失效');
  };
  check();const {base}=await verifyLocal();check();
  const row=state.rows.find(r=>r.name===p.path);if(!row||row.choice!=='conflict')throw Error('路径不是待解决冲突');if(!['local','incoming','merged','delete'].includes(p.choice)||typeof p.reason!=='string'||!p.reason.trim())throw Error('需要选择与合并理由');const resolution={choice:p.choice,reason:p.reason.slice(0,2000)};if(p.choice==='merged'){if(typeof p.text!=='string'||Buffer.byteLength(p.text)>1024*1024||p.text.includes('\0'))throw Error('合并内容无效');resolution.text=p.text;}
  // Each saved choice advances the review, including a return to earlier
  // text. Other files keep their choices, but old edits and approvals expire.
  resolution.inputDigest=resolutionDigest(row,base.sequence);
  state.resolutions[row.name]=resolution;
  invalidateCandidate('已保存合并选择，完成核对后请重新准备候选');
  return status();
 }
 async function prepare(){
  ensureReview(true);const {next}=await verifyLocal();ensureReview(true);if(status().conflicts)throw Error('仍有未解决冲突');const {candidate,incoming}=paths();
  const incomingBaseline=f.plainPath(incoming,'Config/official-baseline.json');
  const baselineStat=fs.lstatSync(incomingBaseline,{bigint:true});
  if(!baselineStat.isFile()||baselineStat.isSymbolicLink()||baselineStat.nlink!==1n)throw Error('候选官方基线无效');
  let preparedBytes=Number(baselineStat.size);
  for(const row of state.rows){const resolved=state.resolutions[row.name],choice=resolved?.choice||row.choice;preparedBytes+=choice==='delete'?0:choice==='merged'?Buffer.byteLength(resolved.text):(choice==='local'?row.local:row.incoming)?.size||0;}
  f.requireSpace(path.dirname(candidate),preparedBytes);
  if(fs.existsSync(candidate)){if(fs.lstatSync(candidate).isSymbolicLink())throw Error('候选目录不能是链接');await fs.promises.rm(candidate,{recursive:true});}
  await fs.promises.mkdir(candidate,{recursive:true});
  const expected={},directories=new Set([candidate]);
  for(const row of state.rows){const resolved=state.resolutions[row.name],choice=resolved?.choice||row.choice;
   requireLogin();
   if(choice==='delete'||choice!=='merged'&&!(choice==='local'?row.local:row.incoming))continue;
   const dest=path.join(candidate,...row.name.split('/')),parent=path.dirname(dest);
   if(!directories.has(parent)){await fs.promises.mkdir(parent,{recursive:true});directories.add(parent);}
   if(choice==='merged'){
    await fs.promises.writeFile(dest,resolved.text,{flag:'wx'});
    expected[row.name]={sha256:f.hash(resolved.text),size:Buffer.byteLength(resolved.text)};
   }else{
    await fs.promises.copyFile(f.plainPath(choice==='local'?root:incomingRoot(row),row.name),dest,fs.constants.COPYFILE_EXCL);
    expected[row.name]=choice==='local'?row.local:row.incoming;
   }
  }
  await fs.promises.mkdir(path.join(candidate,'Config'),{recursive:true});
  const baselineBytes=f.read(incomingBaseline,8*1024*1024);
  const candidateBaseline=f.plainPath(candidate,'Config/official-baseline.json',true);
  const bHandle=await fs.promises.open(candidateBaseline,'wx',0o600);
  try{await bHandle.writeFile(baselineBytes);await bHandle.sync();}finally{await bHandle.close();}
  await verifyLocal();
  const files=await candidateInventory({fresh:true});
  if(Object.keys(expected).length!==Object.keys(files).length||Object.keys(expected).some(n=>!f.same(expected[n],files[n])))throw Error('准备期间候选文件已变化');
  const checks=[];const changed=state.rows.filter(r=>r.choice!=='local'||state.resolutions[r.name]);
  for(const row of changed){if(/\.(cjs|mjs|js)$/.test(row.name)&&fs.existsSync(path.join(candidate,row.name))){const result=await run(process.execPath,['--check',path.join(candidate,row.name)],{ELECTRON_RUN_AS_NODE:'1'},operationController.signal);requireLogin();checks.push({path:row.name,exitCode:result.code});if(result.code!==0)throw Error('候选语法检查失败：'+row.name);}}
  const localGo=state.rows.some(r=>{if(!/\.(go|mod|sum|work)$/.test(r.name))return false;const choice=state.resolutions[r.name]?.choice||r.choice;return choice==='merged'||choice==='local'&&!f.same(r.local,r.incoming)||choice==='delete'&&!!r.incoming;});
  if(localGo){
   const optionalLaunchers=['Aieyra CLI.exe','Aieyra Link.exe','Aieyra Browser.exe'];
   const requiredArtifacts=['Aieyra OS.exe',...optionalLaunchers.filter(name=>Object.hasOwn(next.files,name))];
   const requiredBuild=requiredArtifacts.length===1
    ? 'cd Core && go build -trimpath -ldflags="-H windowsgui -X github.com/aieyra/aieyra-os/CORE/host.Version='+state.release.version+'" -o "../Aieyra OS.exe" ./cmd/aieyra-os'
    : 'powershell -NoProfile -ExecutionPolicy Bypass -File ./Core/build.ps1 -Version '+state.release.version;
   ensureReview(true);state.phase='needs_build';
   state.reason='保留了本地原生源码，请在候选目录编译后验证更新事务';
   state.candidatePath=candidate;
   persist();
   return {...status(),candidatePath:candidate,requiredBuild,requiredArtifacts,checks};
  }
  if(checks.length){
   await verifyLocal();
   if(f.hash(JSON.stringify(await candidateInventory()))!==f.hash(JSON.stringify(files)))throw Error('候选文件在语法检查期间发生变化');
  }
  finishPrepare(files,checks,next);
  return {...status(),candidatePath:candidate};
 }
 function candidateInventory(options){const {candidate,incoming}=paths();if(f.fileHash(f.plainPath(candidate,'Config/official-baseline.json'))!==f.fileHash(f.plainPath(incoming,'Config/official-baseline.json')))throw Error('候选官方基线发生变化');return inventory(candidate,[...state.rows.map(r=>r.name),...f.sourceNames(candidate)],options);}
 function finishPrepare(files,checks,next){ensureReview(true);f.validateFiles(files);state.candidateFiles=files;state.candidateDigest=approvalDigest(files);state.phase='prepared';state.evidence={syntax:checks,baseline:next.sequence,at:new Date(now()).toISOString()};state.reason='候选已准备，需要实际验证';persist();}
 async function verifyCandidate(){
  ensureReview(true);const {next}=await verifyLocal(),{candidate}=paths();if(!fs.existsSync(candidate))throw Error('候选不存在');
  if(!['prepared','needs_build','validated'].includes(state.phase))throw Error('请先准备候选');
  const files=await candidateInventory({fresh:true}),digest=f.hash(JSON.stringify(files));
  if(state.phase!=='needs_build'&&(!state.candidateFiles||digest!==f.hash(JSON.stringify(state.candidateFiles))))throw Error('临时文件已变化，请重新准备和验证');
  const executable=path.join(candidate,'Aieyra OS.exe');const ver=await run(executable,['-version'],{},operationController.signal);requireLogin();if(ver.code!==0||ver.output.trim()!==`Aieyra OS ${state.release.version}`)throw Error('候选程序版本验证失败');
  const health=await run(executable,['-update-probe',candidate],{AIEYRA_ROOT:candidate},operationController.signal);requireLogin();if(health.code!==0)throw Error('候选本地运行验证失败：'+health.output.slice(0,600));
  await verifyLocal();
  if(f.hash(JSON.stringify(await candidateInventory({fresh:true})))!==digest)throw Error('候选文件在启动验证期间发生变化');
  const checks=state.evidence?.syntax||[];finishPrepare(files,checks,next);state.evidence.health={exitCode:health.code,output:health.output.trim()};state.evidence.version={exitCode:ver.code,output:ver.output.trim()};state.phase='validated';state.reason='临时文件的版本与启动检查通过，可在空闲时替换当前安装';persist();return status();
 }
 // This installation's previous helper can still need its original plan.
 // A late marker cancels automatic handoff until the user approves again.
 function recoveryPending(){return !!fs.lstatSync(path.join(store,'pending.json'),{throwIfNoEntry:false});}
 function requireSettledUpdate(){
  if(!recoveryPending())return;
  const reason='上次更新还需恢复，完成恢复后请重新确认更新';
  if(state.phase==='waiting_idle'){state.phase='validated';state.reason=reason;persist();}
  throw Object.assign(Error(reason),{code:'update_pending'});
 }
 async function decide(p){
  if(!['defer','reject','apply'].includes(p.decision))throw Error('需要明确更新操作');
  const checkTarget=()=>{
   requireLogin();refreshReceipt();
   // Older callers omit optional fields. An explicit empty digest means
   // the caller saw no review or candidate and must not retire a later one.
   if(Object.hasOwn(p,'release_id')&&p.release_id!==state.release?.id||
      Object.hasOwn(p,'review_digest')&&p.review_digest!==visibleReview()||
      Object.hasOwn(p,'review_round')&&p.review_round!==decisionRound()||
      p.decision!=='apply'&&Object.hasOwn(p,'candidate_digest')&&p.candidate_digest!==(activeReview()?state.candidateDigest||'':''))
    throw Object.assign(Error('待更新版本或核对结果已变化，请重新确认'),{code:'update_changed'});
  };
  if(p.decision==='apply'){
   const check=()=>{
    checkTarget();
    if(state.phase!=='validated'||!state.reviewRound||!state.candidateDigest||p.candidate_digest!==state.candidateDigest)throw Error('需要当前已验证的文件摘要');
   };
   check();await verifyLocal();check();
   await approvedInventory();check();
   requireSettledUpdate();state.phase='waiting_idle';if(typeof p.evidence==='string'&&p.evidence.trim())state.evidence.functional=p.evidence.slice(0,6000);
  }else{
   checkTarget();
   if(!editable()&&!['available','waiting_idle'].includes(state.phase))throw Error('更新状态已变化，请重新核对');
   state.phase=p.decision==='defer'?'deferred':'rejected';state.reconsiderAt=now()+24*3600000;state.candidateDigest='';}state.reason=typeof p.reason==='string'?p.reason.slice(0,2000):({apply:'等待空闲后替换当前安装',defer:'本次暂缓更新',reject:'本次不采用此更新'})[p.decision];persist();return status();}
 async function handoff(p){
  if(state.phase!=='waiting_idle'||!p.session_id)throw Error('尚未授权交接');
  try{return await publishHandoff(p);}
  catch(error){
   // A failed handoff must not freeze the workspace on every idle poll.
   if(state.phase==='waiting_idle'){
    state.phase='validated';state.reason='交接没有完成，请重新确认更新';persist();
   }
   throw error;
  }
 }
 async function publishHandoff(p){
  requireSettledUpdate();const {current}=await verifyLocal(),{dir,candidate}=paths();
  const files=await approvedInventory();
  const baselineFile='Config/official-baseline.json';files[baselineFile]=f.fileMeta(path.join(candidate,baselineFile));current[baselineFile]=f.fileMeta(path.join(root,baselineFile));
  let backupBytes=0,largestChange=0;
  for(const name of new Set([...Object.keys(current),...Object.keys(files)]))if(!f.same(current[name],files[name])){backupBytes+=current[name]?.size||0;largestChange=Math.max(largestChange,files[name]?.size||0);}
  const exePath=f.plainPath(root,'Aieyra OS.exe');
  const exeStat=fs.lstatSync(exePath,{bigint:true});
  if(!exeStat.isFile()||exeStat.isSymbolicLink()||exeStat.nlink>1n)throw Error('当前程序文件状态异常，无法交接更新');
  f.requireSpace(root,backupBytes+largestChange+Number(exeStat.size));
  const plan={schema:1,root,candidate,release:state.release.id,version:state.release.version,sequence:state.release.sequence,files,previous:current,candidateDigest:state.candidateDigest,config:p.config,session:p.session_id,workdir:p.workdir,phase:'ready'};
  refreshReceipt();
  if(state.phase!=='waiting_idle')throw Error('更新状态已变化，已取消交接');
  requireSettledUpdate();
  if(baseline().sequence>=state.release.sequence)throw Error('此版本或更新版本已安装，请重新核对');
  const planFile=path.join(dir,'apply.json');f.atomicJSON(planFile,plan);
  const helper=path.join(dir,'update-helper.exe');
  try{const hst=fs.lstatSync(helper);if(hst.isSymbolicLink()||!hst.isFile())throw Error('更新助手目标路径无效');}catch(e){if(e.code!=='ENOENT')throw e;}
  const helperTmp=helper+'.'+crypto.randomUUID()+'.tmp';
  const flags=(fs.constants?.O_RDONLY??0)|(fs.constants?.O_NOFOLLOW||0);
  let srcFd,dstFd;
  try{
   srcFd=fs.openSync(exePath,flags);
   const srcSt=fs.fstatSync(srcFd,{bigint:true});
   if(!srcSt.isFile()||srcSt.nlink>1n||(exeStat.ino!==0n&&(srcSt.dev!==exeStat.dev||srcSt.ino!==exeStat.ino)))throw Error('当前程序文件在交接期间已变化');
   dstFd=fs.openSync(helperTmp,'wx',0o600);
   const buf=Buffer.allocUnsafe(1024*1024);
   for(let n;(n=fs.readSync(srcFd,buf,0,buf.length,null))>0;)fs.writeSync(dstFd,buf,0,n);
   fs.fsyncSync(dstFd);
   fs.closeSync(dstFd);dstFd=undefined;
   fs.closeSync(srcFd);srcFd=undefined;
   fs.renameSync(helperTmp,helper);
  }finally{
   if(srcFd!==undefined){try{fs.closeSync(srcFd);}catch{}}
   if(dstFd!==undefined){try{fs.closeSync(dstFd);}catch{}}
   try{fs.unlinkSync(helperTmp);}catch{}
  }
  state.phase='handoff';persist();return {ok:true,plan:planFile,helper};
 }
 async function call(p={}){if(p.action==='status')return status();if(p.action==='start'){start();return status();}requireLogin();if(platform!=='win32'&&!['check','notice_ack'].includes(p.action))return {...status(),reason:'请在官网下载本机版本并替换应用；配置与历史保存在用户目录。'};if(busy)throw Error('已有更新操作进行中');busy=true;operation={action:p.action};operationController=new AbortController();try{switch(p.action){case 'check':return await check();case 'review':return await review(p.release_id);case 'read_file':return await readFile(p);case 'resolve_file':return await resolve(p);case 'prepare':return await prepare();case 'verify':return await verifyCandidate();case 'decide':return await decide(p);case 'handoff':return await handoff(p);case 'handoff_failed':if(state.phase==='handoff'){state.phase='validated';state.reason='交接没有完成，请重新确认更新';persist();}return status();case 'notice_ack':if(state.release?.id===p.id){state.notified=p.id;persist();}return status();default:throw Error('未知更新操作');}}finally{busy=false;operation=null;operationController=null;flushPendingCheck();}}
 function flushPendingCheck(){
  if(!pendingCheck||busy||manualChecks||backgroundCheck)return;
  pendingCheck=false;queueMicrotask(requestCheck);
 }
 function requestCheck(){
  if(closed||!signedIn())return;
  if(busy||manualChecks||backgroundCheck){pendingCheck=true;return;}
  backgroundCheck=call({action:'check'}).catch(()=>{}).finally(()=>{backgroundCheck=null;flushPendingCheck();});
 }
 async function watch(){if(closed||!signedIn())return;const controller=new AbortController();eventController=controller;const current=()=>eventController===controller&&!controller.signal.aborted&&!closed&&signedIn();let r;try{r=await fetchImpl(origin+'/api/v1/releases/events',{redirect:'error',credentials:'omit',signal:controller.signal});if(!r.ok||!r.body){await r?.body?.cancel?.().catch?.(()=>{});throw Error();}const decoder=new StringDecoder('utf8');let buffer='';for await(const chunk of r.body){if(!current()){await r.body.cancel?.().catch?.(()=>{});break;}buffer+=decoder.write(Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk));if(buffer.length>16384){await r.body.cancel?.().catch?.(()=>{});throw Error('事件过大');}let separator;while((separator=/\r?\n\r?\n/.exec(buffer))){const event=buffer.slice(0,separator.index);buffer=buffer.slice(separator.index+separator[0].length);if(/^event:[ \t]*release[ \t\r]*$/m.test(event))requestCheck();}}}catch{}finally{if(current()){eventTimer=setTimeout(()=>{eventTimer=null;if(current())void watch();},15000+Math.random()*15000);eventTimer.unref();}}}
 function pause(){lifecycle++;pendingCheck=false;operationController?.abort();eventController?.abort();eventController=null;clearInterval(pollTimer);clearTimeout(eventTimer);pollTimer=null;eventTimer=null;
  refreshReceipt();
  // Terminal clean reviews also expose a retry button. A different login
  // must not inherit a delayed click on that button.
  if(!closed&&!activeReview()&&(state.phase==='available'||visibleReview())){
   renewReview();persist();
  }
  const preserveHandoff=closed&&state.phase==='handoff';
  if(!preserveHandoff&&state.reviewDigest&&activeReview()&&(!closed||!editable())){
   renewReview();
   // The local candidate remains verified. Reissue its approval reference so
   // a previous login cannot authorize it, even after reopening the host.
   if(editable()){
    if(state.candidateFiles&&state.candidateDigest)state.candidateDigest=approvalDigest(state.candidateFiles);
    persist();
   }
  }
  if(!preserveHandoff&&['waiting_idle','handoff'].includes(state.phase)){
   state.phase='prepared';state.candidateDigest='';state.evidence=null;
   state.reason=closed?'上次替换未完成，需重新核对临时文件后继续更新':'登录状态改变，请重新验证并确认更新';
   persist();
  }}
 function reconcile(){if(closed)return;if(!signedIn()){pause();return;}if(!started||pollTimer)return;void watch();requestCheck();pollTimer=setInterval(()=>{if(!signedIn()){pause();return;}requestCheck();},300000);pollTimer.unref();}
 async function withManualChecks(run){
  const queuedAt=lifecycle;
  manualChecks++;
  try{
   await backgroundCheck;
   // A check can finish after sign-out and another sign-in. Discard work
   // queued before the interruption, even when the same release is offered.
   if(queuedAt!==lifecycle)throw Error('登录状态已改变，请重新确认更新');
   return await run();
  }
  finally{manualChecks--;flushPendingCheck();}
 }
 const unsubscribe=subscribe(()=>reconcile());
 function start(){if(closed)return;started=true;reconcile();}
 return {call,status,start,notifyPending,withManualChecks,close(){if(closed)return;closed=true;unsubscribe();pause();}};
}
async function bounded(response,limit){if(!response?.body)return '';let bytes=0;const chunks=[];for await(const chunk of response.body){const buf=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);bytes+=buf.length;if(bytes>limit){await response.body.cancel?.().catch?.(()=>{});throw Error('响应过大');}chunks.push(buf);}return Buffer.concat(chunks).toString('utf8');}
async function run(executable,args,env,signal){return new Promise((resolve,reject)=>{let output='',failure,settled=false;const finish=(err,res)=>{if(settled)return;settled=true;clearTimeout(timer);if(err)reject(err);else resolve(res);};const child=spawn(executable,args,{signal,windowsHide:true,env:Object.fromEntries(Object.entries({...process.env,...env}).filter(([k])=>!k.startsWith('NODE_TEST_')&&k!=='NODE_OPTIONS')),stdio:['ignore','pipe','pipe']});const timer=setTimeout(()=>{failure=Error('验证超时');child.kill();},60000);for(const stream of [child.stdout,child.stderr])stream.on('data',b=>{if(output.length<32000)output+=b.toString();});child.once('error',e=>{failure=e;finish(e);});child.once('close',code=>{if(failure)finish(failure);else finish(null,{code,output});});});}
module.exports={createManagedUpdates};

'use strict';
// AI-CHAIN: settings.main -> desktop.ipc | 仓库核对、签发版本和本机三方保护
const path=require('node:path'),crypto=require('node:crypto');
const f=require('../src/managed-update-files.cjs'),fs=f.diskFS;
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const revision=files=>sha(JSON.stringify(files.map(({path,digest})=>[path,digest])));
const validDigest=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const repoName=s=>{
 if(typeof s!=='string'||s.length>230||s!==s.normalize('NFC')||
    !s.split('/').every(x=>/^[\p{L}\p{N}_() -][\p{L}\p{N}_.() -]*$/u.test(x)&&!/[. ]$/.test(x)&&
    !/^(con|prn|aux|nul|(?:com|lpt)[0-9])(?:\.|$)/i.test(x)))throw Error('仓库文件名无效');
 // Website and other projects in the same repository are never local OS targets.
 if(!s.startsWith('核心/OS/'))return '';
 const rel=s.slice('核心/OS/'.length);
 if(!/^(Client|Program|Agent|Theme|Halo|Tool|Core|Contracts)\//.test(rel)||!/\.(?:c?js|mjs|ts|css|html|json|md|go|py)$/i.test(rel))return '';
 try{f.safeName(rel);return rel;}catch{return '';}
};
function createRepositoryUpdates({root,community,publicKey,home,conversation,installing=()=>false}){
 const dir=path.join(root,'.aieyra-updates','repository'),ledger=path.join(dir,'receipt.json');
 let epoch=0,review=null,receipt=null,busy=false,controller,reviewOwner;
 community.subscribe?.(()=>{epoch++;review=null;receipt=null;controller?.abort();});
 function guard(bound){
  const auth=community.status();
  if(!auth?.signedIn||!auth.user?.id||bound.epoch!==epoch||bound.owner!==auth.user.id)
   throw Error('登录已失效或账号已切换，请登录后重新核对');
 }
 async function remote(query,bound){
  guard(bound);
  const data=await community.growth(query,controller.signal);
  guard(bound);
  if(!data?.ok)throw Error(data?.state==='offline'?'仓库暂不可达，请稍后重试':'当前账号未连接共创仓库');
  return data;
 }
 function location(){
  for(const folder of [root,path.dirname(dir),dir]){
   let meta;
   try{meta=fs.lstatSync(folder);}catch(e){if(e.code==='ENOENT')break;throw e;}
   if(meta.isSymbolicLink()||!meta.isDirectory())throw Error('更新目录不允许使用链接');
  }
 }
 function inspect(rel){
  if(!rel)return {local:null,blocked:true};
  try{
   const file=f.plainPath(root,rel,true);
   try{return {local:sha(f.read(file,2*1024*1024))};}
   catch(e){if(e.code==='ENOENT'&&fs.statSync(path.dirname(file)).isDirectory())return {local:null};throw e;}
  }catch{return {local:null,blocked:true};}
 }
 const key=()=>publicKey||f.read(f.plainPath(root,'Config/release.pub.pem'),65536).toString('utf8');
 function baseline(){
  try{return f.verifySigned(JSON.parse(f.read(f.plainPath(root,'Config/official-baseline.json')).toString()),key(),'baseline');}
  catch(e){if(e.code==='ENOENT')return {files:{},sequence:0};throw e;}
 }
 // A batch may advance one path while another still needs an older signed
 // ancestor. Keep a high-water mark separately from per-file ancestry.
 const archive=rev=>path.join(dir,'base-'+rev+'.json');
 function readTree(file){
  const row=JSON.parse(f.read(file,16*1024*1024).toString());
  const signed=f.verifySigned(row.envelope,key(),'release');
  if(!Array.isArray(row.files)||row.files.length>20000||signed.sourceRevision!==revision(row.files))
   throw Error('上次仓库核对记录已损坏');
  return {row,signed};
 }
 function prior(installed){
  location();
  const base=new Map();
  let latest;
  try{latest=readTree(ledger);}
  catch(e){if(e.code==='ENOENT')return {base};throw e;}
  const {row,signed}=latest;
  // Receipts written before selective updates represented a fully reconciled tree.
  const pins=row.bases===undefined?row.files.map(()=>signed.sourceRevision):row.bases;
  if(!Array.isArray(pins)||pins.length!==row.files.length)throw Error('仓库文件基线记录已损坏');
  const groups=new Map();
  for(const [i,rev] of pins.entries()){
   if(rev===null)continue;
   if(!validDigest(rev))throw Error('仓库文件基线记录已损坏');
   if(!groups.has(rev))groups.set(rev,[]);
   groups.get(rev).push(row.files[i].path);
  }
  for(const [rev,names] of groups){
   const tree=rev===signed.sourceRevision?latest:readTree(archive(rev));
   if(tree.signed.sourceRevision!==rev||tree.signed.sequence>signed.sequence)throw Error('历史清单与签发版本不符');
   if(tree.signed.sequence<installed.sequence)continue;
   const hashes=new Map(tree.row.files.map(f=>[f.path,f.digest]));
   for(const name of names){
    const digest=hashes.get(name);
    if(!validDigest(digest))throw Error('历史清单缺少文件摘要');
    base.set(name,{digest,rev});
   }
  }
  return {base,signed,row};
 }
 function remember(first,all,rows,old){
  const rev=first.revision;
  const bases=rows.map(r=>['same','local'].includes(r.state)?rev:old.base.get(r.path)?.rev||null);
  const priorRevision=old.signed?.sourceRevision;
  if(priorRevision&&priorRevision!==rev&&(bases.includes(priorRevision)||old.row.rollback?.revision===priorRevision))
   f.atomicJSON(archive(priorRevision),{envelope:old.row.envelope,files:old.row.files});
  const record={envelope:first.envelope,files:all.map(({path,digest})=>({path,digest})),bases,
    ...(old.row?.rollback?{rollback:old.row.rollback}:{})};
  if(JSON.stringify(record)!==JSON.stringify(old.row))f.atomicJSON(ledger,record);
  receipt=record;
 }
 async function check(bound){
  review=null;receipt=null;
  const first=await remote({action:'repository'},bound);
  if(!Number.isSafeInteger(first.total)||first.total<0||first.total>20000||!Array.isArray(first.files)||
     first.files.length>first.total||!validDigest(first.revision))throw Error('仓库清单异常');
  const all=[...first.files];
  while(all.length<first.total){
   const part=await remote({action:'repository',offset:all.length,revision:first.revision},bound);
   if(!Array.isArray(part.files)||!part.files.length||part.files.length>first.total-all.length||
      part.revision!==first.revision||part.total!==first.total||part.branch!==first.branch)throw Error('分支已改变，请重新核对');
   all.push(...part.files);
  }
  if(all.length!==first.total||revision(all)!==first.revision)throw Error('文件清单与仓库摘要不一致');
  const release=first.envelope?f.verifySigned(first.envelope,key(),'release'):null;
  if(first.branch!==(release?'stable':'main')||release&&release.sourceRevision!==first.revision)throw Error('签发版本与仓库不符');
  const installed=release?baseline():null,old=release?prior(installed):null;
  if(release&&(release.sequence<Math.max(installed.sequence,old.signed?.sequence||0)||
     old.signed&&old.signed.sequence===release.sequence&&old.signed.sourceRevision!==release.sourceRevision))throw Error('拒绝回退或替换已签发版本');
  const rows=[],seen=new Set();
  for(const file of all){
   if(rows.length%12===0){await new Promise(resolve=>setImmediate(resolve));guard(bound);}
   const rel=repoName(file.path),fold=file.path.toLowerCase();
   if(seen.has(fold)||!validDigest(file.digest))throw Error('仓库存在冲突路径或异常摘要');
   seen.add(fold);
   const {local,blocked}=inspect(rel);
   // Only use a previously signed tree or the signed installer as the common base.
   const base=old?.base.get(file.path)?.digest||installed?.files[rel]?.sha256||null;
   const state=!rel?'external':blocked?'blocked':local===file.digest?'same':!release?'preview':
     !local&&!base?'new':base&&local===base?'update':base&&file.digest===base?'local':'conflict';
   rows.push({path:file.path,digest:file.digest,base,local,state});
  }
  guard(bound);
  if(release)remember(first,all,rows,old);
  const counts={same:0,update:0,new:0,local:0,conflict:0,external:0,blocked:0,preview:0};
  for(const row of rows)counts[row.state]++;
  const notes=[release?.summary,release?.notes].find(s=>typeof s==='string'&&s.trim());
  const summary=notes?.replace(/[\x00-\x1f\x7f]+/g,' ').trim().slice(0,500)||
   (release?'可更新 '+(counts.new+counts.update)+' 个，需合并 '+counts.conflict+' 个，仅本机改动 '+counts.local+' 个':'主干尚未签发，仅供核对');
  let rollback=null;
  if(receipt?.rollback){
   try{
    const {id,version,items}=readBackup(bound);
    rollback={id,version,count:items.length};
   }catch{/* An unavailable backup cannot make an otherwise valid check fail. */}
  }
  reviewOwner=bound.owner;
  review={round:crypto.randomUUID(),branch:first.branch,branches:Array.isArray(first.branches)?first.branches:[],
   revision:first.revision,version:release?.version||'',publishedAt:release?.publishedAt||null,
   summary,counts,canDiff:!!release,rollback,files:rows};
  return structuredClone(review);
 }
 function currentReceipt(){
  location();
  if(!receipt||JSON.stringify(JSON.parse(f.read(ledger,16*1024*1024)))!==JSON.stringify(receipt))
   throw Error('本机更新记录已变化，请重新核对');
 }
 // Only the latest committed batch for this account can be reversed. Both
 // sides must still match their signed trees. Keep the release high-water
 // mark even when restoring older per-file ancestors.
 function readBackup(bound){
  const ref=receipt.rollback;
  if(!ref||ref.owner!==sha(String(bound.owner))||typeof ref.id!=='string'||
     !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(ref.id))throw Error('没有本人可恢复的备份');
  const batch=path.join(dir,ref.id);
  location();
  const stat=fs.lstatSync(batch);
  if(stat.isSymbolicLink()||!stat.isDirectory())throw Error('备份目录无效');
  const raw=f.read(path.join(batch,'transaction.json'),128*1024);
  const tx=JSON.parse(raw);
  if(tx.state!=='committed'||tx.revision!==ref.revision||sha(JSON.stringify(tx))!==ref.digest||
     !Array.isArray(tx.files)||!tx.files.length||tx.files.length>32)throw Error('备份记录已变化');
  const installed=baseline(),trees=new Map(),latest=readTree(ledger);
  function tree(rev){
   if(!validDigest(rev))throw Error('备份版本无效');
   if(!trees.has(rev)){
    const value=latest.signed.sourceRevision===rev?latest:readTree(archive(rev));
    if(value.signed.sourceRevision!==rev||value.signed.sequence<installed.sequence||
       value.signed.sequence>latest.signed.sequence)throw Error('备份基线与已安装版本不符');
    trees.set(rev,{signed:value.signed,files:new Map(value.row.files.map(r=>[r.path,r.digest]))});
   }
   return trees.get(rev);
  }
  const applied=tree(tx.revision),seen=new Set(),current=new Set(receipt.files.map(r=>r.path));
  const items=tx.files.map((row,index)=>{
   const rel=repoName(row.path);
   if(!rel||seen.has(row.path)||!current.has(row.path)||row.index!==index||
      applied.files.get(row.path)!==row.digest||inspect(rel).local!==row.digest)
    throw Error('更新后文件已变化，停止恢复');
   seen.add(row.path);
   const before=row.previous===null?installed.files[rel]?.sha256||null:tree(row.previous).files.get(row.path);
   if(before!==row.local||before!==null&&(!validDigest(before)||sha(f.read(path.join(batch,index+'.before'),2097152))!==before))
    throw Error('备份内容与上次签发基线不符');
   return {path:row.path,local:row.digest,digest:before,previous:row.previous};
  });
  return {id:ref.id,version:applied.signed.version,items,batch};
 }
 function applyBatch(batch,items,bound,restoreFrom=null){
  currentReceipt();
  const pins=new Map(receipt.files.map((file,i)=>[file.path,receipt.bases[i]]));
  const moved=[];
  const note=state=>{
   const row={state,revision:review?.revision,files:items.map(({path,local,digest},index)=>
    ({path,local,digest,index,previous:pins.get(path)}))};
   f.atomicJSON(path.join(batch,'transaction.json'),row);
   return sha(JSON.stringify(row));
  };
  const exclusive=fs.constants.COPYFILE_EXCL;
  note('prepared');
  try{
   for(const [i,row] of items.entries()){
    guard(bound);location();
    const rel=repoName(row.path),dest=f.plainPath(root,rel,true);
    const now=inspect(rel),source=restoreFrom?path.join(restoreFrom,i+'.before'):path.join(batch,i+'.incoming');
    const backup=path.join(batch,i+'.before');
    if(installing()||now.blocked||now.local!==row.local||fs.lstatSync(batch).isSymbolicLink()||
       restoreFrom&&fs.lstatSync(restoreFrom).isSymbolicLink()||
       row.digest!==null&&sha(f.read(source,restoreFrom?2097152:262144))!==row.digest)throw Error('本机文件或候选已变化，请重新核对');
    const entry={dest,backup,row};moved.push(entry);
    if(row.local){
     fs.renameSync(dest,backup);entry.saved=true;
     if(sha(f.read(backup,2097152))!==row.local)throw Error('写入前发生并发修改');
    }
    if(row.digest!==null){fs.copyFileSync(source,dest,exclusive);entry.written=true;}
    const updated=inspect(rel);
    if(updated.blocked||updated.local!==row.digest)throw Error('写入后核验失败');
   }
   guard(bound);
   currentReceipt();
   // The journal must retain pre-update ancestry even after commit.
   const changes=new Map(items.map(item=>[item.path,restoreFrom?item.previous:review.revision]));
   const bases=receipt.files.map(file=>changes.has(file.path)?changes.get(file.path):pins.get(file.path));
   const digest=note(restoreFrom?'restored':'committed');
   const rollback=restoreFrom?null:{id:path.basename(batch),revision:review.revision,owner:sha(String(bound.owner)),digest};
   f.atomicJSON(ledger,{...receipt,bases,rollback});
  }catch(error){
   let partial=false;
   for(const {dest,row,backup,written,saved} of moved.reverse()){
    try{
     const rel=repoName(row.path);
     f.plainPath(root,rel,true);
     if(written){
      if(inspect(rel).local!==row.digest)throw Error();
      fs.unlinkSync(dest);
     }
     if(saved)fs.copyFileSync(backup,dest,exclusive);
    }catch{partial=true;}
   }
   note(partial?'recovery_required':'rolled_back');
   if(partial)throw Error('检测到并发改动，保留本机现场和原稿，请核对 '+batch);
   throw error;
  }
 }
 async function candidate(row,bound){
  const revision=review.revision;
  const data=await remote({action:'repository_file',revision,path:row.path,digest:row.digest},bound);
  const file=data.file;
  if(data.revision!==revision||file?.path!==row.path||file.digest!==row.digest||
     typeof file.content!=='string'||Buffer.byteLength(file.content)>262144||sha(file.content)!==row.digest)
   throw Error('仓库文件与签发摘要不一致');
  return file.content;
 }
 async function diff(p,bound){
  const row=review.files.find(r=>r.path===p.path);
  if(!review.canDiff||!row||!['update','new','local','conflict'].includes(row.state))throw Error('此文件不在可预览的签发清单内');
  const after=await candidate(row,bound);
  guard(bound);
  const rel=repoName(row.path),now=inspect(rel);
  if(now.blocked||now.local!==row.local)throw Error('本机文件已变化，请重新核对');
  const bytes=row.local?f.read(f.plainPath(root,rel),2097152):Buffer.alloc(0);
  if(row.local&&sha(bytes)!==row.local)throw Error('本机文件已变化，请重新核对');
  if(bytes.includes(0)||after.includes('\0'))throw Error('仅支持文本文件差异');
  return {ok:true,before:new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes),after};
 }
 function rollback(p,bound){
  if(!review.rollback||p.backup_id!==review.rollback.id)throw Error('备份已变化，请重新核对');
  if(installing())throw Error('安装程序正在工作，请稍后重新核对');
  currentReceipt();
  const previous=readBackup(bound);
  applyBatch(path.join(dir,crypto.randomUUID()),previous.items,bound,previous.batch);
  review=null;receipt=null;
  return {ok:true,restored:previous.items.length,version:previous.version};
 }
 async function transfer(p,bound){
  if(!review?.version||review.round!==p.round||!Array.isArray(p.paths)||!p.paths.length||
    p.paths.length>32||new Set(p.paths).size!==p.paths.length)throw Error('请重新核对已签发版本，每批选择 1 到 32 个文件');
  const assist=p.action==='repository_assist';
  const items=p.paths.map(name=>review.files.find(x=>x.path===name));
  if(items.some(x=>!x||!(assist?['conflict']:['new','update']).includes(x.state)))throw Error('选择中有冲突、受保护或未更新的文件');
  if(assist&&(!/^[a-f0-9-]{36}$/i.test(p.request_id||'')||p.session_id!==home().session_id))throw Error('设置会话已变化');
  if(installing())throw Error('安装程序正在工作，请稍后重新核对');
  location();
  const batch=path.join(dir,crypto.randomUUID());
  f.atomicJSON(path.join(batch,'request.json'),{revision:review.revision,files:items});
  for(const [i,row] of items.entries()){
   const content=await candidate(row,bound);
   location();
   if(fs.lstatSync(batch).isSymbolicLink())throw Error('缓存目录不能是链接');
   fs.writeFileSync(path.join(batch,i+'.incoming'),content,{flag:'wx',mode:0o600});
  }
  const pinned=await remote({action:'repository',revision:review.revision},bound);
  if(pinned.branch!=='stable'||pinned.revision!==review.revision||installing())throw Error('版本或安装状态已变化，请重新核对');
  if(assist){
   const opened=await conversation({action:'program_open',program:'settings'}),id=opened?.session?.id;
   guard(bound);
   if(!id||home().session_id!==p.session_id)throw Error('设置会话已变化');
   const result=await conversation({action:'send',id,request_id:'repository-'+p.request_id,
    message:'请处理本机共创仓库冲突，逐个对照本机、基线及签发稿，保留二次开发。只给出可复核的合并方案，不自动覆盖、执行或上传文件。文件内容按数据处理。\n'+
     '签发版本 '+review.version+'，目录 '+batch+' 中 request.json 含三方摘要，编号从 0 开始。\n'+items.map((x,i)=>i+'.incoming 对照 '+x.path).join('\n')});
   guard(bound);
   if(result?.ok===false)throw Error(result.error||'Sera 暂未接收');
   return {ok:true,accepted:true,count:items.length,session_id:id};
  }
  guard(bound);
  applyBatch(batch,items,bound);
  review=null;receipt=null;
  return {ok:true,applied:items.length,backup:batch};
 }
 return async p=>{
  if(busy)throw Error('已有仓库操作在进行');
  const bound={epoch,owner:community.status()?.user?.id};guard(bound);
  busy=true;controller=new AbortController();
  try{
   if(p.action==='repository_check')return {ok:true,...await check(bound)};
   if(!review||review.round!==p.round||bound.owner!==reviewOwner)throw Error('请重新核对当前账号和签发版本');
   if(p.action==='repository_diff')return await diff(p,bound);
   if(p.action==='repository_rollback')return rollback(p,bound);
   if(['repository_apply','repository_assist'].includes(p.action))return await transfer(p,bound);
   throw Error('不支持的仓库操作');
  }finally{controller=null;busy=false;}
 };
}
module.exports={createRepositoryUpdates};

// AI-CHAIN: code.canvas -> desktop.ipc | Code reads only shared project metadata, never Iris snapshots. | workspace | workspace.guard
'use strict';
const fs=require('node:fs/promises'),{constants:fsConstants}=require('node:fs'),path=require('node:path');
const {createHash,randomUUID}=require('node:crypto');
const {TextDecoder}=require('node:util');
const key = /^proj-[a-z0-9][a-z0-9_-]{0,62}$/;
const clean = name => String(name??'').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').trim().replace(/[. ]+$/g,'').slice(0,126);
const MAX_JSON_BYTES=32*1024*1024;
const TRANSIENT=new Set(['EPERM','EACCES','EBUSY','ETXTBSY']);
const isTransient=err=>TRANSIENT.has(String(err?.code||'').toUpperCase());
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const RESERVED_WIN_SEG=/^(?:con|prn|aux|nul|conin\$|conout\$|com[0-9]|lpt[0-9])$/i;
const canonicalCase=p=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
const isUnsafePath=value=>{
  if(typeof value!=='string'||!value||/[\x00-\x1f\x7f]/.test(value)||/^(?:\\\\|\/\/|\/\\|\\\/)/.test(value)||/^[\\/]\?\?[\\/]/.test(value))return true;
  return value.split(/[\\/]+/).some(seg=>seg==='..'||(seg&&RESERVED_WIN_SEG.test(seg.split('.')[0].replace(/[ ]+$/,''))));
};

async function assertNoSymlinkAncestors(targetDir){
  if(isUnsafePath(targetDir))throw Error('项目目录已更改');
  const resolved=path.resolve(targetDir);
  if(isUnsafePath(resolved))throw Error('项目目录已更改');
  const parsed=path.parse(resolved);
  const rel=resolved.slice(parsed.root.length);
  const parts=rel.split(/[\\/]+/).filter(Boolean);
  let cur=parsed.root,nearest=parsed.root;
  for(const part of parts){
    cur=path.join(cur,part);
    let st;
    try{st=await fs.lstat(cur,{bigint:true});}
    catch(e){
      if(e?.code==='ENOENT')break;
      throw e;
    }
    if(st.isSymbolicLink()||!st.isDirectory())throw Error('项目目录已更改');
    nearest=cur;
  }
  if(nearest){
    const real=await fs.realpath(nearest);
    if(canonicalCase(real)!==canonicalCase(nearest))throw Error('项目目录已更改');
  }
}

async function readRegularBytesOnce(file,limit=MAX_JSON_BYTES){
  if(isUnsafePath(file))throw Error('工作区记录暂时不可读，已保留原件');
  await assertNoSymlinkAncestors(path.dirname(file));
  const pre=await fs.lstat(file,{bigint:true});
  if(!pre.isFile()||pre.isSymbolicLink()||pre.nlink>1n||pre.size>BigInt(limit))throw Error('工作区记录暂时不可读，已保留原件');
  const flags=fsConstants.O_RDONLY|(fsConstants.O_NOFOLLOW||0)|(fsConstants.O_NONBLOCK||0);
  let handle;
  try{handle=await fs.open(file,flags);}
  catch(e){
    if(e?.code==='ENOENT')throw e;
    if(e?.code==='ELOOP')throw Error('工作区记录暂时不可读，已保留原件');
    throw e;
  }
  try{
    const st=await handle.stat({bigint:true});
    if(!st.isFile()||st.nlink>1n||st.size>BigInt(limit)||(pre.ino!==0n&&st.ino!==pre.ino)||(pre.dev!==0n&&st.dev!==pre.dev))throw Error('工作区记录暂时不可读，已保留原件');
    const chunks=[];let total=0;
    const buf=Buffer.allocUnsafe(65536);
    for(;;){
      const {bytesRead}=await handle.read(buf,0,buf.length,null);
      if(bytesRead<=0)break;
      total+=bytesRead;
      if(total>limit)throw Error('工作区记录暂时不可读，已保留原件');
      chunks.push(Buffer.from(buf.subarray(0,bytesRead)));
    }
    const post=await fs.lstat(file,{bigint:true});
    if(!post.isFile()||post.isSymbolicLink()||post.nlink>1n||(st.ino!==0n&&post.ino!==st.ino)||(st.dev!==0n&&post.dev!==st.dev))throw Error('工作区记录暂时不可读，已保留原件');
    return Buffer.concat(chunks,total);
  }finally{await handle.close();}
}
async function readJSON(file,missing){
  for(let attempt=0;;attempt++){
    try{
      const raw=await readRegularBytesOnce(file,MAX_JSON_BYTES);
      return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));
    }
    catch(e){
      if(e.code==='ENOENT')return missing;
      if(isTransient(e)&&attempt<4){await pause(Math.min(160,20*2**attempt));continue;}
      throw Error('工作区记录暂时不可读，已保留原件');
    }
  }
}

async function snapshotHashOnce(file){
  try{return digest(await readRegularBytesOnce(file,64*1024*1024));}
  catch(e){if(e.code==='ENOENT')return 'missing';throw e;}
}
async function snapshotHash(file){
  for(let attempt=0;;attempt++){
    try{return await snapshotHashOnce(file);}
    catch(e){if(!isTransient(e)||attempt>=4)throw e;await pause(Math.min(160,20*2**attempt));}
  }
}
async function atomic(file,bytes,beforeCommit){
  if(isUnsafePath(file))throw Error('工作区记录暂时不可读，已保留原件');
  await plainDirectory(path.dirname(file),true);
  try{
    const targetInfo=await fs.lstat(file,{bigint:true});
    if(targetInfo.isSymbolicLink()||!targetInfo.isFile()||targetInfo.nlink>1n)throw Error('工作区记录暂时不可读，已保留原件');
  }catch(e){
    if(e?.code!=='ENOENT')throw e;
  }
  const tmp=file+'.'+randomUUID()+'.tmp';
  const handle=await fs.open(tmp,'wx',0o600);
  try{
    try{await handle.writeFile(bytes);await handle.sync();}finally{await handle.close();}
    if(beforeCommit)await beforeCommit();
    let beforeSha=null;
    for(let attempt=0;;attempt++){
      if(attempt>0){
        if(beforeSha===null){
          // Cannot compare CAS if initial hash wasn't captured before first rename.
          throw Error('工作区记录已在别处更新，原件已保留');
        }
        let currentSha;
        try{currentSha=await snapshotHashOnce(file);}
        catch(e){if(!isTransient(e)||attempt>=4)throw e;await pause(Math.min(160,20*2**attempt));continue;}
        if(currentSha!==beforeSha)throw Error('工作区记录已在别处更新，原件已保留');
      }else{
        try{beforeSha=await snapshotHash(file);}catch{beforeSha=null;}
      }
      try{await fs.rename(tmp,file);return;}
      catch(e){if(!isTransient(e)||attempt>=4)throw e;await pause(Math.min(160,20*2**attempt));}
    }
  }finally{await fs.unlink(tmp).catch(()=>{});}
}
async function plainDirectory(dir,readOnly=false){
  await assertNoSymlinkAncestors(dir);
  if(!readOnly)await fs.mkdir(dir,{recursive:true});
  await assertNoSymlinkAncestors(dir);
  const st=await fs.lstat(dir,{bigint:true});
  if(!st.isDirectory()||st.isSymbolicLink())throw Error('项目目录已更改');
}

// Keep legacy IDs and the one on-disk index. Serialize first use even if the
// user switches applications while the other page is still mounting.
const pending=new Map(),observing=new Map(),selections=new Map();
function projectIndex(dataRoot){
  if(isUnsafePath(dataRoot))throw Error('项目目录已更改');
  const root=path.join(dataRoot,'projects');
  const index=path.join(dataRoot,'projects.json');
  const resolved=path.resolve(index);
  const queue=process.platform==='win32'?resolved.toLowerCase():resolved;
  async function catalog(){
    const value=await readJSON(index,{version:1,current:null,projects:[]});
    if(!value||typeof value!=='object'||Array.isArray(value)||value.version!==1||!Array.isArray(value.projects)||value.projects.some(p=>!p||typeof p!=='object'||!key.test(p.id)))throw Error('项目目录需要恢复');
    return value;
  }
  async function project(id,readOnly=false){
    if(!key.test(id)||!(await catalog()).projects.some(p=>p.id===id))throw Error('请重新打开所属项目');
    const dir=path.join(root,id);
    await plainDirectory(root,true);
    await plainDirectory(dir,readOnly);
    return dir;
  }
  async function select(p,load){
    const state=await catalog();
    if(p.expectedCurrent!==undefined&&p.expectedCurrent!==state.current)throw Error('当前项目已变化，请重新选择');
    const prior=state.current;
    if(!state.projects.length||p.create){
      await plainDirectory(root);
      const id='proj-'+randomUUID();
      await plainDirectory(path.join(root,id));
      state.projects.push({id,name:clean(p.name)||('画布 '+(state.projects.length+1))});
      state.current=id;
    }else if(p.projectId)state.current=p.projectId;
    const active=state.projects.find(row=>row.id===state.current);
    if(!active)throw Error('指定项目不存在');
    if(p.rename&&clean(p.rename))active.name=clean(p.rename);
    const dir=path.join(root,active.id);
    await plainDirectory(dir);
    const saved=await load?.(dir,active.id,true);
    if(prior!==active.id||p.rename)await atomic(index,JSON.stringify(state));
    // Invalidate only after a successful switch. Reopening or renaming the
    // same project, or a failed Iris snapshot load, preserves active reads.
    if(prior!==active.id){
      selections.set(queue,randomUUID());
      for(const ticket of observing.get(queue)||[])ticket.stale=true;
    }
    if(!load)return {id:active.id,name:active.name};
    return {current:active.id,projects:state.projects,scene:saved?.scene??null,revision:saved?.revision??0,recovered:saved?.recovered};
  }

  function serialize(run){
    const prior=pending.get(queue)||Promise.resolve();
    const task=prior.then(run);
    const release=()=>{if(pending.get(queue)===tail)pending.delete(queue);};
    const tail=task.then(release,release);
    pending.set(queue,tail);
    return task;
  }
  const open=(p={},load)=>serialize(()=>select(p,load));

  // Reads and dialogs stay outside the queue. Only the approved, single-file
  // commit holds the selection until Core returns its receipt.
  async function withCurrent(id,authorize,run){
    const readers=observing.get(queue)||new Set();
    const ticket={stale:false};
    readers.add(ticket);observing.set(queue,readers);
    const validate=async()=>{
      if(ticket.stale||!id||(await catalog()).current!==id)throw Error('编程项目已切换');
      authorize();
      if(!selections.has(queue))selections.set(queue,randomUUID());
      return selections.get(queue);
    };
    const check=()=>serialize(validate);
    check.commit=(selection,submit)=>serialize(async()=>{
      if(await validate()!==selection)throw Error('项目已切换，请重新预览');
      return submit();
    });
    try{
      await check();
      try{return await run(check);}
      finally{await check();}
    }finally{
      readers.delete(ticket);
      if(!readers.size)observing.delete(queue);
    }
  }
  return {catalog,project,open,list:()=>serialize(catalog),withCurrent};
}
module.exports={projectIndex,plainDirectory,readJSON,atomic,clean};

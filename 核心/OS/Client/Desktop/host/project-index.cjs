// AI-CHAIN: code.canvas -> desktop.ipc | Code reads only shared project metadata, never Iris snapshots. | workspace | workspace.guard
'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const {randomUUID}=require('node:crypto');
const key = /^proj-[a-z0-9][a-z0-9_-]{0,62}$/;
const clean = name => String(name??'').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').trim().replace(/[. ]+$/g,'').slice(0,126);
async function readJSON(file,missing){
  try{
    const info=await fs.lstat(file);
    if(!info.isFile()||info.isSymbolicLink())throw Error();
    return JSON.parse(await fs.readFile(file,'utf8'));
  }
  catch(e){if(e.code==='ENOENT')return missing;throw Error('工作区记录暂时不可读，已保留原件');}
}

async function atomic(file,bytes,beforeCommit){
  const tmp=file+'.'+randomUUID()+'.tmp';
  const handle=await fs.open(tmp,'wx',0o600);
  try{
    try{await handle.writeFile(bytes);await handle.sync();}finally{await handle.close();}
    if(beforeCommit)await beforeCommit();
    await fs.rename(tmp,file);
  }finally{await fs.unlink(tmp).catch(()=>{});}
}
async function plainDirectory(dir,readOnly=false){
  if(!readOnly)await fs.mkdir(dir,{recursive:true});
  const st=await fs.lstat(dir);
  if(!st.isDirectory()||st.isSymbolicLink())throw Error('项目目录已更改');
}

// Keep legacy IDs and the one on-disk index. Serialize first use even if the
// user switches applications while the other page is still mounting.
const pending=new Map(),observing=new Map();
function projectIndex(dataRoot){
  const root=path.join(dataRoot,'projects');
  const index=path.join(dataRoot,'projects.json');
  const resolved=path.resolve(index);
  const queue=process.platform==='win32'?resolved.toLowerCase():resolved;
  async function catalog(){
    const value=await readJSON(index,{version:1,current:null,projects:[]});
    if(value.version!==1||!Array.isArray(value.projects)||value.projects.some(p=>!key.test(p.id)))throw Error('项目目录需要恢复');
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

  // Queue only metadata checkpoints, never a picker or Core RPC. Readers
  // from different Code/Iris instances share one short-lived selection fence.
  async function withCurrent(id,authorize,run){
    const readers=observing.get(queue)||new Set();
    const ticket={stale:false};
    readers.add(ticket);observing.set(queue,readers);
    const check=()=>serialize(async()=>{
      if(ticket.stale||!id||(await catalog()).current!==id)throw Error('编程项目已切换');
      authorize();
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

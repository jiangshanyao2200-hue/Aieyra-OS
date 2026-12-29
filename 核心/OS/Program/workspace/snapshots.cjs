// AI-CHAIN: workspace.canvas -> desktop.ipc | Keep one previous scene and the exact change to its committed successor.
'use strict';
const fs=require('node:fs/promises');
const {constants:fsConstants}=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {TextDecoder}=require('node:util');

const hash=data=>createHash('sha256').update(data).digest('hex');
const limit=32*1024*1024;
const liveTransfers=new Set();
const digest=scene=>hash(JSON.stringify(scene));
const seal=(scene,revision)=>({revision,scene,scene_sha256:digest(scene)});
const damaged=()=>Error('画布快照校验失败，请重新打开项目恢复。原件已保留');
async function bytes(file){
  const maxBytes=limit+16384;
  let fh=null;
  try{
    const lst=await fs.lstat(file,{bigint:true});
    if(!lst.isFile()||lst.isSymbolicLink()||lst.nlink>1n||lst.size>BigInt(maxBytes))
      throw Error('画布快照位置或大小异常，原件已保留');
    fh=await fs.open(file,fsConstants.O_RDONLY|(fsConstants.O_NOFOLLOW||0)|(fsConstants.O_NONBLOCK||0));
    const st=await fh.stat({bigint:true});
    if(!st.isFile()||st.nlink>1n||st.size>BigInt(maxBytes))
      throw Error('画布快照位置或大小异常，原件已保留');
    if((lst.ino!==0n||st.ino!==0n)&&(lst.ino!==st.ino||lst.dev!==st.dev))
      throw Error('画布快照位置或大小异常，原件已保留');
    const chunks=[];let total=0;const buf=Buffer.allocUnsafe(Math.min(65536,maxBytes+1));
    for(;;){
      const {bytesRead}=await fh.read(buf,0,Math.min(buf.length,maxBytes+1-total),null);
      if(bytesRead<=0)break;
      total+=bytesRead;
      if(total>maxBytes)throw Error('画布快照位置或大小异常，原件已保留');
      chunks.push(Buffer.from(buf.subarray(0,bytesRead)));
    }
    return Buffer.concat(chunks,total);
  }catch(e){
    if(e.code==='ENOENT')return null;
    if(e.code==='ELOOP')throw Error('画布快照位置或大小异常，原件已保留');
    throw e;
  }finally{
    if(fh)await fh.close().catch(()=>{});
  }
}
function decode(raw,id,validate){
  if(!raw)return null;
  let doc;
  try{doc=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw));}catch{throw damaged();}
  // Never treat another project or a newer schema as a damaged old snapshot.
  if(doc?.scene?.projectId&&doc.scene.projectId!==id)
    throw Object.assign(Error('画布归属异常，已保留全部快照'),{foreign:true});
  if(doc?.scene?.canvasSchemaVersion>1)
    throw Object.assign(Error('需要新版程序来打开这份画布，原件已保留'),{foreign:true});
  if(!doc||typeof doc!=='object'||Array.isArray(doc)||!doc.scene||typeof doc.scene!=='object'||Array.isArray(doc.scene)||
     !Number.isSafeInteger(doc.revision)||doc.revision<0||
     doc.scene_sha256!==undefined&&doc.scene_sha256!==digest(doc.scene))throw damaged();
  validate(doc.scene,id);
  return doc;
}
function delta(previous,next){
  const source=previous?.scene||{};
  const changed=Object.entries(next.scene).filter(([k,v])=>
    !Object.hasOwn(source,k)||JSON.stringify(v)!==JSON.stringify(source[k]));
  return {schema:1,projectId:next.scene.projectId,base:previous?.revision||0,
    parent:digest(source),revision:next.revision,scene_sha256:next.scene_sha256,
    keys:Object.keys(next.scene),values:Object.fromEntries(changed)};
}
function replay(previous,patch,id,validate){
  const source=previous?.scene||{};
  if(patch?.schema!==1||patch.projectId!==id||!Array.isArray(patch.keys)||
     patch.base!==(previous?.revision||0)||patch.revision!==patch.base+1||
     patch.parent!==digest(source)||!patch.values)return null;
  const entries=[];
  for(const k of patch.keys){
    if(typeof k!=='string'||!Object.hasOwn(patch.values,k)&&!Object.hasOwn(source,k))return null;
    entries.push([k,Object.hasOwn(patch.values,k)?patch.values[k]:source[k]]);
  }
  const next=seal(Object.fromEntries(entries),patch.revision);
  if(next.scene_sha256!==patch.scene_sha256)return null;
  validate(next.scene,id);
  return next;
}

module.exports=function snapshots(validate,atomic,asset){
  // A completed deletion is also the new recovery baseline. Neither a
  // damaged primary nor a lost delta may bring a recycled file back.
  async function finalizeRemoval(dir,next){
    const base=seal(next.scene,next.revision-1);
    await atomic(path.join(dir,'scene.previous.json'),JSON.stringify(base));
    await atomic(path.join(dir,'scene.delta.json'),JSON.stringify(delta(base,next)));
    await atomic(path.join(dir,'scene.json'),JSON.stringify(next));
    return next;
  }
  async function present(dir,file){
    if(typeof file!=='string'||!asset.test(file))throw damaged();
    const assets=path.join(dir,'assets'),st=await fs.lstat(assets,{bigint:true});
    if(!st.isDirectory()||st.isSymbolicLink())throw damaged();
    try{
      const fst=await fs.lstat(path.join(assets,file),{bigint:true});
      if(!fst.isFile()||fst.isSymbolicLink()||fst.nlink>1n)throw damaged();
      return true;
    }
    catch(err){if(err.code==='ENOENT')return false;throw err;}
  }
  // Resolve a crash either side of the shell call from local evidence.
  // Never repeat a shell operation while opening the project.
  async function reconcile(dir,id,doc){
    const {file,parent}=doc.pendingTrash;
    if(!await present(dir,file))return finalizeRemoval(dir,seal(doc.scene,doc.revision));
    const prior=decode(await bytes(path.join(dir,'scene.previous.json')),id,validate);
    if(!prior||prior.revision!==doc.revision-1||digest(prior.scene)!==parent)throw damaged();
    await atomic(path.join(dir,'scene.json'),JSON.stringify(prior));
    return prior;
  }
  async function remove(dir,p,transfer){
    const previous=await load(dir,p.projectId);
    if(!previous||p.revision!==previous.revision||p.parent!==previous.scene_sha256)
      throw Error('画布已更新，请重新选择图片');
    const next=seal(validate(p.scene,p.projectId),previous.revision+1);
    const file=path.join(dir,'scene.json');
    const pending=transfer?{...next,pendingTrash:{file:transfer.file,parent:digest(previous.scene)}}:next;
    const body=JSON.stringify(pending);
    if(Buffer.byteLength(body)>limit)throw Error('画布记录过大，原件已保留');
    if(!transfer)return finalizeRemoval(dir,next);
    if(liveTransfers.has(file))throw Error('这张画布正在回收图片');
    liveTransfers.add(file);
    try{
      // Stage both outcomes before handing the one verified path to the OS.
      await atomic(path.join(dir,'scene.previous.json'),JSON.stringify(previous));
      await atomic(file,body);
      try{
        await transfer.move();
        if(await present(dir,transfer.file))throw Error('系统未移走图片，已保留原件');
      }catch(error){
        const result=await reconcile(dir,p.projectId,pending);
        if(result.revision!==previous.revision)throw Error('原图已移出，请重新打开画布并核对回收站');
        throw error;
      }
      try{return await finalizeRemoval(dir,next);}
      catch{throw Error('图片已移出，画布保存未完成。请重新打开项目核对结果');}
    }finally{liveTransfers.delete(file);}
  }
  async function load(dir,id,repair=false){
    const file=path.join(dir,'scene.json');
    const current=await bytes(file);
    if(current){
      let doc;
      try{doc=decode(current,id,validate);}
      catch(e){if(e.foreign||!repair)throw e;}
      if(doc?.pendingTrash){
        if(!repair||liveTransfers.has(file))throw Error('图片删除尚待核对，请重新打开项目');
        return reconcile(dir,id,doc);
      }
      if(doc)return doc;
    }
    const prior=await bytes(path.join(dir,'scene.previous.json'));
    const journal=await bytes(path.join(dir,'scene.delta.json'));
    if(!current&&!prior&&!journal)return null;
    if(!repair)throw damaged();
    const previous=decode(prior,id,validate);
    let next=null;
    if(journal){
      try{next=replay(previous,JSON.parse(journal.toString('utf8')),id,validate);}catch{}
    }
    const recovered=next?'delta':'previous';
    // A fallback must not re-use either the original or the failed writer's revision.
    if(!next&&previous)next=seal(previous.scene,previous.revision+2);
    if(!next)throw damaged();
    if(current)await atomic(path.join(dir,'scene.damaged-'+hash(current)+'.json'),current);
    await atomic(file,JSON.stringify(next));
    return {...next,recovered};
  }
  async function save(dir,p,beforeCommit){
    const previous=await load(dir,p.projectId);
    const revision=previous?.revision||0;
    if(p.revision!==revision)throw Error('已有更新的画布，已阻止覆盖。请重新加载');
    validate(p.scene,p.projectId,{saving:true});
    // Normalize optional fields once so the stored digest, key order and
    // incremental record match the exact bytes a restart will read.
    const scene=JSON.parse(JSON.stringify(p.scene));
    const next=seal(scene,revision+1);
    const body=JSON.stringify(next);
    if(Buffer.byteLength(body)>limit)throw Error('画布记录过大，原图应保留在素材库');
    if(previous)await atomic(path.join(dir,'scene.previous.json'),JSON.stringify(previous));
    await atomic(path.join(dir,'scene.json'),body,beforeCommit);
    // Commit the delta last. A failed or cancelled move must never reappear
    // after a crash. A secondary-copy failure cannot undo a committed edit.
    try{
      await atomic(path.join(dir,'scene.delta.json'),JSON.stringify(delta(previous,next)));
      return {revision:next.revision};
    }catch{return {revision:next.revision,backupPending:true};}
  }
  return {load,save,remove};
};

// AI-CHAIN: workspace.canvas -> desktop.ipc | The user can recycle one verified project image. An order is never a filesystem capability.
'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');

const changed=()=>Error('图片、版本或画布已改变，请重新选择');

async function detach(scene,card,version){
  const {detachCards}=await import('./scene.mjs');
  const {placementId,artifactId}=card;
  scene.placed??={};
  detachCards(scene,[placementId]);
  if(scene.reference?.placementId===placementId||scene.reference?.related?.some(r=>r.placementId===placementId))scene.reference=null;

  // Keep the paid-order receipt and its placement marker. It prevents a
  // reopened canvas from inserting the same delivery a second time.
  if(typeof version.requestId==='string'&&/^canvas-[a-z0-9][a-z0-9_-]{0,82}$/.test(version.requestId)){
    scene.placed[version.requestId]??={placementId,artifactId,versionId:version.versionId};
  }
  // A pasted placement shares its master's whole version list. Deleting a
  // placement cannot invalidate the other placement's immutable references.
  if(scene.placements.some(p=>p.artifactId===artifactId)||scene.bin?.some(row=>row.card.artifactId===artifactId))return true;
  const art=scene.artifacts[artifactId];
  art.versions=art.versions.filter(v=>v!==version);
  if(art.adoptedVersionId===version.versionId)delete art.adoptedVersionId;
  if(!art.versions.length)delete scene.artifacts[artifactId];
  if(scene.reference?.artifactId===artifactId)scene.reference=null;
  return Object.values(scene.artifacts).some(a=>a.versions.some(v=>v.file===version.file));
}

function checkReceipts(scene,card,version,jobs){
  let shared=false;
  for(const j of jobs){
    if(j.recordUnavailable)throw Error('有绘图记录无法核对，已保留原图');
    if(scene.placed?.[j.id]||j.state==='failed'||j.state==='cancelled')continue;
    const refs=j.reference?[j.reference,...j.reference.related||[]]:[];
    if(refs.some(r=>r.artifactId===card.artifactId&&r.versionId===version.versionId)){
      throw Error(j.output?'请先放置这次重绘的结果，再删除原图':'绘图任务正在使用此图，请等待任务结束后再删除');
    }
    // An unplaced delivery owns the imported bytes in its own right.
    if(j.output?.file===version.file||refs.some(r=>r.file===version.file))shared=true;
  }
  return shared;
}

module.exports=function createTrash({dataRoot,trashItem,project,catalog,snapshots,plainDirectory,intact,imageKind}){
  // Called only from the desktop serial writer. Only identifiers and the
  // observed revision are accepted; the shell path comes from the snapshot.
  return async function trash({projectId,placementId,artifactId,versionId,revision},orders){
    if(!Number.isSafeInteger(revision)||revision<0||(await catalog()).current!==projectId)throw changed();
    const dir=await project(projectId,true);
    const saved=await snapshots.load(dir,projectId);
    if(!saved||saved.revision!==revision)throw changed();
    const scene=saved.scene;
    const card=Array.isArray(scene?.placements)?scene.placements.find(p=>p.placementId===placementId):null;
    if(!card||card.artifactId!==artifactId||card.activeVersionId!==versionId)throw changed();
    const version=scene.artifacts?.[artifactId]?.versions?.find(v=>v.versionId===versionId);
    if(!version||typeof version.file!=='string'||!version.file||typeof version.sha256!=='string')throw changed();
    const {file,sha256}=version;
    if(file==='.'||file==='..'||file.includes('/')||file.includes('\\')||path.basename(file)!==file)throw changed();
    const target=path.join(dir,'assets',file);
    async function stamp(){
      if(!path.isAbsolute(dataRoot)||(await catalog()).current!==projectId||await project(projectId,true)!==dir)throw changed();
      await plainDirectory(dataRoot,true);
      await plainDirectory(path.dirname(target),true);
      const expected=path.join(await fs.realpath(dataRoot),'projects',projectId,'assets',file);
      if(path.relative(expected,await fs.realpath(target)))throw changed();
      const st=await fs.lstat(target,{bigint:true});
      if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1n)throw changed();
      return [st.dev,st.ino,st.size,st.mtimeNs,st.ctimeNs].join('/');
    }
    const original=await stamp();
    if(imageKind(await intact(target,sha256))!==path.extname(file).slice(1))throw changed();
    let shared=await detach(scene,card,version);
    if(!scene.placements.some(p=>p.artifactId===artifactId)){
      const jobs=await orders.list(projectId);
      for(const job of orders.active.values())if(job.projectId===projectId)jobs.push(job);
      shared=checkReceipts(scene,card,version,jobs)||shared;
    }
    if(!shared&&typeof trashItem!=='function')throw Error('系统回收站不可用，已保留原图');
    const move=async()=>{
      if(await stamp()!==original)throw changed();
      try{await trashItem(target);}
      catch{throw Error('未能确认移入回收站，请检查系统回收站');}
    };
    const result=await snapshots.remove(dir,{projectId,scene,revision,parent:saved.scene_sha256},shared?null:{file,move});
    if(!shared){
      // Best-effort removal of 512px preview thumbnail after committed unshared delete so deleted image pixels do not linger.
      try{
        const previewPath=target+'.preview';
        await plainDirectory(dataRoot,true);
        await plainDirectory(path.dirname(target),true);
        const expectedPreview=path.join(await fs.realpath(dataRoot),'projects',projectId,'assets',file+'.preview');
        if(!path.relative(expectedPreview,await fs.realpath(previewPath))){
          const pst=await fs.lstat(previewPath,{bigint:true});
          if(pst.isFile()&&!pst.isSymbolicLink()&&pst.nlink===1n)await fs.unlink(previewPath);
        }
      }catch{}
    }
    return {scene,revision:result.revision,shared};
  };
};

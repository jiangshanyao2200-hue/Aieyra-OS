// AI-CHAIN: workspace.canvas -> desktop.ipc | Character sheets are independent of the lifetime of the source project.
'use strict';
const path=require('node:path');
const fs=require('node:fs/promises');
const {constants:fsc}=require('node:fs');
const {createHash,randomUUID}=require('node:crypto');
const {plainDirectory,readJSON,atomic}=require('../../Client/Desktop/host/project-index.cjs');
const hash=value=>createHash('sha256').update(value).digest('hex');
const required=(value,max,label)=>{
  if(typeof value!=='string'||!value.trim()||value.length>max)throw Error('请填写'+label+'，最多 '+max+' 字');
  return value.trim();
};
function find(rows,id){
  const row=Array.isArray(rows)?rows.find(r=>r&&r.id===id):null;
  if(!row)throw Error('角色库已改变，请重新打开');
  return row;
}

// Resolve the *displayed* version, in container order. Never accept files, paths
// or per-image prompts from the archive form. A reflow alone need not invalidate it.
function selection(scene,{containerId,placementId}){
  if(!scene||!!containerId===!!placementId)throw Error('请在画布上选择图片或容器');
  const group=containerId&&scene.folders.find(f=>f.containerId===containerId);
  const ids=containerId?group?.ids:[placementId];
  const cards=new Map(scene.placements.map(p=>[p.placementId,p]));
  if(!ids?.length||ids.length!==new Set(ids).size||group&&ids.length!==scene.placements.filter(p=>p.containerId===containerId).length)
    throw Error('容器已改变或没有图片');
  const samples=ids.map(id=>{
    const p=cards.get(id),art=scene.artifacts[p?.artifactId];
    const v=art?.versions.find(v=>v.versionId===p.activeVersionId);
    if(!v||group&&p.containerId!==containerId)throw Error('图片已改变，请重新选择');
    return {name:art.name,file:v.file,width:v.width,height:v.height,bytes:v.bytes,
      prompt:v.prompt||'',promptDraft:v.promptDraft||'',characterPrompt:v.characterPrompt||''};
  });
  const prompts=new Set(samples.map(s=>s.characterPrompt||s.promptDraft||s.prompt).filter(Boolean));
  const name=group?group.name:samples[0].name.replace(/\.(png|jpe?g|webp)$/i,'');
  return {name:name.slice(0,80),grouped:!!group,samples,prompt:prompts.size===1?[...prompts][0]:'',
    signature:hash(JSON.stringify([scene.projectId,ids,samples]))};
}

function createCharacterStore({store,dataRoot,decodeImage}){
  const dir=path.join(dataRoot,'characters'),manifest=path.join(dir,'index.json');
  const filename=id=>{
    if(typeof id!=='string'||!/^[-a-f0-9]{36}$/.test(id))throw Error('角色样图编号无效');
    return path.join(dir,id+'.sample');
  };
  async function bytes(sample){
    const maxSample=64*1024*1024;
    if(!sample||typeof sample.file!=='string'||!sample.file.includes('.')||!Number.isSafeInteger(sample.bytes)||sample.bytes<0||sample.bytes>maxSample)throw Error('样图不可用');
    await plainDirectory(dir,true);
    const file=filename(sample.id);
    const expectedSize=BigInt(sample.bytes);
    const stat=await fs.lstat(file,{bigint:true});
    if(!stat.isFile()||stat.isSymbolicLink()||stat.nlink!==1n||stat.size!==expectedSize||stat.size>BigInt(maxSample))throw Error('样图不可用');
    const fh=await fs.open(file,fsc.O_RDONLY|(fsc.O_NOFOLLOW||0));
    let data;
    try{
      const fst=await fh.stat({bigint:true});
      if(!fst.isFile()||fst.nlink!==1n||fst.dev!==stat.dev||fst.ino!==stat.ino||fst.size!==expectedSize||fst.size>BigInt(maxSample))throw Error('样图不可用');
      const chunks=[];let total=0;const buf=Buffer.allocUnsafe(65536);
      for(;;){
        const {bytesRead}=await fh.read(buf,0,Math.min(buf.length,maxSample+1-total),null);
        if(!bytesRead)break;
        total+=bytesRead;
        if(total>maxSample)throw Error('样图不可用');
        chunks.push(Buffer.from(buf.subarray(0,bytesRead)));
      }
      data=Buffer.concat(chunks,total);
      const post=await fs.lstat(file,{bigint:true});
      if(!post.isFile()||post.isSymbolicLink()||post.dev!==fst.dev||post.ino!==fst.ino)throw Error('样图不可用');
    }finally{await fh.close().catch(()=>{});}
    if(data.length!==sample.bytes||hash(data)!==sample.file.split('.')[0])throw Error('样图已改变');
    return data;
  }
  const discard=files=>Promise.allSettled(files.map(file=>fs.unlink(file)));
  async function operate(p){
    if((await store.catalog()).current!==p.projectId)throw Error('画布已切换，请重新打开角色库');
    await plainDirectory(dir);
    const data=await readJSON(manifest,{version:1,revision:0,folders:[],items:[]});
    if(data.version!==1||!Number.isSafeInteger(data.revision)||!Array.isArray(data.folders)||!Array.isArray(data.items))
      throw Error('角色库记录不可用，原件已保留');
    const {items,folders}=data;
    if(p.op==='list')return data;
    if(p.op==='prepare')return {data,draft:selection(await store.scene(p.projectId),p)};
    if(p.op==='preview'){
      const sample=find(find(items,p.id).samples,p.sampleId);
      const thumb=decodeImage(await bytes(sample),{size:p.large?960:384,thumbnail:false});
      return {url:'data:image/png;base64,'+thumb.data.toString('base64')};
    }
    if(data.revision!==p.revision)throw Error('角色库已更新，请重新打开再试');
    if(p.op==='place'){
      const item=find(items,p.id),media=[];
      const samples=p.sampleId===undefined?item.samples:[find(item.samples,p.sampleId)];
      for(const sample of samples){
        const image=await store.importBytes(p.projectId,await bytes(sample),sample.name);
        media.push({...image,prompt:sample.prompt,promptDraft:sample.promptDraft,characterPrompt:item.prompt});
      }
      return {name:item.name,grouped:p.sampleId===undefined&&item.grouped,media};
    }
    const staged=[],retired=[];
    try{
      switch(p.op){
        case 'archive':case 'edit':{
          const folderId=p.folderId||'';
          if(folderId)find(folders,folderId);
          const fields={folderId,name:required(p.name,80,'角色名称'),prompt:required(p.prompt,24000,'角色提示词'),updated:Date.now()};
          if(p.op==='edit'){
            const item=find(items,p.id);
            Object.assign(item,fields);
            if(p.coverId)item.coverId=find(item.samples,p.coverId).id;
            break;
          }
          const draft=selection(await store.scene(p.projectId),p);
          if(draft.signature!==p.signature)throw Error('画布图片或提示词已变化，请重新存档');
          const samples=[];
          for(const sample of draft.samples){
            const raw=await store.read(p.projectId,sample.file);
            const id=randomUUID(),target=filename(id);
            await atomic(target,raw);staged.push(target);
            samples.push({...sample,id,bytes:raw.length});
          }
          const coverIdx=Number.isInteger(p.coverIndex)&&p.coverIndex>=0&&p.coverIndex<samples.length?p.coverIndex:0;
          const cover=samples[coverIdx];
          items.unshift({id:randomUUID(),...fields,grouped:draft.grouped,coverId:cover.id,samples});
          break;
        }
        case 'delete':{
          const item=find(items,p.id);
          for(const sample of item.samples)retired.push(filename(sample.id));
          items.splice(items.indexOf(item),1);break;
        }
        case 'folder-create':case 'folder-rename':{
          const name=required(p.name,48,'文件夹名称');
          if(folders.some(f=>f.name===name&&f.id!==(p.op==='folder-rename'?p.id:null)))throw Error('已有同名文件夹');
          if(p.op==='folder-create')folders.push({id:randomUUID(),name});
          else find(folders,p.id).name=name;
          break;
        }
        case 'folder-remove':{
          folders.splice(folders.indexOf(find(folders,p.id)),1);
          for(const item of items)if(item.folderId===p.id)item.folderId='';
          break;
        }
        default:throw Error('未知角色库操作');
      }
      data.revision++;
      await atomic(manifest,JSON.stringify(data));
    }catch(error){await discard(staged);throw error;}
    // Only retire our own independent files once the new manifest is durable.
    const removed=await discard(retired);
    if(removed.some(r=>r.status==='rejected'))data.warning='角色已移除，部分样图副本暂时无法清理';
    return data;
  }
  return p=>store.serial(()=>operate(p));
}
module.exports={createCharacterStore};

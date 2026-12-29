'use strict';
// AI-CHAIN: workspace.canvas -> desktop.ipc | Paired chats pin references to immutable versions inside their own project. | partners | partners.scope
const fs=require('node:fs/promises');
const {createHash}=require('node:crypto');
const {validateProgramContext}=require('../contract/reference-context.cjs');
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const clean=s=>String(s||'').replace(/[\x00-\x1f]/g,' ').slice(0,164);
const coord=/^-?[A-Z]{1,7}-?[1-9]\d{0,7}$/;
const unavailable=()=>Error('画布引用已更改或不属于当前项目，请重新选择');
const source=(p,v)=>[p.placementId,p.artifactId,v.versionId,p.coordRef].join('/');
function locate(scene,node){
 // Earlier drafts stored the id alone when the expert was fixed at A1.
 // Preserve their signature even after the avatar has moved.
 if(node==='artist-default')return {actor_id:node,readFromCoord:'A1'};
 if(node.startsWith('artist-default/')&&coord.test(node.slice(15)))
  return {actor_id:'artist-default',readFromCoord:node.slice(15)};
 const [placement_id,artifact_id,version_id,readFromCoord,...rest]=node.split('/');
 const v=scene.artifacts?.[artifact_id]?.versions?.find(v=>v.versionId===version_id);
 const current=scene.placements.find(p=>p.placementId===placement_id);
 if(rest.length||!v||!coord.test(readFromCoord)||!current||current.artifactId!==artifact_id||
  !/^[a-f0-9]{64}\.(?:png|jpg|webp)$/.test(v.file)||!v.file.startsWith(v.sha256+'.'))throw unavailable();
 return {placement_id,artifact_id,version_id,readFromCoord,sha256:v.sha256};
}
function pin(project,scene,{id,title,sourceNodeIds}){
 const nodes=sourceNodeIds.map(node=>locate(scene,node));
 return {id,title,sourceProjectId:project.id,sourceProjectName:project.name,sourceNodeIds,
  signature:hash([project.id,id,title,nodes]),revision:1,count:nodes.length};
}
async function listing(project,scene){
 if(!scene)return [];
 const {gridAt,nextOrdinal,cardAddress,ensureNumbers}=await import('./address.mjs');
 ensureNumbers(scene);
 const byId=new Map(),rows=[],counts=new Map();
 for(const p of scene.placements){
  const item=scene.artifacts[p.artifactId];
  const chosen=p.pinnedVersionId||item.adoptedVersionId||p.activeVersionId;
  const index=nextOrdinal(counts,p.coordRef);
  for(const v of item.versions){
   const primary=v.versionId===chosen;
   const row={id:p.placementId+'@'+v.versionId,kind:'image',coord:cardAddress(scene,p),file:v.file,
    title:cardAddress(scene,p)+'  '+clean(item.name)+'  '+v.versionId+(item.adoptedVersionId===v.versionId?' ★':''),
    index,name:clean(item.name),
    sourceNodeIds:[source(p,v)],versionId:v.versionId,alternate:!primary,artifactId:p.artifactId};
   rows.push(row);if(primary)byId.set(p.placementId,row);
  }
 }
 for(const f of scene.folders){
  const ids=(Array.isArray(f.ids)?f.ids:[]).map(k=>byId.get(k)?.sourceNodeIds[0]).filter(Boolean);
  if(ids.length&&ids.length<=40)rows.push({id:f.containerId,kind:'folder',coord:cardAddress(scene,f),name:clean(f.name),
    title:cardAddress(scene,f)+'  '+clean(f.name)+'  '+ids.length+' 件',sourceNodeIds:ids});
 }
 const place=scene.expert?gridAt(scene.expert):'A1';
 if(coord.test(place))rows.push({id:'artist-default',kind:'expert',coord:'',name:'Iris 绘图专家',
  title:'Iris · 绘图专家',sourceNodeIds:['artist-default/'+place]});
 return rows.sort((a,b)=>Number(!!a.alternate)-Number(!!b.alternate));
}
function resolve(project,scene,context){
 const data=validateProgramContext(context);
 if(!data||!scene||scene.projectId!==project.id)throw unavailable();
 const nodes=[];
 for(const ref of data.references){
  if(ref.sourceProjectId!==project.id||ref.revision!==1||ref.signature!==pin(project,scene,ref).signature)throw unavailable();
  for(const key of ref.sourceNodeIds)nodes.push(locate(scene,key));
 }
 // Never embed raw filenames, filesystem locations or a new version on retry.
 return '\n〔只读画布引用。需要像素时按编号使用 canvas 的 view 操作〕\n'+JSON.stringify({project_id:project.id,items:nodes});
}
function createProjectReferences({load,store,decodeImage}){
 const thumbnails=new Map();
 async function thumbnail(projectId,file){
  const key=projectId+'/'+file;
  if(thumbnails.has(key)){
   if(typeof store.media==='function'){
    try{
     const target=await store.media(projectId,file);
     const st=await fs.lstat(target,{bigint:true});
     if(!st.isFile()||st.isSymbolicLink()||st.nlink>1n){thumbnails.delete(key);return '';}
    }catch{thumbnails.delete(key);return '';}
   }
   return thumbnails.get(key);
  }
  const {data}=decodeImage(await store.read(projectId,file),{size:72,thumbnail:false});
  if(!data||data.length>64*1024)return '';
  if(thumbnails.size>=64)thumbnails.delete(thumbnails.keys().next().value);
  const url='data:image/png;base64,'+data.toString('base64');thumbnails.set(key,url);return url;
 }
 return {
  async options(p){
   const {project,scene}=await load(p.project_id);
   if(p.projectId&&p.projectId!==project.id)throw unavailable();
   const rows=await listing(project,scene);
   if(p.referenceId){
    const row=rows.find(r=>r.id===p.referenceId);
    if(!row)throw unavailable();
    return {ok:true,projectId:project.id,reference:pin(project,scene,row)};
   }
   const list=[];let remaining=16;
   for(const {file,sourceNodeIds,...row} of rows){
    if(file&&!row.alternate&&remaining-->0)row.thumbnail=await thumbnail(project.id,file).catch(()=>'');
    list.push(row);
   }
   return {ok:true,projectId:project.id,references:list};
  },
  async context(projectId,data){
   const {project,scene}=await load(projectId);
   return resolve(project,scene,data);
  }
 };
}
module.exports={createProjectReferences};

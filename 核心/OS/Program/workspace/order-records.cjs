// Keep a second verifiable copy of an order in its own project. A scene
// never authorizes a model dispatch and cannot stand in for a lost receipt.
'use strict';
const fs=require('node:fs/promises');
const {createHash,randomUUID}=require('node:crypto');
const {atomic}=require('./desktop-store.cjs');

const checksum=doc=>createHash('sha256').update(JSON.stringify(doc)).digest('hex');
const damaged=()=>Object.assign(Error('绘图记录无法校验，原件已保留'),{damaged:true});
const unavailable=()=>Error('绘图记录暂时不可读，原件已保留');
const missing=async file=>{
  try{await fs.lstat(file);return false;}
  catch(e){if(e.code==='ENOENT')return true;throw unavailable();}
};
async function bytes(file){
  try{
    const info=await fs.lstat(file);
    if(!info.isFile()||info.isSymbolicLink()||info.size>8*1024*1024)throw unavailable();
    return await fs.readFile(file);
  }catch(e){if(e.code==='ENOENT')return null;throw unavailable();}
}
function decode(buffer,projectId,id,{summary=false,copy=false}={}){
  let doc;
  try{doc=JSON.parse(buffer.toString('utf8'));}catch{throw damaged();}
  if(!doc||typeof doc!=='object'||Array.isArray(doc))throw damaged();
  const {orderSeal,...job}=doc,{owner}=job;
  // Reject known foreign records and unknown formats before considering
  // recovery. A hash identifies accidental corruption, not user authority.
  if(orderSeal!==undefined&&orderSeal?.version!==1)
    throw Error('请用新版程序核对绘图记录，原件已保留');
  if(job.projectId!==projectId||job.id!==id||owner?.project_id!==projectId||
    owner.actor_id!=='artist-default'||!owner.session_id||
    (owner.region_id!==undefined||!summary)&&owner.region_id!=='artist-default'||
    job.reference&&job.reference.projectId!==projectId)
    throw Error('绘图记录归属不一致，原件已保留');
  if((orderSeal||copy)&&orderSeal?.sha256!==checksum(job))throw damaged();
  if(typeof job.prompt!=='string'||!job.prompt.trim()||typeof job.state!=='string'||
     !Number.isSafeInteger(job.started)||!Number.isSafeInteger(job.changed)||
     !summary&&(!job.model?.profile_id||!job.model?.model_id||!job.model?.config_revision||
       !job.artifactId||job.reference&&!job.placementId||!job.coord))throw damaged();
  return job;
}
async function restore(file,original,backup){
  if(original){
    const current=await bytes(file);
    if(!current?.equals(original))throw unavailable();
    await fs.rename(file,file+'.damaged-'+randomUUID());
  }
  await atomic(file,backup,async()=>{if(!await missing(file))throw unavailable();});
}
async function readOrder(file,projectId,id,{summary=false,repair=false}={}){
  const raw=await bytes(file);
  if(raw){
    try{return decode(raw,projectId,id,{summary});}
    catch(e){if(!e.damaged)throw e;}
  }
  const copy=await bytes(file+'.safe');
  if(!copy){if(!raw)return null;throw damaged();}
  const job=decode(copy,projectId,id,{summary,copy:true});
  if(repair){
    await restore(file,raw,copy);
    return {...job,restored:true};
  }
  return job;
}

async function writeOrder(file,job){
  const record={...job};
  delete record.restored;
  const sealed=JSON.stringify({...record,orderSeal:{version:1,sha256:checksum(record)}});
  // A reservation must still be readable if the process exits before create.
  decode(Buffer.from(sealed),record.projectId,record.id);
  await atomic(file,sealed);
  // The primary has committed. A secondary failure must not make a caller
  // interpret this successful commit as permission to generate another image.
  try{
    const previous=await bytes(file+'.safe');
    if(previous)decode(previous,job.projectId,job.id,{copy:true});
    await atomic(file+'.safe',sealed);
    return true;
  }catch{return false;}
}
module.exports={readOrder,writeOrder};

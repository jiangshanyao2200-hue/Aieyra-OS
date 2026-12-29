// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: fs; cfg; filename; read; select
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/session-model.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const cfg=require('./config.cjs'),pool=require('./model-pool.cjs');
const {replaceConfigFile}=require('../../../Core/platform/config-file.cjs');
function assertOrdinaryAncestors(target){
 if(typeof target!=='string'||!target||/[\x00-\x1f\x7f]/.test(target)||/^(?:[\\/]{2}|\\\?\?\\)/.test(target)||/(?:^|[\\/])\.\.(?:$|[\\/])/.test(target))throw Error('invalid selection');
 const parts=[];
 for(let cur=path.resolve(target);;cur=path.dirname(cur)){parts.push(cur);if(path.dirname(cur)===cur)break;}
 for(let i=parts.length-1;i>=0;i--){
  let st;try{st=fs.lstatSync(parts[i],{bigint:true});}catch(e){if(e.code==='ENOENT')break;throw e;}
  if(st.isSymbolicLink())throw Error('invalid selection');
 }
}
function filename(file,session){
 if(typeof file!=='string'||!file||/[\x00-\x1f\x7f]/.test(file)||/^(?:[\\/]{2}|\\\?\?\\)/.test(file)||/(?:^|[\\/])\.\.(?:$|[\\/])/.test(file))throw Error('配置路径无效');
 if(typeof session!=='string'||!session||Buffer.byteLength(session)>256||/[\x00-\x1f\x7f]/.test(session))throw Error('会话标识无效');
 return path.join(file+'.sessions',crypto.createHash('sha256').update(session).digest('hex')+'.json');
}
function read(file,session){
 if(!session)return {version:'missing',profile_id:''};
 try{
  const target=filename(file,session);
  assertOrdinaryAncestors(target);
  const st=fs.lstatSync(target,{bigint:true});
  if(st.isSymbolicLink()||!st.isFile()||st.nlink>1n||st.size>64n*1024n)throw Error('invalid selection');
  const fd=fs.openSync(target,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
  let raw;
  try{
   const fst=fs.fstatSync(fd,{bigint:true});
   if(!fst.isFile()||fst.nlink>1n||fst.size>64n*1024n||(st.ino!==0n&&fst.ino!==0n&&(fst.dev!==st.dev||fst.ino!==st.ino)))throw Error('invalid selection');
   const buf=Buffer.allocUnsafe(64*1024+1);let total=0;
   for(;;){const n=fs.readSync(fd,buf,total,buf.length-total,null);if(n<=0)break;total+=n;if(total>64*1024)throw Error('invalid selection');}
   raw=buf.subarray(0,total);
  }finally{fs.closeSync(fd);}
  const v=JSON.parse(raw);
  if(!v||typeof v!=='object'||Array.isArray(v)||v.schema_version!==1||typeof v.profile_id!=='string'||v.profile_id.length>256)throw Error('invalid selection');
  return {...v,version:crypto.createHash('sha256').update(raw).digest('hex')};
 }catch(e){if(e.code==='ENOENT')return {version:'missing',profile_id:''};throw Error('会话模型选择文件损坏，请检查后重新选择；未回退到其他模型');}
}
function select(file,session,id,expected,expectedSession){
 if(!expected||!expectedSession)return {ok:false,code:'version_required',errors:['请先读取配置及 session_version，再切换会话模型']};
 try{
  return cfg.withWriteLock(file,expected,()=>{
   const s=pool.migrate(cfg.load(file).settings);
   if(id){const p=s.api_profiles.find(p=>p.id===id);if(!p||p.enabled===false)throw Error('会话模型不存在或已禁用，请选择启用的模型');pool.activate(s,p);}
   const target=filename(file,session);
   assertOrdinaryAncestors(target);
   return cfg.withWriteLock(target,expectedSession,()=>{
    const existing=fs.lstatSync(target,{bigint:true,throwIfNoEntry:false});
    if(existing&&(existing.isSymbolicLink()||!existing.isFile()||existing.nlink>1n))throw Error('invalid selection');
    const tmp=target+'.'+crypto.randomUUID()+'.tmp';let fd;
    try{
     fd=fs.openSync(tmp,'wx',0o600);
     fs.writeFileSync(fd,JSON.stringify({schema_version:1,profile_id:id,updated_at:new Date().toISOString()}));fs.fsyncSync(fd);fs.closeSync(fd);fd=undefined;
     replaceConfigFile(tmp,target,expectedSession);
    }finally{if(fd!==undefined){try{fs.closeSync(fd);}catch{}}try{fs.unlinkSync(tmp);}catch{}}
    return {ok:true};
   });
  });
 }catch(e){return {ok:false,code:e.code||'session_model_invalid',errors:[e.message]};}
}
module.exports={filename,read,select};

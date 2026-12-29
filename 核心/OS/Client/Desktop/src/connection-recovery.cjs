// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: fs; createRecovery
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/connection-recovery.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// One local last-verified checkpoint. Credentials remain in the existing store.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cfg=require('./config.cjs'),pool=require('./model-pool.cjs');
const {replaceConfigFile,version}=require('../../../Core/platform/config-file.cjs');
function assertOrdinaryAncestors(target){
 if(typeof target!=='string'||!target||/[\x00-\x1f\x7f]/.test(target)||/^(?:[\\/]{2}|\\\?\?\\)/.test(target)||/(?:^|[\\/])\.\.(?:$|[\\/])/.test(target))throw Error('连接恢复记录无效');
 const parts=[];
 for(let cur=path.resolve(target);;cur=path.dirname(cur)){parts.push(cur);if(path.dirname(cur)===cur)break;}
 for(let i=parts.length-1;i>=0;i--){
  let st;try{st=fs.lstatSync(parts[i],{bigint:true});}catch(e){if(e.code==='ENOENT')break;throw e;}
  if(st.isSymbolicLink())throw Error('连接恢复记录无效');
 }
}
function createRecovery(file,save){
 const target=file+'.connection-recovery.json';
 function load(){
  assertOrdinaryAncestors(target);
  const st=fs.lstatSync(target,{bigint:true,throwIfNoEntry:false});
  if(!st)return null;
  if(!st.isFile()||st.isSymbolicLink()||st.nlink>1n||st.size>256n*1024n)throw Error('连接恢复记录无效');
  const fd=fs.openSync(target,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
  let raw;
  try{
   const fst=fs.fstatSync(fd,{bigint:true});
   if(!fst.isFile()||fst.nlink>1n||fst.size>256n*1024n||(st.ino!==0n&&fst.ino!==0n&&(fst.dev!==st.dev||fst.ino!==st.ino)))throw Error('连接恢复记录无效');
   const chunks=[],buf=Buffer.allocUnsafe(Math.min(65536,Number(fst.size)+1));let total=0;
   for(;;){const n=fs.readSync(fd,buf,0,Math.min(buf.length,256*1024+1-total),null);if(n<=0)break;total+=n;if(total>256*1024)throw Error('连接恢复记录无效');chunks.push(Buffer.from(buf.subarray(0,n)));}
   raw=Buffer.concat(chunks,total).toString('utf8');
  }finally{fs.closeSync(fd);}
  const value=JSON.parse(raw);
  if(!value||typeof value!=='object'||Array.isArray(value)||value.schema!==1||!value.profile||typeof value.profile!=='object'||Array.isArray(value.profile)||typeof value.profile.id!=='string'||!value.profile.id||typeof value.profile.base_url!=='string'||!value.profile.base_url||typeof value.connection_id!=='string'||!value.connection_id||typeof value.key_sha256!=='string'||!/^[a-f0-9]{64}$/.test(value.key_sha256)||typeof value.at!=='string'||!value.at)throw Error('连接恢复记录无效');
  return value;
 }
 function checkpoint(s,profile,key){
  const safe=structuredClone(profile);delete safe.api_key;delete safe.api_key_history;
  const record={schema:1,at:new Date().toISOString(),profile:safe,connection_id:profile.connection_id,key_sha256:crypto.createHash('sha256').update(key).digest('hex')};
  const text=JSON.stringify(record,null,2);if(Buffer.byteLength(text)>256*1024)throw Error('连接恢复记录过大');
  assertOrdinaryAncestors(target);
  cfg.withWriteLock(target,undefined,()=>{
   const existing=fs.lstatSync(target,{bigint:true,throwIfNoEntry:false});
   if(existing&&(existing.isSymbolicLink()||!existing.isFile()||existing.nlink>1n))throw Error('连接恢复记录无效');
   const expected=version(target);
   const tmp=target+'.'+crypto.randomUUID()+'.tmp';
   let fd=null;
   try{
    fd=fs.openSync(tmp,'wx',0o600);
    fs.writeFileSync(fd,text);
    fs.fsyncSync(fd);
    fs.closeSync(fd);fd=null;
    replaceConfigFile(tmp,target,expected);
   }finally{
    if(fd!==null)try{fs.closeSync(fd);}catch{}
    try{fs.unlinkSync(tmp);}catch(err){if(err?.code!=='ENOENT')throw err;}
   }
  });
 }
 function status(){const r=load();return {ok:true,available:!!r,...(r?{at:r.at,model:r.profile.model,api_protocol:r.profile.api_protocol}: {})};}
 function restore(s,expected){
  if(!expected||expected!==cfg.version(file))return {ok:false,code:'version_conflict',errors:['配置已变化，请重新读取后恢复']};
  const r=load();if(!r)return {ok:false,errors:['尚无已验证连接可恢复']};
  const matched=s.provider_connections.find(c=>c.id===r.connection_id&&c.base_url===r.profile.base_url);
  if(matched&&matched.enabled===false)return {ok:false,errors:['原连接已禁用，请先启用连接或重新配置']};
  const connection=matched;
  const key=[connection?.api_key,...connection?.api_key_history||[]].find(k=>typeof k==='string'&&crypto.createHash('sha256').update(k).digest('hex')===r.key_sha256);
  if(!connection||!key)return {ok:false,errors:['原连接或密钥已不存在，请重新配置']};
  const profile={...structuredClone(r.profile),enabled:true};
  const next={...s,api_profiles:s.api_profiles.filter(p=>p.id!==profile.id).concat(profile),provider_connections:s.provider_connections.map(c=>c.id===connection.id?{...c,api_key:key}:c),matrix_profile:profile.id};
  return {...save(pool.activate(next,profile),expected),restored_model:profile.model,restored_protocol:profile.api_protocol,network_requests:0};
 }
 return {checkpoint,status,restore};
}
module.exports={createRecovery};

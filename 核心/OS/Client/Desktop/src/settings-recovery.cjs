'use strict';
// AI-CHAIN: settings.main -> desktop.ipc | 设置版本校验与压缩恢复点
// Old schema 1 files remain readable. The index contains no user values.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),crypto=require('node:crypto');
const {withWriteLock}=require('./config.cjs');
const {replaceConfigFile,version}=require('../../../Core/platform/config-file.cjs');
const {checkPath}=require('../../../Contracts/storage/ownership.cjs');
const valid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/;
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const max=8*1024*1024;
const active=new Set();
function createRecovery(dir,{limit=30,budget=32*1024*1024}={}){
 function target(id){
  if(!valid.test(id))throw Error('恢复记录标识无效');
  checkPath(dir);
  return path.join(dir,id+'.json');
 }
 function readBoundedRegular(file,limitBytes){
  const stat=fs.lstatSync(file,{bigint:true});
  if(!stat.isFile()||stat.isSymbolicLink()||stat.nlink>1n||stat.size>BigInt(limitBytes))throw Error('恢复记录无效');
  const fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
  try{
   const fst=fs.fstatSync(fd,{bigint:true});
   if(!fst.isFile()||fst.nlink>1n||fst.dev!==stat.dev||fst.ino!==stat.ino||fst.size>BigInt(limitBytes))throw Error('恢复记录无效');
   const expected=Number(fst.size);
   const buf=Buffer.allocUnsafe(Math.min(limitBytes,expected)+1);
   let total=0;
   for(;;){
    const n=fs.readSync(fd,buf,total,buf.length-total,null);
    if(n<=0)break;
    total+=n;
    if(total>limitBytes)throw Error('恢复记录无效');
   }
   return {bytes:buf.subarray(0,total),stat:fst};
  }finally{fs.closeSync(fd);}
 }
 function safeUnlinkOwned(file){
  checkPath(dir);
  let st;
  try{st=fs.lstatSync(file,{bigint:true});}catch(err){if(err?.code==='ENOENT')return;throw err;}
  if(!st.isFile()||st.isSymbolicLink()||st.nlink>1n)throw Error('恢复记录路径异常');
  fs.unlinkSync(file);
 }
 function metadata(id){
  const file=target(id);
  const limitBytes=Math.floor(max*1.5);
  const {bytes,stat}=readBoundedRegular(file,limitBytes);
  const row=JSON.parse(bytes.toString('utf8'));
  if(!row||typeof row!=='object'||Array.isArray(row)||row.id!==id||![1,2].includes(row.schema)||typeof row.scope!=='string'||!Array.isArray(row.fields))throw Error('恢复记录格式错误');
  if(row.schema===2&&(typeof row.data!=='string'||digest(row.data)!==row.checksum))throw Error('恢复记录校验失败');
  return {row,bytes:Number(stat.size),time:Number(stat.mtimeMs)};
 }
 function read(id){
  const {row}=metadata(id);
  if(row.schema===2)row.before=JSON.parse(zlib.gunzipSync(Buffer.from(row.data,'base64'),{maxOutputLength:max}));
  if(!row.before||typeof row.before!=='object'||Array.isArray(row.before)||!row.before.settings||typeof row.before.settings!=='object'||Array.isArray(row.before.settings))throw Error('恢复数据不完整');
  return row;
 }
 function scan(checks=[]){
  checkPath(dir);
  const items=[];let bytes=0;
  if(fs.existsSync(dir))for(const name of fs.readdirSync(dir)){
   const id=name.slice(0,-5);
   if(!name.endsWith('.json')||!valid.test(id))continue;
   try{
    const item=metadata(id),{scope,resource,at,fields,operation_id,actor,version,baseline,restored_from,phase,key}=item.row;
    items.push({id,scope,resource,at,fields,operation_id,actor,version,baseline,restored_from,phase,key,bytes:item.bytes,time:item.time});
    bytes+=item.bytes;
   }catch(e){checks.push({scope:'recovery',id,ok:false,error:e.message});}
  }
  items.sort((a,b)=>b.time-a.time||String(b.at).localeCompare(String(a.at)));
  return {items,bytes,limit,budget};
 }
 function atomic(row){
  const file=target(row.id),tmp=file+'.tmp.'+crypto.randomUUID();
  const expected=version(file);
  try{
   const fd=fs.openSync(tmp,'wx',0o600);
   try{fs.writeFileSync(fd,JSON.stringify(row));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
   replaceConfigFile(tmp,file,expected);
  }finally{try{fs.unlinkSync(tmp);}catch(err){if(err?.code!=='ENOENT')throw err;}}
 }
 function prune(current){
  let {items,bytes}=scan();
  const counts=new Map(),keep=new Set([current,...active]);
  for(const row of items){
   const n=counts.get(row.scope)||0;
   if(!n||row.phase==='pending')keep.add(row.id);
   counts.set(row.scope,n+1);
  }
  for(const row of items.reverse()){
   if(keep.has(row.id)||bytes<=budget&&counts.get(row.scope)<=limit)continue;
   // Housekeeping only removes a valid, independently recoverable, unreferenced file.
   // Never let one corrupted or locked old revision abort finish() or block pruning valid older rows.
   try{
    read(row.id);safeUnlinkOwned(target(row.id));
    bytes-=row.bytes;counts.set(row.scope,counts.get(row.scope)-1);
   }catch{continue;}
  }
  return {bytes,budget,over_budget:bytes>budget};
 }
 function operation(action,scope,p,actor){
  if(!p.operation_id)return null;
  if(typeof p.operation_id!=='string'||!/^[A-Za-z0-9._:/-]{1,128}$/.test(p.operation_id))throw Error('操作编号无效');
  const key=digest(JSON.stringify([actor,action,scope,p.resource||'',p.expected_version,p.patch,p.recovery_id]));
  const found=scan().items.find(row=>row.operation_id===p.operation_id);
  if(!found)return {key,operation_id:p.operation_id};
  if(found.key!==key)throw Error('操作编号已用于不同修改');
  if(found.phase!=='saved')throw Error('上次操作尚未确认，请先核对实际版本');
  return {receipt:{ok:true,scope,resource:found.resource,fields:found.fields,operation_id:found.operation_id,
   saved:true,replayed:true,version:found.version,recovery_id:found.id}};
 }
 function stage(scope,p,before,fields,op,actor){
  checkPath(dir);fs.mkdirSync(dir,{recursive:true,mode:0o700});checkPath(dir);
  const id=crypto.randomUUID(),body=Buffer.from(JSON.stringify(before));
  if(body.length>max)throw Error('设置恢复记录超过 8 MiB');
  const data=zlib.gzipSync(body,{level:4}).toString('base64');
  const row={schema:2,id,scope,resource:p.resource||'',at:new Date().toISOString(),fields,
   baseline:before.version,actor,operation_id:op?.operation_id||id,key:op?.key,restored_from:p.recovery_id||'',
   phase:'pending',checksum:digest(data),data};
  const lock=fn=>withWriteLock(path.join(dir,'index'),undefined,fn);
  lock(()=>{
   if(op&&scan().items.some(r=>r.operation_id===op.operation_id))throw Error('操作编号已提交');
   atomic(row);active.add(id);
  });
  return {id,operation_id:row.operation_id,
   abort(){
    active.delete(id);
    lock(()=>{safeUnlinkOwned(target(id));});
   },
   finish(version,afterDigest,phase='saved'){
    try{return lock(()=>{atomic({...row,version,phase,after_digest:afterDigest});return prune(id);});}
    finally{active.delete(id);}
   }};
 }
 return {stage,scan,read,operation};
}
module.exports={createRecovery};

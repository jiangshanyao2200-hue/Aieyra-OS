'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const TRANSIENT_FS_CODES=new Set(['EBUSY','EPERM','EACCES','ETXTBSY']);
function isTransientFs(error){return TRANSIENT_FS_CODES.has(String(error?.code||'').toUpperCase());}
function waitTransient(attempt){
 const delayMs=Math.min(160,20*(2**Math.max(0,attempt)));
 try{
  if(typeof Atomics?.wait==='function'){
   Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,delayMs);
   return;
  }
 }catch{}
 const deadline=Date.now()+delayMs;
 while(Date.now()<deadline){}
}
const isUnsafePath=p=>typeof p!=='string'||!p||/[\x00-\x1f\x7f]/.test(p)||/^[\\/]{2}/.test(p);
function assertOrdinaryAncestors(target){
 if(isUnsafePath(target))throw Error('Invalid browser storage lock');
 const parts=[];
 for(let cur=path.resolve(target);;cur=path.dirname(cur)){
  parts.push(cur);
  if(path.dirname(cur)===cur)break;
 }
 for(let i=parts.length-1;i>=0;i--){
  let st;
  try{st=fs.lstatSync(parts[i]);}catch(e){if(e.code==='ENOENT')break;throw e;}
  if(st.isSymbolicLink())throw Error('Invalid browser storage lock');
 }
}
function readLockText(file){
 assertOrdinaryAncestors(file);
 const maxBytes=4096;
 let lastError=null;
 for(let attempt=0;attempt<5;attempt++){
  try{
   const info=fs.lstatSync(file);
   if(info.isSymbolicLink()||!info.isFile()||info.size>maxBytes)throw Error('Invalid browser storage lock');
   const raw=fs.readFileSync(file,'utf8');
   const after=fs.lstatSync(file);
   if(after.isSymbolicLink()||!after.isFile()||Buffer.byteLength(raw,'utf8')>maxBytes||(info.ino&&after.ino&&(after.dev!==info.dev||after.ino!==info.ino)))throw Error('Invalid browser storage lock');
   if(raw===''&&attempt<4){waitTransient(attempt);continue;}
   return raw;
  }catch(error){
   lastError=error;
   if(error?.code==='ENOENT')throw error;
   if(!isTransientFs(error)||attempt>=4)throw error;
   waitTransient(attempt);
  }
 }
 throw lastError||Error('Browser storage lock is unreadable; inspect the previous host before retrying');
}
function unlinkOwnedLock(file,expectedToken,expectedPid){
 // Re-verify ownership on every retry so transient Windows AV/indexer locks
 // never leave a stale self-lock or remove a replacement host's lease.
 for(let attempt=0;attempt<5;attempt++){
  let owner;
  try{owner=JSON.parse(readLockText(file));}
  catch(error){return error?.code==='ENOENT';}
  if(owner?.token!==expectedToken||(expectedPid!==undefined&&owner?.pid!==expectedPid))return false;
  try{fs.unlinkSync(file);return true;}
  catch(error){
   if(error?.code==='ENOENT')return true;
   if(!isTransientFs(error)||attempt>=4)return false;
   waitTransient(attempt);
  }
 }
 return false;
}
function openLockExclusive(file){
 let lastError=null;
 for(let attempt=0;attempt<5;attempt++){
  try{return fs.openSync(file,'wx',0o600);}
  catch(error){
   lastError=error;
   if(error?.code==='EEXIST'||!isTransientFs(error)||attempt>=4)throw error;
   waitTransient(attempt);
  }
 }
 throw lastError;
}
// Both desktop embedding and the standalone host share the same persistent store.
function acquireBrowserStorage(storage){
 assertOrdinaryAncestors(storage);
 const file=path.join(storage,'.browser-host.lock'),token=crypto.randomBytes(24).toString('hex');
 fs.mkdirSync(storage,{recursive:true});
 for(let attempt=0;attempt<3;attempt++){
  try{
   const fd=openLockExclusive(file);
   let written=false;
   try{fs.writeFileSync(fd,JSON.stringify({pid:process.pid,token}));fs.fsyncSync(fd);written=true;}
   finally{
    fs.closeSync(fd);
    if(!written)try{fs.unlinkSync(file);}catch{}
   }
   return ()=>{try{unlinkOwnedLock(file,token);}catch{}};
  }
  catch(error){
   if(error.code!=='EEXIST')throw error;
   let previous;
   try{previous=JSON.parse(readLockText(file));}
   catch(readError){
    if(readError?.code==='ENOENT'&&attempt<2)continue;
    if(String(readError?.message||'').startsWith('Invalid'))throw readError;
    throw Error('Browser storage lock is unreadable; inspect the previous host before retrying');
   }
   if(!Number.isSafeInteger(previous?.pid)||previous.pid<1||typeof previous.token!=='string'||!/^[a-f0-9]{48}$/.test(previous.token))throw Error('Invalid browser storage owner');
   try{process.kill(previous.pid,0);}catch(e){
    if(e.code==='ESRCH'&&attempt<2&&unlinkOwnedLock(file,previous.token,previous.pid))continue;
   }
   throw Error('Browser profile store is in use by another Aieyra host');
  }
 }
 throw Error('Browser storage is unavailable');
}
module.exports={acquireBrowserStorage};

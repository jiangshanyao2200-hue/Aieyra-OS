'use strict';
// Only user-saved declarations survive a task. No rows, results, permissions,
// pending previews or approval state are stored. The host already owns the
// exclusive browser storage lease, so synchronous atomic edits are serialized.
const fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {compile}=require('./browser-plugins.cjs');
const fail=reason=>{throw Error('navi_library: '+reason);};
const TRANSIENT_FS_CODES=new Set(['EBUSY','EPERM','EACCES','ETXTBSY']);
function waitTransient(attempt){
 const delayMs=Math.min(160,20*(2**Math.max(0,attempt)));
 try{if(typeof Atomics?.wait==='function'){Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,delayMs);return;}}catch{}
 const deadline=Date.now()+delayMs;
 while(Date.now()<deadline){}
}
function readLibraryUtf8(file){
 if(typeof file!=='string'||!file||/[\x00-\x1f\x7f]/.test(file)||/^[\\/]{2}/.test(file))return {invalid:true};
 const maxBytes=384*1024;
 let lastError=null;
 for(let attempt=0;attempt<5;attempt++){
  try{
   const info=fs.lstatSync(file);
   if(!info.isFile()||info.isSymbolicLink()||info.size>maxBytes)return {invalid:true};
   const fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0));
   try{
    const fst=fs.fstatSync(fd);
    if(!fst.isFile()||fst.size>maxBytes||(info.ino&&fst.ino&&(fst.dev!==info.dev||fst.ino!==info.ino)))return {invalid:true};
    const chunks=[],buf=Buffer.allocUnsafe(Math.min(65536,fst.size+1));
    let total=0;
    for(;;){
     const n=fs.readSync(fd,buf,0,Math.min(buf.length,maxBytes+1-total),null);
     if(n<=0)break;
     total+=n;
     if(total>maxBytes)return {invalid:true};
     chunks.push(Buffer.from(buf.subarray(0,n)));
    }
    return {exists:true,raw:Buffer.concat(chunks,total).toString('utf8')};
   }finally{fs.closeSync(fd);}
  }catch(error){
   if(error?.code==='ENOENT')return {exists:false};
   lastError=error;
   if(!TRANSIENT_FS_CODES.has(String(error?.code||'').toUpperCase())||attempt>=4)throw error;
   waitTransient(attempt);
  }
 }
 throw lastError;
}
function createLibrary(storage,atomicWriteJson){
 function forSite(profile,origin){
  if(!/^navi-[0-9a-f]{24}$/.test(profile)||!/^https?:\/\//.test(origin)||new URL(origin).origin!==origin)fail('invalid_scope');
  const key=createHash('sha256').update(JSON.stringify([profile,origin])).digest('hex');
  const file=path.join(storage,'navi-plugins-'+key+'.json');
  function read(){
   let snap;
   try{snap=readLibraryUtf8(file);}catch{fail('unreadable');}
   if(snap.invalid)fail('invalid_store');
   if(!snap.exists)return [];
   let data;
   try{data=JSON.parse(snap.raw);}catch{fail('unreadable');}
   if(data?.version!==1||!Array.isArray(data.items)||data.items.length>12)fail('invalid_store');
   const keys=new Set();
   return data.items.map(item=>{
    const v=compile(item?.source,origin),key=v.code.id+'@'+v.code.version;
    if(v.digest!==item.digest||keys.has(key))fail('invalid_digest');
    keys.add(key);return v;
   });
  }
  const write=items=>atomicWriteJson(file,{version:1,items:items.map(({source,digest})=>({source,digest}))});
  const describe=({code,digest})=>({id:code.id,version:code.version,table:code.table,digest});
  function save(source,digest){
   const v=compile(source,origin),items=read();
   if(v.digest!==digest)fail('stale_digest');
   if(items.some(i=>i.digest===digest))return describe(v);
   if(items.some(i=>i.code.id===v.code.id&&i.code.version===v.code.version))fail('version_conflict');
   if(items.length>=12)fail('remove_a_version_first');
   write([v,...items]);return describe(v);
  }
  function load(digest){
   const v=read().find(i=>i.digest===digest);if(!v)fail('not_saved');
   return v.source;
  }
  function remove(digest){
   const items=read(),next=items.filter(i=>i.digest!==digest);
   if(items.length===next.length)fail('not_saved');
   write(next);
  }
  return {list:()=>read().map(describe),load,save,remove};
 }
 return {forSite};
}
module.exports={createLibrary};

// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: fs; createStore
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/catalog-store.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// 目录和探测结果独立于用户配置；仅显式刷新写入，读取不联网、不按时间删除。
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cfg=require('./config.cjs');
const {replaceConfigFile,version}=require('../../../Core/platform/config-file.cjs');
const {checkPath}=require('../../../Contracts/storage/ownership.cjs');
function createStore(configFile){
 const memory=new Map(),dir=configFile?(require('./paths.cjs').profile(configFile).unified?path.join(path.dirname(configFile),'catalog-cache'):path.join(require('./paths.cjs').dataDir(configFile),path.basename(configFile)+'.catalog-cache')):null;
 const location=id=>dir&&path.join(dir,crypto.createHash('sha256').update(id).digest('hex')+'.json');
 const MAX_CATALOG_BYTES=16*1024*1024;
 function get(id){
  if(!dir)return structuredClone(memory.get(id)||null);
  const file=location(id);
  let fd=null;
  try{
   checkPath(dir);
   const lst=fs.lstatSync(file,{bigint:true});
   if(!lst.isFile()||lst.isSymbolicLink()||lst.nlink>1n||lst.size>BigInt(MAX_CATALOG_BYTES))return null;
   fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
   const st=fs.fstatSync(fd,{bigint:true});
   if(!st.isFile()||st.nlink>1n||st.size>BigInt(MAX_CATALOG_BYTES)||st.dev!==lst.dev||st.ino!==lst.ino)return null;
   const chunks=[];let total=0;const buf=Buffer.allocUnsafe(65536);
   for(;;){
    const n=fs.readSync(fd,buf,0,buf.length,null);
    if(n<=0)break;
    total+=n;
    if(total>MAX_CATALOG_BYTES)return null;
    chunks.push(Buffer.from(buf.subarray(0,n)));
   }
   const data=JSON.parse(Buffer.concat(chunks,total).toString('utf8'));
   return data&&typeof data==='object'&&data.version===1&&data.id===id?data.value:null;
  }catch{return null;}
  finally{if(fd!==null)try{fs.closeSync(fd);}catch{}}
 }
 function put(id,value){
  if(typeof id!=='string'||!id)throw Error('模型目录标识无效');
  const serialized=JSON.stringify({version:1,id,value});
  if(Buffer.byteLength(serialized,'utf8')>MAX_CATALOG_BYTES)throw Error('模型目录缓存超过大小上限');
  if(!dir){memory.set(id,structuredClone(value));return;}
  checkPath(dir);fs.mkdirSync(dir,{recursive:true,mode:0o700});checkPath(dir);const file=location(id);
  cfg.withWriteLock(file,undefined,()=>{
   const existing=fs.lstatSync(file,{bigint:true,throwIfNoEntry:false});
   if(existing&&(existing.isSymbolicLink()||!existing.isFile()||existing.nlink>1n))throw Error('模型目录缓存目标无效');
   const expected=version(file);
   const tmp=file+'.'+crypto.randomUUID()+'.tmp';
   let fd=null;
   try{
    fd=fs.openSync(tmp,'wx',0o600);
    fs.writeFileSync(fd,serialized);
    fs.fsyncSync(fd);
    fs.closeSync(fd);fd=null;
    replaceConfigFile(tmp,file,expected);
   }finally{
    if(fd!==null)try{fs.closeSync(fd);}catch{}
    try{fs.unlinkSync(tmp);}catch(err){if(err?.code!=='ENOENT')throw err;}
   }
  });
 }
 return {get,put};
}
module.exports={createStore};

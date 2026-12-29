// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; createModuleOrder
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/module-order.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const {MODULES}=require('./module-catalog.cjs');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {withWriteLock}=require('../../../Core/platform/config-file.cjs');
const {checkPath}=require('../../../Contracts/storage/ownership.cjs');
const OPEN_NOFOLLOW_RDONLY=(fs.constants?.O_RDONLY??0)|(fs.constants?.O_NOFOLLOW||0)|(fs.constants?.O_NONBLOCK||0);
function createModuleOrder(dockFile,orderFile){
 // Ignore retired slots in old settings without changing the order of the rest.
 const ids=MODULES.map(s=>s.id);
 let memory=ids;
 function stored(file){
  if(!file)return null;
  checkPath(file);
  let st;
  try{st=fs.lstatSync(file,{bigint:true});}catch(error){if(error.code==='ENOENT')return null;throw error;}
  if(st.isSymbolicLink()||!st.isFile()||st.nlink>1n||st.size>65536n)throw Error('模块排序文件无效');
  const fd=fs.openSync(file,OPEN_NOFOLLOW_RDONLY);
  let raw;
  try{
   const fst=fs.fstatSync(fd,{bigint:true});
   if(!fst.isFile()||fst.nlink>1n||fst.size>65536n||(st.ino!==0n&&fst.ino!==0n&&(fst.dev!==st.dev||fst.ino!==st.ino)))throw Error('模块排序文件无效');
   const chunks=[],buf=Buffer.allocUnsafe(Math.min(8192,Number(fst.size)+1));let total=0;
   for(;;){
    const n=fs.readSync(fd,buf,0,Math.min(buf.length,65537-total),null);
    if(n<=0)break;
    total+=n;
    if(total>65536)throw Error('模块排序文件无效');
    chunks.push(Buffer.from(buf.subarray(0,n)));
   }
   raw=Buffer.concat(chunks,total).toString('utf8');
  }finally{fs.closeSync(fd);}
  try{return JSON.parse(raw);}catch(error){if(error instanceof SyntaxError)return null;throw error;}
 }
 function read(){
  const saved=stored(orderFile)?.order??stored(dockFile)?.order??memory;
  if(!Array.isArray(saved))return [...ids];
  const order=[...new Set(saved.filter(id=>ids.includes(id)))];
  if(!order.includes('home'))order.unshift('home');
  // Insert only missing entries. Never reset a moved Home.
  const added=['code','workspace'].filter(id=>ids.includes(id)&&!order.includes(id));
  order.splice(order.indexOf('home')+1,0,...added);
  return [...new Set([...order,...ids])];
 }
 return {read,write(order){
  if(!Array.isArray(order)||order.length!==ids.length||ids.some(id=>!order.includes(id)))throw Error('模块排序无效');
  if(orderFile){
   checkPath(orderFile);
   withWriteLock(orderFile,undefined,()=>{
    const existing=fs.lstatSync(orderFile,{bigint:true,throwIfNoEntry:false});
    if(existing&&(existing.isSymbolicLink()||!existing.isFile()||existing.nlink>1n))throw Error('模块排序目标无效');
    const tmp=path.join(path.dirname(orderFile),crypto.randomUUID()+'.tmp');
    let fd=null;
    try{
     fd=fs.openSync(tmp,'wx',0o600);
     fs.writeFileSync(fd,JSON.stringify({order})+'\n');
     fs.fsyncSync(fd);
     fs.closeSync(fd);fd=null;
     fs.renameSync(tmp,orderFile);
    }finally{
     if(fd!==null)try{fs.closeSync(fd);}catch{}
     try{fs.unlinkSync(tmp);}catch(err){if(err?.code!=='ENOENT')throw err;}
    }
   });
  }
  memory=[...order];return [...order];
 }};
}
module.exports={createModuleOrder};

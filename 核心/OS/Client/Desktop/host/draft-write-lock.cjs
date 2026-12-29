// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; pause; busy; gate; read; dead; acquireDraftWriteLock
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/draft-write-lock.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),net=require('node:net');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const busy=()=>Object.assign(Error('本地草稿保存繁忙，输入和待发消息已保留，请重试。'),{code:'draft_busy'});
const RESERVED_WIN_SEG=/^(?:con|prn|aux|nul|conin\$|conout\$|com[0-9]|lpt[0-9])$/i;
function assertValidLockPath(file){
 if(typeof file!=='string'||!file.trim())throw Error('本地草稿保存锁路径无效。');
 const trimmed=file.trim();
 if(/[\x00-\x1f\x7f]/.test(file)||/^(?:\\\\|\/\/|\/\\|\\\/)/.test(trimmed)||/^[\\/]\?\?[\\/]/.test(trimmed))throw Error('本地草稿保存锁路径无效。');
 const resolved=path.resolve(file);
 for(const p of [trimmed,resolved]){
  if(p.split(/[\\/]+/).some(seg=>seg&&RESERVED_WIN_SEG.test(seg.split('.')[0].replace(/[ ]+$/,''))))throw Error('本地草稿保存锁路径无效。');
 }
 let nearest=null;
 for(let cur=path.dirname(resolved);;cur=path.dirname(cur)){
  let st=null;
  try{st=fs.lstatSync(cur,{bigint:true});}catch(e){if(e.code!=='ENOENT')throw e;}
  if(st){
   if(st.isSymbolicLink()||!st.isDirectory())throw Error('本地草稿保存锁目录异常，原记录已保留。');
   if(!nearest)nearest=cur;
  }
  if(path.dirname(cur)===cur)break;
 }
 if(nearest){
  const real=fs.realpathSync(nearest);
  const normA=process.platform==='win32'?path.resolve(nearest).toLowerCase():path.resolve(nearest);
  const normB=process.platform==='win32'?path.resolve(real).toLowerCase():path.resolve(real);
  if(normA!==normB)throw Error('本地草稿保存锁目录异常，原记录已保留。');
 }
 return resolved;
}
function assertOrdinaryLockLeaf(file){
 try{
  const st=fs.lstatSync(file,{bigint:true});
  if(!st.isFile()||st.isSymbolicLink()||st.nlink>1n)throw Error('本地草稿保存锁异常，原记录已保留。');
 }catch(error){
  if(error.code!=='ENOENT')throw error;
 }
}

// A kernel-owned gate serializes recovery as well as acquisition. It disappears
// when the host exits, including between creating and filling the legacy file.
// Windows named pipes, Linux abstract sockets, and macOS exclusive loopback
// sockets leave no recovery lock behind.
async function gate(file,deadline){
 const resolved=path.resolve(file);
 const key=crypto.createHash('sha256').update(process.platform==='win32'?resolved.toLowerCase():resolved).digest('hex');
 const listenOptions=process.platform==='win32'?'\\\\.\\pipe\\aieyra-draft-'+key
  :process.platform==='linux'?'\0aieyra-draft-'+key
  :process.platform==='darwin'?{host:'127.0.0.1',port:49152+(parseInt(key.slice(0,8),16)%16383),exclusive:true}
  :null;
 if(!listenOptions)return null;
 for(;;){
  const server=net.createServer(socket=>socket.destroy());
  try{await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(listenOptions,resolve);});return ()=>new Promise(resolve=>server.close(resolve));}
  catch(error){if(!['EADDRINUSE','EACCES'].includes(error.code))throw error;if(Date.now()>=deadline)throw busy();await pause(35);}
 }
}
function read(file){
 const resolved=assertValidLockPath(file);
 let fd=null;
 try{
  const st=fs.lstatSync(resolved,{bigint:true});
  if(!st.isFile()||st.isSymbolicLink()||st.nlink>1n||st.size>4096n)throw Error('本地草稿保存锁异常，原记录已保留。');
  fd=fs.openSync(resolved,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
  const fst=fs.fstatSync(fd,{bigint:true});
  if(!fst.isFile()||fst.nlink>1n||fst.size>4096n||(st.ino!==0n&&fst.ino!==0n&&(fst.dev!==st.dev||fst.ino!==st.ino)))throw Error('本地草稿保存锁异常，原记录已保留。');
  const size=Number(fst.size);
  const buf=Buffer.allocUnsafe(size);
  let off=0;
  while(off<size){const n=fs.readSync(fd,buf,off,size-off,null);if(n<=0)break;off+=n;}
  return buf.subarray(0,off).toString('utf8');
 }
 catch(error){
  if(error.code==='ENOENT')return null;
  if(error.code==='ELOOP')throw Error('本地草稿保存锁异常，原记录已保留。');
  throw error;
 }
 finally{if(fd!==null){try{fs.closeSync(fd);}catch{}}}
}
function dead(pid){if(!Number.isSafeInteger(pid)||pid<1)return false;try{process.kill(pid,0);return false;}catch(error){return error.code==='ESRCH';}}
async function acquireDraftWriteLock(file,{timeout=1500}={}){
 const resolved=assertValidLockPath(file);
 const deadline=Date.now()+timeout,releaseGate=await gate(resolved,deadline);
 let fd,record;
 try{
  for(;;){
   try{
    // Updated hosts need no persistent marker: the kernel owns their lifetime.
    // Only read the old marker to avoid overlapping a still-running old host.
    if(releaseGate){if(read(resolved)===null)return releaseGate;const exists=Error();exists.code='EEXIST';throw exists;}
    assertValidLockPath(resolved);
    fd=fs.openSync(resolved,'wx',0o600);break;
   }
   catch(error){
    if(error.code!=='EEXIST')throw error;
    const bytes=read(resolved);if(bytes===null)continue;
    let owner;try{owner=JSON.parse(bytes);}catch{}
    // Never infer that a slow process is dead from lock age. Unknown or reused
    // PIDs retain the file. Recovery is serialized with every updated writer.
    if(releaseGate&&dead(owner?.pid)&&read(resolved)===bytes){try{assertOrdinaryLockLeaf(resolved);fs.unlinkSync(resolved);}catch(e){if(e.code!=='ENOENT')throw e;}continue;}
    if(Date.now()>=deadline)throw busy();await pause(35);
   }
  }
  record=JSON.stringify({pid:process.pid,created:Date.now(),token:crypto.randomUUID()});
  fs.writeFileSync(fd,record);fs.fsyncSync(fd);fs.closeSync(fd);fd=undefined;
  return async()=>{try{if(read(resolved)===record){assertOrdinaryLockLeaf(resolved);fs.unlinkSync(resolved);}}finally{await releaseGate?.();}};
 }catch(error){
  if(fd!==undefined){try{fs.closeSync(fd);}catch{}try{assertOrdinaryLockLeaf(resolved);fs.unlinkSync(resolved);}catch{}}
  await releaseGate?.();throw error;
 }
}
module.exports={acquireDraftWriteLock};

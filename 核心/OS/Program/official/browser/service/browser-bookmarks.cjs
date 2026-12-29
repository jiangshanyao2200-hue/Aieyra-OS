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
function sha256(buf){return crypto.createHash('sha256').update(buf).digest('hex');}
const MAX_BOOKMARK_BYTES=1<<20;
const isUnsafePath=p=>typeof p!=='string'||!p||/[\x00-\x1f\x7f]/.test(p)||/^[\\/]{2}/.test(p);
function assertOrdinaryAncestors(target){
 if(isUnsafePath(target))throw Error('Bookmark storage is not a regular file');
 const parts=[];
 for(let cur=path.resolve(target);;cur=path.dirname(cur)){
  parts.push(cur);
  if(path.dirname(cur)===cur)break;
 }
 for(let i=parts.length-1;i>=0;i--){
  let st;
  try{st=fs.lstatSync(parts[i]);}catch(e){if(e.code==='ENOENT')break;throw e;}
  if(st.isSymbolicLink())throw Error('Bookmark storage is not a regular file');
 }
}
function snapshotFileOnce(file){
 assertOrdinaryAncestors(file);
 try{
  const info=fs.lstatSync(file);
  if(info.isSymbolicLink()||!info.isFile()||info.size>MAX_BOOKMARK_BYTES)throw Error('Bookmark storage is not a regular file');
  const fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0));
  try{
   const fst=fs.fstatSync(fd);
   if(!fst.isFile()||fst.size>MAX_BOOKMARK_BYTES||(info.ino&&fst.ino&&(fst.dev!==info.dev||fst.ino!==info.ino)))throw Error('Bookmark storage is not a regular file');
   const chunks=[],buf=Buffer.allocUnsafe(Math.min(65536,fst.size+1));
   let total=0;
   for(;;){
    const n=fs.readSync(fd,buf,0,Math.min(buf.length,MAX_BOOKMARK_BYTES+1-total),null);
    if(n<=0)break;
    total+=n;
    if(total>MAX_BOOKMARK_BYTES)throw Error('Bookmark storage is too large');
    chunks.push(Buffer.from(buf.subarray(0,n)));
   }
   const raw=Buffer.concat(chunks,total);
   return {exists:true,raw,sha256:sha256(raw)};
  }finally{fs.closeSync(fd);}
 }catch(error){
  if(error?.code==='ENOENT')return {exists:false,raw:null,sha256:''};
  throw error;
 }
}
function snapshotFile(file){
 let lastError=null;
 for(let attempt=0;attempt<5;attempt++){
  try{return snapshotFileOnce(file);}
  catch(error){
   lastError=error;
   if(!isTransientFs(error)||attempt>=4)throw error;
   waitTransient(attempt);
  }
 }
 throw lastError;
}
function writeAtomicBookmarks(storage,file,payload){
 assertOrdinaryAncestors(storage);
 fs.mkdirSync(storage,{recursive:true});
 const before=snapshotFile(file);
 const tmp=path.join(storage,'.bookmarks.json.'+process.pid+'.'+crypto.randomBytes(8).toString('hex')+'.tmp');
 let renamed=false;
 try{
  const fd=fs.openSync(tmp,'wx',0o600);
  try{fs.writeFileSync(fd,payload);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  // Retry only transient Windows sharing locks, aborting if a concurrent edit
  // replaced bookmarks.json before our retry commits.
  let lastError=null;
  for(let attempt=0;attempt<5;attempt++){
   if(attempt>0){
    let current;
    try{current=snapshotFileOnce(file);}
    catch(error){
     lastError=error;
     if(!isTransientFs(error)||attempt>=4)throw error;
     waitTransient(attempt);
     continue;
    }
    if(current.exists!==before.exists||current.sha256!==before.sha256){
     throw Error('Bookmarks changed concurrently during save; newer file preserved');
    }
   }
   try{fs.renameSync(tmp,file);renamed=true;return;}
   catch(error){
    lastError=error;
    if(!isTransientFs(error)||attempt>=4)throw error;
    waitTransient(attempt);
   }
  }
  throw lastError;
 }finally{
  if(!renamed)try{fs.rmSync(tmp,{force:true});}catch{}
 }
}
function createBookmarks(storage){
 const file=path.join(storage,'bookmarks.json');let data={version:1,profiles:{}};
 const checkProfile=p=>{if(!/^[a-zA-Z0-9_-]{1,48}$/.test(p))throw Error('Invalid bookmark profile');};
 const address=target=>{const u=new URL(target);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('Only ordinary website addresses can be bookmarked');return u;};
 try{const snap=snapshotFile(file);if(snap.exists){const raw=snap.raw.toString('utf8');if(raw.length>1<<20)throw Error('Bookmark storage is too large');const saved=JSON.parse(raw);if(saved.version!==1||!saved.profiles||typeof saved.profiles!=='object'||Array.isArray(saved.profiles))throw Error('Invalid bookmark storage');for(const [profile,rows] of Object.entries(saved.profiles)){checkProfile(profile);if(!Array.isArray(rows)||rows.length>200)throw Error('Invalid bookmark list');const ids=new Set();for(const row of rows){if(!row||!/^([a-f0-9]{16})$/.test(row.id)||ids.has(row.id)||typeof row.title!=='string'||row.title.length>160||typeof row.url!=='string')throw Error('Invalid bookmark');ids.add(row.id);address(row.url);}}data=saved;}}catch{throw Error('Bookmarks could not be loaded; the original file was preserved');}
 const key=p=>{checkProfile(p);const aliases=Object.keys(data.profiles).filter(k=>k.toLowerCase()===p.toLowerCase());if(aliases.length>1)throw Error('Conflicting bookmark identities; original file preserved');return aliases[0]||p.toLowerCase();};
 const list=p=>{p=key(p);return (Array.isArray(data.profiles[p])?data.profiles[p]:[]).map(x=>({...x}));};
 const save=(p,rows)=>{p=key(p);const next={version:1,profiles:{...data.profiles,[p]:rows}};const payload=Buffer.from(JSON.stringify(next,null,2),'utf8');if(payload.length>MAX_BOOKMARK_BYTES)throw Error('Bookmark storage is too large');writeAtomicBookmarks(storage,file,payload);data=next;return list(p);};
 return {list,toggle(profile,target,title){checkProfile(profile);const u=address(target);const rows=list(profile),index=rows.findIndex(x=>x.url===u.href);if(index>=0)rows.splice(index,1);else{if(rows.length>=200)throw Error('Bookmark limit (200)');rows.push({id:crypto.randomBytes(8).toString('hex'),url:u.href,title:String(title||u.hostname).slice(0,160)});}return save(profile,rows);},remove(profile,id){return save(profile,list(profile).filter(x=>x.id!==id));}};
}
module.exports={createBookmarks};

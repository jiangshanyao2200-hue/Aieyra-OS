// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; hashPattern; ordinaryDirectory; durableJSON; hashes; createAttachmentReferences
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/attachment-references.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs=require('node:fs/promises'),{constants:fsConstants}=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const hashPattern=/^[a-f0-9]{64}$/u;
const FORBIDDEN_KEYS=new Set(['__proto__','constructor','prototype']);
const TRANSIENT=new Set(['EPERM','EACCES','EBUSY','ETXTBSY']);
const isTransient=error=>TRANSIENT.has(String(error?.code||'').toUpperCase());
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const canonical=p=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
async function ordinaryDirectory(dir){
 const resolved=path.resolve(dir);
 // Inspect every already-existing ancestor BEFORE mkdir so a symlinked parent
 // cannot cause directory creation outside the intended storage boundary.
 let probe=resolved;
 for(;;){
  try{
   const pst=await fs.lstat(probe);
   if(!pst.isDirectory()||pst.isSymbolicLink()||canonical(await fs.realpath(probe))!==canonical(probe)){
    throw Error('附件存储目录已重定向，原文件已保留。');
   }
   break;
  }catch(error){
   if(error?.code!=='ENOENT')throw error;
   const parent=path.dirname(probe);
   if(parent===probe)break;
   probe=parent;
  }
 }
 await fs.mkdir(resolved,{recursive:true});
 const st=await fs.lstat(resolved);
 if(!st.isDirectory()||st.isSymbolicLink()||canonical(await fs.realpath(resolved))!==canonical(resolved))throw Error('附件存储目录已重定向，原文件已保留。');
}
async function readRefFileOnce(file){
 const maxBytes=4*1024*1024;
 let handle=null;
 try{
  const pre=await fs.lstat(file,{bigint:true});
  if(!pre.isFile()||pre.isSymbolicLink()||pre.nlink>1n||pre.size>BigInt(maxBytes))throw Error('附件引用记录损坏，原文件已保留。');
  handle=await fs.open(file,fsConstants.O_RDONLY|(fsConstants.O_NOFOLLOW||0)|(fsConstants.O_NONBLOCK||0));
  const st=await handle.stat({bigint:true});
  if(!st.isFile()||st.nlink>1n||st.size>BigInt(maxBytes)||(pre.ino&&st.ino&&(st.dev!==pre.dev||st.ino!==pre.ino)))throw Error('附件引用记录损坏，原文件已保留。');
  const chunks=[];let total=0;const buf=Buffer.allocUnsafe(Math.min(65536,maxBytes+1));
  for(;;){
   const {bytesRead}=await handle.read(buf,0,Math.min(buf.length,maxBytes+1-total),null);
   if(bytesRead<=0)break;
   total+=bytesRead;
   if(total>maxBytes)throw Error('附件引用记录损坏，原文件已保留。');
   chunks.push(Buffer.from(buf.subarray(0,bytesRead)));
  }
  return Buffer.concat(chunks,total);
 }catch(error){
  if(error.code==='ENOENT')return null;
  if(error.code==='ELOOP')throw Error('附件引用记录损坏，原文件已保留。');
  throw error;
 }finally{
  if(handle)await handle.close().catch(()=>{});
 }
}
async function readRefFile(file){
 for(let attempt=0;;attempt++){
  try{return await readRefFileOnce(file);}
  catch(error){if(!isTransient(error)||attempt>=4)throw error;await pause(Math.min(160,20*2**attempt));}
 }
}
async function durableJSON(file,value,expectedSha){
 const payload=Buffer.from(JSON.stringify(value),'utf8');
 if(payload.length>4*1024*1024)throw Error('附件引用记录超过 4 MiB 上限，原记录已保留。');
 const dir=path.dirname(file);await ordinaryDirectory(dir);
 const beforeBytes=await readRefFile(file);
 const beforeSha=beforeBytes?digest(beforeBytes):'missing';
 if(expectedSha!==undefined&&beforeSha!==expectedSha)throw Object.assign(Error('附件引用记录已在别处更新，原记录已保留。'),{code:'ATTACHMENT_REF_CONFLICT'});
 const temp=path.join(dir,'.reference-'+crypto.randomUUID()+'.tmp');let handle;
 try{
  handle=await fs.open(temp,'wx',0o600);await handle.writeFile(payload);await handle.sync();await handle.close();handle=null;
  for(let attempt=0;;attempt++){
   if(attempt>0){
    let currentBytes;
    try{currentBytes=await readRefFileOnce(file);}
    catch(error){if(!isTransient(error)||attempt>=4)throw error;await pause(Math.min(160,20*2**attempt));continue;}
    if((currentBytes?digest(currentBytes):'missing')!==beforeSha)throw Object.assign(Error('附件引用记录已在别处更新，原记录已保留。'),{code:'ATTACHMENT_REF_CONFLICT'});
   }
   try{await fs.rename(temp,file);break;}
   catch(error){if(!isTransient(error)||attempt>=4)throw error;await pause(Math.min(160,20*2**attempt));}
  }
 }
 finally{await handle?.close();await fs.unlink(temp).catch(()=>{});}
}
function hashes(values){
 if(!Array.isArray(values)||values.length>20000||values.some(h=>!hashPattern.test(h)))throw Error('附件引用清单无效，快照已保留。');
 return [...new Set(values)].sort();
}
function createAttachmentReferences(config,owner){
 if(!/^[a-f0-9]{16,64}$/u.test(owner))throw Error('附件所属会话无效。');
 const file=path.join(require('../src/paths.cjs').privatePath(config,'attachments'),'references-v2',owner+'.json');
 let tail=Promise.resolve();
 const views=new Map();
 async function readSnapshot(){
  const raw=await readRefFile(file);
  const sha=raw?digest(raw):'missing';
  let loaded;
  if(raw===null){
   loaded={version:2,owner,refs:[],pending:{},sends:{}};
  }else{
   try{loaded=JSON.parse(raw.toString('utf8'));}
   catch{throw Error('附件引用记录损坏，原文件已保留。');}
  }
  if(!loaded||typeof loaded!=='object'||Array.isArray(loaded)||loaded.version!==2||loaded.owner!==owner||!loaded.pending||typeof loaded.pending!=='object'||Array.isArray(loaded.pending)||!loaded.sends||typeof loaded.sends!=='object'||Array.isArray(loaded.sends))throw Error('附件引用记录损坏，原文件已保留。');
  hashes(loaded.refs);for(const h of [...Object.values(loaded.pending),...Object.values(loaded.sends)])hashes(h);
  return {state:loaded,sha};
 }
 function serial(fn){const result=tail.then(fn);tail=result.catch(()=>{});return result;}
 async function mutate(transform){
  for(let attempt=0;;attempt++){
   const {state,sha}=await readSnapshot();
   const outcome=await transform(state);
   if(outcome.next){
    try{await durableJSON(file,outcome.next,sha);}
    catch(error){
     if(error?.code==='ATTACHMENT_REF_CONFLICT'&&attempt<3)continue;
     throw error;
    }
   }
   outcome.afterCommit?.();
   return outcome.result;
  }
 }
 return {
  begin(){
   const t=crypto.randomUUID();
   if(views.size>=32)views.delete(views.keys().next().value);
   views.set(t,{sequence:0,refs:[]});
   return t;
  },
  stage(fn){return serial(async()=>{
   await readSnapshot();
   const entries=await fn(),receipt=crypto.randomUUID(),staged=hashes(entries.map(a=>a.sha256));
   return mutate(state=>({
    next:{...state,pending:{...state.pending,[receipt]:staged}},
    result:{attachments:entries,receipt},
   }));
  });},
  sync(p){return serial(async()=>{
   const view=views.get(p?.token);
   const receipts=p?.receipts||[];
   if(!Array.isArray(receipts)||receipts.length>20000||receipts.some(r=>typeof r!=='string'||r.length>64||FORBIDDEN_KEYS.has(r)))throw Error('附件选择回执无效。');
   return mutate(state=>{
    if(!view||!Number.isSafeInteger(p.sequence)||p.sequence<=view.sequence){
     if(view&&receipts.some(r=>Object.hasOwn(state.pending,r))){
      const pending=Object.assign(Object.create(null),state.pending);for(const r of receipts)delete pending[r];
      return {next:{...state,pending:{...pending}},result:{ok:true,stale:true}};
     }
     return {next:null,result:{ok:true,stale:true}};
    }
    const nextRefs=hashes(p.hashes);
    const combined=hashes([...views.entries()].flatMap(([k,v])=>k===p.token?nextRefs:v.refs));
    const pending=Object.assign(Object.create(null),state.pending);for(const r of receipts)delete pending[r];
    return {
     next:{...state,refs:combined,pending:{...pending}},
     afterCommit:()=>{view.refs=nextRefs;view.sequence=p.sequence;},
     result:{ok:true,sequence:p.sequence},
    };
   });
  });},
  pinSend(id,values){return serial(async()=>{
   if(typeof id!=='string'||!id||id.length>512||FORBIDDEN_KEYS.has(id))throw Error('发送引用编号无效。');
   const clean=hashes(values);
   return mutate(state=>{
    const sends=Object.assign(Object.create(null),state.sends);sends[id]=clean;
    return {next:{...state,sends:{...sends}}};
   });
  });},
  settleSend(id){return serial(async()=>{
   if(typeof id!=='string'||FORBIDDEN_KEYS.has(id))return;
   return mutate(state=>{
    const sends=Object.assign(Object.create(null),state.sends);delete sends[id];
    return {next:{...state,sends:{...sends}}};
   });
  });},
 };
}
module.exports={createAttachmentReferences,ordinaryDirectory};

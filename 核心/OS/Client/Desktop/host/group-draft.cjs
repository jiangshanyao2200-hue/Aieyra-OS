// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; maxBytes; validId; createGroupDraftStore
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/group-draft.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs=require('node:fs/promises'),{constants:fsConstants}=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {TextDecoder}=require('node:util');
const {ordinaryDirectory}=require('./attachment-references.cjs');
const {acquireDraftWriteLock}=require('./draft-write-lock.cjs');
const maxBytes=64*1024,revision=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/u.test(id);
const maxRecordBytes=1024*1024;
const TRANSIENT=new Set(['EPERM','EACCES','EBUSY','ETXTBSY']);
const isTransient=error=>TRANSIENT.has(String(error?.code||'').toUpperCase());
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));

function submissionFields(pending,owner,text){
 if(!Array.isArray(pending)||typeof owner!=='string')throw Error('群聊发送记录格式无效。');
 const ids=new Set();
 const entries=pending.map(entry=>{
  const {request_id,message,after,at}=entry||{};
  if(typeof request_id!=='string'||!/^[a-f0-9-]{36}$/iu.test(request_id)||ids.has(request_id)||
     typeof message!=='string'||!message.trim()||Buffer.byteLength(message)>maxBytes||
     !Number.isSafeInteger(after)||after<0||typeof at!=='string'||!Number.isFinite(Date.parse(at)))throw Error('群聊发送记录格式无效。');
  ids.add(request_id);
  return {request_id,message,after,at};
 });
 if(owner&&!entries.some(e=>e.request_id===owner&&e.message===text.trim()))throw Error('群聊输入归属无效。');
 return {pending:entries,owner};
}

function createGroupDraftStore(config){
 const dir=path.join(require('../src/paths.cjs').privatePath(config,'runtime'),'group-drafts');
 const queues=new Map(),pending=new Set();
 function fileFor(id){if(!validId(id))throw Error('群聊标识无效。');return path.join(dir,id+'.json');}
 function serial(id,fn){
  const previous=queues.get(id)||Promise.resolve();
  const next=previous.catch(()=>{}).then(fn);
  let tracked;
  tracked=next.finally(()=>{pending.delete(tracked);if(queues.get(id)===tail)queues.delete(id);});
  const tail=tracked.catch(()=>{});
  queues.set(id,tail);pending.add(tracked);
  return tracked;
 }
 async function assertOrdinaryLeafIfExists(file){
  try{
   const st=await fs.lstat(file,{bigint:true});
   if(!st.isFile()||st.isSymbolicLink()||st.nlink>1n)throw Error('群聊草稿记录异常，原文件已保留。');
  }catch(error){
   if(error.code!=='ENOENT')throw error;
  }
 }
 async function currentOnce(id){
  const file=fileFor(id);await ordinaryDirectory(dir);
  let bytes,handle=null;
  try{
   const st=await fs.lstat(file,{bigint:true});
   if(!st.isFile()||st.isSymbolicLink()||st.nlink>1n||st.size>BigInt(maxRecordBytes))throw Error('群聊草稿记录异常，原文件已保留。');
   handle=await fs.open(file,fsConstants.O_RDONLY|(fsConstants.O_NOFOLLOW||0)|(fsConstants.O_NONBLOCK||0));
   const fst=await handle.stat({bigint:true});
   if(!fst.isFile()||fst.nlink>1n||fst.size>BigInt(maxRecordBytes)||(st.ino!==0n&&fst.ino!==0n&&(fst.dev!==st.dev||fst.ino!==st.ino)))throw Error('群聊草稿记录异常，原文件已保留。');
   const chunks=[],buf=Buffer.allocUnsafe(Math.min(65536,maxRecordBytes+1));let total=0;
   for(;;){
    const {bytesRead}=await handle.read(buf,0,Math.min(buf.length,maxRecordBytes+1-total),null);
    if(bytesRead<=0)break;
    total+=bytesRead;
    if(total>maxRecordBytes)throw Error('群聊草稿记录异常，原文件已保留。');
    chunks.push(Buffer.from(buf.subarray(0,bytesRead)));
   }
   bytes=Buffer.concat(chunks,total);
  }catch(error){if(error.code==='ENOENT')return {text:'',revision:'missing'};throw error;}
  finally{if(handle)await handle.close().catch(()=>{});}
  let saved;try{saved=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw Error('群聊草稿内容损坏，原文件已保留。');}
  if(![1,2].includes(saved?.version)||saved.group_id!==id||typeof saved.text!=='string'||Buffer.byteLength(saved.text)>maxBytes)throw Error('群聊草稿格式无效，原文件已保留。');
  const fields=saved.version===2?submissionFields(saved.pending,saved.owner,saved.text):{};
  return {text:saved.text,revision:revision(bytes),...fields};
 }
 async function current(id){
  for(let attempt=0;;attempt++){
   try{return await currentOnce(id);}
   catch(error){if(!isTransient(error)||attempt>=4)throw error;await pause(Math.min(160,20*2**attempt));}
  }
 }
 async function load(id){return serial(id,async()=>({ok:true,...await current(id)}));}
 async function save({id,text,pending,owner='',expected_revision:expected}){
  if(typeof text!=='string'||Buffer.byteLength(text)>maxBytes)throw Error('群聊草稿过大，当前输入仍保留在窗口中。');
  if(typeof expected!=='string'||(expected!=='missing'&&!/^[a-f0-9]{64}$/u.test(expected)))throw Error('群聊草稿版本无效。');
  const conflictResult=rev=>({ok:false,code:'GROUP_DRAFT_CONFLICT',error:'群聊草稿已在另一个窗口更新；当前输入仍保留，请先核对。',revision:rev});
  return serial(id,async()=>{
   const file=fileFor(id);await ordinaryDirectory(dir);
   const release=await acquireDraftWriteLock(file+'.write-lock');
   try{
    const before=await current(id);
    if(before.revision!==expected)return conflictResult(before.revision);
    if(pending===undefined&&before.pending?.length)throw Error('群聊还有待确认发送，请从更新后的窗口保存。');
    const fields=submissionFields(pending===undefined?[]:pending,owner,text);
    if(!text&&!fields.pending.length){
     if(before.revision!=='missing'){
      for(let attempt=0;;attempt++){
       if(attempt>0){
        let live;
        try{live=await currentOnce(id);}
        catch(error){if(!isTransient(error)||attempt>=4)throw error;await pause(Math.min(160,20*2**attempt));continue;}
        if(live.revision!==expected)return conflictResult(live.revision);
       }
       await ordinaryDirectory(dir);
       await assertOrdinaryLeafIfExists(file);
       try{await fs.unlink(file);break;}
       catch(error){
        if(error.code==='ENOENT')break;
        if(!isTransient(error)||attempt>=4)throw error;
        await pause(Math.min(160,20*2**attempt));
       }
      }
     }
     return {ok:true,revision:'missing'};
    }
    const bytes=Buffer.from(JSON.stringify({version:2,group_id:id,text,...fields}));
    if(bytes.length>maxRecordBytes)throw Error('群聊待确认记录过大，当前输入仍保留。');
    const temp=path.join(dir,'.'+id+'.'+crypto.randomUUID()+'.tmp');let handle;
    try{
     handle=await fs.open(temp,'wx',0o600);await handle.writeFile(bytes);await handle.sync();await handle.close();handle=null;
     await ordinaryDirectory(dir);
     await assertOrdinaryLeafIfExists(file);
     for(let attempt=0;;attempt++){
      if(attempt>0){
       let live;
       try{live=await currentOnce(id);}
       catch(error){if(!isTransient(error)||attempt>=4)throw error;await pause(Math.min(160,20*2**attempt));continue;}
       if(live.revision!==expected)return conflictResult(live.revision);
      }
      try{await fs.rename(temp,file);break;}
      catch(error){if(!isTransient(error)||attempt>=4)throw error;await pause(Math.min(160,20*2**attempt));}
     }
    }
    finally{await handle?.close();await fs.unlink(temp).catch(()=>{});}
    return {ok:true,revision:revision(bytes)};
   }finally{await release();}
  });
 }
 return {load,save,async flush(){while(pending.size)await Promise.all([...pending]);}};
}
module.exports={createGroupDraftStore};

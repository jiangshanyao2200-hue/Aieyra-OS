// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; limit; empty; validate; hashesOf; createComposerDraft
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/composer-draft.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
const {isDeepStrictEqual,TextDecoder}=require('node:util');
const {ordinaryDirectory,createAttachmentReferences}=require('./attachment-references.cjs');
const {validateSelection}=require('./attachments.cjs');
const {acquireDraftWriteLock}=require('./draft-write-lock.cjs');
const {validateProgramContext}=require('../../../Program/contract/reference-context.cjs');
const limit=512*1024,hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const empty=()=>({value:'',pastes:'',attachments:[]});
async function validate(value){
 if(!value||typeof value.value!=='string'||typeof value.pastes!=='string'||Buffer.byteLength(JSON.stringify(value))>limit)throw Error('草稿过大或记录不完整，当前输入已保留。');
 const {PasteDraft}=await import(pathToFileURL(path.join(__dirname,'../ui/paste-blocks.mjs')).href);
 const draft=new PasteDraft();draft.restore(value.value,value.pastes);
 validateSelection(value.attachments);
 const result={value:value.value,pastes:value.pastes,attachments:structuredClone(value.attachments)};
 if(value.context)result.context=validateProgramContext(value.context);
 if(value.outbox!==undefined){
  if(!Array.isArray(value.outbox)||value.outbox.length>64)throw Error('待发消息记录过多或不完整，原记录已保留。');
  const ids=new Set();result.outbox=value.outbox.map(e=>{
   if(!e||typeof e.text!=='string'||Buffer.byteLength(e.text)>65536||!['session_id','request_id'].every(k=>typeof e[k]==='string'&&/^[a-zA-Z0-9:_-]{1,160}$/.test(e[k]))||!['prepared','pending',undefined].includes(e.delivery))throw Error('待发消息记录不完整，原记录已保留。');
   const key=e.session_id+'/'+e.request_id;if(ids.has(key))throw Error('待发消息身份重复，原记录已保留。');ids.add(key);
   validateSelection(e.attachments||[]);
   const next={session_id:e.session_id,request_id:e.request_id,text:e.text,delivery:e.delivery||'pending',attachments:structuredClone(e.attachments||[])};
   if(e.partner){
    const {route,peer,scope}=e.partner;
    const home=typeof scope?.home_session==='string'&&scope.home_session===e.session_id&&/^[a-z0-9_-]{1,64}$/i.test(e.session_id);
    const project=/^proj-[a-z0-9][a-z0-9_-]{0,62}$/.test(scope?.project_id);
    if(home===project||Object.keys(scope||{}).length!==1||!['auto','both','single'].includes(route)||!(route==='auto'?peer==='':/^[a-f0-9]{32}$/.test(peer)))throw Error('搭档会话记录不完整，原稿已保留');
    next.partner={route,peer,scope:home?{home_session:e.session_id}:{project_id:scope.project_id}};
   }
   if(e.preserve_draft!==undefined&&typeof e.preserve_draft!=='boolean')throw Error('待发消息草稿标记无效');
   if(e.preserve_draft!==undefined)next.preserve_draft=e.preserve_draft;
   if(e.context)next.context=validateProgramContext(e.context);
   if(e.rejection){if(!['edited','attachment_rejected','not_admitted','local_save_failed'].includes(e.rejection.code)||typeof e.rejection.message!=='string'||e.rejection.message.length>4096)throw Error('未发送回执不完整，原记录已保留。');next.rejection={code:e.rejection.code,message:e.rejection.message};}
   return next;
  });
 }
 return result;
}
const hashesOf=d=>[...d.attachments,...(d.outbox||[]).flatMap(e=>e.attachments||[])].map(a=>a.sha256);
const TRANSIENT=new Set(['EPERM','EACCES','EBUSY','ETXTBSY']);
const isTransient=error=>TRANSIENT.has(String(error?.code||'').toUpperCase());
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function createComposerDraft(config,workdir,{sessionID=''}={}){
 if(typeof workdir!=='string'||!workdir||/[\x00-\x1f\x7f]/.test(workdir)||/^(?:\\\\|\/\/|\/\\|\\\/)/.test(workdir)||/^[\\/]\?\?[\\/]/.test(workdir)||workdir.split(/[\\/]+/).some(seg=>seg==='..')||!path.isAbsolute(workdir))throw Error('草稿工作目录无效。');
 if(sessionID&&!/^[a-f0-9]{32}$/.test(sessionID))throw Error('草稿所属会话无效。');
 const canonical=p=>process.platform==='win32'?path.resolve(p).toLowerCase():path.resolve(p);
 const scope=hash(canonical(require('../../../Contracts/storage/profile.cjs').identityConfig(config))+'\0'+(sessionID?'conversation:'+sessionID:canonical(workdir)));
 const file=path.join(require('../src/paths.cjs').privatePath(config,'runtime'),'composer-drafts',scope+'.json');
 const refs=createAttachmentReferences(config,scope);
 // Shared reads can return after a later write. Order the replies within
 // this store, including a change back to identical content.
 let confirmedWrite='',draftGeneration=0;
 let loaded=false,expected='missing',state=empty(),tail=Promise.resolve(),lastSave=Promise.resolve(),closing=false,token='',sequence=0;
 function serial(fn){const result=tail.then(fn);tail=result.catch(()=>{});return result;}
 function assertOrdinaryLeafIfExists(){
  try{
   const st=fs.lstatSync(file,{bigint:true});
   if(!st.isFile()||st.isSymbolicLink()||st.nlink>1n)throw Error('本地草稿记录异常，原文件已保留。');
  }catch(error){
   if(error.code!=='ENOENT')throw error;
  }
 }
 function readBytesOnce(){
  const maxBytes=limit+1024;
  let fd=null;
  try {
   const st=fs.lstatSync(file,{bigint:true});
   if(!st.isFile()||st.isSymbolicLink()||st.nlink>1n||st.size>BigInt(maxBytes))throw Error('本地草稿记录异常，原文件已保留。');
   fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
   const fst=fs.fstatSync(fd,{bigint:true});
   if(!fst.isFile()||fst.nlink>1n||fst.size>BigInt(maxBytes)||(st.ino!==0n&&fst.ino!==0n&&(fst.dev!==st.dev||fst.ino!==st.ino)))throw Error('本地草稿记录异常，原文件已保留。');
   const chunks=[],buf=Buffer.allocUnsafe(Math.min(65536,maxBytes+1));let total=0;
   for(;;){
    const n=fs.readSync(fd,buf,0,Math.min(buf.length,maxBytes+1-total),null);
    if(n<=0)break;
    total+=n;
    if(total>maxBytes)throw Error('本地草稿记录异常，原文件已保留。');
    chunks.push(Buffer.from(buf.subarray(0,n)));
   }
   return Buffer.concat(chunks,total);
  }
  catch(error){if(error.code==='ENOENT')return null;throw error;}
  finally{if(fd!==null)try{fs.closeSync(fd);}catch{}}
 }
 async function readBytes(){
  for(let attempt=0;;attempt++){
   try{return readBytesOnce();}
   catch(error){if(!isTransient(error)||attempt>=4)throw error;await pause(Math.min(160,20*2**attempt));}
  }
 }
 async function currentOnDisk(){
  const bytes=await readBytes();
  return !!bytes&&hash(bytes)===expected;
 }
 async function load(){
  if(loaded)return;
  await ordinaryDirectory(path.dirname(file));
  const bytes=await readBytes();
  if(bytes){
   let saved;try{saved=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw Error('本地草稿内容损坏，原文件已保留，请先复制当前输入。');}
   if(!saved||saved.version!==1||saved.scope!==scope)throw Error('本地草稿所属工作目录不符。');state=await validate(saved.draft);expected=hash(bytes);
  }
  loaded=true;
 }
 async function commit(value,shared=false){
   const next=await validate(value);
   // Older drafts can omit defaults. Check the shape the next open will
   // actually read before touching the old draft or its attachment pins.
   if(Buffer.byteLength(JSON.stringify(next))>limit)throw Error('草稿过大，当前输入与原记录已保留。');
   const hashes=[...new Set(hashesOf(next))];
   await ordinaryDirectory(path.dirname(file));
   // Hold the same lock across reference and draft writes. A stale host must
   // not replace another host's draft or its attachment retention journal.
   const release=await acquireDraftWriteLock(file+'.write-lock');
   try {
   const bytes=await readBytes();
   if((bytes?hash(bytes):'missing')!==expected)throw Error('另一个窗口已更新本地草稿，当前输入已保留，请先核对其它窗口。');
   // Pin before committing. Failed writes conservatively retain snapshots.
   const pinned=[...new Set([...hashesOf(state),...hashes])];
   await refs.pinSend('composer-draft',pinned);
   const text=JSON.stringify({version:1,scope,draft:next});
    const temp=file+'.'+crypto.randomUUID()+'.tmp';let fd;
    try {
     fd=fs.openSync(temp,'wx',0o600);fs.writeFileSync(fd,text);fs.fsyncSync(fd);fs.closeSync(fd);fd=null;
     await ordinaryDirectory(path.dirname(file));
     assertOrdinaryLeafIfExists();
     for(let attempt=0;;attempt++){
      if(attempt>0){
       let current;
       try{current=readBytesOnce();}
       catch(error){if(!isTransient(error)||attempt>=4)throw error;await pause(Math.min(160,20*2**attempt));continue;}
       if((current?hash(current):'missing')!==expected)throw Error('另一个窗口已更新本地草稿，当前输入已保留，请先核对其它窗口。');
      }
      try{fs.renameSync(temp,file);break;}
      catch(error){if(!isTransient(error)||attempt>=4)throw error;await pause(Math.min(160,20*2**attempt));}
     }
    }
    finally {if(fd!=null)fs.closeSync(fd);if(fs.existsSync(temp))try{fs.unlinkSync(temp);}catch{}}
   const previous=expected;
   state=next;expected=hash(text);confirmedWrite='';draftGeneration++;
   if(shared&&expected!==previous)token='';
   if(hashes.length<pinned.length)await refs.pinSend('composer-draft',hashes).catch(()=>{});
   return {ok:true,revision:expected,draft:structuredClone(state)};
   }finally{await release();}
 }
 return {
  file,
  sharedRead(){return serial(async()=>{await load();return {ok:true,revision:expected,draftGeneration,draft:structuredClone(state)};});},
  sharedSave(p){
   if(closing)return Promise.reject(Error('窗口正在关闭，草稿保存已收尾。'));
   // A renderer can lose the RPC reply after a durable commit. Only confirm
   // the exact last operation, without writing or replacing the close barrier.
   if(Object.hasOwn(p,'confirm_write'))return serial(async()=>{
    if(!confirmedWrite||confirmedWrite!==p.confirm_write)return {ok:true,confirmed:false};
    return await currentOnDisk()?{ok:true,confirmed:true,revision:expected,draftGeneration}:{ok:true,confirmed:false};
   });
   lastSave=serial(async()=>{
    await load();
    if(p.revision!==expected){
     // Matching text alone says nothing about ownership of the pending sends.
     // Converging views can resume without rewriting or taking another receipt.
     if(isDeepStrictEqual(await validate(p.draft),state)&&await currentOnDisk())
      return {ok:true,revision:expected,draftGeneration,draft:structuredClone(state)};
     return {ok:false,conflict:true,revision:expected,draft:structuredClone(state),error:'另一个入口已修改草稿。请先复制本窗输入，核对两边的草稿和待发记录，一致后重试。'};
    }
    const result=await commit(p.draft,true);
    if(typeof p.write_id==='string'&&p.write_id.length<=64)confirmedWrite=p.write_id;
    return {...result,draftGeneration};
   });return lastSave;
  },
  inspect(){return serial(async()=>{await load();return structuredClone(state);});},
  open(){return serial(async()=>{await load();token=crypto.randomUUID();sequence=0;return {token,draft:structuredClone(state)};});},
  save(p){
   if(closing)return Promise.reject(Error('窗口正在关闭，草稿保存已收尾。'));
   const prior=lastSave;
   const next=serial(async()=>{
    await load();if(!token||p.token!==token||!Number.isSafeInteger(p.sequence)||p.sequence<=sequence)return {ok:true,stale:true};
    const result=await commit(p.draft);sequence=p.sequence;return {...result,sequence};
   });
   lastSave=next.then(res=>res?.stale?prior:res);
   lastSave.catch(()=>{});
   return next;
  },
  flush:()=>lastSave,
  async close(){closing=true;try{await tail;await lastSave;}catch(error){closing=false;throw error;}},
 };
}
module.exports={createComposerDraft};

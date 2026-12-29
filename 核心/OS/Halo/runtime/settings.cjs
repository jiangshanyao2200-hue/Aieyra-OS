// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Halo/runtime/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; cfg; createHaloStore
// Impact: python -B scripts/code-atlas.py show Halo/runtime/settings.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const cfg=require('../../Core/platform/config-file.cjs');
const {checkPath}=require('../../Contracts/storage/ownership.cjs');
const {validateSelection}=require('../contract/definition.mjs');
// Independent sibling file; neither Theme nor personality owns Halo selection.
function createHaloStore(config,{changed=()=>{}}={}){
 const file=path.join(path.dirname(config),'halo.json');let active=null,ready=false;
 function assertRegularIfPresent(){
  checkPath(path.dirname(path.resolve(file)));
  try{
   const st=fs.lstatSync(file,{bigint:true});
   if(st.isSymbolicLink()||!st.isFile()||st.nlink>1n)throw Error('光圈配置不可为符号链接、硬链接或非常规文件');
   return st;
  }catch(err){
   if(err?.code==='ENOENT')return null;
   throw err;
  }
 }
 function read(){
  try{
   const st=assertRegularIfPresent();
   if(!st)return {ok:true,version:'missing',selection:null};
   if(st.size>70000n)throw Error('光圈配置过大');
   const fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
   let bytes;
   try{
    const fst=fs.fstatSync(fd,{bigint:true});
    if(!fst.isFile()||fst.nlink>1n||fst.dev!==st.dev||fst.ino!==st.ino||fst.size>70000n)throw Error('光圈配置无效');
    const chunks=[];let total=0;
    const chunk=Buffer.allocUnsafe(8192);
    for(;;){
     const n=fs.readSync(fd,chunk,0,chunk.length,null);
     if(n<=0)break;
     total+=n;
     if(total>70000)throw Error('光圈配置过大');
     chunks.push(Buffer.from(chunk.subarray(0,n)));
    }
    bytes=Buffer.concat(chunks,total);
   }finally{fs.closeSync(fd);}
   const saved=JSON.parse(bytes.toString('utf8'));
   if(!saved||typeof saved!=='object'||Array.isArray(saved)||saved.schema!==1||Object.keys(saved).some(k=>!['schema','selection'].includes(k)))throw Error('光圈配置格式无效');
   return {ok:true,version:crypto.createHash('sha256').update(bytes).digest('hex'),selection:validateSelection(saved.selection)};
  }catch{
   let version='unreadable';
   try{if(assertRegularIfPresent())version=cfg.version(file);}catch{}
   return {ok:false,version,selection:null,error:'光圈配置无法读取，原文件已保留。'};
  }
 }
 function publish(value){const next=validateSelection(value);if(ready&&JSON.stringify(active)===JSON.stringify(next))return;active=next;ready=true;changed();}
 function update(selection,expected){
  if(typeof expected!=='string'||!expected)return {ok:false,error:'请先读取光圈配置版本'};
  try{
   const clean=validateSelection(selection);
   const payload=Buffer.from(JSON.stringify({schema:1,selection:clean})+'\n','utf8');
   const nextVersion=crypto.createHash('sha256').update(payload).digest('hex');
   cfg.withWriteLock(file,expected,()=>{
    assertRegularIfPresent();
    const temp=file+'.'+crypto.randomUUID()+'.tmp';
    let fd;
    try{
     fd=fs.openSync(temp,'wx',0o600);
     fs.writeFileSync(fd,payload);
     fs.fsyncSync(fd);
     fs.closeSync(fd);
     fd=undefined;
     cfg.replaceConfigFile(temp,file,expected);
    }finally{
     if(fd!==undefined){try{fs.closeSync(fd);}catch{}}
     try{fs.unlinkSync(temp);}catch{}
    }
   });
   publish(clean);
   return {ok:true,version:nextVersion,selection:structuredClone(clean)};
  }catch(error){return {ok:false,code:error.code,error:error.message};}
 }
 return {read,update,publish,public:()=>({ok:true,selection:structuredClone(active)})};
}
module.exports={createHaloStore};

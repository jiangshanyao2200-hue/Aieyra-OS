// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: fs; cache; crypto; promptIndexes; root; read; defaults; promptIndex; promptPath; runtimeOverrideRoot; prompt; releaseStage
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/resources.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs=require('node:fs'),path=require('node:path');
const {TextDecoder}=require('node:util');
const cache=new Map();
const crypto=require('node:crypto'),promptContract=require('../../../Contracts/resources/prompts.cjs');
const promptIndexes=new WeakMap();
const root=()=>process.env.AIEYRA_RESOURCE_ROOT||path.resolve(__dirname,'../../..');
const MAX_CONFIG_BYTES=16*1024*1024,MAX_PROMPT_BYTES=256*1024;
function assertRelativeName(name,label){
 if(typeof name!=='string'||!name||/[\x00-\x1f\x7f:]/.test(name)||path.isAbsolute(name)||/^[\\/]/.test(name))throw Error(label);
 const parts=name.split(/[\\/]/);
 if(parts.some(p=>!p||p==='.'||p==='..'))throw Error(label);
}
function readRegularFile(file,maxBytes,label){
 const st=fs.lstatSync(file,{bigint:true});
 if(st.isSymbolicLink()||!st.isFile()||st.size>BigInt(maxBytes))throw Error(label);
 const fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0));
 try{
  const fst=fs.fstatSync(fd,{bigint:true});
  if(!fst.isFile()||fst.dev!==st.dev||fst.ino!==st.ino||fst.size>BigInt(maxBytes))throw Error(label);
  const bytes=fs.readFileSync(fd);
  if(bytes.length>maxBytes)throw Error(label);
  return {stat:fst,bytes};
 }finally{fs.closeSync(fd);}
}
function hasRegularOverride(file,name){
 try{
  const st=fs.lstatSync(file);
  if(st.isSymbolicLink()||!st.isFile())throw Error('提示词覆盖必须是普通文件：'+name);
  return true;
 }catch(e){
  if(e.code==='ENOENT')return false;
  throw e;
 }
}
function read(name,sourceRoot=root()){
 assertRelativeName(name,'配置资源路径无效');
 const configRoot=path.resolve(sourceRoot,'Config'),file=path.resolve(configRoot,name);
 const rel=path.relative(configRoot,file);
 if(!rel||rel.startsWith('..')||path.isAbsolute(rel))throw Error('配置资源路径无效');
 const label='配置资源必须是最多 16 MiB 的普通文件：'+name;
 const stat=fs.lstatSync(file,{bigint:true});
 if(stat.isSymbolicLink()||!stat.isFile()||stat.size>BigInt(MAX_CONFIG_BYTES))throw Error(label);
 const stamp=[stat.mtimeNs,stat.ctimeNs,stat.size,stat.ino].join(':'),old=cache.get(file);
 if(old?.stamp===stamp)return old.value;
 const {stat:fst,bytes}=readRegularFile(file,MAX_CONFIG_BYTES,label);
 const value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 cache.set(file,{stamp:[fst.mtimeNs,fst.ctimeNs,fst.size,fst.ino].join(':'),value});return value;
}
function defaults(){return structuredClone(read('默认设置.json'));}
function promptIndex(sourceRoot=root()){
 let value;try{value=read('提示词索引.json',sourceRoot);}catch(e){if(e.code!=='ENOENT')throw e;value={resources:[]};}
 let index=promptIndexes.get(value);if(!index){index=promptContract.parse(value);promptIndexes.set(value,index);}return index;
}
function promptPath(name,sourceRoot=root()){
 const loc=promptIndex(sourceRoot).lookup(name),profile=require('../../../Contracts/storage/profile.cjs').active();
 const privateRoot=runtimeOverrideRoot(sourceRoot);
 if(!loc.readOnly){const file=path.join(privateRoot,loc.path);if(hasRegularOverride(file,name))return file;}
 if(profile?.unified){
  if(!loc.readOnly)for(const rel of [loc.path,loc.legacy]){const override=path.join(profile.overrides,rel);if(hasRegularOverride(override,name))return override;}
  return path.join(sourceRoot,loc.path);
 }
 if(loc.legacySHA256){
  const legacy=path.join(sourceRoot,loc.legacy);
  try{
   const {bytes}=readRegularFile(legacy,MAX_PROMPT_BYTES,'旧提示词覆盖必须是最多 256 KiB 的普通文件');
   if(crypto.createHash('sha256').update(bytes).digest('hex')!==loc.legacySHA256)return legacy;
  }catch(e){if(e.code!=='ENOENT')throw e;}
 }
 return path.join(sourceRoot,loc.path);
}
function runtimeOverrideRoot(sourceRoot=root()){
 const profile=require('../../../Contracts/storage/profile.cjs').active();
 return profile?.unified?profile.overrides:path.join(profile?.root||path.join(sourceRoot,'Data'),'Overrides');
}
function prompt(name,sourceRoot=root()){
 assertRelativeName(name,'提示词资源路径无效');
 const file=promptPath(name,sourceRoot);
 const {bytes}=readRegularFile(file,MAX_PROMPT_BYTES,'提示词必须是最多 256 KiB 的普通文件：'+name);
 return new TextDecoder('utf-8',{fatal:true}).decode(bytes).replace(/\r\n/g,'\n');
}
function releaseStage(){
 let raw;try{raw=read('运行参数.json').release_stage;}catch{}
 return Object.fromEntries(['team_collaboration','toolbox','link_situation','cli','os_first_ring','chat_only'].map(k=>[k,raw?.[k]===true]));
}
module.exports={root,read,defaults,prompt,promptIndex,promptPath,runtimeOverrideRoot,releaseStage};

'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {withWriteLock,replaceConfigFile,version}=require('../../../Core/platform/config-file.cjs');
const {recordedConversationStep}=require('./conversation-diagnostic.cjs');
const digest=value=>crypto.createHash('sha256').update(value).digest('hex');

// One bounded journal per profile and source. A prepared revision is
// identifiable even after power loss by comparing its hashes with the source.
function revisionOwner(config){
 const profile=require('../../../Contracts/storage/profile.cjs').bind(config);
 const relative=path.relative(profile.root,profile.config).replaceAll('\\','/');
 return {root:profile.root,id:profile.id||digest(process.platform==='win32'?relative.toLowerCase():relative)};
}
function readBoundedOrdinaryJson(file,maxBytes){
 const lst=fs.lstatSync(file,{bigint:true});
 if(lst.isSymbolicLink()||!lst.isFile()||lst.nlink>1n||lst.size>BigInt(maxBytes))throw Error('中枢记录文件无效或超限');
 const fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
 try{
  const fst=fs.fstatSync(fd,{bigint:true});
  if(!fst.isFile()||fst.nlink>1n||fst.dev!==lst.dev||fst.ino!==lst.ino||fst.size>BigInt(maxBytes))throw Error('中枢记录文件身份异常');
  const chunks=[],buf=Buffer.allocUnsafe(Math.min(65536,Number(fst.size)+1));
  let total=0;
  for(;;){
   const n=fs.readSync(fd,buf,0,Math.min(buf.length,maxBytes+1-total),null);
   if(n<=0)break;
   total+=n;
   if(total>maxBytes)throw Error('中枢记录文件超过大小上限');
   chunks.push(Buffer.from(buf.subarray(0,n)));
  }
  return JSON.parse(Buffer.concat(chunks,total).toString('utf8'));
 }finally{fs.closeSync(fd);}
}
function hasOrdinaryParents(rootDir,targetDir){
 const rel=path.relative(path.resolve(rootDir),path.resolve(targetDir));
 if(rel.startsWith('..')||path.isAbsolute(rel))return false;
 let cur=path.resolve(rootDir);
 const rootStat=fs.lstatSync(cur,{bigint:true,throwIfNoEntry:false});
 if(rootStat&&(rootStat.isSymbolicLink()||!rootStat.isDirectory()))return false;
 for(const seg of rel.split(/[\\/]+/).filter(Boolean)){
  cur=path.join(cur,seg);
  const st=fs.lstatSync(cur,{bigint:true,throwIfNoEntry:false});
  if(!st)break;
  if(st.isSymbolicLink()||!st.isDirectory())return false;
 }
 return true;
}
function recordChange(config,resource,{before,after,fields=[],reason='',previousText},publish){
 if(typeof resource!=='string'||!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(resource))throw Error('中枢资源标识无效');
 if(before===after)return publish();
 const profile=revisionOwner(config),id=profile.id;
 const file=path.join(profile.root,'center','revisions',id,resource+'.json');
 if(!hasOrdinaryParents(profile.root,path.dirname(file)))throw Error('中枢变更目录无效或经过链接');
 return withWriteLock(file,undefined,()=>{
  let expected=version(file);
  let history=[];
  if(expected!=='missing'){
   try{
    const parsed=readBoundedOrdinaryJson(file,4*1024*1024);
    if(!Array.isArray(parsed))throw Error('中枢变更记录格式无效');
    history=parsed;
   }catch(parseErr){
    // Quarantine corrupt auxiliary revision journal so authoritative config/profile/appearance saves are never bricked.
    const st=fs.lstatSync(file,{bigint:true,throwIfNoEntry:false});
    if(st&&!st.isSymbolicLink()&&st.isFile()&&st.nlink<=1n){
     try{fs.renameSync(file,`${file}.corrupt.${Date.now()}`);}catch{}
    }
    recordDiagnostic(config,'revision-corrupt',`${resource}:${parseErr?.code||parseErr?.message||'invalid'}`);
    history=[];
    expected=version(file);
   }
  }
  const stamp=new Date().toISOString();
  const row={at:stamp,source:resource,before,after,reason,fields,state:'prepared'};
  if(previousText!==undefined)row.previous_text=previousText;
  const rows=history.filter(r=>r&&typeof r==='object'&&!(r.state==='prepared'&&r.before===before&&r.after===after)).slice(-7);
  for(const entry of rows)if(entry.state==='prepared'&&entry.after===before)entry.state='committed';
  rows.push(row);
  function write(expected){
   const tmp=file+'.'+crypto.randomUUID()+'.tmp';
   let fd=null;
   try{
    fd=fs.openSync(tmp,'wx',0o600);
    fs.writeFileSync(fd,JSON.stringify(rows));
    fs.fsyncSync(fd);
    fs.closeSync(fd);fd=null;
    replaceConfigFile(tmp,file,expected);
   }finally{
    if(fd!==null)try{fs.closeSync(fd);}catch{}
    try{fs.unlinkSync(tmp);}catch(err){if(err?.code!=='ENOENT')throw err;}
   }
  }
  write(expected);
  let result;
  try{result=publish();}catch(error){row.state='failed';try{write(version(file));}catch{}throw error;}
  row.state='committed';
  try{write(version(file));}catch(commitErr){recordDiagnostic(config,'revision-commit-warn',`${resource}:${commitErr?.code||commitErr?.message||'write_failed'}`);}
  return result;
 });
}
// Use only bounded operation names and HTTP status. Never copy payloads,
// response text, user identifiers, URLs or headers into these dimensions.
const roomSteps=new Set(['availability','agenda','directory','presence','room','avatar','discuss','announce','feedback','inbox','profile','vote']);
const canvasSteps=new Set(['open','save','import','submit','status','iris_turn','iris_submit','iris_review','orderActivity','cancel']);
function ipcDiagnostic(method,code,action,status){
 const detail=method+':'+code;
 if(method==='growthRoom'&&code==='cloud_http'){
  const phase=roomSteps.has(action)?action:'unknown';
  const http=Number.isInteger(status)&&status>=400&&status<=599?':'+status:'';
  return detail+':'+phase+http;
 }
 if(method==='workspaceCanvas'&&code==='Error'&&canvasSteps.has(action))return detail+':'+action;
 return detail;
}
// The desktop writes its rotating diagnostic stream directly in the profile's
// Center directory. Historical diagnostics remain readable at their old paths.
function recordDiagnostic(config,phase,detail,action){
 try{
  const profile=revisionOwner(config),dir=path.join(profile.root,'center','diagnostics',profile.id);
  const file=path.join(dir,'os-dock.log');
  if(!hasOrdinaryParents(profile.root,dir))return;
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const dirStat=fs.lstatSync(dir,{bigint:true});
  if(dirStat.isSymbolicLink()||!dirStat.isDirectory())return;
  const cur=fs.lstatSync(file,{bigint:true,throwIfNoEntry:false});
  if(cur&&(cur.isSymbolicLink()||!cur.isFile()||cur.nlink>1n))return;
  if((cur?.size||0n)>262144n){
   const old=fs.lstatSync(file+'.old',{bigint:true,throwIfNoEntry:false});
   if(old&&(old.isSymbolicLink()||!old.isFile()||old.nlink>1n))return;
   fs.renameSync(file,file+'.old');
  }
  const flags=fs.constants.O_WRONLY|fs.constants.O_APPEND|fs.constants.O_CREAT|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0);
  const fd=fs.openSync(file,flags,0o600);
  try{
   const fst=fs.fstatSync(fd,{bigint:true});
   if(!fst.isFile()||fst.nlink>1n)return;
   const step=recordedConversationStep(phase,detail,action);
   fs.writeFileSync(fd,JSON.stringify({phase,detail:String(detail).slice(0,500),...(step?{action:step.action}:{}),
    time:new Date().toISOString(),pid:process.pid})+'\n');
  }finally{fs.closeSync(fd);}
 }catch{/* Diagnostics are best effort during shutdown or media failure. */}
}
// Count nested producer directories without opening report bodies or following links.
// Bound the work per sample even if an external producer accumulated a large backlog.
async function directoryInventory(root){
 const stats=await fs.promises.lstat(root);
 if(stats.isSymbolicLink()||!stats.isDirectory())return {available:false};
 const pending=[root],counts={files:0,directories:0};
 let remaining=2048;
 while(pending.length){
  const dir=pending.pop();
  let entries;
  try{entries=await fs.promises.opendir(dir);}
  catch(error){if(error.code==='ENOENT')continue;counts.partial=true;continue;}
  for await(const entry of entries){
   if(remaining--===0)return {...counts,partial:true};
   if(entry.isSymbolicLink())continue;
   if(entry.isFile())counts.files++;
   if(entry.isDirectory()){
    const nextDir=path.join(dir,entry.name);
    try{
     const dst=await fs.promises.lstat(nextDir);
     if(dst.isSymbolicLink()||!dst.isDirectory())continue;
    }catch{continue;}
    counts.directories++;pending.push(nextDir);
   }
  }
 }
 return counts;
}

// Publish only a count, clock and operation to the Center telemetry stream.
const observations=new Map();
async function observeChanges(config){
 const profile=revisionOwner(config),id=profile.id;
 const center=path.join(profile.root,'center'),sources={};
 for(const resource of ['agreement','appearance','companion-profile','config','flow']){
  const file=resource==='flow'?path.join(center,'prompt-revisions',id,'dynamic-prompts.json'):path.join(center,'revisions',id,resource+'.json');
  try{
   if(!hasOrdinaryParents(profile.root,path.dirname(file)))continue;
   const stat=fs.lstatSync(file,{bigint:true});
   if(stat.isSymbolicLink()||!stat.isFile()||stat.nlink>1n||stat.size>20n*1024n*1024n)continue;
   const signature=[stat.size,stat.mtimeMs,stat.ctimeMs,stat.ino].join('/');
   const cached=observations.get(file);
   if(cached?.signature===signature){sources[resource]=cached.reading;continue;}
   const doc=readBoundedOrdinaryJson(file,20*1024*1024);
   const rows=resource==='flow'?doc.history||[]:doc.filter(r=>r.state==='committed');
   sources[resource]={retained:rows.length,at:rows.at(-1)?.at||null};
   if(observations.size>=64)observations.delete(observations.keys().next().value);
   observations.set(file,{signature,reading:sources[resource]});
  }catch(error){if(error.code!=='ENOENT')sources[resource]={available:false};}
 }
 // The Center manages the inventory at the original producer paths.
 const {checkPath}=require('../../../Contracts/storage/ownership.cjs');
 for(const area of ['logs','reports','desktop_diagnostics']){
  const dir=area==='desktop_diagnostics'?path.join(center,'diagnostics',id):require('../src/paths.cjs').privatePath(config,area);
  try{
   if(area==='desktop_diagnostics'){
    if(!hasOrdinaryParents(profile.root,dir)){sources[area]={available:false};continue;}
   }else{
    checkPath(dir);
   }
   sources[area]=await directoryInventory(dir);
  }
  catch(error){if(error.code!=='ENOENT')sources[area]={available:false};}
 }
 return sources;
}
module.exports={recordChange,recordDiagnostic,observeChanges,ipcDiagnostic};

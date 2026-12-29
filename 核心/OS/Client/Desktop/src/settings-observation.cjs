// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: fs; targets; location; acknowledge; observed
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/settings-observation.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),cfg=require('./config.cjs');
const {replaceConfigFile,version:fileVersion}=require('../../../Core/platform/config-file.cjs');
const {checkPath}=require('../../../Contracts/storage/ownership.cjs');
const targets={profile:'companion-profile.json',appearance:'os-appearance.json',interface:'interface-preferences.json'};
const location=config=>path.join(require('./paths.cjs').privatePath(config,'runtime'),'settings-observed');
// Only retire receipts still owned by this process. A previous crash, a
// replacement receipt or another desktop instance must not trigger a sweep.
const owned=new Map();
function readReceiptRegular(file){
 const st=fs.lstatSync(file,{bigint:true});
 if(!st.isFile()||st.isSymbolicLink()||st.nlink!==1n||st.size>65536n)return null;
 const fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
 try{
  const fst=fs.fstatSync(fd,{bigint:true});
  if(!fst.isFile()||fst.nlink!==1n||fst.dev!==st.dev||fst.ino!==st.ino||fst.size>65536n)return null;
  const buf=Buffer.allocUnsafe(65537);let total=0;
  for(;;){
   const n=fs.readSync(fd,buf,total,buf.length-total,null);
   if(n<=0)break;
   total+=n;
   if(total>65536)return null;
  }
  return buf.subarray(0,total).toString('utf8');
 }finally{fs.closeSync(fd);}
}
function drop(file){
 const contents=owned.get(file);
 if(contents===undefined)return;
 try{
  checkPath(path.dirname(file));
  if(readReceiptRegular(file)===contents)fs.unlinkSync(file);
 }
 catch{} // A concurrent replacement belongs to another generation.
 owned.delete(file);
}
function retire(){
 for(const file of owned.keys())drop(file);
}
const receiptFile=(config,scope,id)=>path.join(location(config),scope+'-'+process.pid+'-'+id+'.json');
function release(config,windowID){
 for(const scope of Object.keys(targets))drop(receiptFile(config,scope,windowID));
}
let cleanupRegistered=false;
function acknowledge(config,scope,version,windowID,effectiveZoom,zoomSource){
 if(!Object.hasOwn(targets,scope)||typeof version!=='string'||!Number.isSafeInteger(windowID)||windowID<1)throw Error('设置观察标识无效');
 if(cfg.version(path.join(path.dirname(config),targets[scope]))!==version)return {ok:true,observed:false,reason:'superseded'};
 const dir=location(config);checkPath(dir);fs.mkdirSync(dir,{recursive:true,mode:0o700});checkPath(dir);
 const row={scope,version,pid:process.pid,window_id:windowID,at:new Date().toISOString()},file=receiptFile(config,scope,windowID);
 if(scope==='interface'&&Number.isFinite(effectiveZoom)){
  row.effective_zoom=effectiveZoom;
  if(['preference','parent','size_limit','mismatch'].includes(zoomSource))row.zoom_source=zoomSource;
 }
 const contents=JSON.stringify(row);
 cfg.withWriteLock(file,undefined,()=>{
  const expected=fileVersion(file);
  const tmp=file+'.'+crypto.randomUUID()+'.tmp';
  let fd=null;
  try{
   fd=fs.openSync(tmp,'wx',0o600);
   fs.writeFileSync(fd,contents);
   fs.fsyncSync(fd);
   fs.closeSync(fd);fd=null;
   replaceConfigFile(tmp,file,expected);
  }finally{
   if(fd!==null)try{fs.closeSync(fd);}catch{}
   try{fs.unlinkSync(tmp);}catch(err){if(err?.code!=='ENOENT')throw err;}
  }
 });
 if(!cleanupRegistered){process.once('exit',retire);cleanupRegistered=true;}
 owned.set(file,contents);
 return {ok:true,observed:true};
}
function observed(config,scope,version){
 if(!Object.hasOwn(targets,scope))return {state:'request_or_open_boundary'};
 let dir,rows;
 try{dir=location(config);checkPath(dir);rows=fs.readdirSync(dir);}
 catch(e){return e.code==='ENOENT'?{state:'pending_observation',consumers:[]}:{state:'unavailable',error:e.message};}
 const consumers=[];
 for(const name of rows){
  if(!name.startsWith(scope+'-')||!name.endsWith('.json'))continue;
  // Read legacy process-only files while an older window is still open.
  const match=/^([1-9]\d{0,9})(?:-([1-9]\d{0,15}))?$/.exec(name.slice(scope.length+1,-5));
  if(!match)continue;
  const pid=Number(match[1]);
  if(pid>0x7fffffff)continue;
  const file=path.join(dir,name);
  try{
   // Check liveness before opening historical files and reject a reused local PID.
   // EPERM from signal 0 proves the target PID is alive in another privilege context.
   if(pid===process.pid){if(!owned.has(file))continue;}
   else{try{process.kill(pid,0);}catch(e){if(e?.code!=='EPERM')continue;}}
   const contents=readReceiptRegular(file);
   if(contents===null)continue;
   if(pid===process.pid&&owned.get(file)!==contents)continue;
   const row=JSON.parse(contents);
   if(!row||typeof row!=='object')continue;
   if(match[2]&&Number(match[2])!==row.window_id)continue;
   if(row.scope===scope&&row.pid===pid&&row.version===version)consumers.push(row);
  }catch{} // An exiting reader may disappear during inspection.
 }
 return {state:consumers.length?'observed':'pending_observation',consumers};
}
module.exports={targets,acknowledge,observed,release};

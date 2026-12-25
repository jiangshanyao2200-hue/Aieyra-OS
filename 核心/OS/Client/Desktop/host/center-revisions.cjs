'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {withWriteLock,replaceConfigFile,version}=require('../../../Core/platform/config-file.cjs');
const digest=value=>crypto.createHash('sha256').update(value).digest('hex');

// One bounded journal per profile and source. A prepared revision is
// identifiable even after power loss by comparing its hashes with the source.
function revisionOwner(config){
 const profile=require('../../../Contracts/storage/profile.cjs').bind(config);
 const relative=path.relative(profile.root,profile.config).replaceAll('\\','/');
 return {root:profile.root,id:profile.id||digest(process.platform==='win32'?relative.toLowerCase():relative)};
}
function recordChange(config,resource,{before,after,fields=[],reason='',previousText},publish){
 if(before===after)return publish();
 const profile=revisionOwner(config),id=profile.id;
 const file=path.join(profile.root,'center','revisions',id,resource+'.json');
 return withWriteLock(file,undefined,()=>{
  const expected=version(file);
  const history=expected==='missing'?[]:JSON.parse(fs.readFileSync(file,'utf8'));
  if(!Array.isArray(history))throw Error('中枢变更记录格式无效');
  const stamp=new Date().toISOString();
  const row={at:stamp,source:resource,before,after,reason,fields,state:'prepared'};
  if(previousText!==undefined)row.previous_text=previousText;
  const rows=history.filter(r=>!(r.state==='prepared'&&r.before===before&&r.after===after)).slice(-7);
  for(const entry of rows)if(entry.state==='prepared'&&entry.after===before)entry.state='committed';
  rows.push(row);
  function write(expected){
   const tmp=file+'.'+crypto.randomUUID()+'.tmp';
   try{fs.writeFileSync(tmp,JSON.stringify(rows),{flag:'wx',mode:0o600});replaceConfigFile(tmp,file,expected);}
   finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}
  }
  write(expected);
  let result;
  try{result=publish();}catch(error){row.state='failed';write(version(file));throw error;}
  row.state='committed';write(version(file));return result;
 });
}
// The desktop writes its rotating diagnostic stream directly in the profile's
// Center directory. Historical diagnostics remain readable at their old paths.
function recordDiagnostic(config,phase,detail){
 try{
  const profile=revisionOwner(config),dir=path.join(profile.root,'center','diagnostics',profile.id);
  const file=path.join(dir,'os-dock.log');
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  if((fs.statSync(file,{throwIfNoEntry:false})?.size||0)>262144)fs.renameSync(file,file+'.old');
  fs.appendFileSync(file,JSON.stringify({phase,detail:String(detail).slice(0,500),time:new Date().toISOString(),pid:process.pid})+'\n',{mode:0o600});
 }catch{/* Diagnostics are best effort during shutdown or media failure. */}
}
// Count nested producer directories without opening report bodies or following links.
// Bound the work per sample even if an external producer accumulated a large backlog.
async function directoryInventory(root){
 const stats=await fs.promises.lstat(root);
 if(!stats.isDirectory())return {available:false};
 const pending=[root],counts={files:0,directories:0};
 let remaining=2048;
 while(pending.length){
  const dir=pending.pop();
  let entries;
  try{entries=await fs.promises.opendir(dir);}
  catch(error){if(error.code==='ENOENT')continue;counts.partial=true;continue;}
  for await(const entry of entries){
   if(remaining--===0)return {...counts,partial:true};
   if(entry.isFile())counts.files++;
   if(entry.isDirectory()){counts.directories++;pending.push(path.join(dir,entry.name));}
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
   const stat=await fs.promises.lstat(file);
   if(!stat.isFile()||stat.size>20*1024*1024)continue;
   const signature=[stat.size,stat.mtimeMs,stat.ctimeMs,stat.ino].join('/');
   const cached=observations.get(file);
   if(cached?.signature===signature){sources[resource]=cached.reading;continue;}
   const doc=JSON.parse(await fs.promises.readFile(file,'utf8'));
   const rows=resource==='flow'?doc.history||[]:doc.filter(r=>r.state==='committed');
   sources[resource]={retained:rows.length,at:rows.at(-1)?.at||null};
   if(observations.size>=64)observations.delete(observations.keys().next().value);
   observations.set(file,{signature,reading:sources[resource]});
  }catch(error){if(error.code!=='ENOENT')sources[resource]={available:false};}
 }
 // The Center manages the inventory at the original producer paths.
 for(const area of ['logs','reports','desktop_diagnostics']){
  const dir=area==='desktop_diagnostics'?path.join(center,'diagnostics',id):require('../src/paths.cjs').privatePath(config,area);
  try{sources[area]=await directoryInventory(dir);}
  catch(error){if(error.code!=='ENOENT')sources[area]={available:false};}
 }
 return sources;
}
module.exports={recordChange,recordDiagnostic,observeChanges};

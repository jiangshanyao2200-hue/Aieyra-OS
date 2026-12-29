'use strict';
const fs=require('node:fs');
const path=require('node:path');


// Match the exact script graph served by Server._read_canvas. A watcher also
// fires for attribute changes and atomic saves with identical content. A
// revision change on its own may belong to an earlier save.
async function officeRevision(base,product,changed){
 const {createHash}=require('node:crypto');
 const web=path.join(product,'product/office/web'),scripts=new Map();
 const within=file=>{
  const rel=path.relative(base,file);
  return rel&&!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep);
 };
 async function bytes(file){
  const maxBytes=64*1024*1024;
  if(!within(file)||path.relative(file,await fs.promises.realpath(file)))throw Error('office resource outside assembly');
  const stat=await fs.promises.lstat(file,{bigint:true});
  if(stat.isSymbolicLink()||!stat.isFile()||stat.nlink!==1n||stat.size>BigInt(maxBytes))throw Error('invalid office resource');
  const fh=await fs.promises.open(file,(fs.constants?.O_RDONLY??0)|(fs.constants?.O_NOFOLLOW||0)|(fs.constants?.O_NONBLOCK||0));
  try{
   const opened=await fh.stat({bigint:true});
   if(!opened.isFile()||opened.nlink!==1n||opened.size>BigInt(maxBytes)||(stat.ino!==0n&&opened.ino!==0n&&(opened.dev!==stat.dev||opened.ino!==stat.ino)))throw Error('invalid office resource');
   const chunks=[],buf=Buffer.allocUnsafe(Math.min(65536,maxBytes+1));let total=0;
   for(;;){
    const {bytesRead}=await fh.read(buf,0,Math.min(buf.length,maxBytes+1-total),null);
    if(bytesRead<=0)break;
    total+=bytesRead;
    if(total>maxBytes)throw Error('invalid office resource');
    chunks.push(Buffer.from(buf.subarray(0,bytesRead)));
   }
   return Buffer.concat(chunks,total);
  }finally{await fh.close().catch(()=>{});}
 }
 const manifest=JSON.parse((await bytes(path.join(product,'os-assets.json'))).toString('utf8').replace(/^\uFEFF/,''));
 for(const [route,file] of Object.entries(manifest)){
  if(!/\.(?:mjs|js)$/.test(route))continue;
  if(!/^\/(?!\/)/.test(route)||typeof file!=='string'||path.isAbsolute(file)||path.extname(route)!==path.extname(file))return;
  scripts.set(route,path.resolve(base,file));
 }
 async function scan(dir){
  if(!within(dir)||path.relative(dir,await fs.promises.realpath(dir)))throw Error('invalid office directory');
  for(const item of await fs.promises.readdir(dir,{withFileTypes:true})){
   const file=path.join(dir,item.name);
   if(item.isSymbolicLink())throw Error('unexpected office alias');
   if(item.isDirectory())await scan(file);
   else if(item.isFile()&&/\.(?:html|mjs|js)$/.test(item.name))scripts.set('/'+path.relative(web,file).split(path.sep).join('/'),file);
  }
 }
 await scan(web);
 scripts.set('desktop:preload.cjs',path.join(product,'product/desktop/link-preload.cjs'));
 const inputs=new Set(scripts.values());
 if(!scripts.has('/index.html')||changed.some(file=>!inputs.has(file)))return;
 const digest=createHash('sha256');
 const names=[...scripts.keys()].sort((a,b)=>Buffer.compare(Buffer.from(a),Buffer.from(b)));
 const hashes=await Promise.all(names.map(async name=>createHash('sha256').update(await bytes(scripts.get(name))).digest()));
 names.forEach((name,i)=>digest.update(name).update('\0').update(hashes[i]));
 return digest.digest('hex').slice(0,16);
}

// Local diagnostics only. Never emit user paths, drafts, URLs or exception text.
const maxHistory=20;
function createReloadMonitor({root,officeProduct,enabled,officeContents,watch=fs.watch,onError=console.warn}){
 const base=path.resolve(root,'../..');
 const last=[],watchers=[],dirty=new Map(),waiting=new Map();
 let sequence=0,closed=false,flushTimer,lastProbe;
 function relative(file){
  if(typeof file!=='string'||!path.isAbsolute(file))return '';
  const value=path.relative(base,file).replaceAll('\\','/');
  return value&&!path.isAbsolute(value)&&!value.startsWith('../')&&
   !/(?:^|\/)(?:\.[^/]*|node_modules|__pycache__|test|tests|testdata|vendor|runtime-bundle)(?:\/|$)/i.test(value)&&
   /\.(?:c?js|mjs|html|css|go|py)$/i.test(value)?value:'';
 }
 const paths=files=>Array.from(new Set(files.map(relative).filter(Boolean)));
 function publish(kind,files,state,applied=0,failed=0,generation=0){
  if(closed||!enabled)return;
  const row={sequence:++sequence,at:new Date().toISOString(),kind,generation,files:files.slice(0,24),
   fileCount:files.length,applied,failed,state};
  last.push(row);
  if(last.length>maxHistory)last.shift();
 }
 function onBatch(event){
  if(!enabled||closed)return;
  const {kind,files=[],generation=0,applied=0,failed=0,scripts=[],officeScripts=[]}=event;
  const clean=paths(files);
  if(!clean.length){if(failed)publish(kind,[],'failed',0,failed,generation);return;}
  const office=paths(officeScripts);
  const unresolved=paths(scripts.filter(r=>!r.applied).map(r=>r.file)).filter(f=>!office.includes(f));
  const deferred=unresolved.length+office.length;
  const state=failed?(applied?'mixed':'failed'):deferred?(applied?'mixed':unresolved.length?'reopen':'waiting'):applied?'applied':'reopen';
  publish(kind,clean,state,applied,failed,generation);
  if(office.length){
   // A file notification is not proof that the office accepted a new revision.
   // A prior generation may have landed between observations. Start this
   // save with a fresh baseline and retire any outstanding earlier probe.
   lastProbe=undefined;
   const pending={files:office,generation};
   waiting.set('office',pending);
   if(officeProduct){
    // Never infer success if the inputs are incomplete or another save wins.
    void officeRevision(base,officeProduct,officeScripts).then(expected=>{
     if(closed||waiting.get('office')!==pending||!expected)return;
     pending.expected=expected;
    }).catch(()=>{});
   }
   void probe().catch(()=>{});
  }
 }
 function flush(){
  flushTimer=null;
  for(const [kind,files] of dirty)publish(kind,[...files],'restart');
  dirty.clear();
 }
 function watchRestart(directory,kind,valid,recursive=false){
  if(!enabled||!directory||!fs.existsSync(directory))return;
  try{
   const handle=watch(directory,{recursive,persistent:false},(_event,name)=>{
    if(closed||!name)return;
    const file=path.resolve(directory,String(name));
    if(path.relative(directory,file).startsWith('..')||!valid(file))return;
    const entry=relative(file);
    if(!entry)return;
    if(!dirty.has(kind))dirty.set(kind,new Set());
    const paths=dirty.get(kind);
    if(paths.size<128)paths.add(entry);
    if(!flushTimer){flushTimer=setTimeout(flush,240);flushTimer.unref?.();}
   });
   handle.on('error',error=>{if(!closed){publish(kind,[],'failed',0,1);onError(error);}});
   watchers.push(handle);
  }catch(error){publish(kind,[],'failed',0,1);onError(error);}
 }
 // The host, Core and Python have process state. Report their edits but do
 // not restart them or execute arbitrary disk modules on a file notification.
 watchRestart(path.join(root,'Client/Desktop/host'),'host',p=>p.endsWith('.cjs')&&p!==path.join(root,'Client/Desktop/host/profile.cjs'),true);
 watchRestart(path.join(base,'中枢/Core'),'core',p=>p.endsWith('.go')&&!p.endsWith('_test.go'),true);
 if(officeProduct){
  watchRestart(path.join(officeProduct,'product/office/service'),'office-service',p=>p.endsWith('.py'),true);
  watchRestart(path.join(officeProduct,'product/desktop'),'office-host',p=>p.endsWith('.cjs'));
 }
 const unknown={state:'unknown'};
 async function probe(){
  if(!enabled||closed)return unknown;
  const wc=officeContents?.();
  if(!wc||wc.isDestroyed())return {state:'closed'};
  const address=wc.getURL();
  if(!/^http:\/\/127\.0\.0\.1:\d+\/(?:#.*)?$/.test(address))return unknown;
  if(wc.isLoadingMainFrame?.())return {state:'reloading'};
  if(lastProbe?.wc===wc&&Date.now()-lastProbe.at<450)return lastProbe.reply;
  const current={wc,at:Date.now()};
  lastProbe=current;
  let timeout;
  const read=()=>wc.executeJavaScript("(()=>{const d=document.documentElement.dataset;return {ready:d.linkReady==='true',pending:d.reloadState,revision:d.canvasRevision,connected:!!document.getElementById('canvas')?.dataset.runtimeId,lastPoll:Number(document.getElementById('canvas')?.dataset.lastPollAt),visible:document.body.dataset.visible==='true'};})()");
  current.reply=Promise.race([Promise.resolve().then(read),new Promise(resolve=>{timeout=setTimeout(()=>resolve(null),350);})])
   .then(value=>{
    if(!value||closed||lastProbe!==current||wc!==officeContents?.()||wc.isDestroyed()||
       wc.isLoadingMainFrame?.()||wc.getURL()!==address)return unknown;
    const update=['waiting','reloading','failed'].includes(value.pending)?value.pending:undefined;
    const poll=Number.isSafeInteger(value.lastPoll)&&value.lastPoll>0&&value.lastPoll<=Date.now()?value.lastPoll:null;
    const transport=!value.ready?'unknown':!value.visible?'paused':!value.connected?'offline':
     !poll?'unknown':Date.now()-poll>10000?'stale':'ready';
    const state=transport==='ready'&&update?update:transport;
    const revision=/^[0-9a-f]{16}$/i.test(value.revision)?value.revision:undefined;
    const result={state,revision,visible:!!value.visible,transport,update,lastPollAt:poll?new Date(poll).toISOString():null};
    const pending=waiting.get('office');
    if(pending&&revision){
     pending.previous??=revision;
     const changed=pending.previous!==revision;
     if(state==='ready'&&(officeProduct?pending.expected===revision:changed)){
      waiting.delete('office');
      publish('office',pending.files,changed?'applied':'matched',changed?1:0,0,pending.generation);
     }
    }
    return result;
   }).catch(()=>unknown).finally(()=>clearTimeout(timeout));
  return current.reply;
 }
 async function snapshot(){
  const link=await probe().catch(()=>unknown);
  return {schema:'aieyra.reload/1',enabled:!!enabled&&!closed,sequence,pending:waiting.size+dirty.size,
   latest:last.at(-1)||null,history:last.slice(),link};
 }
 function close(){
  closed=true;clearTimeout(flushTimer);dirty.clear();waiting.clear();lastProbe=null;
  for(const w of watchers.splice(0))w.close();
 }
 return {snapshot,onBatch,close};
}
module.exports={createReloadMonitor};

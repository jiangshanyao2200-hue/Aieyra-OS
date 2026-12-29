// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: aidebug, development
// Regions: crypto; hashes; executableIdentity; runtimeIdentity; lineage; surfaceOwner; liveDiagnostics
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/live-diagnostics.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const crypto=require('node:crypto'),fs=require('node:fs'),path=require('node:path');
const {visualReadability}=require('./visual-readability.cjs');
const hashes=new Map();
const identityFields=['build_id','source_digest','runtime_digest','built_at'];
const startedAt=new Date(Date.now()-process.uptime()*1000).toISOString();
const MAX_EXECUTABLE_BYTES=512*1024*1024;
const isUnsafePath=value=>typeof value!=='string'||!value||/[\x00-\x1f\x7f]/.test(value)||/^(?:\\\\|\/\/)/.test(value);
const normFs=p=>process.platform==='win32'?String(p||'').toLowerCase():String(p||'');
const hasUrlPrefix=(url,prefix)=>process.platform==='win32'?String(url||'').toLowerCase().startsWith(prefix.toLowerCase()):String(url||'').startsWith(prefix);
function decodeNativeHandle(handle){
 if(!Buffer.isBuffer(handle))return null;
 if(handle.length===4)return BigInt(handle.readUInt32LE()).toString();
 if(handle.length>=8)return handle.readBigUInt64LE().toString();
 return null;
}
function evalWithTimeout(wc,script,ms=3000){
 let timer;
 const work=Promise.resolve().then(()=>wc.executeJavaScript(script));
 work.catch(()=>{});
 return Promise.race([
  work,
  new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('probe_timeout')),ms);}),
 ]).finally(()=>clearTimeout(timer));
}
async function hashRegularFileAsync(file,pre){
 const flags=fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0);
 const handle=await fs.promises.open(file,flags);
 try{
  const st=await handle.stat();
  if(!st.isFile()||st.size>MAX_EXECUTABLE_BYTES||(pre.ino&&st.ino!==pre.ino)||(pre.dev&&st.dev!==pre.dev))throw Error('invalid_executable');
  const h=crypto.createHash('sha256');
  const buf=Buffer.allocUnsafe(65536);
  let total=0;
  for(;;){
   const {bytesRead}=await handle.read(buf,0,buf.length,null);
   if(bytesRead<=0)break;
   total+=bytesRead;
   if(total>MAX_EXECUTABLE_BYTES)throw Error('executable_too_large');
   h.update(buf.subarray(0,bytesRead));
  }
  return h.digest('hex');
 }finally{await handle.close();}
}
function hashRegularFileSync(file,pre){
 const flags=fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0);
 const fd=fs.openSync(file,flags);
 try{
  const st=fs.fstatSync(fd);
  if(!st.isFile()||st.size>MAX_EXECUTABLE_BYTES||(pre.ino&&st.ino!==pre.ino)||(pre.dev&&st.dev!==pre.dev))throw Error('invalid_executable');
  const h=crypto.createHash('sha256');
  const buf=Buffer.allocUnsafe(65536);
  let total=0;
  for(;;){
   const n=fs.readSync(fd,buf,0,buf.length,null);
   if(n<=0)break;
   total+=n;
   if(total>MAX_EXECUTABLE_BYTES)throw Error('executable_too_large');
   h.update(buf.subarray(0,n));
  }
  return h.digest('hex');
 }finally{fs.closeSync(fd);}
}
async function executableIdentityAsync(file){
 if(!file||isUnsafePath(file))return {available:false};
 try{
  const stat=await fs.promises.lstat(file);
  if(!stat.isFile()||stat.isSymbolicLink()||stat.size>MAX_EXECUTABLE_BYTES)return {path:file,available:false};
  const stamp=[stat.ino,stat.size,stat.mtimeMs,stat.ctimeMs].join(':');
  let record=hashes.get(file);
  if(record?.stamp!==stamp){
   const sha256=await hashRegularFileAsync(file,stat);
   record={stamp,sha256};
   if(hashes.size>=8)hashes.clear();
   hashes.set(file,record);
  }
  return {path:file,size:stat.size,modified:stat.mtime.toISOString(),sha256:record.sha256,bytes:'current file on disk; loaded image not attested'};
 }catch{return {path:file,available:false};}
}
async function runtimeIdentityAsync(root,descriptor){
 const build=descriptor.build?Object.fromEntries(identityFields.filter(key=>typeof descriptor.build[key]==='string').map(key=>[key,descriptor.build[key]])):null;
 const [host,core]=await Promise.all([executableIdentityAsync(process.execPath),executableIdentityAsync(descriptor.executable)]);
 return {hostPid:process.pid,hostParentPid:process.ppid,startedAt,host,
  corePid:descriptor.parent_pid||null,core,version:descriptor.version||'',build,root,
  capabilities:['window-observation','launch-entries','navigation-walk','control-inventory','hub-profile'],
  coreCapabilities:Array.isArray(descriptor.capabilities)?descriptor.capabilities.filter(value=>typeof value==='string'):[]};
}
function executableIdentity(file){
 if(!file||isUnsafePath(file))return {available:false};
 try{
  const stat=fs.lstatSync(file);
  if(!stat.isFile()||stat.isSymbolicLink()||stat.size>MAX_EXECUTABLE_BYTES)return {path:file,available:false};
  const stamp=[stat.ino,stat.size,stat.mtimeMs,stat.ctimeMs].join(':');
  let record=hashes.get(file);
  if(record?.stamp!==stamp){
   record={stamp,sha256:hashRegularFileSync(file,stat)};
   if(hashes.size>=8)hashes.clear();
   hashes.set(file,record);
  }
  return {path:file,size:stat.size,modified:stat.mtime.toISOString(),sha256:record.sha256,bytes:'current file on disk; loaded image not attested'};
 }catch{return {path:file,available:false};}
}
function runtimeIdentity(root,descriptor){
 const build=descriptor.build?Object.fromEntries(identityFields.filter(key=>typeof descriptor.build[key]==='string').map(key=>[key,descriptor.build[key]])):null;
 return {hostPid:process.pid,hostParentPid:process.ppid,startedAt,host:executableIdentity(process.execPath),
  corePid:descriptor.parent_pid||null,core:executableIdentity(descriptor.executable),version:descriptor.version||'',build,root,
  capabilities:['window-observation','launch-entries','navigation-walk','control-inventory','hub-profile'],
  coreCapabilities:Array.isArray(descriptor.capabilities)?descriptor.capabilities.filter(value=>typeof value==='string'):[]};
}
function lineage(snapshot){
 const roles=(snapshot.roles||[]).slice(0,6).map(role=>({role:role.role,id:role.id,generation:role.generation,state:role.state,model:role.request_model||role.model_id,tools:(role.activity?.items||[]).slice(-20).map(item=>({id:item.id,tool:item.tool,action:item.action,state:item.state,generation:item.generation,revision:item.revision,sequence:item.sequence}))}));
 return {session:snapshot.session_id,scope:snapshot.link?.scope,epoch:snapshot.core_epoch,revision:snapshot.revision,historySegment:snapshot.history_segment,cursor:snapshot.cursor,messages:(snapshot.messages||[]).slice(-80).map(message=>({id:message.id,from:message.from,to:message.to,state:message.state,generation:message.generation,agent_id:message.agent_id,turn_id:message.turn_id})),live:Object.fromEntries(Object.entries(snapshot.live||{}).map(([role,value])=>[role,{agent_id:value.agent_id,generation:value.generation,phase:value.phase,turn_id:value.turn_id,body_id:value.body_id,revision:value.revision}])),roles,contentIncluded:false,limit:'Current public snapshot only; full receipts remain in the existing scoped history API.'};
}
// Fixed read-only probes; no caller-provided JavaScript, form values or chat.
function surfaceOwner(electron,id){
 const contains=view=>!!view&&(view.webContents?.id===id||(view.children||[]).some(contains));
 const owners=(electron.BrowserWindow?.getAllWindows()||[]).filter(w=>!w.isDestroyed()&&(w.webContents.id===id||contains(w.contentView)));
 if(owners.length!==1)return null;
 const [owner]=owners,handle=decodeNativeHandle(owner.getNativeWindowHandle());
 if(!handle)return null;
 return {handle,visible:owner.isVisible()&&!owner.isMinimized()};
}
async function liveDiagnostics({electron,root,profile,browser,control,descriptor={},observe,modules={}}){
 const prefix=require('node:url').pathToFileURL(root+require('node:path').sep).href;
 const active=new Set(Object.values(modules).filter(module=>module.visible||module.detached).map(module=>module.web_contents_id));
 const pages=electron.webContents.getAllWebContents().filter(w=>!w.isDestroyed()&&hasUrlPrefix(w.getURL(),prefix));
 pages.sort((a,b)=>Number(active.has(b.id))-Number(active.has(a.id)));
 const surfaces=[];
 for(const wc of pages.slice(0,Math.max(8,active.size))){
  const surface={id:wc.id,page:wc.getURL().slice(prefix.length).split('?')[0],crashed:wc.isCrashed(),loading:wc.isLoadingMainFrame(),zoom:wc.getZoomFactor()};
  surface.nativeOwner=surfaceOwner(electron,wc.id);
  try{
   const result=await evalWithTimeout(wc,`(()=>{const rect=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};return {view:document.getElementById('browser-view')?.checkVisibility()?'browser':document.body?.dataset.desktopPage||document.body?.dataset.view||'',viewport:{width:innerWidth,height:innerHeight},toolReceipts:[...document.querySelectorAll('.tool-receipt[data-id]')].slice(-24).map(n=>({id:n.dataset.id,state:n.dataset.state,open:n.open,visible:n.checkVisibility()})),errors:[...document.querySelectorAll('#browser-error,#module-notice,#settings-extension-status')].filter(n=>n.checkVisibility()&&n.textContent.trim()).map(n=>n.textContent.trim().slice(0,200)).slice(0,3),avatars:[...document.querySelectorAll('#avatar-user img,#avatar-user .avatar-initial,#presence-avatar,#avatar-eyra-img,.role-setting .role-face,.cp-row .role-face,.chat-avatar img')].slice(0,32).map(n=>{const owner=n.closest('.role-ring,.avatar-slot,#eyra-trigger'),circle=owner?.querySelector('.halo-edge'),style=getComputedStyle(n);return {id:n.id,ownerKey:n.closest('[data-key],[data-id]')?.dataset.key||n.closest('[data-id]')?.dataset.id||'',rect:rect(n),visible:n.checkVisibility(),opacity:Number(style.opacity),frame:owner?rect(owner):null,circle:circle?rect(circle):null,src:n.tagName==='IMG'?n.getAttribute('src')||'':''};})};})()`,3000);
   surface.observation={...result,avatars:result.avatars.map(({src,...value})=>({...value,avatarHash:src?crypto.createHash('sha256').update(src).digest('hex'):null}))};
   surface.readability=await evalWithTimeout(wc,'('+visualReadability.toString()+')()',3000);
  }catch{surface.observation={available:false};}
  surfaces.push(surface);
 }
 const current=profile.read();let trace={available:false};
 if(observe)try{trace={available:true,...lineage(await observe())};}catch{trace={available:false,error:'Current snapshot unavailable'};}
 return {available:true,pid:process.pid,identity:await runtimeIdentityAsync(root,descriptor),trace,profileVersion:current.version,avatarHash:current.eyraAvatar?crypto.createHash('sha256').update(current.eyraAvatar).digest('hex'):null,surfaces};
}
// One snapshot of the current view tree. Reading an inactive page must not wake it.
async function observeUI(electron,root){
 const prefix=require('node:url').pathToFileURL(root+require('node:path').sep).href;
 const surfaces=[];
 function readPage(){
  const key=n=>n?.id||n?.classList?.[0]||n?.tagName?.toLowerCase()||'';
  const shown=n=>n.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
  // Settings keeps the onboarding layout under its own desktop page.
  // Other pages can contain a more specific active view, e.g. hub-view.
  const {view:activeView,desktopPage}=document.body?.dataset||{};
  const viewport=[innerWidth,innerHeight],view=desktopPage==='settings'&&activeView==='onboarding'?desktopPage:activeView||desktopPage||'';
  const rect=n=>{const r=n.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
  const shellPending=!!document.querySelector('#dock-home')&&!document.body.classList.contains('settings-extension')&&!location.search&&!document.body.dataset.view&&!document.querySelector('#dock-home[data-preview-tooltip]');
  const entries={};
  if(document.getElementById('dock-home')&&!location.search&&!shellPending){
   const home=document.getElementById('dock-home'),entry=document.getElementById('dock-workspace');
   const available=shown(home)&&entry?.dataset.moduleState!=='detached'&&!document.body.classList.contains('module-container')&&!document.querySelector('dialog:modal');
   const bounds=entry&&rect(entry),visible=!!entry&&shown(entry)&&bounds.w>0&&bounds.h>0;
   const hits=(node,b)=>node.contains(document.elementFromPoint(b.x+b.w/2,b.y+b.h/2));
   const gap=parseFloat(getComputedStyle(home.parentElement).columnGap);
   // Validate the ordered strip, including both wrapped tabs, independent
   // of the positions chosen for Home, Operations, Code and Workspace.
   const dock=home.parentElement;
   const slots=[...dock.querySelectorAll('button[data-module-state]:not(#dock-sessions)')].filter(shown)
    .map(tab=>({tab,b:rect(tab),rank:Number((tab.parentElement===dock?tab:tab.parentElement).style.order)}))
    .sort((a,b)=>a.rank-b.rank);
   const strip=rect(dock),menu=document.getElementById('dock-sessions');
   const start=menu&&shown(menu)?Math.max(strip.x,menu.getBoundingClientRect().right):strip.x;
   const inStrip=b=>b.x+b.w/2>=start&&b.x+b.w/2<strip.x+strip.w;
   const adjacent=visible&&slots.some(s=>s.tab===entry)&&slots.some(s=>s.tab===home)&&slots.every(({tab,b,rank},i)=>{
    if(!Number.isInteger(rank)||rank<1||!b.w||!b.h)return false;
    if(inStrip(b)&&!hits(tab,b))return false;
    if(!i)return true;
    const last=slots[i-1];
    return last.rank<rank&&Math.abs(b.x-last.b.x-last.b.w-gap)<2&&Math.abs(b.y-last.b.y)<2;
   });
   const canvas=document.querySelector('#workspace-module-view .canvas-surface'),canvasBounds=canvas&&rect(canvas);
   const canvasVisible=!!canvas&&shown(canvas)&&canvasBounds.w>0&&canvasBounds.h>0;
   entries.workspace={available:available&&(!visible||inStrip(bounds)),visible,hit:visible&&hits(entry,bounds),adjacent,bounds,label:entry?.getAttribute('aria-label')||null,
    canvas:{active:view==='workspace-module-view',visible:canvasVisible,hit:canvasVisible&&hits(canvas,canvasBounds),bounds:canvasBounds}};
  }
  return {view,entries,
   dialogs:[...document.querySelectorAll('dialog[open],:popover-open')].filter(shown).map(key).slice(0,16),
   selected:[...document.querySelectorAll('[aria-selected=true],[aria-current=page]')].filter(shown).map(key).slice(0,24),
   shellPending,
   program:document.body?.dataset.programPage||'',previewPixels:document.querySelector('#tip img')?.naturalWidth||0,
   anchors:[...document.querySelectorAll('#dock-home,#dock-code,#dock-workspace,#api-bubble,#dock-hub,#account-status')].filter(shown).map(n=>({key:key(n),preview:n.dataset.previewTooltip==='true',...rect(n)})),
   focus:key(document.activeElement),viewport,overflow:document.documentElement.scrollWidth>innerWidth+1,
   reducedMotion:matchMedia('(prefers-reduced-motion:reduce)').matches};
 }
 const visit=async(view,visible,handle)=>{
  const wc=view.webContents;
  if(wc&&!wc.isDestroyed()&&hasUrlPrefix(wc.getURL(),prefix)){
   const page=path.basename(new URL(wc.getURL()).pathname),row={page,id:wc.id,visible,handle,crashed:wc.isCrashed(),loading:wc.isLoadingMainFrame(),zoom:wc.getZoomFactor(),bounds:view.getBounds()};
   surfaces.push(row);
   if(visible&&!row.crashed&&!row.loading)try{Object.assign(row,await evalWithTimeout(wc,'('+readPage.toString()+')()',3000));}catch{row.unavailable=true;}
  }
  for(const child of view.children||[])await visit(child,visible&&child.getVisible(),handle);
 };
 for(const win of electron.BrowserWindow.getAllWindows()){
  if(win.isDestroyed())continue;
  const id=decodeNativeHandle(win.getNativeWindowHandle());
  const visible=win.isVisible()&&!win.isMinimized();
  await visit({webContents:win.webContents,getBounds:()=>win.getBounds()},visible,id);
  for(const child of win.contentView.children)await visit(child,visible&&child.getVisible(),id);
 }
 return {surfaces};
}
// One read from the existing main renderer. No DOM walk, wake-up navigation
// or fallback to a previous observation when that renderer is unavailable.
async function observeSense(wc,root,readOrders,readStation){
 const {forAgent,withDelivery,homeSteps}=await import('../../../../../中枢/AIDEBUG/situation.mjs');
 try{
  if(!wc||wc.isDestroyed()||wc.isCrashed()||wc.isLoadingMainFrame())return forAgent(null);
  const page=require('node:url').fileURLToPath(wc.getURL());
  if(normFs(path.resolve(page))!==normFs(path.resolve(root,'Client/Desktop/ui/index.html')))return forAgent(null);
  function read(steps){
   const monitor=window[Symbol.for('aieyra.runtime.immune')];
   if(!monitor?.baseline)return null;
   const {enabled,invalid,rows,outcomeSince,outcomes,operationSince,operations}=monitor.baseline.snapshot();
   const data={enabled,invalid,rows,outcomeSince,outcomes,operationSince,operations,current:monitor.currentNode?.()};
   // A delayed Home switch may span startup without a recorded long task.
   // Inspect the same fixed marks in this single read, never a second probe.
   if(enabled&&!invalid&&rows?.some(r=>r.node==='os.home'&&r.status!=='stale'&&
      (r.kind==='busy'||r.kind==='switch'&&r.switchTiming&&
       (r.status==='alert'||r.status==='watch'||r.recent?.length===8)))){
    try{
     const perf=window.performance;
     data.homeTimes=steps.map(key=>{
      const marks=perf.getEntriesByName('aieyra:home-'+key,'mark');
      return marks.length===1?Math.round(perf.timeOrigin+marks[0].startTime):null;
     });
    }catch{} // Older renderers can still report the original measurements.
   }
   return data;
  }
  const source=await evalWithTimeout(wc,'('+read.toString()+')('+JSON.stringify(homeSteps)+')',3000);
  let operation;
  if(source?.enabled===true&&!source.invalid&&readStation){
   try{operation=await readStation();}catch{} // Link may close during a sample.
  }
  const report=forAgent(source,Date.now(),{link:{operation}});
  return await withDelivery(report,readOrders,source);
 }catch{return forAgent(null);}
}
module.exports={observeSense,observeUI,liveDiagnostics,lineage,executableIdentity,runtimeIdentity,surfaceOwner};

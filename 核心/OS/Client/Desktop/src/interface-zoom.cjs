// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: fs; MIN; clamp; fit; preferenceFile; readPreference; writePreference; controllers; forConfig; inherit
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/interface-zoom.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
// Native page zoom re-rasterizes text and vectors. Never scale a screenshot or
// CSS transform the whole document. Preferences do not invalidate API proofs.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{Buffer}=require('node:buffer');
const {replaceConfigFile}=require('../../../Core/platform/config-file.cjs');
const MIN=.8,MAX=1.75,STEP=.05;
const clamp=value=>Number.isFinite(value)?Math.round(Math.max(MIN,Math.min(MAX,value))*100)/100:1;
function fit(value,width,height,minWidth=360,minHeight=320){
 const limit=Math.max(MIN,Math.min(MAX,Math.floor(Math.min(width/minWidth,height/minHeight)*20)/20));
 return Math.min(clamp(value),limit);
}
function preferenceFile(config){return path.join(path.dirname(path.resolve(config)),'interface-preferences.json');}
function readBoundedPreferenceText(file){
 if(typeof file!=='string'||!file||/[\x00-\x1f\x7f]/.test(file)||/^[\\/]{2}/.test(file))throw Error('Invalid interface preferences');
 const st=fs.lstatSync(file,{bigint:true});
 if(st.isSymbolicLink()||!st.isFile()||st.nlink>1n||st.size>65536n)throw Error('Invalid interface preferences');
 const fd=fs.openSync(file,fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0));
 try{
  const fst=fs.fstatSync(fd,{bigint:true});
  if(!fst.isFile()||fst.nlink>1n||fst.size>65536n||(st.ino&&fst.ino&&(fst.dev!==st.dev||fst.ino!==st.ino)))throw Error('Invalid interface preferences');
  const buf=Buffer.allocUnsafe(65537);let total=0;
  for(;;){const n=fs.readSync(fd,buf,total,buf.length-total,null);if(n<=0)break;total+=n;if(total>65536)throw Error('Invalid interface preferences');}
  return buf.subarray(0,total).toString('utf8').replace(/^\uFEFF/,'');
 }finally{fs.closeSync(fd);}
}
function readPreference(file){
 try{
  const data=JSON.parse(readBoundedPreferenceText(file));
  if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Invalid interface preferences');
  return clamp(data.zoom);
 }
 catch(error){if(error.code==='ENOENT')return 1;throw error;}
}
function writePreference(file,value,expected){
 const cfg=require('./config.cjs');
 return cfg.withWriteLock(file,expected,()=>{
  const liveVersion=cfg.version(file);
  let data={};
  let rawText=null;
  try{
   rawText=readBoundedPreferenceText(file);
   const parsed=JSON.parse(rawText);
   if(!parsed||typeof parsed!=='object'||Array.isArray(parsed)){
    const err=Error('Corrupt interface preferences');err.corrupt=true;throw err;
   }
   data=parsed;
  }catch(error){
   if(error.code==='ENOENT'){
    data={};
   }else if((error instanceof SyntaxError||error.corrupt)&&typeof rawText==='string'){
    const backup=`${file}.corrupt.${crypto.randomUUID()}.bak`;
    try{const bfd=fs.openSync(backup,'wx',0o600);try{fs.writeFileSync(bfd,rawText,'utf8');fs.fsyncSync(bfd);}finally{fs.closeSync(bfd);}}catch{}
    data={};
   }else{throw error;}
  }
  const temp=`${file}.tmp.${process.pid}.${crypto.randomUUID()}`;
  try{
   const fd=fs.openSync(temp,'wx',0o600);
   try{fs.writeFileSync(fd,JSON.stringify({...data,zoom:clamp(value)},null,2)+'\n');fs.fsyncSync(fd);}
   finally{fs.closeSync(fd);}
   replaceConfigFile(temp,file,liveVersion);
  }finally{fs.rmSync(temp,{force:true});}
 });
}
const controllers=new Map(),owners=new WeakMap(),inputs=new Map(),sessions=new WeakSet();let handlers=false;
function forConfig(config){
 const file=preferenceFile(config);if(controllers.has(file))return controllers.get(file);
 const {app,screen}=require('electron');
 let preferred=1,dirty=false,saveTimer,poll,closed=false,lastChange=0,revision,reportTimer;
 function reload(){
  // Capture the version before reading. A concurrent save invalidates the
  // receipt when acknowledge checks the version again.
  const next=require('./config.cjs').version(file);
  preferred=readPreference(file);revision=next;
 }
 try{reload();}catch{}
 const entries=new Map();
 function save(attempt=0){
  clearTimeout(saveTimer);if(!dirty)return;
  try{writePreference(file,preferred);dirty=false;}
  catch(error){
   if(['config_busy','EBUSY','EPERM','EACCES'].includes(error?.code)&&attempt<4&&!closed){saveTimer=setTimeout(()=>save(attempt+1),150);saveTimer.unref();return;}
   dirty=false;
   for(const entry of entries.values())if(!entry.win.isDestroyed()&&!entry.win.webContents.isDestroyed())entry.win.webContents.send('workspace:notice','界面比例已调整，但未能保存；请检查界面偏好文件。');
   return;
  }
  if(!closed&&entries.size)try{
   const requested=preferred;reload();
   if(preferred!==requested)applyAll();else observeSoon();
  }catch{}
 }
 function apply(entry){
  const {win,options}=entry;if(win.isDestroyed()||win.webContents.isDestroyed())return;
  if(options.size){
   const area=screen.getDisplayMatching(win.getBounds()).workArea;
   const width=Math.min(area.width-24,Math.round(options.size[0]*preferred));
   const height=Math.min(area.height-24,Math.round(options.size[1]*preferred));
   const [w,h]=win.getContentSize();
   if(w!==width||h!==height)win.setContentSize(Math.max(240,width),Math.max(200,height));
  }
  // Embedded content belongs to its container's scale. Fitting the smaller
  // content rectangle again makes Settings/conversations shrink behind a
  // normal-sized OS titlebar; a detached surface resumes its own size budget.
  const parent=options.zoomParent?.(),inherited=parent&&!parent.isDestroyed()&&!parent.webContents.isDestroyed();
  const z=inherited?parent.webContents.getZoomFactor():fit(preferred,...win.getContentSize(),...(options.minimum||[360,320]));
  entry.target=z;
  entry.source=inherited?'parent':Math.abs(z-preferred)>.001?'size_limit':'preference';
  const changed=Math.abs(win.webContents.getZoomFactor()-z)>.001;
  if(changed)win.webContents.setZoomFactor(z);
  if(options.overlay){win.setTitleBarOverlay({height:Math.max(24,Math.round((options.overlayHeight||36)*z))});}
  options.changed?.(z);
  observeSoon();
  if(changed)for(const child of entries.values())if(child.options.zoomParent?.()===win)apply(child);
 }
 function applyAll(){for(const entry of entries.values())apply(entry);}
 // Opening, resizing or reparenting a window can change its effective zoom
 // without a preference write. Batch readbacks outside the native resize path.
 function observeSoon(){
  if(!closed&&!dirty&&!reportTimer)reportTimer=setTimeout(acknowledge,80).unref();
 }
 function acknowledge(){
  reportTimer=null;
  if(closed||dirty||!revision||!entries.size)return;
  const reader=require('./settings-observation.cjs');
  for(const entry of entries.values()){
   const {win,target,source}=entry;
   if(win.isDestroyed()||win.webContents.isDestroyed())continue;
   const actual=win.webContents.getZoomFactor();
   const reason=Math.abs(actual-target)>.001?'mismatch':source;
   const signature=revision+'/'+actual+'/'+reason;
   if(entry.receipt===signature)continue;
   try{
    if(reader.acknowledge(config,'interface',revision,win.id,actual,reason).observed)entry.receipt=signature;
   }catch{} // One unavailable receipt must not suppress the other windows.
  }
 }
 function change(win,direction){
  const entry=entries.get(win);if(!entry||win.isDestroyed()||win.aieyraPresentation==='display')return;
  const parent=entry.options.zoomParent?.();if(parent&&parent!==win&&entries.has(parent))return change(parent,direction);
  const now=Date.now();if(direction!=='reset'&&now-lastChange<45)return;
  lastChange=now;
  const value=direction==='reset'?1:clamp(win.webContents.getZoomFactor()+(direction==='in'?STEP:-STEP));
  // At a small-window boundary repeated wheel ticks must not queue invisible
  // enlargement. A resize can still restore a previously chosen larger scale.
  const [w,h]=win.getContentSize();
  const next=entry.options.size?value:fit(value,w,h,...(entry.options.minimum||[360,320]));
  if(preferred===next){apply(entry);return;}
  preferred=next;dirty=true;applyAll();clearTimeout(saveTimer);saveTimer=setTimeout(()=>save(),240);saveTimer.unref();
 }
 function input(wc,owner){
  const target=()=>typeof owner==='function'?owner():owner;
  if(inputs.has(wc.id))return;
  const {ipcMain}=require('electron');
  if(!handlers){
   handlers=true;
   ipcMain.handle('aieyra-ui-zoom:enabled',event=>inputs.has(event.sender.id)&&event.senderFrame===event.sender.mainFrame);
   ipcMain.on('aieyra-ui-zoom:change',(event,direction)=>{
    if(event.senderFrame!==event.sender.mainFrame||!['in','out','reset'].includes(direction))return;
    inputs.get(event.sender.id)?.change(direction);
   });
  }
  inputs.set(wc.id,{change:direction=>change(target(),direction)});wc.once('destroyed',()=>inputs.delete(wc.id));
  if(!sessions.has(wc.session)){wc.session.registerPreloadScript({type:'frame',filePath:path.join(__dirname,'interface-zoom-preload.cjs')});sessions.add(wc.session);}
  wc.setZoomMode('isolated');wc.setVisualZoomLevelLimits(1,1).catch(()=>{});
  wc.on('zoom-changed',(event,direction)=>{event.preventDefault();change(target(),direction);});
  wc.on('before-input-event',(event,input)=>{
   if(input.type!=='keyDown'||input.alt||!(input.control||(process.platform==='darwin'&&input.meta)))return;
   const direction=input.key==='0'?'reset':['+','='].includes(input.key)?'in':input.key==='-'?'out':null;
   if(direction){event.preventDefault();change(target(),direction);}
  });
 }
 function attach(win,options={}){
  if(entries.has(win))return api;
  const entry={win,options};entries.set(win,entry);owners.set(win,api);
  const wc=win.webContents;input(wc,win);
  // Native bounds track the drag immediately. Re-rasterize fonts for the
  // resting size once. Explicit zoom and a parent's change still apply now.
  let resizeTimer;
  const settle=()=>{clearTimeout(resizeTimer);apply(entry);};
  wc.on('did-finish-load',settle);win.on('resized',settle);
  win.on('resize',()=>{
   clearTimeout(resizeTimer);
   if(options.zoomParent?.()||options.size)apply(entry);
   else resizeTimer=setTimeout(settle,100);
  });
  const windowId=win.id;
  win.once('closed',()=>{clearTimeout(resizeTimer);entries.delete(win);require('./settings-observation.cjs').release(config,windowId);if(!entries.size){save();if(poll){fs.unwatchFile(file,poll);poll=null;}}});
  if(!poll){
   if(!dirty)try{reload();}catch{}
   poll=()=>{if(dirty||closed)return;try{reload();applyAll();}catch{}};
   fs.watchFile(file,{interval:500,persistent:false},poll);
  }
  apply(entry);return api;
 }
 const api={attach,input,get value(){return preferred;},file};controllers.set(file,api);
 const shutdown=()=>{
  if(closed)return;
  closed=true;clearTimeout(reportTimer);save();
  if(poll){fs.unwatchFile(file,poll);poll=null;}
  if(controllers.get(file)===api)controllers.delete(file);
  app.removeListener?.('before-quit',onBeforeQuit);
  app.removeListener?.('will-quit',shutdown);
 };
 // before-quit can be cancelled by later listeners; flush dirty zoom without
 // permanently tearing down the controller until will-quit commits exit.
 const onBeforeQuit=event=>{if(!event?.defaultPrevented&&!closed)save();};
 app.on('before-quit',onBeforeQuit);
 app.once('will-quit',shutdown);
 return api;
}
function inherit(win,parent,options){
 const controller=owners.get(parent)||forConfig(require('./paths.cjs').resolveConfigPath(''));
 return controller.attach(win,options);
}
module.exports={MIN,MAX,STEP,clamp,fit,preferenceFile,readPreference,writePreference,forConfig,inherit};

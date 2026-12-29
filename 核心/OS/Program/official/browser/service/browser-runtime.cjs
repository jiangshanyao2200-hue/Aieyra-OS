'use strict';
// Shared browser executor. Mounting never changes page trust or tool ownership.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{pathToFileURL}=require('node:url');
const control=require('./browser-control.cjs');
const os=require('node:os'),overview=require('./browser-overview.cjs');
const {createPageActivity}=require('./browser-toolbar.cjs');
const {createPluginWorkspace}=require('./browser-plugins.cjs');
const {tableStep}=require('./browser-table.cjs');
const {AsyncLocalStorage}=require('node:async_hooks');
const {isIP}=require('node:net');
const semantics=require('./browser-semantics.cjs');
const navigation=require('../ui/browser-navigation.js');
const {profileId,createProfiles}=require('./browser-profiles.cjs');
const {createBrowserPasswords,credentialOrigin}=require('./browser-passwords.cjs');
const {startSocksProxy}=require('./browser-socks-proxy.cjs');
const {dropListURL,readDropList}=require('./browser-proxy-reputation.cjs');
const {permissionKeys}=require('./browser-permissions.cjs');
function createBrowserRuntime({electron,presentation,zoomService,atomicWriteJson,preloadDir,storage,interfaceConfig,language='zh-CN',defaultSite,legacyHomepage,mount,selectedGroup=()=>'',connectSocks,credentialStorage=electron.safeStorage,onInteract=()=>{},onChange=()=>{},onArtifactPage=()=>{},accountSession=()=>null}){
const {BrowserWindow,WebContentsView,session,ipcMain,shell,Menu}=electron;
if(!storage||!path.isAbsolute(storage))throw Error('Missing browser storage');
const defaultSiteURL=url(defaultSite);
const releaseStorage=require('./browser-storage-lease.cjs').acquireBrowserStorage(storage);
const listeners=[];let closed=false,closePromise;
const listen=(name,fn)=>{ipcMain.on(name,fn);listeners.push([name,fn]);};
const tabs=new Map(),profiles=new Map(),downloads=new Map(),configuredSessions=new Map(),downloadListeners=new Map(),proxyAuthAttempts=new Map();const execution=new AsyncLocalStorage(),queues=new Map(),operations=new Map();
const ACCOUNT_PROFILE='aieyra-account',MAX_TABS_PER_GROUP=32,MAX_TABS_GLOBAL=64,MAX_DOWNLOAD_HISTORY_BYTES=4*1024*1024;
const isAccountSession=ses=>{const acc=accountSession();return Boolean(acc&&ses===acc);};
const assertAccountAccessAllowed=profile=>{if(profile===ACCOUNT_PROFILE&&control.actor()!=='human')throw Error('Aieyra 账号身份仅限用户直接操作，禁止 Agent 或外部通道访问');};
const chromeHeight=88;
const library=require('./browser-library.cjs').createLibrary(storage,atomicWriteJson);
let libraryRevision=0;
const preferences=require('./browser-preferences.cjs').createBrowserPreferences(storage,{atomicWriteJson,legacyHome:legacyHomepage,defaultHome:defaultSiteURL});
function newTabAddress(){const {new_tab,homepage}=preferences.read();return new_tab==='homepage'?homepage:new_tab;}
const identities=createProfiles(storage,session.defaultSession.getUserAgent().replace(/ Electron\/[^ ]+/g,''),credentialStorage);
const passwords=createBrowserPasswords(storage,credentialStorage,atomicWriteJson);
const socksProxies=new Map();
const proxyDropLists=new Map();
const shellURL=pathToFileURL(path.join(__dirname,'../ui/browser-shell.html')).href;
const shellSource=(event,group)=>event.sender===group.shell&&event.senderFrame===group.shell.mainFrame&&event.senderFrame.url===shellURL+(group.embedded?'?embedded=1':'');
let bookmarks,bookmarkError='';try{bookmarks=require('./browser-bookmarks.cjs').createBookmarks(storage);}catch(e){bookmarkError=e.message;}
const permissionGrants=new Map();
const progress=phase=>execution.getStore()?.onProgress?.(phase);
function serial(key,fn){const task=(queues.get(key)||Promise.resolve()).then(fn);const tail=task.catch(()=>{});queues.set(key,tail);void tail.then(()=>{if(queues.get(key)===tail)queues.delete(key);});return task;}
const sessionFor=profile=>(profile==='aieyra-account'&&accountSession())||(mount?session.fromPath(path.join(storage,'Partitions','agent-'+profile.toLowerCase())):session.fromPartition('persist:agent-'+profile));
async function clearCookies(network){
 await network.clearStorageData({storages:['cookies']});
 await network.cookies.flushStore();
}
async function browserSettings(tab,a){
 requireLiveTab(tab);
 if(tab.group.active!==tab.id||mode(tab.group)!=='interactive')throw Error('Browser settings require the active interactive tab');
 if(!a.settings||typeof a.settings!=='object'||Array.isArray(a.settings))throw Error('无效的浏览器设置');
 const {cookie_policy,password_save,...shared}=a.settings;
 if(a.clear_cookies!==undefined&&a.clear_cookies!==true)throw Error('清理 Cookie 需要确认');
 if((cookie_policy!==undefined||a.clear_cookies)&&!preferences.cookiePolicy(tab.profile).available)throw Error('此身份无法管理 Cookie');
 if(cookie_policy!==undefined&&Object.keys(shared).length)throw Error('请单独保存 Cookie 设置');
 if(a.clear_cookies&&(cookie_policy!==undefined||Object.keys(shared).length))throw Error('请单独清理 Cookie');
 if(password_save!==undefined){
  if(a.clear_cookies||cookie_policy!==undefined||Object.keys(shared).length)throw Error('请单独保存密码设置');
  passwords.setSaving(tab.profile,password_save);
 }
 if(Object.keys(shared).length)preferences.update(shared);
 if(cookie_policy!==undefined)preferences.setCookiePolicy(tab.profile,cookie_policy);
 if(a.clear_cookies){await clearCookies(tab.wc.session);tab.group.cookieCleared=tab.profile;}
 return {preferences:preferences.read(),cookies:preferences.cookiePolicy(tab.profile),cookie_cleared:a.clear_cookies===true};
}
const iconData=/^data:image\/(?:png|gif|webp|jpeg|x-icon|vnd\.microsoft\.icon);base64,[a-z0-9+/=]+$/i;
async function readFavicon(tab,value,signal){
 if(typeof value!=='string'||value.length>180000)return '';
 if(iconData.test(value))return value;
 const address=new URL(value),page=new URL(tab.wc.getURL());
 if(!['https:','http:'].includes(address.protocol)||address.origin!==page.origin||address.username||address.password||!tab.wc.session.fetch)return '';
 const response=await tab.wc.session.fetch(address.href,{signal,redirect:'error',credentials:'omit'});
 const type=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
 if(!response.ok||!type||!iconData.test('data:'+type+';base64,AA==')||!response.body){await response.body?.cancel();return '';}
 const reader=response.body.getReader(),chunks=[];let length=0;
 try{
  while(true){const {value,done}=await reader.read();if(done)break;length+=value.length;if(length>131072){await reader.cancel();return '';}chunks.push(value);}
 }finally{reader.releaseLock();}
 return length?'data:'+type+';base64,'+Buffer.concat(chunks,length).toString('base64'):'';
}
const artifactOrigins=require('./browser-artifacts.cjs').createArtifactOrigins(sessionFor);
const visible=group=>group.visible?group.visible():group.win.isVisible();
const mode=group=>group.embedded?'interactive':group.win.aieyraPresentation;
function applyPresentation(group,value){if(!group.embedded)presentation.apply(group.win,value);}
function changed(){if(!closed)onChange(status());}
function status(){
 const groups=new Map();let faults=0;
 for(const tab of tabs.values()){
  const group=tab.group;
  let item=groups.get(group);
  if(!item){
   item={id:group.id,owner:group.owner,profile:group.profile,profile_label:group.profileLabel||group.profile,count:0,faults:0,
    detached:!!group.detached,control:group.control,busy:false,visible:visible(group),title:tabs.get(group.active)?.wc.getTitle()||'',active_tab_id:group.active};
   if(group.board&&item.visible)item.overview={...group.board.stats};
   groups.set(group,item);
  }
  item.count++;
  item.busy ||= !!tab.busy;
  if(tab.crashed||tab.initializationError||tab.loadError||tab.error){item.faults++;faults++;}
 }
 return {groups:[...groups.values()],count:tabs.size,faults};
}
const downloadFile=path.join(storage,'download-history.json');
const TRANSIENT_DL_CODES=new Set(['EBUSY','EPERM','EACCES','ETXTBSY']);
function isTransientDl(error){return TRANSIENT_DL_CODES.has(String(error?.code||'').toUpperCase());}
function waitTransientDl(attempt){
 const delayMs=Math.min(160,20*(2**Math.max(0,attempt)));
 try{
  if(typeof Atomics?.wait==='function'){Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,delayMs);return;}
 }catch{}
 const deadline=Date.now()+delayMs;
 while(Date.now()<deadline){}
}
function canonicalPathCase(p){const r=path.resolve(p);return process.platform==='win32'?r.toLowerCase():r;}
function isContainedInDir(parentDir,candidate){const rel=path.relative(canonicalPathCase(parentDir),canonicalPathCase(candidate));return Boolean(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel);}
function assertOrdinaryAncestors(targetPath){
 if(typeof targetPath!=='string'||!targetPath||/[\x00-\x1f\x7f]/.test(targetPath)||/^(?:\\\\|\/\/|\/\\|\\\/)/.test(targetPath)||/^[\\/]\?\?[\\/]/.test(targetPath))throw Error('Browser storage path is invalid');
 const resolved=path.resolve(targetPath);
 let nearest=null;
 for(let cur=path.dirname(resolved);;cur=path.dirname(cur)){
  let st=null;
  try{st=fs.lstatSync(cur,{bigint:true});}catch(e){if(e?.code!=='ENOENT')throw e;}
  if(st){
   if(st.isSymbolicLink()||!st.isDirectory())throw Error('Browser storage path cannot traverse symbolic links');
   if(!nearest)nearest=cur;
  }
  if(path.dirname(cur)===cur)break;
 }
 if(nearest){
  const real=fs.realpathSync(nearest);
  if(canonicalPathCase(real)!==canonicalPathCase(nearest))throw Error('Browser storage path cannot traverse redirected directories');
 }
}
function snapshotDownloadOnce(file){
 assertOrdinaryAncestors(file);
 let fd=null;
 try{
  const info=fs.lstatSync(file,{bigint:true});
  if(info.isSymbolicLink()||!info.isFile()||info.nlink>1n||info.size>BigInt(MAX_DOWNLOAD_HISTORY_BYTES))throw Error('Download history path is not a regular file');
  const flags=fs.constants.O_RDONLY|(fs.constants.O_NOFOLLOW||0)|(fs.constants.O_NONBLOCK||0);
  fd=fs.openSync(file,flags);
  const fst=fs.fstatSync(fd,{bigint:true});
  if(!fst.isFile()||fst.nlink>1n||fst.size>BigInt(MAX_DOWNLOAD_HISTORY_BYTES)||(info.ino!==0n&&fst.ino!==0n&&(fst.dev!==info.dev||fst.ino!==info.ino)))throw Error('Download history path is not a regular file');
  const chunks=[],buf=Buffer.allocUnsafe(Math.min(65536,MAX_DOWNLOAD_HISTORY_BYTES+1));let total=0;
  for(;;){
   const n=fs.readSync(fd,buf,0,Math.min(buf.length,MAX_DOWNLOAD_HISTORY_BYTES+1-total),null);
   if(n<=0)break;
   total+=n;
   if(total>MAX_DOWNLOAD_HISTORY_BYTES)throw Error('Download history exceeds size limit');
   chunks.push(Buffer.from(buf.subarray(0,n)));
  }
  const raw=Buffer.concat(chunks,total);
  return {exists:true,raw,sha256:crypto.createHash('sha256').update(raw).digest('hex')};
 }catch(error){
  if(error?.code==='ENOENT')return {exists:false,raw:null,sha256:''};
  throw error;
 }finally{if(fd!==null)try{fs.closeSync(fd);}catch{}}
}
function safeDownloadPath(id,candidate,{mustExist=false}={}){
 if(!/^[a-f0-9]{16}$/.test(String(id||''))||typeof candidate!=='string'||!candidate||/[\x00-\x1f\x7f]/.test(candidate)||/^(?:\\\\|\/\/|\/\\|\\\/)/.test(candidate)||/^[\\/]\?\?[\\/]/.test(candidate))return null;
 const folder=path.resolve(storage,'downloads',id),resolved=path.resolve(candidate);
 if(!isContainedInDir(folder,resolved))return null;
 try{
  assertOrdinaryAncestors(resolved);
  let st=null;
  try{st=fs.lstatSync(resolved,{bigint:true});}catch(e){if(e?.code==='ENOENT')return mustExist?null:resolved;throw e;}
  if(!st.isFile()||st.isSymbolicLink()||st.nlink>1n)return null;
  const realFolder=fs.realpathSync(folder),realFile=fs.realpathSync(resolved);
  if(!isContainedInDir(realFolder,realFile))return null;
  return realFile;
 }catch{return null;}
}
function snapshotDownload(file){
 let lastError=null;
 for(let attempt=0;attempt<5;attempt++){
  try{return snapshotDownloadOnce(file);}
  catch(error){
   lastError=error;
   if(!isTransientDl(error)||attempt>=4)throw error;
   waitTransientDl(attempt);
  }
 }
 throw lastError;
}
function writeDownloadFallback(file,rows){
 fs.mkdirSync(path.dirname(file),{recursive:true});
 const before=snapshotDownload(file);
 const tmp=path.join(path.dirname(file),'.download-history.json.'+process.pid+'.'+crypto.randomBytes(8).toString('hex')+'.tmp');
 let renamed=false;
 try{
  const fd=fs.openSync(tmp,'wx',0o600);
  try{fs.writeFileSync(fd,Buffer.from(JSON.stringify(rows),'utf8'));fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  let lastError=null;
  for(let attempt=0;attempt<5;attempt++){
   if(attempt>0){
    let current;
    try{current=snapshotDownloadOnce(file);}
    catch(error){lastError=error;if(!isTransientDl(error)||attempt>=4)throw error;waitTransientDl(attempt);continue;}
    if(current.exists!==before.exists||current.sha256!==before.sha256)throw Error('Download history changed concurrently during save');
   }
   try{fs.renameSync(tmp,file);renamed=true;return;}
   catch(error){lastError=error;if(!isTransientDl(error)||attempt>=4)throw error;waitTransientDl(attempt);}
  }
  throw lastError;
 }finally{if(!renamed)try{fs.rmSync(tmp,{force:true});}catch{}}
}
function saveDownloads(){const rows=[...downloads.values()].map(({item,...d})=>d);if(typeof atomicWriteJson==='function'){atomicWriteJson(downloadFile,rows);return;}writeDownloadFallback(downloadFile,rows);}
try{const snap=snapshotDownload(downloadFile);if(snap.exists)for(const d of JSON.parse(snap.raw.toString('utf8'))){if(!d||!/^([a-f0-9]{16})$/.test(d.id)||typeof d.owner!=='string')continue;const safePath=safeDownloadPath(d.id,d.path);if(!safePath)continue;d.path=safePath;if(d.state==='progressing')d.state='interrupted';downloads.set(d.id,d);}}catch{downloads.clear();}
const pause=ms=>new Promise(r=>setTimeout(r,ms)),newId=()=>crypto.randomBytes(8).toString('hex');
const tabInfo=t=>({tab_id:t.id,group_id:t.group.id,profile:t.profile,title:t.wc.getTitle(),url:t.wc.getURL(),navigation_sequence:t.navigationSequence||0,opener_tab_id:t.opener||null,active:t.group.active===t.id,loading:t.wc.isLoadingMainFrame(),dialog:t.dialog?{type:t.dialog.type,message:t.dialog.message}:null,error:t.loadError||t.error||null,control:t.group.control,can_go_back:t.wc.navigationHistory.canGoBack(),can_go_forward:t.wc.navigationHistory.canGoForward(),fingerprint:t.fp});
function isLiveTab(tab){return !closed&&!!tab&&tabs.get(tab.id)===tab&&!tab.group.closed&&!tab.win.isDestroyed()&&!tab.group.shell.isDestroyed()&&!tab.wc.isDestroyed();}
function requireLiveTab(tab){if(!isLiveTab(tab))throw Object.assign(Error('Browser tab closed'),{code:'browser_operation_cancelled'});}
function requireRenderer(tab,epoch){requireLiveTab(tab);if((tab.crashEpoch||0)!==epoch)throw Error('Page renderer changed during operation; reload or navigate to recover');}
// A backdrop is a snapshot of one settled viewport, not a cache for the group.
// Keep the native page visible until the shell has painted that exact snapshot.
function refreshBackdrop(group){
 if(closed||group.closed||group.shell.isDestroyed())return false;
 const tab=tabs.get(group.active),ready=!group.shellView&&group.panelOverlay&&isLiveTab(tab)&&tab.initialized&&!tab.backdropNavigating&&!tab.wc.isLoadingMainFrame()&&!tab.loadError&&tab.wc.getURL()!=='about:blank';
 const key=ready?tab.id+':'+(tab.navigationSequence||0)+':'+tab.viewportKey:'';
 if(key===(group.backdropKey||''))return false;
 group.backdropKey=key;const epoch=group.backdropEpoch=(group.backdropEpoch||0)+1;
 const identity=group.backdropIdentity=key?key+':'+epoch:null;
 group.backdropRequest=key?{tab,identity}:null;
 clearTimeout(group.backdropTimer);
 group.paintedBackdrop=null;
 if(identity){
  // A renderer that cannot capture or decode still has a usable menu.
  group.backdropTimer=setTimeout(()=>finishBackdrop(group,identity),1500);
  group.backdropTimer.unref?.();
 }
 captureBackdrop(group);
 return true;
}
function finishBackdrop(group,identity){
 if(!identity||identity!==group.backdropIdentity||!group.panelOverlay||group.closed||closed)return;
 clearTimeout(group.backdropTimer);
 if(group.paintedBackdrop===identity)return;
 group.paintedBackdrop=identity;
 const tab=tabs.get(group.active);
 if(isLiveTab(tab))publish(tab);
}
function captureBackdrop(group){
 if(group.backdropPending||!group.backdropRequest||closed||group.closed)return;
 const request=group.backdropRequest,{tab,identity}=request;group.backdropPending=true;
 const current=()=>isLiveTab(tab)&&group.panelOverlay&&group.active===tab.id&&group.backdropIdentity===identity&&!tab.backdropNavigating&&!tab.wc.isLoadingMainFrame();
 Promise.resolve(tab.viewportReady).then(()=>current()?tab.wc.capturePage(undefined,{stayHidden:true,stayAwake:true}):null).then(image=>{
  if(!current())return;
  if(!image||image.isEmpty()){finishBackdrop(group,identity);return;}
  const size=image.getSize();group.shell.send('agent-browser:backdrop',{identity,tab_id:tab.id,navigation_sequence:tab.navigationSequence||0,data:(size.width>1280?image.resize({width:1280}):image).toDataURL()});
 }).catch(()=>finishBackdrop(group,identity)).finally(()=>{group.backdropPending=false;if(group.backdropRequest!==request)captureBackdrop(group);});
}
const pressureMessage=()=>language==='en-US'?'Browser memory limit reached. Reuse an open tab or free memory before opening another.':'浏览器内存已达保护阈值，已保留现有标签。请复用已开页面或释放内存后再开新页。';
let sampledAt=-Infinity,rendererMetrics=[],agentMiB=0,sampledPages=-1;
function memoryLevel(){
 const total=os.totalmem(),system=overview.pressure(os.freemem(),total);
 // The service can also run in an adapter with no process telemetry.
 // In that case OS free memory and the hard per-instance limits still apply.
 if(typeof electron.app?.getAppMetrics!=='function')return system;
 const age=performance.now()-sampledAt;
 if(age>=3600||sampledPages!==tabs.size&&age>=700){
  sampledAt=performance.now();sampledPages=tabs.size;
  try{rendererMetrics=electron.app?.getAppMetrics?.()||[];}catch{rendererMetrics=[];}
  const pages=[...tabs.values()].filter(t=>t.agentPage&&!t.wc.isDestroyed());
  agentMiB=overview.rendererMemory(rendererMetrics,pages.map(t=>t.wc.getOSProcessId?.()));
 }
 let count=0;for(const t of tabs.values())if(t.agentPage)count++;
 return overview.agentPressure(system,total,count,agentMiB);
}
function sampleBoard(group,pages){
 const count=pages.length;
 if(group.sampleTimer&&group.sampleCount===count)return;
 clearTimeout(group.sampleTimer);
 const changed=group.sampleCount!==count;group.sampleCount=count;
 // A short settling sample after a burst avoids counting a renderer before
 // navigation. Stable groups share a global process sample every four seconds.
 group.sampleTimer=setTimeout(()=>{
  group.sampleTimer=null;
  if(isLiveTab(tabs.get(group.active))&&group.board)layout(group);
 },changed?950:4000);
 group.sampleTimer.unref?.();
}
function makeBoard(group,active,members,bounds,zoom){
 if(!active.agentPage||group.control!=='agent'||group.settingsPage||active.dialog||active.permission||
    active.loadError||!visible(group))return null;
 const pages=members.filter(t=>t.agentPage&&t.owner===active.owner&&t.profile===active.profile);
 if(pages.length<2)return null;
 sampleBoard(group,pages);
 const level=memoryLevel(),groups=[...new Set([...tabs.values()].map(t=>t.group))].filter(g=>!g.closed&&visible(g)).length;
 if(group.sampleStamp!==sampledAt||group.pidCount!==pages.length){
  group.workingSet=overview.rendererMemory(rendererMetrics,pages.map(t=>t.wc.getOSProcessId?.()));
  group.sampleStamp=sampledAt;group.pidCount=pages.length;
 }
 const list=pages.map(t=>({id:t.id,order:t.latestAction?.sequence||0}));
 const board=overview.plan({bounds,zoom,folded:group.mergedTitlebar&&!group.barOpen,english:language==='en-US',
  pages:list,active:active.id,focus:!!group.focusPage,total:tabs.size,level,groups});
 board.focus=!!group.focusPage;
 board.ids=list.map(p=>p.id);
 board.stats={total:pages.length,live:0,background:0,working_set_mib:group.workingSet,pressure:level};
 return board;
}
function arrange(group){
 const active=tabs.get(group.active);
 if(!isLiveTab(active))return;
 const {width,height}=group.container.getBounds(),zoom=group.shell.getZoomFactor();
 const top=Math.ceil((group.chromeHeight??chromeHeight)*zoom);
 // Translate a constant viewport during toolbar motion. Hidden documents
 // keep their last size until they are about to become visible again.
 const bounds={x:0,y:top,width:Math.max(1,width-Math.ceil((group.panelWidth||0)*zoom)),
  height:Math.max(1,height-(group.barMoving?0:top)-Math.ceil((group.shelfHeight||0)*zoom))};
 group.pageBounds=bounds;
 const members=[...tabs.values()].filter(t=>t.group===group&&!t.wc.isDestroyed());
 const board=makeBoard(group,active,members,bounds,zoom);
 if(!board&&group.sampleTimer){clearTimeout(group.sampleTimer);group.sampleTimer=null;}
 const panel=!group.shellView&&group.panelOverlay&&(!group.backdropIdentity||group.paintedBackdrop===group.backdropIdentity);
 for(const t of members){
  const box=board?board.cells.find(c=>c.id===t.id)?.page:t===active?bounds:null;
  const show=!!box&&!t.dialog&&!t.permission&&!t.loadError&&!t.crashed&&!panel&&!group.settingsPage&&t.wc.getURL()!=='about:blank';
  if(box){
   const old=t.view.getBounds();
   if(old.x!==box.x||old.y!==box.y||old.width!==box.width||old.height!==box.height)t.view.setBounds(box);
   syncViewport(t);
  }
  if(t.visible!==show){t.view.setVisible(show);t.visible=show;}
  if(board&&show)board.stats.live++;
 }
 if(board)board.stats.background=board.stats.total-board.stats.live;
 group.board=board;
 group.boardKey=board?JSON.stringify(board):'';
 stackBrowserViews(group,active);
}
function layout(group){
 if(closed||group.closed||group.win.isDestroyed()||group.shell.isDestroyed())return;
 arrange(group);paintBrowserIcon(group);
 if(refreshBackdrop(group)){const tab=tabs.get(group.active);if(tab)publish(tab);}
 // Geometry can change outside a tool call. Avoid recursive host re-layout.
 if(group.boardKey!==group.sentBoard&&!group.layoutQueued){
  group.layoutQueued=true;queueMicrotask(()=>{
   group.layoutQueued=false;const tab=tabs.get(group.active);
   if(isLiveTab(tab)&&group.boardKey!==group.sentBoard)publish(tab);
  });
 }
}
// Native WebContentsViews cannot be ordered with CSS. Raise the existing
// transparent shell during interaction, then restore the same live tab. The
// small guard always stays above both. Legacy window shells use a snapshot.
function stackBrowserViews(group,active){
 if(!group.shellView)return;
 const front=group.panelOverlay?group.shellView:active.view;
 const layer=group.panelOverlay?'shell':group.board?.cells.map(c=>c.id).join(',')||'single';
 if(group.frontView===front&&group.layer===layer)return;
 group.layer=layer;
 if(!group.panelOverlay&&group.board){
  for(const cell of group.board.cells){
   const t=tabs.get(cell.id);if(t&&t!==active)group.container.addChildView(t.view);
  }
 }
 group.container.addChildView(front);
 if(group.guard)group.container.addChildView(group.guard);
 group.frontView=front;
}
// The floating glyph sits in a separate native view. Read only a contrast
// bit from the page under it, on page/theme changes, never on every paint.
function darkUnderStatus(){
 const layers=document.elementsFromPoint(82,30);
 for(const el of layers){
  const css=getComputedStyle(el);
  const rgb=/^rgba?\(([^)]+)\)/.exec(css.backgroundColor);
  if(!rgb)continue;
  const [r,g,b,a=1]=rgb[1].split(',').map(Number);
  if(a*Number(css.opacity)<.65)continue;
  const channel=v=>v<=10?v/3294.6:((v/255+.055)/1.055)**2.4;
  return .2126*channel(r)+.7152*channel(g)+.0722*channel(b)<.21;
 }
 return getComputedStyle(document.documentElement).colorScheme==='dark';
}
async function updateStatusContrast(tab){
 if(!tab.group.mergedTitlebar||!isLiveTab(tab)||!tab.wc.executeJavaScriptInIsolatedWorld)return;
 const sequence=tab.navigationSequence;
 try{
  const dark=await tab.wc.executeJavaScriptInIsolatedWorld(1051,[{code:'('+darkUnderStatus.toString()+')()'}]);
  if(!isLiveTab(tab)||sequence!==tab.navigationSequence||typeof dark!=='boolean'||dark===tab.darkPage)return;
  tab.darkPage=dark;
  if(tab.group.active===tab.id)paintBrowserIcon(tab.group);
 }catch{} // A document can be replaced before its first paint.
}
// A native webpage sits above the shell DOM. Keep the program button in its
// own small hit area, expanding the guard to the page only during a handoff.
function paintBrowserIcon(group){
 const guard=group.guard,tab=tabs.get(group.active),bounds=group.pageBounds;
 if(!guard||!bounds||!group.guardReady||!tab||tab.wc.isDestroyed())return;
 const barrier=!!tab.visible&&group.switchingControl===true;
 const icon=group.mergedTitlebar&&!tab.dialog&&!tab.permission;
 const zoom=group.shell.getZoomFactor(),pad=Math.round(8*zoom),size=Math.round(36*zoom),shown=visible(group);
 const expanded=group.barOpen===true;
 if(group.guardOpen!==expanded){
  clearTimeout(group.iconTravel);group.iconTravel=null;
  // Leave room for the compass until it has settled into the toolbar slot.
  if(group.guardOpen===false&&expanded&&!group.appearance?.reduced){
   group.iconTravel=setTimeout(()=>{group.iconTravel=null;if(!group.closed)paintBrowserIcon(group);},280);
   group.iconTravel.unref?.();
  }
  group.guardOpen=expanded;
 }
 const wide=!expanded||!!group.iconTravel;
 const rect=barrier?bounds:{x:pad,y:Math.round(4*zoom),width:Math.max(1,Math.min(wide?Math.round((language==='en-US'?164:136)*zoom):size,bounds.width-2*pad)),height:wide?Math.round(56*zoom):size};
 const geometry=[barrier||icon,rect.x,rect.y,rect.width,rect.height].join(',');
 if(geometry!==group.guardGeometry){group.guardGeometry=geometry;guard.setBounds(rect);guard.setVisible(barrier||icon);}
 const english=language==='en-US';
 const url=tab.wc.getURL(),site=URL.canParse(url)?new URL(url).hostname:'';
 const title=tab.wc.getTitle().replace(/[\r\n\u202a-\u202e\u2066-\u2069]+/g,' ').trim().slice(0,150)||site||(!url||url==='about:blank'?(english?'New tab':'新标签页'):(english?'Current page':'当前页面'));
 const label=expanded?(english?'Collapse browser toolbar':'收起浏览器顶栏'):(english?'Expand browser toolbar':'展开浏览器顶栏');
 const activity=activityFor(group);
 const human=group.control==='human',operation=group.operations?.at(-1);
 const running=operation?.actor==='agent'&&operation.state==='running';
 const status=human?handoffLabel(group.handoffReason):activity?.owner==='agent'?activity.label:running?actionLabel(operation.action):
  tab.wc.isLoadingMainFrame()?(english?'Loading':'加载中'):tab.loadError?(english?'Load failed':'加载失败'):
  activity?.label||(english?'Browsing':'浏览中');
 const state={owner:activity?.owner||(human?'human':running?'agent':'idle'),status,icon:!!icon&&!barrier,visible:shown,expanded,label,language,description:title,darkPage:!!tab.darkPage,
  variables:group.appearance?.variables,reduced:!!group.appearance?.reduced,loading:tab.wc.isLoadingMainFrame()};
 const key=JSON.stringify(state);
 if(group.guardState!==key){group.guardState=key;guard.webContents.send('agent-browser:iconState',state);}
}
function syncViewport(tab){
 if(!tab.initialized||tab.wc.isDestroyed())return;
 const bounds=tab.view.getBounds(),key=bounds.width+':'+bounds.height;
 if(tab.viewportKey===key)return;tab.viewportKey=key;
 // 虚拟视口必须与真正可见的页面区域一致，否则iframe坐标会落到窗口外。
 tab.viewportReady=(tab.viewportReady||Promise.resolve()).catch(()=>{}).then(()=>tab.viewportKey===key&&!tab.wc.isDestroyed()&&tab.wc.debugger.sendCommand('Emulation.setDeviceMetricsOverride',{width:bounds.width,height:bounds.height,deviceScaleFactor:tab.fp.device_scale_factor,mobile:false}));
 tab.viewportReady.catch(()=>{});
}
function setControl(group,human){
 if(closed||group.closed)return Promise.resolve();
 clearTimeout(group.inputTimer);
 if(human){
  group.releasePending=false;
  const active=tabs.get(group.active);
  if(active)active.initialHome=false;
  if(!group.hasNavi&&!group.profile?.startsWith('navi-'))group.inputTimer=setTimeout(()=>{if(!closed&&!group.closed&&group.control==='human')void setControl(group,false);},3000);
  if(group.control==='human')return group.controlReady;
 }
 if(!human&&group.humanPending){group.releasePending=true;return group.controlReady;}group.releasePending=false;
 if(!human)group.handoffReason=null;
 if(human)for(const t of tabs.values())if(t.group===group){stopTimeline(t);clearProjection(t);}
 if(human)control.take(group);else control.release(group);group.switchingControl=true;
 const members=[...tabs.values()].filter(t=>t.group===group);for(const t of members)t.revision=null;
 const pending=(group.controlReady||Promise.resolve()).catch(()=>{}).then(async()=>{for(const t of members){if(t.wc.isDestroyed()||!t.wc.debugger.isAttached())continue;for(const id of [undefined,...t.targets.keys()])await t.wc.debugger.sendCommand('Page.setInterceptFileChooserDialog',{enabled:group.control!=='human'},id);}}).catch(e=>{const active=tabs.get(group.active);if(active)active.error=String(e.message);}).finally(()=>{if(group.controlReady===pending){group.switchingControl=false;const tab=tabs.get(group.active);if(tab){publish(tab);}}});
 group.controlReady=pending;
 const tab=tabs.get(group.active);if(tab)publish(tab);return group.controlReady;
}
function finishPermission(tab,accept){const pending=tab.permission;if(!pending)return;clearTimeout(pending.timer);tab.permission=null;if(accept)for(const key of pending.keys)permissionGrants.set(key,true);pending.respond(!!accept);publish(tab);}
function shortcut(tab,event,input){if(input.type!=='keyDown'||mode(tab.group)!=='interactive')return;const action=navigation.shortcut(input);if(action){event.preventDefault();if(action==='address'&&tab.group.mergedTitlebar){tab.group.focusAddress();return;}tab.group.shell.focus();tab.group.shell.send('agent-browser:shortcut',action);}}
function beginOperation(tab,a,actor='agent'){
 const group=tab.group,id=newId(),sequence=++group.operationSequence;
 const target=a.url||a.query||(a.element_id!==undefined?language==='en-US'?'Element '+a.element_id:'元素 '+a.element_id:tab.wc.getURL());
 const item={id,sequence,revision:++group.operationRevision,tool:'browser',action:a.action,targets:target?[String(target).slice(0,500)]:[],state:'running',actor};
 if(actor==='agent'){tab.latestAction=item;tab.startedAction=performance.now();}
 group.operations.push(item);if(group.operations.length>200)group.operations.shift();publish(tab);return item;
}
function finishOperation(tab,item,error){if(!tab||!item)return;if(tab.latestAction===item)tab.actionMs=Math.round(performance.now()-tab.startedAction);item.state=error?'failed':'completed';if(error){item.detail=String(error.message||error).slice(0,800);if(item.detail.startsWith('human_control:')){item.state='handed_over';item.detail_code='human_control';}else if(item.detail.startsWith('snapshot_required:'))item.detail_code='snapshot_required';}item.revision=++tab.group.operationRevision;if(tab.group.profile?.startsWith('navi-'))markRecent(tab.group,item);if(!error&&item.action==='snapshot')for(const prior of tab.group.operations)if(prior.detail_code==='snapshot_required'){prior.state='superseded';prior.detail_code='observed_again';prior.revision=++tab.group.operationRevision;}publish(tab);}
const downloadInfo=d=>({download_id:d.id,tab_id:d.tabId,name:d.name,url:d.url,state:d.state,received_bytes:d.received,total_bytes:d.total,path:d.state==='completed'?d.path:null,started_at:d.started,finished_at:d.finished||null});
function shellTab(t){
 const op=t.latestAction;
 const action=t.group.board&&op?{label:actionLabel(op.action),state:op.state,ms:op.state==='running'?null:t.actionMs}:null;
 return {tab_id:t.id,group_id:t.group.id,title:t.wc.getTitle(),url:t.wc.getURL(),active:t.id===t.group.active,
  loading:t.wc.isLoadingMainFrame(),dialog:!!t.dialog,error:t.loadError||t.error||null,favicon:t.favicon||undefined,action};
}
function publish(tab,error=''){
 if(closed||tab.group.closed||tab.win.isDestroyed()||tab.group.shell.isDestroyed())return;if(error)tab.error=error;
 const group=tab.group,active=tabs.get(group.active);if(!active||active.wc.isDestroyed())return;
 refreshBackdrop(group);
 group.modalSource?.set(!!(group.panelOverlay||active.dialog||active.permission));
 if(group.passiveUpdate){clearImmediate(group.passiveUpdate);group.passiveUpdate=null;}
 arrange(group);group.sentBoard=group.boardKey;
 if(!group.backdropIdentity&&group.sentBackdrop){group.shell.send('agent-browser:backdrop',null);}
 group.sentBackdrop=group.backdropIdentity;
 const history=active.wc.navigationHistory,profileRows=identities.list();
 // A single strip can contain tabs from two distinct browser partitions.
 group.profile=active.profile;
 group.hasNavi=[...tabs.values()].some(t=>t.group===group&&t.profile.startsWith('navi-'));
 group.profileLabel=profileRows.find(p=>p.id===group.profile)?.label||group.profile;
 if(group.updateNavigation){
  const rows=[...tabs.values()].filter(t=>t.group===group).map(t=>({id:t.id,title:t.wc.getTitle()||t.wc.getURL()}));
  const nav={id:group.id,active:active.id,url:active.wc.getURL(),tabs:rows,back:history.canGoBack(),forward:history.canGoForward(),loading:active.wc.isLoadingMainFrame()};
  const stamp=JSON.stringify(nav);
  if(stamp!==group.navigationStamp){group.navigationStamp=stamp;group.updateNavigation(nav);}
 }
 paintBrowserIcon(group);
 group.shell.send('agent-browser:state',{overview:group.board,activity:activityFor(group,true),savedPlugins:savedPlugins(active),plugin:pluginState(active),mergedTitlebar:!!group.mergedTitlebar,backdropIdentity:group.backdropIdentity||null,language,presenceSize:group.presenceSize||64,eyra:group.eyra?.(),busy:[...tabs.values()].some(t=>t.group===group&&t.busy),proxyTest:group.proxyTest||null,preferences:preferences.read(),cookies:{...preferences.cookiePolicy(active.profile),cleared:group.cookieCleared===active.profile},passwords:passwords.status(active.profile,active.wc.getURL()),profile:active.profile,profiles:profileRows,startPending:active.startPending===true,url:active.wc.getURL(),title:active.wc.getTitle(),canGoBack:history.canGoBack(),canGoForward:history.canGoForward(),error:active.loadError||active.error||bookmarkError||preferences.read().error,loadError:!!active.loadError,loading:active.wc.isLoadingMainFrame(),find:active.find||null,visible:visible(group),appearance:group.appearance||null,totalTabs:tabs.size,dialog:active.dialog||null,permission:active.permission?{id:active.permission.id,message:active.permission.message}:null,bookmarks:bookmarks?.list(active.profile)||[],tabs:[...tabs.values()].filter(t=>t.group===group).map(shellTab),downloads:[...downloads.values()].filter(d=>d.owner===active.owner&&d.profile===active.profile).map(downloadInfo),control:group.control,presentation:mode(group),embedded:!!group.embedded,detached:!!group.detached,canDetach:typeof group.place==='function'});changed();
}
function activate(tab){requireLiveTab(tab);
 const prior=tabs.get(tab.group.active);
 if(prior&&prior!==tab){stopTimeline(prior);clearProjection(prior);}
 tab.group.active=tab.id;if(!tab.group.embedded&&!tab.win.isVisible())tab.win.showInactive();publish(tab);}
async function referenceAt(tab,point,mode){
 if(!tab.group.canReference?.())throw Error('Eyra OS会话当前不可用');
 const sequence=tab.navigationSequence||0;
 const hit=await cdp(tab,'DOM.getNodeForLocation',{x:Math.round(point.x),y:Math.round(point.y),includeUserAgentShadowDOM:false});
 const ctx=await frameContext(tab,hit.frameId),resolved=await cdp(tab,'DOM.resolveNode',{backendNodeId:hit.backendNodeId,executionContextId:ctx.contextId},ctx.sessionId);
 const id=newId();let result;
 try{result=await cdp(tab,'Runtime.callFunctionOn',{objectId:resolved.object.objectId,functionDeclaration:semantics.referenceRegion.toString(),arguments:[{value:mode},{value:id}],returnByValue:true},ctx.sessionId);}
 finally{await cdp(tab,'Runtime.releaseObject',{objectId:resolved.object.objectId},ctx.sessionId).catch(()=>{});}
 if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description||'无法引用这个区域');
 if(sequence!==(tab.navigationSequence||0))throw Error('页面已跳转，请重新引用');
 const reference={...result.result.value,tab_id:tab.id,frame_id:ctx.frame_id,navigation:sequence,captured_at:new Date().toISOString()};
 if(Buffer.byteLength(JSON.stringify(reference))>60000)throw Error('区域内容过多，请选择较小范围');
 await tab.group.onReference(reference);
 groupToast(tab.group,'已加入 Eyra 输入框');return reference;
}
function groupToast(group,text){group.shell.send('agent-browser:referenceNotice',text);}
function contextMenu(tab,params){
 const items=[];
 if(tab.group.canReference?.())for(const [scope,label]of [['element','@ 此区域'],['block','@ 所在段落或卡片'],['table','@ 所在表格']])items.push({label,click:()=>void referenceAt(tab,params,scope).catch(e=>groupToast(tab.group,e.message))});
 if(items.length)items.push({type:'separator'});
 if(params.selectionText)items.push({role:'copy',label:'复制'});
 if(params.isEditable)items.push({role:'cut',label:'剪切'},{role:'paste',label:'粘贴'});
 if(/^https?:/.test(params.linkURL||''))items.push({label:'在新标签页打开链接',click:()=>void user(tab.owner,{action:'open',group_id:tab.group.id,url:params.linkURL}).catch(e=>groupToast(tab.group,e.message))});
 items.push({label:'重新加载',click:()=>tab.wc.reload()});
 Menu.buildFromTemplate(items).popup({window:tab.win});
}
async function revealReference(owner,reference){
 const tab=get(owner,reference.tab_id);
 if(!tab.group.canReference?.()||reference.navigation!==(tab.navigationSequence||0))return {ok:false,error:'原页面已跳转，引用快照仍保留。'};
 const result=await evalPage(tab,'('+semantics.revealReference.toString()+')('+JSON.stringify(reference.id)+')',reference.frame_id);
 if(result?.ok){activate(tab);tab.group.showReference?.();}return result;
}
function closeTab(tab){
 if(!tabs.has(tab.id))return;if(tab.permission)finishPermission(tab,false);
 stopTimeline(tab);
 releasePlugins(tab);
 clearPasswordCandidate(tab);
 tab.passwordFill?.finish(false);
 if(tab.promptReply){tab.promptReply(null);tab.promptReply=null;}
 for(const d of downloads.values())if(d.tabId===tab.id&&['progressing','interrupted'].includes(d.state)&&d.item)d.item.cancel();
 const group=tab.group,index=[...tabs.values()].filter(t=>t.group===group).indexOf(tab);tabs.delete(tab.id);if(!group.win.isDestroyed())group.container.removeChildView(tab.view);if(!tab.wc.isDestroyed())tab.wc.close();
 const remaining=[...tabs.values()].filter(t=>t.group===group);
 if(!remaining.length){group.externalAccess?.close();group.dispose();}else if(group.active===tab.id){const next=remaining[Math.min(index,remaining.length-1)];group.active=next.id;publish(next);}else publish(remaining[0]);
 if(![...tabs.values()].some(t=>t.profile===tab.profile)){
  profiles.delete(tab.profile);
  const route=socksProxies.get(tab.profile);
  if(route){socksProxies.delete(tab.profile);route.bridge.close();}
 }
 changed();
}
function url(value){if(value==='about:blank')return value;const u=new URL(value);if(!['http:','https:'].includes(u.protocol))throw Error('Only HTTP(S) URLs supported');return u.href;}
function configureSession(ses){
 if(isAccountSession(ses)||configuredSessions.has(ses))return;
 const origin=value=>{try{return new URL(value).origin;}catch{return '';}};
 ses.setPermissionCheckHandler((wc,p,site,details)=>{const tab=[...tabs.values()].find(t=>t.wc===wc);if(!tab)return false;const keys=permissionKeys(tab.profile,p,site,details);return keys.length>0&&keys.every(key=>permissionGrants.get(key)===true);});
 ses.setPermissionRequestHandler((wc,p,respond,details)=>{
  const tab=[...tabs.values()].find(t=>t.wc===wc),labels={media:'摄像头或麦克风',geolocation:'位置信息','geolocation-approximate':'大致位置',notifications:'通知','clipboard-read':'读取剪贴板','clipboard-sanitized-write':'写入剪贴板',fullscreen:'全屏',persistentStorage:'本地存储','persistent-storage':'本地存储'};
  if(!tab||mode(tab.group)!=='interactive'||!labels[p]){respond(false);return;}
  const site=origin(details.requestingUrl);if(!/^https?:\/\//.test(site)){respond(false);return;}
  const keys=permissionKeys(tab.profile,p,site,details);if(!keys.length){respond(false);return;}if(keys.every(key=>permissionGrants.get(key))){respond(true);return;}
  if(tab.permission){respond(false);return;}setControl(tab.group,true);activate(tab);
  const message=language==='en-US'?site+' requests '+p+'. Allow for this browser session?':site+' 请求使用'+labels[p]+'。是否在本次浏览器会话中允许？';
  tab.permission={id:newId(),keys,message,respond,timer:setTimeout(()=>finishPermission(tab,false),120000)};publish(tab);
 });
 const willDownload=(_event,item,wc)=>{
  const tab=[...tabs.values()].find(t=>t.wc===wc);
  if(!tab){item.cancel();return;}
  if(downloads.size>=200){const finished=[...downloads.values()].find(d=>!d.item||['completed','cancelled'].includes(d.state));if(finished)downloads.delete(finished.id);else{item.cancel();publish(tab,language==='en-US'?'Too many active downloads':'进行中的下载过多');return;}}
  // Chromium写入独立随机目录，网站文件名不能逃逸或覆盖用户现有文件。
  const id=newId(),folder=path.join(storage,'downloads',id),raw=item.getFilename();
  let name=path.basename(raw).replace(/[<>:"/\\|?*\x00-\x1f]/g,'_').replace(/[. ]+$/g,'').slice(0,150)||'download';
  if(/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name))name='_'+name;
  fs.mkdirSync(folder,{recursive:true});const file=path.join(folder,name);item.setSavePath(file);
  const d={id,owner:tab.owner,profile:tab.profile,tabId:tab.id,name,url:item.getURL(),path:file,state:'progressing',received:0,total:item.getTotalBytes(),started:new Date().toISOString(),item};downloads.set(id,d);saveDownloads();
  const changed=()=>{d.received=item.getReceivedBytes();d.total=item.getTotalBytes();publish(tab);};
  const updated=(_e,state)=>{d.state=state;changed();};
  const done=(_e,state)=>{d.state=state;d.finished=new Date().toISOString();changed();detachDownload(item);d.item=null;saveDownloads();};
  downloadListeners.set(item,{updated,done});item.on('updated',updated);item.once('done',done);publish(tab);
 };
 configuredSessions.set(ses,willDownload);ses.on('will-download',willDownload);
}
function detachDownload(item){const handlers=downloadListeners.get(item);if(!handlers)return;item.removeListener('updated',handlers.updated);item.removeListener('done',handlers.done);downloadListeners.delete(item);}
async function cdp(tab,name,args={},sessionId){
 requireLiveTab(tab);
 control.assert(tab.group);
 const epoch=tab.crashEpoch||0;
 progress(name);const debug=tab.wc.debugger,command=async()=>{const input=name.startsWith('Input.');if(input){tab.agentInputDepth=(tab.agentInputDepth||0)+1;tab.agentEvent=args;}try{const result=await debug.sendCommand(name,args,sessionId||undefined);requireRenderer(tab,epoch);return result;}finally{if(input){tab.agentInputDepth--;tab.agentEvent=null;}}};
 if(!name.startsWith('Input.')&&name!=='Runtime.evaluate')return command();
 let listener;const dialog=new Promise(resolve=>{listener=(_e,method)=>{if(method==='Page.javascriptDialogOpening')resolve({dialog_pending:true});};debug.on('message',listener);});
 try{return await Promise.race([command(),dialog]);}finally{debug.removeListener('message',listener);}
}
async function frames(tab){
 const rows=new Map();
 const read=async sessionId=>{try{const data=await cdp(tab,'Page.getFrameTree',{},sessionId);const walk=(node,parent)=>{const f=node.frame;rows.set(f.id,{frame_id:f.id,parent_frame_id:f.parentId||parent||null,name:f.name||'',url:f.url,sessionId});for(const child of node.childFrames||[])walk(child,f.id);};walk(data.frameTree);}catch(e){if(!sessionId)throw e;}};
 await read(undefined);for(const id of tab.targets.keys())await read(id);return rows;
}
async function frameContext(tab,frameId){
 for(const ready of tab.targetReady.values())await ready;
 const all=await frames(tab),f=frameId?all.get(frameId):[...all.values()].find(f=>!f.parent_frame_id);
 if(!f)throw Error('Unknown or detached frame; take a main-page snapshot and use frames[].frame_id');
 const world=await cdp(tab,'Page.createIsolatedWorld',{frameId:f.frame_id,worldName:'aieyra-agent',grantUniveralAccess:false},f.sessionId);
 return {...f,contextId:world.executionContextId,all};
}
async function evalContext(tab,expression,ctx,returnByValue=true){
 const r=await cdp(tab,'Runtime.evaluate',{expression,contextId:ctx.contextId,returnByValue,awaitPromise:true,timeout:12000},ctx.sessionId);
 if(r.dialog_pending)return {dialog_pending:true};if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
 return returnByValue?r.result.value:r.result;
}
async function evalPage(tab,expression,frameId){return evalContext(tab,expression,await frameContext(tab,frameId));}
async function snapshot(tab,a={}){
 const epoch=tab.crashEpoch||0;
 const viewport=!!a[naviTask]&&a.result!=='full'&&['scroll','activate','wait_for'].includes(a.action);
 const offset=a.offset??0,limit=a.limit??(viewport?20:100),textOffset=a.text_offset??0,textLimit=a.text_limit??((viewport||a[naviTask]&&a.action==='find')&&!textOffset?0:16000);
 if(!Number.isInteger(offset)||offset<0||!Number.isInteger(limit)||limit<1||limit>200)throw Error('Invalid page range');
 if(!Number.isInteger(textOffset)||textOffset<0||!Number.isInteger(textLimit)||textLimit<0||textLimit>32000||!textLimit&&textOffset>0)throw Error('Invalid text range');
 const ctx=await frameContext(tab,a.frame_id),revision=newId();
 if(a.role!==undefined&&typeof a.role!=='string'||a.name!==undefined&&typeof a.name!=='string')throw Error('Invalid semantic locator');
 const data=await evalContext(tab,'('+semantics.observe.toString()+')('+JSON.stringify({navi:!!a[naviTask]||tab.profile.startsWith("navi-"),viewport,revision,offset,limit,text_offset:textOffset,text_limit:textLimit,role:a.role,name:a.name,exact:a.exact===true})+')',ctx);
 requireRenderer(tab,epoch);control.assert(tab.group);tab.revision=revision;tab.snapshotFrame=ctx.frame_id;if(control.actor()==='agent')tab.group.needsSnapshot=false;
 if(!ctx.parent_frame_id)tab.mainSnapshotFrame=ctx.frame_id;
 const page={...data,loading:tab.wc.isLoadingMainFrame(),page_error:tab.loadError||null,group_id:tab.group.id,tab_id:tab.id,frame_id:ctx.frame_id,revision,content_trust:'untrusted_page_data',presentation:mode(tab.group),control:tab.group.control};
 if(viewport){
  page.scope='viewport';page.next='find by name or snapshot for full text and all controls';
  page.elements=page.elements.map(e=>{
   const {id,role,name,tag,disabled,needs_user,checked,expanded}=e;
   return {id,role,name,tag,...(disabled?{disabled}:{}),needs_user,checked:checked??undefined,expanded:expanded??undefined};
  });
 }
 if(a[naviTask]&&!textLimit)return page;
 return {...page,frames:[...ctx.all.values()].map(({sessionId,...f})=>f),fingerprint:tab.fp,window_pid:process.pid,tabs:[...tabs.values()].filter(t=>t.owner===tab.owner).map(tabInfo),downloads:[...downloads.values()].filter(d=>d.owner===tab.owner).slice(-10).map(downloadInfo)};
}
async function identityOverride(tab,sessionId){
 const epoch=tab.crashEpoch||0,debug=tab.wc.debugger,send=async(method,args)=>{requireRenderer(tab,epoch);const result=await debug.sendCommand(method,args,sessionId);requireRenderer(tab,epoch);return result;};
 const version=/Chrome\/([\d.]+)/.exec(tab.fp.user_agent)?.[1];
 const native=await send('Runtime.evaluate',{expression:"navigator.userAgentData?.getHighEntropyValues(['architecture','bitness','model','platformVersion','wow64']).then(v=>JSON.stringify(v))",returnByValue:true,awaitPromise:true});
 const hints=native.result?.value?JSON.parse(native.result.value):{platform:({win32:'Windows',darwin:'macOS',linux:'Linux'})[process.platform]||process.platform,platformVersion:require('node:os').release().split('.').slice(0,3).join('.'),architecture:process.arch.startsWith('arm')?'arm':'x86',bitness:process.arch.includes('64')?'64':'32',model:'',wow64:false};
 const metadata=version&&hints?{platform:hints.platform,platformVersion:hints.platformVersion,architecture:hints.architecture,bitness:hints.bitness,model:hints.model,mobile:false,wow64:!!hints.wow64,brands:[{brand:'Chromium',version:version.split('.')[0]}],fullVersionList:[{brand:'Chromium',version}],fullVersion:version}:undefined;
 await send('Emulation.setUserAgentOverride',{userAgent:tab.fp.user_agent,acceptLanguage:tab.fp.locale,...metadata?{userAgentMetadata:metadata}:{}});
 try{await send('Emulation.setLocaleOverride',{locale:tab.fp.locale});}catch(e){
  if(!String(e.message).includes('Another locale override is already in effect'))throw e;
  const actual=await send('Runtime.evaluate',{expression:'new Intl.DateTimeFormat().resolvedOptions().locale',returnByValue:true,timeout:3000});
  if(actual.result?.value!==new Intl.DateTimeFormat(tab.fp.locale).resolvedOptions().locale)throw e;
 }
 await send('Emulation.setTimezoneOverride',{timezoneId:tab.fp.timezone});
}
async function configureProxy(tab,force=false){
 if(tab.profile==='aieyra-account')return;
 await serial('proxy:'+tab.profile,async()=>{
  if(!isLiveTab(tab))return;
  const identity=identities.read(tab.profile),proxy=identity?.proxy;
  if(!proxy&&!force)return;
  const network=tab.wc.session;
  if(!network.setProxy)throw Error('当前浏览会话不支持代理');
  const previous=socksProxies.get(tab.profile);
  const authenticated=proxy?.startsWith('socks5://')&&(identity.proxy_auth||identity.proxy_auth_encrypted);
  let route;
  if(authenticated){
   if(!identity.proxy_auth||!connectSocks)throw Error('SOCKS5 代理认证不可用，请重新保存认证凭据');
   const {username,password}=identity.proxy_auth;
   if(previous?.proxy===proxy&&previous.username===username&&previous.password===password)return;
   const bridge=await startSocksProxy(identity,connectSocks);
   route={proxy,username,password,bridge};
  }
  try{
   if(!isLiveTab(tab))return;
   await network.setProxy(proxy?{mode:'fixed_servers',proxyRules:route?.bridge.rules||proxy}:{mode:'system'});
   const hasLiveProfileTab=[...tabs.values()].some(t=>t.profile===tab.profile&&isLiveTab(t));
   if(!hasLiveProfileTab){
    if(route)await network.setProxy({mode:'system'}).catch(()=>{});
    return;
   }
   if(route)socksProxies.set(tab.profile,route);
   else socksProxies.delete(tab.profile);
   previous?.bridge.close();
   if(force)await network.closeAllConnections?.();
  }finally{
   if(route&&socksProxies.get(tab.profile)!==route)route.bridge.close();
  }
 });
}
function matchingProxyAuth(profile,auth,profileId){
 if(!auth.isProxy)return null;
 const bridge=socksProxies.get(profileId)?.bridge;
 if(bridge)return auth.host==='127.0.0.1'&&Number(auth.port)===bridge.port?bridge.auth:null;
 if(!profile?.proxy_auth||!/^https?:\/\//.test(profile.proxy))return null;
 const proxy=new URL(profile.proxy),port=Number(proxy.port||(proxy.protocol==='https:'?443:80));
 return proxy.hostname.toLowerCase()===String(auth.host).toLowerCase()&&port===Number(auth.port)?profile.proxy_auth:null;
}
function proxyLogin(event,contents,_request,auth,callback){
 const tab=[...tabs.values()].find(t=>t.wc===contents);
 if(!tab||!auth?.isProxy||tab.profile===ACCOUNT_PROFILE)return;
 let profile;
 try{profile=identities.read(tab.profile);}catch{return;}
 const credentials=matchingProxyAuth(profile,auth,tab.profile);
 if(!credentials)return;
 const credHash=crypto.createHash('sha256').update(String(credentials.username||'')+'\0'+String(credentials.password||'')).digest('hex').slice(0,16);
 const attemptKey=`${tab.id}|${tab.profile}|${String(auth.host||'').toLowerCase()}|${Number(auth.port)||0}|${String(auth.realm||'')}|${credHash}`;
 const now=Date.now(),prev=proxyAuthAttempts.get(attemptKey);
 const count=prev&&now-prev.at<10000?prev.count+1:1;
 if(proxyAuthAttempts.size>=256&&!proxyAuthAttempts.has(attemptKey))proxyAuthAttempts.clear();
 proxyAuthAttempts.set(attemptKey,{count,at:now});
 event.preventDefault();
 if(count>3){callback();return;}
 callback(credentials.username,credentials.password);
}
electron.app.on('login',proxyLogin);
function probeProxy(network,target,profile,bodyType){
 return new Promise((resolve,reject)=>{
  const request=electron.net.request({method:bodyType?'GET':'HEAD',url:target,session:network,redirect:'error',useSessionCookies:false});
  const finish=(error,result)=>{clearTimeout(timer);if(error)reject(error);else resolve(result);};
  const timer=setTimeout(()=>{request.abort();finish(Error('代理检测超时'));},8000);
  if(bodyType){request.setHeader('Accept',bodyType==='drop'?'application/x-ndjson':'application/json');request.setHeader('Cache-Control','no-cache');}
  let tried=false;
  request.on('login',(auth,callback)=>{
   const credentials=!tried&&matchingProxyAuth(profile,auth,profile?.id);
   tried=true;
   if(credentials)callback(credentials.username,credentials.password);else callback();
  });
  request.once('response',response=>{
   response.once('error',finish);
   const status=response.statusCode;
   if(!bodyType||status<200||status>=300){
    response.resume();finish(null,{status});return;
   }
   const chunks=[];let bytes=0;
   response.on('data',chunk=>{
    bytes+=chunk.length;
    const limit=bodyType==='drop'?512*1024:4096;
    if(bytes>limit){request.abort();finish(Error('代理查询响应过大'));return;}
    chunks.push(chunk);
   });
   response.once('end',()=>{
    try{
     const body=Buffer.concat(chunks).toString('utf8');
     if(bodyType==='drop'){finish(null,{status,body});return;}
     const {ip}=JSON.parse(body);
     if(typeof ip!=='string'||!isIP(ip))throw Error('无效的出口 IP');
     finish(null,{status,ip});
    }catch(error){finish(error);}
   });
  });
  request.once('error',finish);
  request.end();
 });
}
async function initialize(tab,blank){
 await configureProxy(tab);
 requireLiveTab(tab);const epoch=tab.crashEpoch||0,wc=tab.wc;if(blank){await wc.loadURL('about:blank');requireRenderer(tab,epoch);tab.bootstrapRequired=false;}requireRenderer(tab,epoch);if(!wc.debugger.isAttached())wc.debugger.attach('1.3');
 if(!tab.debugListener){tab.debugListener=true;wc.debugger.on('message',(_event,method,params,sessionId)=>{
  if(!sessionId&&tab.observation&&method.startsWith('Network.')){
   if(tab.group.active!==tab.id||tab.group.control==='human'||tab.pluginTask!==tab.observation.task)stopTimeline(tab);
   else tab.observation.event(method,params);
   return;
  }
  if(method==='Target.attachedToTarget'&&params.targetInfo.type==='iframe'){
   const targetEpoch=tab.crashEpoch||0;
   tab.targets.set(params.sessionId,params.targetInfo.targetId);
   const ready=Promise.all([wc.debugger.sendCommand('Page.enable',{},params.sessionId),wc.debugger.sendCommand('Page.setInterceptFileChooserDialog',{enabled:tab.group.control!=='human'},params.sessionId),wc.debugger.sendCommand('Target.setAutoAttach',{autoAttach:true,waitForDebuggerOnStart:false,flatten:true},params.sessionId),identityOverride(tab,params.sessionId)]);tab.targetReady.set(params.sessionId,ready);ready.catch(e=>{if(!isLiveTab(tab)||(tab.crashEpoch||0)!==targetEpoch||tab.targetReady.get(params.sessionId)!==ready)return;tab.initializationError=e.message;publish(tab,e.message);});
  }
  if(method==='Target.detachedFromTarget'){tab.targets.delete(params.sessionId);tab.targetReady.delete(params.sessionId);}
  if(method==='Page.frameNavigated'||method==='Page.frameDetached')tab.revision=null;
  if(method==='Page.javascriptDialogOpening'){tab.dialog={...params,sessionId};publish(tab);}
  if(method==='Page.javascriptDialogClosed'){tab.dialog=null;publish(tab);}
  if(method==='Page.fileChooserOpened'){tab.upload={state:'awaiting_files'};publish(tab);}
 });}
 await cdp(tab,'Page.enable');await cdp(tab,'Target.setAutoAttach',{autoAttach:true,waitForDebuggerOnStart:false,flatten:true});
 await cdp(tab,'Page.setInterceptFileChooserDialog',{enabled:tab.group.control!=='human'});
 await identityOverride(tab);
 requireRenderer(tab,epoch);tab.initialized=true;syncViewport(tab);await tab.viewportReady;requireRenderer(tab,epoch);
}
function makeTab(owner,profile,fp,opener,displayMode='display',popupOptions,instance,background=false){
 if(closed)throw Error('Browser host closed');
 assertAccountAccessAllowed(profile);
 let group=instance===undefined?selectInstance(owner,profile,{}):instance;
 const agentPage=profile!==ACCOUNT_PROFILE&&(opener?!!tabs.get(opener)?.agentPage&&group?.control==='agent':control.actor()==='agent');
 if(tabs.size>=MAX_TABS_GLOBAL||(group&&[...tabs.values()].filter(t=>t.group===group).length>=MAX_TABS_PER_GROUP)){
  throw Error('打开的标签页数量已达上限，请先关闭不需要的标签页');
 }
 if(agentPage&&memoryLevel()==='critical')throw Error(pressureMessage());
 if(!group){
  if(mount){group=mount({owner,profile,fp,displayMode});}
  else{
   const win=new BrowserWindow({width:fp.width,height:fp.height+chromeHeight,useContentSize:true,minWidth:480,minHeight:380,show:false,focusable:false,backgroundColor:'#161616',title:language==='en-US'?'Aieyra · Browser':'Aieyra · 浏览器',autoHideMenuBar:true,titleBarStyle:'hidden',titleBarOverlay:{color:'#101319',symbolColor:'#cbd5e1',height:44},webPreferences:{preload:path.join(preloadDir,'browser-shell-preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true}});
   presentation.apply(win,displayMode);win.showInactive();win.setMenu(null);
   group={win,shell:win.webContents,container:win.contentView,ready:win.loadFile(path.join(__dirname,'../ui/browser-shell.html')),dispose(){if(!win.isDestroyed())win.destroy();}};
  }
  // Identity metadata is refreshed when browser chrome is published. The OS
  // status poll must not enumerate and revalidate every saved profile on disk.
  Object.assign(group,{id:newId(),owner,profile,profileLabel:identities.read(profile)?.label||profile,active:null,barOpen:false,chromeHeight:group.embedded?0:chromeHeight,shelfHeight:0,operations:[],operationSequence:0,operationRevision:0});control.initialize(group);
  group.toolbarActivity=createPageActivity(at=>{
   if(!closed&&!group.closed&&group.barOpen&&visible(group)&&!group.shell.isDestroyed())group.shell.send('agent-browser:toolbarActivity',at);
  });
  let boundWindow;
  const guard=new WebContentsView({webPreferences:{preload:path.join(preloadDir,'browser-guard-preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true}});guard.setBackgroundColor('#00000000');group.guard=guard;group.container.addChildView(guard);guard.webContents.setWindowOpenHandler(()=>({action:'deny'}));guard.webContents.on('will-navigate',e=>e.preventDefault());
  const zoom=zoomService.forConfig(interfaceConfig);
  if(!group.embedded)zoom.attach(group.win,{minimum:[400,380],overlay:true,overlayHeight:44,changed:z=>{if(!guard.webContents.isDestroyed())guard.webContents.setZoomFactor(z);layout(group);}});
  zoom.input(guard.webContents,()=>group.win);if(group.embedded)zoom.input(group.shell,()=>group.win);
  group.refreshChrome=error=>{const active=tabs.get(group.active);if(active)publish(active,error);};
  group.relayout=()=>{if(group.shell.isDestroyed())return;const z=group.win.webContents.getZoomFactor();if(group.embedded)group.shell.setZoomFactor(z);guard.webContents.setZoomFactor(z);layout(group);};
  guard.setVisible(false);
  // The separate native icon owns keyboard focus after folding. Route the
  // same browser shortcuts as the active page, leaving Escape to the icon.
  guard.webContents.on('before-mouse-event',(_event,input)=>{if(group.barOpen&&visible(group))group.toolbarActivity.input(input);});
  guard.webContents.on('before-input-event',(event,input)=>{
   if(group.barOpen&&visible(group))group.toolbarActivity.input(input);
   if(input.type!=='keyDown'||input.key==='Escape'||!group.mergedTitlebar||group.switchingControl)return;
   const tab=tabs.get(group.active);
   if(!isLiveTab(tab)||tab.group!==group||tab.dialog||tab.permission||!visible(group)||!guard.webContents.isFocused())return;
   shortcut(tab,event,input);
  });
  guard.webContents.on('did-finish-load',()=>{guard.webContents.setZoomFactor(group.shell.getZoomFactor());group.guardReady=true;group.guardState=null;paintBrowserIcon(group);});
  guard.webContents.loadFile(path.join(__dirname,'../ui/browser-guard.html'),{query:{language}}).catch(()=>{});
  group.shell.setWindowOpenHandler(()=>({action:'deny'}));group.shell.on('will-navigate',e=>e.preventDefault());
  const resize=()=>group.relayout(),refresh=()=>{const tab=tabs.get(group.active);if(tab)publish(tab);};
  const detachListeners=()=>{if(!boundWindow)return;boundWindow.removeListener('resize',resize);for(const event of ['show','hide','minimize','restore'])boundWindow.removeListener(event,refresh);boundWindow.removeListener('closed',close);};
  const close=()=>{for(const t of [...tabs.values()])if(t.group===group)closeTab(t);group.dispose();};
  group.bindWindow=next=>{detachListeners();group.win=boundWindow=next;for(const t of tabs.values())if(t.group===group)t.win=next;next.on('resize',resize);for(const event of ['show','hide','minimize','restore'])next.on(event,refresh);next.once('closed',close);group.relayout();refresh();};
  const dispose=group.dispose;let disposed=false;
  group.dispose=()=>{if(disposed)return;disposed=true;group.closed=true;clearTimeout(group.sampleTimer);clearImmediate(group.passiveUpdate);group.toolbarActivity.dispose();clearTimeout(group.recentTimer);clearTimeout(group.iconTravel);clearTimeout(group.inputTimer);clearTimeout(group.backdropTimer);group.backdropKey='';group.backdropIdentity=null;group.backdropRequest=null;detachListeners();if(!guard.webContents.isDestroyed())guard.webContents.close();dispose();};
  group.bindWindow(group.win);
 }
 const view=new WebContentsView({...popupOptions?.webContents?{webContents:popupOptions.webContents}:{},webPreferences:{...popupOptions?.webPreferences,session:sessionFor(profile),nodeIntegration:false,contextIsolation:true,sandbox:true,webSecurity:true,backgroundThrottling:true,preload:path.join(preloadDir,'browser-page-preload.cjs')}});
 const artifact=artifactOrigins.source(profile);if(artifact)onArtifactPage(view.webContents,artifact.origin);
 group.container.addChildView(view);group.frontView=null;const {width,height}=group.container.getBounds();const inset=group.chromeHeight;view.setBounds({x:0,y:inset,width,height:Math.max(1,height-inset)});
 view.setVisible(false);
 const tab={id:newId(),agentPage,visible:false,owner,profile,fp,opener,group,win:group.win,view,wc:view.webContents,targets:new Map(),targetReady:new Map(),revision:null};tabs.set(tab.id,tab);if(!group.active||!background&&control.actor()!=='agent')group.active=tab.id;profiles.set(profile,fp);
 group.container.addChildView(group.guard);layout(group);
 view.webContents.setWindowOpenHandler(details=>{
  if(profile===ACCOUNT_PROFILE)return {action:'deny'};
  if(tab.agentPage&&group.control==='agent'&&memoryLevel()==='critical'){
   publish(tab,pressureMessage());return {action:'deny'};
  }
  if(tabs.size>=MAX_TABS_GLOBAL||[...tabs.values()].filter(t=>t.group===group).length>=MAX_TABS_PER_GROUP){
   publish(tab,language==='en-US'?'Tab limit reached':'打开的标签页数量已达上限');
   return {action:'deny'};
  }
  try{url(details.url);}
  catch(e){publish(tab,e.message);return {action:'deny'};}
  // Chromium负责导航及opener关系；新标签仍使用同一隔离配置与安全偏好。
  return {action:'allow',createWindow:options=>{const child=makeTab(owner,profile,fp,tab.id,mode(group),options,group);child.ready=new Promise(resolve=>setImmediate(resolve)).then(()=>control.run({actor:'human'},()=>initialize(child,false))).then(()=>group.ready).then(()=>publish(child)).catch(e=>{child.initializationError=e.message;publish(child,e.message);});return child.wc;}};
 });
 const humanInput=(event,input)=>{
  if(mode(group)!=='interactive'||!visible(group))return;
  if(group.active!==tab.id){
   if(!tab.visible||!group.board)return;
   if(input.type==='mouseDown'||input.type==='mouseWheel'||input.type==='keyDown'){
    event.preventDefault();
    if(input.type==='mouseDown'&&!tab.agentInputDepth&&!group.panelOverlay){
     group.selectTile?.();void setControl(group,true);activate(tab);
    }
   }
   return;
  }
  if(tab.agentInputDepth){
   const own=tab.agentEvent;
   if(input.type==='keyDown'&&own?.type==='keyDown'&&own.key===input.key)return;
   if(input.type==='mouseDown'&&own?.type==='mousePressed'&&Math.abs(own.x-input.x)<2&&Math.abs(own.y-input.y)<2)return;
   if(!['keyDown','mouseDown','mouseWheel'].includes(input.type))return;
  }
  if(group.barOpen)group.toolbarActivity.input(input);
  if(!['keyDown','mouseDown','mouseWheel'].includes(input.type))return;
  if(input.type!=='mouseWheel')group.selectTile?.();
  void setControl(group,true);
 };
 view.webContents.on('before-input-event',(event,input)=>{humanInput(event,input);if(group.active===tab.id)shortcut(tab,event,input);});
 view.webContents.on('before-mouse-event',humanInput);
 view.webContents.on('context-menu',(_event,params)=>{if(mode(tab.group)==='interactive')contextMenu(tab,params);});
 // 保留webContents引用：销毁后WebContentsView.webContents已为空，不能再取这个getter。
 view.webContents.on('destroyed',()=>closeTab(tab));
 view.webContents.on('will-navigate',(e,u)=>{try{url(u);}catch{e.preventDefault();}});
 view.webContents.on('will-redirect',(e,u)=>{try{url(u);}catch{e.preventDefault();}if(tab.passwordCandidate&&credentialOrigin(u)!==tab.passwordCandidate.origin)clearPasswordCandidate(tab);});
 view.webContents.on('did-start-navigation',(_e,target,inPlace,isMain)=>{
  if(isMain){
   // Keep only the existing task's observation across a same-origin reload.
   // The frame, site and lease filters still apply to every event.
   const watch=tab.observation;
   if(watch&&(!watch.reloading||!watch.live()||!URL.canParse(target)||new URL(target).origin!==watch.origin))stopTimeline(tab);
   tab.revision=null;if(!inPlace)releasePlugins(tab);
  }
  const candidate=tab.passwordCandidate;
  if(!candidate||!isMain||inPlace)return;
  if(candidate.started||candidate.action!==target||candidate.startBy<Date.now())clearPasswordCandidate(tab);
  else candidate.started=true;
 });
 view.webContents.on('did-navigate',(_e,target,status)=>{
  if(tab.observation){
   if(!URL.canParse(target)||new URL(target).origin!==tab.observation.origin)stopTimeline(tab);
   else tab.observation.reloading=false;
  }
  const candidate=tab.passwordCandidate;
  if(!candidate)return;
  if(!candidate.started||credentialOrigin(target)!==candidate.origin||status<200||status>=400)clearPasswordCandidate(tab);
  else candidate.committed=true;
 });
 view.webContents.on('did-start-navigation',(_e,_u,inPlace,isMain)=>{if(isMain){if(!inPlace){tab.pointerContext=null;tab.lastPointer=null;tab.find=null;tab.faviconRequest?.abort();tab.favicon='';}tab.navigationSequence=(tab.navigationSequence||0)+1;tab.backdropNavigating=true;tab.revision=null;tab.loadError='';tab.error='';if(tab.permission)finishPermission(tab,false);publish(tab);}});
 view.webContents.on('page-favicon-updated',(_event,candidates)=>{
  if(!isLiveTab(tab)||!Array.isArray(candidates))return;
  tab.faviconRequest?.abort();
  const controller=new AbortController();tab.faviconRequest=controller;
  const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(3500)]),sequence=tab.navigationSequence;
  void (async()=>{for(const candidate of candidates.slice(0,4)){
   let image;try{image=await readFavicon(tab,candidate,signal);}catch{if(signal.aborted)return;continue;}
   if(signal.aborted||!isLiveTab(tab)||sequence!==tab.navigationSequence)return;
   if(image){if(tab.favicon!==image){tab.favicon=image;publish(tab);}return;}
  }})();
 });
 view.webContents.on('dom-ready',()=>void updateStatusContrast(tab));
 view.webContents.on('did-change-theme-color',()=>void updateStatusContrast(tab));
 view.webContents.on('did-stop-loading',()=>{tab.backdropNavigating=false;publish(tab);});
 view.webContents.on('did-navigate-in-page',(_e,_u,isMain)=>{if(isMain!==false)tab.backdropNavigating=false;publish(tab);});
 // Coalesce passive notifications across tabs. Any intervening synchronous
 // publish already includes the group's newest navigation and loading data.
 for(const event of ['did-navigate','page-title-updated','did-start-loading'])view.webContents.on(event,()=>{
  if(group.passiveUpdate)return;
  group.passiveUpdate=setImmediate(()=>{
   group.passiveUpdate=null;
   const current=tabs.get(group.active);
   if(isLiveTab(current))publish(current);
  });
 });
 view.webContents.on('did-fail-load',(_e,code,message,failedURL,isMainFrame)=>{if(code===-3||!isMainFrame)return;const sequence=tab.navigationSequence;setTimeout(()=>{if(!tabs.has(tab.id)||tab.wc.isDestroyed()||sequence!==tab.navigationSequence||sequence===tab.stoppedNavigation)return;if(![...downloads.values()].some(d=>d.tabId===tab.id&&Date.now()-Date.parse(d.started)<1500)){tab.loadError=message+' · '+failedURL;publish(tab);}},100);});
 view.webContents.on('render-process-gone',(_e,details)=>{
  const current=tab.wc.getURL();
  tab.crashEpoch=(tab.crashEpoch||0)+1;tab.revision=null;tab.crashed=true;tab.bootstrapRequired=true;
  tab.recoverURL=current&&current!=='about:blank'?current:tab.recoverURL||current||'about:blank';
  tab.initialized=false;tab.viewportKey=null;tab.targets.clear();tab.targetReady.clear();
  tab.dialog=null;tab.passwordFill=null;
  if(tab.promptReply){const respond=tab.promptReply;tab.promptReply=null;respond(null);}
  stopTimeline(tab);releasePlugins(tab);clearPasswordCandidate(tab);clearProjection(tab);
  tab.initializationError='Page renderer '+details.reason;tab.loadError=tab.initializationError;
  if(tab.permission)finishPermission(tab,false);else publish(tab);
 });
 view.webContents.on('found-in-page',(_e,result)=>{
  if(!tab.find||result.requestId!==tab.find.requestId||!isLiveTab(tab))return;
  Object.assign(tab.find,{matches:result.matches,active:result.activeMatchOrdinal});publish(tab);
 });
 return tab;
}
function stopLoading(tab){
 clearPasswordCandidate(tab);
 tab.stoppedNavigation=tab.navigationSequence;
 if(tab.pendingNavigation)tab.pendingNavigation.cancelled=true;
 tab.wc.stop();tab.revision=null;
}
async function navigate(tab,target,options={},timeout=0){
 requireLiveTab(tab);
 control.assert(tab.group);
 const epoch=tab.crashEpoch||0;
 url(target);tab.error='';tab.loadError='';let listener;const debug=tab.wc.debugger,request={cancelled:false};tab.pendingNavigation=request;
 const dialog=new Promise(resolve=>{listener=(_e,method)=>{if(method==='Page.javascriptDialogOpening')resolve();};debug.on('message',listener);});
 let timer;
 const timeoutResult=timeout?new Promise((_,reject)=>{timer=setTimeout(()=>{
  reject(Object.assign(Error('Search navigation timed out'),{code:'browser_search_timeout'}));tab.wc.stop();
 },timeout);}):new Promise(()=>{});
 try{await Promise.race([tab.wc.loadURL(target,options),dialog,timeoutResult]);}catch(e){
  await pause(80);
  if(request.cancelled)throw Object.assign(Error('Navigation stopped'),{code:'browser_navigation_cancelled'});
  if(![...downloads.values()].some(d=>d.tabId===tab.id&&d.url===target&&Date.now()-Date.parse(d.started)<5000))throw e;
 }finally{clearTimeout(timer);if(tab.pendingNavigation===request)tab.pendingNavigation=null;debug.removeListener('message',listener);}
 requireRenderer(tab,epoch);control.assert(tab.group);
 if(tab.recoverURL&&!tab.dialog)tab.recoverURL=tab.wc.getURL()||target;
 publish(tab);const result=tab.dialog?{tab_id:tab.id,dialog:tab.dialog,next:'handle_dialog'}:await snapshot(tab);
 requireRenderer(tab,epoch);control.assert(tab.group);if(!result.dialog)tab.recoverURL=null;return result;
}
function selectInstance(owner,profile,a){
 if(a.new_instance!==undefined&&typeof a.new_instance!=='boolean')throw Error('new_instance must be a boolean');
 if(a.new_instance&&a.group_id)throw Error('Choose group_id or new_instance');
 if(a.group_id){const group=[...tabs.values()].find(t=>t.group.id===a.group_id)?.group;
  if(!group||group.owner!==owner||group.profile!==profile)throw Error('Unknown browser instance for this session');return group;}
 if(a.new_instance)return null;
 const candidates=[...new Set([...tabs.values()].filter(t=>t.owner===owner&&t.profile===profile).map(t=>t.group))];
 if(candidates.length>1)throw Error('Multiple browser instances: choose group_id from tabs or use new_instance:true');
 return candidates[0]||null;
}
async function open(owner,a,searchQuery=''){
 const displayMode=presentation.mode(a.presentation);
 const requested=a.group_id?[...tabs.values()].find(t=>t.group.id===a.group_id)?.group:null;
 if(a.group_id&&(!requested||requested.owner!==owner))throw Error('Unknown browser instance for this session');
 const requestedProfile=a.profile!==undefined?profileId(a.profile):(requested?requested.profile:'default');
 assertAccountAccessAllowed(requestedProfile);
 progress('profile');url(a.url||'about:blank');const identity=identities.ensure({...a,...(requested&&a.profile===undefined?{profile:requested.profile}:{})}),profile=identity.id,fp=identity.fingerprint;
 assertAccountAccessAllowed(profile);
 let existing;
 if(owner==='program/browser'&&profile.startsWith('navi-')&&a[naviTask]){
  // Reuse only the window. Never give Navi the user's personal webContents.
  const choices=[...new Set([...tabs.values()].filter(t=>t.owner===owner&&
   (t.profile===profile||t.profile==='default')).map(t=>t.group))];
  existing=choices.find(g=>g.id===selectedGroup())||choices.find(g=>g.profile===profile)||choices[0];
  const external=existing?.externalAccess?.summary();
  if(external?.enabled||external?.starting)throw Error('Finish external control before using Navi in this window.');
 }else existing=selectInstance(owner,profile,a);
 if(a.reuse===true&&existing){
  const target=url(a.url||'about:blank'),prior=[...tabs.values()].find(t=>t.group===existing&&t.wc.getURL()===target);
  if(prior)return serial(existing.id,async()=>{
   const local=!!artifactOrigins.source(profile);
   control.dispatch(existing,local?'open':'snapshot');
   activate(prior);prior.group.showReference?.();
   // The same local URL can be a new delivery of the file on disk.
   const page=local?await navigate(prior,target):await snapshot(prior);
   return {...page,profile};
  });
 }
 if(existing){
  if(profile.startsWith('navi-')&&a[naviTask]&&!existing.hasNavi)control.assert(existing);
  else control.dispatch(existing,'open');
  if(a.presentation!==undefined)applyPresentation(existing,displayMode);}
 const ses=sessionFor(profile);ses.setUserAgent(fp.user_agent,fp.locale);configureSession(ses);const tab=makeTab(owner,profile,fp,undefined,displayMode,undefined,existing,!!existing);progress('window');
 tab.initialHome=!!a.initialHome&&!existing;
 tab.startPending=!!searchQuery||!!a.url&&a.url!=='about:blank';
 const previous=tab.group.active;
 return serial(tab.group.id,async()=>{
 const operation=beginOperation(tab,{action:'open',url:a.url||'about:blank'});
 const initial=tabs.get(previous);
 // Only the assigned workspace follows a programmatic open. Ordinary
 // manual windows retain their own initial navigation and focus.
 try{await tab.group.ready;requireLiveTab(tab);control.assert(tab.group);
  if(profile.startsWith('navi-')&&a[naviTask]&&tab.group.active===previous){
   if(tab.group.active!==tab.id)activate(tab);
   onInteract(tab.group);
  }
  tab.ready=initialize(tab,true);await tab.ready;progress('navigate');const page=searchQuery?await searchTab(tab,searchQuery):await navigate(tab,a.url||'about:blank');
  if(page.ok===false){closeTab(tab);return page;}
  finishOperation(tab,operation);
  if(profile.startsWith('navi-')&&a[naviTask]&&initial?.initialHome&&initial!==tab&&
   initial.group===tab.group&&initial.profile==='default'&&!initial.permission&&!initial.dialog&&
   isLiveTab(initial)&&tab.group.control==='agent'&&tab.group.active===tab.id&&
   ![...downloads.values()].some(d=>d.tabId===initial.id&&d.state==='progressing')){
   // Retire only the untouched automatic landing page, after success.
   closeTab(initial);
  }
  tab.startPending=false;
  if(!tab.group.active||tab.group.active===tab.id||tab.group.active===previous&&(control.actor()==='human'||owner==='program/browser'))activate(tab);else publish(tab);return {...page,profile,visible:visible(tab.group),presentation:mode(tab.group),bounds:tab.group.embedded?tab.group.container.getBounds():tab.win.getBounds()};
 }catch(e){
  tab.startPending=false;
  finishOperation(tab,operation,e);
  // The user can enter an address as soon as the first shell is visible.
  // Its newer navigation may replace the initial homepage load. The tab was
  // opened, but that cancelled load is never recorded as a successful visit.
  if(control.actor()==='human'&&isLiveTab(tab)&&tab.group.control==='human'&&(e.code==='ERR_ABORTED'||e.errno===-3||e.code==='browser_navigation_cancelled'))return {tab_id:tab.id,profile,navigation_cancelled:true};
  if(control.actor()==='human'&&owner==='program/browser'&&isLiveTab(tab)&&tab.initialized&&a.url&&
     (/^ERR_[A-Z_]+$/.test(e.code)||Number.isInteger(e.errno)&&e.errno<0)&&e.code!=='ERR_ABORTED'){
   tab.loadError=String(e.message);activate(tab);publish(tab);
   return {tab_id:tab.id,group_id:tab.group.id,profile,navigation_error:tab.loadError};
  }
  if(tab.group.control!=='human'&&!String(e.message).includes('cancelled'))closeTab(tab);throw e;
 }
 });
}
async function waitFor(tab,a){
 const timeout=a.timeout_ms??8000;if(!Number.isInteger(timeout)||timeout<0||timeout>12000)throw Error('Invalid wait timeout (0..12000)');
 const kinds=['selector','text','url','name'].filter(k=>a[k]!==undefined);if(kinds.length!==1||typeof a[kinds[0]]!=='string'||!a[kinds[0]]||a[kinds[0]].length>1000)throw Error('Provide exactly one wait condition: selector, text, url, or name (with optional role)');
 if(a.state!==undefined&&!['visible','hidden'].includes(a.state))throw Error('Wait state must be visible or hidden');const until=Date.now()+timeout;
 do{if(tab.dialog)return {tab_id:tab.id,dialog:tab.dialog,next:'handle_dialog'};
  const found=a.name?(await snapshot(tab,{...a,action:'find',limit:1,text_limit:0})).total>0:await evalPage(tab,'('+semantics.condition.toString()+')('+JSON.stringify({...a,includeAlt:!!a[naviTask]})+')',a.frame_id);
  if(found!==(a.state==='hidden'))return {condition_met:true,...await snapshot(tab,a)};
  if(Date.now()>=until)break;await pause(150);
 }while(true);return {condition_met:false,wait_timed_out:true,...await snapshot(tab,a)};
}

function get(owner,id){const tab=tabs.get(id);if(!tab||tab.owner!==owner||tab.win.isDestroyed())throw Error('Unknown tab for this session');assertAccountAccessAllowed(tab.profile);return tab;}
// 把子frame内坐标转换成主视口坐标，同时核对每层frame是否被遮挡。
async function rootPoint(tab,ctx,point){
 let f=ctx,p={...point};while(f.parent_frame_id){
  const parent=ctx.all.get(f.parent_frame_id);if(!parent)throw Error('Frame ancestry unavailable; snapshot again');
  const owner=await cdp(tab,'DOM.getFrameOwner',{frameId:f.frame_id},parent.sessionId);
  const obj=await cdp(tab,'DOM.resolveNode',{backendNodeId:owner.backendNodeId},parent.sessionId);
  try{const result=await cdp(tab,'Runtime.callFunctionOn',{objectId:obj.object.objectId,functionDeclaration:'function(){this.scrollIntoView({block:"center",inline:"center"});const b=this.getBoundingClientRect(),h=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);return {x:b.x+this.clientLeft,y:b.y+this.clientTop,width:this.clientWidth,height:this.clientHeight,scaleX:b.width/this.offsetWidth,scaleY:b.height/this.offsetHeight,visible:h===this};}',returnByValue:true},parent.sessionId);const b=result.result.value;
   if(!b?.visible||Math.abs(b.scaleX-1)>.01||Math.abs(b.scaleY-1)>.01)throw Error('Frame obscured or transformed; inspect before retrying');
   if(p.x<0||p.y<0||p.x>b.width||p.y>b.height)throw Error('Target outside frame viewport');p={x:p.x+b.x,y:p.y+b.y};
  }finally{await cdp(tab,'Runtime.releaseObject',{objectId:obj.object.objectId},parent.sessionId).catch(()=>{});}f=parent;
 }return p;
}
function canonicalUploadPath(p){const r=path.resolve(p);return process.platform==='win32'?r.toLowerCase():r;}
function insideUploadRoot(root,candidate){const rel=path.relative(canonicalUploadPath(root),canonicalUploadPath(candidate));return !rel||(rel!=='..'&&!rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel));}
function validateUploadFile(f){
 if(typeof f!=='string'||!f||/[\x00-\x1f\x7f]/.test(f)||/^[\\/]{2}/.test(f)||!path.isAbsolute(f))throw Error('upload requires files: absolute local paths (maximum 16); [] clears the selection');
 const abs=path.resolve(f);
 for(let cur=abs;;cur=path.dirname(cur)){
  const st=fs.lstatSync(cur);
  if(st.isSymbolicLink())throw Error('Upload does not allow symbolic links');
  if(path.dirname(cur)===cur)break;
 }
 const lst=fs.lstatSync(abs);
 if(!lst.isFile()||lst.isSymbolicLink()||lst.size>64*1024*1024)throw Error('Upload requires regular files up to 64 MiB each');
 const real=fs.realpathSync(abs);
 if(canonicalUploadPath(real)!==canonicalUploadPath(abs))throw Error('Upload does not allow redirected paths');
 const privateRoots=[storage];
 if(typeof interfaceConfig==='string'&&path.isAbsolute(interfaceConfig)){
  const cfgDir=path.dirname(path.resolve(interfaceConfig));
  privateRoots.push(cfgDir);
  if(path.basename(cfgDir).toLowerCase()==='config')privateRoots.push(path.dirname(cfgDir));
  try{
   const cfgStat=fs.statSync(interfaceConfig);
   if(cfgStat.ino&&lst.ino&&cfgStat.dev===lst.dev&&cfgStat.ino===lst.ino)throw Error('Upload cannot read private profile files');
  }catch(err){if(err?.message==='Upload cannot read private profile files')throw err;}
 }
 for(const root of privateRoots){
  if(!root)continue;
  if(insideUploadRoot(root,real))throw Error('Upload cannot read private profile files');
  try{
   const realRoot=fs.realpathSync(root);
   if(insideUploadRoot(realRoot,real))throw Error('Upload cannot read private profile files');
  }catch(err){if(err?.message==='Upload cannot read private profile files')throw err;}
 }
 return real;
}
async function upload(tab,a,ctx,object){
 if(!Array.isArray(a.files)||a.files.length>16||!a.files.every(f=>typeof f==='string'&&path.isAbsolute(f)))throw Error('upload requires files: absolute local paths (maximum 16); [] clears the selection');
 const files=a.files.map(validateUploadFile);
 const meta=await cdp(tab,'Runtime.callFunctionOn',{objectId:object.objectId,functionDeclaration:'function(){return {type:this.type,multiple:this.multiple,directory:this.webkitdirectory};}',returnByValue:true},ctx.sessionId);
 if(meta.result.value.type!=='file'||meta.result.value.directory)throw Error('upload requires a non-directory file input');if(files.length>1&&!meta.result.value.multiple)throw Error('File input does not allow multiple files');
 await cdp(tab,'DOM.setFileInputFiles',{files,objectId:object.objectId},ctx.sessionId);tab.upload={state:'selected',count:files.length};publish(tab);
}
function searchTab(tab,query,engine='auto'){
 return require('./browser-preferences.cjs').searchEngines(query,engine,(target,timeout)=>navigate(tab,target,{},timeout),selector=>waitFor(tab,{selector,timeout_ms:8000}));
}
async function call(owner,a){
 if(!owner)throw Error('Missing session identity');if(a.action==='settings'){const result=a.settings===undefined?preferences.read():preferences.update(a.settings);for(const group of new Set([...tabs.values()].map(t=>t.group))){const tab=tabs.get(group.active);if(tab)publish(tab);}return {settings:result};}if(a.action==='profiles')return {profiles:identities.list()};if(a.action==='profile_create')return {profile:identities.publicProfile(identities.create(a))};if(a.action==='open')return open(owner,a);
 if(a.action==='tabs'){const allowAccount=control.actor()==='human';const visibleTabs=[...tabs.values()].filter(t=>t.owner===owner&&(allowAccount||t.profile!==ACCOUNT_PROFILE));if(a.group_id&&!visibleTabs.some(t=>t.group.id===a.group_id))throw Error('Unknown browser instance for this session');return {tabs:visibleTabs.filter(t=>!a.group_id||t.group.id===a.group_id).map(tabInfo)};}
 if(a.action==='downloads'){const allowAccount=control.actor()==='human';return {downloads:[...downloads.values()].filter(d=>d.owner===owner&&(allowAccount||d.profile!==ACCOUNT_PROFILE)).map(downloadInfo)};}
 if(a.action==='download_cancel'){const d=downloads.get(a.download_id);if(!d||d.owner!==owner||(d.profile===ACCOUNT_PROFILE&&control.actor()!=='human')||(a.tab_id&&d.profile!==get(owner,a.tab_id).profile))throw Error('Unknown download for this session');const target=tabs.get(d.tabId);if(target)control.dispatch(target.group,a.action);if(['progressing','interrupted'].includes(d.state)){if(d.item)d.item.cancel();else{d.state='cancelled';d.finished=new Date().toISOString();saveDownloads();}}if(a.tab_id)publish(get(owner,a.tab_id));return {download:downloadInfo(d)};}
 const tab=get(owner,a.tab_id);
 if(a.action==='presentation') {const value=presentation.mode(a.presentation);applyPresentation(tab.group,value);if(!tab.group.embedded&&value==='display'&&tab.group.control==='human')setControl(tab.group,false);publish(tab);return {tab_id:tab.id,presentation:mode(tab.group),visible:visible(tab.group)};}
 control.dispatch(tab.group,a.action);
 if(a[naviTask]&&a.action!=='activate'){
  // A read directed at another tab should switch the actual work surface
  // before observing it. Never retarget a stale input to another document.
  if(tab.group.active!==tab.id&&['snapshot','find','wait_for','screenshot','navigate'].includes(a.action))activate(tab);
  if(tab.group.active===tab.id)onInteract(tab.group);
 }
 if(a[naviTask]&&['close','back','forward','reload'].includes(a.action))return controlPage(tab,a);
 if(a.action==='close'){closeTab(tab);return {closed:true};}
 // Handback/stop still require a fresh observation. Recreate only the renderer
 // when needed for that observation; the saved page waits for an explicit load.
 const observeRecovery=tab.group.needsSnapshot&&['snapshot','find'].includes(a.action);
 try{await tab.ready;}catch(e){if(!['navigate','reload'].includes(a.action)&&!observeRecovery)throw e;tab.initializationError=e.message;}
 control.assert(tab.group);
 if(tab.crashed){
  if(!['navigate','reload'].includes(a.action)&&!observeRecovery)throw Error(tab.initializationError+'; reload or navigate to recover');
  const epoch=tab.crashEpoch||0;tab.ready=initialize(tab,!observeRecovery||tab.bootstrapRequired);try{await tab.ready;requireRenderer(tab,epoch);}catch(e){tab.ready=Promise.resolve();throw e;}tab.crashed=false;tab.initializationError=null;
 }
 await tab.viewportReady;control.assert(tab.group);if(tab.initializationError){if(a.action==='navigate'||a.action==='reload'){if(!tab.wc.debugger.isAttached()||!tab.initialized)await initialize(tab,false);tab.initializationError=null;}else throw Error(tab.initializationError);}
 if(a.action==='activate'){activate(tab);if(a[naviTask])onInteract(tab.group);await tab.viewportReady;control.assert(tab.group);return tab.dialog?{tab_id:tab.id,dialog:tab.dialog,next:'handle_dialog'}:snapshot(tab,a);}
 if(a.action==='handle_dialog'){
  if(!tab.dialog)throw Error('No pending page dialog');const epoch=tab.crashEpoch||0,pending=tab.dialog;
  if(tab.promptReply){const respond=tab.promptReply;tab.promptReply=null;if(tab.dialog===pending)tab.dialog=null;respond(a.accept===true?String(a.prompt_text||''):null);}
  else{
   try{await cdp(tab,'Page.handleJavaScriptDialog',{accept:a.accept===true,promptText:String(a.prompt_text||'')},pending.sessionId);}
   catch(e){
    if(tab.crashed||!isLiveTab(tab)||/no dialog|not showing|target closed|detached|renderer|session/i.test(String(e?.message||''))){
     if(tab.dialog===pending)tab.dialog=null;
     publish(tab);
    }
    throw e;
   }
   if(tab.dialog===pending)tab.dialog=null;
  }
  publish(tab);
  if(tab.dialog)return {tab_id:tab.id,dialog:tab.dialog,next:'handle_dialog'};
  const result=await snapshot(tab,a);requireRenderer(tab,epoch);control.assert(tab.group);
  if(tab.recoverURL&&result.url&&result.url!=='about:blank'&&!tab.dialog)tab.recoverURL=null;return result;
 }
 if(tab.dialog)return {tab_id:tab.id,dialog:tab.dialog,next:'handle_dialog before further page interaction'};
 if(a[naviTask]&&['network_start','network_status','network_stop'].includes(a.action))return networkAction(tab,a);
 if(a[naviTask]&&a.action==='inspect'){
  taskPage(tab,a);
  const ctx=await frameContext(tab,a.frame_id||tab.snapshotFrame);
  if(ctx.frame_id!==tab.snapshotFrame)throw Error('Use the latest frame');
  const data=await inFrame(tab,ctx,describe,{revision:a.revision,element_id:a.element_id});
  taskPage(tab,a);
  return {tab_id:tab.id,frame_id:ctx.frame_id,revision:a.revision,content_trust:'untrusted_page_data',...data};
 }
 if(a[naviTask]&&a.action==='crop')return localCrop(tab,a);
 if(pluginActions.includes(a.action))return runPlugin(tab,a);
 if(a.action==='clear_site_data'){
  const address=new URL(tab.wc.getURL());
  if(!['https:','http:'].includes(address.protocol)||a.origin!==address.origin||
     !preferences.cookiePolicy(tab.profile).available||a.profile!==undefined&&a.profile!==tab.profile)
   throw Error('当前网站或浏览身份已变化');
  const types=a.data_types??['cookies','cache'];
  if(!Array.isArray(types)||!types.length||types.length>2||types.some(type=>!['cookies','cache'].includes(type)))
   throw Error('仅支持清理网站 Cookie 和 HTTP 缓存');
  const dataTypes=[...new Set(types)];
  await tab.wc.session.clearData({origins:[address.origin],dataTypes,originMatchingMode:'origin-in-all-contexts'});
  if(dataTypes.includes('cookies'))await tab.wc.session.cookies.flushStore();
  return {tab_id:tab.id,profile:tab.profile,origin:address.origin,cleared:dataTypes};
 }
 if(a.action==='reload'){if(tab.recoverURL)return navigate(tab,tab.recoverURL);tab.error='';tab.loadError='';tab.revision=null;tab.wc.reload();publish(tab);return {tab_id:tab.id,next:'wait_for or snapshot after load'};}
 if(a.action==='stop'){stopLoading(tab);publish(tab);return {tab_id:tab.id,stopped:true,next:'snapshot before further page actions'};}
 const isNavi=Boolean(a[naviTask])||tab.profile.startsWith('navi-');
 if(a.action==='navigate'){const target=url(a.url);
  if(isNavi&&!tab.crashed&&!await evalPage(tab,'('+browserActions.mayLeave.toString()+')()'))throw Error('Page has edits. Open another tab.');
  if(onInteract(tab.group))activate(tab);return navigate(tab,target);}
 if(a.action==='search'){
  return searchTab(tab,a.query,a.engine??'auto');
 }
 if(a.action==='back'||a.action==='forward'){tab.error='';tab.loadError='';tab.revision=null;const h=tab.wc.navigationHistory;if(a.action==='back'&&h.canGoBack())h.goBack();else if(a.action==='forward'&&h.canGoForward())h.goForward();else throw Error('No history entry');await pause(250);return snapshot(tab);}
 if(a.action==='snapshot'||a.action==='find')return snapshot(tab,a);if(a.action==='wait_for')return waitFor(tab,a);
 if(a.action==='screenshot'){let image,lastError;for(let attempt=0;attempt<10;attempt++){try{image=await tab.wc.capturePage(undefined,{stayHidden:true,stayAwake:true});if(!image.isEmpty())break;}catch(e){lastError=e;}await pause(100);}if(!image||image.isEmpty())throw Error((lastError?.message||'Page capture unavailable')+'; visible='+tab.visible+'; minimized='+tab.win.isMinimized()+'; bounds='+JSON.stringify(tab.view.getBounds())+'; page_error='+(tab.error||'none'));const folder=path.join(storage,'captures');fs.mkdirSync(folder,{recursive:true});const file=path.join(folder,newId()+'.png');fs.writeFileSync(file,image.toPNG());return {path:file,...image.getSize(),tab_id:tab.id,window_pid:process.pid};}
 if(a.action==='evaluate') {if(typeof a.script!=='string'||a.script.length>20000)throw Error('Invalid page script');return {value:await evalPage(tab,a.script,a.frame_id),content_trust:'untrusted_page_data'};}
 if(!a.revision||a.revision!==tab.revision||(a.frame_id&&a.frame_id!==tab.snapshotFrame))throw Error('stale_snapshot: use the latest result revision and frame_id; perform dependent actions sequentially.');
 const precise=a[naviTask]&&['click','hover','double_click','point','drag','type'].includes(a.action);
 if(!precise&&!['click','fill','select','upload','key','scroll','hover'].includes(a.action))throw Error('Unknown action');
 if(a[naviTask])taskPage(tab,a);
 if(!precise&&a.action==='click'&&onInteract(tab.group))activate(tab);
 if(a.action==='select'&&typeof a.value!=='string'&&!(Array.isArray(a.value)&&a.value.every(v=>typeof v==='string')))throw Error('select requires value:string or value:string[] for a multiple select; use elements[].options[].value');
 if(a.action==='fill'&&(typeof a.value!=='string'||a.value.length>20000))throw Error('fill requires arguments.value as text (maximum 20000 characters)');
 const ctx=await frameContext(tab,a.frame_id||tab.snapshotFrame);let inputSensitive=true;
 if(a[naviTask]&&['fill','select'].includes(a.action))await preciseInput(tab,a,ctx);
 if(precise)await preciseInput(tab,a,ctx);
 else if(a.action==='scroll'){
  const dx=a.delta_x??0,dy=a.delta_y??0;if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.abs(dx)>10000||Math.abs(dy)>10000)throw Error('Invalid scroll delta');
  const id=a.element_id;if(id!==undefined&&!/^\d+$/.test(String(id)))throw Error('Invalid scroll element_id');
  if(a[naviTask]){
   const steps=browserActions.scrollSteps(dx,dy,tab.group.appearance?.reduced);
   let origin,left=0,top=0;
   for(const [x,y] of steps){
    left+=x;top+=y;
    taskPage(tab,a);
    origin=await inFrame(tab,ctx,browserActions.scrollFrame,{id,revision:a.revision,left,top,origin});
    if(!origin)throw Error('Scroll interrupted. Observe the current position.');
   }
  }else await evalContext(tab,`(()=>{const target=${id===undefined?'window':'globalThis.__aieyraValidate('+Number(id)+','+JSON.stringify(a.revision)+')'};target.scrollBy({left:${dx},top:${dy},behavior:'instant'});return true;})()`,ctx);
 }else if(a.action==='key'){
  const spec=navigation.keySpec(a.key);
  if(isNavi){browserActions.safeKey(spec);await inFrame(tab,ctx,browserActions.keyTarget,{});if(a[naviTask])taskPage(tab,a);}
  else await evalContext(tab,'window.focus();true',ctx);
  await cdp(tab,'Input.dispatchKeyEvent',{type:'keyDown',...spec});if(!(spec.modifiers&7)&&(spec.key.length===1||spec.key==='Enter'))await cdp(tab,'Input.dispatchKeyEvent',{type:'char',text:spec.key==='Enter'?'\r':spec.key,...spec});await cdp(tab,'Input.dispatchKeyEvent',{type:'keyUp',...spec});
 }else{
  if(!/^\d+$/.test(String(a.element_id)))throw Error('element_id required');const args={id:Number(a.element_id),revision:a.revision,action:a.action,value:a.value,navi:isNavi};
  const pos=await evalContext(tab,`(()=>{const a=${JSON.stringify(args)};if(globalThis.__aieyraRevision!==a.revision)throw Error('stale_snapshot');const e=globalThis.__aieyraValidate(a.id,a.revision);if(!a.navi)e.scrollIntoView({block:'center',inline:'center'});const b=e.getBoundingClientRect();if(!b.width||!b.height||getComputedStyle(e).visibility==='hidden')throw Error('Element hidden');if(!globalThis.__aieyraHit(e,b.x+b.width/2,b.y+b.height/2))throw Error('Element obscured; inspect page before retrying');if(a.navi&&(e.matches('input[type=password],input[type=file],[autocomplete*=password],[autocomplete=one-time-code],[autocomplete^="cc-"]')||e.control?.type==='file'||/(?:^|[_-])(token|secret|credential|password|otp|api[_-]?key)(?:$|[_-])/i.test(e.name||e.id||'')))throw Error('Sensitive field needs user control');if(a.action==='click'&&e.type==='file')throw Error('Use upload with explicit files instead of opening a system picker');if(a.action==='fill'){if(e.readOnly)throw Error('Input is read only');if(e.tagName==='INPUT'&&['date','time','datetime-local','month','week','color','range'].includes(e.type)){const old=e.value;Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,a.value);if(e.value!==a.value){e.value=old;throw Error('Invalid value for input type '+e.type);}e.dispatchEvent(new Event('input',{bubbles:true,composed:true}));e.dispatchEvent(new Event('change',{bubbles:true,composed:true}));return {structured:true,sensitive:false,x:b.x+b.width/2,y:b.y+b.height/2};}if((!['INPUT','TEXTAREA'].includes(e.tagName)&&!e.isContentEditable)||e.tagName==='INPUT'&&!['text','search','email','url','tel','password','number'].includes(e.type))throw Error('Not a supported text input');e.focus();if(e.isContentEditable){const r=document.createRange();r.selectNodeContents(e);const s=getSelection();s.removeAllRanges();s.addRange(r);}else e.select();}if(a.action==='select'){const values=Array.isArray(a.value)?a.value:[a.value];if(e.tagName!=='SELECT'||!e.multiple&&values.length!==1||values.some(v=>![...e.options].some(o=>o.value===v&&!o.disabled&&!o.closest('optgroup[disabled]'))))throw Error('Invalid or disabled option');for(const o of e.options)o.selected=values.includes(o.value);e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}return {x:b.x+b.width/2,y:b.y+b.height/2,sensitive:e.type==='password'||/password|one-time-code/.test(e.autocomplete||'')||/(?:^|[_-])(token|secret|api[_-]?key|credential)(?:$|[_-])/i.test(e.name||e.id||'')};})()`,ctx);
  inputSensitive=pos.sensitive!==false;
  if(a.action==='click'){await rootPoint(tab,ctx,pos);await evalContext(tab,'new Promise(resolve=>{const timer=setTimeout(()=>resolve(true),120);requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(timer);resolve(true)}));})',ctx);const stable=await evalContext(tab,`(()=>{const e=globalThis.__aieyraValidate(${Number(a.element_id)},${JSON.stringify(a.revision)}),b=e.getBoundingClientRect();if(!b.width||!b.height||getComputedStyle(e).visibility==='hidden'||!globalThis.__aieyraHit(e,b.x+b.width/2,b.y+b.height/2))throw Error('Target moved or obscured; observe again');return {x:b.x+b.width/2,y:b.y+b.height/2};})()`,ctx);const point=await rootPoint(tab,ctx,stable);await cdp(tab,'Input.dispatchMouseEvent',{type:'mouseMoved',...point});await cdp(tab,'Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,...point});await cdp(tab,'Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});}
  else if(a.action==='hover'){const point=await rootPoint(tab,ctx,pos);await cdp(tab,'Input.dispatchMouseEvent',{type:'mouseMoved',...point});}
  else if(a.action==='fill'&&!pos.structured)await cdp(tab,'Input.insertText',{text:a.value});
  else if(a.action==='upload'){const obj=await evalContext(tab,`globalThis.__aieyraElements[${Number(a.element_id)}]`,ctx,false);try{await upload(tab,a,ctx,obj);}finally{await cdp(tab,'Runtime.releaseObject',{objectId:obj.objectId},ctx.sessionId).catch(()=>{});}}
 }
 tab.revision=null;
 let effect;
 if(a[naviTask]&&!tab.dialog){
  try{effect=await inFrame(tab,ctx,browserActions.afterInput,a.element_id??null);}
  catch{control.assert(tab.group);requireLiveTab(tab);effect={painted:false,page_changed:true};}
  if(a.result==='compact'&&!tab.dialog)return {tab_id:tab.id,action:a.action,dispatched:true,verified:false,
   effect,next:'observe again before input',content_trust:'untrusted_page_data'};
 }else if(!tab.dialog)await pause(180);
 if(tab.dialog)return {tab_id:tab.id,dialog:tab.dialog,next:'handle_dialog'};
 // 主frame跨导航后旧ID可能消失；子frame消失明确要求重新检查，而不误投主页面。
 const result=await snapshot(tab,{...(a[naviTask]?{[naviTask]:a[naviTask],action:a.action,result:a.result}:{}),frame_id:ctx.parent_frame_id?ctx.frame_id:undefined});
 if(effect)result.effect=effect;
 return a.action==='fill'?{...result,input_sensitive:inputSensitive,...(!inputSensitive?{input_value:a.value}:{})}:result;
}
function clearPasswordCandidate(tab){
 clearTimeout(tab.passwordCandidate?.timer);
 tab.passwordCandidate=null;
}
function passwordTab(event){
 const tab=[...tabs.values()].find(t=>t.wc===event.sender);
 if(!isLiveTab(tab)||event.senderFrame!==tab.wc.mainFrame||tab.group.active!==tab.id||
    tab.group.control!=='human'||tab.busy||tab.agentInputDepth||
    mode(tab.group)!=='interactive'||!visible(tab.group))return null;
 return tab;
}
listen('agent-browser:password-candidate',(event,value)=>{
 event.returnValue=null;
 const tab=passwordTab(event);
 if(!tab||typeof value?.username!=='string'||value.username.length>320||
    typeof value.action!=='string'||value.action.length>4096||
    typeof value.password!=='string'||!value.password||value.password.length>4096)return;
 const state=passwords.status(tab.profile,event.senderFrame.url);
 if(!state.available||!state.save||!state.origin||credentialOrigin(value.action)!==state.origin)return;
 clearPasswordCandidate(tab);
 tab.passwordCandidate={origin:state.origin,action:value.action,credentials:{username:value.username,password:value.password},
  started:false,committed:false,startBy:Date.now()+1000,timer:setTimeout(()=>clearPasswordCandidate(tab),15000)};
});
listen('agent-browser:password-page',event=>{
 const tab=passwordTab(event),candidate=tab?.passwordCandidate;
 if(!candidate?.committed||credentialOrigin(event.senderFrame.url)!==candidate.origin)return;
 clearPasswordCandidate(tab);
 try{if(passwords.save(tab.profile,candidate.origin,candidate.credentials))publish(tab);}
 catch{publish(tab,language==='en-US'?'Could not save the website password':'无法保存网站密码');}
});
listen('agent-browser:password-fill-complete',(event,value)=>{
 const tab=passwordTab(event), pending=tab?.passwordFill;
 if(pending&&pending.id===value?.id&&pending.frame===event.senderFrame)pending.finish(value.submitted===true);
});
listen('agent-browser:page-prompt',(event,value)=>{
 const tab=[...tabs.values()].find(t=>t.wc===event.sender);
 if(!tab||!event.senderFrame||tab.promptReply||tab.dialog||typeof value?.message!=='string'||typeof value?.defaultPrompt!=='string'){event.returnValue=null;return;}
 let finished=false;const timer=setTimeout(()=>{if(tab.promptReply){tab.promptReply(null);tab.promptReply=null;tab.dialog=null;publish(tab);}},120000);
 tab.promptReply=result=>{if(finished)return;finished=true;clearTimeout(timer);event.returnValue=result;};
 tab.dialog={type:'prompt',message:value.message.slice(0,8000),defaultPrompt:value.defaultPrompt.slice(0,4000)};
 // 同步网页被暂停时CDP没有原生事件，用相同内部信号解除当前工具等待。
 tab.wc.debugger.emit('message',{},'Page.javascriptDialogOpening',tab.dialog);
 publish(tab);
});
function externalGuide(group,action){
 const alive=()=>!closed&&!group.win.isDestroyed()&&[...tabs.values()].some(t=>t.group===group);
 const scope=()=>({group_id:group.id,profile:group.profile,control:group.control,tabs:[...tabs.values()].filter(t=>t.group===group&&!t.wc.isDestroyed()).map(tabInfo)});
 const reply=value=>{if(alive()&&!group.shell.isDestroyed())group.shell.send('agent-browser:access',value);};
 if(action==='access_revoke'){group.externalAccess?.close();group.externalAccess=null;reply({protocol:'aieyra-browser/1',enabled:false,scope:scope()});return;}
 if(action!=='access_enable'){reply(group.externalAccess?.guide()||{protocol:'aieyra-browser/1',enabled:false,scope:scope()});return;}
 if(group.profile===ACCOUNT_PROFILE||[...tabs.values()].some(t=>t.group===group&&t.profile===ACCOUNT_PROFILE)){
  reply({protocol:'aieyra-browser/1',enabled:false,error:'Aieyra 账号窗口不支持外部协作。'});return;
 }
 if([...tabs.values()].some(t=>t.group===group&&t.profile!==group.profile)){
  reply({protocol:'aieyra-browser/1',enabled:false,error:'请使用只含一种浏览器身份的窗口进行外部协作。'});return;
 }
 if(!group.externalAccess||!group.externalAccess.summary().enabled&&!group.externalAccess.summary().starting){
  group.externalAccess?.close();
  group.externalAccess=require('./browser-external-access.cjs').createBrowserExternalAccess({alive,describe:scope,
   onChange:()=>reply(group.externalAccess?.guide()||{enabled:false,scope:scope()}),
   execute:(args,signal)=>{
    if(!alive())throw Error('Browser group closed');
    if(group.profile===ACCOUNT_PROFILE)throw Error('Aieyra 账号窗口不支持外部协作。');
    const tabId=args.tab_id||group.active;
    if(args.action!=='tabs'&&(tabs.get(tabId)?.group!==group||tabs.get(tabId)?.profile===ACCOUNT_PROFILE))throw Error('Unknown tab for this access');
    const arguments_={...args,...(args.action==='tabs'?{}:{tab_id:tabId}),...(args.action==='open'?{profile:group.profile,group_id:group.id}:{})};
    return execute(group.owner,arguments_,signal).then(result=>{
     const scoped={...result};
     if(Array.isArray(scoped.tabs))scoped.tabs=scoped.tabs.filter(t=>t.group_id===group.id);
     if(Array.isArray(scoped.downloads))scoped.downloads=scoped.downloads.filter(d=>tabs.get(d.tab_id)?.group===group);
     return scoped;
    });
   }});
 }
 const access=group.externalAccess;
 void access.start().then(value=>{if(group.externalAccess===access)reply(value);}).catch(error=>reply({enabled:false,error:error.message,scope:scope()}));
}
listen('agent-browser:command',(event,a)=>{
 // Approval is available only from the bound native shell. A model or
 // a web page cannot approve its own candidate or renew a revoked grant.
 if(['plugin_save','plugin_remove','plugin_approve','plugin_disable','source_approve'].includes(a?.action)){
  const t=[...tabs.values()].find(t=>t.group.shell===event.sender&&t.group.active===t.id);
  if(!t||!shellSource(event,t.group)||!visible(t.group)||mode(t.group)!=='interactive'||t.id!==a.tab_id||a.action!=='plugin_remove'&&!pluginState(t))return;
  try{
   if(a.action==='plugin_save'||a.action==='plugin_remove'){
    if(!t.profile.startsWith('navi-')||a.origin!==pluginOrigin(t))return;
    const store=library.forSite(t.profile,a.origin);
    if(a.action==='plugin_save')store.save(t.plugins.exportActive(a.digest),a.digest);
    else store.remove(a.digest);
    libraryRevision++;
   }else if(a.action==='plugin_approve')t.plugins.approve(a.digest,a.id);
   else if(a.action==='source_approve')t.plugins.authorizeSource(a.id);
   else t.plugins.revoke();
   publish(t);
  }catch(error){publish(t,error.message);}
  return;
 }
 if(a?.action==='open_servers'||a?.action==='close_instance'){
  const tab=[...tabs.values()].find(t=>t.group.shell===event.sender);
  if(tab&&shellSource(event,tab.group)&&tab.group.embedded&&visible(tab.group)&&mode(tab.group)==='interactive')
   void Promise.resolve().then(()=>a.action==='open_servers'?tab.group.openServers?.():tab.group.closeInstance?.()).catch(error=>publish(tab,error.message));
  return;
 }
 const source=[...tabs.values()].find(t=>t.group.shell===event.sender);if(!source||!shellSource(event,source.group)||source.group.embedded&&!visible(source.group)||!['overview','settings','clear_browsing_data','password_use','password_clear','proxy_test','proxy_exit','proxy_reputation','profile_update','takeover','release','navigate','search','back','forward','reload','handle_dialog','activate','close','download_cancel','download_reveal','new_tab','new_instance','bookmark_toggle','bookmark_remove','permission_response','placement','stop','dismiss_error','find_in_page','stop_find','profile_select','profile_create','eyra','access_guide','access_enable','access_revoke'].includes(a?.action))return;
 const tab=tabs.get(source.group.active);if(!tab)return;
 if(['access_guide','access_enable','access_revoke'].includes(a.action)){externalGuide(source.group,a.action);return;}
 if(mode(tab.group)!=='interactive')return;
 if(a.action==='overview'){
  if(tab.group.board&&typeof a.focus==='boolean'&&a.tab_id===tab.id){
   tab.group.focusPage=a.focus;publish(tab);
  }
  return;
 }
 if(['proxy_test','proxy_exit','proxy_reputation'].includes(a.action)){
  if(tab.group.proxyTest?.state==='pending')return;
  const readIP=a.action==='proxy_exit',readDrop=a.action==='proxy_reputation',network=tab.wc.session,group=tab.group;
  const knownIP=readDrop&&group.proxyTest?.profile===tab.profile?group.proxyTest.ip:null;
  if(readDrop&&!isIP(knownIP||''))return;
  const wording=(zh,en)=>language==='en-US'?en:zh;
  const result={profile:tab.profile,state:'pending',ip:knownIP,message:readDrop?wording('正在查询出口路由名单','Checking the exit route list'):
   readIP?wording('正在查询出口 IP','Checking exit IP'):wording('正在测试代理','Testing proxy')};
  group.proxyTest=result;publish(tab);
  const report=(state,message,source='',published='')=>{
   const active=tabs.get(group.active);
   if(isLiveTab(active)&&group.proxyTest===result){Object.assign(result,{state,message,source,published});publish(active);}
  };
  void serial('proxy:'+tab.profile,async()=>{
   if(!isLiveTab(tabs.get(group.active))||group.proxyTest!==result)return;
   const profile=identities.read(tab.profile),proxy=profile?.proxy;
   if(!proxy||tab.profile==='aieyra-account'||!electron.net?.request||!network.resolveProxy){
    report('failed',wording('此身份没有可测试的自定义代理','This profile has no custom proxy'));return;
   }
   const homepage=preferences.read().homepage;
   const target=readDrop?dropListURL(knownIP):readIP?'https://api64.ipify.org/?format=json':
    (/^https?:\/\//i.test(homepage)?homepage:'https://www.baidu.com/');
   const expected=new URL(socksProxies.get(tab.profile)?.bridge.rules||proxy);
   const port=expected.port||({ 'http:':'80','https:':'443' })[expected.protocol];
   const route=String(await network.resolveProxy(target)).trim().toLowerCase();
   if(route.includes(';')||!route.endsWith(' '+expected.hostname.toLowerCase()+':'+port))throw Error('Unexpected proxy route');
   if(readDrop){
    const version=isIP(knownIP);
    let cached=proxyDropLists.get(version);
    if(!cached||Date.now()-cached.retrievedAt>=86400000){
     const {status,body}=await probeProxy(network,target,profile,'drop');
     if(status!==200||!body)throw Error('Could not load the exit route list');
     cached={list:readDropList(body,version),retrievedAt:Date.now()};
     proxyDropLists.set(version,cached);
    }
    const listed=cached.list.has(knownIP),published=cached.list.publishedAt.slice(0,10);
    report('passed',wording(listed?'出口路由名单命中':'出口路由名单未列出',listed?'Listed on the exit route list':'Unlisted on the exit route list'),'www.spamhaus.org',published);
    return;
   }
   const {status,ip}=await probeProxy(network,target,profile,readIP?'ip':null);
   if(status<200||status>=300||readIP&&!ip)throw Error('Proxy request failed');
   if(ip)result.ip=ip;
   report('passed',readIP?wording('已查询出口 IP','Exit IP received'):wording('代理连通','Proxy connected'),new URL(target).hostname);
  }).catch(()=>report('failed',readDrop?wording('查询出口路由名单失败','Could not check the exit route list'):
   readIP?wording('查询出口 IP 失败','Could not check the proxy exit IP'):wording('代理测试失败，请检查地址、认证和连接','Proxy test failed. Check the address, credentials, and connection.')));
  return;
 }
 if(a.action==='settings'){
  if(a.clear_cookies&&a.profile&&a.profile!==tab.profile)return;
  void applySettings(tab,a).catch(e=>publish(tab,e.message));
  return;
 }
 if(a.action==='eyra'){tab.group.openEyra?.();return;}
 if(a.action==='dismiss_error'){tab.error='';publish(tab);return;}
 if(a.action==='stop'){if(tab.group.control!=='human')setControl(tab.group,true);stopLoading(tab);publish(tab);return;}
 if(a.action==='bookmark_toggle'&&a.tab_id&&a.tab_id!==tab.id)return;
 if(a.action==='find_in_page'){
  if(a.tab_id&&a.tab_id!==tab.id)return;
  if(typeof a.query==='string'&&a.query.trim()&&a.query.length<=1000){
   if(tab.group.control!=='human')setControl(tab.group,true);
   const fresh=a.next!==true||tab.find?.query!==a.query;
   const requestId=tab.wc.findInPage(a.query,{forward:a.forward!==false,findNext:fresh});
   tab.find={query:a.query,matches:0,active:0,requestId};publish(tab);
  }
  return;
 }
 if(a.action==='stop_find'){
  const target=a.tab_id?tabs.get(a.tab_id):tab;
  if(!target||target.group!==tab.group||!isLiveTab(target))return;
  target.find=null;target.wc.stopFindInPage('clearSelection');publish(tab);return;
 }
 if(a.action==='placement'){void Promise.resolve().then(()=>tab.group.place?.(!tab.group.detached)).then(()=>publish(tab),e=>publish(tab,e.message));return;}
 if(a.action==='takeover'||a.action==='release'){setControl(tab.group,a.action==='takeover');return;}
 if(a.tab_id&&tabs.get(a.tab_id)?.group!==tab.group)return;
 if(a.action==='permission_response'){if(tab.permission?.id===a.request_id)finishPermission(tab,a.accept===true);return;}
 if(a.action==='handle_dialog'&&tab.promptReply){
  // 页面正同步等待prompt结果，先释放它，随后才能发送接管用的CDP命令。
  const respond=tab.promptReply;tab.promptReply=null;tab.dialog=null;respond(a.accept===true?String(a.prompt_text||''):null);setControl(tab.group,true);publish(tab);return;
 }
 const switching=['new_instance','profile_select','profile_create'].includes(a.action);
 if(switching&&tab.group.switchingInstance)return;
 if(switching)tab.group.switchingInstance=true;
 setControl(tab.group,true);
 const group=tab.group;group.humanPending=(group.humanPending||0)+1;group.humanQueue=(group.humanQueue||Promise.resolve()).then(()=>control.run({actor:'human'},async()=>{let operation;try{
  if(!isLiveTab(tab))return;
  await group.controlReady;
  if(!isLiveTab(tab))return;
  if(a.action==='clear_browsing_data'){
   if(a.profile!==tab.profile||!preferences.cookiePolicy(tab.profile).available)throw Error('浏览身份已变化');
   await clearCookies(tab.wc.session);await tab.wc.session.clearCache();
   group.cookieCleared=tab.profile;publish(tab,language==='en-US'?'Cookies and cache cleared':'Cookie 和缓存已清理');return;
  }
  if(a.action==='password_clear'){
   if(tab.id!==group.active||a.profile!==tab.profile||!passwords.status(tab.profile,tab.wc.getURL()).origins?.includes(a.origin))return;
   passwords.clear(tab.profile,a.origin);publish(tab);return;
  }
  if(a.action==='password_use'){
   const frame=tab.wc.mainFrame,origin=credentialOrigin(frame.url);
   if(!origin||a.origin!==origin||tab.id!==group.active||a.profile!==tab.profile){
    publish(tab,language==='en-US'?'The active login page has changed':'当前登录页面已变化');return;
   }
   const credential=passwords.get(tab.profile,origin);
   if(!credential){publish(tab,language==='en-US'?'Could not read the saved password':'无法读取已保存的密码');return;}
   const submitted=await new Promise(resolve=>{
    const id=newId(),finish=result=>{clearTimeout(timer);tab.passwordFill=null;resolve(result);};
    const timer=setTimeout(()=>finish(false),1000);
    tab.passwordFill={id,frame,finish};
    try{frame.send('agent-browser:password-fill',{id,origin,...credential});}catch{finish(false);}
   });
   if(!submitted&&isLiveTab(tab))publish(tab,language==='en-US'?'No supported sign-in form is available':'当前页面没有可用的登录表单');
   return;
  }
  if(a.action==='profile_update'){
   if(a.profile!==tab.profile)throw Error('当前浏览身份已切换');
   identities.update(tab.profile,a);
   for(const key of [...proxyAuthAttempts.keys()])if(key.includes('|'+tab.profile+'|'))proxyAuthAttempts.delete(key);
   const targets=[...tabs.values()].filter(t=>t.profile===tab.profile);
   for(const target of targets)target.group.proxyTest=null;
   for(const target of new Map(targets.map(t=>[t.wc.session,t])).values())await configureProxy(target,true);
   for(const target of targets)if(target.group.active===target.id)publish(target);
   return;
  }
  if(a.action==='bookmark_toggle'||a.action==='bookmark_remove'){if(!bookmarks)throw Error(bookmarkError);if(a.action==='bookmark_toggle')bookmarks.toggle(tab.profile,tab.wc.getURL(),tab.wc.getTitle());else bookmarks.remove(tab.profile,a.bookmark_id);publish(tab);return;}
  if(a.action==='download_reveal'){const d=downloads.get(a.download_id);const safePath=d?safeDownloadPath(d.id,d.path,{mustExist:true}):null;if(!d||d.owner!==tab.owner||d.profile!==tab.profile||d.state!=='completed'||!safePath)throw Error('Downloaded file is unavailable');shell.showItemInFolder(safePath);return;}
  if(switching){
   let target;
   const resolveTarget=async()=>{
    if(a.action==='new_instance'){
     const result=await user(tab.owner,{action:'open',profile:tab.profile,new_instance:true});target=tabs.get(result.tab_id);
    }else{
     const identity=a.action==='profile_create'?identities.create(a):identities.ensure({profile:a.profile});
     target=[...tabs.values()].find(t=>t.owner===tab.owner&&t.profile===identity.id);
     if(target){const active=tabs.get(target.group.active);if(active?.profile===identity.id)target=active;await setControl(target.group,true);}
     else{const result=await user(tab.owner,{action:'open',profile:identity.id});target=tabs.get(result.tab_id);}
    }
    if(!isLiveTab(tab)||!isLiveTab(target))throw Error('浏览器实例已变化，请重试');
    return target.group;
   };
   // The host drains the originating Agent before creating a profile or window.
   if(group.selectGroup)await group.selectGroup(resolveTarget);else await resolveTarget();
   if(isLiveTab(target))activate(target);
   return;
  }
  if(a.action==='close'){
   const target=get(tab.owner,a.tab_id||tab.id);
   if(target.group!==group)return;
   if(tab.owner==='program/browser'&&![...tabs.values()].some(t=>t.group===group&&t!==target)){
    control.dispatch(group,'close');
    const replacement=makeTab(target.owner,target.profile,target.fp,undefined,mode(group),undefined,group,true);
    replacement.startPending=true;closeTab(target);
    try{replacement.ready=initialize(replacement,true);await replacement.ready;await navigate(replacement,newTabAddress());}
    catch(error){if(isLiveTab(replacement))publish(replacement,error.message);}
    finally{if(isLiveTab(replacement)){replacement.startPending=false;publish(replacement);}}
    return;
   }
  }
  if(a.action==='new_tab'){
   const child=makeTab(tab.owner,tab.profile,tab.fp,undefined,mode(tab.group),undefined,tab.group,true);
   try{child.ready=initialize(child,true);await child.ready;if(!isLiveTab(child))return;
    await navigate(child,newTabAddress());
   }finally{if(isLiveTab(child)&&group.active===tab.id)activate(child);}
   return;
  }
  operation=beginOperation(tab,a,'human');const result=await call(tab.owner,{...a,tab_id:a.tab_id||tab.id});finishOperation(tab,operation);
  if(a.action==='search'&&result.ok===false)publish(tab,language==='en-US'?'Search engines could not be reached':'无法连接所用搜索引擎');
 }catch(e){
  finishOperation(tab,operation,e);
  // Chromium also rejects loadURL when navigation is stopped or replaced.
  // Match did-fail-load: keep the failed operation, without a stale error banner.
  publish(tab,e.code==='ERR_ABORTED'||e.errno===-3||e.code==='browser_navigation_cancelled'||e.code==='browser_operation_cancelled'?'':e.message);
 }finally{if(switching)group.switchingInstance=false;group.humanPending--;if(!group.humanPending&&group.releasePending&&!closed&&!group.closed&&isLiveTab(tabs.get(group.active)))setControl(group,false);}}));
});
listen('agent-browser:takeover',event=>{const tab=[...tabs.values()].find(t=>t.group.guard?.webContents===event.sender);if(tab&&mode(tab.group)==='interactive'&&(!tab.group.embedded||visible(tab.group))&&event.senderFrame===event.sender.mainFrame)setControl(tab.group,true);});
listen('agent-browser:programIcon',event=>{
 const group=[...tabs.values()].find(t=>t.group.guard?.webContents===event.sender)?.group;
 if(!group?.mergedTitlebar||!visible(group)||event.senderFrame!==event.sender.mainFrame||group.switchingControl)return;
 const active=tabs.get(group.active);if(!active||active.dialog||active.permission)return;
 group.selectTile?.();group.shell.send('agent-browser:titlebar',{action:'toggle-bar',group_id:group.id});
});
listen('agent-browser:focusIcon',event=>{
 const group=[...tabs.values()].find(t=>t.group.shell===event.sender)?.group;
 if(group?.mergedTitlebar&&visible(group)&&shellSource(event,group)&&!group.panelOverlay){
  group.guard.webContents.focus();group.guard.webContents.send('agent-browser:focusIcon');
 }
});
listen('agent-browser:backdrop-painted',(event,identity)=>{
 const source=[...tabs.values()].find(t=>t.group.shell===event.sender);
 if(isLiveTab(source)&&shellSource(event,source.group))finishBackdrop(source.group,identity);
});
listen('agent-browser:layout',(event,value)=>{
 const source=[...tabs.values()].find(t=>t.group.shell===event.sender);
 if(!isLiveTab(source)||!shellSource(event,source.group)||!Number.isFinite(value?.top)||!Number.isFinite(value?.bottom))return;
 const group=source.group,tab=tabs.get(group.active)||source;
 if(typeof value.barOpen==='boolean')group.barOpen=value.barOpen;
 group.barMoving=!!group.mergedTitlebar&&value.barMoving===true&&(group.barOpen||value.top>0);
 group.chromeHeight=Math.max(group.embedded||group.mergedTitlebar?0:6,Math.min(300,Math.ceil(value.top)));
 group.shelfHeight=Math.max(0,Math.min(180,Math.ceil(value.bottom)));
 group.panelWidth=Number.isFinite(value.right)?Math.max(0,Math.min(400,Math.ceil(value.right))):0;
 const overlay=value.overlay===true,page=value.page===true,changedOverlay=group.panelOverlay!==overlay||group.settingsPage!==page;
 group.panelOverlay=overlay;group.settingsPage=page;layout(group);group.presence?.refresh();if(changedOverlay)publish(tab);
});

// A program tab owner can have human and Navi windows. Only expose the
// assigned partition. Check before acquiring control or registering aborts.
const pluginActions=['plugin_list','plugin_load','plugin_create','plugin_test','plugin_read','plugin_discard','plugin_trial','plugin_run','plugin_rollback','plugin_status','plugin_disable',
 'plugin_wait','source_wait','source_read','source_patch','source_test','source_diff','source_preview','source_undo','source_release'];
const naviTask=Symbol('authenticated browser task');
const browserActions=require('./browser-actions.cjs');
function markRecent(group,item){
 if(group.closed||group.operations.at(-1)!==item)return;
 clearTimeout(group.recentTimer);
 group.recentTimer=setTimeout(()=>{
  group.recentTimer=null;
  const active=tabs.get(group.active);
  if(active&&!group.closed)publish(active);
 },1400);
 group.recentTimer.unref?.();
}
// Only send bounded, translated verbs and outcomes to chrome. Even a failed
// command can carry user text or a URL, so never forward its arguments.
function activityFor(group,history=false){
 if(!group.profile?.startsWith('navi-'))return null;
 const op=group.operations.at(-1),human=group.control==='human',en=language==='en-US';
 const busy=!human&&op?.actor==='agent'&&(op.state==='running'||!!group.recentTimer);
 const owner=human?'human':busy?'agent':'idle';
 const label=human?handoffLabel(group.handoffReason):busy?
  (op.state==='failed'?(en?'Paused':'已暂停'):actionLabel(op.action)):(en?'Together':'协作中');
 const steps=history?group.operations.filter(i=>i.actor==='agent').slice(-8).reverse().map(i=>
  ({label:actionLabel(i.action),state:i.state,sequence:i.sequence})):undefined;
 return {label,owner,steps};
}
const handoffLabels={login:['请登录','Sign in'],signup:['请注册','Sign up'],verification:['请完成验证','Verify'],payment:['请确认支付','Payment'],confirmation:['请确认','Confirm'],files:['请选择文件','Select file'],choice:['请你选择','Choose']};
const handoffLabel=reason=>(handoffLabels[reason]||['你在操作','Your turn'])[language==='en-US'?1:0];
const actionLabels={click:'点击',point:'定点点击',double_click:'双击',drag:'拖动',hover:'悬停',type:'输入',fill:'填写',select:'选择',key:'按键',scroll:'滚动',
 open:'打开网页',activate:'切换标签',navigate:'跳转',wait_for:'等待页面',snapshot:'读取页面',find:'查找',inspect:'检查布局',crop:'局部截图',screenshot:'截图',
 network_start:'观察请求',network_stop:'结束观察',network_status:'查看请求',reload:'刷新',back:'后退',forward:'前进',close:'关闭标签'};
const actionLabel=name=>language==='en-US'?name.replaceAll('_',' '):actionLabels[name]||(name.startsWith('plugin_')?'插件操作':name.startsWith('source_')?'预览修改':'查看页面');
const {createTimeline,describe}=require('./browser-observation.cjs');
function inFrame(tab,ctx,fn,args){
 return evalContext(tab,'('+fn.toString()+')('+JSON.stringify(args)+')',ctx);
}
function stopTimeline(tab){
 const view=tab.observation;
 if(!view)return;
 clearTimeout(tab.timelineTimeout);view.stop();tab.observation=null;
 if(!tab.wc.isDestroyed()&&tab.wc.debugger.isAttached())
  void tab.wc.debugger.sendCommand('Network.disable').catch(()=>{});
}
async function networkAction(tab,a){
 const task=a[naviTask],origin=pluginOrigin(tab);
 if(!task||tab.pluginTask!==task||tab.group.active!==tab.id)throw Error('Observation requires active task and tab');
 if(a.action==='network_start'){
  if(tab.permission||tab.dialog||tab.revision!==a.revision||!a.revision||tab.mainSnapshotFrame!==tab.snapshotFrame)
   throw Error('Take a main-page snapshot first');
  stopTimeline(tab);
  const view=createTimeline({task,origin,frame:tab.snapshotFrame});
  tab.observation=view;
  try{
   await cdp(tab,'Network.enable',{});
   control.assert(tab.group);
   if(tab.observation!==view||tab.revision!==a.revision)throw Error('Page changed during observation');
   tab.timelineTimeout=setTimeout(()=>{if(tab.observation===view)stopTimeline(tab);},60000);
   tab.timelineTimeout.unref?.();
  }catch(e){if(tab.observation===view)stopTimeline(tab);throw e;}
 }
 const view=tab.observation;
 if(!view||!view.live()||view.task!==task||view.origin!==origin){
  stopTimeline(tab);return {tab_id:tab.id,active:false,history:'unavailable',events:[]};
 }
 const result=view.read(a.offset,a.limit,a.filter);
 if(a.action==='network_stop'){stopTimeline(tab);result.active=false;}
 return {tab_id:tab.id,...result};
}
function taskPage(tab,a){
 // Taking control also invalidates the snapshot. Preserve the stronger stop
 // signal so the agent waits instead of retrying with another observation.
 control.assert(tab.group);
 if(!a[naviTask]||tab.pluginTask!==a[naviTask]||!tab.revision||tab.revision!==a.revision||tab.group.active!==tab.id||tab.permission||tab.dialog)
  throw Error('stale_snapshot: use active page and latest revision');
}
async function controlPage(tab,a){
 taskPage(tab,a);
 if(tab.mainSnapshotFrame!==tab.snapshotFrame)throw Error('Take a main-page snapshot first');
 if(tab.crashed)throw Error('Renderer closed');
 const ctx=await frameContext(tab);
 if(!await inFrame(tab,ctx,browserActions.mayLeave,{}))throw Error('Page contains edits. Keep it open for the user.');
 taskPage(tab,a);
 if(a.action==='close'&&[...downloads.values()].some(d=>d.tabId===tab.id&&d.state==='progressing'))
  throw Error('Download in progress');
 if(a.action==='close'){closeTab(tab);return {tab_id:tab.id,closed:true};}
 const h=tab.wc.navigationHistory;
 if(a.action==='back'&&!h.canGoBack()||a.action==='forward'&&!h.canGoForward())throw Error('No history entry');
 tab.revision=null;tab.error='';tab.loadError='';
 if(a.action==='reload'&&tab.observation?.live()&&tab.observation.task===a[naviTask]&&tab.observation.origin===pluginOrigin(tab))tab.observation.reloading=true;
 else stopTimeline(tab);
 releasePlugins(tab);
 if(a.action==='reload')tab.wc.reload();
 else if(a.action==='back')h.goBack();else h.goForward();
 publish(tab);return {tab_id:tab.id,dispatched:true,verified:false,next:'wait_for or snapshot to check the new page'};
}
const {mountPointer}=require('../ui/browser-presence.js');
function clearProjection(tab){
 const ctx=tab.pointerContext;tab.pointerContext=null;tab.lastPointer=null;
 if(!ctx||tab.wc.isDestroyed()||!tab.wc.debugger.isAttached())return;
 // Cleanup is host-owned even after the input lease is revoked.
 void tab.wc.debugger.sendCommand('Runtime.evaluate',{contextId:ctx.contextId,
  expression:'globalThis.__aieyraPointer?.remove()',timeout:180}).catch(()=>{});
}
async function projectPointer(tab,a,ctx,source){
 const main=ctx.parent_frame_id?await frameContext(tab):ctx;
 taskPage(tab,a);
 tab.pointerContext=main;
 const viewport=await inFrame(tab,main,mountPointer,{label:actionLabel(a.action),reduced:!!tab.group.appearance?.reduced});
 taskPage(tab,a);
 if(!viewport?.width)throw Error('Page changed before pointer projection');
 const {width,height}=viewport,clamp=(v,size)=>Math.max(0,Math.min(v,size-1));
 const last=tab.lastPointer||{x:width*.48,y:height*.55};
 const start=viewport.still?source:{x:clamp(last.x,width),y:clamp(last.y,height)};
 return {start,send:async event=>{
  const {x,y,type,buttons}=event;
  taskPage(tab,a);
  const shown=await evalContext(tab,'globalThis.__aieyraPointer?.show(...'+JSON.stringify([x,y,type,buttons])+')',main);
  taskPage(tab,a);
  if(shown!==true)throw Error('Pointer no longer visible. Inspect the page again.');
  tab.lastPointer={x,y};
  await cdp(tab,'Input.dispatchMouseEvent',event);
 }};
}
async function preciseInput(tab,a,ctx){
 taskPage(tab,a);
 if(!/^\d+$/.test(a.element_id))throw Error('element_id required');
 const speed=a.action;
 for(const k of ['x','y','to_x','to_y','start','end'])if(a[k]!==undefined&&(!Number.isSafeInteger(a[k])||a[k]<0))throw Error('Invalid '+k);
 if((a.x===undefined)!==(a.y===undefined)||(a.to_x===undefined)!==(a.to_y===undefined))throw Error('Coordinates must be paired');
 const point=(id,x,y,extra)=>inFrame(tab,ctx,browserActions.targetPoint,{element_id:id,x,y,drag:speed==='drag',revision:a.revision,...extra});
 if(speed==='drag'&&!/^\d+$/.test(a.target_id))throw Error('target_id required');
 let dropPoint;
 const measure=async()=>{
  const source=await rootPoint(tab,ctx,await point(a.element_id,a.x,a.y,{reveal:true}));
  dropPoint=speed==='drag'?await point(a.target_id,a.to_x,a.to_y,{}):null;
  const dest=dropPoint?await rootPoint(tab,ctx,dropPoint):null;
  return {source,dest};
 };
 let {source,dest}=await measure();
 const group=tab.group;
 if(group.mergedTitlebar){
  const zoom=group.shell.getZoomFactor();
  // A native floating badge sits outside the DOM. If it would cover either
  // end of the gesture, dock it and remeasure the real, resized viewport.
  const covered=!group.board&&!group.barOpen&&[source,dest].some(p=>p&&p.x<=234*zoom&&p.y<=68*zoom);
  if(covered||group.barMoving||group.iconTravel){
   if(covered)group.shell.send('agent-browser:titlebar',{action:'reveal-target',group_id:group.id});
   const deadline=Date.now()+1200;
   while((covered&&!group.barOpen)||group.barMoving||group.iconTravel){
    taskPage(tab,a);
    if(Date.now()>=deadline)throw Error('Toolbar still moving. Inspect before retrying.');
    await pause(16);
   }
   await tab.viewportReady;taskPage(tab,a);
   ({source,dest}=await measure());
  }
 }
 if(['type','fill','select'].includes(speed)){
  if(speed==='type'&&(typeof a.value!=='string'||!a.value||a.value.length>8192||(a.start===undefined)!==(a.end===undefined)||a.end<a.start))
   throw Error('Invalid text or selection');
  await browserActions.pointer('hover',source,null,{...await projectPointer(tab,a,ctx,source),guard:()=>taskPage(tab,a),delay:pause});
  taskPage(tab,a);
  if(speed!=='type')return;
  await point(a.element_id,a.x,a.y,{type:true,start:a.start,end:a.end});
  taskPage(tab,a);
  await cdp(tab,'Input.insertText',{text:a.value});return;
 }
 const epoch=tab.crashEpoch||0,sequence=tab.navigationSequence;
 const verify=async()=>{
  taskPage(tab,a);
  const next=await rootPoint(tab,ctx,await point(a.element_id,a.x,a.y,{}));
  if(Math.hypot(next.x-source.x,next.y-source.y)>1)throw Error('Target moved after hover');
  if(dest){
   dropPoint=await point(a.target_id,a.to_x,a.to_y,{});
   const hit=await rootPoint(tab,ctx,dropPoint);
   if(Math.hypot(hit.x-dest.x,hit.y-dest.y)>1)throw Error('Drop target moved after hover');
  }
 };
 await browserActions.pointer(speed,source,dest,{
  guard:()=>taskPage(tab,a),delay:pause,verify,
  prepareDrop:()=>inFrame(tab,ctx,browserActions.preventDragClick,dropPoint),
  ...await projectPointer(tab,a,ctx,source),
  release:async()=>{
   // Cancel the synthetic press outside the page, never click a new document.
   if(!isLiveTab(tab)||(tab.crashEpoch||0)!==epoch||sequence!==tab.navigationSequence)return;
   await tab.wc.debugger.sendCommand('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',buttons:0,clickCount:0,x:-1,y:-1}).catch(()=>{});
  }
 });
}
async function localCrop(tab,a){
 taskPage(tab,a);
 if(tab.snapshotFrame!==tab.mainSnapshotFrame||!/^\d+$/.test(a.element_id))throw Error('Visible main-page target required');
 const ctx=await frameContext(tab);
 const region=()=>inFrame(tab,ctx,browserActions.targetPoint,{crop:true,element_id:a.element_id,revision:a.revision});
 const box=await region();taskPage(tab,a);
 if(box.width*box.height>1400000)throw Error('Choose a smaller area');
 const image=await tab.wc.capturePage(box,{stayHidden:true,stayAwake:true});taskPage(tab,a);
 if(image.isEmpty()||JSON.stringify(box)!==JSON.stringify(await region()))throw Error('Capture changed or empty');
 taskPage(tab,a);
 const folder=path.join(storage,'captures');fs.mkdirSync(folder,{recursive:true});
 const file=path.join(folder,newId()+'.png');fs.writeFileSync(file,image.toPNG(),{flag:'wx'});
 return {tab_id:tab.id,revision:a.revision,region:box,path:file,...image.getSize(),local_only:true};
}
function releasePlugins(tab){
 clearTimeout(tab.pluginExpiry);tab.plugins?.revoke();tab.plugins=null;
}
function pluginOrigin(tab){try{return new URL(tab.wc.getURL()).origin;}catch{return '';}}
function savedPlugins(tab){
 const origin=pluginOrigin(tab);
 if(!tab.profile.startsWith('navi-')||!/^https?:\/\//.test(origin))return null;
 const cached=tab.library;
 if(cached?.origin===origin&&cached.revision===libraryRevision)return cached;
 let items=[],unavailable=false;
 try{items=library.forSite(tab.profile,origin).list();}catch{unavailable=true;}
 return tab.library={origin,revision:libraryRevision,items,unavailable};
}
function pluginState(tab){
 const ws=tab.plugins;
 if(!ws)return null;
 if(!ws.matches(tab.pluginTask,pluginOrigin(tab),tab.navigationSequence||0)){
  releasePlugins(tab);return null;
 }
 return {...ws.status(),approval_request:ws.approvalRequest()};
}
async function runPlugin(tab,a){
 const task=a[naviTask],origin=pluginOrigin(tab),documentId=tab.navigationSequence||0;
 if(!task||task!==tab.pluginTask||!a.revision||tab.revision!==a.revision||tab.snapshotFrame!==tab.mainSnapshotFrame)
  throw Error('navi_plugin: take a fresh main-page snapshot');
 if(tab.group.active!==tab.id||tab.permission||tab.dialog||!/^https?:\/\//.test(origin))throw Error('navi_plugin: page unavailable');
 const assertCurrent=()=>{
  control.assert(tab.group);
  if(!isLiveTab(tab)||tab.plugins!==ws||tab.pluginTask!==task||tab.revision!==a.revision||tab.group.active!==tab.id||
     tab.permission||tab.dialog||tab.crashed||!ws.matches(task,pluginOrigin(tab),tab.navigationSequence||0))
   throw Error('navi_plugin: context changed');
 };
 pluginState(tab);
 if(!tab.plugins){
  tab.plugins=createPluginWorkspace({task,origin,documentId});
  tab.pluginExpiry=setTimeout(()=>{
   releasePlugins(tab);
   if(isLiveTab(tab))publish(tab);
  },Math.max(0,tab.plugins.status().expires-Date.now()));
  tab.pluginExpiry.unref?.();
 }
 const ws=tab.plugins;
 let ctx;
 let op=a.action,value=a.value;
 if(op==='plugin_load'||op==='plugin_list'){
  assertCurrent();
  if(ws.status().revoked)throw Error('navi_plugin: revoked_or_expired');
  const store=library.forSite(tab.profile,origin);
  if(op==='plugin_list'){
   tab.library=null;return {tab_id:tab.id,origin,items:store.list(),approval_required:true};
  }
  // Loading goes through draft creation. Neither a prior trial nor a saved
  // declaration can stand in for a new local test and human approval.
  op='plugin_create';value=store.load(value);
 }
 const result=await ws.execute(op,value,async(code,step)=>{
  ctx??=await frameContext(tab);
  assertCurrent();
  if(ctx.frame_id!==tab.snapshotFrame)throw Error('navi_plugin: stale main frame');
  const input={...step,origin,revision:a.revision,table:code.table,columns:code.columns};
  return evalContext(tab,'('+tableStep.toString()+')('+JSON.stringify(input)+')',ctx);
 },assertCurrent);
 assertCurrent();
 if(result.development)delete result.development.id;
 return {tab_id:tab.id,source_revision:a.revision,content_trust:'untrusted_page_data',...result};
}
const naviActions=new Set(['handoff','navigate','screenshot','snapshot','find','wait_for','click','fill','select','scroll','key','inspect','crop','activate','close','back','forward','reload','stop',
 'type','point','double_click','drag','hover','network_start','network_status','network_stop',...pluginActions]);
async function executeNavi(owner,args,signal,browserTask){
 const denied={ok:false,error:'This page or action is outside the assigned Navi workspace'};
 if(!owner||!args||['profile','group_id','new_instance','presentation','proxy','owner'].some(k=>Object.hasOwn(args,k)))return denied;
 const profile='navi-'+crypto.createHash('sha256').update(owner).digest('hex').slice(0,24);
 if(signal?.aborted&&args.action!=='tabs')throw Error('Browser operation cancelled before dispatch');
 if(closed||signal?.aborted||browserTask!==undefined&&(typeof browserTask!=='string'||browserTask.length>320))return denied;
 // A later authenticated task can start with tabs or open instead of visiting
 // the previous document. End the old task's preview on that first call.
 if(browserTask)for(const t of tabs.values()){
  if(t.owner!==owner||t.profile!==profile||!t.pluginTask||t.pluginTask===browserTask)continue;
  stopTimeline(t);releasePlugins(t);t.pluginTask=null;t.mainSnapshotFrame=null;t.revision=null;
  if(isLiveTab(t))publish(t);
 }
 const publicTab=({fingerprint,dialog,...info})=>({...info,dialog:dialog?{type:dialog.type,needs_user:true}:null});
 async function scoped(action){
  const result=await execute(owner,{...action,[naviTask]:browserTask},signal);
  if(result.tabs)result.tabs=result.tabs.filter(t=>t.profile===profile).map(publicTab);
  if(result.dialog){result.dialog={type:result.dialog.type,needs_user:true};result.next='Ask the user to review the page dialog';}
  if(action.action==='open'&&result.ok&&browserTask){
   const opened=tabs.get(result.tab_id);
   if(opened?.owner===owner&&opened.profile===profile){opened.pluginTask=browserTask;onInteract(opened.group);}
  }
  delete result.downloads;delete result.fingerprint;delete result.window_pid;
  return result;
 }
 if(args.action==='tabs'){
  if(closed||signal?.aborted)return {ok:false,error:'Browser request unavailable'};
  return {ok:true,tabs:[...tabs.values()].filter(t=>t.owner===owner&&t.profile===profile).map(tabInfo).map(publicTab)};
 }
 if(args.action==='open'){
  if(!args.url||args.tab_id||args.disposition!==undefined&&!['reuse','new_tab'].includes(args.disposition))return denied;
  if(browserTask&&owner==='program/browser'&&args.disposition!=='new_tab'){
   const chosen=selectedGroup();
   const available=[...tabs.values()].filter(t=>t.owner===owner&&t.profile===profile&&isLiveTab(t)&&(!chosen||t.group.id===chosen));
   const current=available.find(t=>t.group.active===t.id);
   const match=available.find(t=>t.wc.getURL()===args.url);
   const target=match||current;
   if(target){
    if(target.dialog||target.permission)return {ok:false,error:'Pending dialog needs the user'};
    if(target.pluginTask!==browserTask){stopTimeline(target);releasePlugins(target);target.pluginTask=browserTask;target.revision=null;}
    const reused=await scoped({action:match?'activate':'navigate',tab_id:target.id,...(!match?{url:args.url}:{}),result:args.result});
    if(reused.ok)return {...reused,reused:true};
    if(!reused.error?.startsWith('Page has edits.'))return reused;
    // Preserve an edited page. A separate tab is needed for the next URL.
   }
  }
  const label=owner==='program/browser'?'Navi 工作区':'Navi 工作区 '+profile.slice(-6);
  return scoped({action:'open',url:args.url,profile,label,result:args.result});
 }
 const tab=tabs.get(args.tab_id);
 if(!naviActions.has(args.action)||!tab||tab.owner!==owner||tab.profile!==profile)return denied;
 if(!browserTask&&!['navigate','screenshot','snapshot','find','wait_for','click','fill','select','scroll','key'].includes(args.action))return denied;
 async function handoff(reason){
  if(!Object.hasOwn(handoffLabels,reason)||tab.group.active!==tab.id||!isLiveTab(tab)||signal?.aborted)return denied;
  const group=tab.group;
  group.handoffReason=reason;
  await setControl(group,true);
  if(group.closed||group.control!=='human'||group.active!==tab.id)return denied;
  onInteract(group);publish(tab);
  return {ok:true,tab_id:tab.id,handed_over:true,reason,dispatched:false,next:'Ask the user to complete this step on the page and message you when done. Then take a fresh snapshot.'};
 }
 if(args.action==='handoff')return handoff(args.reason);
 if(args.action==='activate'&&(tab.permission||tab.dialog))return denied;
 if(browserTask&&tab.pluginTask!==browserTask){
  stopTimeline(tab);releasePlugins(tab);tab.pluginTask=browserTask;
  tab.mainSnapshotFrame=null;
 }
 const result=await scoped(args);
 const blocked=!result.ok&&browserTask&&/^Error: handoff_required:([a-z]+)\b/.exec(result.error);
 if(blocked&&tab.pluginTask===browserTask&&tab.revision===args.revision)return handoff(blocked[1]);
 return result;
}
function execute(owner,args,signal,onProgress){
 if(closed)return Promise.reject(Error('Browser host closed'));
 if(signal?.aborted)return Promise.reject(Error('Browser operation cancelled before dispatch'));
 if(args?.action==='stop')return control.run(control.lease(tabs.get(args.tab_id)?.group),async()=>{try{const tab=get(owner,args.tab_id);control.assert(tab.group);for(const op of operations.values())if(op.owner===owner&&op.scope.epochs.has(tab.group)){op.cancelled=true;op.scope.cancelled=true;}stopLoading(tab);tab.group.needsSnapshot=true;for(const t of tabs.values())if(t.group===tab.group)t.revision=null;publish(tab);return {ok:true,tab_id:tab.id,stopped:true,next:'snapshot before further page actions'};}catch(e){return {ok:false,error:e.message};}});
 if(operations.size>=16)return Promise.reject(Error('Too many browser requests'));
 const id=newId(),scope=control.lease(tabs.get(args?.tab_id)?.group),op={owner,cancelled:false,scope};operations.set(id,op);
 const abort=()=>{op.cancelled=true;scope.cancelled=true;if(op.dispatched){const tab=tabs.get(args?.tab_id);if(tab?.owner===owner){clearProjection(tab);tab.wc.stop();tab.revision=null;tab.group.needsSnapshot=true;}}};
 signal?.addEventListener('abort',abort,{once:true});
 const run=()=>execution.run({onProgress,op},()=>control.run(scope,async()=>{let tab,operation;
  try{if(closed||op.cancelled)throw Error('Browser operation cancelled before dispatch');op.dispatched=true;progress('received');tab=tabs.get(args?.tab_id);if(tab?.owner===owner){tab.busy=true;operation=beginOperation(tab,args||{});}else tab=null;
   const result=await call(owner,args||{});if(op.cancelled)throw Error('Browser operation cancelled; outcome unknown, inspect before retry');if(tab&&args?.action!=='presentation')control.assert(tab.group);if(tab)tab.busy=false;finishOperation(tab,operation);return {ok:true,...result};
  }catch(e){if(op.cancelled)e=Error('operation_cancelled: browser operation interrupted; dispatched effects may have occurred, inspect the preserved page before retrying');if(tab)tab.busy=false;finishOperation(tab,operation,e);return {ok:false,error:String(e.message).slice(0,1500)};}
  finally{operations.delete(id);signal?.removeEventListener('abort',abort);if(tab?.busy){tab.busy=false;publish(tab);}else if(!tab)changed();}
 }));
 const group=args?.action!=='open'&&tabs.get(args?.tab_id)?.group;
 return group?serial(group.id,run):run();
}
async function applySettings(tab,a){
 const result=await serial('settings:'+tab.profile,()=>browserSettings(tab,a));
 tab.error='';for(const group of new Set([...tabs.values()].map(t=>t.group))){const active=tabs.get(group.active);if(active)publish(active);}
 return result;
}
function close(){
 electron.app.removeListener('login',proxyLogin);
 if(closed)return closePromise;closed=true;for(const op of operations.values())op.cancelled=true;
 const pending=[...queues.entries()].filter(([key])=>key.startsWith('settings:')).map(([,task])=>task);
 for(const t of [...tabs.values()])closeTab(t);
 for(const route of socksProxies.values())route.bridge.close();socksProxies.clear();proxyAuthAttempts.clear();
 for(const [ses,handler] of configuredSessions){if(isAccountSession(ses))continue;ses.removeListener('will-download',handler);ses.setPermissionCheckHandler(null);ses.setPermissionRequestHandler(null);}configuredSessions.clear();permissionGrants.clear();
 for(const d of downloads.values())if(d.item){detachDownload(d.item);if(['progressing','interrupted'].includes(d.state)){d.item.cancel();d.state='cancelled';d.finished=new Date().toISOString();}d.item=null;}
 for(const [name,fn] of listeners)ipcMain.removeListener(name,fn);listeners.length=0;
 let closeError=null;
 try{artifactOrigins.close();}catch(error){closeError=error;}
 try{saveDownloads();}catch(error){if(!closeError)closeError=error;}
 if(!pending.length){releaseStorage();if(closeError)throw closeError;return;}
 closePromise=Promise.allSettled(pending).finally(releaseStorage).then(()=>{if(closeError)throw closeError;});
 return closePromise;
}
async function user(owner,a){
 if(closed)throw Error('Browser host closed');
 if(a?.action==='start_page')return {ok:true,bookmarks:bookmarks?.list('default')||[]};
 if(a?.action==='start_submit'){
  const value=typeof a.value==='string'?a.value.trim():'';
  if(!value||value.length>4096)throw Error('无效的搜索内容或网址');
  const target=navigation.address(value,'auto');
  if(!target&&value.length>2000)throw Error('搜索内容过长');
  return control.run({actor:'human'},async()=>{const result=await open(owner,{url:target||undefined},target?'':value);if(result.ok===false)return result;await setControl(get(owner,result.tab_id).group,true);return {ok:true,...result};});
 }
 if(a?.action==='open'&&a.url===undefined)a={...a,url:preferences.read().homepage,initialHome:owner==='program/browser'&&(!a.profile||a.profile==='default')&&!a.new_instance};
 if(!['profiles','profile_create','open','activate','placement','settings'].includes(a?.action))throw Error('Unknown browser user action');
 if(a.action==='settings'){
  const tab=get(owner,a.tab_id);
  if(tab.group.active!==tab.id||mode(tab.group)!=='interactive'||!visible(tab.group))throw Error('Browser settings require the active interactive tab');
  return {ok:true,...await applySettings(tab,a)};
 }
 if(a.action==='placement'){const group=[...tabs.values()].find(t=>t.group.id===a.group_id)?.group;if(!group||!group.place)throw Error('Unknown browser group');await group.place(a.detached===true);const tab=tabs.get(group.active);if(tab)publish(tab);return {ok:true,...status()};}
 const work=control.run({actor:'human'},async()=>{const result=await call(owner,a);return {ok:true,...result};});return work;
}
function closeGroup(id){for(const tab of [...tabs.values()])if(tab.group.id===id)closeTab(tab);}
async function resume(owner){for(const group of new Set([...tabs.values()].filter(t=>t.owner===owner).map(t=>t.group)))if(group.control==='human')await setControl(group,false);}
// Only the active surface of the requested group is previewed. Hidden windows
// keep their page; overlays, new tabs and errors belong to the browser shell.
function previewTarget(groupId){
 const group=[...tabs.values()].find(t=>t.group.id===groupId)?.group,tab=tabs.get(group?.active);
 if(closed||!tab||tab.wc.isDestroyed())return null;
 const page=tab.visible===true,contents=page?tab.wc:group.shell;
 if(contents.isDestroyed())return null;
 return {contents,ready:tab.viewportReady,identity:tab.id+':'+(tab.navigationSequence||0)+':'+(page?'page':'shell')};
}
return {execute,executeNavi,status,close,user,closeGroup,revealReference,resume,previewTarget,async openArtifact(owner,file){const source=await artifactOrigins.authorize(file);return user(owner,{action:'open',url:source.url,profile:source.profile,label:source.label,reuse:true});}};
}
module.exports={createBrowserRuntime};

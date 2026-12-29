// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: path; SETTINGS; successful; appSpec; embedded; attachedPage; createExtensions
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/extensions.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const {publicAppearance}=require('../../../Theme/runtime/projection.cjs');
const path=require('node:path'),{pathToFileURL}=require('node:url');
const {validBinding,bindingKey}=require('./observation.cjs');
const {fit,railLayout,attachedBounds}=require('./extension-layout.cjs');
const {closeSurface}=require('./surface-lifecycle.cjs');
const SETTINGS=new Set(['extensionPackages','runtimePrompts','settingsUpdates','context','settingsBootstrap','onboard','account','profile','appearance','saveProfile','chooseAvatar','chooseBackground','themeLibrary','pickProject','openLink']);
const successful=r=>r?.ok!==false;
const programIdentities=require('../assets/programs/identity.json');
const {programIcon,setProgramWindowIdentity}=require('./windows-program-identity.cjs');
const {canvasPage}=require('./canvas-windows.cjs');
// 目录里带 page 的模块是 OS 内程序（docs/程序开发协定.md）：页面透明，遮罩由 OS 或拆出窗口提供。
const appSpec=kind=>require('./module-catalog.cjs').MODULES.find(s=>s.id===kind&&s.page);
const embedded=record=>canvasPage(record.kind)||['home','hub','contacts','settings','conversation','link'].includes(record.kind)||!!appSpec(record.kind);
const attachedPage=record=>record.chatTarget?record.key:record.kind==='conversation'?'conversation:'+record.agent_id:record.kind;

// All surfaces remain part of the existing OS. Link's independent service
// ownership stays in module-dock; these windows never own or restart services.
// AI-NODE: desktop.extensions | 扩展视图 | function createExtensions | foundation.extensions
function createExtensions({authorize=()=>{},electron,owner,hub,core,invoke,programSections,openLink,config,halo=null,navigate=()=>{},onWindow=()=>{},registerDrop=()=>{},offscreen=false,displayDebug=false,options={},trace=()=>{},mainAvailable=()=>true,wakeOwner=()=>{},onChange=()=>{},presence=null,desk=null,prepareRelease=()=>{},onReleaseError=()=>{},onPageEvent=()=>{},nativeModal=null,browserWorkSurface,surfaceAdapter=()=>null}){
 const {BrowserWindow,screen,ipcMain}=electron,records=new Map(),shells=new Map(),rails=new Map(),conversations=new Map();
 const contactDrafts=require('./program-drafts.cjs').createProgramDrafts({channel:'extension:drafts',hold:true,contents:()=>{
  const r=records.get('contacts');return r?.groupDraftsUsed?r.window.webContents:null;
 }});
 function resumeAgent(record){
  if(record.placement==='detached')record.canvasDrafts?.resume();
  record.shellDrafts?.resume();
  record.programOverlay?.draftInput?.resume();
 }
 function prepareAgent(record){
  const hasCanvas=!!(record.canvasDrafts&&record.placement==='detached');
  const overlay=record.programOverlay;
  const hasOverlay=!!overlay?.draftInput;
  if(!hasCanvas&&!hasOverlay)return;
  const shell=record.window.host;
  let chain=hasCanvas?Promise.resolve().then(()=>record.canvasDrafts.prepare()):Promise.resolve();
  if(hasOverlay){
   record.shellDrafts??=require('./program-drafts.cjs').createProgramDrafts({
    channel:'extension:agentDrafts',hold:true,contents:()=>record.window.host?.webContents
   });
   chain=chain.then(()=>{
    if(record.window.host!==shell||record.programOverlay!==overlay)throw Error('程序窗口已变化，请重试');
    return overlay.draftInput.prepare();
   }).then(()=>{
    if(record.window.host!==shell||record.programOverlay!==overlay)throw Error('程序窗口已变化，请重试');
    return record.shellDrafts.prepare();
   });
  }
  return chain.catch(error=>{resumeAgent(record);throw error;});
 }
 let catalog=new Map(),closed=false,repositioning=false,layoutTimer=null,recoverDisplays=false,overflowSignature='',contextPage='home',contextRevision=0,workspaceInset=0;
 let overflow={left:[],right:[]};
 const page=name=>pathToFileURL(path.join(__dirname,'../ui',name)).href;
 const windowSpec=require('./module-window.cjs').moduleWindowSpec();
 const defaults={...windowSpec,orb_size:54,tool_orb_size:42,orb_gap:12,sleepMs:10*60*1000,...options};
 const savedBounds=new Map();
 const boundsFile=record=>config?path.join(require('../src/paths.cjs').privatePath(config,'runtime'),'modules',record.chatTarget?'room-'+(record.chatTarget.id||'growth'):record.kind==='conversation'?'conversation-'+record.agent_id:record.kind,'window.json'):null;
 function restoredBounds(record){if(!savedBounds.has(record.key)){let value=null;const file=boundsFile(record);if(file)try{value=require('./json-storage.cjs').inspectJson(file).value;}catch{}savedBounds.set(record.key,{bounds:value?.bounds||null,custom:value?.custom===true});}return savedBounds.get(record.key);}
 function rememberSettings(record){if(!embedded(record)||!record.window.host||desk?.parked(record.key))return;const host=record.window.host,bounds=host.isMaximized()||host.isMinimized()?host.getNormalBounds():host.getBounds(),custom=record.customSize===true||restoredBounds(record).custom;savedBounds.set(record.key,{bounds,custom});const file=boundsFile(record);if(file)try{require('./json-storage.cjs').atomicWriteJson(file,{version:2,bounds,custom});}catch(error){trace('surface-bounds-save-failed',error.message);}}
 function send(record,name,value){
  if(closed||record.window.isDestroyed())return;
  const contents=record.window.webContents,host=record.window.host;
  // attachShell uses the host itself as its page. A detached child view
  // still has two independent recipients, each of which needs one event.
  const delivered=!record.failed&&!contents.isDestroyed()&&!contents.isCrashed?.();
  if(delivered)contents.send('extension:'+name,value);
  if(host&&!host.isDestroyed()&&(!delivered||host.webContents!==contents)&&
    !host.webContents.isDestroyed()&&!host.webContents.isCrashed?.())host.webContents.send('extension:'+name,value);
 }
 function usable(){const main=owner();return !closed&&main&&!main.isDestroyed()&&!main.isMinimized()&&(offscreen||main.isVisible());}
 function area(rect){return screen.getDisplayMatching(rect).workArea;}
 function settingsBackdrop(record){
  if(!record.workspaceBackdrop||record.placement!=='attached')return null;
  const {rect,webContents}=record.window,zoom=webContents.getZoomFactor();
  return {left:rect.x/zoom,top:rect.y/zoom};
 }
function state(record){return {key:record.key,kind:record.kind,title:record.title,placement:record.placement,visible:!!record.visible,barHeight:defaults.barHeight,agent_id:record.agent_id||null,binding:record.binding||null,parked:!!desk?.parked(record.key),desk:desk?.active()===true,container_id:record.window.host?.id||embedded(record)&&owner()?.id||record.window.id,web_contents_id:record.window.webContents.id,...(record.kind==='contacts'?{session_scope:record.sessionScope||null,chatTarget:record.chatTarget||null}:{}),...(record.kind==='settings'?{overlayClearance:(record.placement==='detached'?record.detachedClearance:record.overlayClearance)||{bottom:0,wide:false}}:{})};}
 function notify(record){record.presence?.refresh();send(record,'state',state(record));const main=owner();if(main&&!main.isDestroyed())main.webContents.send('workspace:extensionState',state(record));refreshRails();onChange();}
 function markVisible(record,visible){
	 if(record.visible!==!!visible)record.receiptLife=(record.receiptLife||0)+1;
  record.visible=!!visible;send(record,'visibility',{visible:!!visible});record.presence?.refresh();record.modalSource?.refresh();
  if(record.binding)hub.visible(record.key,!!visible);
  if(visible&&record.kind==='contacts'&&record.placement==='attached')owner()?.webContents.send('workspace:sessionFocus',record.sessionScope||null);
  scheduleSleep(record);
 }
 // 后台规则（docs/程序开发协定.md）：隐藏的程序页收到 visibility=false 后自己暂停；目录标了 background:"sleep" 的程序
 // 停在 OS 里连续隐藏满 sleepMs 且没声明保持唤醒，就整页释放，下次打开重新加载。拆出的窗口归用户管，不休眠。
 function scheduleSleep(record){
  clearTimeout(record.sleepTimer);record.sleepTimer=null;
  if(closed||record.visible||record.awake||record.placement!=='attached'||appSpec(record.kind)?.background!=='sleep')return;
  record.sleepTimer=setTimeout(()=>{record.sleepTimer=null;const eligible=()=>!closed&&!record.visible&&!record.awake&&record.placement==='attached'&&!record.window.isDestroyed();if(!eligible())return;Promise.resolve(releaseSaved(record,eligible)).then(()=>{if(record.window.isDestroyed())trace('extension-slept',record.key);}).catch(error=>{trace('extension-save-failed',error.message);onReleaseError(error);});},defaults.sleepMs);
 }
 function releaseSaved(record,eligible=()=>true){
  if(record.releasePromise)return record.releasePromise;
  const editor=record.privateDrafts||(record.kind==='contacts'&&record.groupDraftsUsed?contactDrafts:null);
  const finish=()=>{if(records.get(record.key)!==record||record.window.isDestroyed())return {ok:true};if(!eligible()){editor?.resume();return {ok:true};}rememberSettings(record);record.destroying=true;record.window.destroy();return {ok:true};};
  const agent=prepareAgent(record);
  const prepared=agent?agent.then(()=>prepareRelease(record.key)):prepareRelease(record.key);
  const saved=editor?Promise.resolve(prepared).then(()=>editor.prepare()):prepared;
  if(!saved?.then)return finish();
  record.releasePromise=Promise.resolve(saved).then(finish).finally(()=>{if(!record.window.isDestroyed())resumeAgent(record);record.releasePromise=null;});return record.releasePromise;
 }
 function show(record,userRequested=true){
  authorize(record.key);
  record.requested=true;position(record);desk?.restore(record.key);markVisible(record,true);
  if(!offscreen&&!record.roomOpening){
   const present=()=>{if(userRequested&&!displayDebug){record.window.show();record.window.focus();}else record.window.showInactive();};
   if(record.chatTarget&&record.window.host&&!record.loaded&&!record.roomStaged){
    record.roomStaged=true;
    prepareDetachedRoom(record,present);
   }else present();
  }
  notify(record);
 }
 function hide(record,{stay=false}={}){rememberSettings(record);record.requested=false;markVisible(record,false);record.window.hide();notify(record);if(!stay&&record.kind==='settings'&&record.placement==='attached')navigate('home');return {ok:true,...state(record)};}
 function closeView(record){return closeSurface({detached:record.placement==='detached',ownerAvailable:mainAvailable()&&!!owner()&&!owner().isDestroyed(),quitting:closed||record.destroying,dock:()=>dock(record,{quiet:true}),hide:()=>hide(record),shutdown:()=>releaseSaved(record)});}
 function position(record){
  const main=owner();if(!main||main.isDestroyed()||record.placement!=='attached')return;
  if(embedded(record))return;
  const mainBounds=main.getBounds(),work=area(mainBounds),bounds=attachedBounds(mainBounds,work,{width:defaults.width,height:Math.min(defaults.height,mainBounds.height)});
  record.positionedBounds=bounds;repositioning=true;record.window.setBounds(bounds);repositioning=false;
 }
 function pageEvent(record,type,details={}){onPageEvent({key:record.key,type,senderID:record.window.webContents.id,hadDocument:record.hadDocument===true,...details});}
 function resolveDOM(record){
  record.resolveDOM?.();record.resolveDOM=record.rejectDOM=null;
 }
 function rejectReady(record,error){
  record.rejectDOM?.(error);record.resolveDOM=record.rejectDOM=null;
  record.rejectReady?.(error);record.resolveReady=record.rejectReady=null;
 }
 function resetReady(record){
  record.groupDraftsUsed=false;
  rejectReady(record,Error('页面已重新载入，请等待当前页面。'));
  record.loaded=false;record.failed=false;record.loading=true;record.loadGeneration=(record.loadGeneration||0)+1;
  record.surfaceAdmission=null;
  record.ready=new Promise((resolve,reject)=>{record.resolveReady=resolve;record.rejectReady=reject;});
  // Readiness stays rejectable for callers, including when no caller is waiting.
  void record.ready.catch(()=>{});
  if(appSpec(record.kind)){
   record.domReady=new Promise((resolve,reject)=>{record.resolveDOM=resolve;record.rejectDOM=reject;});
   void record.domReady.catch(()=>{});
  }
  return record.loadGeneration;
 }
 function failLoad(record,error){
  record.loaded=false;record.failed=true;record.loading=false;
  rejectReady(record,error);
  trace('extension-load-failed',String(error.message));pageEvent(record,'load-failed',{code:error.code});notify(record);
 }
 function loadDocument(record){
  const ticket=resetReady(record);record.expectNavigation=true;
  const failed=error=>{if(ticket===record.loadGeneration&&!record.window.isDestroyed())failLoad(record,error);};
  try{void Promise.resolve(record.window.loadURL(record.url)).catch(failed);}catch(error){failed(error);}
  return record.ready;
 }
 function makeWindow(record,url,rail=false){
  const main=owner(),work=area(main.getBounds());
  const windowOptions={width:Math.min(defaults.width,work.width),height:Math.min(defaults.height,work.height),minWidth:rail?1:Math.min(defaults.minWidth,work.width),minHeight:rail?1:Math.min(defaults.minHeight,work.height),parent:main,show:false,frame:false,transparent:rail,backgroundColor:rail?'#00000000':'#08090b',hasShadow:!rail,resizable:!rail,skipTaskbar:rail,title:record.title,autoHideMenuBar:true,focusable:!displayDebug,webPreferences:{preload:path.join(__dirname,record.kind==='home'?'preload.cjs':appSpec(record.kind)?'plugin-preload.cjs':'extension-preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,offscreen,backgroundThrottling:true,additionalArguments:['--aieyra-extension-kind='+record.kind]}};
  if(Object.hasOwn(programIdentities,record.kind))windowOptions.icon=programIcon(record.kind);
  if(record.native)windowOptions.webPreferences={...windowOptions.webPreferences,...record.webPreferences};
  const adapter=surfaceAdapter(record.kind);
  if(adapter)Object.assign(windowOptions.webPreferences,adapter.webPreferences);
  const window=embedded(record)?new (require('./dockable-view.cjs').DockableView)({electron,owner:main,options:windowOptions,shellPreload:path.join(__dirname,'extension-preload.cjs')}):new BrowserWindow(windowOptions);
  record.window=window;record.url=url;
  if(!rail&&!record.native)record.modalSource=nativeModal?.register(window.webContents,{window:()=>window.host||owner(),visible:()=>record.visible&&!record.failed&&!record.destroying,receive:record.kind==='settings'||!!appSpec(record.kind),allowed:current=>current===url,onState:open=>{record.modal=open;record.presence?.refresh();record.programOverlay?.refreshHalo();}});if(embedded(record)&&record.kind!=='home')window.setInset(workspaceInset);
  if(presence&&['settings','contacts'].includes(record.kind))record.presence=presence.mount({window:()=>window.host||owner(),visible:()=>mainAvailable()&&record.visible&&record.placement==='attached'&&record.kind==='contacts'&&!record.modal&&!record.sessionScope&&!record.chatTarget});
  if(record.presence)window.on('host-changing',()=>record.presence.unparent());
  if(record.kind!=='conversation'&&!canvasPage(record.kind)&&!record.native&&!appSpec(record.kind))registerDrop(window.webContents,u=>u===url);
  if(embedded(record)){window.on('host-ready',()=>notify(record));window.on('host-changing',()=>{record.programOverlay?.close();record.programOverlay=null;});}
  if(record.kind==='home'){const resizeHome=()=>{if(record.placement==='attached'){const [width,height]=main.getContentSize();window.setSurface({x:0,y:0,width,height});}};main.on('resize',resizeHome);window.once('closed',()=>main.removeListener('resize',resizeHome));resizeHome();}
  if(!rail)onWindow(window);
  if(displayDebug)window.setIgnoreMouseEvents(true,{forward:true});
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  const blockNav=event=>event.preventDefault();
  window.webContents.on('will-attach-webview',blockNav);
  if(!record.native){
   window.webContents.on('will-navigate',blockNav);
   window.webContents.on('will-redirect',blockNav);
   window.webContents.on('will-frame-navigate',blockNav);
  }
  window.webContents.on('did-start-navigation',(_e,_url,inPlace,mainFrame)=>{if(mainFrame&&!inPlace){if(record.expectNavigation)record.expectNavigation=false;else resetReady(record);record.modal=false;record.programOverlay?.refreshHalo();pageEvent(record,'navigating');}});
  window.webContents.on('render-process-gone',(_e,details)=>{record.modal=false;record.programOverlay?.refreshHalo();trace('extension-renderer-gone',record.key+':'+details.reason);if(record.binding)hub.visible(record.key,false);record.visible=false;resetReady(record);record.failed=true;record.loading=false;rejectReady(record,Error('程序页面已退出，请重新打开。'));pageEvent(record,'gone',{reason:details.reason,exitCode:details.exitCode});notify(record);});
  window.webContents.on('unresponsive',()=>pageEvent(record,'unresponsive'));
  window.webContents.on('responsive',()=>pageEvent(record,'responsive'));
  window.webContents.on('dom-ready',()=>{record.hadDocument=true;resolveDOM(record);});
  window.webContents.on('did-finish-load',()=>{
   record.hadDocument=true;
   resolveDOM(record);
   record.loaded=true;record.failed=false;record.loading=false;record.expectNavigation=false;record.resolveReady?.();record.resolveReady=record.rejectReady=null;pageEvent(record,'loaded');send(record,'state',state(record));send(record,'visibility',{visible:record.visible});
   if(rail)send(record,'catalog',railData(record.side));else if(record.binding)send(record,'frame',hub.frame(record.key));
  });
  window.on('close',event=>{if(closed||record.destroying)return;if(rail){event.preventDefault();return;}event.preventDefault();Promise.resolve(closeView(record)).catch(error=>{trace('extension-save-failed',error.message);onReleaseError(error);});});
  window.on('closed',()=>{rejectReady(record,Error('程序页面已关闭'));pageEvent(record,'closed');record.modalSource?.release();record.programOverlay?.close();record.programOverlay=null;clearTimeout(record.previewTimer);desk?.forget(record.key);clearTimeout(record.sleepTimer);record.presence?.destroy();if(record.binding)hub.unsubscribe(record.key);records.delete(record.key);if(rail)rails.delete(record.side);if(!closed){refreshRails();onChange();}});
  window.on('minimize',()=>{markVisible(record,false);if(parkable(record)&&!desk.parked(record.key)){record.parking=true;try{record.window.host.restore();park(record,true);}finally{record.parking=false;}}});
  if(embedded(record))window.on('user-resized',()=>{record.customSize=true;rememberSettings(record);});
  window.on('restore',()=>{if(record.requested&&!record.parking)markVisible(record,true);});
  window.on('hide',()=>{if(record.visible)markVisible(record,false);});
  window.on('show',()=>{if(!record.visible&&record.requested)markVisible(record,true);});
  if(!rail)window.on('move',()=>{const current=window.getBounds(),placed=record.positionedBounds;const positioned=placed&&['x','y','width','height'].every(k=>current[k]===placed[k]);if(!repositioning&&!positioned&&record.loaded&&record.placement==='attached'&&!offscreen){record.placement='detached';notify(record);}});
  adapter?.mount(window);
  if(record.native)record.ready=Promise.resolve();else loadDocument(record);
  return window;
 }
 const windowTheme=config?require('./window-theme.cjs').createWindowTheme(config):null;
 let cachedTheme=null;
 function readTheme(){
  if(!windowTheme)return null;
  if(!cachedTheme)cachedTheme=windowTheme.read();
  return cachedTheme;
 }
 const stopTheme=windowTheme?.watch(()=>{cachedTheme=null;refreshRails();});
 function railData(side){
  const rows=[...catalog.values()].filter(row=>(row.kind==='agent'?'left':'right')===side);
  const visible=['home','eyra'].includes(contextPage)?rows:[];
  const theme=readTheme();
  return {side,appearanceTheme:publicAppearance(theme),themeCss:theme?.settings?.theme_css||'',entries:visible.map(row=>({...row,window:records.has(row.key)?state(records.get(row.key)):null})),layout:rails.get(side)?.layout||null};
 }
 function refreshRails(){
  if(closed)return;
  const main=owner();if(!main||main.isDestroyed())return;
  for(const side of ['left','right']){
   const data=railData(side);let record=rails.get(side);
   overflow[side]=[];
   if(!data.entries.length){if(record){send(record,'catalog',data);record.window.hide();record.visible=false;send(record,'visibility',{visible:false});}continue;}
   if(!record){record={key:'rail:'+side,kind:'rail',title:'Aieyra · '+(side==='left'?'团队':'扩展'),side,visible:false};rails.set(side,record);makeWindow(record,page('extension-rail.html')+'?side='+side,true);}
   record.layout=railLayout(main.getBounds(),area(main.getBounds()),data.entries.length,{size:side==='right'?defaults.tool_orb_size:defaults.orb_size,gap:defaults.orb_gap},side);
   if(record.layout.overflow)overflow[side]=data.entries;
   record.window.setBounds(record.layout.bounds);
   send(record,'catalog',railData(side));
   const visible=usable()&&!record.layout.overflow;record.visible=visible;
   if(!offscreen){if(visible)record.window.showInactive();else record.window.hide();}
   send(record,'visibility',{visible});
  }
  const signature=JSON.stringify(overflow);
  if(signature!==overflowSignature){overflowSignature=signature;main.webContents.send('workspace:extensionState',{kind:'layout',overflow});}
 }
 function layout(){
  layoutTimer=null;if(closed)return;
  refreshRails();
  for(const record of records.values()){
   if(record.placement==='attached')position(record);
   else if(recoverDisplays){const before=record.window.getBounds(),after=fit(before,area(before));if(['x','y','width','height'].some(k=>before[k]!==after[k]))record.window.setBounds(after);}
   if(!usable()&&record.visible&&record.placement==='attached'){record.window.hide();markVisible(record,false);}
   // Home also owns navigation and the containers for other embedded pages.
   // Restore that shared surface even when the selected page is settings/Link.
   else if(usable()&&record.requested&&!record.visible&&record.placement==='attached'&&(record.kind==='home'||!embedded(record)||contextPage===attachedPage(record)))show(record,false);
  }
  recoverDisplays=false;
 }
 function scheduleLayout(){if(layoutTimer===null)layoutTimer=setTimeout(layout,24);}
 function ownerHidden(){
  if(closed)return;
  for(const record of records.values()){
   if(record.visible&&record.placement==='attached'){record.window.hide();markVisible(record,false);}
  }
  scheduleLayout();
 }
 const events=['move','resize','show','restore'],hideEvents=['hide','minimize'];
 for(const event of events)owner().on(event,scheduleLayout);
 for(const event of hideEvents)owner().on(event,ownerHidden);
 const screenEvents=['display-added','display-removed','display-metrics-changed'];const screenChanged=()=>{recoverDisplays=true;scheduleLayout();};for(const event of screenEvents)screen.on(event,screenChanged);
 function getOrCreate(key){
  authorize(key);
  let record=records.get(key);if(record&&!record.window.isDestroyed()){
   if(record.failed)loadDocument(record);
   return record;
  }
  const spec=require('./module-catalog.cjs').MODULES.find(s=>s.id===key&&s.host==='surface');
  const row=spec?{kind:spec.id,key,title:programIdentities[key]?.name||spec.title}:conversations.get(key)||catalog.get(key);
  if(!row)throw Error('这项扩展当前不可用，请从当前光圈重新打开');
  // Bound retention: unopened entries have no observer renderer; completed,
  // hidden old views are released before a new one is created.
  if(records.size>=16)for(const [oldKey,old]of records){
   const eligible=()=>!old.requested&&!catalog.has(oldKey)&&!require('./module-catalog.cjs').MODULES.some(s=>s.id===oldKey);
   if(!eligible())continue;
   const released=releaseSaved(old,eligible);
   if(released?.then)return released.then(()=>getOrCreate(key));
   if(records.size<16)break;
  }
  if(records.size>=16)throw Error('已保留16个详情。请打开已有观察窗口，选择「结束观察」释放视图后重试。');
  record={...row,placement:'attached',visible:false,requested:false};records.set(key,record);
  const url=record.kind==='home'?page('index.html'):record.kind==='hub'?page('hub-window.html'):appSpec(record.kind)?page(appSpec(record.kind).page):canvasPage(record.kind)||['settings','contacts'].includes(record.kind)?page('index.html')+'?extension='+record.kind:record.kind==='conversation'?page('conversation.html')+'?id='+record.agent_id:page('extension.html');
  makeWindow(record,url);
  if(record.binding)hub.subscribe(key,record.binding,frame=>send(record,'frame',frame));
  trace('extension-created',key);return record;
 }
 const surfaceView=record=>record&&`${record.window.webContents.id}:${record.loadGeneration}`;
 function open(args={},canPresent){
  const key=String(args.key||'');if(key==='link'&&!records.has(key))return openLink(args);
  const record=getOrCreate(key);
  if(record?.then)return record.then(()=>open(args,canPresent));
  if(record.releasePromise)return record.releasePromise.then(()=>open(args,canPresent),()=>open(args,canPresent));
  if(record.docking)return record.docking.then(()=>open(args,canPresent),()=>open(args,canPresent));
  if(args.placement==='attached'&&embedded(record)&&record.placement==='detached'){
   const result=dock(record,{quiet:true});
   if(result?.then)return result.then(()=>open(args,canPresent));
  }
  if(args.toggle&&record.visible)return hide(record);
  // Page navigation owns attached visibility. Preparing a renderer must not
  // briefly reveal it after the user has already chosen a newer destination.
  if(args.detached===true)detach(record,args);else if(!args.deferSurface||!embedded(record)||record.placement!=='attached')show(record);
  const generation=record.loadGeneration;
  const opened=()=>{
   if(closed||records.get(key)!==record||record.loadGeneration!==generation||record.failed||record.destroying||record.window.isDestroyed())throw Error('程序页面已变化，请重新打开。');
   if(canPresent)authorize(key);
   const result={ok:true,...state(record)};
   if(canPresent&&args.deferSurface&&record.placement==='attached'&&appSpec(record.kind)){
    record.surfaceAdmission=canPresent;
    result.surfaceView=surfaceView(record);
   }
   return result;
  };
  if(record.roomOpening)return record.roomOpening.promise.then(opened);
  if(args.waitForLoad&&args.deferSurface&&record.placement==='attached'&&(record.loading||record.failed)){
   // Program modules are mounted at DOMContentLoaded. Images and other
   // subresources can finish while the native page is already usable.
   const ready=(args.waitForLoad==='dom'&&record.domReady)||record.ready;
   if(ready)return ready.then(opened);
  }
  return opened();
 }
 // 桌面模式：关窗就是真的关（回到后台，按后台规则休眠）；最小化缩到左上角。
 function parkable(record){return desk?.active()===true&&mainAvailable()&&embedded(record)&&record.placement==='detached'&&!!record.window.host;}
 function park(record,instant=false){rememberSettings(record);desk.take(record.key,record.window.host,{hide:()=>record.window.park(),instant});notify(record);return {ok:true};}
 function detach(record,args={}){
  if(record.docking)return record.docking.then(()=>detach(record,args),()=>detach(record,args));
  authorize(record.key);
  record.preparedViewport=null;
  record.receiptLife=(record.receiptLife||0)+1;
  if(canvasPage(record.kind)){
   record.projectRevision=(record.projectRevision||0)+1;
   record.projectSeq=(record.projectSeq||0)+1;
   record.projectCommittedSeq=record.projectSeq;
  }
  if(record.key==='home')throw Error('首页固定在 OS 主窗口');
  if(embedded(record)){
   const saved=restoredBounds(record),settingsBounds=saved.bounds;
   const valid=settingsBounds&&['x','y','width','height'].every(k=>Number.isFinite(settingsBounds[k]));
   // 默认用最佳大小；只有用户亲手调过才沿用。位置都记着。
   const point=Number.isFinite(args.x)&&Number.isFinite(args.y)?{x:args.x,y:args.y,width:1,height:1}:null,work=area(point||(valid?settingsBounds:owner().getBounds()));
   record.customSize=saved.custom;
   const size=saved.custom&&valid?{width:settingsBounds.width,height:settingsBounds.height}:require('./module-window.cjs').bestWindowSize(work,defaults);
   const bounds=valid?{x:settingsBounds.x,y:settingsBounds.y,...size}:{x:work.x+Math.round((work.width-size.width)/2),y:work.y+Math.round((work.height-size.height)/2),...size};
   const minWidth=Math.min(defaults.minWidth,work.width,record.kind==='settings'?520:Infinity),minHeight=Math.min(defaults.minHeight,work.height);
   record.window.setPlacement('detached',fit({...bounds,width:Math.max(minWidth,bounds.width),height:Math.max(minHeight,bounds.height)},work),{minWidth,minHeight});
   setProgramWindowIdentity(record.window.host,record.kind,electron.nativeImage);
  }
  else record.window.setParentWindow?.(null);
  record.placement='detached';
  record.canvasDrafts?.resume();
  if(Number.isFinite(args.x)&&Number.isFinite(args.y)){const previous=record.window.getBounds();record.window.setBounds(fit({...previous,x:Math.round(args.x-previous.width/2),y:Math.round(args.y-30)},area({x:args.x,y:args.y,width:1,height:1})));}
  show(record);notify(record);
  // The inline board shares the shell's navigation stack. setupModuleDock
  // already resumes the retained chat. A second navigation discards it.
  if(record.kind!=='hub'&&!canvasPage(record.kind)&&embedded(record)&&contextPage===attachedPage(record))navigate('home');
  trace('extension-detached',record.key);return {ok:true,...state(record)};
 }
 function dock(record,options={}){
  if(record.docking)return record.docking;
  const host=record.window.host;
  const prepared=prepareAgent(record);
  if(!prepared)return finishDock(record,{...options,expectedHost:host});
  record.docking=prepared
   .then(()=>finishDock(record,{...options,expectedHost:host}))
   .then(result=>{if(!result?.ok)resumeAgent(record);return result;},error=>{resumeAgent(record);throw error;})
   .finally(()=>{record.docking=null;});
  return record.docking;
 }
 function finishDock(record,{quiet=false,expectedHost=null}={}){
  if(closed||records.get(record.key)!==record||record.destroying||record.window.isDestroyed()||record.placement!=='detached'||expectedHost&&record.window.host!==expectedHost){
   return {ok:false,error:'程序窗口已变化'};
  }
  desk?.restore(record.key);if(desk?.active())quiet=true;if(!quiet)wakeOwner();rememberSettings(record);
  record.receiptLife=(record.receiptLife||0)+1;
  record.placement='attached';if(embedded(record))record.window.setPlacement('attached');else record.window.setParentWindow?.(owner());// 放回只是回到顶栏：用户正在看哪一页就还是哪一页，想看再点。
  if(canvasPage(record.kind)){
   record.projectRevision=(record.projectRevision||0)+1;
   record.projectSeq=(record.projectSeq||0)+1;
   record.projectCommittedSeq=record.projectSeq;
   record.projectId=null;
  }
  if(quiet||embedded(record))hide(record,{stay:true});else show(record);trace('extension-docked',record.key);return {ok:true,...state(record)};}
 function fromEvent(event){
  const record=[...records.values(),...shells.values(),...rails.values()].find(r=>!r.window.isDestroyed()&&(r.window.webContents===event.sender||r.window.host?.webContents===event.sender));
  const shell=record?.window.host?.webContents===event.sender;
  if(!record||record.native&&!shell||event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==(shell?record.window.hostURL:record.url))throw Error('无效的扩展界面来源');return record;
 }
	function receiptFields(args){return {call_id:String(args.call_id||''),receipt_generation:Number(args.receipt_generation)||0,receipt_version:String(args.receipt_version||''),input_offset:Number(args.input_offset)||0,output_offset:Number(args.output_offset)||0};}
	function receiptFence(record){
	 const life=record.receiptLife||0;
	 const assert=()=>{if(closed||records.get(record.key)!==record||!record.visible||record.destroying||record.failed||record.window.isDestroyed()||record.window.webContents.isDestroyed()||record.window.isMinimized?.()||(record.placement==='attached'&&!usable())||(record.receiptLife||0)!==life)throw Error('记录所属窗口已隐藏、关闭或更新，请重新展开');};
	 assert();return assert;
	}
 async function call(record,method,args={},chrome=false){
  if(canvasPage(record.kind)&&record.placement==='detached'&&!chrome){
   const host=record.window.host,wc=record.window.webContents;
   if(method==='canvasPrepared'&&record.canvasDrafts)return record.canvasDrafts.acknowledge(wc,args);
   if((record.kind==='code'&&['codeMap','codeProject'].includes(method))||(record.kind==='workspace'&&method==='workspaceCanvas')){
    const isProjectSwitch=(method==='codeProject'&&args.action!=='list')||(method==='workspaceCanvas'&&args.action==='open');
    const isProjectScoped=method==='codeMap'||(method==='workspaceCanvas'&&!['open','projects'].includes(args.action));
    const startProjectId=record.projectId,startRevision=record.projectRevision||0;
    const switchTicket=isProjectSwitch?(record.projectSeq=(record.projectSeq||0)+1):0;
    if(method==='codeMap'&&startProjectId&&args.id&&args.id!==startProjectId)throw Error('编程项目已切换');
    if(method==='workspaceCanvas'&&isProjectScoped&&startProjectId&&args.projectId&&args.projectId!==startProjectId)throw Error('画布项目已切换');
    if(method==='workspaceCanvas'&&args.action==='open'){
     record.canvasDrafts??=require('./program-drafts.cjs').createProgramDrafts({
      contents:()=>record.window.webContents,channel:'extension:canvasDrafts',program:'workspace',hold:true
     });
    }
    const result=await invoke(method,args,host,wc);
    if(closed||records.get(record.key)!==record||record.destroying||record.placement!=='detached'||host!==record.window.host||host.isDestroyed()||wc.isDestroyed())throw Error('程序窗口已变化');
    if(isProjectSwitch){
     if(switchTicket<(record.projectCommittedSeq||0))throw Error('项目已切换，旧项目结果已忽略');
     record.projectCommittedSeq=switchTicket;
     const id=method==='codeProject'?result?.value?.id:result?.value?.current;
     if(id&&id!==record.projectId){
      // A → B → A must still invalidate delayed replies for the first A.
      record.projectRevision=(record.projectRevision||0)+1;
      record.projectId=id;
      host.webContents.send('extension:canvasProject',{id,revision:record.projectRevision});
     }
    }else if(isProjectScoped){
     if((record.projectRevision||0)!==startRevision||(startProjectId&&record.projectId!==startProjectId)){
      throw Error(record.kind==='code'?'编程项目已切换':'画布项目已切换');
     }
    }
    return result;
   }
   if(record.kind==='workspace'){
    if(method==='chatLayerPreference'&&/^program:iris:[a-zA-Z0-9_-]+$/.test(args.key))return invoke(method,args,host,wc);
    if(method==='editIris'){wakeOwner();return navigate('iris-contact');}
    if(method==='conversation'){
     if(args.action==='groups')return [];
     const binding=await invoke('conversation',{action:'program',program:'iris'},host,wc);
     if(!binding?.contact||binding.contact.program!=='iris')throw Error('未找到 Iris 联系人');
     if(args.action==='contacts')return [binding.contact];
     if(args.action==='contact_avatar'&&args.id===binding.contact.id)return invoke(method,{action:'contact_avatar',id:args.id},host,wc);
    }
   }
  }
  if(record.kind==='conversation'&&!chrome&&method==='conversation'){
   if(args.action==='draft_load')record.privateDrafts??=require('./program-drafts.cjs').createProgramDrafts({
    channel:'extension:drafts',hold:true,contents:()=>records.get(record.key)===record?record.window.webContents:null});
   if(args.action==='draft_prepared'){
    if(!record.privateDrafts)throw Error('会话尚未开始保存草稿');
    return record.privateDrafts.acknowledge(record.window.webContents,args);
   }
  }
  if(record.kind==='contacts'&&!chrome&&(method==='groupDraft'||method==='growthRoom'&&args.action==='room')){
   if(method==='groupDraft'&&record.chatTarget&&args.action!=='prepared'&&(record.chatTarget.kind!=='group'||args.id!==record.chatTarget.id))throw Error('群聊草稿与窗口不匹配');
   // The public room can be the first and only editor in either window.
   if(args.action==='load'||args.action==='room'){
    record.groupDraftsUsed=true;
    if(record.chatTarget)record.privateDrafts??=require('./program-drafts.cjs').createProgramDrafts({
     channel:'extension:drafts',hold:true,contents:()=>records.get(record.key)===record?record.window.webContents:null});
   }
   if(args.action==='prepared')return (record.privateDrafts||contactDrafts).acknowledge(record.window.webContents,args);
  }
  if(record.external&&['dock','minimizeWindow','toggleMaximize','closeWindow'].includes(method))return record.control(method);
  if(chrome&&record.external&&record.kind==='browser'&&['browserNavigation','browserTitlebar'].includes(method))return record.control(method,args);
  if(method==='program'&&chrome){
   authorize(record.key);
   const shell=record.window.host;
   const result=await require('./program-agent-overlay.cjs').programShellCall({record,args,invoke,electron,config,registerDrop,halo});
   if(record.kind==='settings'&&args.method==='foldedSurface'&&result.ok&&result.moved!==false&&record.window.host===shell&&!shell.isDestroyed()&&record.window.view){
    const {bounds,visible,content}=args.args;
    const page=record.window.view.getBounds(),zoom=shell.webContents.getZoomFactor();
    const bottom=page.y+page.height;
    const anchored=visible&&!content.expanded&&!content.layer_closing&&bounds.height*zoom<page.height&&
     (bounds.y+bounds.height)*zoom>=bottom-2;
    const editorZoom=record.window.webContents.getZoomFactor();
    const clearance=anchored?{bottom:Math.ceil((bottom-bounds.y*zoom)/editorZoom+8),
     left:(bounds.x*zoom-page.x)/editorZoom,right:((bounds.x+bounds.width)*zoom-page.x)/editorZoom}:{bottom:0};
    if(record.detachedClearance?.bottom!==clearance.bottom||record.detachedClearance?.left!==clearance.left||record.detachedClearance?.right!==clearance.right){
     record.detachedClearance=clearance;send(record,'state',state(record));
    }
   }
   return result;
  }
  if(record.kind==='conversation'&&method==='openHome'&&args.inbox===true&&record.visible&&record.placement==='attached'){
   navigate('session-inbox');return {ok:true};
  }
  if(method==='describe')return {ok:true,...state(record),...(canvasPage(record.kind)?{projectId:record.projectId,projectRevision:record.projectRevision||0}:{}),...(record.kind==='settings'?{workspaceBackdrop:settingsBackdrop(record)}:{})};
  if(!chrome&&method==='programSections'&&(record.visible||args.choice===undefined)&&require('./program-domains.cjs').domain(record.kind)){
   authorize(record.key);return programSections({page:record.kind,choice:args.choice},record.window.host||owner());
  }
  if(method==='sessionFocus'&&!chrome&&record.kind==='contacts'){
   if(args.roomMounted&&record.chatTarget)record.roomOpening?.mounted();
   const next=args.kind==='growth'?{kind:'growth'}:
    args.kind==='group'&&typeof args.id==='string'&&/^[a-f0-9]{32}$/.test(args.id)?{kind:'group',id:args.id}:null;
   const prev=record.sessionScope;
   if(prev?.id===next?.id&&prev?.kind===next?.kind)return {ok:true};
   // Changing the conversation also invalidates pending receipt reads. The
   // public room owns the same space but has no local group-receipt scope.
   record.receiptLife=(record.receiptLife||0)+1;
   record.sessionScope=next;
   record.presence?.refresh();
   notify(record);
   if(record.visible&&record.placement==='attached')owner()?.webContents.send('workspace:sessionFocus',next);
   return {ok:true};
  }
  if(method==='modalSurface'&&!chrome&&record.kind==='contacts'){if(typeof args.open!=='boolean')throw Error('无效的弹层状态');record.modal=args.open;record.modalSource?.set(record.modal);record.presence?.refresh();return {ok:true};}
  if(method==='catalog'&&record.kind==='rail')return railData(record.side);
  if(method==='open'&&record.kind==='rail')return open(args);
  if(method==='detach'&&record.kind==='rail')return open({...args,detached:true});
  if(method==='detach'&&record.kind!=='rail')return detach(record,args);
  if(method==='dock'&&record.kind!=='rail')return dock(record);
  if(method==='release'&&record.kind!=='rail'&&!embedded(record)){record.destroying=true;hub.unsubscribe(record.key);records.delete(record.key);record.window.destroy();refreshRails();return {ok:true};}
  if(method==='retireFocus'&&record.kind==='rail'){const main=owner();if(!offscreen&&!displayDebug&&record.window.isFocused()&&usable())main.focus();return {ok:true};}
  if(method==='systemMessage')return invoke(method,{text:args.text,eventKey:args.eventKey,kind:args.kind},record.window.host||owner());
  if(chrome&&method==='systemBell')return invoke(method,args,record.window.host);
  if(chrome&&method==='systemNoticeSurface'&&args.action==='preview')return invoke(method,args,record.window.host);
  if(method==='hide'&&record.kind!=='rail'){
   if(record.kind==='settings'&&record.placement==='attached'&&record.visible&&record.workspaceBackdrop){navigate('home');return {ok:true};}
   return hide(record);
  }
  if(method==='closeWindow'&&record.kind!=='rail')return closeView(record);
  if(method==='focusMain'){const main=owner();if(main&&!main.isDestroyed()){if(main.isMinimized())main.restore();if(!offscreen&&!displayDebug){main.show();main.focus();}}return {ok:true};}
  if(method==='minimizeWindow'&&record.kind!=='rail'){if(parkable(record))return park(record);record.window.minimize();return {ok:true};}
  if(method==='toggleMaximize'&&record.kind!=='rail'){if(embedded(record)&&record.placement!=='detached')await detach(record);if(record.destroying||record.window.isDestroyed())return {ok:false};record.placement='detached';record.window.isMaximized()?record.window.unmaximize():record.window.maximize();notify(record);return {ok:true};}
  if(method==='frame'&&record.binding)return hub.frame(record.key);
  if(method==='browserWorkSurface'&&!chrome&&record.kind==='conversation'){
   if(args.visible===true)receiptFence(record);
   return browserWorkSurface?.(args,record.window,record.agent_id)||{ok:true,hidden:true};
  }
  if(record.kind==='contacts'&&method==='conversation'&&args.action==='group_receipt'){
   const assert=receiptFence(record),group=record.sessionScope;
   if(group?.kind!=='group'||args.group_id!=null&&args.group_id!==group.id)throw Error('记录不属于当前群聊');
   const result=await invoke('conversation',{action:'group_receipt',group_id:group.id,member_id:String(args.member_id||''),...receiptFields(args)},record.window.host||owner());
   assert();if(record.sessionScope!==group)throw Error('当前群聊已切换');return result;
  }
  if(record.kind==='contacts'&&method==='conversation'&&args.action==='receipt')throw Error('请从所属私聊窗口读取记录');
  if(record.kind==='conversation'&&method==='conversation'&&args.action==='receipt'){
   const assert=receiptFence(record),id=record.agent_id;
   const result=await invoke('conversation',{action:'receipt',id,member_id:String(args.member_id||''),...receiptFields(args)},record.window.host||owner());
   assert();if(record.agent_id!==id)throw Error('当前会话已切换');return result;
  }
  if(record.kind==='conversation'&&method==='conversation'&&['terminal_read','program_projection'].includes(args.action)){
   const assert=receiptFence(record),id=record.agent_id;
   const result=await invoke('conversation',{...args,id},record.window.host||owner());
   assert();if(record.agent_id!==id)throw Error('当前会话已切换');return result;
  }
  if(record.binding&&method==='receipt'){
   const assert=receiptFence(record),scope=hub.assertScope(record.key,args),epoch=record.binding.core_epoch;
   if(args.core_epoch!=null&&args.core_epoch!==epoch)throw Error('记录所属Core已更新');
   const result=await core('workspace.receipt',{...scope,core_epoch:epoch,id:String(args.id||''),member_id:String(args.member_id||''),receipt_generation:Number(args.receipt_generation)||0,receipt_version:String(args.receipt_version||''),input_offset:Number(args.input_offset)||0,output_offset:Number(args.output_offset)||0,all_history:args.all_history===true});
   assert();hub.assertScope(record.key,scope);if(record.binding.core_epoch!==epoch)throw Error('记录所属Core已更新');return result;
  }
  if(record.kind==='contacts'&&!chrome&&method==='contactLogin')return invoke('account',{action:'login'},record.window.host||owner());
  if(record.kind==='contacts'&&['conversation','conversationOpen','conversationMenu','groupDraft','openHome','growthRoom'].includes(method))return invoke(method,method==='conversationOpen'?{...args,detached:args.detached===true||record.placement==='detached'||!mainAvailable()}:args,record.window.host||owner());
  if(record.kind==='contacts'&&method==='openWorkspace')return invoke('moduleAction',{module:'workspace',action:'open'},record.window.host||owner());
  if(record.kind==='contacts'&&method==='themeLibrary'){
   if(!['list','image','like','prepare'].includes(args.action))throw Error('联系人只支持选择头像');
   if(args.action==='list')args={...args,category:'avatar'};
   if(args.action==='prepare')args={...args,target:'avatar'};
   return invoke(method,args,record.window.host||owner());
  }
  if(record.kind==='conversation'&&method==='conversation'){
   if(args.action==='chat_material'){
    // The verified contact of this conversation owns the settings across
    // sessions. A renderer cannot choose another person's preference key.
    if(!record.materialOwner)throw Error('会话身份尚未就绪');
    return invoke('chatLayerPreference',{key:'material:contact:'+record.materialOwner,
     channel:args.channel,value:args.value},record.window.host||owner());
   }
   const allowed=['history','history_receipt','settings','configure','session_model','greet','send','retry_chat','cancel','snapshot','image','contact','contact_avatar','member_avatar','draft_load','draft_save','human_reply','receipt','terminal_read','program_projection','document_read','document_state'];
   if(!allowed.includes(args.action))throw Error('此会话不支持该操作');
   if(args.action==='cancel'&&(!Number.isSafeInteger(args.generation)||args.generation<=0))throw Error('请指定要停止的会话代次');
   const id=record.agent_id,loadGen=record.loadGeneration,life=record.receiptLife||0,wasVisible=!!record.visible;
   const strictRead=['history_receipt','image','document_read'].includes(args.action);
   const assertRead=strictRead?receiptFence(record):null;
   const result=await invoke('conversation',{...args,id},record.window.host||owner());
   if(closed||records.get(record.key)!==record||record.destroying||record.failed||record.window.isDestroyed()||record.window.webContents.isDestroyed()||record.agent_id!==id||record.loadGeneration!==loadGen)throw Error('会话窗口已关闭或重新载入');
   if(assertRead)assertRead();
   else if(wasVisible&&['snapshot','history','settings','contact','contact_avatar','member_avatar','draft_load'].includes(args.action)&&((record.receiptLife||0)!==life||!record.visible||record.window.isMinimized?.()))throw Error('会话窗口状态已切换，请重试');
   if(args.action==='configure'&&successful(result)){record.title=result.title;notify(record);}
   if(args.action==='settings'&&successful(result))record.materialOwner=result.contact?.id||id;
   return result;
  }
  if(record.kind==='conversation'&&['attachmentState','chooseAttachments','stageAttachmentPaths','stageAttachmentBytes','stageFileBytes','imageLibrary','attachmentMedia','attachmentReferences'].includes(method))return invoke('conversationAttachment',{id:record.agent_id,method,args},record.window.host||owner());
  if(record.kind==='conversation'&&method==='openLink')return invoke(method,args,record.window.host||owner());
  if(record.binding&&['terminals','terminalRead','toolImage'].includes(method)){
   const assert=receiptFence(record),scope=hub.assertScope(record.key,args),epoch=record.binding.core_epoch;
   if(args.core_epoch!=null&&args.core_epoch!==epoch)throw Error('记录所属Core已更新');
   const result=method==='terminals'?await core('workspace.terminals',scope):method==='terminalRead'?await core('workspace.terminal_read',{...scope,session_id:Number(args.session_id),session_generation:Number(args.session_generation)||0,offset:Number(args.offset)||0,terminal:args.terminal===true}):await core('workspace.tool_image',{...scope,image_id:String(args.image_id||'')});
   assert();hub.assertScope(record.key,args);if(record.binding.core_epoch!==epoch)throw Error('记录所属Core已更新');return result;
  }
  if(method==='document'&&record.kind==='document')return core('workspace.document',{task_id:record.binding.task_id,id:record.document_id});
  if(method==='halo'&&args.action==='read')return invoke(method,args,record.window);
  if(method==='halo'&&args.action==='reset'&&record.kind==='settings')return invoke(method,args,record.window);
  if(method==='programWallpaper')return invoke(method,{...args,program:record.kind},record.window.host||owner(),record.window.webContents);
  if(method==='profile')return invoke(method,args,record.window);
  if(method==='builtinRole'&&['contacts','conversation','settings'].includes(record.kind))return invoke(method,args,record.window.host||owner());
  if(method==='appearance'&&args.action==='os_appearance_read'){
   const value=await invoke(method,args,record.window);
   if(record.kind==='settings'&&!chrome)return value;
   if(value?.ok===false)return {ok:false,code:value.code,error:value.error};
   return publicAppearance(value)||{ok:false,error:'外观配置无法读取'};
  }
  if(record.kind==='hub'&&method==='hub')return invoke('hub',args,record.window.host||owner(),record.window.webContents);
  if(record.kind==='settings'&&SETTINGS.has(method)){
   const result=await invoke(method,args,record.window.host||record.kind==='settings'&&owner()||record.window,record.window.webContents);
   if(successful(result)&&(method==='saveProfile'||method==='appearance'&&args.action==='os_appearance_update'||method==='onboard'&&!['onboarding_status','onboarding_draft','onboarding_parameters','onboarding_catalog'].includes(args.action))){
    owner()?.webContents.send('workspace:settingsChanged',{method});for(const other of records.values())send(other,'settingsChanged',{method});
   }
   return result;
  }
  throw Error('这个扩展不支持该操作');
 }
 const listener=async(event,payload={})=>{try{const record=fromEvent(event),method=String(payload.method||''),chrome=event.sender===record.window.host?.webContents;
  if(chrome&&method==='agentDraftPrepared')return record.shellDrafts.acknowledge(event.sender,payload.args);
  if(chrome&&!['describe','dock','minimizeWindow','toggleMaximize','closeWindow','profile','appearance','program','programMenu','systemMessage','systemBell','systemNoticeSurface','browserNavigation','browserTitlebar'].includes(method))throw Error('窗口标题栏不支持该操作');if(chrome&&method==='appearance'&&payload.args?.action!=='os_appearance_read')throw Error('窗口标题栏只读取外观');return await call(record,method,payload.args||{},chrome);}catch(error){return {ok:false,error:String(error.message)};}};
 ipcMain.handle('extension:invoke',listener);
 const awake=(event,value)=>{const record=[...records.values()].find(r=>!r.window.isDestroyed()&&r.window.webContents===event.sender&&appSpec(r.kind));if(!record)return;record.awake=value===true;scheduleSleep(record);};
 ipcMain.on('plugin:awake',awake);
 return {
  async prepareAgentDrafts(){
   const results=await Promise.allSettled([...records.values(),...shells.values()].map(prepareAgent));
   const failed=results.find(result=>result.status==='rejected');if(failed)throw failed.reason;
  },
  resumeAgentDrafts(){for(const record of [...records.values(),...shells.values()])resumeAgent(record);},
  async prepareContactDrafts(){
   const results=await Promise.allSettled([contactDrafts.prepare(),...[...records.values()].filter(r=>r.privateDrafts).map(r=>r.privateDrafts.prepare())]);
   const failure=results.find(result=>result.status==='rejected');if(failure)throw failure.reason;
  },
  resumeContactDrafts(){contactDrafts.resume();for(const r of records.values())r.privateDrafts?.resume();},
  // Control owns its service and loading; the shared surface host owns native
  // placement. Moving this record never releases or restarts that service.
  attachShell({kind,host,control}){
   const title=programIdentities[kind]?.name||kind;
   if(Object.hasOwn(programIdentities,kind)){host.setIcon(programIcon(kind));host.setTitle(title);setProgramWindowIdentity(host,kind,electron.nativeImage);}
   const record={key:kind,kind,title,placement:'detached',visible:true,external:true,control,window:{host,hostURL:page('settings-window.html'),webContents:host.webContents,isDestroyed:()=>host.isDestroyed()}};
   shells.set(host.id,record);const release=()=>{record.programOverlay?.close();record.programOverlay=null;shells.delete(host.id);};host.once('closed',release);
   return Object.assign(release,{prepare:()=>prepareAgent(record),resume:()=>resumeAgent(record)});
  },
  nativePage({key,title,url,webPreferences}){
   if(key!=='link'||records.has(key))throw Error('原生页面已存在或类型无效');
   const record={key,kind:key,title:programIdentities[key]?.name||title,native:true,webPreferences,placement:'attached',visible:false,requested:false};records.set(key,record);
   const window=makeWindow(record,url);
   return {view:window.view,shown:()=>record.visible,layout({visible,bounds}){
    if(window.isDestroyed())return;
    if(record.placement==='detached')return;
    if(visible&&bounds)window.setSurface(bounds);
    record.requested=!!visible;markVisible(record,!!visible&&usable());
    if(record.visible)window.showInactive();else window.hide();
   },destroy(){record.destroying=true;window.destroy();}};
  },
  ready(key){return records.get(key)?.ready;},
  noticeWindow(id){
   for(const record of [...records.values(),...shells.values()]){
    const host=record.window.host;
    if(record.visible&&host?.id===id&&!host.isDestroyed())return host;
   }
  },
  noticeCounts(value){
   for(const record of [...records.values(),...shells.values()]){
    const host=record.window.host;
    if(host&&!host.isDestroyed())host.webContents.send('extension:noticeCount',value);
   }
  },
  contents(key){return records.get(key)?.window.webContents;},
  window(key){return records.get(key)?.window;},
  releasePage(key,eligible){const r=records.get(key);return r?releaseSaved(r,eligible):{ok:true};},
  closePage(key){const r=records.get(key);return r?closeView(r):{ok:true};},
  registerGroup(group){
   if(group&&!/^[a-f0-9]{32}$/.test(group.id||''))throw Error('群聊标识无效');
   const chatTarget=group?{kind:'group',id:group.id}:{kind:'growth'};
   const key=group?'group:'+group.id:'public:eyra-growth';
   const title=group?String(group.name||'群聊').slice(0,120):'Aieyra OS 共创群';
   conversations.set(key,{key,kind:'contacts',chatTarget,title});
   const record=records.get(key);if(record){record.title=title;notify(record);}
   return key;
  },
  registerConversation(row){if(!/^[a-f0-9]{32}$/.test(row?.id||''))throw Error('智能体标识无效');const key='conversation:'+row.id;conversations.set(key,{key,kind:'conversation',agent_id:row.id,title:String(row.title||'智能体').slice(0,120)});const record=records.get(key);if(record){record.title=String(row.title||'智能体');notify(record);}return key;},
  open,detach(args){const record=getOrCreate(String(args.key||''));return record?.then?record.then(r=>detach(r,args)):detach(record,args);},dock(args){const record=records.get(String(args.key||''));if(!record)throw Error('扩展窗口尚未打开');return dock(record);},
  publish(rows){
   const next=new Map();for(const row of Array.isArray(rows)?rows.slice(0,64):[]){if(!row||typeof row.key!=='string'||row.key.length>512||!['agent','plan','document'].includes(row.kind)||!validBinding(row.binding))continue;if(row.kind==='agent'&&row.key!==bindingKey(row.binding))continue;if(row.kind==='document'&&!/^[a-f0-9]{32}$/.test(row.document_id||''))continue;next.set(row.key,{kind:row.kind,key:row.key,title:String(row.title||'Agent').slice(0,120),state:String(row.state||''),phase:String(row.phase||''),summary:String(row.summary||'').slice(0,160),binding:{...row.binding},...(row.document_id?{document_id:row.document_id}:{})});}
   catalog=next;refreshRails();return {ok:true,count:catalog.size};
  },
  state(){return {ok:true,owner_window_id:owner()?.id,windows:[...records.values()].map(state),rails:[...rails.values()].map(r=>({side:r.side,visible:r.visible,layout:r.layout})),overflow,observation:hub.counts};},
  context({page:next}={}){const page=String(next||'home');if(page!==contextPage){contextPage=page;contextRevision++;}refreshRails();return {ok:true};},
  setInset(x){if(x===workspaceInset)return;workspaceInset=x;for(const record of records.values())if(embedded(record)&&record.kind!=='home')record.window.setInset(x);},
  present(payload,authorizeSurface){
   const {key,view}=payload,apply=()=>this.surface(payload,{guardContext:true});
   // Link uses a native view, but its authorization can also finish after a route change.
   if(key==='link'){
    const revision=contextRevision,record=records.get(key);
    return authorizeSurface(()=>!closed&&contextPage===key&&contextRevision===revision&&records.get(key)===record?apply():{ok:true,skipped:true});
   }
   if(!appSpec(key)){
    const revision=contextRevision,record=records.get(key),identity=surfaceView(record);
    const requireContext=typeof key==='string'&&(key.startsWith('conversation:')||key==='contacts');
    const stillValid=()=>!closed&&contextRevision===revision&&(!requireContext||contextPage===key)&&records.get(key)===record&&surfaceView(record)===identity&&
     (!record||(!record.failed&&!record.destroying&&!record.releasePromise&&!record.window.isDestroyed()&&record.placement==='attached'));
    if(!stillValid())return {ok:true,skipped:true};
    return authorizeSurface(()=>stillValid()?apply():{ok:true,skipped:true});
   }
   if(closed||contextPage!==key)return {ok:true,skipped:true};
   const record=records.get(key),identity=surfaceView(record),revision=contextRevision;
   if(view&&view!==identity)return {ok:true,skipped:true,staleView:true};
   // The authorization fallback can yield to a different route or a renderer
   // reload. A rectangle from the old page must never reveal the new view.
   const current=()=>!closed&&contextRevision===revision&&records.get(key)===record&&surfaceView(record)===identity&&
    (!record||(!record.failed&&!record.destroying&&!record.releasePromise&&!record.window.isDestroyed()&&record.placement==='attached'));
   if(!current())return {ok:true,skipped:true,staleView:!!view&&!!record?.releasePromise};
   if(view&&record?.surfaceAdmission?.())return apply();
   return authorizeSurface(canPresent=>{
    if(!current())return {ok:true,skipped:true,staleView:!!view&&contextRevision===revision&&(surfaceView(records.get(key))!==identity||!!record?.releasePromise)};
    if(record&&view)record.surfaceAdmission=canPresent;
    return apply();
   });
  },
  surface({visible,bounds,key='settings',overlayClearance,prepare=false}={}, {guardContext=false}={}){
   if(visible&&appSpec(key)){
    // Verification can finish after the main renderer has selected another
    // page. Only the current page may retire or cover a native view.
    if(guardContext&&contextPage!==key)return {ok:true,skipped:true};
    if(!records.has(key)){
     const created=getOrCreate(key);
     if(created?.then)return created.then(()=>this.surface({visible,bounds,key,overlayClearance,prepare},{guardContext}));
    }
   }
   const record=records.get(key);if(!record||!embedded(record)||record.placement!=='attached')return {ok:true};
   const previousClearance=record.overlayClearance;
   if(visible||prepare){
    const main=owner(),zoom=main.webContents.getZoomFactor(),[width,height]=main.getContentSize();
    if(!bounds||!['x','y','width','height'].every(k=>Number.isFinite(bounds[k]))||bounds.width<=0||bounds.height<=0)throw Error('设置显示区域无效');
    const x=Math.max(0,Math.ceil(bounds.x*zoom)),y=Math.max(0,Math.ceil(bounds.y*zoom));
    const right=Math.min(width,Math.floor((bounds.x+bounds.width)*zoom)),bottom=Math.min(height,Math.floor((bounds.y+bounds.height)*zoom));
    if(right<=x||bottom<=y){
     // A final resize can arrive after the owning surface has been hidden.
     if(width<=0||height<=0||!usable())return {ok:true,prepared:false,skipped:true,pendingBounds:true};
     throw Error('设置显示区域超出主窗口');
    }
    if(key==='settings'){
     const scale=zoom/record.window.webContents.getZoomFactor();
     record.overlayClearance={bottom:Math.min(bounds.height,Math.max(0,Number(overlayClearance?.bottom)||0))*scale,
      ...(Number.isFinite(overlayClearance?.right)?{left:overlayClearance.left*scale,right:overlayClearance.right*scale}:{wide:overlayClearance?.wide===true})};
    }
    record.window.setSurface({x,y,width:right-x,height:bottom-y});
    if(key==='settings'&&(prepare||record.workspaceBackdrop)){
     record.workspaceBackdrop=true;
     const backdrop=settingsBackdrop(record);
     if(record.lastBackdrop?.generation!==record.loadGeneration||record.lastBackdrop?.left!==backdrop.left||record.lastBackdrop?.top!==backdrop.top){record.lastBackdrop={...backdrop,generation:record.loadGeneration};send(record,'workspaceBackdrop',backdrop);}
    }
    if(prepare){
     if(key!=='settings'||!usable())return {ok:true,prepared:false};
     if(record.visible)return {ok:true,prepared:true};
     const window=record.window,contents=window.webContents;
     const viewport=[record.loadGeneration,x,y,right,bottom,zoom,contents.getZoomFactor()].join('/');
     if(record.preparedViewport===viewport)return {ok:true,prepared:true};
     // Already mounted settings view only needs a layout sync; skip the double-rAF JS roundtrip on subsequent opens.
     if(record.preparedOnce&&record.preparedGeneration===record.loadGeneration){
      record.preparedViewport=viewport;
      return {ok:true,prepared:true};
     }
     // The editor paints at its real size before moving into the workspace.
     return prepareSettingsFrame(record,viewport,usable);
    }
    // Transparent program pages share the same content rectangle. Retire the
    // outgoing native view in this IPC turn so its controls cannot show through.
    for(const prior of records.values()){
     if(record.kind==='home'||prior===record||!prior.visible||prior.placement!=='attached'||prior.kind==='home'||!embedded(prior))continue;
     prior.requested=false;markVisible(prior,false);prior.window.hide();notify(prior);
    }
   }
   const requested=visible===true,showing=requested&&usable();
   // A resize carries geometry and optional footer clearance. Only a change in
   // actual visibility needs to notify the module roster and its observers.
   if(record.requested===requested&&record.visible===showing&&record.window.isVisible()===showing&&!record.window.preparing){
    if(key==='settings'&&JSON.stringify(previousClearance)!==JSON.stringify(record.overlayClearance))send(record,'state',state(record));
    return {ok:true,...state(record)};
   }
   record.requested=requested;markVisible(record,showing);
   if(record.visible)record.window.showInactive();else record.window.hide();
   if(record.kind==='settings'&&record.visible&&!offscreen&&!displayDebug)record.window.webContents.focus();
   if(record.window.preparing){record.window.preparing.cancel?.();record.window.prepareSurface(false);}
   if(record.kind==='settings'&&!record.window.isDestroyed()&&!record.window.webContents.isDestroyed?.())record.window.webContents.setBackgroundThrottling?.(true);
   if(record.kind==='settings'&&showing&&!record.preparedOnce){record.preparedOnce=true;record.preparedGeneration=record.loadGeneration;}
   notify(record);return {ok:true,...state(record)};
  },
  // Hover never creates or presents a native page. Open surfaces can supply live frames;
  // parked ones retain their last frame, and the renderer paints the module's default before first use.
  async preview(key){
   const record=records.get(String(key||''));
   if(!record||record.window.isDestroyed())return {ok:true,available:false,running:false};
   const window=record.window;
   return {...await desk.preview(record.key,window.webContents,{ready:record.ready,cached:!record.visible,
    isCurrent:()=>records.get(record.key)===record&&!window.isDestroyed()}),title:record.title,running:true};
  },
  deskChanged(){if(!desk?.active())desk?.restoreAll();for(const record of records.values())if(record.kind!=='rail')send(record,'state',state(record));onChange();},
  broadcast(name,value){for(const record of [...records.values(),...shells.values()])send(record,name,value);},
  close(){if(closed)return;closed=true;for(const r of shells.values())r.programOverlay?.close();shells.clear();for(const record of records.values())clearTimeout(record.sleepTimer);stopTheme?.();clearTimeout(layoutTimer);for(const event of events)owner()?.removeListener(event,scheduleLayout);for(const event of hideEvents)owner()?.removeListener(event,ownerHidden);for(const event of screenEvents)screen.removeListener(event,screenChanged);ipcMain.removeHandler('extension:invoke');ipcMain.removeListener('plugin:awake',awake);hub.close();for(const record of [...records.values(),...rails.values()]){rememberSettings(record);record.destroying=true;if(!record.window.isDestroyed())record.window.destroy();}records.clear();rails.clear();},
 };
}
// A hidden Chromium view can suspend rAF and web font completion. Require
// the editor's own ready flag, then measure the mounted editor at its real
// size if a compositor frame has still not arrived after several frames.
let settingsAttempt=0;
function settingsFirstLayout(cancelEvent){
 return new Promise((resolve,reject)=>{
  const owner=document.getElementById('status-anchor');
  let deadline,fallback,frame,resize,started=false,done=false,checks=0;
  const observer=new MutationObserver(start);
  function cleanup(){
   observer.disconnect();resize?.disconnect();clearTimeout(deadline);clearTimeout(fallback);cancelAnimationFrame(frame);
   document.removeEventListener?.(cancelEvent,cancel);
  }
  function cancel(){if(!done){done=true;cleanup();resolve(false);}}
  function finish(){
   if(done)return;
   const editor=document.getElementById('onboarding'),rect=editor?.getBoundingClientRect();
   if(!rect?.width||!rect?.height||innerWidth<=0||innerHeight<=0){
    // Wake once on a positive size, even between the last probe and the deadline.
    if(editor&&resize===undefined&&typeof ResizeObserver==='function'){
     resize=new ResizeObserver(([entry])=>{
      if(done||!resize||!entry?.contentRect.width||!entry.contentRect.height||innerWidth<=0||innerHeight<=0)return;
      resize.disconnect();resize=null;finish();
     });
     resize.observe(editor);
    }
    return;
   }
   done=true;cleanup();resolve(true);
  }
  // A mounted editor can still have a zero-sized viewport. Keep one timer
  // until layout settles, at most 24 timer probes before the 5 s deadline.
  function measure(){
   if(done)return;
   finish();
   if(!done&&++checks<24)fallback=setTimeout(measure,200);
  }
  function start(){
   if(done||started||owner?.dataset.ready!=='true')return;
   started=true;observer.disconnect();
   fallback=setTimeout(measure,200);
   const paint=()=>{if(!done)frame=requestAnimationFrame(finish);};
   document.fonts.ready.then(paint,paint);
  }
  deadline=setTimeout(()=>{
   done=true;cleanup();reject(Error('设置页面准备超时'));
  },5000);
  document.addEventListener?.(cancelEvent,cancel);
  if(owner)observer.observe(owner,{attributes:true,attributeFilter:['data-ready']});
  start();
 });
}

function prepareSettingsFrame(record,viewport,usable){
 const window=record.window,generation=record.loadGeneration;
 const previous=window.preparing;
 if(previous?.viewport===viewport&&previous.promise)return previous.promise;
 previous?.cancel?.();
 let timeout,pendingFrame,aborted=false;
 const cancelEvent=JSON.stringify('aieyra-settings-cancel-'+(++settingsAttempt));
 const preparation={viewport};
 const cancelled=new Promise(resolve=>{preparation.cancel=()=>{aborted=true;resolve(false);};});
 const current=()=>!aborted&&!window.isDestroyed()&&window.preparing===preparation&&
  record.placement==='attached'&&record.loadGeneration===generation&&usable();
 const restoreThrottling=()=>{
  if(!window.preparing&&!window.isDestroyed()&&!window.webContents?.isDestroyed?.())window.webContents?.setBackgroundThrottling?.(true);
 };
 const release=()=>{
  if(!window.isDestroyed()&&window.preparing===preparation)window.prepareSurface(false);
  restoreThrottling();
 };
 // A corner-clipped preparing view can be background-throttled by Chromium, stalling rAF/timers past the 5 s deadline.
 if(!window.isDestroyed()&&!window.webContents?.isDestroyed?.())window.webContents?.setBackgroundThrottling?.(false);
 window.prepareSurface(preparation);
 window.once('closed',preparation.cancel);
 // Give the renderer's own 5 s deadline a 500 ms margin so live renderer probes settle and clean up observers first.
 const deadline=new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('设置首帧准备超时')),5500);});
 const ready=Promise.resolve().then(async()=>{
  if(!current())return false;
  pendingFrame=window.webContents.mainFrame;
  try{return await window.webContents.executeJavaScript('('+settingsFirstLayout.toString()+')('+cancelEvent+')');}
  finally{pendingFrame=null;}
 });
 preparation.promise=Promise.race([cancelled,ready,deadline]).then(prepared=>{
  if(!prepared||!current()){release();return {ok:true,prepared:false};}
  record.preparedViewport=viewport;
  record.preparedOnce=true;
  record.preparedGeneration=generation;
  return {ok:true,prepared:true};
 },error=>{
  const active=current();
  release();
  if(!active)return {ok:true,prepared:false};
  throw error;
 }).finally(()=>{
  clearTimeout(timeout);window.removeListener('closed',preparation.cancel);
  restoreThrottling();
  // The host may finish before its renderer. Address only the pending attempt
  // on the original frame. A detached document has its own deadline.
  if(pendingFrame)try{
   void pendingFrame.executeJavaScript('document.dispatchEvent(new Event('+cancelEvent+'))').catch(()=>{});
  }catch{}
 });
 return preparation.promise;
}

// A detached room has two documents. Neither the shell load nor the first
// visibility event means that the target conversation is on screen yet.
function prepareDetachedRoom(record,present,timeout=3000){
 const win=record.window,host=win.host,generation=record.loadGeneration;
 let shell=false,room=false,resolve,reject;
 const promise=new Promise((ok,fail)=>{resolve=ok;reject=fail;});
 const opening=record.roomOpening={promise,mounted(){room=true;if(shell)finish();}};
 const shellReady=()=>{shell=true;if(room)finish();};
 const cancel=()=>finish(Error('群聊窗口已变化，请重新打开。'));
 function finish(error){
  if(record.roomOpening!==opening)return;
  record.roomOpening=null;clearTimeout(deadline);
  win.off('host-ready',shellReady);win.off('host-error',finish);
  for(const event of ['host-changing','hide','closed'])win.off(event,cancel);
  if(error)return reject(error);
  if(record.loadGeneration!==generation||record.destroying||record.failed||!record.visible||
     !record.requested||win.host!==host||win.isDestroyed()||host.isDestroyed())return reject(Error('群聊窗口已关闭。'));
  try{present();resolve();}catch(e){reject(e);}
 }
 // An older renderer or a slow connection must never leave a hidden window.
 const deadline=setTimeout(finish,timeout);
 win.once('host-ready',shellReady);win.once('host-error',finish);
 for(const event of ['host-changing','hide','closed'])win.once(event,cancel);
 void record.ready.catch(finish);
 void promise.catch(()=>{});
 win.stageDetached();
 return promise;
}

module.exports={createExtensions,prepareSettingsFrame,prepareDetachedRoom};

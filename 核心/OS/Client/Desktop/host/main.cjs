// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: path; fs; crypto; decodeImage; initial; moduleEnv; root; installation; landCoreOnly; updatesEnabled; attachmentStore; imageLibrary; tipWindow; deskPark; runtimeReady; startupModule; mainHidden; composerDraft; prepareComposerClose; albumAttachments; conversationStores; conversationStore; conversationCall; readProgramProjection; descriptor; themeLibrary; canvasProgram; centerMonitor; workspaceProgram; codingService; codingDrafts; codingProgram; offscreen; hostTrace; profile; page; showWorkspaceWindow; linkWorking; core; nativeAdapters; nativeVerification; nativePrograms; closeServices; shutdown; quitPreparing; startShutdown; requestQuit; profileStore; haloStore; appearanceStore; promptEditor; trusted; exposedHandlers; previews; previewStore; previewSession; openPreview; dialogPages; pageDialogReady; allowPageDialog; askPageDialog; expose; startupFailed
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/main.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const { app, BrowserWindow, ipcMain, dialog, nativeImage, shell, session, safeStorage, protocol } = require('electron');
app.commandLine.appendSwitch('disable-background-networking');
// Visible WebContentsViews can be classified as occluded on Windows.
if(process.platform==='win32'){
 const existing=typeof app.commandLine.getSwitchValue==='function'?app.commandLine.getSwitchValue('disable-features'):'';
 app.commandLine.appendSwitch('disable-features',[existing,'CalculateNativeWinOcclusion'].filter(Boolean).join(','));
}
protocol.registerSchemesAsPrivileged([{scheme:'aieyra-resource',privileges:{standard:true,secure:true,supportFetchAPI:true}},{scheme:'aieyra-theme',privileges:{standard:true,secure:true,corsEnabled:true}}]);
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');
const { validateDescriptor, requestCore } = require('./bridge.cjs');
const { createAttachmentStore } = require('./attachments.cjs');
const {createImageLibrary,createImageCodec}=require('./image-library.cjs');
const decodeImage=createImageCodec(nativeImage);

const appStartedAt=Date.now();
const initial = validateDescriptor(
  JSON.parse(process.env.AIEYRA_WORKSPACE_BRIDGE || '{}'),
);
delete process.env.AIEYRA_WORKSPACE_BRIDGE;
// 仅模块子进程获得已验证 CORE 的生命周期证明，普通 Shell 不继承。
// 安装级开关在启动时加载；请求设置与提示词各自按请求边界加载。
const root = path.resolve(initial.root),
  config = path.resolve(initial.config);
// Test the CPU renderer only on an isolated demo, before Electron is ready.
if(process.env.AIEYRA_FOREGROUND_DEMO===config&&process.env.AIEYRA_AIDEBUG_SOFTWARE==='1')app.disableHardwareAcceleration();
const edition=require('./edition.cjs').readRuntimeEdition({build:initial.build,hostDir:__dirname});
const productName=edition.product;
if(productName!=='Aieyra OS')app.setName(productName);
const {appId,setProgramWindowIdentity}=require('./windows-program-identity.cjs');
const {MODULES:desktopModules}=require('./module-catalog.cjs');
const officialPrograms=require('../../../Program/official/catalog.cjs');
const hasProgram=id=>!!officialPrograms.find(id);
if(process.platform==='win32')app.setAppUserModelId(appId('home'));
// AI-CHAIN: desktop.ipc -> core.storage | 绑定当前配置
require('../../../Contracts/storage/profile.cjs').use(config);
const updatesEnabled=edition.can('official-updates')&&require('../src/resources.cjs').read('运行参数.json').official_updates_enabled===true;
const attachmentStore=createAttachmentStore(config,{managed:true,owner:initial.session_id,decodeImage});
const imageLibrary=createImageLibrary(config,{decode:decodeImage});
let tipWindow=null,stopTips=null,moduleRuntime=null,homeContents=null,resolveRuntimeReady,eyraPresence=null,nativeModal=null,activeModulePage='home';
const guardedSessions=new WeakSet();
let deskPark=null,browser=null,browserBridge=null,foregroundDemo=null;
const runtimeReady=new Promise(resolve=>{resolveRuntimeReady=resolve;});
const startupModule=process.env.AIEYRA_OS_OPEN_MODULE||'';
delete process.env.AIEYRA_OS_OPEN_MODULE;
const runtimeHandoffStore=require('./runtime-handoff.cjs');
const startupHandoff=process.env.AIEYRA_FOREGROUND_DEMO===config?null:runtimeHandoffStore.consumeHandoff(config);
let mainHidden=startupHandoff?!startupHandoff.main_open:!!startupModule;
let presentMain;
let handoffPending=null,handoffCommitted=false;
let composerDraft=null,groupDraftStore=null,composerClose=null,preparedCloseID=null;
async function prepareComposerClose({keepAlive=false,resume=keepAlive}={}){
 await canvasProgram?.prepareClose();
 await codingDrafts.prepare();
 await Promise.all([...conversationDrafts.values()].map(store=>store.flush()));
 if(!composerDraft)return true;
 if(!win||win.isDestroyed()||homeContents?.isCrashed()){await (keepAlive?composerDraft.flush():composerDraft.close());return true;}
 if(composerClose)return composerClose.promise;
 const id=crypto.randomUUID();let settle;
 const promise=new Promise(resolve=>{settle=resolve;});
 const timer=setTimeout(()=>{composerClose=null;win?.webContents?.send('workspace:composerCloseResume',{id});win?.webContents?.send('workspace:notice','草稿保存尚未确认，窗口已保留，请稍后再关闭。');settle(false);},15000);
 composerClose={id,promise,resolve:ok=>{clearTimeout(timer);composerClose=null;settle(ok);}};
 win.webContents.send('workspace:composerPrepareClose',{id});
 const ready=await promise;
 try{if(ready){await groupDraftStore?.flush();await Promise.all([...conversationDrafts.values()].map(store=>store.flush()));await (keepAlive?composerDraft.flush():composerDraft.close());if(keepAlive&&resume)win.webContents.send('workspace:composerCloseResume',{id});else preparedCloseID=id;}return ready;}
 catch(error){win?.webContents?.send('workspace:composerCloseResume',{id});throw error;}
}
async function albumAttachments(result){
 if(result.attachments?.some(a=>a.kind==='image'))try{await imageLibrary.importFiles(result.attachments);}catch(e){result.warnings=[...(result.warnings||[]),'附件已保留，相册暂未收录：'+e.message];}
 return result;
}
const conversationStores=new Map(),conversationDrafts=new Map();
let linkParticipation;
function conversationStore(id){if(!/^[a-f0-9]{32}$/.test(id||''))throw Error('智能体标识无效');if(!conversationStores.has(id))conversationStores.set(id,createAttachmentStore(config,{managed:true,owner:id,decodeImage}));return conversationStores.get(id);}
async function conversationCall(p){
  if(p.action==='program_projection')return readProgramProjection(p,true);
  if(p.action==='draft_load'||p.action==='draft_shared_load'){
    const status=await core('workspace.conversation',{action:'status',id:p.id});if(status?.ok===false)return status;
    if(!conversationDrafts.has(p.id))conversationDrafts.set(p.id,require('./composer-draft.cjs').createComposerDraft(config,path.dirname(config),{sessionID:p.id}));
    return p.action==='draft_shared_load'?conversationDrafts.get(p.id).sharedRead():conversationDrafts.get(p.id).open();
  }
  if(p.action==='draft_save'||p.action==='draft_shared_save'){
    const store=conversationDrafts.get(p.id);if(!store)throw Error('会话草稿尚未就绪。');
    return p.action==='draft_shared_save'?store.sharedSave(p):store.save(p);
  }
  if(p.context&&p.action!=='send')throw Error('画布引用只能随消息发送');
  if(p.action==='program_image_jobs'||p.action==='program_image_control'){
    const b=await core('workspace.conversation',{action:'program',program:'workspace'});
    if(b?.ok===false||b.session?.id!==p.id)throw Error('图片任务不属于此程序会话');
    return workspaceProgram().composerImages(p);
  }
  if(p.action==='program_references'||p.action==='send'&&p.context){
    try{
      if(!p.project_id||!p.id)throw Error('画布引用需要先打开所属项目');
      // Resolve the actual session on the host. A caller cannot pick its role via the payload.
      let owner=false;
      for(const program of ['executor','workspace']){
        const bound=await core('workspace.conversation',{action:'program',program,project_id:p.project_id});
        if(bound?.ok!==false&&bound.session?.id===p.id){owner=true;break;}
      }
      if(!owner)throw Error('画布引用不属于此项目会话');
      const chat=workspaceProgram().chat;
      if(p.action==='program_references')return await chat.options(p);
      const {context,...message}=p;
      const facts=await chat.context(p.project_id,context);
      p={...message,message:String(message.message||'')+facts};
    }catch(error){
      if(p.action==='send')return {ok:false,error:error.message,send_rejection:true};
      throw error;
    }
  }
  if(p.action==='group_post'){
    try{return await core('workspace.conversation',p);}
    catch(error){if(error.send_delivery==='unknown')return {ok:false,delivery:'unknown',error:String(error.message)};throw error;}
  }
  if(p.action!=='send'){
    const result=await core('workspace.conversation',p);
    if(linkParticipation&&result?.ok!==false){
      if(p.action==='program_open'&&p.program==='link'&&!p.project_id&&!p.home_session)
        await linkParticipation.attach(result).catch(()=>linkParticipation.clear(result?.session?.id));
      if(p.action==='snapshot')return linkParticipation.project(p.id,result);
      if(p.action==='session_delete')linkParticipation.clear(p.id);
    }
    if(p.action==='session_delete'&&result?.ok!==false){await extensions?.releasePage('conversation:'+p.id);conversationStores.delete(p.id);}
    // Iris activity is project-scoped and reported directly to Link. Contacts
    // retain the actual Aria/Mira state even while a drawing order is running.
    return result;
  }
  const onAccepted=linkParticipation?.send(p);
  const refs=conversationStore(p.id).references;await refs.pinSend(p.request_id,(p.attachments||[]).map(a=>a.sha256));
  let browserOwner=p.id;
  if(browser){
    const binding=await core('workspace.conversation',{action:'program',program:'browser'});
    if(binding?.ok!==false&&binding.session?.id===p.id){
      browserOwner='program/browser';
    }
  }
  let accepted=false;
  const commit=async()=>{
    const result=await core('workspace.conversation',p);
    accepted=result?.ok!==false;return result;
  };
  try{
    const result=browser?await browser.userMessage(browserOwner,commit,p.request_id):await commit();
    if(accepted){
      await refs.settleSend(p.request_id);
      if(onAccepted)await onAccepted();
    }
    return result;
  }catch(error){
    if(accepted||error.send_delivery==='unknown')return {ok:false,delivery:'unknown',error:String(error.message)};
    throw error;
  }
}
async function readProgramProjection(p,conversation=false){
  const receipt=conversation?await core('workspace.conversation',{action:'receipt',id:p.id,call_id:p.call_id,receipt_generation:p.receipt_generation}):await core('workspace.receipt',{task_id:p.task_id,agent_id:p.agent_id,generation:p.generation,core_epoch:p.core_epoch,id:p.call_id,receipt_generation:p.receipt_generation});
  if(receipt?.ok===false)return receipt;
  const parse=v=>{if(typeof v==='string'){try{return JSON.parse(v);}catch{return {};}}return v||{};};
  const input=parse(receipt.input);
  const tool=receipt.tool||receipt.title||'',name=tool==='toolbox'?input.name:tool,args=tool==='toolbox'?parse(input.arguments):input;
  if(name==='browser'){
    const raw=parse(receipt.output),data=parse(raw.data||raw),out=parse(data.result||data);
    const id=out.tab_id||args.tab_id;
    return id&&browser?browser.projection(id,{owner:conversation?p.id:p.task_id,metadataOnly:p.metadata_only===true}):{ok:true,available:false};
  }
  if(name==='agents'&&/^(contacts|contact|contact_create|contact_update|contact_delete|session_create|session_delete|sessions|program|programs)$/.test(args.action||'')){
    // The actual contact service is the source; projection cannot edit or execute.
    const rows=await core('workspace.conversation',{action:'contacts'});
    if(!Array.isArray(rows))return rows;
    const confirm=conversation?await core('workspace.conversation',{action:'receipt',id:p.id,call_id:p.call_id,receipt_generation:p.receipt_generation}):await core('workspace.receipt',{task_id:p.task_id,agent_id:p.agent_id,generation:p.generation,core_epoch:p.core_epoch,id:p.call_id,receipt_generation:p.receipt_generation});
    if(confirm?.ok===false)return confirm;
    return {ok:true,program:'contacts',available:true,contacts:rows.map(c=>({id:c.id,name:c.name,description:c.description,program:c.program,model_id:c.model_id,active:c.active,sessions:(c.sessions||[]).map(s=>({id:s.id,title:s.title,state:s.state,generation:s.generation}))}))};
  }
  return {ok:true,available:false};
}
let descriptor = initial,
  modPackages, plugins, win, officialAccount,  cloudUpdates, communityBridge, managedUpdates, forumSync, starting, surface, moduleDock, extensions,foldedOverlay,surfaceMenu,fileDrops,moduleDragPreview;
let themeLibrary=null;
let wallpaperMotion=null;
let centerMonitor=null, issueReports=null;
let canvasProgram=null,canvasWindows;
const {canvasPage,createCanvasWindows}=require('./canvas-windows.cjs');
const workspaceOwner=()=>extensions?.window('workspace')?.host||win;
const officialRequire=relPath=>{
 const target=path.resolve(__dirname,relPath);
 if(!fs.existsSync(target))throw Error('当前研发版未包含可选模块：'+relPath);
 return require(target);
};
function workspaceProgram(){
 if(!edition.can('workspace.canvas'))throw Error('此版本未启用 Workspace');
 if(!canvasProgram){
  const {privatePath}=require('../src/paths.cjs');
  const {createClipboardBridge}=require('../../../Program/workspace/clipboard.cjs');
  const {createWorkspaceProgram}=require('../../../Program/workspace/desktop.cjs');
  const dataRoot=path.join(privatePath(config,'programs'),'workspace');
  const isolated=offscreen||!!process.env.AIEYRA_DEMO_SCENE||process.env.AIEYRA_UI_PROBE||process.env.AIEYRA_AIDEBUG_PROBE;
  canvasProgram=createWorkspaceProgram({
   dataRoot,decodeImage,generatedRoot:privatePath(config,'generated_images'),
   // Fresh or redirected Windows profiles may have no Downloads known
   // folder. Resolve it only for a user export, never to open a workspace.
   downloads:isolated?path.join(dataRoot,'exports'):()=>app.getPath('downloads'),
   ...createClipboardBridge({clipboard:require('electron').clipboard,rpc:p=>core('workspace.canvas_clipboard',p),owner:workspaceOwner}),
   // Only the verified project-owned asset supplied by the canvas store reaches the OS.
   trashItem:async file=>{
    if(isolated)throw Error('隔离演练不操作系统回收站');
    await shell.trashItem(file);
   },
   imageCall:p=>core('workspace.program_images',p),
   // Project overrides never use the global 'thinking' or 'context' writes.
   irisPool:()=>core('settings',{action:'pool',op:'view'}),
   irisThinking:(id,selection)=>core('settings',{...selection,action:'pool',op:'agent_thinking',id}),
   irisUsage:(session,since)=>require('./request-records.cjs').irisUsage(require('../src/paths.cjs').dataDir(config),session,since>0?since:appStartedAt),
   navigation:p=>core('workspace.project_navigation',p),
   chooseExport:async()=>{
    if(isolated)return '';
    const pick=await dialog.showOpenDialog(workspaceOwner(),{properties:['openDirectory','createDirectory'],title:'保存原图',buttonLabel:'在此保存副本'});
    return pick.canceled?'':pick.filePaths[0];
   },
   chooseSource:async()=>{
    if(isolated)return '';
    const pick=await dialog.showOpenDialog(workspaceOwner(),{properties:['openDirectory'],title:'关联项目目录',buttonLabel:'允许 Aria 与 Mira 读取项目结构'});
    return pick.canceled?'':pick.filePaths[0];
   },
   notify:payload=>canvasWindows?.notifyOrder(payload)
  });
 }
 return canvasProgram;
}
let codingService=null;
const codingDrafts=require('./program-drafts.cjs').createProgramDrafts({contents:()=>extensions?.contents('coding')});
// Coding is a view of Core's managed group; the page names an action and never a session.
function codingProgram(){
 if(!codingService)codingService=officialRequire('../../../Program/official/coding/service.cjs').createCodingProgram({conversation:conversationCall,profile:()=>profileStore.read(),attachment:p=>exposedHandlers.get('conversationAttachment')(p,extensions?.window('coding')?.host||win),
  projectFiles:require('./project-files.cjs').createProjectFiles({dataRoot:path.join(require('../src/paths.cjs').privatePath(config,'runtime'),'programs','coding'),trashItem:file=>shell.trashItem(file)}),
  resolveMentions:scope=>workspaceProgram().referenceOptions({projectId:scope?.projectId}),
  canvas:(scope,action,p)=>{if(!['projects','references'].includes(action))throw Error('请从工作区操作作品');return workspaceProgram().invoke(action,{...p,projectId:scope?.projectId});},
  chooseProject:async()=>{const selection=await dialog.showOpenDialog(extensions.window('coding')?.host||win,{properties:['openDirectory'],title:'选择编程项目'});return selection.canceled?'':selection.filePaths[0];},
  revealFile:file=>shell.showItemInFolder(file),
  openPage:async()=>{const r=await extensions.open({key:'coding'});if(r.placement!=='detached')surface.navigate('coding');return r;},releasePage:()=>extensions.releasePage('coding')});
 return codingService;
}
const offscreen = process.env.AIEYRA_WORKSPACE_OFFSCREEN === '1';
const {ensureOfficeCanvas,linkProductRoot,createLinkOfficeStatus,startLinkOffice,restartLinkOffice,controlLinkOffice}=require('./link-office-status.cjs');
const officeProduct=desktopModules.some(row=>row.id==='link')?linkProductRoot(root,config):null;
const officeTheme=officeProduct&&require('./together-theme.cjs').createTogetherTheme(config);
const isolatedOffice=process.env.AIEYRA_FOREGROUND_DEMO===config;
const researchOffice=officeProduct&&{
  electron:process.execPath,
  profile:{
    root:path.join(require('../src/paths.cjs').dataDir(config),'Programs','Link Office'),
    project:isolatedOffice?path.join(path.dirname(config),'Project'):path.resolve(root,'../..'),
    port:isolatedOffice?0:17936,
  },
};
// AI-NODE: link.entry | 研发 Link 原生入口 | #dock-link | link.entry, link.placement
// AI-CHAIN: ui.entry -> link.entry | 研发顶栏进入同一原生页面，拆放保持页面身份 | link | link.entry, link.placement
// AI-CHAIN: link.entry -> link.canvas | 环回页面与研发资料归属 | link | link.entry, link.focus, link.reading
// AI-SPEC: link.office-isolation | 独立窗口和 OS 内嵌页共用研发办公室，拒绝复用旧版端口和其他资料 | 知识库/03-无限画布基建与Link融合执行计划.md
const readOffice=officeProduct?createLinkOfficeStatus({productRoot:officeProduct,...researchOffice,includeOffice:true,workspacePage:()=>extensions?.contents('link')}):async()=>null;
let officePending,retryLinkProbe=false,passiveLinkFallback=false;
let handoffState='idle',handoffAttempt=0;
let osLinkSample, linkTeam, lastOSDesks = [];
if(startupHandoff)handoffState='restoring';
function ensureLinkTeam(){
  if(!officeProduct||isolatedOffice||linkTeam)return;
  linkTeam=require(path.join(officeProduct,'product/desktop/os-team.cjs'))
    .publish(researchOffice.profile.root,()=>readOSLinkSeats(true));
}
async function readOSLinkSeats(canvas=false){
  // A single lifecycle snapshot for the hub and Link. No program_open, no
  // transcript reads, and no separate polling request per program.
  if(!osLinkSample)osLinkSample=core('workspace.snapshot',{view:'internal_link'}).then(board=>{
    const sample=require('./link-office-status.cjs').teamSnapshot(board);
    const drawing=canvasProgram?.activity();
    for(const rows of [sample.fixed,sample.canvas]){
      const artist=rows.find(item=>item.id==='iris');
      if(artist&&drawing){
        if(drawing.active)Object.assign(artist,{state:'working',online:true,running:drawing.running});
        if(rows===sample.canvas)artist.areas=drawing.areas;
      }
    }
    lastOSDesks=sample.fixed;
    return sample;
  }).catch(()=>{
    const fixed=lastOSDesks.map(row=>({...row,state:'lost',online:false}));
    return {fixed,canvas:fixed};
  }).finally(()=>{osLinkSample=null;});
  return (await osLinkSample)[canvas?'canvas':'fixed'];
}
async function readProjectKnowledge(query){
  let office=await readOffice();
  if(office?.service_state==='offline'){
    await ensureOfficePage();
    office=await readOffice(true);
  }
  if(!office?.office_id||!/^http:\/\/127\.0\.0\.1:\d+$/.test(office.origin||''))throw Error('办公室暂不可用，请检查 Link 的运行状态');
  const url=new URL('/api/project-knowledge',office.origin);
  if(query)url.searchParams.set('q',query);
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error(response.status===404?'当前办公室版本尚未提供项目地图':'本地办公室暂时无法读取');
  const value=await response.json();
  if(value.office_id!==office.office_id||value.project!=='os')throw Error('办公室已切换，请重新查询');
  return value;
}
async function ensureOfficePage(){
  if(!officeProduct)throw Error('研发版还没有搬入 Link');
  if(officePending)return officePending;
  officePending=(async()=>{
    const current=extensions.contents('link');
    const retry=retryLinkProbe&&!current;
    retryLinkProbe=false;
    const closing=()=>shutdown.started||quitPreparing||!win||win.isDestroyed()||!moduleRuntime.mainOpen;
    let office=await readOffice(!current||current.isDestroyed());
    // Only repeat a timed-out status read before creating the sole restored view.
    // A start command, admission check or navigation has its own lifecycle.
    if(retry&&!closing()&&office?.reason==='office_probe_timeout')office=await readOffice(true);
    if(office?.service_state==='offline'){
      if(retry&&closing())throw Error('Link 窗口恢复已取消');
      await startLinkOffice(officeProduct,researchOffice);
      office=await readOffice(true);
    }
    if(retry&&closing())throw Error('Link 窗口恢复已取消');
    if(!office?.available||!office.origin||!office.office_id)throw Error('Link 办公室暂不可用');
    const url=office.origin+'/';
    if(current&&!current.isDestroyed())return ensureOfficeCanvas(current,url);
    const partition='persist:aieyra-office-canvas';
    const officeSession=session.fromPartition(partition);
    officeSession.setPermissionRequestHandler((_wc,permission,done)=>done(permission==='clipboard-sanitized-write'));
    officeSession.setPermissionCheckHandler(()=>false);
    if(!guardedSessions.has(officeSession)){guardedSessions.add(officeSession);officeSession.on('will-download',event=>event.preventDefault());}
    officeSession.webRequest.onBeforeRequest((details,done)=>{let cancel=true;try{cancel=new URL(details.url).origin!==office.origin;}catch{}done({cancel});});
    const page=extensions.nativePage({key:'link',title:'Aieyra Link',url,webPreferences:{preload:path.join(officeProduct,'product/desktop/link-preload.cjs'),partition,contextIsolation:true,nodeIntegration:false,sandbox:true,additionalArguments:['--aieyra-extension-kind=link','--aieyra-link-cloud']}});
    const contents=page.view.webContents;
    officeTheme.attach(contents);
    contents.setWindowOpenHandler(()=>({action:'deny'}));
    const guardOfficeNav=(event,target)=>{const u=typeof target==='string'?target:event?.url;if(!u||u.split('#')[0]!==url)event.preventDefault();};
    contents.on('will-navigate',guardOfficeNav);
    contents.on('will-redirect',guardOfficeNav);
    contents.on('will-frame-navigate',guardOfficeNav);
    contents.on('will-attach-webview',event=>event.preventDefault());
    try{
      await ensureOfficeCanvas(contents,url,{fresh:true});
      if(retry&&closing())throw Error('Link 窗口恢复已取消');
    }catch(error){page.destroy();throw error;}
  })().finally(()=>{officePending=null;});
  return officePending;
}
const hostTrace = (phase, detail = '') => {
  if (process.env.AIEYRA_HOST_LIFECYCLE_TRACE === '1')
    process.stderr.write(JSON.stringify({host_phase:phase,detail,time:Date.now()})+'\n');
};
app.on('before-quit',()=>hostTrace('before-quit'));
app.on('will-quit',()=>hostTrace('will-quit'));
app.on('child-process-gone',(_event,details)=>{
  hostTrace('child-process-gone',details.reason);
  if(['crashed','oom','abnormal-exit','launch-failed','integrity-failure'].includes(details.reason))issueReports?.system('child_crash');
});
app.on('render-process-gone',(_event,_contents,details)=>{
  if(['crashed','oom','abnormal-exit','integrity-failure'].includes(details.reason))issueReports?.system('renderer_crash');
});
// Chromium stores runtime window state apart from account preferences.
const profile = initial.mode === 'os'
  ? path.join(require('../src/paths.cjs').privatePath(config,'runtime'),'os', initial.session_id, 'desktop')
  : require('../src/paths.cjs').privatePath(config,'desktop_profile');
fs.mkdirSync(profile, { recursive: true });
app.setPath('userData', profile);
if (!app.requestSingleInstanceLock()) {
  // The Go parent will observe this child exit and release its own lease.
  // 锁只保护当前运行的 profile；新的 OS 启动使用独立 profile。
  app.exit(0);
}
const page = pathToFileURL(
  path.join(__dirname, '../ui/index.html'),
).href;
function showWorkspaceWindow(userRequested = false) {
  if (mainHidden&&!userRequested)return;
  if(userRequested){mainHidden=false;passiveLinkFallback=false;}
  if (offscreen || shutdown.started || !win || win.isDestroyed()) return;
  if(passiveLinkFallback){
    if(!quitPreparing&&!win.isMinimized()&&!win.isVisible())win.showInactive();
    return;
  }
  presentMain(win,userRequested);
}
app.on('second-instance', () => showWorkspaceWindow(true));
if (initial.parent_owned) {
  if (
    !Number.isInteger(initial.parent_port) ||
    initial.parent_port < 1 ||
    initial.parent_port > 65535 ||
    !/^[a-f0-9]{64}$/.test(initial.parent_token || '')
  )
    throw Error('无效的核心生命周期连接');
  const lease = require('node:net').connect(initial.parent_port, '127.0.0.1');
  lease.once('connect', () => {hostTrace('parent-connected');lease.write(initial.parent_token + '\n');});
  lease.on('error', error => {hostTrace('parent-error',error.code);app.quit();});
  lease.on('close', () => {hostTrace('parent-closed');app.quit();});
}
let linkWorking=false;
// Reuse existing workspace reads and board probes in both windows. No
// additional timer, message text, or task identity crosses the board IPC.
const boardActivity={seq:0,running:false,at:0};
// Metering follows completed OS work, never a visit to the observation page.
let meterWake=null,meterBusy=false;
function reconcileUsageWhenIdle(delay){
  if(isolatedOffice||offscreen||shutdown.started||!edition.can('hub.rpc'))return;
  clearTimeout(meterWake);
  meterWake=setTimeout(async()=>{
    if(shutdown.started||boardActivity.running)return;
    if(meterBusy){reconcileUsageWhenIdle(6000);return;}
    meterBusy=true;
    try{
      const {refreshLocalMeter}=await import('../../../../../中枢/AIDEBUG/desktop-status.mjs');
      const result=await refreshLocalMeter(require('../src/paths.cjs').dataDir(config));
      if(!result?.ok)hostTrace('local-meter-deferred');
    }catch{hostTrace('local-meter-deferred');}
    finally{meterBusy=false;}
  },delay);
  meterWake.unref();
}
const activityVersions=new Map();
function recordBoardActivity(args,result,running){
  if(!running&&(!boardActivity.sampled||boardActivity.running))reconcileUsageWhenIdle(boardActivity.running?6000:45000);
  // Relay only counts from an existing snapshot. Task identities and content
  // stay with the originating workspace.
  const tasks={queued:0,running:0,cancelling:0};
  for(const task of result.tasks||result.roles){
    if(Object.hasOwn(tasks,task.state))tasks[task.state]++;
  }
  boardActivity.tasks=tasks;
  boardActivity.sampled=Date.now();
  const id=args?.task_id||'home',stamp=[result.revision,result.cursor].join('/');
  const previous=activityVersions.get(id);
  if(previous!==stamp){
    if(activityVersions.size>=32&&!activityVersions.has(id))activityVersions.delete(activityVersions.keys().next().value);
    activityVersions.set(id,stamp);
  }
  if(running!==boardActivity.running||(running&&previous!==stamp)){
    boardActivity.seq++;
    boardActivity.at=Date.now();
    boardActivity.running=running;
  }
}
const core = async (action, args) => {
  const demoReceipt=foregroundDemo?.receipt(action,args);
  if(demoReceipt)return demoReceipt;
  let result;
  if(foregroundDemo&&['workspace.snapshot','workspace.task_snapshot'].includes(action))args={...args,revision:0,cursor:0,activity_cursors:{},live_cursors:{}};
  try { result=await requestCore(descriptor,action,args); }
  catch(error){if(!shutdown.started && ['ECONNREFUSED','ECONNRESET','EPIPE','ETIMEDOUT'].includes(error.code))issueReports?.system('core_unavailable');throw error;}
  if(['workspace.snapshot','workspace.task_snapshot'].includes(action)&&Array.isArray(result.roles))
  {
    linkWorking=(result.tasks||result.roles).some(role=>['queued','running','cancelling'].includes(role.state));
    for(const task of result.tasks||result.roles){
      if(task.state==='failed' && typeof task.id==='string' && Number.isSafeInteger(task.generation))issueReports?.system('execution_error',task.id+':'+task.generation);
    }
    recordBoardActivity(args,result,linkWorking);
    forumSync?.setWorking(linkWorking);
  }
  return foregroundDemo?.project(action,args,result)??result;
};
const nativeAdapters={};
const nativeDevelopment=edition.can('native-development')&&require('./native-development.cjs').enabled(root);
const nativeVerification=require('./native-program-verification.cjs').createNativeProgramVerification({development:nativeDevelopment});
let packagesReady;
async function runInstalledProgram(key,perform){
  await packagesReady;
  return nativePrograms.run(key,perform);
}
const nativePrograms=require('../../../Program/runtime/native.cjs').createNativePrograms({
  onProgramError:()=>issueReports?.system('program_error'),
  resolve:async id=>{const out=await core('workspace.packages',{action:'resolve',id});if(out?.ok===false||!out?.item)throw Error(out?.error||'程序不可用');return out.item;},
  verify:item=>nativeVerification.verify(item),adapters:nativeAdapters,
  changed:()=>{plugins?.changed();},onError:error=>{if(win&&!win.isDestroyed())win.webContents.send('workspace:notice','程序已停用，但草稿尚未保存，窗口已保留：'+error.message);},
});
async function closeServices() {
  // The Link page closes with its shared extension host.
  // 等已经开始的初始化交回服务，避免晚到的桥接逃过本次释放。
  // 尚未 ready 时不等待 Electron；退出后 ready 回调不会再创建窗口。
  await starting?.catch(() => {});
  await officePending?.catch(() => {});
  const {releaseServices}=require('./shutdown.cjs'),failures={};
  // 保持原释放顺序；一个程序或表面失败也不能跳过后续独立服务。
  for(const [name,service] of Object.entries({
    centerMonitor,
    nativePrograms:{close:()=>nativePrograms.shutdown()},nativeVerification,canvas:canvasProgram,
    moduleRuntime,moduleDragPreview,fileDrops,surfaceMenu,tipTips:{close:()=>stopTips?.()},tipWindow,foldedOverlay,eyraPresence,nativeModal,extensions,
    // 外嵌模块是独立软件：只撤下 OS 的注册记录与连接，不结束它们。
    moduleDock,
    linkTeam,
    linkReplayOffice:isolatedOffice&&officeProduct?{close:()=>controlLinkOffice(officeProduct,'stop',undefined,researchOffice)}:null,
    browser:{close:()=>browserBridge ? browserBridge.close() : browser?.close()},
  }))Object.assign(failures,(await releaseServices({[name]:service})).failures);
  Object.assign(failures,(await releaseServices({
    cloud:cloudUpdates,
    updates:managedUpdates, community:communityBridge, account:officialAccount, packages:modPackages,
    theme:{close(){wallpaperMotion?.close();themeLibrary?.close();}},
  })).failures);
  return {failures};
}
const shutdown = require('./shutdown.cjs').createShutdown({
  request: () => requestCore(initial, 'workspace.shutdown', {}),
  release: closeServices,
  report: receipt => process.stderr.write(JSON.stringify({host_phase:'shutdown-incomplete',...receipt})+'\n'),
  exit: code => { hostTrace('shutdown-complete', String(code)); if (code) app.exit(code); else app.quit(); },
});
let quitPreparing=null,quitRetryUntil=0,quitCode=0;
// 不使用 shutdown.intercept 的内部 start 闭包；每个入口都从这里先过保存 gate。
function startShutdown(code=0,mode,beforeExit){
  if(code)quitCode=1;
  if(shutdown.started)return shutdown.start(quitCode);
  if(quitPreparing)return quitPreparing;
  quitPreparing=(async()=>{
    if(!await prepareComposerClose({keepAlive:true,resume:false}))return {ok:false,error:'草稿尚未保存，当前窗口已保留。'};
    await extensions?.prepareContactDrafts();
    await extensions?.prepareAgentDrafts();
    if(beforeExit)await beforeExit();
    await composerDraft?.close();
    return shutdown.start(quitCode);
  })().catch(error=>{extensions?.resumeContactDrafts();extensions?.resumeAgentDrafts();if(preparedCloseID)win?.webContents?.send('workspace:composerCloseResume',{id:preparedCloseID});preparedCloseID=null;win?.webContents?.send('workspace:notice','退出未完成，窗口已保留：'+error.message);return {ok:false,error:error.message};}).finally(()=>{quitPreparing=null;});
  return quitPreparing;
}
function requestQuit(event){
  if(shutdown.finished)return;
  event?.preventDefault();
  return startShutdown(0,'all');
}
app.on('before-quit',requestQuit);
// Daily research sessions observe changes. An isolated replay must never
// silently consume an edit while collecting evidence for a frozen revision.
const liveDevelopment=edition.can('live-reload')&&!isolatedOffice;
const reloadMonitor=require('./live-reload-status.cjs').createReloadMonitor({
  root,officeProduct,officeContents:()=>extensions?.contents('link'),
  enabled:liveDevelopment&&(process.env.AIEYRA_SERVICE_RELOAD!=='0'||process.env.AIEYRA_STYLE_RELOAD!=='0')});
app.once('will-quit',reloadMonitor.close);
const liveServices = require('./live-services.cjs').createLiveServices({
  enabled:liveDevelopment&&process.env.AIEYRA_SERVICE_RELOAD!=='0',onBatch:reloadMonitor.onBatch});
app.once('will-quit',()=>liveServices.close());
const profileStore = liveServices.open(require.resolve('./profile.cjs'),'createProfileStore',[config],candidate=>{
  const value=candidate.read();
  if (!value?.version || value.warning) throw Error('个人资料服务未通过读回检查');
});
const haloStore=require('../../../Halo/runtime/settings.cjs').createHaloStore(config,{changed:()=>{
 if(win&&!win.isDestroyed())win.webContents.send('workspace:settingsChanged',{method:'halo'});
 extensions?.broadcast('settingsChanged',{method:'halo'});
 const codingView=extensions?.contents?.('coding');
 if(codingView&&!codingView.isDestroyed())codingView.send('plugin:event',{type:'halo',selection:haloStore.public().selection});
 eyraPresence?.refresh();foldedOverlay?.refreshHalo?.();
}});
const appearanceStore = liveServices.open(require.resolve('../../../Theme/runtime/settings.cjs'),'createAppearanceStore',[config],candidate=>{
  if (!candidate.read()?.ok) throw Error('外观服务未通过读回检查');
});
require('../../../Theme/runtime/recovery.cjs').installThemeRecovery(app,appearanceStore);

function trusted(event,method) {
  if (
    !win ||
    event.sender !== win.webContents ||
    event.senderFrame !== event.sender.mainFrame ||
    event.senderFrame.url !== page
  )
    throw Error('无效的界面来源');
  return win;
}
const exposedHandlers=new Map();
// 产物预览窗口（README.md 运行时 · 产物 B1）：网页和图片在独立窗口里打开。沙盒、不给 Node、独立且持久的会话（页面自己的 localStorage 跨重启保留）；预加载只补 prompt()；
// 页面里的外链交给系统浏览器，本地导航只允许留在这个文件所在的文件夹里。同一个文件只开一个窗口。
const previews=new Map();
// OS 的 userData 是每次启动的临时目录；预览会话放在数据目录下的固定位置，生成页面用 localStorage 存的进度重开后还在。
let previewStore=null;
const previewSession=()=>{
  if(previewStore)return previewStore;
  const ses=session.fromPath(require('../src/paths.cjs').privatePath(config,'preview'));
  ses.setPermissionRequestHandler?.((_w,_p,cb)=>cb(false));
  ses.setPermissionCheckHandler?.(()=>false);
  ses.on?.('will-download',event=>event.preventDefault());
  previewStore=ses;
  return ses;
};
const PREVIEW_EXTERNAL_LIMIT=3,PREVIEW_EXTERNAL_WINDOW_MS=10000;
const BLOCKED_ARTIFACT_OPEN_EXT=/\.(?:exe|com|bat|cmd|ps1|psm1|psd1|vbs|vbe|js|jse|wsf|wsh|msc|msi|msp|scr|pif|hta|cpl|jar|jnlp|lnk|url|reg|inf|sct|sh|bash|zsh|command|app|dmg|pkg|deb|rpm|appimage|dll|so|dylib|sys|drv|chm|hlp|iso|img|vhd|vhdx|appref-ms|library-ms|searchconnector-ms|settingcontent-ms|website|docm|xlsm|pptm|xll)$/i;
const ALLOWED_ARTIFACT_OPEN_EXT=/\.(?:txt|md|markdown|csv|tsv|json|yaml|yml|toml|log|pdf|png|jpg|jpeg|webp|gif|bmp|ico|avif|mp3|wav|ogg|flac|m4a|mp4|webm|mkv|mov|docx|xlsx|pptx|odt|ods|odp|rtf|epub)$/i;
function openPreview(file){
  const existing=previews.get(file.path);
  if(existing&&!existing.isDestroyed()){existing.webContents.reload();if(!offscreen){existing.show();existing.focus();}return;}
  const folder=require('node:path').dirname(file.path),{pathToFileURL,fileURLToPath}=require('node:url');
  const preview=new (require('./shell-window.cjs').ShellWindow)({electron:require('electron'),theme:require('./window-theme.cjs').createWindowTheme(config),title:'预览 · '+file.name,width:1100,height:760,minWidth:360,minHeight:320,offscreen,icon:require('node:path').join(root,'Client/Desktop/assets/os.ico'),
    webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,plugins:/\.pdf$/i.test(file.path),session:previewSession(),spellcheck:false,preload:require('node:path').join(__dirname,'preview-preload.cjs')}});
  allowPageDialog(preview);
  // A heading jump changes only the fragment of the same preview file.
  const previewURL=pathToFileURL(file.path).href;
  fileDrops?.register(preview.webContents,u=>u.split('#',1)[0]===previewURL);
  previews.set(file.path,preview);preview.on('closed',()=>previews.delete(file.path));
  const pathMod=require('node:path'),fsMod=require('node:fs');
  let realFolder=folder;
  try{realFolder=fsMod.realpathSync(folder);}catch{}
  const outside=url=>{
    try{
      const u=new URL(url);
      if(u.protocol!=='file:')return true;
      const target=fileURLToPath(u);
      let realTarget=target;
      try{realTarget=fsMod.realpathSync(target);}catch{}
      const rel=pathMod.relative(realFolder,realTarget);
      return rel!==''&&(pathMod.isAbsolute(rel)||rel==='..'||rel.startsWith('..'+pathMod.sep));
    }catch{return true;}
  };
  const safeExternalHttpUrl=raw=>{
    if(typeof raw!=='string'||raw.length>4096)return '';
    try{const u=new URL(raw);if((u.protocol==='http:'||u.protocol==='https:')&&!u.username&&!u.password)return u.href;}catch{}
    return '';
  };
  const externalOpens=[];
  const openExternalLimited=raw=>{
    const target=safeExternalHttpUrl(raw);
    if(!target)return;
    const now=Date.now();
    while(externalOpens.length&&now-externalOpens[0]>=PREVIEW_EXTERNAL_WINDOW_MS)externalOpens.shift();
    if(externalOpens.length>=PREVIEW_EXTERNAL_LIMIT)return;
    externalOpens.push(now);
    void shell.openExternal(target);
  };
  preview.webContents.setWindowOpenHandler(({url})=>{openExternalLimited(url);return {action:'deny'};});
  const guardNavigation=(event,url)=>{const target=typeof url==='string'?url:event?.url;if(!outside(target))return;event.preventDefault();if(event.isMainFrame===false)return;openExternalLimited(target);};
  preview.webContents.on('will-navigate',guardNavigation);
  preview.webContents.on('will-frame-navigate',guardNavigation);
  preview.webContents.on('will-redirect',(event,url)=>{const target=typeof url==='string'?url:event?.url;if(outside(target))event.preventDefault();});
  // 离屏测试不弹到用户屏幕上。
  if(!offscreen)preview.once('ready-to-show',()=>preview.show());
  void preview.loadURL(pathToFileURL(file.path).href);
}
// 外部页面的 alert/confirm/prompt：只接受登记过的页面；对话框是不带脚本能力外泄的本地页，结果经标题回传。
const dialogPages=new WeakMap();
let pageDialogReady=false;
function allowPageDialog(owner){
  dialogPages.set(owner.webContents,owner);
  if(pageDialogReady)return;pageDialogReady=true;
  ipcMain.on('aieyra-page-dialog',(event,kind,message,value)=>{
    const owner=dialogPages.get(event.sender);
    if(!owner||owner.isDestroyed()||(event.senderFrame&&event.sender?.mainFrame&&event.senderFrame!==event.sender.mainFrame)||!['alert','confirm','prompt'].includes(kind)){event.returnValue=null;return;}
    const {wellFormed}=require('./page-dialog.cjs');
    askPageDialog(owner,kind,wellFormed(String(message??'').slice(0,2000)),wellFormed(String(value??'').slice(0,10000))).then(v=>{event.returnValue=v;},()=>{event.returnValue=null;});
  });
}
function askPageDialog(parent,kind,message,value){
  return require('./page-dialog.cjs').askPageDialog(BrowserWindow,parent,{kind,message,value,offscreen});
}

// AI-NODE: desktop.ipc | 桌面桥接 | workspace:* IPC | center.readonly, center.module-evidence
// AI-CHAIN: desktop.ipc -> ui.entry | loadURL index.html | topbar, contacts, appearance, eyra
let hostErrorJournal=null;
function expose(method, handler) {
  exposedHandlers.set(method, handler);
  ipcMain.handle('workspace:' + method, async (event, args) => {
    const owner=trusted(event,method);
    try {
      return await exposedHandlers.get(method)(args || {},owner,event.sender);
    } catch (error) {
      const code=String(error?.code||error?.name||'Error');
      const action=args?.action;
      hostErrorJournal?.recordIpcError?.(method,code,event?.sender?.id||0,action);
      if(edition.can('diagnostics')){
        const {recordDiagnostic,ipcDiagnostic}=require('./center-revisions.cjs');
        recordDiagnostic(config,'ipc-error',ipcDiagnostic(method,code,action,error?.status),action);
      }
      return { ok: false, error: String(error.message), ...(error.code?{code:String(error.code)}:{}), ...(method==='send'&&error.send_rejection?{send_rejection:error.send_rejection}:{}) };
    }
  });
}

function startupFailed(error) {
  process.stderr.write('Aieyra 桌面启动失败：' + error.message + '\n');
  void startShutdown(1);
}
app
  .whenReady()
  .then(() => {
    if (shutdown.started) return;
    starting = (async () => {
    if(shutdown.started)return;
    // 初始尺寸按工作区选择；用户可分别调整宽高。页面重排与界面字号由各自的布局/缩放机制负责。
    const screen=require('electron').screen;
    const available=screen.getPrimaryDisplay().workAreaSize;
    const placement=offscreen?null:runtimeHandoffStore.mainWindowPlacement(startupHandoff,screen);
    presentMain=runtimeHandoffStore.mainPresenter(placement);
    const startWidth=Math.round(Math.min(available.width*.9,available.height*.9*16/9,Math.max(1280,available.width*.6)));
    const minWidth=placement?.minWidth??Math.min(960,available.width),minHeight=placement?.minHeight??Math.min(600,available.height);
    win = new BrowserWindow({
      width: Math.max(minWidth,startWidth),
      height: Math.max(minHeight,Math.round(startWidth*9/16)),
      ...placement?.bounds,
      minWidth,
      minHeight,
      resizable: true,
      show: false,
      title: productName,
      backgroundColor: '#000000',
      autoHideMenuBar: true,
      icon: path.join(root, 'Client/Desktop/assets/programs/home.ico'),
      titleBarStyle: 'hidden',
      frame: false,
      webPreferences: {
        preload: path.join(__dirname, 'preload.cjs'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webSecurity: true,
        offscreen,
      },
    });
    // Correct native border rounding before the first show, never on a minimized frame.
    if(placement)require('./module-window.cjs').restoreModuleBounds(win,placement.bounds);
    setProgramWindowIdentity(win,'home',nativeImage);
    homeContents=win.webContents;
    win.aieyraOS=true;
    hostTrace('window-created');
    // Every independent module shares the same OS-only / all-windows exit.
    // An unavailable renderer hides the main window and preserves independent work.
    let exitChosen=false,exitAsk=null,unresponsive=false;
    win.on('unresponsive',()=>{unresponsive=true;});win.on('responsive',()=>{unresponsive=false;});
    win.on('close',event=>{
      if(exitChosen||shutdown.started||!moduleRuntime?.independent().length)return requestQuit(event);
      if(unresponsive||win.webContents.isCrashed?.()){event.preventDefault();void moduleRuntime.closeMain();return;}
      event.preventDefault();
      if(exitAsk)return;
      exitAsk={shown:false,timer:setTimeout(()=>{if(exitAsk&&!exitAsk.shown){exitAsk=null;void moduleRuntime.closeMain();}},2000)};
      win.webContents.send('workspace:exitAsk',{modules:moduleRuntime.independent()});
    });
    expose('moduleExit',async(p,owner)=>{
      const mode=String(p.mode||'');
      if(mode==='shown'){if(exitAsk)exitAsk.shown=true;return {ok:true};}
      clearTimeout(exitAsk?.timer);exitAsk=null;
      if(mode!=='os'&&mode!=='all')return {ok:true,cancelled:true};
      if(mode==='os'){if(!await prepareComposerClose({keepAlive:true}))return {ok:false,error:'草稿尚未保存，主窗口已保留。'};return moduleRuntime.closeMain();}
      const result=await startShutdown(0,mode);
      if(result?.ok===false)return result;
      exitChosen=true;
      return {ok:true,mode};
    });
    win.on('closed', () => {
      win = null;
      void startShutdown();
    });
    let aidebug,diagnosticWalk=false,solProbeStarted=false;
    let growthObservation=()=>null,development;
    const getDesktopHub=()=>aidebug??=import('../../../../../中枢/AIDEBUG/desktop-status.mjs')
      .then(({createDesktopHub})=>createDesktopHub(initial.build,{exe:initial.executable,profile:require('../src/paths.cjs').dataDir(config),observer:true}))
      .catch(error=>{aidebug=null;throw error;});
    // AI-CHAIN: hub.map -> hub.engine | workspace:hub，限主窗口读取状态摘要 | center | center.map
    let sendBoardHint = () => false;
    if(edition.can('hub.rpc'))expose('hub',async p=>{
      // 生长只观察。旧窗口的跳转请求也不能打开其他程序。
      if(p?.action==='growth_open')throw Error('中枢仅供观察');
      if(p?.action==='growth'){
        return require('./growth-surface.cjs').growthAgenda(community,managedUpdates,p,development);
      }
      if(p?.action==='board_hint'&&p.hint&&typeof p.hint==='object')return {ok:true,delivered:sendBoardHint(p.hint)};
      const result=await (await getDesktopHub())(p);
      if((!p?.action||p.action==='status')&&result?.ok&&officeProduct){
        const sampleStart=performance.now();
        const [office,seats]=await Promise.all([readOffice(false,{station:true}).catch(()=>null),readOSLinkSeats()]);
        const officeState=office?.service_state||'unknown';
        result.data.link={office:officeState,seats,observedAt:new Date().toISOString(),sampleMs:Math.round((performance.now()-sampleStart)*10)/10};
        if(office?.operation)result.data.link.operation=office.operation;
        const nodes=result.data.network?.nodes;
        const labels={working:'工作中',idle:'待命',waiting:'等待确认',error:'异常',unconfigured:'未配置模型',offline:'离线',sync:'待确认',lost:'失联'};
        if(nodes)result.data.network={...result.data.network,nodes:nodes.map(node=>node.id==='link.canvas'?{
          ...node,summary:'本地办公室：'+({online:'在线',offline:'离线'}[officeState]||'待确认')+'；'+
            seats.map(seat=>[seat.label,seat.name!==seat.label&&seat.name,seat.bound||seat.state==='lost'?labels[seat.state]:'绑定待确认'].filter(Boolean).join(' ')).join('、'),
        }:node)};
      }
      if(result?.ok&&result.data&&(!p?.action||p.action==='status'||p.action==='revision')){
        // No second directory request. Only anonymous counts from the current seat.
        return {...result,data:{...result.data,activity:{...boardActivity},growthObservation:growthObservation()}};
      }
      return result;
    });
    win.webContents.on('did-fail-load',(_event,code,message)=>hostTrace('load-failed',String(code)+': '+message));
    win.webContents.on('render-process-gone',(_event,details)=>hostTrace('renderer-gone',details.reason));
    require('../src/interface-zoom.cjs').forConfig(config).attach(win,{minimum:[720,480]});
    // 页面导航只发给主界面。Workspace 与 Editor 已移出 OS（DOCS/aieyra-os-desktop-plan-20261009.md）。
    surface={navigate(page){if(shutdown.started||!win||win.isDestroyed())throw Error('OS正在退出。');win.webContents.send('workspace:navigate',{page});return {ok:true,embedded:true,page};}};
    // 外嵌模块（DOCS/claude-module-detach-20261009.md）：Link 在独立窗口运行时，Link 页面请求转给它。
    const {recordDiagnostic}=require('./center-revisions.cjs');
    const dockTrace=(phase,detail='')=>{if(edition.can('diagnostics'))recordDiagnostic(config,phase,detail);};
    const {resolveSurface,assertCurrent,hubState,hubHealth,readLinkSurface,waitForPage}=require('./dock-surfaces.cjs');
    const programView=module=>resolveSurface(module,{modules:moduleRuntime?.state().modules,win,home:homeContents,extensions,browser});
    const isolatedSandbox=isolatedOffice&&edition.can('diagnostics')&&
      /^aieyra-foreground-[a-z0-9]+$/i.test(path.basename(path.dirname(config)))&&
      path.resolve(path.dirname(config),'..')===path.resolve(require('node:os').tmpdir());
    const boardSurface=async params=>{
      await runtimeReady;
      const view=programView('hub');
      const result=await require('./center-diagnostics.cjs').readCenterSurface(view.contents,{...params,includeText:isolatedSandbox});
      assertCurrent(view,programView('hub'));
      return {ok:true,module:'hub',build:initial.build?.build_id,contents_id:view.contents.id,docked:view.docked,detached:view.detached,...result};
    };
    const runtimeAction=async p=>{
      await runtimeReady;
      if(!p.module)return moduleRuntime.reopen();
      const result=await moduleRuntime.action(p);
      if(p.module!=='hub'||!['open','detach'].includes(p.action||'open'))return result;
      await waitForPage(()=>{
        const row=moduleRuntime.state().modules.hub;
        const wc=row.detached?extensions.contents('hub'):homeContents;
        return row.visible&&!row.starting&&wc&&!wc.isDestroyed()&&!wc.isLoadingMainFrame()&&wc.getURL();
      },'中枢窗口未显示');
      await boardSurface({action:'inspect'});
      return moduleRuntime.state();
    };
    const {createActions,createErrorJournal}=require('./cockpit-actions.cjs');
    const journal=createErrorJournal();
    hostErrorJournal=journal;
    journal.attach(homeContents,'home');
    const firstPartyPrefix=pathToFileURL(root+path.sep).href;
    const labelForContents=wc=>{
      if(wc===homeContents)return 'home';
      if(wc===extensions?.contents('hub'))return 'hub';
      if(wc===extensions?.contents('settings'))return 'settings';
      if(wc===extensions?.contents('link'))return 'link';
      try{
        const url=wc.getURL()||'';
        if(url.startsWith(firstPartyPrefix))return path.basename(new URL(url).pathname,'.html')||'surface';
      }catch{}
      return '';
    };
    const attachBoard=(_event,wc)=>{
      wc.once('did-start-loading',()=>{
        const label=labelForContents(wc);
        if(label)journal.attach(wc,label);
      });
    };
    for(const wc of require('electron').webContents.getAllWebContents()){
      const label=labelForContents(wc);
      if(label)journal.attach(wc,label);
    }
    app.on('web-contents-created',attachBoard);
    win.once('closed',()=>{app.off('web-contents-created',attachBoard);if(hostErrorJournal===journal)hostErrorJournal=null;});
    const uiObserve=()=>require('./live-diagnostics.cjs').observeUI(require('electron'),root);
    let query;
    const hubQuery=async p=>{
      if(!edition.can('hub.rpc'))throw Error('未装配中枢');
      const {createQuery}=await import('../../../../../中枢/AIDEBUG/cockpit-query.mjs');
      query??=createQuery({exe:initial.executable,build:initial.build,profile:require('../src/paths.cjs').dataDir(config),isolated:isolatedSandbox,getDesktopHub});
      return query(p);
    };
    sendBoardHint=hint=>{
      if(!hint||typeof hint!=='object')return false;
      try{
        const view=programView('hub');
        if(view?.contents&&!view.contents.isDestroyed()){
          view.contents.send(view.detached?'extension:hubBoardHint':'workspace:hubBoardHint',hint);
          return true;
        }
      }catch{}
      const detachedWc=extensions?.contents?.('hub');
      if(detachedWc&&!detachedWc.isDestroyed()){detachedWc.send('extension:hubBoardHint',hint);return true;}
      if(homeContents&&!homeContents.isDestroyed()){homeContents.send('workspace:hubBoardHint',hint);return true;}
      return false;
    };
    const uiAct=createActions({journal,programView,home:homeContents,runtimeAction,boardSurface,navigate:page=>surface.navigate(page),
      observe:uiObserve,activePage:()=>activeModulePage,isSandbox:isolatedSandbox});
    let readLaunchChain;
    moduleDock=require('./module-dock.cjs').createModuleDock({config,root,isolatedSandbox,trace:dockTrace,version:initial.version,buildId:initial.build?.build_id||'',
      diagnostics:()=>require('./live-diagnostics.cjs').liveDiagnostics({electron:require('electron'),root,profile:profileStore,descriptor:initial,observe:()=>core('workspace.snapshot',{}),modules:moduleRuntime?.state().modules}),
      uiSense:()=>require('./live-diagnostics.cjs').observeSense(homeContents,root,
       edition.can('workspace.canvas')?()=>workspaceProgram().invoke('orderActivity'):null,
       officeProduct?async()=>(await readOffice(false,{station:true,cachedOnly:true}))?.operation:null),
      uiObserve,hubQuery,uiAct:async p=>{await runtimeReady;return uiAct(p);},
      uiWalk:async ({action})=>{
        await runtimeReady;
        if(!win||win.isDestroyed()||homeContents!==win.webContents||homeContents.isDestroyed()||homeContents.isLoadingMainFrame())throw Error('首页尚未就绪。');
        const page=require('node:url').fileURLToPath(homeContents.getURL());
        if(path.resolve(page)!==path.resolve(root,'Client/Desktop/ui/index.html'))throw Error('不是研发首页。');
        const probe=require('../../../../../中枢/AIDEBUG/desktop-probe.cjs');
        if(action==='inventory'){if(!win.isVisible()||win.isMinimized())throw Error('没有可见的研发首页。');return probe.inspect(homeContents,{inventory:true});}
        if(!['navigation','hub-profile','contact-lab'].includes(action)||diagnosticWalk)throw Error('未知或正在执行的桌面检查。');
        diagnosticWalk=true;
        try{
          if(action==='contact-lab')return await require('../../../../../中枢/AIDEBUG/contact-lab.cjs').contactLab(root);
          return await probe.walk(homeContents,win,{profileHub:action==='hub-profile',tip:()=>{const t=tipWindow?.state();return {visible:!!t?.visible,module:t?.module};}});
        }finally{diagnosticWalk=false;}
      },
      identity:async()=>({
        ...require('./live-diagnostics.cjs').runtimeIdentity(root,initial),handoff:handoffState,handoffAttempt,reload:await reloadMonitor.snapshot(),
        ...(readLaunchChain?{chain:await readLaunchChain().catch(()=>null)}:{}),
        // Passive state only. No extra request, account identifiers, roster, or credentials.
        ...(officialAccount?{growth:{account:officialAccount.status().signedIn,accountRefresh:officialAccount.refreshStatus?.(),service:community.growthState(),directory:growthObservation()?.state,connection:community.connectionState(),agenda:development?.status?.()}}:{}),
      }),
      programCapture:async ({module})=>{
        await runtimeReady;
        const modules=moduleRuntime?.state().modules;
        if(!modules||!Object.hasOwn(modules,module))throw Error('未知的程序');
        const getView=()=>programView(module);
        const view=getView();
        await view.ready;
        assertCurrent(view,getView());
        const {contents,surface:programSurface,owner}=view;
        const image=await contents.capturePage(undefined,{stayHidden:true,stayAwake:true});
        assertCurrent(view,getView());
        if(image.isEmpty())throw Error('截图没有可用画面');
        const maximum=require('./modules/registry.cjs').CAPTURE_BYTES;
        let capture=image,png=image.toPNG();
        if(png.length>maximum){
          const scale=Math.min(.9,Math.sqrt(maximum/png.length)*.85);
          capture=image.resize({width:Math.max(1,Math.floor(image.getSize().width*scale)),quality:'best'});
          png=capture.toPNG();
        }
        if(png.length>maximum)throw Error('程序截图超过大小上限');
        return {ok:true,module,build:initial.build?.build_id,contents_id:contents.id,surface_contents_id:programSurface.id,detached:view.detached,docked:view.docked,
          focused:owner?.isFocused()===true,capturedAt:new Date().toISOString(),...capture.getSize(),png:png.toString('base64')};
      },
      programCheck:async ({module,operation,action,neuron,nodeId,query})=>{
        await runtimeReady;
        if(module==='settings'&&operation==='sol-response'){
          const pool=await core('settings',{action:'pool',op:'view'});
          const rows=(pool.models||[]).filter(m=>m.enabled!==false&&m.kind==='chat'&&/^(openai\/)?gpt-6\.2-sol$/i.test(m.model)&&m.api_protocol==='responses'&&pool.connections?.some(c=>c.id===m.connection_id&&c.enabled&&c.has_key));
          const model=rows.find(m=>m.id===pool.roles?.matrix_profile)||(rows.length===1?rows[0]:null);
          if(!model)return {status:'unconfigured',invoked:false};
          if(solProbeStarted)return {status:'already-attempted',invoked:false};
          solProbeStarted=true;
          const start=Date.now();
          try{
           const result=await core('settings',{action:'pool',op:'test',connection_id:model.connection_id,profile_id:model.id,model:model.model});
           return {status:result?.ok&&!!result.reply?'pass':'fail',invoked:true,model:model.model,protocol:model.api_protocol,elapsedMs:Date.now()-start,hasReply:!!result?.reply};
          }catch{return {status:'unconfirmed',invoked:true,elapsedMs:Date.now()-start};}
        }
        if(module==='hub'&&operation==='surface')return boardSurface({action,neuron,nodeId,query});
        if(module==='hub'&&operation==='health'){
          const {data}=await (await getDesktopHub())({action:'status'});
          return hubHealth({...data,journalStats:journal.stats()},initial.build);
        }
        if(module==='internal-link'&&operation==='status'){
          const result=await core('workspace.snapshot',{view:'internal_link'});
          if(!result?.mother||!Array.isArray(result.seats))throw Error('内部 Link 工位回执无效');
          return {ok:true,state:result.mother.state,generation:result.mother.generation,
            seats:result.total,active:result.active,briefsAvailable:result.briefs_available};
        }
        if(module==='link'&&operation==='surface'){
          return readLinkSurface({build:initial.build?.build_id,readOffice,getView:()=>programView('link'),
            isVisible:()=>{
              const row=moduleRuntime.state().modules.link;
              return row?.visible&&!row.parked&&(row.detached||activeModulePage==='link');
            }});
        }
        if(module==='link'&&operation==='seats'){
          const [office,seats]=await Promise.all([readOffice(),readOSLinkSeats()]);
          return {ok:true,office:office?.service_state||'unknown',seats};
        }
        if(module==='servers'&&operation==='list'){
          const result=await runInstalledProgram('servers',()=>servers.snapshot());
          return {ok:true,count:result.servers.length};
        }
        if(module==='browser'&&operation==='tabs'){
          const result=await runInstalledProgram('browser',()=>browser.execute(initial.session_id,{action:'tabs'}));
          if(result?.ok===false||!Array.isArray(result?.tabs))throw Error(result?.error||'无法读取浏览器标签');
          return {ok:true,count:result.tabs.length};
        }
        if(module==='workspace'&&operation==='projects'){
          const result=await workspaceProgram().snapshot();
          if(result?.ok===false||!Array.isArray(result?.projects))throw Error(result?.error||'无法读取画布项目');
          return {ok:true,count:result.projects.length};
        }
        throw Error('未知程序检查操作');
      },
      
      notify:()=>moduleRuntime?.changed(),
      runtimeAction,
      runtimeHandoff:async (p={})=>{
        const deadline=performance.now()+25000;
        await runtimeReady;
        if(shutdown.started||handoffCommitted)return {ok:true,handed_off:true};
        const requestedModule=typeof p.module==='string'?p.module.trim():'';
        const force=p.force===true,upgrade=p.upgrade===true;
        if(upgrade&&!force&&linkWorking){
          if(requestedModule)await moduleRuntime.action({module:requestedModule,action:'detach'});
          else await moduleRuntime.reopen();
          if(win&&!win.isDestroyed())win.webContents.send('workspace:notice','检测到新版 Aieyra OS 已构建，当前任务结束后可重启生效。');
          return {ok:true,handed_off:false,busy:true};
        }
        if(handoffPending)return handoffPending;
        handoffAttempt++;handoffState='preparing';
        handoffPending=(async()=>{
          let plan;
          try{
            const owners=()=>runtimeHandoffStore.windowOwners(moduleRuntime,key=>extensions?.contents(key));
            const before=owners();
            if(!await prepareComposerClose({keepAlive:true,resume:false}))throw Error('草稿尚未保存，当前窗口已保留。');
            await extensions?.prepareContactDrafts();
            await extensions?.prepareAgentDrafts();
            await runtimeHandoffStore.checkOfficeDraft(()=>extensions?.contents('link'));
            const current=owners();
            if(before.signature!==current.signature)throw Error('保存期间程序窗口已变化，已保留当前窗口，请重试。');
            // The launcher stops waiting for runtime_handoff at 30 s. A late
            // acknowledgement must not strand the user with no successor.
            if(performance.now()>=deadline)throw Error('本次交接已超时，已保留当前窗口，请重试。');
            plan=runtimeHandoffStore.computeHandoffPlan({...current,activePage:activeModulePage,requestedModule,force});
            // Only the private, one-shot file receives chat keys and window geometry.
            runtimeHandoffStore.writeHandoff(config,plan,{chats:current.chats,mainWindow:current.wasMainOpen&&!offscreen?win:null});
            if(performance.now()>=deadline){
              runtimeHandoffStore.clearHandoff(config);
              throw Error('保存交接时已超时，已保留当前窗口，请重试。');
            }
          }catch(error){
            handoffState='blocked';
            extensions?.resumeContactDrafts();
            extensions?.resumeAgentDrafts();
            if(preparedCloseID)win?.webContents?.send('workspace:composerCloseResume',{id:preparedCloseID});
            preparedCloseID=null;
            throw error;
          }
          handoffState='committed';handoffCommitted=true;
          setTimeout(()=>{
            quitPreparing=Promise.resolve().then(async()=>{
              await composerDraft?.close();
              return shutdown.start(quitCode);
            });
            void quitPreparing;
          },25);
          return {ok:true,handed_off:true,plan};
        })().finally(()=>{handoffPending=null;});
        return handoffPending;
      },
      runtimeState:()=>moduleRuntime&&moduleRuntime.state(),presence:()=>eyraPresence?.read(),
      navigate:page=>{try{surface.navigate(page);}catch{}},
    });
    fileDrops=require('./file-drop-router.cjs').createFileDropRouter({ipcMain,send:p=>win?.webContents.send('workspace:attachmentDrop',p)});
    const registerDrop=(wc,allowed)=>fileDrops.register(wc,allowed);
    registerDrop(homeContents,url=>url===page);
    const observation=await require('./observation.cjs').createDefaultObservationHub({read:p=>core('workspace.task_snapshot',p)});
    if(shutdown.started){observation.close();return;}hostTrace('observation-ready');
    nativeModal=require('./native-modal.cjs').createNativeModal({ipcMain,onChange:()=>{eyraPresence?.refresh();foldedOverlay?.refreshHalo();}});
    eyraPresence=require('./eyra-presence.cjs').createEyraPresence({enabled:false,blocked:target=>nativeModal.blocked(target),halo:haloStore,electron:require('electron'),theme:require('./window-theme.cjs').createWindowTheme(config),initial:require('./eyra-presence.cjs').profileFrame(require('./profile.cjs').createProfileStore(config).read()),onHome:async()=>{await moduleRuntime.reopen();surface.navigate('home');},onInput:(target,options)=>{if(moduleRuntime?.mainOpen===false||target!==win)throw Error('独立窗口不提供快捷输入');if(!composerDraft)throw Error('会话尚未准备好');eyraPresence.suppress(target);foldedOverlay.target(target,options);}});
    // 桌面模式已退役：desk-park 只保留程序悬停预览，停放永不启用。
    deskPark=require('./desk-park.cjs').createDeskPark({active:()=>false,owner:()=>win,motion:()=>!offscreen,notify:()=>moduleRuntime?.changed()});
    // AI-CHAIN: desktop.ipc -> desktop.extensions | 装配扩展视图
    extensions=require('./extensions.cjs').createExtensions({nativeModal,programSections,authorize:key=>nativePrograms.assert(key),config,halo:haloStore,electron:require('electron'),presence:eyraPresence,owner:()=>win,hub:observation,core,registerDrop,desk:deskPark,
      openLink:async args=>{await ensureOfficePage();return extensions.open(args);},
      mainAvailable:()=>moduleRuntime?.mainOpen!==false,wakeOwner:()=>{if(moduleRuntime&&!moduleRuntime.mainOpen)void moduleRuntime.reopen();},onChange:()=>{nativeModal?.refresh();moduleRuntime?.changed();canvasWindows?.resume();},
      prepareRelease:key=>key==='coding'?Promise.all([canvasProgram?.prepareClose(),codingDrafts.prepare()]):undefined,
      invoke:(method,args,owner,sender)=>{const handler=exposedHandlers.get(method);if(!handler)throw Error('设置尚未准备好');return handler(args,owner,sender);},
      navigate:page=>surface.navigate(page),
      onWindow:portal=>require('../src/interface-zoom.cjs').forConfig(config).attach(portal,{minimum:[520,380],zoomParent:()=>portal.placement==='attached'?portal.owner:null,changed:zoom=>{if(portal.host&&Math.abs(portal.host.webContents.getZoomFactor()-zoom)>.001){portal.host.webContents.setZoomFactor(zoom);portal.layout();}}}),
      offscreen,options:require('../src/resources.cjs').read('运行参数.json').desktop_extensions,trace:hostTrace});
    canvasWindows=createCanvasWindows({extensions,home:()=>homeContents,window:()=>win,activePage:()=>activeModulePage,navigate:id=>surface.navigate(id)});
    expose('canvasPrepared',(p,_owner,sender)=>canvasWindows.acknowledge(sender,p));
    // AI-CHAIN: desktop.ipc -> desktop.overlay | 创建折叠浮窗
    foldedOverlay=require('./folded-overlay.cjs').createFoldedOverlay({onChatMaterial:p=>exposedHandlers.get('chatLayerPreference')(p),onSystemMessage:(text,owner)=>exposedHandlers.get('systemMessage')({text},owner),onRead:require('./program-agent-overlay.cjs').createProgramOverlayBridge({conversation:conversationCall,attachment:p=>exposedHandlers.get('conversationAttachment')(p),homeRead:p=>{if(p.action==='retry_chat')return core('workspace.retry_chat',{id:p.id,session_id:p.task_id,generation:p.generation,attempt:p.attempt});if(p.action==='document_read')return exposedHandlers.get('document')({task_id:p.task_id,id:p.id});if(p.action==='document_state')return exposedHandlers.get('documentState')({task_id:p.task_id,id:p.id,action:p.operation,expected_revision:p.expected_revision});if(p.action==='attachment'&&['imageLibrary','attachmentMedia'].includes(p.method))return exposedHandlers.get(p.method)({...p.args,task_id:p.task_id});throw Error('首页浮层不支持此读取');},emit:p=>{if(win&&!win.isDestroyed()&&!win.webContents.isDestroyed())win.webContents.send('workspace:foldedAction',p);}}),blocked:target=>nativeModal.blocked(target),halo:haloStore,electron:require('electron'),win,config,theme:require('./window-theme.cjs').createWindowTheme(config),registerDrop,onAction:async p=>{if(p.action==='reference_reveal'){let ref=null;try{ref=JSON.parse(p.text);}catch{}if(ref&&typeof ref==='object'&&!Array.isArray(ref)&&typeof ref.projectId==='string'){if(win&&!win.isDestroyed()&&!win.webContents.isDestroyed())win.webContents.send('workspace:foldedAction',p);return {ok:true};}if(ref&&typeof ref==='object'&&!Array.isArray(ref))return exposedHandlers.get('browserReference')({action:'reveal',reference:ref});throw Error('引用信息无效');}if(win&&!win.isDestroyed()&&!win.webContents.isDestroyed())win.webContents.send('workspace:foldedAction',p);return {ok:true};}});
    surfaceMenu=require('./surface-menu.cjs').createSurfaceMenu({electron:require('electron'),win,offscreen,theme:require('./window-theme.cjs').createWindowTheme(config)});
    // AI-CHAIN: desktop.ipc -> desktop.tip | 创建提示子窗
    tipWindow=require('./tip-window.cjs').createTipWindow({electron:require('electron'),win,offscreen,theme:require('./window-theme.cjs').createWindowTheme(config)});
    stopTips=require('./tip-window.cjs').listenTips({electron:require('electron'),offscreen,theme:require('./window-theme.cjs').createWindowTheme(config),allowedRoots:[root]});
    expose('tip',p=>tipWindow.call(p));
    const stopSettingsWatch=require('./settings-watch.cjs').watchSettings(config,event=>{
      if(!win||win.isDestroyed())return;
      win.webContents.send('workspace:settingsChanged',event);extensions?.broadcast('settingsChanged',event);
    });
    win.once('closed',stopSettingsWatch);
    moduleDragPreview=require('./module-drag-preview.cjs').createModuleDragPreview({electron:require('electron'),win,offscreen});
    expose('moduleDragPreview',p=>moduleDragPreview.call(p));
    const dockConfig=path.join(path.dirname(config),'os-dock.json');
    const moduleOrder=require('./module-order.cjs').createModuleOrder(dockConfig,require('../src/paths.cjs').privatePath(config,'module_order'));
    expose('moduleOrder',p=>{const order=moduleOrder.write(p.order);if(win&&!win.isDestroyed()&&!win.webContents.isDestroyed())win.webContents.send('workspace:moduleState',{modules:{},order});return {ok:true,order};});
    let noticeCount={total:0,unread:0};
    expose('systemMessage',(p,owner=win)=>{
      if(typeof p.text!=='string'||!p.text.trim()||p.text.length>65536)throw Error('系统信息内容无效');
      if(win&&!win.isDestroyed()&&!win.webContents.isDestroyed())win.webContents.send('workspace:notice',{text:p.text,eventKey:typeof p.eventKey==='string'?p.eventKey.slice(0,256):'',kind:p.kind==='perception'?'perception':'error',windowId:owner===win?null:owner.id});
      return {ok:true};
    });
    expose('systemBell',(p,owner)=>{
      if(p.action==='count')return noticeCount;
      if(owner===win&&p.action==='publish'){
        noticeCount={total:p.total,unread:p.unread};
        extensions.noticeCounts(noticeCount);
      }else if(owner!==win&&p.action==='open'){
        win.webContents.send('workspace:openSystemBell',{windowId:owner.id,id:p.id,box:p.box});
      }
      return {ok:true};
    });
    expose('systemNoticeSurface',(p,owner=win)=>{
      if(owner===win&&p.windowId){
        const target=extensions.noticeWindow(p.windowId);
        if(!target)return {unavailable:true};
        if(p.action==='deliver'){
          target.webContents.send('extension:noticePreview',{id:p.id,text:p.text});
          return {ok:true};
        }
        owner=target;
      }
      if(p.action==='preview'){
        const key='notice-preview:'+String(p.id).slice(0,96);
        const opened=surfaceMenu.open({owner,request_id:key,x:p.x,y:p.y,attachment:p.attachment,passive:true,
          preview:String(p.headline||p.text||'').slice(0,300),
          previewColor:typeof p.color==='string'?p.color.slice(0,32):'',
          previewReason:typeof p.reason==='string'?p.reason.slice(0,400):'',
          items:[{id:'details',label:'查看详情'}]});
        const timer=setTimeout(()=>surfaceMenu.dismiss(key,owner),2100);
        return opened.finally(()=>clearTimeout(timer));
      }
      if(p.action==='dismiss'&&p.request_id)return surfaceMenu.dismiss(p.request_id,owner);
      if(!Array.isArray(p.rows)||p.rows.length>200||Buffer.byteLength(JSON.stringify(p.rows))>2*1024*1024)throw Error('系统信息过多，请逐条查看');
      const rows=p.rows.map(row=>({
        id:String(row.id),
        title:String(row.title).slice(0,240),
        severity:typeof row.severity==='string'?row.severity.slice(0,24):'',
        severityLabel:typeof row.severityLabel==='string'?row.severityLabel.slice(0,32):'',
        color:typeof row.color==='string'?row.color.slice(0,32):'',
        source:typeof row.source==='string'?row.source.slice(0,64):'',
        reason:typeof row.reason==='string'?row.reason.slice(0,400):'',
        content:row.content==null?null:String(row.content).slice(0,16000),
        read:row.read===true,
        at:String(row.at||'').slice(0,40),
      }));
      if(p.action==='update')return surfaceMenu.update({request_id:p.request_id,rows});
      return surfaceMenu.open({owner,request_id:p.request_id,anchor:p.anchor,x:p.x,y:p.y,attachment:p.attachment,rows,items:[{id:'clear',label:'全部清除'},...rows.flatMap(row=>[{id:'read:'+row.id,label:'标为已读'},{id:'dismiss:'+row.id,label:'清除'}])]});
    });
    expose('moduleMenu',p=>{
      if(require('./module-catalog.cjs').moduleSpec(p.page).detachable===false)return '';
      const row=moduleRuntime.state().modules[p.page];
      const items=row.detached?[{id:'open',label:'打开独立窗口'},{id:'dock',label:'放回 OS'},{id:'close',label:'关闭独立窗口'}]:[{id:'detach',label:'在独立窗口中打开'}];
      if(row.can_restart&&row.web_contents_id)items.push({id:'restart',label:'重启此程序'});
      return surfaceMenu.open({x:p.x,y:p.y,items});
    });
    expose('sessionModel',async p=>{
      if(p.kind==='home'){if(p.id!==descriptor.session_id)throw Error('会话已经切换，请重新选择模型');return core('workspace.configure',{action:'model',role:'matrix',model_id:p.model_id,expected_model:p.expected_model,task_id:p.id,session_id:p.id});}
      return conversationCall({action:'session_model',id:p.target||p.id,model_id:p.model_id,revision:p.revision});
    });
    // AI-CHAIN: desktop.ipc -> core.rpc | workspace.conversation | topbar, contacts
    expose('conversation',(p,_owner,sender)=>{
      if(p.action==='create')throw Error('请从联系人资料创建。');
      if(p.action==='contact_create'||p.action==='group_create'){
        if(sender!==homeContents)throw Error('请从首页联系人或群聊创建。');
        // Only this trusted desktop may select a new contact's preset. Core
        // validates the grant IDs and preserves an explicit empty selection.
        if(p.action==='contact_create')return conversationCall(p);
      }
      return conversationCall(p);
    });
    expose('conversationAttachment',async(p,owner=win)=>{
      const store=conversationStore(p.id);
      if(p.method==='attachmentState')return {ok:true,token:store.references.begin()};
      if(p.method==='attachmentReferences')return store.references.sync(p.args);
      if(p.method==='stageAttachmentPaths')return albumAttachments(await store.chooseBatch(p.args.paths));
      if(p.method==='stageFileBytes')return albumAttachments(await store.chooseFileBytes(p.args));
      if(p.method==='attachmentMedia')return require('./media-preview.cjs').previewAttachmentMedia(store,p.args.attachment);
      if(p.method==='imageLibrary'){if(p.args.action!=='attachment')throw Error('此会话只读取自己的图片附件');const a=(await store.verify([p.args.attachment]))[0];return imageLibrary.previewFile(a.asset,{size:p.args.size,thumbnail:p.args.thumbnail===true,sha256:a.sha256});}
      if(p.method==='stageAttachmentBytes')return albumAttachments(await store.chooseBytes(p.args));
      if(p.method==='chooseAttachments'){const result=await dialog.showOpenDialog(owner,{title:'添加附件',properties:['openFile','multiSelections']});return result.canceled?{ok:true,cancelled:true}:await albumAttachments(await store.chooseBatch(result.filePaths));}
      throw Error('未知的附件操作');
    });
    expose('conversationOpen',async p=>{
      if(p?.kind==='growth'||p?.kind==='group'){
        if(!edition.hasModule('contacts')||!p.detached)throw Error('群聊窗口不可用');
        let group=null;
        if(p.kind==='group'){
          if(!/^[a-f0-9]{32}$/.test(p.id||''))throw Error('群聊标识无效');
          const rows=await core('workspace.conversation',{action:'groups'});
          group=Array.isArray(rows)&&rows.find(g=>g.id===p.id);
          if(!group)throw Error('群聊已不存在，请刷新联系人');
        }
        const key=extensions.registerGroup(group);
        return extensions.open({key,detached:true,x:p.x,y:p.y});
      }
      const row=await core('workspace.conversation',{action:'status',id:String(p.id||'')});if(row?.ok===false)return row;
      const key=extensions.registerConversation(row);
      const result=await (p.detached?extensions.detach({key,x:p.x,y:p.y}):extensions.open({key}));
      if(!p.detached&&result.placement==='attached')surface.navigate(key);return result;
    });
    expose('conversationMenu',p=>surfaceMenu.open({x:p.x,y:p.y,items:[{id:'detach',label:'在独立窗口中打开'},...(p.canDelete===true?[{id:'delete',label:'删除会话'}]:[])]}));
    expose('sessionUsageMenu',(p,owner)=>{
      if(p.action==='dismiss'&&p.request_id)return surfaceMenu.dismiss(p.request_id,owner);
      // The detached title bar already has its own session counters. Showing
      // them needs neither the home viewer nor access to the account ledger.
      const usage=Array.isArray(p.rows)?p.rows.slice(0,6).map(row=>({label:String(row.label||'').slice(0,32),value:String(row.value||'').slice(0,64)})):[];
      if(!usage.length)throw Error('本会话还没有统计数据');
      return surfaceMenu.open({x:p.x,y:p.y,owner,request_id:p.request_id,anchor:p.anchor,attachment:p.attachment,usage,items:[]});
    });
    expose('sessionModelMenu',(p,owner)=>{
      if(p.action==='dismiss')return surfaceMenu.dismiss(p.request_id,owner);
      const {modelCardData}=require('../ui/model-card.mjs');
      const sanitizeParams=raw=>{
        if(!raw||typeof raw!=='object')return null;
        const thinking=raw.thinking&&typeof raw.thinking==='object'?{
          key:String(raw.thinking.key||''),
          label:String(raw.thinking.label||'思考'),
          type:String(raw.thinking.type||'enum'),
          values:Array.isArray(raw.thinking.values)?raw.thinking.values.map(v=>typeof v==='boolean'?v:String(v)):[],
          min:Number.isFinite(raw.thinking.min)?raw.thinking.min:undefined,
          max:Number.isFinite(raw.thinking.max)?raw.thinking.max:undefined,
          value:raw.thinking.value===undefined||raw.thinking.value===null?'':raw.thinking.value,
          inactive:raw.thinking.inactive===true,
        }:null;
        return {
          profile_id:String(raw.profile_id||''),
          protocol:String(raw.protocol||''),
          thinking,
          thinking_always:raw.thinking_always===true,
          compact_at_tokens:Number.isSafeInteger(raw.compact_at_tokens)&&raw.compact_at_tokens>=0?raw.compact_at_tokens:200000,
          compact_follows_window:raw.compact_follows_window===true,
          compact_effective_tokens:Number.isSafeInteger(raw.compact_effective_tokens)&&raw.compact_effective_tokens>=0?raw.compact_effective_tokens:null,
          context_max:Number.isFinite(Number(raw.context_max))?Number(raw.context_max):0,
        };
      };
      const items=Array.isArray(p.items)?p.items.map(item=>({id:String(item.id),label:String(item.label||'').slice(0,180),selected:item.selected===true,model:modelCardData(item.model),params:sanitizeParams(item.params)})):[];
      return surfaceMenu.open({request_id:String(p.request_id||''),anchor:p.anchor,x:p.x,y:p.y,attachment:p.attachment,models:{title:String(p.title||'选择模型').slice(0,180)},items,owner});
    });
    expose('openModelSettings',async()=>{await moduleRuntime.reopen();return surface.navigate('settings');});
    expose('workspaceShift',p=>{
      const x=Number(p.x),z=win.webContents.getZoomFactor(),[width]=win.getContentSize();
      if(!Number.isFinite(x)||x<0)throw Error('工作区位移无效');
      const clamped=Math.min(x,Math.max(0,width/z*0.72));
      const offset=Math.round(clamped*z);
      extensions?.setInset(offset);browser?.setInset(offset);
      foldedOverlay?.setOffset(offset);eyraPresence?.setOffset(win,offset);
      return {ok:true};
    });
    expose('foldedSurface',p=>{if(p.presence){eyraPresence.setFrame(p.presence);}if(moduleRuntime?.mainOpen===false)p={...p,visible:false};if(!p.quick)eyraPresence.suppress(p.takesPresence===true?win:null);const result=foldedOverlay.surface(p);return result;});
    expose('extensionOpen',p=>runInstalledProgram(p.key,async()=>{
      if(canvasPage(p.key))return moduleRuntime.action({module:p.key,action:p.detached?'detach':'open',x:p.x,y:p.y});
      if(p.key==='link')await ensureOfficePage();
      if(p.key==='home')return surface.navigate('home');
      if(p.key==='coding'&&p.chatToggle===true){const wc=extensions.contents('coding');if(!wc||wc.isDestroyed()||activeModulePage!=='coding')throw Error('Coding 页面已切换');wc.send('plugin:event',{type:'chat-layer',action:'toggle'});return {ok:true};}
      return extensions.open(p,p.deferSurface?nativePrograms.presentation(p.key):undefined);
    }));
    expose('extensionDetach',p=>runInstalledProgram(p.key,async()=>{
      if(canvasPage(p.key))return moduleRuntime.action({module:p.key,action:'detach',x:p.x,y:p.y});
      if(p.key==='link')await ensureOfficePage();
      return extensions.detach(p);
    }));
    expose('extensionDock',async p=>{await packagesReady;return extensions.dock(p);});
    expose('extensionState',()=>extensions.state());
    expose('extensionCatalog',p=>extensions.publish(p.entries));
    expose('extensionSurface',async p=>{
      if(!p.visible)return extensions.surface(p);
      const result=await extensions.present(p,apply=>runInstalledProgram(p.key,()=>apply(nativePrograms.presentation(p.key))));
      if(!result.skipped)foldedOverlay.raise();
      return result;
    });
    expose('extensionContext',p=>{
      const page=String(p.page||'home');
      if(page!==activeModulePage)surfaceMenu.dismissAccount(win);
      activeModulePage=page;return extensions.context(p);
    });
    expose('moduleState',()=>({...moduleRuntime.state(),order:moduleOrder.read()}));
    expose('moduleAction',p=>moduleRuntime.action(p));
    const chatLayerPreferences=require('./chat-layer-preferences.cjs').createChatLayerPreferences(path.join(require('../src/paths.cjs').privatePath(config,'runtime'),'ui','chat-layers.json'));
    expose('chatLayerPreference',p=>chatLayerPreferences.call(p));
    const inboxReadingFile=path.join(require('../src/paths.cjs').privatePath(config,'runtime'),'ui','home-inbox.json');
    expose('homeInboxReading',p=>require('./inbox-reading.cjs').homeInboxReading(inboxReadingFile,p));
    expose('moduleDetach',p=>moduleRuntime.action({...p,action:'detach'}));
    expose('openHome',()=>surface.navigate('home'));
    expose('openEyra',()=>surface.navigate('eyra'));
    expose('collapseEyra',()=>surface.navigate('collapse-eyra'));
    expose('desktopMode',()=>({ok:true,mode:'home',embedded:true}));
    let pagesReady=false,pendingContacts=false;
    function showContacts(){
      if(!edition.hasModule('contacts'))return surface.navigate('home');
      if(pagesReady)return surface.navigate('contacts');
      pendingContacts=true;return {ok:true};
    }
    expose('pagesReady',()=>{pagesReady=true;if(pendingContacts){pendingContacts=false;showContacts();}return {ok:true};});
    win.webContents.on('did-start-navigation',(_event,_url,inPlace,mainFrame)=>{if(mainFrame&&!inPlace)pagesReady=false;});
    // Warm up the hidden Settings WebContentsView after Home settles so the first click on Settings is instant.
    // Skip prewarm during offscreen / AIDEBUG probe sessions where tests assert initial default preview state before first open.
    let settingsPrewarmTimer=null;
    const scheduleSettingsPrewarm=()=>{
      if(!edition.can('settings-prewarm')||settingsPrewarmTimer||offscreen||shutdown.started||process.env.AIEYRA_UI_PROBE||process.env.AIEYRA_AIDEBUG_PROBE)return;
      settingsPrewarmTimer=setTimeout(()=>{
        settingsPrewarmTimer=null;
        if(shutdown.started||!win||win.isDestroyed()||extensions.contents('settings'))return;
        void runInstalledProgram('settings',()=>shutdown.initializeView(()=>{
          if(!win||win.isDestroyed()||extensions.contents('settings'))return;
          return extensions.open({key:'settings',placement:'attached',deferSurface:true,waitForLoad:false});
        })).catch(()=>{});
      },1200);
      settingsPrewarmTimer.unref?.();
    };
    win.once('ready-to-show', () => showWorkspaceWindow());
    win.webContents.once('did-finish-load', () => { showWorkspaceWindow(); scheduleSettingsPrewarm(); });
    app.once('before-quit',()=>{if(settingsPrewarmTimer){clearTimeout(settingsPrewarmTimer);settingsPrewarmTimer=null;}});
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    const blockMainNav = (event) => event.preventDefault();
    win.webContents.on('will-navigate', blockMainNav);
    win.webContents.on('will-redirect', blockMainNav);
    win.webContents.on('will-frame-navigate', blockMainNav);
    win.webContents.on('will-attach-webview', blockMainNav);
    win.webContents.session.setPermissionRequestHandler(
      (_contents, _permission, callback) => callback(false),
    );
    win.webContents.session.setPermissionCheckHandler(() => false);
    if (!guardedSessions.has(win.webContents.session)) {
      guardedSessions.add(win.webContents.session);
      win.webContents.session.on('will-download', (event) => event.preventDefault());
    }
    const community=require('./community.cjs').createCommunityClient({
      installationKey:require('./growth-device.cjs').desktopInstallationKeys(
        require('../src/paths.cjs').privatePath(config,'desktop_profile'),safeStorage,initial.worker_executable||initial.executable
      )
    });
    growthObservation=()=>require('./growth-surface.cjs').readGrowthObservation(community);
    if(officeProduct&&!isolatedOffice){
      linkParticipation=require('./link-participation.cjs').createLinkParticipation({
        profile:researchOffice.profile.root,readOffice,changed:()=>{void development?.sample();}
      });
      development=require('./link-agenda.cjs').linkAgenda({client:community,verifyEnrollment:true,office:readOffice,profile:researchOffice.profile.root,programRows:linkParticipation.rows});
      void development.sample();
    }
    const authorizeProgramService=require('./program-service-authority.cjs').createProgramServiceAuthority(p=>core('workspace.conversation',p));
    const softwareAPI=require('./software-api.cjs').createSoftwareAPI({sessionId:descriptor.session_id,authorizeSession:authorizeProgramService,
      file:path.join(require('../src/paths.cjs').privatePath(config,'runtime'),'software-api',descriptor.session_id+'.json'),
      runtime:()=>moduleRuntime,order:{read:()=>moduleOrder.read(),write:value=>{const saved=moduleOrder.write(value);moduleRuntime.changed();if(win&&!win.isDestroyed()&&!win.webContents.isDestroyed())win.webContents.send('workspace:moduleState',{modules:{},order:saved});return saved;}},navigate:page=>surface.navigate(page),
      observe:async()=>{
        const modules={},state=moduleRuntime?.state(),mainVisible=!!(state?.main_open&&win&&!win.isDestroyed()&&!win.isMinimized()&&(offscreen||win.isVisible()));
        for(const id of require('./module-catalog.cjs').MODULES.filter(s=>s.host==='surface').map(s=>s.id)){const row=extensions.state().windows.find(w=>w.key===id),wc=extensions.contents(id);modules[id]={exists:!!row,ready:!!wc&&!wc.isDestroyed()&&!wc.isLoadingMainFrame(),visible:!!row?.visible&&(row.placement==='detached'||mainVisible&&(id==='home'?activeModulePage==='home':activeModulePage===id))};}
        modules.home={exists:true,ready:!homeContents.isLoadingMainFrame(),visible:!!mainVisible&&activeModulePage==='home'};
        for(const id of ['hub','code','workspace'])if(state?.modules?.[id]?.docked)modules[id]={exists:true,ready:true,visible:true};
        return {active_page:activeModulePage,modules};
      }});
    modPackages=require('./mod-packages.cjs').createModPackages({nativePrograms,autoStart:false,onError:error=>{if(win&&!win.isDestroyed())win.webContents.send('workspace:notice','程序包状态同步未完成，未释放的窗口已保留：'+error.message);},legacyProgramStorageRoot:path.join(require('../src/paths.cjs').privatePath(config,'resources'),'program-storage'),halo:haloStore,core,dataDir:require('../src/paths.cjs').dataDir(config),appearance:appearanceStore,BrowserWindow,session,offscreen,programWindow:options=>new (require('./shell-window.cjs').ShellWindow)({electron:require('electron'),...options,offscreen,theme:require('./window-theme.cjs').createWindowTheme(config),icon:path.join(root,'Client/Desktop/assets/os.ico')})});
    const desktopTools=require('./desktop-tools.cjs').createDesktopTools({surface,softwareAPI,modPackages,readOffice,readProjectKnowledge,linkParticipation,authorizeLink:fn=>nativePrograms.run('link',fn),sessionId:descriptor.session_id,authorizeSession:authorizeProgramService});
    const resources=require('./resources.cjs').createResources({client:community,directory:require('../src/paths.cjs').privatePath(config,'resources'),core,modPackages,privateRoots:[path.dirname(config),require('../src/paths.cjs').dataDir(config)]});
    const {createOfficialLibrary}=require('../../../Theme/runtime/official-library.cjs');
    themeLibrary=createOfficialLibrary({client:community,profile:profileStore,contactMedia:{
      async list(){const result=await core('workspace.conversation',{action:'contacts'});if(result?.ok===false)throw Error(result.error||'联系人列表暂不可用');if(!Array.isArray(result))throw Error('联系人列表暂不可用');return result;},
      async update(id,patch){const result=await core('workspace.conversation',{action:'contact_update',id,...patch});if(result?.ok===false)throw Error(result.error||'头像更新未完成');return result;}
    },directory:path.join(require('../src/paths.cjs').privatePath(config,'resources'),'theme-images'),decode:require('./theme-image-decoder.cjs').createThemeImageDecoder({nativeImage,BrowserWindow,session}),active:()=>!shutdown.started&&moduleRuntime?.mainOpen===true,changed:()=>{if(win&&!win.isDestroyed())win.webContents.send('workspace:settingsChanged',{method:'saveProfile'});extensions?.broadcast('settingsChanged',{method:'saveProfile'});}});
    await themeLibrary.initialize().catch(error=>console.warn('Bundled image initialization:',error));
    themeLibrary.start();
    const {powerMonitor}=require('electron');
    wallpaperMotion=require('../../../Theme/runtime/wallpaper-motion.cjs').createWallpaperMotion({
      client:community,profile:profileStore,directory:require('../src/paths.cjs').privatePath(config,'resources'),
      active:()=>!shutdown.started&&moduleRuntime?.mainOpen===true&&!!win&&!win.isDestroyed()&&win.isVisible()&&!win.isMinimized()&&!powerMonitor.isOnBatteryPower()
    });
    expose('themeLibrary',async (p,_owner,sender)=>{
      if(['motion','motion_started','motion_cancel'].includes(p.action)){
        if(!win||win.isDestroyed()||sender!==win.webContents)return {ok:false};
        return wallpaperMotion.call(p);
      }
      if(p.action==='manager_open'){await shell.openExternal(require('../../../Contracts/official-services.json').os);return {ok:true};}
      return themeLibrary.call(p);
    });
    const pluginData=require('../src/paths.cjs').dataDir(config),pluginTheme=require('./window-theme.cjs').createWindowTheme(config);
    const servers=hasProgram('servers')?require('./servers-program.cjs').createServersAdapter({
      refreshSource:nativeDevelopment?()=>nativePrograms.refresh('servers'):undefined,
      onReloadError:error=>console.warn('服务器开发版本未接入，继续使用上次可用版本。',error.message),
      dataDir:pluginData,safeStorage,Client:()=>new (require('ssh2').Client)(),
      open:()=>adapters.servers.open(),releasePage:()=>extensions.releasePage('servers'),
      randomAvatar:async()=>(await themeLibrary.call({action:'prepare',target:'avatar',mode:'random',intervalSeconds:3600})).value,
      pickImage:()=>dialog.showOpenDialog(extensions.window('servers')?.host||win,{title:'选择服务器的图',properties:['openFile'],filters:[{name:'图片',extensions:['png','jpg','jpeg','webp']}]}),
      changed:event=>{
        if(event.catalog)plugins?.changed();
        const contents=extensions.contents('servers');
        if(contents&&!contents.isDestroyed())contents.send('plugin:event',{type:event.type});
      },
      emit:(owner,event)=>{if(owner&&!owner.isDestroyed())owner.send('plugin:event',event);},
    }):null;
    // 保留既有 Aieyra 文档入口；便签程序已退出，不启动其服务。
    const modules=require('./module-catalog.cjs').MODULES;
    plugins=require('./plugins.cjs').createPlugins({dataDir:pluginData,configFile:dockConfig,
      modules,resources,modPackages,summaries:edition.summaries});
    const appPages=require('./module-catalog.cjs').MODULES.filter(s=>s.page).map(s=>s.id);
    // Workspace previews are returned through the trusted, project-bound desktop IPC.
    const stopPluginTheme=pluginTheme.watch(value=>{for(const id of appPages){const wc=extensions.contents(id);if(wc&&!wc.isDestroyed())wc.send('plugin:event',{type:'theme',theme:value});}});
    const pluginCall=async(event,p={})=>{
      const app=appPages.find(id=>extensions.contents(id)===event.sender);if(!app)throw Error('只能由程序页面调用');
      if(event.senderFrame!==event.sender.mainFrame)throw Error('只能由程序主页面调用');
      const frameUrl=String(event.senderFrame?.url??event.sender.getURL?.()??'');
      if(!/^file:\/\//i.test(frameUrl))throw Error('只能由本地程序页面调用');
      if(app==='coding'&&p.action==='drafts_saved')return codingDrafts.acknowledge(event.sender,p);
      if(app==='coding'&&codingDrafts.preparing(event.sender)&&['project_draft','draft_save'].includes(p.action))return codingProgram().user(p);
      if(p.scope==='os'&&p.action==='chat_layer'){
        if(app!=='coding'||!String(p.key||'').startsWith('coding:'))throw Error('对话显示偏好不属于此程序');
        return exposedHandlers.get('chatLayerPreference')({key:p.key,open:p.open,position:p.position});
      }
      if(p.scope==='theme')return app==='coding'?{...pluginTheme.read(),haloSelection:haloStore.public().selection}:pluginTheme.read();
      if(p.scope==='os'&&p.action==='sidebar'||app==='servers'&&p.action==='compose'&&['program','eyra'].includes(p.scope)){
        if(event.senderFrame!==event.sender.mainFrame)throw Error('请从程序主页面打开对话');
        const value={program:app,open:p.open!==false};
        if(p.action==='compose')value.text=String(p.text||'').slice(0,2000);
        if(moduleRuntime.state().modules[app]?.detached){
          const host=extensions.window(app)?.host;
          if(!host||host.isDestroyed())throw Error('程序窗口已关闭');
          host.webContents.send('extension:programSidebar',value);
        }else if(win&&!win.isDestroyed()&&!win.webContents.isDestroyed())win.webContents.send('workspace:programSidebar',value);
        return {ok:true};
      }
      if(app==='coding'&&(p.action==='canvas_document'||p.scope==='workspace')){
        throw Error('画布已集成到 Workspace，请从系统顶栏进入');
      }
      // 程序把一句话交给 Eyra：回到首页，放进输入框，由用户决定发不发。
      if(p.scope==='eyra'&&p.action==='compose'){
        const text=String(p.text||'').slice(0,2000);if(!text.trim())throw Error('内容为空');
        if(!win||win.isDestroyed()||win.webContents.isDestroyed())throw Error('主窗口已关闭');
        if(win.isMinimized())win.restore();if(!offscreen){win.show();win.focus();}win.webContents.send('workspace:composeDraft',{text});return {ok:true};
      }
      if(app==='coding')return nativePrograms.run('coding',async()=>{
        const result=await codingProgram().user(p);
        if(foregroundDemo&&p.action==='terminal')return {...result,items:[...result.items,...foregroundDemo.codingCalls()]};
        if(foregroundDemo&&p.action==='status')return {...result,demoOperations:foregroundDemo.codingCalls()};
        return result;
      });
      if(app==='center')return nativePrograms.run('center',()=>centerService.user(p));
      if(app==='servers'){
        if(event.senderFrame!==event.sender.mainFrame)throw Error('只能由服务器主页面调用');
        return nativePrograms.run('servers',()=>servers.user(p,event.sender));
      }
      throw Error('未知的应用');
    };
    ipcMain.handle('plugin:invoke',(event,p)=>pluginCall(event,p).catch(error=>({ok:false,error:String(error.message||error)})));
    expose('apps',async p=>{
      const result=await plugins.call(p);
      return p?.action==='list'?{...result,legacyLinkRetired:true}:result;
    });
    expose('appsMenu',async p=>{
      const {topLevel}=require('./program-domains.cjs'),rows=topLevel((await plugins.call({action:'list'})).apps);
      const choice=await surfaceMenu.open({x:p.x,y:p.y,attachment:p.attachment,apps:rows,items:rows.map(row=>({id:row.id,label:row.title})),onToggle:async id=>{const row=rows.find(a=>a.id===id);if(!row)return null;row.pinned=!row.pinned;return topLevel((await plugins.call({action:'pin',id,pinned:row.pinned})).apps);}});
      return {ok:true,choice:choice||''};
    });
    async function programSections(p,owner=win){
      const group=require('./program-domains.cjs').domain(p.page);
      if(!group)throw Error('当前页面没有程序菜单');
      const available=new Set((await plugins.call({action:'list'})).apps.map(row=>row.module));
      const items=Object.entries(group.pages).filter(([id])=>available.has(id)).map(([id,label])=>({id,label}));
      if(group.id==='center'&&available.has('center'))items.push({id:'overview',label:'近期态势'},{id:'updates',label:'系统更新'},{id:'knowledge',label:'项目共识与地图'});
      if(!items.length)throw Error('相关程序暂不可用');
      if(p.choice===undefined)return {ok:true,owner:group.id,items};
      const choice=p.choice;
      if(!items.some(row=>row.id===choice))throw Error('程序操作已变化，请重新展开');
      const panel=group.id==='center'&&['center','overview','updates','knowledge'].includes(choice);
      const target=panel?'center':choice;
      if(target!==p.page){
        if(owner===win&&moduleRuntime.state().modules[target]?.detached){
          await moduleRuntime.action({module:target,action:'dock',fromTab:true});
        }
        await moduleRuntime.action({module:target,action:owner===win?'open':'detach'});
      }
      if(panel){await extensions.ready('center');extensions.contents('center')?.send('plugin:event',{type:'center-panel',page:choice==='center'?'neural':choice});}
      return {ok:true,choice};
    }
    plugins.subscribe(()=>{if(win&&!win.isDestroyed())win.webContents.send('workspace:appsChanged');});
    void plugins.changed();
    forumSync=require('./forum-sync.cjs').createForumSync({client:community,directory:require('../src/paths.cjs').privatePath(config,'forum')});
    const releaseCheck=require('../src/release-check.cjs').localRelease(initial);
    managedUpdates=updatesEnabled?require('../src/managed-updates.cjs').createManagedUpdates({root,fetchImpl:community.authorizedFetch,signedIn:()=>community.status().signedIn,subscribe:community.subscribe,storePath:process.platform==='darwin'?require('../src/paths.cjs').privatePath(config,'updates'):undefined}):null;
    officialAccount = require('./official-account.cjs').createOfficialAccount({BrowserWindow,session,owner:()=>win,core,community,config,offscreen,onWindow:portal=>require('../src/interface-zoom.cjs').forConfig(config).attach(portal,{minimum:[360,360]}),onChange:accountChanged});
    function accountChanged(state){
      issueReports?.accountChanged();
      surfaceMenu?.accountChanged?.(state);
      if(win&&!win.isDestroyed())win.webContents.send('workspace:accountChanged',state);
      extensions?.broadcast('accountChanged',state);
    }
    const programEvidence=require('./program-evidence.cjs').createProgramEvidence();
    const centerBridge=edition.can('hub.rpc')?require('./center-bridge.cjs').createCenterBridge({
      programEvidence,
      root,config,initial,edition,journal,hubQuery,uiObserve,programView,
      coreCall:core,sendBoardHint,authorizeSession:authorizeProgramService,
    }):null;
    communityBridge=await require('./community.cjs').startCommunityBridge({close:()=>{ipcMain.removeHandler('plugin:invoke');stopPluginTheme();tipWindow?.close();void centerBridge?.close?.();plugins.close();resources.close();forumSync.close();development?.close();community.close();},call:async (p,signal)=>{
      if(['_desktop','_server','_link','_center','_center_lab'].includes(p.action)&&require('../src/resources.cjs').releaseStage().chat_only)return {ok:false,error:'此版本只支持对话'};
      if(p.action==='_center'||p.action==='_center_lab'){
        if(!centerBridge)return {ok:false,code:'EDITION_NOT_ENABLED',error:'当前发行版未启用研发中枢（hub-dev）'};
        return centerBridge.call(p.action,p.arguments,p.session_id);
      }
      if(p.action==='_desktop')return desktopTools.call(p.arguments,p.session_id,signal);
      if(p.action==='_server'){
        if(p.session_id!==descriptor.session_id&&!await authorizeProgramService(p.session_id,{action:'server'}))throw Error('服务器操作需要当前已授权会话');
        if(!servers)return {ok:false,code:'PROGRAM_UNAVAILABLE',error:'当前版本未安装服务器程序。'};
        return nativePrograms.run('servers',()=>servers.agent(p.arguments));
      }
      if(p.action==='_link'){
        const action={status:'link_status',registry:'office_registry',knowledge:'office_knowledge'}[p.arguments?.action];
        if(typeof action!=='string')throw Error('工位查询支持 status、registry 和 knowledge。工单与消息请从本人已接入的协作工位操作。');
        return desktopTools.call({action,query:p.arguments.query},p.session_id,signal);
      }
      if(p.action==='_apps')return {ok:false,error:'当前核心未安装此程序'};
      if(p.action==='_feedback')return {ok:false,error:'私密反馈已停用；请由 Eyra 发布公开问题帖子'};
      if(p.action==='_updates'){
       const {updateStatus,updateToolReply}=require('./settings-updates.cjs');
       // Only the originating tool call knows which review the user saw.
       // Never fill missing approval fields from the current account.
       const args=p.arguments;
       if(updatesEnabled&&args?.action==='decide'&&['defer','reject'].includes(args.decision)&&
          (!args.release_id||!args.review_round))
        throw Object.assign(Error('缺少原更新版本或核对轮次，请重新查看后确认'),{code:'update_changed'});
       const result=p.arguments?.action==='status'
        ?updateStatus({updates:managedUpdates,version:initial.version,channel:edition.channel,releaseCheck})
        :updatesEnabled?await managedUpdates.call(p.arguments):{ok:false,error:'当前安装未启用官方更新'};
       return updateToolReply(result);
      }
      // Request preparation reads this local, account-scoped snapshot. It must
      // not wait for the account server or retry login on every model request.
      if(p.action==='home_digest')return forumSync.digest();
      if(p.action==='home_preferences')return forumSync.preferences(p);
      if(!community.status().signedIn&&!['center_local','center_migrate','center_open','center_remove'].includes(p.action))await officialAccount.refreshIfNeeded();
      if(p.action==='home_refresh')return forumSync.refresh();
      if(['center_local','center_acquire','center_publish_file','center_install','center_migrate','center_apply','center_restore_theme','center_open','center_remove'].includes(p.action)){if(p.action==='center_publish_file')forumSync.authorize({...p,action:'publish'});const out=await resources.call(p);if(['center_install','center_migrate','center_remove'].includes(p.action))plugins.changed();return out;}
      forumSync.authorize(p);return community.call(p);
    }});
    if (shutdown.started) return;
    if(hasProgram('browser')){
    const referencePending=new Map();
    expose('browserReference',async p=>{
      if(p.action==='accepted'){const pending=referencePending.get(p.id);if(pending){referencePending.delete(p.id);clearTimeout(pending.timer);p.ok?pending.resolve():pending.reject(Error(p.error||'未能加入草稿'));}return {ok:true};}
      if(p.action!=='reveal')throw Error('未知网页引用操作');
      const state=await core('workspace.snapshot',{});return browser.revealReference(state.session_id,p.reference);
    });
    browser=require('./browser.cjs').createEmbeddedBrowser({attachAgentShell:p=>extensions.attachShell(p),nativeModal,registerDrop,authorize:()=>nativePrograms.assert('browser'),win,config,secretExecutable:initial.worker_executable||initial.executable,offscreen,presence:eyraPresence,deskPark:()=>deskPark,accountSession:()=>officialAccount?.browserSession(),
      openServers:detached=>moduleRuntime.action({module:'servers',action:detached?'detach':'open'}),
      canReference:()=>!!composerDraft&&!shutdown.started&&moduleRuntime?.mainOpen!==false,
      onReference:async(reference,{detached,window:target,bottomInset})=>{
        const state=await core('workspace.snapshot',{});
        const result=await attachmentStore.chooseFileBytes({name:('网页区域 · '+(reference.title||reference.tag)).replace(/[\\/\x00-\x1f]/g,' ').slice(0,180)+'.json',bytes:Buffer.from(JSON.stringify(reference))});
        for(const a of result.attachments)a.web_reference=reference;
        await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{referencePending.delete(reference.id);reject(Error('草稿保存尚未确认，请重试'));},15000);referencePending.set(reference.id,{resolve,reject,timer});win.webContents.send('workspace:browserReference',{id:reference.id,session_id:state.session_id,result,detached});});
        if(!detached){eyraPresence.suppress(target);foldedOverlay.target(target,{bottomInset});}
      },mainAvailable:()=>moduleRuntime?.mainOpen!==false,onDock:()=>{if(moduleRuntime?.mainOpen!==false)surface.navigate('browser');},onEyra:()=>{void moduleRuntime.reopen().then(()=>surface.navigate('home'));},onChange:state=>{if(win&&!win.isDestroyed())win.webContents.send('workspace:browserChanged',state);moduleRuntime?.changed();}});
    browserBridge=await require('./browser-bridge.cjs').startBrowserBridge({
     execute:(...args)=>nativePrograms.run('browser',()=>browser.execute(...args)),
     canvas:(owner,args,signal)=>workspaceProgram().arrange(owner,args,signal),
     images:(owner,args,signal)=>officialAccount.canvasImages(owner,args,signal),
     close:()=>browser.close()
    });
    if (shutdown.started) return;
    await core('workspace.browser_bridge',{url:browserBridge.url});hostTrace('browser-bridge');
    if (shutdown.started) return;
    expose('browserStatus',()=>browser.status());
    expose('browserSurface',(p,owner)=>{const result=p.work?browser.workSurface(p,extensions.window('home')||owner,true):browser.surface(p);foldedOverlay.raise();return result;});
    expose('browserUser',p=>nativePrograms.run('browser',()=>browser.user('program/browser',p)));
    }
    await core('workspace.community_bridge',{url:communityBridge.url});hostTrace('community-bridge');
    if (shutdown.started) return;
    // AI-NODE: topbar.account.card | 右上角额度卡 | .account-panel | topbar.account.quota, topbar.account.compact
    const accountCard=()=>{
      const state=officialAccount.status(),u=state.user||{},money=n=>n!=null&&Number.isFinite(Number(n))?'$'+(Number(n)/500000).toFixed(2):'—';
      return {name:u.username||u.name||'Aieyra',avatar:u.avatar||'',meta:[u.nickname&&u.nickname!==u.username?u.nickname:'',u.signature||u.email,u.group].filter(Boolean).join(' · '),balance:money(u.quota),used:money(u.usedQuota),requests:u.requestCount==null?'—':Number(u.requestCount).toLocaleString('zh-CN'),updated:state.refreshError?'更新暂不可用 · 显示上次记录':state.verifiedAt?'更新于 '+new Date(state.verifiedAt).toLocaleTimeString('zh-CN'):'正在验证账号'};
    };
    expose('account', async (p,owner,sender) => {
      if(p.action==='dismiss_menu')return surfaceMenu.dismissAccount(owner,p.request_id||'');
      // AI-CHAIN: topbar.account.card -> ui.surface-menu | account menu | topbar
      if(p.action==='menu'){
        if(!officialAccount.status().signedIn)return {ok:true};
        const request_id=String(p.request_id||require('node:crypto').randomUUID()),result=surfaceMenu.open({x:p.x,y:p.y,anchor:p.anchor,attachment:p.attachment,request_id,account:accountCard(),items:[],owner});
        void officialAccount.refreshIfNeeded().then(state=>{if(state.signedIn)surfaceMenu.update({request_id,account:accountCard()});else surfaceMenu.dismiss(request_id,owner);}).catch(()=>{});
        await result;
        return {ok:true};
      }
      if(p.action==='profile'||p.action==='website')return officialAccount.openSite(p.action==='profile'?'profile':'home');
      if(p.action==='status')return officialAccount.status();
      if(p.action==='refresh')return officialAccount.refresh();
      if(p.action==='login')return officialAccount.login({parent:owner,opener:sender,waitForClose:p.wait_for_close===true});
      if(p.action==='select')return officialAccount.select(p.id);
      if(p.action==='keys')return officialAccount.keys({token_id:p.token_id});
      if(p.action==='sync')return officialAccount.keys({refresh:true});
      if(p.action==='connect')return officialAccount.connect(p);
      if(['catalog','parameters','test','save'].includes(p.action))return officialAccount[p.action](p);
      // 设置 · 请求记录：官网日志、本地账本，以及右上角本会话统计（官网线路换成账号站数据）。
      if(p.action==='requests_official')return officialAccount.logs(p);
      // AI-CHAIN: desktop.ipc -> desktop.records | requests_local 按资料根读账本
      // AI-CHAIN: api.records -> desktop.records | 本机记录查询经 IPC 读账本
      if(p.action==='requests_local')return require('./request-records.cjs').local(require('../src/paths.cjs').dataDir(config),p);
      if(p.action==='requests_sessions'){const [catalog,current]=await Promise.all([core('workspace.conversation',{action:'session_usage',all:true}),core('workspace.snapshot',{})]);if(catalog?.ok===false)return catalog;const since=Number(current?.started_at)||appStartedAt;return require('./request-records.cjs').forWorkspace(require('../src/paths.cjs').dataDir(config),{...p,since:p.since||since},catalog.sessions,current);}
      if(p.action==='requests_session')return require('./request-records.cjs').session(require('../src/paths.cjs').dataDir(config),p);
      if(p.action==='logout')return officialAccount.logout();
      throw Error('未知账号操作');
    });
    expose('feedback',async()=>({ok:false,error:'私密反馈已停用；旧本地记录不会上传，请由 Eyra 发布公开问题帖子'}));
    cloudUpdates=require('./cloud-updates.cjs').createCloudUpdates({requestExit:prepare=>startShutdown(0,'all',prepare),window:()=>win,root,config,initial,descriptor:()=>descriptor,core,canHandoff:()=>community.status().signedIn&&officialAccount.canHandoff(),onAvailable:info=>extensions?.broadcast('settingsChanged',{method:'updateAvailable',...info}),onUpdateError:()=>issueReports?.system('update_error')});
    // 本地编译默认关闭官方更新和安装补全，避免历史签名基线覆盖当前安装。
    expose('updateReady',()=>cloudUpdates.ready({bootstrapEnabled:updatesEnabled}));
    expose('updateAcknowledge',p=>cloudUpdates.acknowledge(p));
    if(updatesEnabled)cloudUpdates.start();
    void officialAccount.refresh();
    expose('bootstrap', async () => {
      await core('workspace.activate');
      const current=await core('workspace.snapshot',{cursor:0});
      let savedDraft=null,draftError='';
      if(initial.mode==='os')try{
        composerDraft||=require('./composer-draft.cjs').createComposerDraft(config,current.workdir);
        savedDraft=await composerDraft.open();
      }catch(error){draftError='上次草稿暂未恢复，原记录已保留：'+error.message;}
      return {
      edition: { id: edition.id, product: edition.product, brandHtml: edition.brandHtml, modules: edition.modules, capabilities: edition.capabilities },
      features: require('../src/resources.cjs').releaseStage(),
      identityPalette: require('./profile.cjs').identityPalette(),
      snapshot: current,
      composer_draft:savedDraft,composer_draft_error:draftError,
      profile: profileStore.read(),
      appearance: appearanceStore.read(),
      attachment_reference_token: attachmentStore.references.begin(),
      account: officialAccount.status(),
      };
    });
    expose('saveComposerDraft',p=>{if(!composerDraft||p.session_id!==initial.session_id)throw Error('草稿不属于当前主会话');return composerDraft.save(p);});
    expose('growthRoom',require('./contacts-room.cjs').createContactsRoom(community));
    expose('groupDraft',async p=>{
      groupDraftStore||=require('./group-draft.cjs').createGroupDraftStore(config);
      if(p?.action==='load')return groupDraftStore.load(p.id);
      if(p?.action==='save')return groupDraftStore.save(p);
      throw Error('群聊草稿操作无效。');
    });
    expose('composerCloseReady',p=>{const accepted=composerClose?.id===p.id;if(accepted)composerClose.resolve(p.ok===true);return {ok:true,accepted};});
    expose('context',async p=>{
      if(['new','switch','reset','edit','restore','memory','provider'].includes(p.action)){
        if(composerDraft){const draft=await composerDraft.inspect();if(draft.outbox?.length)throw Error('输入框仍有待发消息，请先发送或移除后再切换上下文。');}
      }
      return core('workspace.context',p);
    });
    let runtimePromptEditor;
    expose('runtimePrompts',p=>{
      runtimePromptEditor||=require('./runtime-prompts.cjs').createRuntimePromptEditor(require('../src/resources.cjs').root());
      return runtimePromptEditor.call(p);
    });
    const updateIntegrity=edition.can('update-integrity')?require('../src/update-integrity.cjs').createIntegrity({root}):null;
    if(updateIntegrity)app.once('will-quit',()=>updateIntegrity.close());
    const settingsUpdates=require('./settings-updates.cjs').createSettingsUpdates({updates:managedUpdates,version:initial.version,releaseCheck,home:()=>descriptor,conversation:conversationCall,community,integrity:updateIntegrity,onApproved:()=>cloudUpdates?.kick?.(),channel:edition.channel});
    const repositoryUpdates=require('./repository-updates.cjs').createRepositoryUpdates({
      root,community,home:()=>descriptor,conversation:conversationCall,
      installing:()=>{const state=managedUpdates?.status();return !!state?.operation||['waiting_idle','handoff'].includes(state?.phase);}
    });
    expose('settingsUpdates',p=>String(p?.action).startsWith('repository_')?repositoryUpdates(p):settingsUpdates(p));
    let centerService,centerWorker;
    if(hasProgram('center')){
    const centerData=require('../src/paths.cjs').dataDir(config);
    const sampleCenterHost=require('./center-telemetry.cjs').createCenterTelemetry({app,screen:require('electron').screen,dataDir:centerData});
    const {inspectJson,atomicWriteBytesAsync}=require('./json-storage.cjs');
    function readCenterSnapshot(name,maxBytes){
      const snapshot=inspectJson(path.join(centerData,'center',name),{maxBytes});
      if(snapshot.status==='missing')return null;
      if(snapshot.status==='valid')return snapshot.value;
      throw Object.assign(Error('中枢记录读取失败'),{code:snapshot.error.code});
    }
    const {featureSpecs,createLearningSettings}=officialRequire('../../../Program/official/center/learning.cjs');
    const writeCenterJson=(file,value)=>atomicWriteBytesAsync(file,JSON.stringify(value)+'\n');
    const model=officialRequire('../../../Program/official/center/health-model.cjs').createHealthModel({
      file:path.join(centerData,'center','health-model.json'),readJson:inspectJson,
      writeJson:writeCenterJson,features:featureSpecs,
    });
    const learningSettings=createLearningSettings({
      file:path.join(centerData,'center','learning-settings.json'),readJson:inspectJson,writeJson:writeCenterJson,
    });
    const statusLog=officialRequire('../../../Program/official/center/status-log.cjs').createStatusLog({
      file:path.join(centerData,'center','status-log.json'),readJson:inspectJson,writeJson:writeCenterJson,
    });
    centerWorker=require('./center-worker.cjs').createCenterWorker({root,profile:centerData,report:hostTrace});
    issueReports=officialRequire('../../../Program/official/center/issue-reports.cjs').createIssueReports({directory:path.join(centerData,'center'),root,version:initial.version,client:community,accountStatus:()=>officialAccount.status(),
      confirm:async details=>(await askPageDialog(win,'public-feedback',details,''))===true});
    centerService=officialRequire('../../../Program/official/center/service.cjs').createCenterProgram({
      updates:settingsUpdates,community,conversation:conversationCall,sampleHost:sampleCenterHost,model,
      learningSettings,statusLog:{...statusLog,observe(checks,at){
        if(statusLog.observe(checks,at)){
          void statusLog.flush().then(()=>centerWorker.sample()).catch(()=>hostTrace('center-worker','status-log-unavailable'));
        }
      }},issueReports,buildId:initial.build?.build_id,appVersion:initial.version,
      telemetryFile:path.join(centerData,'center','telemetry.json'),writeTelemetry:async(file,event)=>{
        const changes=await require('./center-revisions.cjs').observeChanges(config);
        await writeCenterJson(file,{...event,local_changes:changes});
      },
      holdoutFile:path.join(root,'runtime','central','holdout-summary.json'),
      ...(process.env.AIEYRA_FOREGROUND_DEMO===config&&process.env.AIEYRA_DEMO_SCENE==='center-holdout-fixture'
        ?officialRequire('../../../AIDEBUG/center-holdout.cjs').fixtureSources(config):{}),
      readAdvisory:()=>readCenterSnapshot('advisory.json',8192),
      readInvestigation:()=>readCenterSnapshot('investigation.json',1048576),
      readBrowser:()=>browser.status(),
      readProjectKnowledge,
      readLink:require('./link-office-status.cjs').createLinkOfficeStatus({
        productRoot:officeProduct,
        ...researchOffice,
        workspacePage:()=>extensions.contents('link'),
      }),
      readCore:()=>core('workspace.snapshot',{include_activity:false}),readPrograms:()=>core('workspace.conversation',{action:'programs'}),
      readSystemErrorRecords:page=>core('workspace.system_error_records',page),
      readLinkBoard:()=>core('workspace.snapshot',{view:'internal_link'}),
      readDiagnostics:async()=>{
        const [apiProbe,stateProbe]=await Promise.allSettled([
          softwareAPI.call({action:'describe'},descriptor.session_id),
          softwareAPI.call({action:'modules'},descriptor.session_id),
        ]);
        const api=apiProbe.status==='fulfilled'&&apiProbe.value?.ok===true?apiProbe.value:null;
        const state=stateProbe.status==='fulfilled'&&stateProbe.value?.ok===true?stateProbe.value:null;
        const programs=require('../../../Program/official/catalog.cjs').programs.map(p=>({
          id:p.packageID,name:p.title,version:p.manifest.version,operations:p.definition.operations,
        }));
        const build=initial.build?.build_id;
        const verification={};
        if(/^[a-f0-9]{30,64}$/.test(build||'')){
          for(const lane of ['foreground','background']){
            const file=path.join(root,'..','AIDEBUG','verification',lane,build+'.json');
            try{
              const stat=fs.lstatSync(file);
              if(!stat.isFile()||stat.size>4096)continue;
              const receipt=JSON.parse(fs.readFileSync(file,'utf8'));
              if(receipt.schema!=='aieyra.aidebug-result/2'||receipt.lane!==lane||receipt.build!==build||
                !/^[A-Za-z0-9-]{1,160}$/.test(receipt.run)||!['passed','partial','failed','stopped'].includes(receipt.status)||
                !Number.isFinite(Date.parse(receipt.completed))||!Number.isSafeInteger(receipt.passed)||!Number.isSafeInteger(receipt.total)||
                receipt.passed<0||receipt.total<receipt.passed)continue;
              const {scene,run,completed,status,passed,total,images,actions,frames,framesRequested}=receipt;
              verification[lane]={scene,run,completed,status,passed,total,images,actions,frames,framesRequested};
            }catch(error){if(error.code!=='ENOENT')hostTrace('aidebug-verification-read','invalid receipt');}
          }
        }
        return {ok:true,build:initial.build,observedAt:state?.observed_at||new Date().toISOString(),
          api:api?{protocol:api.protocol,actions:api.actions}:null,
          desktop:state?{activePage:state.active_page,foreground:win.isFocused(),modules:state.modules.map(({id,title,placement,visible,starting,ready,error})=>
            ({id,title,placement,visible,starting,ready,attention:!!error}))}:null,programs,verification,
          ...(foregroundDemo?{foregroundRun:foregroundDemo.diagnostics()}:{})};
      },
      openManagement:id=>moduleRuntime.action({module:id,action:'open'}),openPage:()=>adapters.center.open(),releasePage:()=>extensions.releasePage('center'),
      download:()=>exposedHandlers.get('openLink')({url:require('../../../Contracts/official-services.json').download}),
    });
    centerMonitor={close:async()=>{const reports=issueReports;issueReports=null;try{await Promise.all([reports?.close(),centerService.shutdown()]);}finally{await centerWorker.close();}}};
    }else if(edition.can('hub.rpc')&&!offscreen&&!isolatedOffice&&!process.env.AIEYRA_UI_PROBE&&!process.env.AIEYRA_AIDEBUG_PROBE){
    // Program/official/center 已退场；现行研发中枢（hub.rpc）按需挂接低频受限宿主遥测原子落盘，不为旧程序保活。
    const centerData=require('../src/paths.cjs').dataDir(config);
    const telemetryMod=require('./center-telemetry.cjs');
    const sampleCenterHost=telemetryMod.createCenterTelemetry({app,screen:require('electron').screen,dataDir:centerData,minIntervalMs:15_000});
    const hostTelemetry=telemetryMod.createHostTelemetryWriter({
      sampleHost:sampleCenterHost,
      file:path.join(centerData,'center','telemetry.json'),
      buildId:initial.build?.build_id,
      appVersion:initial.version,
      intervalMs:60_000,
      initialDelayMs:15_000,
      maxBackoffMs:600_000,
      isActive:()=>!shutdown.started,
      report:hostTrace,
    });
    centerMonitor={close:()=>hostTelemetry.close()};
    }
    const extensionPackages=require('./extension-settings.cjs').createExtensionSettings({core,packages:modPackages,resources,dialog,changed:()=>plugins.changed(),exportAgent:p=>require('./agent-template-export.cjs').exportAgentTemplate({core,dialog,...p}),selectTask:id=>{surface.navigate('home');win.webContents.send('workspace:selectTask',{id});},appearance:()=>appearanceStore.read()});
    expose('extensionPackages',(p,owner)=>extensionPackages.call(p,{parent:owner||win,sender:extensions.contents('settings')}));
    expose('settingsBootstrap',()=>shutdown.initializeView(async()=>{
      // Both reads are independent. Let local profile decoding overlap the
      // round trips instead of serializing them on the first visible frame.
      const [onboarding,appearance,profile]=await Promise.all([
        core('settings',{action:'onboarding_status'}),
        core('settings',{action:'os_appearance_read'}),
        Promise.resolve().then(()=>profileStore.read())
      ]);
      return {ok:true,edition:{id:edition.id,product:edition.product,brandHtml:edition.brandHtml,modules:edition.modules,capabilities:edition.capabilities},
        features:require('../src/resources.cjs').releaseStage(),identityPalette:require('./profile.cjs').identityPalette(),
        onboarding,profile,appearance,account:officialAccount.status()};
    }));
    expose('halo',p=>{if(p?.action==='read')return haloStore.public();if(p?.action==='reset'){const current=haloStore.read();return haloStore.update(null,current.version);}throw Error('无效光圈操作');});
    const wallpaper=require('./program-wallpaper.cjs');
    const programWallpaper=(p,owner,sender)=>p?.action==='bounds'?wallpaper.corner(owner,sender):wallpaper.programWallpaper(profileStore,p,value=>{
      if(win&&!win.isDestroyed())win.webContents.send('workspace:wallpaper',value);
      extensions?.broadcast('wallpaper',value);
      if(value.action==='set'){
        if(win&&!win.isDestroyed())win.webContents.send('workspace:settingsChanged',{method:'saveProfile'});
        extensions?.broadcast('settingsChanged',{method:'saveProfile'});
      }
    });
    expose('programWallpaper',programWallpaper);
    expose('profile', () => ({ ok: true, profile: profileStore.read() }));
    let roleProfiles;
    expose('builtinRole',p=>{roleProfiles||=require('../src/role-profile.cjs').createRoleProfile(config,()=>officialAccount?.status()?.user?.id||'');const result=roleProfiles.call(p);if(p.action==='save'){win?.webContents.send('workspace:settingsChanged',{method:'saveProfile'});extensions?.broadcast('settingsChanged',{method:'saveProfile'});}return result;});
    const reportingWindows=new WeakSet();
    expose('settingsObserved',(p,owner)=>{
      const observation=require('../src/settings-observation.cjs'),target=owner||win,id=target.id;
      const result=observation.acknowledge(config,p.scope,p.version,id);
      if(result.observed&&!reportingWindows.has(target)){
        reportingWindows.add(target);
        target.once('closed',()=>observation.release(config,id));
      }
      return result;
    });
    expose('appearance',(p,owner)=>{
      if(['os_theme_preset_export','os_theme_preset_import'].includes(p.action))return require('./theme-preset-files.cjs').themePresetFile({core,dialog,parent:owner||win},p);
      if(!['os_appearance_read','os_appearance_update'].includes(p.action))throw Error('无效外观操作');
      return core('settings',p);
    });
    expose('saveProfile', (p) => {
      const profile=profileStore.save(p);
      win?.webContents.send('workspace:settingsChanged',{method:'saveProfile'});
      extensions?.broadcast('settingsChanged',{method:'saveProfile'});
      return {ok:true,profile};
    });
    expose('programProjection',p=>readProgramProjection(p));
    expose('deskPreview',p=>{
      const key=p?.module;
      if(canvasPage(key)&&extensions.window(key)?.placement==='detached')return extensions.preview(key);
      if(!['home','hub','code','workspace'].includes(key))return extensions.preview(key);
      return deskPark.preview(key,homeContents,{
        isCurrent:()=>!!win&&!win.isDestroyed()&&(!['code','workspace'].includes(key)||activeModulePage===key),
      });
    });
    expose('chooseAttachments',async(p={})=>{
      const media=p?.kind==='media';
      const result=await dialog.showOpenDialog(win,{title:media?'添加图片或视频':'添加文件',properties:['openFile','multiSelections'],...(media?{filters:[{name:'图片与视频',extensions:['png','jpg','jpeg','gif','webp','bmp','mp4','mov','webm','mkv','avi','mp3','wav','m4a']},{name:'所有文件',extensions:['*']}]}:{})});
      if(result.canceled)return {ok:true,cancelled:true};
      return {ok:true,...await albumAttachments(await attachmentStore.chooseBatch(result.filePaths))};
    });
    expose('attachmentReferences',p=>attachmentStore.references.sync(p));
    // 双击消息复制：写系统剪贴板，不依赖页面焦点。
    expose('copyText',p=>{const text=typeof p?.text==='string'?p.text.slice(0,2000000):'';require('electron').clipboard.writeText(text);return {ok:true};});
    expose('stageAttachmentPaths',async p=>albumAttachments(await attachmentStore.chooseBatch(p.paths)));
    expose('stageAttachmentBytes',async p=>albumAttachments(await attachmentStore.chooseBytes(p)));
    expose('stageFileBytes',async p=>albumAttachments(await attachmentStore.chooseFileBytes(p)));
    expose('attachmentMedia',p=>require('./media-preview.cjs').previewAttachmentMedia(attachmentStore,p.attachment));
    expose('imageLibrary',async(p={})=>{
      if(p.action==='list')return imageLibrary.list(p);
      if(p.action==='hide'||p.action==='restore')return imageLibrary.setHidden(p.ids,p.action==='hide');
      if(p.action==='preview')return imageLibrary.preview(p.id,{size:p.size,thumbnail:p.thumbnail===true});
      if(p.action==='attachment'){
        const [a]=await attachmentStore.verify([p.attachment]);
        if(a.kind!=='image')throw Error('这个附件是普通文件');
        return imageLibrary.previewFile(a.asset,{size:p.size,thumbnail:p.thumbnail===true,sha256:a.sha256});
      }
      if(p.action==='folder_create')return imageLibrary.createFolder(p.name);
      if(p.action==='folder_rename')return imageLibrary.renameFolder(p.id,p.name);
      if(p.action==='folder_delete')return imageLibrary.deleteFolder(p.id);
      if(p.action==='move')return imageLibrary.move(p.ids,typeof p.folder==='string'?p.folder:'');
      if(p.action==='attach'){
        // A folder is referenced as the images in it.
        if(p.folder)p={...p,ids:await imageLibrary.folderItems(p.folder)};
        if(!Array.isArray(p.ids)||!p.ids.length)throw Error('这里还没有图片');
        if(p.ids.length>10)throw Error('一条消息最多引用 10 张图片');
        const items=[];for(const id of p.ids)items.push(await imageLibrary.resolve(id));
        const result=await attachmentStore.chooseBatch(items.map(x=>x.path));for(const a of result.attachments){const item=items.find(x=>x.id===a.sha256);if(item){const ext=path.extname(item.path),base=(item.name||'图片').replace(/[\\/]/g,' ').slice(0,190);a.name=path.extname(base).toLowerCase()===ext.toLowerCase()?base:base+ext;}}
        return albumAttachments(result);
      }
      if(p.action==='reveal'){shell.showItemInFolder((await imageLibrary.resolve(p.id)).path);return {ok:true};}
      if(p.action==='export'){
        if(!Array.isArray(p.ids)||!p.ids.length||p.ids.length>100)throw Error('每次请选择 1–100 张图片');
        const files=[];for(const id of p.ids)files.push(await imageLibrary.resolve(id));
        const picked=await dialog.showOpenDialog(win,{title:'导出图片到文件夹',properties:['openDirectory','createDirectory']});
        if(picked.canceled)return {ok:true,cancelled:true};
        let count=0;const failed=[];for(const file of files){const target=path.join(picked.filePaths[0],'Aieyra-'+file.id.slice(0,16)+path.extname(file.path));try{await fs.promises.copyFile(file.path,target,fs.constants.COPYFILE_EXCL);count++;}catch(e){failed.push(e.code==='EEXIST'?'已存在同名图片':file.name+'：导出失败');}}
        return {ok:true,count,failed};
      }
      throw Error('未知相册操作');
    });
    const chooseImage=async (background=false,owner=win) => {
      const result = await dialog.showOpenDialog(owner, { title: background?'选择空间背景':'选择头像', properties: ['openFile'], filters: [{ name: '图片', extensions: ['png','jpg','jpeg','webp'] }] });
      if (result.canceled || !result.filePaths[0]) return { ok: true, cancelled: true };
      const file = result.filePaths[0];
      if (typeof file !== 'string' || !file || file.includes('\x00') || /^[\\/]{2}/.test(file)) throw Error('不支持网络或无效图片路径');
      const MAX_IMG_BYTES = 8 * 1024 * 1024;
      const lst = fs.lstatSync(file, { bigint: true });
      if (lst.isSymbolicLink() || !lst.isFile() || lst.size > BigInt(MAX_IMG_BYTES)) throw Error('请选择8MB以内的普通图片文件');
      const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0));
      let bytes;
      try {
        const fst = fs.fstatSync(fd, { bigint: true });
        if (!fst.isFile() || fst.size > BigInt(MAX_IMG_BYTES) || (lst.ino !== 0n && (fst.dev !== lst.dev || fst.ino !== lst.ino))) throw Error('请选择8MB以内的普通图片文件');
        const chunks = [], buf = Buffer.allocUnsafe(65536);
        let total = 0;
        for (;;) {
          const n = fs.readSync(fd, buf, 0, Math.min(buf.length, MAX_IMG_BYTES + 1 - total), null);
          if (n <= 0) break;
          total += n;
          if (total > MAX_IMG_BYTES) throw Error('请选择8MB以内的图片');
          chunks.push(Buffer.from(buf.subarray(0, n)));
        }
        bytes = Buffer.concat(chunks, total);
      } finally { fs.closeSync(fd); }
      const officialLib = require('../../../Theme/runtime/official-library.cjs');
      const pre = officialLib.preDecodeImageDimensions(bytes);
      if (pre.width > 16384 || pre.height > 16384 || pre.width * pre.height > 32000000) throw Error('这张图片尺寸过大');
      const source = nativeImage.createFromBuffer(bytes);
      if (source.isEmpty()) throw Error('无法读取这张图片');
      const { width, height } = source.getSize();
      if (width < 1 || height < 1 || width > 16384 || height > 16384 || width * height > 32000000) throw Error('这张图片尺寸过大');
      const ratio=Math.min(1,(background?1920:1600)/Math.max(width,height));
      const image = background&&ratio===1?source:source.resize({width:Math.max(1,Math.round(width*ratio)),height:Math.max(1,Math.round(height*ratio)),quality:'best'});
      if(background)return {ok:true,background:officialLib.backgroundJPEG(image,92)};
      return { ok: true, avatar: image.toDataURL() };
    };
    expose('chooseAvatar',(_p,owner)=>chooseImage(false,owner));
    expose('chooseBackground',(_p,owner)=>chooseImage(true,owner));
    const taskScope=p=>({task_id:String(p.task_id||descriptor.session_id)});
    expose('greet', (p) => core('workspace.greet', { ...taskScope(p), name: profileStore.read().name, retry: p.retry === true, skip: p.skip === true || !!startupModule&&!p.retry }));
    expose('document', (p) => core('workspace.document', { ...taskScope(p), id: String(p.id || '') }));
    expose('diary', (p) => {
      if(!['read','done'].includes(p.action))throw Error('Unknown diary action');
      return core('workspace.diary', { ...taskScope(p), action: p.action, diary_id: Number(p.id) || 0 });
    });
    expose('notice', (p) => core('workspace.notice', { ...taskScope(p), id: String(p.id || ''), text: String(p.text || ''), error:p.error===true }));
    expose('documentState', (p) => {
      if(!['pin','dismiss','close','read'].includes(p.action))throw Error('Unknown document action');
      return core('workspace.document_state', {...taskScope(p),id:String(p.id||''),action:p.action,pinned:p.pinned,expected_revision:p.expected_revision});
    });
    expose('snapshot', (p) =>
      core('workspace.task_snapshot', {
        task_id: String(p.task_id || descriptor.session_id),
        cursor: Number.isSafeInteger(p.cursor) && p.cursor >= 0 ? p.cursor : 0,
        revision: p.revision || 0,
        activity_cursors: p.activity_cursors || {},
        live_cursors: p.live_cursors || {},
      }),
    );
    expose('messages', (p) =>
      core('workspace.messages', { ...taskScope(p), before: Number(p.before) || 0 }),
    );
    // AI-CHAIN: desktop.ipc -> core.history | history → workspace.history；保留会话、分段和定位 ID | eyra | eyra.history
    expose('history', (p) => core('workspace.history', {...taskScope(p),segment:String(p.segment||''),all_history:p.all_history===true,before:String(p.before||''),limit:30,
      ...(Number.isSafeInteger(p.page)&&p.page>0?{page:p.page}:{}),
      ...(typeof p.query==='string'&&p.query.trim()?{query:p.query.trim().slice(0,200),match_authors:p.match_authors}:{}),
      ...(typeof p.locate_id==='string'?{locate_id:p.locate_id}:{})}));
    expose('receipt', (p) => core('workspace.receipt', {...taskScope(p),agent_id:String(p.agent_id||''),id:String(p.id||''),entry_id:String(p.entry_id||''),segment:String(p.segment||''),all_history:p.all_history===true,generation:Number(p.generation)||0,core_epoch:String(p.core_epoch||''),receipt_generation:Number(p.receipt_generation)||0,receipt_version:String(p.receipt_version||''),member_id:String(p.member_id||''),input_offset:Number(p.input_offset)||0,output_offset:Number(p.output_offset)||0}));
    const terminalScope=p=>({task_id:String(p.task_id||''),agent_id:String(p.agent_id||''),generation:Number(p.generation),session_generation:Number(p.session_generation)||0});
    // A native, home-only user surface. No server RPC is exported to web pages
    // or model tools. Never load credentials or ssh2 merely to show the dock.
    let serverDesk;
    const releaseServers=()=>{serverDesk?.close();serverDesk=null;};
    homeContents.on('did-start-navigation',(_e,_url,same,main)=>{if(main&&!same)releaseServers();});
    win.once('closed',releaseServers);
    expose('serverDesk',async(p,_owner,sender)=>{
      if(sender!==homeContents)throw Error('请从首页管理服务器');
      if(p.action==='chooseConfig'){
        return require('../../../Program/operations/ssh-profiles.cjs').chooseProfiles(options=>dialog.showOpenDialog(win,options));
      }
      if(p.action==='chooseKey'){
        const picked=await dialog.showOpenDialog(win,{title:'选择 SSH 私钥',properties:['openFile']});
        return {ok:true,path:picked.canceled?'':picked.filePaths[0]};
      }
      serverDesk??=require('../../../Program/os/servers/desktop.cjs').createServersProgram({
        dataDir:pluginData,safeStorage,Client:()=>new (require('ssh2').Client)(),
        randomAvatar:async()=>(await themeLibrary.call({action:'prepare',target:'avatar',mode:'random',intervalSeconds:3600})).value,
        pickImage:()=>dialog.showOpenDialog(win,{title:'服务器头像',properties:['openFile'],filters:[{name:'图片',extensions:['png','jpg','jpeg','webp']}]}),
        emit:(target,event)=>{if(!target.isDestroyed())target.send('workspace:serverDesk',event);}
      });
      return serverDesk.user(p,sender);
    });
    expose('codeProject',async(p={},_owner,sender=homeContents)=>{
      if(!edition.can('code.canvas'))throw Error('当前版本未启用 Code');
      canvasWindows.authorize('code',sender);
      const root=path.join(require('../src/paths.cjs').privatePath(config,'programs'),'workspace');
      const index=require('./project-index.cjs').projectIndex(root);
      if(p.action==='list'){
        const {current,projects}=await index.list();
        canvasWindows.authorize('code',sender);
        return {ok:true,value:{current,projects:projects.map(({id,name})=>({id,name}))}};
      }
      if(p.action==='select'||p.action==='create'){
        const options={expectedCurrent:p.current};
        if(!/^proj-[a-z0-9][a-z0-9_-]{0,62}$/.test(p.current))throw Error('请重新选择当前项目');
        if(p.action==='select'){
          if(!/^proj-[a-z0-9][a-z0-9_-]{0,62}$/.test(p.id))throw Error('项目编号无效');
          options.projectId=p.id;
        }else{
          if(typeof p.name!=='string'||!p.name.trim()||p.name.length>72)throw Error('请填写简短项目名');
          options.create=true;options.name=p.name;
        }
        return {ok:true,value:await index.open(options)};
      }
      if(p.action)throw Error('未知项目操作');
      return {ok:true,value:await index.open()};
    });
    // A renderer can request a native picker, never supply a directory.
    expose('codeMap',async(p={},owner=win,sender=homeContents)=>{
      if(!edition.can('code.canvas'))throw Error('此版本未启用 Code');
      canvasWindows.authorize('code',sender);
      const root=path.join(require('../src/paths.cjs').privatePath(config,'programs'),'workspace');
      const index=require('./project-index.cjs').projectIndex(root);
      const project_id=p.id;
      return index.withCurrent(project_id,()=>canvasWindows.authorize('code',sender),async check=>{
        const op=p.action||'board';
        const navigate=(action,params={})=>core('workspace.project_navigation',{project_id,action,...params});
        let value;
        if(typeof op==='string'&&op.startsWith('document_')){
          return programEvidence.run('code',p,()=>require('./code-documents.cjs').documentRequest({p,navigate,check,sender,owner,dialog,offscreen}));
        }
        if(op==='board')value=await navigate('board',{cursor:String(p.cursor||'').slice(0,96),operation:p.more?'continue':''});
        else if(op==='attach'){
          if(offscreen||process.env.AIEYRA_DEMO_SCENE||process.env.AIEYRA_UI_PROBE||process.env.AIEYRA_AIDEBUG_PROBE)return {cancelled:true};
          const pick=await dialog.showOpenDialog(owner,{properties:['openDirectory'],title:'Code · 关联项目',buttonLabel:'允许 Aria 与 Mira 读取项目结构'});
          if(pick.canceled||!pick.filePaths[0])return {cancelled:true};
          await check();
          value=await navigate('attach',{root:pick.filePaths[0]});
        }else if(op==='allow_content'||op==='restrict_content'){
          const bound=await navigate('status');
          await check();
          if(!bound.connected)throw Error('请先关联项目');
          if(op==='allow_content'&&!bound.read_content){
            const result=await dialog.showMessageBox(owner,{type:'question',title:'Code · 读取正文',
              message:'允许 Aria 与 Mira 检索「'+bound.name+'」的正文？',detail:'相关片段可能发送至所选模型。发送 /仅看结构 可撤回后续读取权限。',
              buttons:['取消','允许读取'],defaultId:0,cancelId:0,noLink:true});
            if(result.response!==1)return {cancelled:true};
            await check();
          }
          value=await navigate(op,{binding:bound.binding});
        }else if(op==='scan'||op==='detach')value=await navigate(op);
        else throw Error('未知项目指令');
        return value;
      });
    });
    expose('workspaceCanvas',(p,_owner,sender=homeContents)=>{
      // The contacts drawer can still inspect Iris and manage her drawing
      // access while the scene and its order receipts belong to another window.
      if(sender!==homeContents||!['projects','models','setImageAccess'].includes(p.action))canvasWindows.authorize('workspace',sender);
      return programEvidence.run('workspace',p,()=>workspaceProgram().user(p.action==='import'?fileDrops.canvasDrop(p):p));
    });
    expose('computer',async p=>{
      const result=await programEvidence.run('matrix',p,()=>core('workspace.computer',p));
      if(p.action!=='folder'||!result.ok)return result;
      const error=await shell.openPath(result.value);
      if(error)throw Error(error);
      return {ok:true};
    });
    expose('terminals',p=>core('workspace.terminals',terminalScope(p)));
    expose('terminalRead',p=>core('workspace.terminal_read',{...terminalScope(p),session_id:Number(p.session_id),offset:Number(p.offset)||0,terminal:p.terminal===true}));
    expose('terminalInput',p=>core('workspace.terminal_input',{...terminalScope(p),session_id:Number(p.session_id),request_id:String(p.request_id||''),chars:String(p.chars||''),press_enter:p.press_enter===true,private:p.private===true,terminate:p.terminate===true,input_client:String(p.input_client||''),input_sequence:Number(p.input_sequence)||0}));
    expose('terminalResize',p=>core('workspace.terminal_resize',{...terminalScope(p),session_id:Number(p.session_id),columns:Number(p.columns)||0,rows:Number(p.rows)||0}));
    // 展示台显示 Eyra 实际看过的图（UI设计知识库 形态 §15.11 V1）：只按图片指纹读本任务的快照。
    expose('toolImage',p=>core('workspace.tool_image',{...terminalScope(p),image_id:String(p.image_id||'')}));
    // 回复里的产物卡片（README.md 运行时 · 产物 B1）：CORE 把相对路径换成工作目录里的绝对路径并核对，宿主只负责打开、在文件夹中显示和预览。
    expose('artifact',async p=>{
      const action=['open','reveal','preview','image_read'].includes(p.action)?p.action:'open';
      const file=await core('workspace.artifact',{...taskScope(p),path:String(p.path||'')});
      const artifactPath=String(file.path||'');
      const assertSafeArtifactChain=target=>{
        if(!target||/[\x00-\x1f\x7f]/.test(target)||/^[\\/]{2}/.test(target)||!path.isAbsolute(target))throw Error('产物路径无效，拒绝执行本地操作。');
        const resolved=path.resolve(target),parsed=path.parse(resolved);
        let cur=parsed.root;
        for(const seg of resolved.slice(parsed.root.length).split(path.sep).filter(Boolean)){
          cur=path.join(cur,seg);
          const segSt=fs.lstatSync(cur,{bigint:true});
          if(segSt.isSymbolicLink())throw Error('产物路径包含符号链接，拒绝直接操作。');
        }
        return fs.lstatSync(resolved,{bigint:true});
      };
      if(action==='image_read'){if(file.kind!=='image')throw Error('此产物不是图片');return {ok:true,image:await imageLibrary.previewFile(file.path,{size:1280,thumbnail:true}),name:file.name};}
      if(action==='reveal'){assertSafeArtifactChain(artifactPath);shell.showItemInFolder(artifactPath);return {ok:true};}
      if(action==='preview'){
        if(file.kind==='image')return {ok:true,image:await imageLibrary.previewFile(file.path,{size:2400}),name:file.name};
        if(file.kind==='html')return nativePrograms.run('browser',()=>browser.openArtifact(taskScope(p).task_id,file.path));
        throw Error('此产物类型不支持预览');
      }
      if(BLOCKED_ARTIFACT_OPEN_EXT.test(String(file.path||'')))throw Error('出于安全考虑，不能直接打开可执行或脚本产物；请使用「在文件夹中显示」自行检查。');
      if(!artifactPath||artifactPath.includes('\x00')||/^[\\/]{2}/.test(artifactPath)||!ALLOWED_ARTIFACT_OPEN_EXT.test(artifactPath))throw Error('出于安全考虑，不能直接打开此类型产物；请使用「在文件夹中显示」自行检查。');
      const st=assertSafeArtifactChain(artifactPath);
      if(st.isSymbolicLink()||!st.isFile()||st.nlink>1n)throw Error('产物不是普通文件，无法直接打开；请使用「在文件夹中显示」自行检查。');
      const error=await shell.openPath(artifactPath);if(error)throw Error(error);
      return {ok:true};
    });
    expose('humanReply', (p) =>
      core('humans.reply', {
        task_id: String(p.task_id || p.session_id || descriptor.session_id),
        request_id: String(p.request_id || crypto.randomUUID()),
        session_id: String(p.session_id || ''),
        agent_id: String(p.agent_id || ''),
        generation: Number(p.generation),
        human_id: String(p.human_id || ''),
        expected_request_version: Number(p.expected_request_version),
        request_token_sha256: String(p.request_token_sha256 || ''),
        decision: {
          option_id: String(p.decision?.option_id || ''),
          text: String(p.decision?.text || ''),
        },
      }),
    );
    expose('askReply',p=>core('workspace.ask_reply',{...taskScope(p),id:String(p.id||''),request_id:String(p.request_id||''),action:String(p.action||''),option:Number(p.option)||0,text:String(p.text||'')}));
    expose('withdraw',p=>core('workspace.withdraw',{...taskScope(p),request_id:String(p.request_id||'')}));
    expose('sendReceipt',p=>core('workspace.send_receipt',{request_id:String(p.request_id||''),message:String(p.message||''),attachments:p.attachments||[]}));
    expose('retryChat',p=>core('workspace.retry_chat',p));
    expose('send', async (p) => {
      const request_id=typeof p.request_id==='string'?p.request_id:crypto.randomUUID();
      const reference_id=String(p.session_id||descriptor.session_id)+'/'+request_id;
      const hashes=Array.isArray(p.attachments)?p.attachments.map(a=>a?.sha256).filter(h=>/^[a-f0-9]{64}$/u.test(h)):[];
      if(hashes.length)await attachmentStore.references.pinSend(reference_id,hashes);
      try {
      const commit=()=>core('workspace.task_send', {
        task_id: String(p.session_id || descriptor.session_id),
        generation: Number(p.generation) || 0,
        request_id,
        message: String(p.message || ''),
        // CORE deduplicates before validating snapshots. Host-side revalidation
        // here would block a previously accepted request after a lost reply.
        attachments: p.attachments||[],
      });
      const result=browser?await browser.userMessage(String(p.session_id||descriptor.session_id),commit,request_id):await commit();
      if(hashes.length)await attachmentStore.references.settleSend(reference_id).catch(()=>{});
      return result;
      } catch(error) {
        if(error.send_rejection&&hashes.length)await attachmentStore.references.settleSend(reference_id).catch(()=>{});
        throw error;
      }
    });
    expose('cancel', (p) => core('workspace.task_cancel', {task_id:String(p.task_id||descriptor.session_id),generation:Number(p.generation)||0}));
    expose('onboard', (p) => {
      if (
        ![
          'onboarding_catalog',
          'onboarding_connect',
          'onboarding_status',
          'onboarding_draft',
          'onboarding_parameters',
          'onboarding_test',
          'onboarding_save',
          'onboarding_recovery',
          'onboarding_restore',
          'onboarding_preferences',
          // 设置 · 模型三页（src/model-setup.cjs）：池、供应商 Key、模型连接；Key 只进不出。
          'pool',
        ].includes(p.action)
      )
        throw Error('无效接入步骤');
      return core('settings', p);
    });
    expose('selfcheck', (p) =>
      core('workspace.selfcheck', {
        ...taskScope(p),
        request_id: String(p.request_id || crypto.randomUUID()),
      }),
    );
    expose('sessions', () => core('workspace.tasks'));
    expose('openSession', async (p) => {
      return core('workspace.task_snapshot', {task_id:String(p.id||descriptor.session_id)});
    });
    expose('pickProject', async () => {
      const result = await dialog.showOpenDialog(win, {
        title: '选择项目目录',
        properties: ['openDirectory'],
      });
      return { cancelled: result.canceled, path: result.filePaths[0] || '' };
    });
    expose('activity', (p) =>
      core('agents.activity', {
        ...taskScope(p),
        id: String(p.id || ''),
        before: Number(p.before) || 0,
        limit: 120,
      }),
    );
    expose('acknowledge', (p) =>
      core('workspace.acknowledge', { ...taskScope(p), id: String(p.role || '') }),
    );
    async function currentOffice(event){
      const office=await readOffice();
      if(event.sender!==extensions.contents('link')||event.senderFrame!==event.sender.mainFrame||!office?.origin||new URL(event.senderFrame.url).origin!==office.origin)throw Error('无效的办公室页面');
      return office;
    }
    ipcMain.handle('link:wallpaper',async(event,args)=>{
      await currentOffice(event);
      return programWallpaper({...args,program:'link'},extensions.window('link')?.host||win,event.sender);
    });
    ipcMain.handle('link:read-appearance',async event=>{
      await currentOffice(event);
      return officeTheme.read();
    });
    ipcMain.handle('link:os-seats',async event=>{
      await currentOffice(event);
      return readOSLinkSeats(true);
    });
    ipcMain.handle('link:programSections',async(event,args={})=>{
      await currentOffice(event);
      const pane=extensions.window('link');
      if(!pane.view.getVisible())throw Error('协作工位已隐藏');
      return programSections({page:'link',choice:args.choice},pane.host||win);
    });
    ipcMain.handle('link:observing',event=>{
      const pane=extensions.window('link'), view=pane?.view, shell=pane?.host||win;
      return !!(view&&shell&&event.sender===view.webContents&&event.senderFrame===event.sender.mainFrame&&
        !shell.isDestroyed()&&shell.isVisible()&&shell.isFocused()&&view.getVisible());
    });
    ipcMain.handle('link:avatar-bounds',async event=>{
      const pane=extensions.window('link'), view=pane?.view;
      if(!view || event.sender!==view.webContents || event.senderFrame!==event.sender.mainFrame)return null;
      const shell=pane.host || win?.host || win;
      if(!shell || shell.isDestroyed() || !view.getVisible())return null;
      const children=shell.contentView.children;
      const url=pathToFileURL(path.join(__dirname,'../ui/folded-overlay.html')).href;
      const overlay=children.slice(children.indexOf(view)+1).findLast(v=>v.getVisible() && v.webContents?.getURL()===url);
      if(!overlay)return null;
      const rect=await overlay.webContents.executeJavaScript("(()=>{const n=document.querySelector('.chat-layer-avatar');return n?.checkVisibility() && n.getBoundingClientRect().toJSON()})()");
      if(!rect?.width || !rect.height || shell.isDestroyed() || !shell.contentView.children.includes(view) ||
         !shell.contentView.children.includes(overlay) || !overlay.getVisible())return null;
      const frame=overlay.getBounds(), page=view.getBounds(), z=overlay.webContents.getZoomFactor(), pz=view.webContents.getZoomFactor();
      return {left:(frame.x+rect.left*z-page.x)/pz,top:(frame.y+rect.top*z-page.y)/pz,
        right:(frame.x+rect.right*z-page.x)/pz,bottom:(frame.y+rect.bottom*z-page.y)/pz,
        hitLeft:(frame.x-page.x)/pz,hitRight:(frame.x+frame.width-page.x)/pz};
    });
    ipcMain.handle('link:growth',async(event,p)=>{
      await currentOffice(event);
      try{
        const value=await require('./growth-surface.cjs').growthSurface(community,'link',p,async text=>{
          await currentOffice(event);
          require('electron').clipboard.writeText(text);
        },development);
        await currentOffice(event);
        return value;
      }catch(error){return {ok:false,error:error.message,status:error.status};}
    });
    ipcMain.handle('link:collaboration',async(event,action)=>{
      await currentOffice(event);
      try{
        if(action?.kind==='copy-pairing'){
          const pairing=await community.linkPairing(action.owner);
          await currentOffice(event);
          const account=community.status();
          if(!account.signedIn||account.user.id!==action.owner)throw Error('OS 账号已切换，请重新接入');
          require('electron').clipboard.writeText(pairing.code);
          return {ok:true,value:{expires:pairing.expires}};
        }
        if(action?.kind==='confirm-station'){
          await community.linkConfirmStation(action.owner,action.id,async(id,actor)=>{
            const office=await currentOffice(event);
            const query=new URLSearchParams({id,actor});
            const reply=await fetch(office.origin+'/api/agent-access/remote-binding?'+query,
              {redirect:'error',signal:AbortSignal.timeout(5000)});
            if(!reply.ok)throw Error('该 Agent 的本机绑定未生效，请重新上报');
            return reply.json();
          });
          return {ok:true,value:await community.linkCollaboration({kind:'page',owner:action.owner,offset:action.offset})};
        }
        if(action?.kind==='authorize-goals')return {ok:true,value:await community.linkAuthorizeGoals(action)};
        if(!action&&!community.status().signedIn&&officialAccount.status().signedIn){
          await officialAccount.refreshIfNeeded();
          if(officialAccount.status().signedIn&&!community.status().signedIn)throw Error('OS 已登录，众创服务暂未连接，请刷新重试。');
        }
        return {ok:true,value:await community.linkCollaboration(action)};
      }catch(error){return {ok:false,error:error.message};}
    });
    community.subscribe(signedIn=>{
      if(win&&!win.isDestroyed())win.webContents.send('workspace:growthChanged');
      extensions?.broadcast('growthChanged',{});
      const link=extensions?.contents('link');
      if(link&&!link.isDestroyed())link.send('link:identity-changed',signedIn);
    });
    ipcMain.handle('link:copy-access',async(event,project)=>{
      const office=await currentOffice(event);
      const res=await fetch(office.origin+'/api/office/guide',{redirect:'error',signal:AbortSignal.timeout(5000)});
      if(!res.ok)throw Error('Link 接入命令暂不可用');
      const {accessCommand}=await import(pathToFileURL(path.join(officeProduct,'product/office/web/access-guide.mjs')).href);
      await require('electron').clipboard.writeText(accessCommand(await res.json(),project));
      return true;
    });
    ipcMain.handle('link:recover-office',async(event)=>{
      if(event.sender!==extensions.contents('link')||event.senderFrame!==event.sender.mainFrame)throw Error('无效的办公室页面');
      await startLinkOffice(officeProduct,researchOffice);
      return true;
    });
    expose('openOfficeCanvas',async()=>{await moduleRuntime.reopen();return surface.navigate('link');});
    expose('openLink', async (p) => {
      const url=new URL(String(p.url||''));
      if(!['https:','http:','mailto:'].includes(url.protocol)||url.username||url.password||url.href.length>4096)throw Error('无法打开此链接');
      await shell.openExternal(url.href);return {ok:true};
    });
    expose('reload', async (_p,owner) => {
      owner.webContents.reload();
      return { ok: true };
    });
    expose('dragWindow',require('./titlebar-drag.cjs').createTitlebarDrag(win,require('electron').screen));
    expose('minimizeWindow', (_p,owner) => {
      owner.minimize();
      return { ok: true };
    });
    expose('toggleMaximize', (_p,owner) => {
      if (owner.isMaximized()) owner.unmaximize();
      else owner.maximize();
      return { ok: true, maximized: owner.isMaximized() };
    });
    expose('closeWindow', (_p,owner) => {
      owner.close();
      return { ok: true };
    });
    const surfaceState=id=>{const row=extensions.state().windows.find(w=>w.key===id);return {detached:row?.placement==='detached',visible:row?.visible||false,parked:row?.parked||false,web_contents_id:row?.web_contents_id};};
    const adapters=Object.fromEntries(require('./module-catalog.cjs').MODULES.filter(s=>s.host==='surface'&&s.id!=='home').map(s=>s.id).map(id=>[id,{
      state:()=>surfaceState(id),open:async()=>{const r=await extensions.open({key:id});if(r.placement!=='detached')surface.navigate(id);return r;},
      detach:args=>extensions.detach({...args,key:id}),
      dock:()=>extensions.dock({key:id}),close:()=>extensions.closePage(id),
    }]));
    for(const id of ['code','workspace'])if(adapters[id])adapters[id]=canvasWindows.adapter(id,adapters[id]);
    if(adapters.hub){
      const baseHub=adapters.hub;
      adapters.hub={
        ...baseHub,
        state:()=>hubState(surfaceState('hub'),win,homeContents,activeModulePage),
        open:async()=>{
          if(surfaceState('hub').detached)return baseHub.open();
          if(activeModulePage==='hub')return {ok:true,embedded:true,page:'hub'};
          return surface.navigate('hub');
        },
      };
    }
    adapters.home={state:()=>({detached:false,visible:win.isVisible()&&!win.isMinimized(),parked:false,web_contents_id:homeContents.id}),open:args=>args?.drawer==='people'?showContacts():surface.navigate('home')};
    if(adapters.link){
      adapters.link.restart=()=>restartLinkOffice(officeProduct,extensions.contents('link'),researchOffice);
      for(const name of ['open','detach']){
        const perform=adapters.link[name];
        adapters.link[name]=async args=>{await ensureOfficePage();return perform(args);};
      }
    }
    if(nativeDevelopment&&adapters.servers){
      adapters.servers.restart=()=>nativePrograms.run('servers',()=>{
        const state=servers.reloadState();
        if(state.error)throw Error('服务器保留上次可用版本。'+state.error);
        if(state.deferred)throw Error('服务器更新正在等待在途操作或终端结束，随后会自动加载。');
      });
    }
    if(browser)adapters.browser={state:()=>{
      const target=browser.captureTarget();
      return {detached:browser.status().groups.some(g=>g.detached),visible:!!target,web_contents_id:target?.surface.id,parked:deskPark.parked('browser')};
    },open:async()=>{deskPark.restore('browser');if(browser.status().groups.some(g=>g.detached))return browser.placeModule('program/browser',true);surface.navigate('browser');},detach:args=>browser.placeModule('program/browser',true,args),dock:args=>args.fromTab?browser.returnToBrowserTab():browser.placeModule('program/browser',false),close:()=>browser.closeModule()};
    const optionalAdapters={
      browser:{open:()=>adapters.browser.open(),snapshot:args=>args.tab_id?browser.execute(descriptor.session_id,{...args,action:'snapshot'}):browser.status(),invoke:(operation,args)=>browser.execute(descriptor.session_id,{...args,action:operation}),close:()=>browser.suspend()},
      servers,
      coding:{open:()=>codingProgram().open(),snapshot:()=>codingProgram().snapshot(),invoke:(operation,args,meta)=>codingProgram().invoke(operation,args,meta),close:()=>extensions.releasePage('coding')},
      center:{open:()=>centerService.open(),snapshot:()=>centerService.snapshot(),invoke:(...args)=>centerService.invoke(...args),close:()=>centerService.close()},
    };
    for(const [id,adapter] of Object.entries(optionalAdapters))if(hasProgram(id))nativeAdapters[id]=adapter;
    hostTrace('handlers-ready');
    if(edition.can('diagnostics')){
      const originals=new Map(exposedHandlers);
      const witness=import('../../../../../中枢/AIDEBUG/desktop-status.mjs').then(({registerDesktopChain})=>
        registerDesktopChain({home:homeContents,handlers:exposedHandlers,originals,ipcMain,cache:require.cache,
          build:initial.build,isolated:isolatedSandbox,programView,active:()=>activeModulePage})).catch(()=>null);
      readLaunchChain=async()=> (await witness)?.();
    }
    packagesReady=modPackages.reconcile({activeOnly:true}).then(()=>hostTrace('mods-reconciled'));
    // IPC may arrive while the first package inventory and home page are loading.
    void packagesReady.catch(()=>{});
    for(const key of Object.keys(nativeAdapters))for(const action of ['open','detach','dock']){
      const perform=adapters[key]?.[action];
      if(perform)adapters[key][action]=(...args)=>runInstalledProgram(key,()=>perform(...args));
    }
    if(nativeDevelopment){
      for(const program of require('../../../Program/official/catalog.cjs').programs.filter(p=>p.liveFiles.length)){
        const stop=require('./native-development.cjs').watchSources(program,()=>nativePrograms.refresh(program.id));
        app.once('will-quit',stop);
      }
    }
    moduleRuntime=require('./module-runtime.cjs').createModuleRuntime({adapters,mainOpen:true,auxiliary:()=>extensions.state().windows.filter(w=>w.placement==='detached'&&!require('./module-catalog.cjs').MODULES.some(s=>s.id===w.key)).map(w=>w.key),notify:s=>{if(win&&!win.isDestroyed()&&!win.webContents.isDestroyed())win.webContents.send('workspace:moduleState',s);},
      showMain:()=>{mainHidden=false;ensureLinkTeam();showWorkspaceWindow(true);},hideMain:()=>{deskPark.restoreAll();mainHidden=true;if(win&&!win.isDestroyed())win.hide();},shutdown:()=>startShutdown()});
    try{await moduleDock.start();}catch(error){hostTrace('module-dock-failed',error.message);}hostTrace('module-dock-started');
    if (shutdown.started) return;
    hostTrace('load-start');
    if(process.env.AIEYRA_FOREGROUND_DEMO===config){
      const log=(message)=>require('node:fs').appendFileSync(require('node:path').join(require('node:path').dirname(config),'renderer.log'),String(message)+'\n');
      homeContents.on('console-message',(_event,level,message)=>{const detail=typeof level==='object'?level.message:message;if(detail)log(detail);});
    }
    if(liveDevelopment&&process.env.AIEYRA_STYLE_RELOAD!=='0'){
      const stop=require('./style-reload.cjs').watchStyles({root,officeProduct,onBatch:reloadMonitor.onBatch,contents:()=>require('electron').webContents.getAllWebContents(),officeContents:()=>extensions.contents('link'),
        verifyProgram:async program=>{
          const result=await core('workspace.packages',{action:'resolve',id:program.packageID});
          if(!result.item||result.ok===false)return false;
          try{await nativeVerification.verify(result.item);return true;}catch{return false;}
        }});
      win.once('closed',stop);
    }
    await Promise.all([win.loadURL(page),packagesReady]);
    moduleRuntime.changed();
    if(startupHandoff){
      for(const id of startupHandoff.detached){
        const open={module:id,action:'detach'};
        retryLinkProbe=id==='link'&&!startupHandoff.main_open&&startupHandoff.detached.length===1&&!startupHandoff.chat_windows?.length&&!offscreen;
        try{await moduleRuntime.action(open);}
        catch(error){
          if(error.code==='PROGRAM_ADMISSION_CHANGED'&&!shutdown.started){
            try{
              await modPackages.reconcile();
              await moduleRuntime.action(open);
            }catch(err){handoffState='partial';hostTrace('handoff-restore-failed',id+':'+err.message);}
          }else{
            handoffState='partial';hostTrace('handoff-restore-failed',id+':'+error.message);
          }
        }finally{retryLinkProbe=false;}
      }
      // Revalidate each private target with the normal opening path. An
      // unavailable chat must not prevent reopening the other windows.
      for(const key of startupHandoff.chat_windows||[]){
        if(shutdown.started||quitPreparing)break;
        try{
          const request=runtimeHandoffStore.chatRequest(key);
          if(!request||(await exposedHandlers.get('conversationOpen')(request))?.ok===false)throw Error();
        }catch{handoffState='partial';hostTrace('handoff-chat-failed');}
      }
      const restored=new Set(moduleRuntime.independent());
      if([...startupHandoff.detached,...(startupHandoff.chat_windows||[])].some(key=>!restored.has(key)))handoffState='partial';
      if(!startupHandoff.main_open){
        // With no other window, closeMain would retire the host after 250 ms.
        if(!restored.size&&!offscreen){
          handoffState='partial';
          if(!shutdown.started&&!quitPreparing&&win&&!win.isDestroyed()&&moduleRuntime.mainOpen){
            mainHidden=false;passiveLinkFallback=true;
            showWorkspaceWindow();
            const retry=startupHandoff.detached.includes('link')?'Link 窗口未能恢复，请从顶栏重新打开 Link。':'未能恢复独立窗口，请从主窗口重新打开。';
            win.webContents.send('workspace:notice',retry);
          }
        }else await moduleRuntime.closeMain();
      }else if(startupHandoff.active_page&&startupHandoff.active_page!=='home'&&!startupHandoff.detached.includes(startupHandoff.active_page)){
        try{await moduleRuntime.action({module:startupHandoff.active_page,action:'open'});}
        catch(error){handoffState='partial';hostTrace('handoff-page-failed',startupHandoff.active_page+':'+error.message);}
      }
      if(handoffState==='restoring')handoffState='complete';
    }else if(startupModule){
      const open={module:startupModule,action:'detach'};
      try{await moduleRuntime.action(open);}
      catch(error){
        if(error.code!=='PROGRAM_ADMISSION_CHANGED'||shutdown.started)throw error;
        await modPackages.reconcile();
        await moduleRuntime.action(open);
      }
      await moduleRuntime.closeMain();
    }
    if (shutdown.started) return;
    resolveRuntimeReady();
    if(officeProduct&&!isolatedOffice){
      void readOSLinkSeats().catch(()=>{});
      // Only the primary OS owns the live team. Publish when the main window is active.
      if(!mainHidden) ensureLinkTeam();
    }
    hostTrace('load-complete');
    if(process.env.AIEYRA_FOREGROUND_DEMO===config&&!offscreen){
      const demoScene=process.env.AIEYRA_DEMO_SCENE||'';
      if(demoScene==='wire'){
        void require('../../../AIDEBUG/desktop-wire.cjs').run({win,home:homeContents,extensions,moduleRuntime,config,core,quit:requestQuit,stopCenterWorker:()=>centerWorker?.close()});
      }else if(demoScene==='settings-controls'){
        void require('../../../AIDEBUG/settings-controls/run.cjs').run({home:homeContents,extensions,moduleRuntime,officialAccount,community,browser,codingProgram,core,config,handlers:exposedHandlers,quit:requestQuit});
      }else{
        const optionalScenes={
          'project-fusion':'../../../AIDEBUG/project-fusion.cjs',
          'gemini-home':'../../../AIDEBUG/gemini-home.cjs',
          'inbox':'../../../AIDEBUG/home-inbox.cjs',
          'conversation-drafts':'../../../AIDEBUG/conversation-drafts.cjs',
          'group-draft-close':'../../../AIDEBUG/group-draft-close.cjs',
          'conversation-receipts':'../../../AIDEBUG/conversation-receipts.cjs',
          'browser-draft-close':'../../../AIDEBUG/browser-draft-close.cjs',
          'program-draft-close':'../../../AIDEBUG/program-draft-close.cjs',
          'settings-agent':'../../../AIDEBUG/settings-agent.cjs',
          'program-receipts':'../../../AIDEBUG/program-receipts.cjs',
          'contact-new-session':'../../../AIDEBUG/contact-new-session.cjs',
          'login-cancel':'../../../AIDEBUG/login-cancel.cjs',
          'browser-tabs':'../../../AIDEBUG/browser-tabs.cjs',
          'browser-default-site':'../../../AIDEBUG/browser-default-site.cjs',
          'center-investigation':'../../../AIDEBUG/desktop-investigation.cjs',
          'center-study':'../../../AIDEBUG/center-study.cjs',
          'center-holdout':'../../../AIDEBUG/center-holdout.cjs',
          'center-holdout-fixture':'../../../AIDEBUG/center-holdout.cjs',
          'center-learning':'../../../AIDEBUG/desktop-learning-inspection.cjs',
          'delegation':'../../../AIDEBUG/desktop-delegation.cjs',
          'servers':'../../../AIDEBUG/desktop-servers.cjs',
          'servers-reload':'../../../AIDEBUG/desktop-servers.cjs',
          'office-agents':'../../../AIDEBUG/office-agents.cjs',
          'office-canvas':'../../../AIDEBUG/office-canvas.cjs',
          'link-module-reload':'../../../AIDEBUG/link-module-reload.cjs',
          'link-compatibility':'../../../AIDEBUG/link-compatibility.cjs',
          'link-return':'../../../Program/official/link/AIDEBUG/os-return.cjs',
          'appearance-review':'../../../AIDEBUG/appearance-review.cjs',
          'settings-background':'../../../AIDEBUG/settings-background.cjs',
          'layout':'../../../AIDEBUG/desktop-layout.cjs',
          'chat-layout-scoped':'../../../AIDEBUG/chat-layout-scoped.cjs',
          'chat-layout':'../../../AIDEBUG/desktop-chat-layout.cjs',
          'chat-layout-narrow':'../../../AIDEBUG/desktop-chat-layout.cjs',
        };
        if(Object.hasOwn(optionalScenes,demoScene)){
          void officialRequire(optionalScenes[demoScene]).run({win,community,home:homeContents,surface,extensions,moduleRuntime,officialAccount,browser,modPackages,codingProgram,desktopTools,sessionId:descriptor.session_id,officeProduct,config,core,root,handlers:exposedHandlers,reloadState:()=>servers?.reloadState(),stopCenterWorker:()=>centerWorker?.close(),quit:requestQuit});
        }else if(hasProgram('coding')){
          foregroundDemo=officialRequire('../../../AIDEBUG/foreground.cjs').start({win,home:homeContents,extensions,surface,moduleRuntime,config,core,browser,coding:codingProgram()});
        }
      }
    }
    // Keep an explicit post-load fallback. On Windows a child launched with
    // a hidden console can otherwise retain a hidden top-level window even
    // after loadURL has resolved.
    showWorkspaceWindow();
    })().catch(startupFailed);
    return starting;
  })
  .catch(startupFailed);
app.on('window-all-closed', () => { void startShutdown(); });



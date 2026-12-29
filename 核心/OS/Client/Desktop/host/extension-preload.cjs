// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: invoke; listen
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/extension-preload.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const {contextBridge,ipcRenderer,webUtils}=require('electron');
// Settings dialogs share the authenticated native-owner modal protocol used
// by embedded programs. Their DOM top layer must also hide the Agent overlay.
if(process.isMainFrame&&process.argv.includes('--aieyra-extension-kind=settings')){
 let token='',previous=null,observer=null;
 function publish(force=false){if(!token)return;const open=!!document.querySelector('dialog:modal');if(!force&&open===previous)return;previous=open;ipcRenderer.send('workspace:nativeModal',{token,open});}
 function observe(){if(observer||!document.documentElement)return;observer=new MutationObserver(()=>publish());observer.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['open']});publish();}
 ipcRenderer.on('workspace:modalProbe',(_event,value)=>{if(typeof value?.token!=='string'||!/^[a-f0-9]{32}$/.test(value.token))return;token=value.token;observe();publish(true);});
 window.addEventListener('DOMContentLoaded',observe,{once:true});window.addEventListener('pageshow',observe);
 window.addEventListener('pagehide',()=>{if(token)ipcRenderer.send('workspace:nativeModal',{token,open:false});observer?.disconnect();observer=null;previous=null;});
}
const invoke=(method)=>(args={})=>ipcRenderer.invoke('extension:invoke',{method,args});
const listen=channel=>callback=>{if(typeof callback!=='function')return ()=>{};const handler=(_e,value)=>callback(value);ipcRenderer.on('extension:'+channel,handler);return ()=>ipcRenderer.removeListener('extension:'+channel,handler);};
const codePage=process.argv.includes('--aieyra-extension-kind=code');
const workspacePage=process.argv.includes('--aieyra-extension-kind=workspace');
if(process.isMainFrame&&(codePage||workspacePage))contextBridge.exposeInMainWorld('aieyraCanvas',Object.freeze({
 onCommand:listen('canvasCommand'),
 ...(codePage?{codeProject:invoke('codeProject'),codeMap:invoke('codeMap')}:
 {workspaceCanvas:invoke('workspaceCanvas'),chatLayerPreference:invoke('chatLayerPreference'),editIris:invoke('editIris'),
  onCanvasOrder:listen('canvasOrder'),workspaceOnPrepareClose:listen('canvasDrafts'),canvasPrepared:invoke('canvasPrepared')})
}));
if(process.isMainFrame&&process.argv.includes('--aieyra-extension-kind=shell'))contextBridge.exposeInMainWorld('aieyraCanvasProject',listen('canvasProject'));
if(process.isMainFrame&&process.argv.includes('--aieyra-extension-kind=shell'))contextBridge.exposeInMainWorld('aieyraBrowserBar',Object.freeze({command:invoke('browserTitlebar'),navigation:invoke('browserNavigation'),onNavigation:listen('browserNavigation'),onAddress:listen('browserAddress')}));
const contacts=process.argv.includes('--aieyra-extension-kind=contacts')?{account:()=>invoke('contactLogin')({}),growthRoom:invoke('growthRoom'),onGrowthChanged:listen('growthChanged'),themeLibrary:invoke('themeLibrary'),openWorkspace:invoke('openWorkspace'),onDrafts:listen('drafts')}:{};
if(process.isMainFrame&&process.argv.includes('--aieyra-extension-kind=shell'))contextBridge.exposeInMainWorld('aieyraWindowDrafts',Object.freeze({listen:listen('agentDrafts'),acknowledge:invoke('agentDraftPrepared')}));
if(process.isMainFrame&&process.argv.includes('--aieyra-extension-kind=contacts'))contextBridge.exposeInMainWorld('aieyraProgramSections',invoke('programSections'));
if(process.isMainFrame&&process.argv.includes('--aieyra-extension-kind=shell'))contextBridge.exposeInMainWorld('aieyraBell',Object.freeze({
  call:invoke('systemBell'),preview:invoke('systemNoticeSurface'),onCount:listen('noticeCount'),onPreview:listen('noticePreview'),
}));
if(process.isMainFrame)contextBridge.exposeInMainWorld('aieyraExtension',Object.freeze({programWallpaper:invoke('programWallpaper'),onWallpaper:listen('wallpaper'),systemMessage:invoke('systemMessage'),...contacts,...(process.argv.includes('--aieyra-extension-kind=conversation')?{browserWorkSurface:invoke('browserWorkSurface'),onDrafts:listen('drafts')}:{}),pathsForFiles:files=>Array.from(files).map(file=>webUtils.getPathForFile(file)),...Object.fromEntries(['program','describe','sessionFocus','modalSurface','catalog','open','detach','dock','hide','release','retireFocus','focusMain','frame','minimizeWindow','toggleMaximize','closeWindow','terminals','terminalRead','toolImage','receipt','document','profile','builtinRole','appearance','halo','conversation','attachmentState','chooseAttachments','stageAttachmentPaths','stageAttachmentBytes','stageFileBytes','imageLibrary','attachmentMedia','attachmentReferences','openLink','conversationOpen','conversationMenu','groupDraft','openHome'].map(method=>[method,invoke(method)])),onProgramSidebar:listen('programSidebar'),onFoldedAction:listen('foldedAction'),onFrame:listen('frame'),onState:listen('state'),onVisibility:listen('visibility'),onCatalog:listen('catalog'),onSettingsChanged:listen('settingsChanged')}));
if(process.isMainFrame&&!codePage&&!workspacePage&&!process.argv.includes('--aieyra-extension-kind=conversation')){
// Runs only on registered main-frame application surfaces. Reject synthetic drops.
window.addEventListener('dragover',e=>{if(!e.isTrusted)return;if(Array.from(e.dataTransfer?.types||[]).includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
window.addEventListener('drop',async e=>{
 if(!e.isTrusted)return;
 const input=Array.from(e.dataTransfer?.files||[]);if(!input.length)return;e.preventDefault();e.stopImmediatePropagation();
 let ticket;
 try{
  if(input.length>10)throw Error('每次最多拖入 10 个文件');
  const paths=[],files=[],local=input.map(file=>webUtils.getPathForFile(file));
  const order=local.map(path=>path?'p':'f').join('');
  if(order.includes('f')){
   const start=await ipcRenderer.invoke('workspace:dropFiles',{prepare:true});
   if(!start?.ticket)throw Error(start?.error||'无法接收附件');
   ticket=start.ticket;
  }
  let total=0;
  for(const [i,file] of input.entries()){
   if(local[i]){paths.push(local[i]);continue;}
   if(file.size>32*1024*1024)throw Error('单个文件最多 32 MiB');
   total+=file.size;if(total>64*1024*1024)throw Error('附件合计最多 64 MiB');
   files.push({name:file.name,bytes:new Uint8Array(await file.arrayBuffer())});
  }
  const result=await ipcRenderer.invoke('workspace:dropFiles',{paths,files,order,ticket});
  if(result?.ok===false)throw Error(result.error);
 }catch(error){
  if(ticket)void ipcRenderer.invoke('workspace:dropFiles',{ticket,cancel:true}).catch(()=>{});
  void invoke('systemMessage')({text:error.message});}
},true);

}
if(process.isMainFrame&&process.argv.includes('--aieyra-extension-kind=shell'))contextBridge.exposeInMainWorld('aieyraTips',Object.freeze({call:p=>ipcRenderer.invoke('ui:tip',p),onAccountChanged:listen('accountChanged')}));
if(process.isMainFrame&&process.argv.includes('--aieyra-extension-kind=settings'))contextBridge.exposeInMainWorld('aieyra',Object.freeze({...Object.fromEntries(['extensionPackages','runtimePrompts','settingsUpdates','context','settingsBootstrap','onboard','account','profile','builtinRole','appearance','halo','saveProfile','chooseAvatar','chooseBackground','themeLibrary','pickProject','openLink','conversationOpen','conversationMenu','groupDraft','openHome'].map(method=>[method,invoke(method)])),minimizeWindow:invoke('minimizeWindow'),toggleMaximize:invoke('toggleMaximize'),closeWindow:invoke('hide'),onAccountChanged:listen('accountChanged'),onSettingsChanged:listen('settingsChanged')}));
if(process.isMainFrame&&process.argv.includes('--aieyra-extension-kind=hub'))contextBridge.exposeInMainWorld('aieyra',Object.freeze({hub:invoke('hub'),onGrowthChanged:listen('growthChanged'),profile:invoke('profile'),appearance:invoke('appearance'),dock:invoke('dock'),minimizeWindow:invoke('minimizeWindow'),toggleMaximize:invoke('toggleMaximize'),closeWindow:invoke('closeWindow'),onSettingsChanged:listen('settingsChanged'),onHubBoardHint:listen('hubBoardHint'),onHubOverlayBounds:listen('hubOverlayBounds')}));
if(process.isMainFrame&&process.argv.includes('--aieyra-extension-kind=settings'))contextBridge.exposeInMainWorld('aieyraSettingsSurface',Object.freeze({onBackdrop:listen('workspaceBackdrop')}));

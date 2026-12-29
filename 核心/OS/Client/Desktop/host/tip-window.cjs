// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: path; instances; listen; forget; createTipWindow; locate; listenTips
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/tip-window.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const path=require('node:path'),{pathToFileURL,fileURLToPath}=require('node:url');
// 顶栏下面是原生视图，页面里画的提示框会被压住。这里用一个不抢焦点、不接鼠标的小窗来画。
// 每个窗口一个提示小窗，量尺寸的通道共用一条。
const {publicAppearance}=require('../../../Theme/runtime/projection.cjs');
const {modelCardData}=require('../ui/model-card.mjs');
const {previewCardData}=require('../ui/preview-card.mjs');
const {tooltipRows,placeTopbarTip,placeMenuTip}=require('../ui/tooltip-content.mjs');
const {createPopupPaint}=require('./popup-paint.cjs');
const instances=new Map();let channel=null;
function trustedTipSender(event,allowedRoots=null){
 const sender=event?.sender;
 if(!sender||sender.isDestroyed?.())return false;
 if(sender.mainFrame&&event.senderFrame!==sender.mainFrame)return false;
 const frameUrl=event.senderFrame?.url??sender.getURL?.();
 if(typeof frameUrl!=='string'||!frameUrl)return false;
 try{
  const u=new URL(frameUrl);
  if(u.protocol!=='file:')return false;
  if(u.hostname&&u.hostname.toLowerCase()!=='localhost')return false;
  const decodedPath=decodeURIComponent(u.pathname||'');
  if(!decodedPath||/[\x00-\x1f\x7f]/.test(decodedPath)||/(?:^|[\\/])\.\.(?:[\\/]|$)/.test(decodedPath)||!/\.html?$/i.test(decodedPath))return false;
  if(Array.isArray(allowedRoots)&&allowedRoots.length){
   let localPath;
   try{localPath=fileURLToPath(u);}catch{return false;}
   if(!localPath||/^[\\/]{2}/.test(localPath))return false;
   const resolved=path.resolve(localPath);
   const matched=allowedRoots.some(root=>{
    if(typeof root!=='string'||!root)return false;
    const base=path.resolve(root);
    const rel=process.platform==='win32'?path.relative(base.toLowerCase(),resolved.toLowerCase()):path.relative(base,resolved);
    return !!rel&&!rel.startsWith('..')&&!path.isAbsolute(rel);
   });
   if(!matched)return false;
  }
  return true;
 }catch{return false;}
}
function listen(electron){
 if(channel)return;channel=electron.ipcMain;
 channel.handle('tip:size',(event,p)=>{
  if(!p||typeof p!=='object')return {ok:false};
  if(event?.sender?.mainFrame&&event.senderFrame!==event.sender.mainFrame)return {ok:false};
  for(const tip of instances.values())if(tip.owns(event.sender,event.senderFrame))return tip.sized(p);
  return {ok:false};
 });
}
function forget(win){instances.delete(win);if(!instances.size&&channel){channel.removeHandler('tip:size');channel=null;}}
// AI-NODE: desktop.tip | 原生提示 | function createTipWindow | popups.tooltips
function createTipWindow({electron,win,offscreen=false,theme=null}){
 if(instances.has(win))return instances.get(win).api;
 const url=pathToFileURL(path.join(__dirname,'../ui/tooltip.html')).href;
 let view=null,loaded=false,pending=null,sequence=0,closed=false,presented=false,closing=null,bounds=null,zoom=null;
 let captureUntil=0,blurTimer;
 const firstFrame=createPopupPaint({
  failed:()=>hide(true),
  present(popup,id,revision){
   if(view!==popup||popup.isDestroyed()||pending?.id!==id||pending.layoutRevision!==revision)return;
   presented=true;
   if(!offscreen)popup.showInactive();
   popup.webContents.setBackgroundThrottling(true);
  },
 });
 function cancelExit(){if(closing)clearTimeout(closing.timer);closing=null;}
 function hidden(){
  cancelExit();firstFrame.cancel();presented=false;
  if(!view||view.isDestroyed())return;
  view.hide();
  if(view.webContents.isDestroyed())return;
  view.webContents.setBackgroundThrottling(true);
  if(loaded)view.webContents.send('tip:frame',{id:0,phase:'clear'});
 }
 function hide(immediate=false){
  clearTimeout(blurTimer);captureUntil=0;pending=null;
  if(immediate||!presented||!loaded||!view||view.isDestroyed()||view.webContents.isDestroyed()){hidden();return {ok:true};}
  if(!closing){const exit={id:++sequence};closing=exit;view.webContents.setBackgroundThrottling(false);exit.timer=setTimeout(()=>{if(closing===exit)hidden();},500);exit.timer.unref?.();view.webContents.send('tip:frame',{id:exit.id,phase:'hide'});}
  return {ok:true};
 }
 function send(){if(pending&&loaded&&view&&!view.isDestroyed()&&!view.webContents.isDestroyed()){
  const frame={text:pending.text,layout:pending.layout,topbar:!!pending.topbar,fromMenu:pending.fromMenu,model:pending.model,preview:pending.preview,rows:pending.rows,appearanceTheme:publicAppearance(theme?.read())},signature=JSON.stringify(frame);
  if(signature===pending.sent)return;pending.sent=signature;pending.revision++;
  if(!presented)firstFrame.wait(view,pending.id,pending.revision);
  if(zoom!==pending.zoom){zoom=pending.zoom;view.webContents.setZoomFactor(zoom);}
  view.webContents.send('tip:frame',{...frame,id:pending.id,revision:pending.revision,visible:presented});
 }}
 const stopTheme=theme?.watch(send);
 function ensure(){
  if(view)return;
  view=new electron.BrowserWindow({parent:win,width:40,height:24,show:false,frame:false,resizable:false,movable:false,skipTaskbar:true,transparent:true,backgroundColor:'#00000000',hasShadow:false,focusable:false,webPreferences:{preload:path.join(__dirname,'tip-preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:true,offscreen}});
  view.aieyraTipWindow=true;
  view.setIgnoreMouseEvents(true);
  view.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  const blockNav=event=>event.preventDefault();
  view.webContents.on('will-navigate',blockNav);
  view.webContents.on('will-redirect',blockNav);
  view.webContents.on('will-frame-navigate',blockNav);
  view.webContents.on('will-attach-webview',blockNav);
  const popup=view;
  popup.once('closed',()=>{if(view===popup){view=null;loaded=false;bounds=null;zoom=null;hide(true);}});
  view.webContents.on('did-finish-load',()=>{if(closed||view!==popup)return;loaded=true;send();});
  const failed=()=>{if(view===popup&&!popup.isDestroyed())popup.destroy();};
  view.webContents.on('render-process-gone',failed);
  void view.webContents.loadURL(url).catch(failed);
 }
 const sized=(p={})=>{
  if(!p||typeof p!=='object'||closed||win.isDestroyed()||!view||view.isDestroyed())return {ok:false};
  if(p.hidden&&closing?.id===p.id){hidden();return {ok:true};}
  if(p.painted){
   return {ok:!!pending&&pending.id===p.id&&pending.revision===p.revision&&pending.layoutRevision===p.revision&&firstFrame.painted(view,p.id,p.revision)};
  }
  if(!pending||p.id!==pending.id||p.revision!==pending.revision||!Number.isFinite(p.width)||!Number.isFinite(p.height)||p.width<=0||p.height<=0)return {ok:false};
  const z=pending.zoom,owner=win.getContentBounds(),area=electron.screen.getDisplayMatching(owner).workArea;
  const width=Math.min(area.width,Math.ceil(p.width*z)),height=Math.min(area.height,Math.ceil(p.height*z)),a=pending.anchor,ox=owner.x+pending.offset.x,oy=owner.y+pending.offset.y;
  const below=Math.round(oy+(a.y+a.height)*z)+8,fits=below+height<=area.y+area.height;
  const attached=pending.topbar&&placeTopbarTip(pending.topbar,width/z);
  const y=attached?Math.max(area.y,Math.min(area.y+area.height-height,Math.floor(oy+attached.top*z))):fits?below:Math.max(area.y,Math.round(oy+a.y*z)-8-height);
  const x=Math.max(area.x,Math.min(area.x+area.width-width,Math.round(attached?ox+attached.left*z:ox+(a.x+a.width/2)*z-width/2)));
  const next={x,y,width,height};
  if(pending.fromMenu){
   const parent=win.getParentWindow()?.getContentBounds()||area;
   const region={left:Math.max(area.x,parent.x),right:Math.min(area.x+area.width,parent.x+parent.width),
    top:Math.max(area.y,parent.y),bottom:Math.min(area.y+area.height,parent.y+parent.height)};
   if(region.right-region.left<width){region.left=area.x;region.right=area.x+area.width;}
   if(region.bottom-region.top<height){region.top=area.y;region.bottom=area.y+area.height;}
   const place=placeMenuTip({left:owner.x,right:owner.x+owner.width,top:owner.y,bottom:owner.y+owner.height},
    {top:oy+a.y*z,bottom:oy+(a.y+a.height)*z},{width,height},region);
   next.x=Math.round(place.left);next.y=Math.round(place.top);
  }
  if(!bounds||Object.keys(next).some(k=>next[k]!==bounds[k])){view.setBounds(next);bounds=next;}
  pending.layoutRevision=p.revision;
  if(!presented)firstFrame.prepare(view,p.id,p.revision,'tip:frame');
  return {ok:true};
 };
 const dismiss=()=>hide(true);
 const onBlur=()=>{clearTimeout(blurTimer);if(Date.now()>=captureUntil)dismiss();else{blurTimer=setTimeout(()=>{if(!win.isDestroyed()&&!win.isFocused())dismiss();},captureUntil-Date.now());blurTimer.unref?.();}};
 win.on('blur',onBlur);
 function close(){if(closed)return;closed=true;win.removeListener('blur',onBlur);win.removeListener('closed',close);stopTheme?.();hide(true);forget(win);for(const event of ['move','resize','hide','minimize'])win.removeListener(event,dismiss);if(view&&!view.isDestroyed())view.destroy();view=null;}
 for(const event of ['move','resize','hide','minimize'])win.on(event,dismiss);
 win.once('closed',close);
 const api={
  // offset：发起提示的视图在窗口里的位置；contents：它的缩放跟谁走。
  call(p={},{offset={x:0,y:0},contents=win.webContents,fromMenu=false}={}){
   if(!p||typeof p!=='object'||closed||win.isDestroyed())return {ok:false};
   if(p.action==='capture-grace'){if(pending&&presented&&win.isFocused())captureUntil=Date.now()+1500;return {ok:true};}
   if(p.action==='hide')return hide(p.immediate===true);
   if(p.action==='show'){
    if(typeof p.text!=='string'||!p.text||p.text.length>4000||![p.x,p.y,p.width,p.height].every(Number.isFinite))throw Error('提示内容无效');
    const b=p.topbar,topbar=b&&[b.x,b.y,b.left,b.width].every(Number.isFinite)&&b.width>0?{x:b.x,y:b.y,left:b.left,width:b.width,end:b.end===true}:null;
    const next={text:p.text,layout:p.layout==='title'?'title':'',model:modelCardData(p.model),preview:previewCardData(p.preview),rows:tooltipRows(p.rows),topbar,fromMenu,anchor:{x:p.x,y:p.y,width:p.width,height:p.height},offset:{...offset},zoom:contents.getZoomFactor()},signature=JSON.stringify(next);
    if(pending?.signature===signature)return {ok:true};
    if(closing)hidden();
    firstFrame.cancel();ensure();pending={...next,id:++sequence,revision:0,signature};send();return {ok:true};
   }
   throw Error('提示内容无效');
  },
  state:()=>({text:pending?.text||'',module:pending?.preview?.module||null,visible:!!pending&&presented&&!!view&&!view.isDestroyed()&&view.isVisible()}),
  close,
 };
 instances.set(win,{api,sized,owns:(sender,frame)=>!!view&&!view.isDestroyed()&&sender===view.webContents&&!!frame&&frame.url===url});
 listen(electron);
 return api;
}
// 发起提示的页面可能是窗口本身，也可能是窗口里嵌着的视图（浏览器外壳、拆出外壳、Eyra 小窗）。
// 顺着视图树找到它，提示框按它在窗口里的位置对齐。
function locate(electron,sender){
 const walk=(view,x,y)=>{for(const child of view.children||[]){const b=child.getBounds(),at={x:x+b.x,y:y+b.y};if(child.webContents===sender)return at;const hit=walk(child,at.x,at.y);if(hit)return hit;}return null;};
 for(const win of electron.BrowserWindow.getAllWindows()){
  if(win.isDestroyed()||win.aieyraTipWindow)continue;
  if(win.webContents===sender)return {win,offset:{x:0,y:0}};
  const offset=walk(win.contentView,0,0);if(offset)return {win,offset};
 }
 return null;
}
function listenTips({electron,offscreen=false,theme=null,allowedRoots=null}){
 electron.ipcMain.handle('ui:tip',(event,p)=>{
  if(!trustedTipSender(event,allowedRoots))return {ok:false};
  const found=locate(electron,event.sender);if(!found)return {ok:false};
  return createTipWindow({electron,win:found.win,offscreen,theme}).call(p,{offset:found.offset,contents:event.sender});
 });
 return ()=>{
  electron.ipcMain.removeHandler('ui:tip');
  for(const tip of [...instances.values()])tip.api.close();
 };
}
module.exports={createTipWindow,listenTips};

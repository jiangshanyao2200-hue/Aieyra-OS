// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: portalReading; path; routes; overlayRoute; removeOverlayRoutes; createFoldedOverlay
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/folded-overlay.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const {publicAppearance}=require('../../../Theme/runtime/projection.cjs');
function portalReading(text,current){
 if(!current||typeof text!=='string'||text.length>8192)return null;
 let value;try{value=JSON.parse(text);}catch{return null;}
 if(value?.key!==current.key||value.revision!==current.revision||!Number.isSafeInteger(value.sequence)||value.sequence<=current.sequence)return null;
 const anchor=(a,work)=>a===null||a&&typeof a==='object'&&typeof a.text==='string'&&a.text.length<=120&&typeof a.row==='string'&&a.row.length<=512&&Number.isFinite(a.offset)&&Math.abs(a.offset)<=1e8&&Number.isFinite(a.top)&&a.top>=0&&a.top<=1e8&&(!work||Number.isSafeInteger(a.block)&&a.block>=0);
 const state=(s,work)=>s&&typeof s.following==='boolean'&&anchor(s.anchor,work);
 if(!state(value.history,false)||value.work!==null&&(!state(value.work,true)||value.work.key!==current.work?.key))return null;
 return value;
}
const path=require('node:path'),{pathToFileURL}=require('node:url');
// Route by authenticated native view; several detached programs can coexist.
const routes=new WeakMap();
function overlayRoute(ipc,owner,channel,accept,handler){
 let registry=routes.get(ipc);if(!registry){registry=new Map();routes.set(ipc,registry);}
 let rows=registry.get(channel);if(!rows){rows=new Map();registry.set(channel,rows);ipc.handle(channel,(event,p)=>{for(const row of rows.values())if(row.accept(event))return row.handler(event,p);return {ok:false,error:'程序浮层已关闭'};});}
 rows.set(owner,{accept,handler});
}
function removeOverlayRoutes(ipc,owner){const registry=routes.get(ipc);if(!registry)return;for(const [channel,rows]of registry){rows.delete(owner);if(!rows.size){ipc.removeHandler(channel);registry.delete(channel);}}if(!registry.size)routes.delete(ipc);}
// A small native top layer above embedded WebContentsViews. It owns no model,
// task or composer state: all user actions return to the original OS renderer.
// AI-NODE: desktop.overlay | 折叠浮窗 | function createFoldedOverlay | eyra.executor, browser.surface
function createFoldedOverlay(options){
 const {electron,win,registerDrop=()=>{},onAction=null,onRead=null,theme=null,halo=null,blocked=()=>false,background=false}=options;
 const routeOwner={},register=(channel,handler)=>overlayRoute(electron.ipcMain,routeOwner,channel,event=>event.sender===view?.webContents,handler);
 const url=pathToFileURL(path.join(__dirname,'../ui/folded-overlay.html')).href+(background?'?surface=work':'');
 // 拆出窗关闭时它的浮层可能还在加载；宿主窗已销毁就不再回报。
 const notifyOwner=(channel,value)=>{if(!background&&!win.isDestroyed())win.webContents.send(channel,value);};
 let workOverlay=null,unbindView=null;
 let paintedProgram='',paintedMode='',paintedGeneration=null;
 let target=win,quickOptions={},view=null,loaded=false,last=null,closed=false,shown=false,presented=false,unavailable=false,boundsKey='',cornerRadius=null,zoom=null,revision=0,ownershipFence=0,turnFence=0,workspaceOffset=0,binding='',geometry=null,geometrySequence=0;
 // Forward entry/exit only. The native surface intercepts pointer movement
 // over its transparent margins, so the underlying page cannot infer hover.
 function cornerChanged(inside){
  if(background||closed||target.isDestroyed())return;
  const msg={action:'corner',inside};
  const root=target.webContents;
  if(root&&!root.isDestroyed())root.send('workspace:wallpaper',msg);
  for(const child of target.contentView?.children||[]){
   const wc=child.webContents;
   if(child===view||!child.getVisible?.()||!wc||wc.isDestroyed())continue;
   if(wc!==root&&wc.getURL().startsWith('file:'))wc.send('workspace:wallpaper',msg);
   wc.send('extension:wallpaper',msg);
  }
 }
 if(!background)register('folded:corner',(event,inside)=>{
  if(!shown||!view||target.isDestroyed()||event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==url)return;
  const r=view.getBounds();
  if(inside!==true||r.x+r.width>=target.getContentSize()[0]-210&&r.y+r.height>=target.getContentSize()[1]-94)cornerChanged(inside===true);
 });
 const draftInput=options.detachedComposer&&!background?require('./program-drafts.cjs').createProgramDrafts({channel:'folded:drafts',hold:true,contents:()=>loaded?view?.webContents:null}):null;
 if(draftInput)register('folded:draftPrepared',(event,p={})=>{
  if(event.senderFrame!==event.sender.mainFrame||event.senderFrame.url!==url)throw Error('无效的草稿来源');
  return draftInput.acknowledge(event.sender,p);
 });
 const cancelGeometry=()=>{if(geometry)clearTimeout(geometry.timer);geometry=null;};
 function raise(){
  workOverlay?.raise();
  if(!view||closed||!last?.visible||blocked(target))return;
  const children=target.contentView?.children;
  if(Array.isArray(children)&&children.length&&children[children.length-1]===view)return;
  target.contentView.addChildView(view);
 }
 function nativeBounds(r,z){
  const [w,h]=target.getContentSize(),baseX=Math.min(w-1,Math.max(0,Math.round(r.x*z))),y=Math.min(h-1,Math.max(0,Math.round(r.y*z)));
  return {x:baseX+(target===win?workspaceOffset:0),y,width:Math.max(1,Math.min(w-baseX,Math.round(r.width*z))),height:Math.max(1,Math.min(h-y,Math.round(r.height*z)))};
 }
 function paint(){
  if(!view||closed||view.webContents.isDestroyed())return;
  const visible=last?.visible===true&&loaded&&!target.isDestroyed()&&!target.isMinimized()&&target.isVisible?.()!==false&&!blocked(target);
  if(!visible){hide();return;}
  const z=target.webContents.getZoomFactor(),bounds=nativeBounds(last.bounds,z);
  const key=JSON.stringify(bounds),nextBinding=JSON.stringify([last.content?.task_id,last.content?.core_epoch,last.content?.project_id||'']);
  const nextProgram=last.content?.program||'',nextGeneration=Number.isSafeInteger(last.content?.generation)?last.content.generation:null;
  const mode=last.content?.history_open?'history':last.content?.expanded||last.content?.layer_closing?'chat':'compact';
  const prior=boundsKey?JSON.parse(boundsKey):null;
  // Horizontal sidebar travel keeps the current surface painted and interactive.
  // A different session or a transition to another presentation needs a new frame.
  const cropChanged=prior&&(prior.height!==bounds.height||mode==='compact'&&prior.width!==bounds.width);
  const needsHandoff=cropChanged||mode!==paintedMode||binding!==nextBinding||z!==zoom||paintedProgram!==nextProgram;
  if(!background&&shown&&needsHandoff){
   if(!geometry){
    const token=++geometrySequence,timer=setTimeout(()=>{if(geometry?.token!==token)return;cancelGeometry();hide();unavailable=true;notifyOwner('workspace:foldedReady',{ready:false,reason:'unavailable'});},1800);
    timer.unref?.();geometry={token,timer};
    // Keep the settled compact portrait painted across the native crop for ALL programs, eliminating double-disappear flicker.
    const retainSettingsPortrait=paintedProgram===nextProgram&&binding===nextBinding&&z===zoom&&last.content?.layered&&!last.content.expanded&&!last.content.layer_closing;
    view.webContents.send('folded:prepare',{token,retainSettingsPortrait});
   }
   return;
  }
  if(geometry)return;
  const portraitOnly=mode==='compact'&&last.content?.layered&&(!last.content.active||last.content.mini_position?.room===0);
  // Native view clipping also applies outside the HTML compositor.
  const radius=portraitOnly?Math.floor(Math.min(bounds.width,bounds.height)/2):0;
  if(cornerRadius!==radius){view.setBorderRadius?.(radius);cornerRadius=radius;}
  if(key!==boundsKey){view.setBounds(bounds);boundsKey=key;if(shown)cornerChanged();}
  if(z!==zoom){view.webContents.setZoomFactor(z);zoom=z;}
  // Chromium only establishes the viewport of a visible native view. Its
  // renderer remains transparent until it acknowledges this geometry.
  const reopening=!presented;
  if(!presented){presented=true;view.setVisible(true);}
  // Geometry and renderer content must be applied before the first native
  // presentation. did-finish-load alone still contains the default ring size.
  const ownerChanged=reopening||binding!==nextBinding||paintedProgram!==nextProgram;
  const turnChanged=ownerChanged||paintedGeneration!==nextGeneration;
  binding=nextBinding;
  paintedProgram=nextProgram;
  paintedMode=mode;
  paintedGeneration=nextGeneration;
  const frameRevision=++revision;
  if(ownerChanged)ownershipFence=frameRevision;
  if(turnChanged)turnFence=frameRevision;
  view.webContents.send('folded:frame',{...last.content,haloSelection:halo?.public()?.selection||null,appearanceTheme:publicAppearance(theme?.read()),frame_revision:frameRevision,surfaceWidth:bounds.width/z,surfaceHeight:bounds.height/z,surfaceScale:z});
 }
 const stopTheme=theme?.watch(paint);
 function ensure(){
  if(view||closed)return;
  view=new electron.WebContentsView({webPreferences:{preload:path.join(__dirname,'folded-preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false,backgroundThrottling:true,offscreen:win.webContents.isOffscreen?.()===true}});
  registerDrop(view.webContents,u=>u===url);
  view.setBackgroundColor('#00000000');cornerRadius=null;view.setVisible(false);target.contentView.addChildView(view);
  view.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  const blockNav=event=>event.preventDefault();
  view.webContents.on('will-navigate',blockNav);
  view.webContents.on('will-redirect',blockNav);
  view.webContents.on('will-frame-navigate',blockNav);
  // A detached window can dock before its first load finishes. Chromium
  // can still deliver a queued completion or reject the original navigation.
  const layer=view,wc=layer.webContents;
  const current=()=>!closed&&view===layer&&!wc.isDestroyed()&&!target.isDestroyed();
  const ready=()=>{
   if(!current())return;
   wc.setZoomMode?.('isolated');zoom=null;loaded=true;unavailable=false;paint();
  };
  const failed=()=>{
   if(!current())return;
   cancelGeometry();loaded=false;shown=false;presented=false;unavailable=true;revision++;ownershipFence=revision;turnFence=revision;
   unbindView?.();unbindView=null;
   // Dispose the dead WebContentsView so the next surface({visible:true}) can recreate
   // a healthy overlay instead of staying permanently bricked after render-process-gone.
   if(view===layer){
    view=null;boundsKey='';zoom=null;cornerRadius=null;
    try{layer.setVisible(false);}catch{}
    if(!target.isDestroyed())try{target.contentView.removeChildView(layer);}catch{}
    if(!wc.isDestroyed())try{wc.close();}catch{}
   }
   draftInput?.abort?.('浮层渲染进程已退出，草稿保存尚未确认。');
   notifyOwner('workspace:foldedReady',{ready:false,reason:'unavailable'});
  };
  wc.on('did-finish-load',ready);
  wc.on('render-process-gone',failed);
  unbindView=()=>{
   wc.removeListener('did-finish-load',ready);
   wc.removeListener('render-process-gone',failed);
  };
  void wc.loadURL(url).catch(failed);
 }
 const actions=new Set(['pair_open','pair_stop','pair_route','board_hint','toggle','history','input','send','resend','draft_resolve','close','stop','escape','attachment','attachment_media','attachment_remove','compact','menu','home','layout','layer_settled','reference_reveal','canvas_references','preview','voice','hover','reading','decision','composition','move','workspace_pan','system_message']);
 const turnActions=new Set(['stop','pair_stop','compact','resend','decision','send','escape']);
 register('folded:prepared',(event,p={})=>{
  if(closed||!loaded||!view||!geometry||geometry.token!==p.token||target.isDestroyed()||target.isMinimized()||blocked(target)||event.sender!==view.webContents||event.senderFrame!==view.webContents.mainFrame||event.senderFrame.url!==url)return {ok:false};
  cancelGeometry();shown=false;paint();return {ok:true};
 });
 register('folded:read',async(event,p={})=>{
  if(closed||!loaded||!view||!onRead||!presented||geometry||target.isDestroyed()||target.isMinimized()||target.isVisible?.()===false||blocked(target)||event.sender!==view.webContents||event.senderFrame!==view.webContents.mainFrame||event.senderFrame.url!==url||!last?.visible||!last.content?.program||p.task_id!==last.content.task_id||p.core_epoch!==last.content.core_epoch)return {ok:false,error:'程序页面已切换，请重试'};
  const currentProject=last.content.project_id||'';
  if(p.project_id!==undefined&&(p.project_id||'')!==currentProject)return {ok:false,error:'程序页面已切换，请重试'};
  if(p.frame_revision!==undefined&&(!Number.isSafeInteger(p.frame_revision)||p.frame_revision<ownershipFence||p.frame_revision>revision))return {ok:false,error:'程序页面已切换，请重试'};
  if(p.action==='retry_chat'&&p.generation!==undefined&&Number.isSafeInteger(last.content.generation)&&p.generation!==last.content.generation)return {ok:false,error:'当前轮次已切换，请重试'};
  const snapFence=ownershipFence,snapTask=last.content.task_id,snapEpoch=last.content.core_epoch,snapProgram=last.content.program;
  if(p.action==='chat_material'){
   // Bind the preference to the current foreground agent, never a renderer-
   // supplied recipient, project, session or stale hidden background frame.
   if(background||!options.onChatMaterial||!last.content.expanded||!last.content.layered||
      last.content.sidebar||last.content.history_open||last.content.layer_closing||snapProgram==='iris')
    return {ok:false,error:'聊天层已关闭'};
   const key=snapProgram==='home'?'material:home':'material:program:'+snapProgram;
   return options.onChatMaterial({key,channel:p.channel,value:p.value,legacy:p.legacy});
  }
  const isCurrent=()=>!closed&&loaded&&!!view&&presented&&!geometry&&!target.isDestroyed()&&!target.isMinimized()&&target.isVisible?.()!==false&&!blocked(target)&&last?.visible===true&&ownershipFence===snapFence&&last.content?.task_id===snapTask&&last.content?.core_epoch===snapEpoch&&last.content?.program===snapProgram&&(last.content?.project_id||'')===currentProject;
  const result=await onRead({...p,program:snapProgram,project_id:last.content.project_id,isCurrent});
  if(!isCurrent())return {ok:false,error:'程序页面已切换，请重试'};
  return result;
 });
 register('folded:painted',(event,p={})=>{
  if(closed||!loaded||!view||geometry||target.isDestroyed()||target.isMinimized()||blocked(target)||event.sender!==view.webContents||event.senderFrame!==view.webContents.mainFrame||event.senderFrame.url!==url||!last?.visible||p.revision!==revision)return {ok:false};
  if(p.work_hidden===true){
   if(!background||last.content?.work?.active&&last.content.work.operations?.length)return {ok:false};
   last={...last,visible:false};hide();return {ok:true};
  }
  if(!shown){
   shown=true;view.webContents.send('folded:visibility',{visible:true});raise();options.onPresented?.();cornerChanged();
   const content=last.content;
   // Return keyboard ownership within the currently focused window only.
   // A background task or an older frame must never activate another app.
   if(!background&&paintedMode==='compact'&&paintedProgram==='workspace'&&content?.return_to_canvas&&
      target.isFocused?.()&&view.webContents.isFocused?.())target.webContents.focus();
   notifyOwner('workspace:foldedReady',{ready:true,mode:paintedMode,program:paintedProgram,
     task_id:content?.task_id,layer_transition:content?.layer_transition});
  }
  return {ok:true};
 });
 register('folded:action',async(event,p={})=>{
  const layoutPhase=p.action==='layout'||p.action==='layer_settled';
  if(background||closed||!loaded||!view||geometry||(layoutPhase?!presented:!shown)||target.isDestroyed()||target.isMinimized()||target.isVisible?.()===false||blocked(target)||event.sender!==view.webContents||event.senderFrame!==view.webContents.mainFrame||event.senderFrame.url!==url||!last?.visible||!actions.has(p.action))return {ok:false,error:'此操作当前不可用'};
  if(p.task_id!==last.content.task_id||p.core_epoch!==last.content.core_epoch)return {ok:false,error:'任务已切换，请重试'};
  const currentProject=last.content.project_id||'';
  if(p.project_id!==undefined&&(p.project_id||'')!==currentProject)return {ok:false,error:'项目已切换，请重试'};
  const requiredFence=turnActions.has(p.action)?turnFence:ownershipFence;
  if(p.frame_revision!==undefined&&(!Number.isSafeInteger(p.frame_revision)||p.frame_revision<requiredFence||p.frame_revision>revision))return {ok:false,error:'窗口状态已更新，请重试'};
  if(turnActions.has(p.action)&&p.generation!==undefined){
   const expectedGen=Number.isSafeInteger(last.content.generation)?last.content.generation:null;
   // An empty conversation has a real generation of zero. Only its own
   // painted composer may start the first turn, never stop or compact it.
   const initial=expectedGen===0&&(p.action==='send'||p.action==='resend')&&
    p.frame_revision!==undefined&&(p.project_id||'')===currentProject;
   if(!Number.isSafeInteger(p.generation)||p.generation<(initial?0:1)||(expectedGen!==null&&p.generation!==expectedGen))return {ok:false,error:'当前轮次已切换，请重试'};
  }
  if(p.action==='stop'&&last.content.active===false&&!last.content.partners?.secondary?.active)return {ok:false,error:'当前没有可停止的轮次'};
  if(p.action==='draft_resolve'){
   const frame=last.content,review=frame.draftConflict;
   if(!review?.id||review.busy||review.blocked||!frame.program||!frame.expanded||frame.history_open||frame.layer_closing||
      frame.decision||!frame.ready||!frame.configured||frame.sendBusy||frame.attachmentPending||p.frame_revision===undefined||
      p.edit_revision!==frame.edit_revision||typeof p.text!=='string'||p.text.length>160)return {ok:false,error:'草稿已变化，请重新核对。'};
   let choice;try{choice=JSON.parse(p.text);}catch{}
   if(choice?.id!==review.id||!['local','saved'].includes(choice.choice))return {ok:false,error:'请重新核对两份草稿。'};
  }
  if(p.action==='workspace_pan'){
   if(last.content.program!=='workspace'||!last.content.expanded||last.content.history_open||last.content.layer_closing||
      typeof p.text!=='string'||p.text.length>96)return {ok:false,error:'画布当前不可用'};
   let delta;try{delta=JSON.parse(p.text);}catch{}
   if(!Array.isArray(delta)||delta.length!==2||!delta.every(x=>Number.isFinite(x)&&Math.abs(x)<=32768))return {ok:false,error:'画布位移无效'};
  }
  if(p.action==='move'&&(!last.content.layered||last.content.expanded||last.content.layer_closing))return {ok:false,error:'只有折叠态可以移动'};
  if(p.action==='reading'&&(last.content.program!=='home'||!portalReading(p.text,last.content.home_reading)))return {ok:false,error:'阅读位置已切换'};
  if(['input','send','decision','composition'].includes(p.action)&&(p.decision_key||'')!==(last.content.decision?.key||''))return {ok:false,error:'问题已变化，原输入已保留'};
  if(typeof p.text==='string'&&p.text.length>500000)return {ok:false,error:'输入过长'};
  if(p.edit_revision!==undefined&&(!Number.isSafeInteger(p.edit_revision)||p.edit_revision<0))return {ok:false,error:'输入版本无效'};
  if(p.action==='system_message')return options.onSystemMessage?.(p.text,target)||{ok:false};
  const forwarded={...p,project_id:last.content.project_id,generation:p.generation!==undefined?p.generation:last.content.generation,frame_revision:p.frame_revision!==undefined?p.frame_revision:revision};
  if(onAction)return onAction(forwarded);
  notifyOwner('workspace:foldedAction',{action:p.action,text:typeof p.text==='string'?p.text:undefined,edit_revision:p.edit_revision,decision_key:p.decision_key,task_id:p.task_id,core_epoch:p.core_epoch,project_id:last.content.project_id,generation:forwarded.generation,frame_revision:forwarded.frame_revision});return {ok:true};
 });
 const hide=()=>{cancelGeometry();if(!presented){ownershipFence=Math.max(ownershipFence,revision+1);turnFence=Math.max(turnFence,ownershipFence);return;}shown=false;presented=false;revision++;ownershipFence=revision;turnFence=revision;try{view?.setVisible(false);}catch{}cornerChanged(false);if(loaded&&view&&!view.webContents.isDestroyed())view.webContents.send('folded:visibility',{visible:false});notifyOwner('workspace:foldedReady',{ready:false});};win.on('minimize',hide);win.on('restore',paint);win.on('hide',hide);win.on('show',paint);
 function setTarget(next=win){
  if(!next||next.isDestroyed())next=win;if(target===next)return;
  hide();for(const name of ['minimize','hide','closed'])target.removeListener(name,targetHidden);target.removeListener('resize',targetResized);
  if(view&&!target.isDestroyed())target.contentView.removeChildView(view);target=next;boundsKey='';zoom=null;
  if(view&&!target.isDestroyed())target.contentView.addChildView(view);
  if(target!==win&&!target.isDestroyed()){for(const name of ['minimize','hide','closed'])target.on(name,targetHidden);target.on('resize',targetResized);}
 }
 function targetHidden(){
  hide();notifyOwner('workspace:quickInput',{open:false});
  if(target!==win&&target.isDestroyed())setTarget(win);
 }
 function targetResized(){if(target.isDestroyed())return;const z=target.webContents.getZoomFactor(),[w,h]=target.getContentSize();notifyOwner('workspace:quickInput',{open:true,width:w/z,height:h/z,...quickOptions});}
 // The drawer moves the entire native stack. Keep the stored width and height
 // so the next content update can still determine whether it needs a handoff.
 function setOffset(x){
  if(x===workspaceOffset)return;
  const delta=x-workspaceOffset;workspaceOffset=x;workOverlay?.setOffset(x);
  if(!presented||!view||target!==win||target.isDestroyed())return;
  const bounds=view.getBounds();bounds.x+=delta;
  view.setBounds(bounds);boundsKey=JSON.stringify(bounds);
 }
 return {draftInput,holdsWork(task,epoch){return !!(last?.visible&&last.content?.task_id===task&&last.content?.core_epoch===epoch);},setOffset,refreshHalo:paint,raise,target(next,options={}){quickOptions={bottomInset:Math.max(0,Math.min(400,Number(options.bottomInset)||0))};setTarget(next);targetResized();},surface(p={}){
  if(closed)return {ok:false};
  if(p.visible&&(!p.bounds||!['x','y','width','height'].every(k=>Number.isFinite(p.bounds[k]))||p.bounds.width<1||p.bounds.height<1))throw Error('Eyra浮层显示区域无效');
  if(p.movePortrait){
   const content=last?.content;
   if(!p.visible||!shown||geometry||!last?.visible||!content?.layered||content.active||!p.content||paintedMode!=='compact'||content.core_epoch!==p.content.core_epoch||content.task_id!==p.content.task_id||content.program!==p.content.program||target.isDestroyed()||target.webContents.getZoomFactor()!==zoom)return {ok:true,moved:false};
   const bounds=nativeBounds(p.bounds,zoom),previous=view.getBounds();
   if(bounds.width!==previous.width||bounds.height!==previous.height)return {ok:true,moved:false};
   last={...last,bounds:p.bounds};
   if(previous.x!==bounds.x||previous.y!==bounds.y){view.setBounds(bounds);boundsKey=JSON.stringify(bounds);}
   return {ok:true,moved:true};
  }
  if(!p.quick)setTarget(win);
  if(!background){
   // Only Coding may hand its shared tool stage to an independent native view.
   // Home paints its own stage; the other programs keep their real page visible.
   const operations=p.content?.work?.operations||[];
   const active=!!(p.content?.work?.active&&operations.length);
   const visible=!!(p.visible&&p.content?.program==='coding'&&(active||workOverlay?.holdsWork(p.content.task_id,p.content.core_epoch)));
   if(visible&&!workOverlay){
    workOverlay=createFoldedOverlay({...options,background:true,onAction:null,onPresented:raise});
    workOverlay.setOffset(workspaceOffset);
   }
   if(workOverlay){workOverlay.target(target);workOverlay.surface({...p,visible,bounds:p.content?.background_bounds||p.bounds,content:{...p.content,work:{...p.content?.work,hidden:false,operations}}});}
  }
  last=p;if(p.visible)ensure();paint();return {ok:true,visible:shown,ready:shown,unavailable,web_contents_id:view?.webContents.id};
 },close(){
  if(closed)return;
  closed=true;unbindView?.();unbindView=null;
  draftInput?.abort?.('程序浮层已关闭，草稿保存尚未确认。');
  cancelGeometry();workOverlay?.close();workOverlay=null;stopTheme?.();for(const name of ['minimize','hide','closed'])target.removeListener(name,targetHidden);target.removeListener('resize',targetResized);removeOverlayRoutes(electron.ipcMain,routeOwner);win.removeListener('minimize',hide);win.removeListener('restore',paint);win.removeListener('hide',hide);win.removeListener('show',paint);if(view){if(!target.isDestroyed())target.contentView.removeChildView(view);if(!view.webContents.isDestroyed())view.webContents.close();view=null;}}};
}
module.exports={createFoldedOverlay};

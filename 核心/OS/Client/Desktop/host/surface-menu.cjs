// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: path; createSurfaceMenu
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/surface-menu.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// AI-NODE: ui.surface-menu | 原生菜单窗口 | surface-menu.html | popups.models, popups.cancel, popups.notices
'use strict';
const path=require('node:path'),{pathToFileURL}=require('node:url');
const {createPopupPaint}=require('./popup-paint.cjs');
const {publicAppearance}=require('../../../Theme/runtime/projection.cjs');

// Native child pages have their own input surface. A DOM z-index in the owner
// can paint above them while clicks still reach the child. Menus therefore own
// a small owned native window, sharing the same themed HTML for all surfaces.
function createSurfaceMenu({electron,win:defaultOwner,theme,offscreen=false,displayDebug=false}){
 const url=pathToFileURL(path.join(__dirname,'../ui/surface-menu.html')).href;
 const alive=w=>!!w&&!w.isDestroyed();
 let win=defaultOwner;
 let view=null,loaded=false,pending=null,sequence=0,closed=false,unwatch=[],presented=false,closing=null,bounds=null,zoom=null,tips=null;
 const firstFrame=createPopupPaint({
  failed:()=>finish(null,{immediate:true}),
  present(popup,id,revision){
   const asked=pending;
   if(popup!==view||popup.isDestroyed()||asked?.id!==id||asked.layoutRevision!==revision)return;
   presented=true;
   if(!offscreen){
    if(displayDebug||asked.passive)popup.showInactive();
    else{popup.show();popup.webContents.focus();}
   }
   if(pending===asked&&!popup.isDestroyed()){
    popup.webContents.setBackgroundThrottling(true);
    popup.webContents.send('surface-menu:frame',{id,revision,phase:'present'});
   }
  },
 });
 function cancelExit(){if(closing)clearTimeout(closing.timer);closing=null;}
 // A press on the owning button must reach its toggle handler while the
 // original request is still active. The native popup may blur first.
 function onTrigger(asked,input){
  if(!asked?.anchor||win.isDestroyed())return false;
  const {x,y,width,height}=asked.anchor,z=win.webContents.getZoomFactor();
  const pointer=electron.screen.getCursorScreenPoint(),origin=win.getContentBounds();
  const px=Number.isFinite(input?.x)?input.x:pointer.x-origin.x;
  const py=Number.isFinite(input?.y)?input.y:pointer.y-origin.y;
  return px>=x*z&&px<(x+width)*z&&py>=y*z&&py<(y+height)*z;
 }
 function hidden(){
  cancelExit();firstFrame.cancel();presented=false;
  if(!view||view.isDestroyed())return;
  view.hide();
  if(view.webContents.isDestroyed())return;
  view.webContents.setBackgroundThrottling(true);
  if(loaded)view.webContents.send('surface-menu:frame',{id:0,items:[]});
 }
 function finish(value=null,{immediate=false,preserve=false}={}){
  const previous=pending;pending=null;firstFrame.cancel();
  try{tips?.call({action:'hide',immediate:true});}catch{}
  for(const fn of unwatch.splice(0)){try{fn();}catch{}}
  previous?.resolve(value);
  if(preserve){cancelExit();return;}
  // The compositor backdrop and its contents must disappear together.
  if(immediate||previous?.attachment&&!previous.models&&!previous.account||!presented||!loaded||!view||view.isDestroyed()||view.webContents.isDestroyed()){hidden();return;}
  if(!closing){const exit={id:++sequence};closing=exit;exit.timer=setTimeout(()=>{if(closing===exit)hidden();},500);exit.timer.unref?.();view.webContents.send('surface-menu:frame',{id:exit.id,phase:'hide'});}
 }
 function layout(width,height,blur){
  if(!pending||!win||win.isDestroyed()||win.webContents?.isDestroyed?.()||!view||view.isDestroyed())return;
  const z=win.webContents.getZoomFactor(),owner=win.getContentBounds();
  const area=electron.screen.getDisplayMatching(owner).workArea;
  width=Math.min(area.width,Math.ceil(width*z));height=Math.min(area.height,Math.ceil(height*z));
  if(pending.attachment)width=Math.min(area.width,Math.ceil(Math.min(pending.attachment.width,owner.width/z)*z));
  const caption=pending.passive&&pending.preview;
  const x=Math.max(area.x,Math.min(area.x+area.width-width,Math.round(owner.x+(caption?(owner.width-width)/2:pending.x*z))));
  let y=Math.max(area.y,Math.min(area.y+area.height-height,Math.round(owner.y+pending.y*z)));
  if(caption){
   // Use the measured caption height and the owning window's DIP bounds at its current zoom.
   const gap=Math.max(26*z,Math.min(68*z,owner.height*.055));
   height=Math.min(height,owner.height,Math.max(1,Math.ceil((pending.attachment?.maxHeight??800)*z)));
   y=Math.max(area.y,Math.min(area.y+area.height-height,Math.max(owner.y,Math.round(owner.y+owner.height-height-gap))));
  }else if(pending.attachment){
   // Attached dropdowns never flip back over the titlebar when content grows.
   // Floor the anchor edge so fractional DPI scaling never leaves a 1px light leak seam.
   y=Math.max(area.y,Math.min(area.y+area.height-1,Math.floor(owner.y+pending.y*z)));
   height=Math.min(height,Math.max(1,Math.ceil(pending.attachment.maxHeight*z)),Math.max(1,Math.min(area.y+area.height,owner.y+owner.height)-y));
  }
  const next={x,y,width,height};if(!bounds||Object.keys(next).some(k=>next[k]!==bounds[k])){view.setBounds(next);bounds=next;}
  pending.blur=blur;
  pending.layoutRevision=pending.revision;
  if(!presented)firstFrame.prepare(view,pending.id,pending.revision,'surface-menu:frame');
 }
 function paint(rows=pending?.rows){if(pending&&loaded&&win&&!win.isDestroyed()&&!win.webContents?.isDestroyed?.()&&view&&!view.isDestroyed()&&!view.webContents.isDestroyed()){
  const z=win.webContents.getZoomFactor(),owner=win.getContentBounds(),attachment=pending.attachment?{kind:'topbar',width:Math.min(pending.attachment.width,Math.floor(owner.width/z)),maxHeight:Math.max(1,Math.min(pending.attachment.maxHeight,Math.floor(owner.height/z-pending.y)))}:null;
  const frame={items:pending.items,rows:presented?rows:pending.rows,apps:pending.apps,account:pending.account,usage:pending.usage,models:pending.models,preview:pending.preview,previewColor:pending.previewColor,passive:pending.passive,theme:pending.theme,attachment,limits:attachment?{width:attachment.width,height:attachment.maxHeight}:{width:Math.max(190,Math.floor(owner.width/z)-12),height:Math.max(120,Math.floor(owner.height/z)-12)}},signature=JSON.stringify(frame);
  if(signature===pending.sent)return;pending.sent=signature;pending.revision++;
  if(!presented)firstFrame.wait(view,pending.id,pending.revision);
  if(zoom!==z){zoom=z;view.webContents.setZoomFactor(z);}
  view.webContents.send('surface-menu:frame',{...frame,id:pending.id,revision:pending.revision,visible:presented});
 }}
 const stopTheme=theme?.watch?.(()=>{if(pending){pending.theme=publicAppearance(theme.read());paint(pending.rows?[]:undefined);}});
 function ensure(){
  if(view&&!view.isDestroyed())return;
  loaded=false;bounds=null;zoom=null;tips?.close();tips=null;
  view=new electron.BrowserWindow({parent:win,width:200,height:60,show:false,frame:false,resizable:false,skipTaskbar:true,transparent:true,backgroundColor:'#00000000',hasShadow:false,focusable:!displayDebug,webPreferences:{preload:path.join(__dirname,'surface-menu-preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:true,offscreen}});
  if(displayDebug)view.setIgnoreMouseEvents(true,{forward:true});
  view.on('blur',()=>{
   const asked=pending;
   if(!asked||!presented)return;
   if(!asked.anchor){finish();return;}
   setImmediate(()=>{
    if(pending!==asked||!alive(view)||view.isFocused())return;
    if(!alive(win)||!win.isFocused()||!asked.triggerDown&&!onTrigger(asked))finish();
   });
  });
  view.on('close',event=>{if(!closed){event.preventDefault();finish();}});
  view.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  const blockNav=event=>event.preventDefault();
  view.webContents.on('will-navigate',blockNav);
  view.webContents.on('will-redirect',blockNav);
  view.webContents.on('will-frame-navigate',blockNav);
  const popup=view;
  // Destroying an independent owner also destroys its child menu without a close request.
  popup.once('closed',()=>{
   if(view!==popup)return;
   view=null;loaded=false;bounds=null;zoom=null;tips?.close();tips=null;
   finish(null,{immediate:true});
  });
  view.webContents.on('did-finish-load',()=>{if(closed||view!==popup||!alive(popup))return;loaded=true;paint();});
  const failed=()=>{if(view===popup&&!popup.isDestroyed())popup.destroy();};
  view.webContents.on('render-process-gone',failed);
  void view.webContents.loadURL(url).catch(failed);
 }
 function listen(contents,event,fn){
  contents.on(event,fn);
  unwatch.push(()=>{try{if(!contents.isDestroyed?.())contents.removeListener(event,fn);}catch{}});
 }
 function watchAccount(anchor){
  const asked=pending;
  // Focus may move from the title bar to the owned card to click an action.
  const checkFocus=()=>setImmediate(()=>{
   if(pending!==asked)return;
   if(!alive(win)||(!win.isFocused()&&(!alive(view)||!view.isFocused())))finish();
  });
  listen(win,'blur',checkFocus);
  if(!asked.passive||!anchor)return;
  const origin=win.getContentBounds(),z=win.webContents.getZoomFactor();
  const button={x:origin.x+anchor.x*z,y:origin.y+anchor.y*z,width:anchor.width*z,height:anchor.height*z};
  const contains=(rect,p)=>rect&&p.x>=rect.x&&p.x<rect.x+rect.width&&p.y>=rect.y&&p.y<rect.y+rect.height;
  let outsideSince=null;
  const timer=setInterval(()=>{
   if(pending!==asked)return;
   if(!alive(win)){finish();return;}
   const cursor=electron.screen.getCursorScreenPoint();
   if(!win.isFocused()&&(!alive(view)||!view.isFocused())){finish();return;}
   if(contains(button,cursor)||(asked.layoutRevision&&contains(bounds,cursor))){outsideSince=null;return;}
   // Allow the pointer to cross the gap between the button and the native card.
   outsideSince??=Date.now();
   if(Date.now()-outsideSince>=150)finish();
  },45);
  timer.unref?.();unwatch.push(()=>clearInterval(timer));
 }
 const dismiss=()=>{
  finish(null,{immediate:true});
  if(win!==defaultOwner&&win?.isDestroyed?.()&&defaultOwner&&!defaultOwner.isDestroyed()){
   win=defaultOwner;
   watchOwner();
   if(view&&!view.isDestroyed()){try{view.setParentWindow(win);}catch{}}
  }
 };
 const ownerEvents=['resize','move','hide','minimize','close','closed'];
 const watchOwner=()=>{if(win&&!win.isDestroyed())ownerEvents.forEach(event=>win.on(event,dismiss));};
 const unwatchOwner=()=>{if(win&&!win.isDestroyed())ownerEvents.forEach(event=>{try{win.removeListener(event,dismiss);}catch{}});};
 watchOwner();
 electron.ipcMain.handle('surface-menu:action',(event,p={})=>{
  if(!p||typeof p!=='object'||closed||event.sender!==view?.webContents||event.senderFrame!==view.webContents.mainFrame||event.senderFrame.url!==url)return {ok:false};
  if(p.action==='hidden'&&closing?.id===p.id){hidden();return {ok:true};}
  if(!pending||p.id!==pending.id)return {ok:false};
  if(p.action==='tip'&&(pending.models||pending.apps)){
   tips||=require('./tip-window.cjs').createTipWindow({electron,win:view,theme,offscreen});
   return tips.call(p.payload,{fromMenu:pending.attachment?.kind==='topbar'});
  }
  if(p.action==='painted'){
   return {ok:p.revision===pending.revision&&pending.layoutRevision===p.revision&&firstFrame.painted(view,p.id,p.revision)};
  }
  if(p.action==='size'&&p.revision===pending.revision&&Number.isFinite(p.width)&&Number.isFinite(p.height)&&p.width>0&&p.width<=800&&p.height>0&&p.height<=800){
   layout(p.width,p.height,p.blur===true);
  }
  else if(p.action==='choose'&&pending.items.some(item=>item.id===p.value))finish(p.payload!==undefined?{id:p.value,payload:p.payload}:p.value);
  else if(p.action==='toggle'&&pending.onToggle&&pending.items.some(item=>item.id===p.value)){
   const asked=pending;
   void Promise.resolve(asked.onToggle(p.value)).then(apps=>{if(pending===asked&&apps){asked.apps=apps;paint();}}).catch(()=>{});
  }
  else if(p.action==='dismiss'){
   const origin=!pending.passive&&!displayDebug&&alive(view)&&view.isFocused()&&alive(win)&&win.isVisible()&&pending.origin;
   finish();
   // Only an explicit dismissal from the focused menu returns the keyboard;
   // closing on blur must leave the user's new window alone.
   if(origin&&alive(win)&&!origin.isDestroyed()){win.focus();origin.focus();}
  }
  else if(p.action==='leave'&&pending.passive){if(!pending.trackAccountPointer)finish();}
  else return {ok:false};
  return {ok:true};
 });
 return {update({request_id,rows,account}){
  if(!pending||!request_id||pending.request_id!==request_id)return {ok:false,stale:true};
  if(account){if(JSON.stringify(account)===JSON.stringify(pending.account))return {ok:true,unchanged:true};pending.account=account;}
  else if(rows&&pending.rows){const updates=new Map(rows.map(row=>[row.id,row]));rows=pending.rows.filter(row=>updates.has(row.id)&&JSON.stringify(row)!==JSON.stringify(updates.get(row.id))).map(row=>updates.get(row.id));if(!rows.length)return {ok:true,unchanged:true};pending.rows=pending.rows.map(row=>updates.get(row.id)||row);}
  else return {ok:false,stale:true};
  paint(rows);return {ok:true};
 },dismiss(request_id,owner=defaultOwner){if(owner===win&&pending?.request_id===request_id)finish();return {ok:true};},
 dismissAccount(owner=defaultOwner,request_id){if(owner===win&&pending?.account&&(request_id===undefined||pending.request_id===request_id))finish();return {ok:true};},
 accountChanged(state){if(pending?.account&&!state?.signedIn)finish();},open({x,y,items,rows,apps,onToggle,account,usage,anchor,models,preview,previewColor,passive=false,request_id,attachment,owner=defaultOwner}){
  if(closed||owner.isDestroyed())return Promise.resolve(null);
  if(![x,y].every(Number.isFinite)||!Array.isArray(items)||(!items.length&&!account&&!usage)||items.length>(rows||apps||models?420:12))throw Error('菜单位置或内容无效');
  if(attachment&&(attachment.kind!=='topbar'||![attachment.width,attachment.maxHeight].every(Number.isFinite)||attachment.width<=0||attachment.width>800||attachment.maxHeight<0||attachment.maxHeight>800))throw Error('菜单附着范围无效');
  if(anchor&&(![anchor.x,anchor.y,anchor.width,anchor.height].every(Number.isFinite)||anchor.width<=0||anchor.height<=0))throw Error('顶栏按钮范围无效');
  if(owner!==win){
   dismiss();unwatchOwner();win=owner;watchOwner();
   if(view&&!view.isDestroyed())view.setParentWindow(win);
  }
  const reuse=!!pending&&presented&&!pending.attachment&&!attachment&&!pending.account&&!account&&pending.x===x&&pending.y===y;
  if(pending||presented||closing)finish(null,{immediate:!reuse,preserve:reuse});
  ensure();
  const others=new Set([win.webContents,...win.contentView.children.map(child=>child.webContents)]);
  const origin=[...others].find(wc=>wc&&!wc.isDestroyed()&&wc.isFocused?.())||win.webContents;
  const result=new Promise(resolve=>{pending={id:++sequence,revision:0,x,y,items,rows,apps,onToggle,account,usage,models,preview,previewColor,passive,origin,anchor:attachment&&!passive&&request_id?anchor:null,trackAccountPointer:!!(account&&anchor&&passive),request_id,attachment:attachment?{...attachment}:null,theme:publicAppearance(theme?.read()),resolve};});
  if(account)watchAccount(anchor);
  for(const contents of others){if(!contents||contents===view.webContents||contents.isDestroyed())continue;
   listen(contents,'before-mouse-event',(_event,input)=>{
    if(input.type==='mouseDown'){
     if(contents===win.webContents&&input.button!=='right'&&onTrigger(pending,input)){pending.triggerDown=true;return;}
     finish();
    }else if(input.type==='mouseUp'&&pending?.triggerDown&&!onTrigger(pending,input))finish();
   });
   listen(contents,'before-input-event',(_event,input)=>{if(input.key==='Escape')finish();});
  }
  paint();return result;
 },close(){if(closed)return;closed=true;stopTheme?.();finish(null,{immediate:true});tips?.close();tips=null;electron.ipcMain.removeHandler('surface-menu:action');unwatchOwner();if(view&&!view.isDestroyed())view.destroy();view=null;}};
}
module.exports={createSurfaceMenu};

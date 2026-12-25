// AI-NODE: topbar.window | 主窗口顶栏拖动 | export function installTitlebarDrag | topbar.window-drag, topbar.scale-drag, topbar.program-usage
// AI-CHAIN: ui.entry -> topbar.window | 区分空白区、导航按钮和原生窗口控件 | topbar | topbar.window-drag, topbar.program-usage
// Win32 normally consumes HTCAPTION before a pointer reaches this page.
// Only move the frame ourselves when a blank titlebar hit reached Chromium.
export function installTitlebarDrag(doc,api){
 const bar=doc.getElementById?.('status-anchor'),win=doc.defaultView;
 if(!bar||!win||typeof api.dragWindow!=='function')return ()=>{};
 const controller=new win.AbortController(),options={capture:true,signal:controller.signal};
 let pointer=null,token=0,origin,last,dragging=false;
 const blank=target=>target&&bar.contains(target)&&!target.closest(
  'button,a,input,select,textarea,[contenteditable],[role=button],[role=menu],[data-no-drag],.window-controls,#system-slot,#account-status,[popover]');
 function cancel(e){
  if(pointer===null||e?.pointerId!=null&&pointer!==e.pointerId)return;
  const id=pointer;pointer=null;
  if(bar.hasPointerCapture?.(id))bar.releasePointerCapture(id);
  if(dragging){
   const view=doc.body.dataset.view;
   const notify=result=>doc.dispatchEvent(new win.CustomEvent('aieyra:ui-outcome',{detail:{kind:'drag',result,view}}));
   void api.dragWindow({phase:'end',token}).then(result=>notify(result?.result||'unknown'),()=>notify('unknown'));
  }
  dragging=false;
 }
 function move(e){
  if(e.pointerId!==pointer)return;
  if(!(e.buttons&1))return cancel(e);
  const dx=e.screenX-origin.x,dy=e.screenY-origin.y;
  if(!dragging&&Math.hypot(dx,dy)<4)return;
  if(last?.x===dx&&last?.y===dy)return;
  const phase=dragging?'move':'begin';
  dragging=true;last={x:dx,y:dy};
  const issued=token;
  void api.dragWindow({phase,token,dx,dy,origin}).then(r=>{
   if(!r?.ok&&issued===token)cancel();
  }).catch(()=>{if(issued===token)cancel();});
 }
 bar.addEventListener('pointerdown',e=>{
  if(!e.isTrusted||!e.isPrimary||e.button!==0||!blank(e.target)||doc.querySelector('dialog:modal'))return;
  cancel();token++;last=null;pointer=e.pointerId;
  origin={x:e.screenX,y:e.screenY};
  try{bar.setPointerCapture(pointer);}catch{/* Document listeners still catch an in-window release. */}
 },options);
 bar.addEventListener('dblclick',e=>{
  if(e.isTrusted&&e.button===0&&blank(e.target)&&!doc.querySelector('dialog:modal'))
   void api.toggleMaximize().catch(()=>{});
 },options);
 doc.addEventListener('pointermove',move,options);
 for(const type of ['pointerup','pointercancel','lostpointercapture'])doc.addEventListener(type,cancel,options);
 doc.addEventListener('visibilitychange',cancel,options);
 doc.addEventListener('keydown',e=>{if(e.key==='Escape')cancel();},options);
 // A focused editor or toolbar button blurs on this very press. Only
 // deactivating the window should cancel its outstanding drag.
 win.addEventListener('blur',cancel,{signal:controller.signal});
 win.addEventListener('pagehide',cancel,options);
 return ()=>{cancel();controller.abort();};
}

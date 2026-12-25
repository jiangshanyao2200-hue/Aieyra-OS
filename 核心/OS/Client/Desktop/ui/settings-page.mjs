// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: setupSettingsPage
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/settings-page.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {surfaceCovered} from './usage-surface.mjs';

import {workspaceBounds} from './workspace-slide.mjs';
// Main-window page and its native editor share one navigation lifecycle. The
// editor may move to another window; page changes only show or hide its view.
export function setupSettingsPage(api,navigation,{doc=document,onError=()=>{}}={}){
 const win=doc.defaultView,host=doc.getElementById('settings-surface'),entry=doc.getElementById('api-bubble');
 let closed=false,frame=0,leaveFrame=0,pending=false,signature='',descriptor=null,latest=null,sending=false,overlay=null,opening=0;
 // Coalesce actual viewport resizes while the native host applies a rectangle.
 async function send(payload){
  latest={key:'settings',...payload};if(sending)return;sending=true;
  try{while(latest&&!closed){const next=latest;latest=null;try{const r=await api.extensionSurface(next);if(r?.ok===false)throw Error(r.error);}catch(error){signature='';if(!closed)onError(error.message);}}}
  finally{sending=false;latest=null;}
 }
 function surface(){
  frame=0;if(closed)return;
  const visible=navigation.is('settings-view')&&!surfaceCovered(doc);
  if(!visible){
   if(signature!=='hidden'){signature='hidden';void send({visible:false});}
   return;
  }
  // Keep one stable native viewport. The editor reserves its scrolling area
  // using the real overlay geometry, without a second native resize.
  if(host.style.height!=='100%')host.style.height='100%';
  const r=workspaceBounds(host);
  const floating=overlay?.visible&&overlay.bounds;
  // Only reserve the footer for a bottom-docked overlay. The user can also
  // drag the Agent to the top or open it across the whole workspace.
  const atFoot=floating&&floating.y+floating.height>=r.y+r.height-2&&floating.height<r.height;
  const overlayClearance=atFoot?{bottom:Math.max(0,r.y+r.height-floating.y+8),
   left:floating.x-r.x,right:floating.x+floating.width-r.x}:{bottom:0};
  const payload={key:'settings',visible:visible&&r.width>0&&r.height>0,bounds:{x:r.x,y:r.y,width:r.width,height:r.height},overlayClearance};
  const key=JSON.stringify(payload);if(key===signature)return;signature=key;
  void send(payload);
 }
 const schedule=()=>{if(!frame&&!leaveFrame&&!pending&&!closed&&navigation.is('settings-view'))frame=win.requestAnimationFrame(surface);};
 const onOverlay=event=>{overlay=event.detail;schedule();};
 async function applySurface(payload){
  const result=await api.extensionSurface({key:'settings',...payload});
  if(result?.ok===false)throw Error(result.error);
  return result;
 }
 async function open({toggle=false}={}){
  navigation.request?.();const ticket=++opening;
  const result=await api.extensionOpen({key:'settings',placement:'attached',deferSurface:true,waitForLoad:'dom'});if(result?.ok===false)throw Error(result.error);
  if(closed||ticket!==opening)return;descriptor=result;
  if(result.placement==='detached'){if(navigation.is('settings-view'))navigation.resume();return;}
  if(navigation.is('settings-view')){
   if(toggle)navigation.resume();
   return;
  }
  win.cancelAnimationFrame(frame);frame=0;
  win.cancelAnimationFrame(leaveFrame);leaveFrame=0;
  pending=true;
  try{
   const getBounds=()=>{
    const left=parseFloat(doc.body.style.getPropertyValue('--workspace-inset'))||0;
    const y=parseFloat(win.getComputedStyle(doc.body).getPropertyValue('--titlebar-height'))||0;
    return {x:left,y,width:Math.max(1,win.innerWidth-left),height:Math.max(1,win.innerHeight-y)};
   };
   let bounds=getBounds();
   // Keep the current page interactive while the settings editor lays itself out.
   for(;;){
    const preparation=await applySurface({prepare:true,bounds});
    if(closed||ticket!==opening)return;
    if(preparation?.prepared===false){void send({visible:false});return;}
    const next=getBounds();
    if(next.x===bounds.x&&next.width===bounds.width&&next.height===bounds.height&&next.y===bounds.y)break;
    bounds=next;
   }
   if(closed||ticket!==opening)return;
   if(!surfaceCovered(doc))await applySurface({visible:true,bounds});
   if(closed||ticket!==opening){void send({visible:false});return;}
   pending=false;
   // The prepared native surface is already visible. Reconcile only after
   // layout settles, and only if the real inset or overlay changed.
   signature=JSON.stringify({key:'settings',visible:true,bounds,overlayClearance:{bottom:0}});
   navigation.open('settings-view','设置',{viewKey:'settings'});
   schedule();
  }catch(error){
   if(closed||ticket!==opening)return;
   void send({visible:false});
   throw error;
  }finally{if(ticket===opening)pending=false;}
 }
 const stop=api.onExtensionState?.(value=>{
  if(value.key!=='settings')return;descriptor=value;
  const detached=value.placement==='detached';
  entry.setAttribute('aria-expanded',String(value.visible===true&&!detached));
  entry.hidden=detached;
  if(entry.parentElement?.classList?.contains('nav-slot'))entry.parentElement.hidden=detached;
  if(detached&&navigation.is('settings-view'))navigation.resume();
 });
 function cancelPending(){
  opening++;
  if(pending){pending=false;signature='';void send({visible:false});}
 }
 function switched(){
  win.cancelAnimationFrame(frame);frame=0;
  win.cancelAnimationFrame(leaveFrame);leaveFrame=0;
  if(navigation.is('settings-view'))schedule();else surface();
 }
 doc.addEventListener('workspace-view-request',cancelPending);
 const resize=new ResizeObserver(schedule);resize.observe(host);
 doc.addEventListener('workspace-view-change',switched);doc.addEventListener('workspace-modal-change',schedule);doc.addEventListener('workspace-overlay-bounds',onOverlay);doc.defaultView.addEventListener('resize',schedule);
 return {open,get state(){return descriptor;},close(){cancelPending();closed=true;stop?.();resize.disconnect();win.cancelAnimationFrame(frame);win.cancelAnimationFrame(leaveFrame);doc.removeEventListener('workspace-view-request',cancelPending);doc.removeEventListener('workspace-view-change',switched);doc.removeEventListener('workspace-modal-change',schedule);doc.removeEventListener('workspace-overlay-bounds',onOverlay);win.removeEventListener('resize',schedule);}};
}

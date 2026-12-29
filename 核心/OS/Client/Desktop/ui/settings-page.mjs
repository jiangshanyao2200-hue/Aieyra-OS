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
// Reject collapsed, off-viewport, or sub-4px fractional-zoom slivers before they
// reach the native host; transient shrink/minimize frames must wait for real
// geometry instead of throwing out-of-window bounds errors (even at 0.5x-0.8x zoom).
export function visibleViewportBounds(bounds,win){
 if(!bounds||!['x','y','width','height'].every(k=>Number.isFinite(bounds[k]))||bounds.width<=0||bounds.height<=0)return null;
 const hasViewport=typeof win?.innerWidth==='number'||typeof win?.innerHeight==='number';
 if(!hasViewport){
  return bounds.width<4||bounds.height<4?null:{x:bounds.x,y:bounds.y,width:bounds.width,height:bounds.height};
 }
 const width=Number(win.innerWidth),height=Number(win.innerHeight);
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return null;
 const left=Math.max(0,bounds.x),top=Math.max(0,bounds.y);
 const right=Math.min(width,bounds.x+bounds.width),bottom=Math.min(height,bounds.y+bounds.height);
 if(right-left<4||bottom-top<4)return null;
 return {x:bounds.x,y:bounds.y,width:bounds.width,height:bounds.height};
}

// Main-window page and its native editor share one navigation lifecycle. The
// editor may move to another window; page changes only show or hide its view.
export function setupSettingsPage(api,navigation,{doc=document,onError=()=>{}}={}){
 const win=doc.defaultView,host=doc.getElementById('settings-surface'),entry=doc.getElementById('api-bubble');
 let closed=false,frame=0,leaveFrame=0,pending=false,signature='',descriptor=null,latest=null,sending=false,overlay=null,opening=0,viewportRevision=0,skippedRetries=0,retryTimer=0;
 const clearRetry=()=>{if(retryTimer){win.clearTimeout(retryTimer);retryTimer=0;}};
 // Coalesce actual viewport resizes while the native host applies a rectangle.
 async function send(payload){
  latest={key:'settings',...payload};if(sending)return;sending=true;
  try{
   while(latest&&!closed){
    const next=latest;latest=null;
    const revision=viewportRevision;
    try{
     const r=await api.extensionSurface(next);
     if(r?.ok===false)throw Error(r.error);
     if(r?.skipped&&next.visible&&!closed&&navigation.is('settings-view')){
      if(latest)continue;
      signature='';
      // A minimized or clipped owner waits for the next geometry change rather
      // than leaving the settings view hidden after restore.
      if(r.pendingBounds){if(revision!==viewportRevision)schedule();continue;}
      if(skippedRetries<5){
       skippedRetries++;
       clearRetry();
       retryTimer=win.setTimeout(()=>{retryTimer=0;if(!closed&&navigation.is('settings-view'))schedule();},40*skippedRetries);
      }
     }else if(!r?.skipped&&next.visible){
      skippedRetries=0;clearRetry();
     }
    }catch(error){signature='';if(!closed)onError(error.message);}
   }
  }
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
  const bounds=visibleViewportBounds(r,win);
  if(!bounds){
   if(signature!=='hidden'){signature='hidden';void send({visible:false});}
   return;
  }
  const floating=overlay?.visible&&overlay.bounds;
  // Only reserve the footer for a bottom-docked overlay. The user can also
  // drag the Agent to the top or open it across the whole workspace.
  const atFoot=floating&&floating.y+floating.height>=r.y+r.height-2&&floating.height<r.height;
  const overlayClearance=atFoot?{bottom:Math.max(0,r.y+r.height-floating.y+8),
   left:floating.x-r.x,right:floating.x+floating.width-r.x}:{bottom:0};
  const payload={key:'settings',visible:true,bounds,overlayClearance};
  const key=JSON.stringify(payload);if(key===signature)return;signature=key;
  void send(payload);
 }
 const schedule=()=>{if(!frame&&!leaveFrame&&!pending&&!closed&&navigation.is('settings-view'))frame=win.requestAnimationFrame(surface);};
 const remeasure=()=>{viewportRevision++;schedule();};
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
    const left=Math.max(0,parseFloat(doc.body.style.getPropertyValue('--workspace-inset'))||0);
    const y=Math.max(0,parseFloat(win.getComputedStyle(doc.body).getPropertyValue('--titlebar-height'))||0);
    return visibleViewportBounds({x:left,y,width:win.innerWidth-left,height:win.innerHeight-y},win);
   };
   let bounds=getBounds();
   if(!bounds){void send({visible:false});return;}
   // Keep the current page interactive while the settings editor lays itself out.
   for(let attempt=0;attempt<8;attempt++){
    const preparation=await applySurface({prepare:true,bounds});
    if(closed||ticket!==opening)return;
    if(preparation?.prepared===false){void send({visible:false});return;}
    const next=getBounds();
    if(!next){void send({visible:false});return;}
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
  opening++;skippedRetries=0;clearRetry();
  if(pending){pending=false;signature='';void send({visible:false});}
 }
 function switched(){
  win.cancelAnimationFrame(frame);frame=0;
  win.cancelAnimationFrame(leaveFrame);leaveFrame=0;
  skippedRetries=0;clearRetry();
  if(navigation.is('settings-view'))schedule();else surface();
 }
 doc.addEventListener('workspace-view-request',cancelPending);
 const resize=new ResizeObserver(remeasure);resize.observe(host);
 doc.addEventListener('visibilitychange',remeasure);
 doc.addEventListener('workspace-view-change',switched);doc.addEventListener('workspace-modal-change',schedule);doc.addEventListener('workspace-overlay-bounds',onOverlay);win.addEventListener('resize',remeasure);win.addEventListener('focus',remeasure);
 return {open,get state(){return descriptor;},close(){cancelPending();closed=true;stop?.();resize.disconnect();win.cancelAnimationFrame(frame);win.cancelAnimationFrame(leaveFrame);doc.removeEventListener('workspace-view-request',cancelPending);doc.removeEventListener('visibilitychange',remeasure);doc.removeEventListener('workspace-view-change',switched);doc.removeEventListener('workspace-modal-change',schedule);doc.removeEventListener('workspace-overlay-bounds',onOverlay);win.removeEventListener('resize',remeasure);win.removeEventListener('focus',remeasure);}};
}

// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: setupModulePage
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/module-page.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {surfaceCovered} from './usage-surface.mjs';

import {workspaceBounds} from './workspace-slide.mjs';
import {visibleViewportBounds} from './settings-page.mjs';
// A native page follows the same navigation rectangle as other OS pages.
export function setupModulePage(api,navigation,{key,title,entry,waitForLoad=true,doc=document,onError=()=>{}}){
 const host=doc.createElement('section');host.id=key+'-module-view';host.className='workspace-page module-content';doc.getElementById('view-content').append(host);navigation.register(host.id);
 let frame=0,signature='hidden',closed=false,latest=null,sending=false,opening=0,viewportRevision=0,skippedRetries=0,staleRetries=0,retryTimer=0,view;
 const win=doc.defaultView||globalThis;
 const clearRetry=()=>{if(retryTimer){win.clearTimeout(retryTimer);retryTimer=0;}};
 async function load(){
  // Keep detached windows detached; never force-dock an already standalone program window on accidental click.
  const state=await api.extensionState?.().catch(()=>null);
  const existing=state?.windows?.find(w=>w.key===key);
  const placement=existing?.placement==='detached'?'detached':'attached';
  const result=await api.extensionOpen({key,placement,deferSurface:true,waitForLoad});
  if(result?.ok===false)throw Error(result.error);
  return result;
 }
 async function submit(payload){
  latest=payload;if(sending)return;sending=true;
  try{
   while(latest){
    const next=latest;latest=null;
    if(next.visible&&(closed||!navigation.is(host.id)))continue;
    const ticket=opening,revision=viewportRevision,current=()=>!closed&&ticket===opening&&navigation.is(host.id);
    try{
     const result=await api.extensionSurface(next);
     if(result?.ok===false)throw Error(result.error);
     if(result?.skipped&&next.visible&&current()){
      if(latest)continue;
      signature='';
      // A clipped owner needs a new measurement, not a context sync every frame.
      // A restore may already have happened while this reply was in flight.
      if(result.pendingBounds){if(revision!==viewportRevision)schedule();continue;}
      // Context update may have raced ahead/behind extensionSurface; sync context and retry boundedly.
      if(skippedRetries<5){
       skippedRetries++;
       await api.extensionContext?.({page:key}).catch(()=>{});
       clearRetry();
       if(current())retryTimer=win.setTimeout(()=>{retryTimer=0;if(current())schedule();},40*skippedRetries);
      }
      continue;
     }
     if(result?.staleView&&next.view===view&&current()){
      if(staleRetries<3){
       staleRetries++;
       const fresh=await load();
       if(current()&&fresh.placement==='attached'){view=fresh.surfaceView;signature='';schedule();}
      }
      continue;
     }
     if(next.visible&&!result?.skipped&&!result?.staleView){skippedRetries=0;staleRetries=0;clearRetry();}
    }catch(e){if(latest===null)signature='';if(current())onError(e.message);}
   }
  }
  finally{sending=false;}
 }
 function layout(){
  frame=0;if(closed)return;
  if(!navigation.is(host.id)||surfaceCovered(doc)){
   if(signature!=='hidden'){signature='hidden';void submit({key,visible:false});}
   return;
  }
  const bounds=visibleViewportBounds(workspaceBounds(host),doc.defaultView);
  if(!bounds){signature='';return;}
  const next=JSON.stringify([view,bounds]);
  if(next===signature)return;signature=next;void submit({key,visible:true,bounds,view});
 }
 const schedule=()=>{if(!frame&&!closed&&navigation.is(host.id))frame=requestAnimationFrame(layout);};
 // Hiding is immediate, including when the renderer is background-throttled.
 const invalidate=()=>{opening++;skippedRetries=0;staleRetries=0;clearRetry();entry?.removeAttribute('aria-busy');};
 const changed=()=>{cancelAnimationFrame(frame);clearRetry();skippedRetries=0;staleRetries=0;layout();};
 const remeasure=()=>{viewportRevision++;schedule();};
 doc.addEventListener('visibilitychange',remeasure);
 doc.defaultView?.addEventListener('resize',remeasure);
 doc.defaultView?.addEventListener('focus',remeasure);
 const resize=new ResizeObserver(remeasure);resize.observe(host);doc.addEventListener('workspace-view-request',invalidate);doc.addEventListener('workspace-view-change',changed);doc.addEventListener('workspace-modal-change',changed);
 return {async open(){
  if(closed)return;
  navigation.request();
  const ticket=opening;
  if(!navigation.is(host.id))entry?.setAttribute('aria-busy','true');
  try{
   const result=await load();
   if(closed||ticket!==opening)return;
   view=result.surfaceView;
   if(result.placement!=='detached'){
    // Tell host the target page before opening so extensionSurface never hits contextPage mismatch.
    await api.extensionContext?.({page:key}).catch(()=>{});
    if(closed||ticket!==opening)return;
    navigation.open(host.id,title);
    layout();
   }
  }catch(error){if(!closed&&ticket===opening)throw error;}
  finally{if(ticket===opening)entry?.removeAttribute('aria-busy');}
 },close(){
  closed=true;invalidate();resize.disconnect();doc.removeEventListener('workspace-view-request',invalidate);
  doc.removeEventListener('visibilitychange',remeasure);
  doc.defaultView?.removeEventListener('resize',remeasure);
  doc.defaultView?.removeEventListener('focus',remeasure);
  doc.removeEventListener('workspace-view-change',changed);doc.removeEventListener('workspace-modal-change',changed);
  cancelAnimationFrame(frame);void submit({key,visible:false});
 }};
}

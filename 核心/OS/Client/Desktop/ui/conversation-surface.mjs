// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: setupConversationSurface
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/conversation-surface.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {surfaceCovered} from './usage-surface.mjs';

import {workspaceBounds} from './workspace-slide.mjs';
import {visibleViewportBounds} from './settings-page.mjs';
// Native conversation views share the ordinary page rectangle. The contacts
// sidebar owns session discovery; this host has no avatar rail or polling loop.
export function setupConversationSurface(api,navigation,{doc=document,title=()=> '智能体',onError=()=>{}}={}){
 const host=doc.getElementById('conversation-surface'),win=doc.defaultView;
 const waiting=new Map();let current='',closed=false,frame=0,sending=false,signature='',label='',viewportRevision=0,skippedRetries=0,retryTimer=0;
 const clearRetry=()=>{if(retryTimer){win.clearTimeout(retryTimer);retryTimer=0;}};
 const check=value=>{if(value?.ok===false)throw Error(value.error||'会话视图不可用');return value;};
 async function send(payload){
  waiting.set(payload.key,payload);if(sending)return;sending=true;
  try{
   while(waiting.size){
    const [key,next]=waiting.entries().next().value;waiting.delete(key);
    const revision=viewportRevision;
    try{
     const result=check(await api.extensionSurface(next));
     if(result?.skipped&&next.visible&&!closed&&next.key==='conversation:'+current&&navigation.is('conversation-view')){
      if(!waiting.has(next.key))signature='';
      // Re-measure if viewport changed during pendingBounds, or retry boundedly
      // if host contextPage had not yet caught up with extensionContext IPC.
      if(result.pendingBounds){
       if(revision!==viewportRevision)schedule();
      }else if(skippedRetries<5){
       skippedRetries++;
       api.extensionContext?.({page:next.key});
       clearRetry();
       retryTimer=win.setTimeout(()=>{retryTimer=0;if(!closed&&current&&navigation.is('conversation-view'))schedule();},40*skippedRetries);
      }
     }else if(!result?.skipped&&next.visible){
      skippedRetries=0;clearRetry();
     }
    }catch(e){signature='';if(!closed)onError(e.message);}
   }
  }
  finally{sending=false;}
 }
 function layout(){
  frame=0;if(closed||!current)return;
  const wantsVisible=!doc.hidden&&!surfaceCovered(doc)&&navigation.is('conversation-view');
  if(!wantsVisible){
   const next='hidden:'+current;
   if(next!==signature){signature=next;void send({key:'conversation:'+current,visible:false});}
   return;
  }
  // A transient theme transform on the incoming page must not be baked
  // into a native rectangle. The OS bar owns the only top inset.
  const r=workspaceBounds(host);
  const bar=doc.getElementById('status-anchor')?.getBoundingClientRect().bottom;
  if(Number.isFinite(bar)&&bar>0){r.y=bar;r.height=win.innerHeight-bar;}
  const bounds=visibleViewportBounds(r,win);
  if(!bounds){
   signature='';return;
  }
  const payload={key:'conversation:'+current,visible:true,bounds};
  const next=JSON.stringify(payload);if(next===signature)return;signature=next;void send(payload);
 }
 const schedule=()=>{if(current&&!closed&&!frame)frame=win.requestAnimationFrame(layout);};
 const remeasure=()=>{viewportRevision++;schedule();};
 const stopNav=api.onNavigate?.(({page})=>{
  if(closed||!page?.startsWith('conversation:'))return;
  const id=page.slice(13);if(current&&current!==id)void send({key:'conversation:'+current,visible:false});
  current=id;skippedRetries=0;clearRetry();doc.body.dataset.conversationId=id;label=title(id);navigation.open('conversation-view',label,{viewKey:'conversation:'+id});signature='';schedule();
 });
 const stopState=api.onExtensionState?.(row=>{
  if(row.kind==='conversation'&&row.agent_id===current&&row.placement==='detached'&&navigation.is('conversation-view')){
   if(!navigation.dismissSession?.())navigation.home();
  }
 });
 const resize=new win.ResizeObserver(remeasure);resize.observe(host);
 for(const event of ['workspace-view-change','workspace-modal-change'])doc.addEventListener(event,schedule);
 doc.addEventListener('visibilitychange',remeasure);
 win.addEventListener('resize',remeasure);
 win.addEventListener('focus',remeasure);
 return {refresh(){
  if(!current||closed||!navigation.is('conversation-view'))return;
  const next=title(current);
  if(next!==label){label=next;navigation.title(next);}
  // A roster sample cannot change bounds. Resize, navigation, visibility
  // and modal events own layout. Retry a failed native attach on refresh.
  if(!signature)schedule();
 },close(){
  if(closed)return;closed=true;clearRetry();win.cancelAnimationFrame(frame);resize.disconnect();stopNav?.();stopState?.();
  for(const event of ['workspace-view-change','workspace-modal-change'])doc.removeEventListener(event,schedule);
  doc.removeEventListener('visibilitychange',remeasure);
  win.removeEventListener('resize',remeasure);
  win.removeEventListener('focus',remeasure);
  waiting.clear();
  if(current)void send({key:'conversation:'+current,visible:false});
 }};
}

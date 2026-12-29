'use strict';
// Serialized into the existing isolated frame. No page scripts or user
// supplied selectors are executed. Input coordinates are relative to a
// named, visible element which has already been issued in this revision.
function targetPoint(a){
 const el=globalThis.__aieyraValidate(Number(a.element_id),a.revision);
 const reason=globalThis.__aieyraHandoff?.(el);
 if(reason)throw Error('handoff_required:'+reason);
 const sensitiveRe=/(?:^|[_-])(token|secret|credential|api[_-]?key|otp|password)(?:$|[_-])/i;
 const privateField=e=>e?.matches?.('input[type=password],input[type=file],[autocomplete*=password],[autocomplete=one-time-code],[autocomplete^="cc-"]')||
  sensitiveRe.test(String(e?.name||''))||sensitiveRe.test(String(e?.id||''));
 if(privateField(el)||privateField(el.control))throw Error('Sensitive field needs user control');
 const link=e=>!!e?.closest?.('a[href],area[href],[role=link]');
 if(a.drag&&link(el))throw Error('unsafe_drag: a link can navigate. Choose a drag handle and a non-link destination.');
 let b,x,y;
 const measure=()=>{
  b=el.getBoundingClientRect();
  x=b.left+(a.x??b.width/2);y=b.top+(a.y??b.height/2);
  return b.width>0&&b.height>0&&x>=b.left&&y>=b.top&&x<b.right&&y<b.bottom&&
   x>=0&&y>=0&&x<innerWidth&&y<innerHeight&&globalThis.__aieyraHit(el,x,y);
 };
 if(!measure()&&a.reveal){
  if(a.x!==undefined&&(a.x>=b.width||a.y>=b.height))throw Error('Point outside element bounds. Use inspect for its size.');
  // Sticky headers can obscure a nearest-edge scroll. Align the element
  // centrally and validate the original handle again before sending input.
  el.scrollIntoView({block:'center',inline:'center',behavior:'instant'});
  globalThis.__aieyraValidate(Number(a.element_id),a.revision);
 }
 if(!measure())throw Error('Target not visible or obscured. Inspect the element and viewport. Never click through an overlay.');
 if(a.drag){
  let hit=document.elementFromPoint(x,y);
  while(hit){
   if(link(hit))throw Error('unsafe_drag: a link is under the pointer');
   const inner=hit.shadowRoot?.elementFromPoint(x,y);
   if(!inner||inner===hit)break;
   hit=inner;
  }
 }
 if(a.crop){
  const roots=[el];
  for(let i=0;i<roots.length;i++){
   const root=roots[i];
   if(privateField(root))throw Error('Protected content in region');
   if(root.shadowRoot)roots.push(root.shadowRoot);
   for(const child of root.querySelectorAll?.('*')||[]){
    if(privateField(child))throw Error('Protected content in region');
    if(child.shadowRoot)roots.push(child.shadowRoot);
   }
  }
  const left=Math.max(0,Math.floor(b.left)),top=Math.max(0,Math.floor(b.top));
  return {x:left,y:top,width:Math.min(innerWidth,Math.ceil(b.right))-left,height:Math.min(innerHeight,Math.ceil(b.bottom))-top};
 }
 if(a.type){
  if(el.readOnly||!el.matches('input:not([type]),input[type=text],input[type=search],input[type=email],input[type=url],input[type=tel],textarea')&&!el.isContentEditable)
   throw Error('Expected editable text');
  el.focus({preventScroll:true});
  if(el.getRootNode().activeElement!==el)throw Error('Target lost focus');
  if(a.start!==undefined){
   if(!['text','search','url','tel','textarea'].includes(el.type)||a.end>el.value.length)throw Error('Invalid selection');
   el.setSelectionRange(a.start,a.end);
  }
 }
 return {x,y};
}
function keyTarget(){
 let e=document.activeElement;
 while(e?.shadowRoot?.activeElement)e=e.shadowRoot.activeElement;
 const reason=globalThis.__aieyraHandoff?.(e);
 if(reason)throw Error('handoff_required:'+reason);
 const keySensRe=/(?:token|credential|secret|password|otp|api[_-]?key)/i;
 if(e?.matches('input[type=password],input[type=file],[autocomplete*=password],[autocomplete=one-time-code],[autocomplete^="cc-"]')||
    keySensRe.test(String(e?.name||''))||keySensRe.test(String(e?.id||'')))throw Error('Sensitive field needs user control');
 window.focus();
 return true;
}
function safeKey(spec){
 const ctrl=!!(spec.modifiers&2);
 if(spec.modifiers&5||ctrl&&!/^(a|z|y|ArrowLeft|ArrowRight|Backspace|Delete|Home|End)$/i.test(spec.key))throw Error('Use page editing keys only');
 return spec;
}
// The visual cursor and the page get the very same deterministic samples.
// Ease in and out, keep a straight line while dragging and always end exactly
// at the verified destination. Do not delay the event loop for long distances.
function trajectory(start,end,drag=false){
 const dx=end.x-start.x,dy=end.y-start.y,d=Math.hypot(dx,dy);
 const n=d<1?1:Math.max(drag?6:4,Math.min(drag?18:12,Math.ceil(d/(drag?19:48))));
 const bend=drag||!d?0:Math.min(18,d*.07)/d;
 return Array.from({length:n},(_,i)=>{
  if(i===n-1)return {...end};
  const f=(i+1)/n,t=f*f*(3-2*f),k=4*t*(1-t)*bend;
  return {x:start.x+dx*t-dy*k,y:start.y+dy*t+dx*k};
 });
}
async function pointer(action,source,dest,{send,guard,delay,release,verify,start=source,prepareDrop}){
 if(action==='drag'&&(!dest||Math.hypot(dest.x-source.x,dest.y-source.y)<6))
  throw Error('unsafe_drag: select distinct endpoints at least 6 CSS pixels apart');
 const mouse=(type,p,extra={})=>{guard();return send({type,x:p.x,y:p.y,...extra});};
 let held=false,last=source;
 const press=async count=>{held=true;await mouse('mousePressed',source,{button:'left',buttons:1,clickCount:count});};
 const up=async count=>{await mouse('mouseReleased',last,{button:'left',buttons:0,clickCount:count});held=false;};
 try{
  const approach=trajectory(start,source);
  for(let i=0;i<approach.length;i++){
   if(i)await delay(13);
   await mouse('mouseMoved',approach[i],{buttons:0});
  }
  if(action==='hover')return;
  // A hover can open a menu over the intended target. Recheck after moving.
  await verify();
  if(action==='drag'){
   await press(1);
   for(const p of trajectory(source,dest,true)){
    await delay(13);last=p;await mouse('mouseMoved',last,{button:'left',buttons:1});
   }
   if(prepareDrop){guard();await prepareDrop();}
   await up(1);return;
  }
  await press(1);await delay(32);await up(1);
  if(action==='double_click'){
   await delay(48);await verify();await press(2);await delay(32);await up(2);
  }
 }finally{
  // The host owns cleanup. Never dispatch a second click to recover a failure.
  if(held)await release();
 }
}
function preventDragClick(p){
 // A same-element release can synthesize click even after a long drag.
 // Scope cancellation to this exact release. Any new press disarms it.
 const clear=()=>{
  clearTimeout(timer);
  window.removeEventListener('click',block,true);
  window.removeEventListener('pointerdown',clear,true);
 };
 const block=event=>{
  if(!event.isTrusted||event.button!==0||Math.hypot(event.clientX-p.x,event.clientY-p.y)>2)return;
  clear();event.preventDefault();event.stopImmediatePropagation();
 };
 const timer=setTimeout(clear,240);
 window.addEventListener('pointerdown',clear,true);
 window.addEventListener('click',block,true);
 return true;
}
// Wait for paint, without a fixed per-action sleep. A hidden renderer may
// throttle animation frames. In that case explicitly report the timeout.
function afterInput(id){
 return new Promise(resolve=>{
  let done=false;
  const finish=painted=>{
   if(done)return;done=true;clearTimeout(timer);
   const el=id==null?null:globalThis.__aieyraElements?.[Number(id)];
   let focus=document.activeElement;while(focus?.shadowRoot?.activeElement)focus=focus.shadowRoot.activeElement;
   const state={painted,focus:focus?.localName,scroll_x:scrollX,scroll_y:scrollY};
   if(el?.isConnected){
    state.focused=el===focus;
    if(el.matches('input[type=checkbox],input[type=radio]'))state.checked=el.checked;
    if(el.hasAttribute('aria-expanded'))state.expanded=el.getAttribute('aria-expanded');
    if(el.scrollHeight>el.clientHeight)state.scroll_top=el.scrollTop;
    if(el.matches('input,textarea,select,[contenteditable]')&&!el.matches('[type=password],[type=file],[autocomplete*=password],[autocomplete=one-time-code],[autocomplete^="cc-"]')){
     if(el.multiple)state.selected_count=el.selectedOptions?.length;
     else state.length=String(el.value??el.innerText??'').length;
    }
   }
   const note=document.querySelector('[role=status],output,[role=alert]');
   if(note?.getClientRects().length)state.message=note.innerText?.trim().slice(0,240);
   resolve(state);
  };
  const timer=setTimeout(()=>finish(false),120);
  requestAnimationFrame(()=>requestAnimationFrame(()=>finish(true)));
 });
}
// Incremental scroll, one display tick at a time. Cancelled requests never
// schedule a future move in the renderer, and integer rounding cannot drift.
function scrollSteps(x,y,reduced){
 const count=reduced?1:Math.min(10,Math.max(1,Math.ceil(Math.hypot(x,y)/60)));
 let px=0,py=0;
 return Array.from({length:count},(_,i)=>{
  const t=(i+1)/count,f=t*t*(3-2*t);
  const nx=Math.round(x*f),ny=Math.round(y*f);
  const move=[nx-px,ny-py];px=nx;py=ny;
  return move;
 });
}
function scrollFrame({id,revision,left,top,origin}){
 const e=id===undefined?window:globalThis.__aieyraValidate(Number(id),revision);
 // Use one origin for the entire gesture. Chromium snaps each scroll to
 // device pixels, so adding individual rounded deltas causes cumulative drift.
 const base=origin||(id===undefined?{x:scrollX,y:scrollY}:{x:e.scrollLeft,y:e.scrollTop});
 e.scrollTo({left:base.x+left,top:base.y+top,behavior:'instant'});
 return new Promise(resolve=>{
  const timer=setTimeout(()=>resolve(false),250);
  requestAnimationFrame(()=>{clearTimeout(timer);resolve(base);});
 });
}
function mayLeave(){
 // Navigation guards never accept a site's confirmation on the user's behalf.
 return !globalThis.__aieyraEdited&&![...document.querySelectorAll('input,textarea,select')].some(e=>
  e.type==='file'?e.files.length:e.tagName==='SELECT'?[...e.options].some(o=>o.selected!==o.defaultSelected&&(o.defaultSelected||e.multiple||e.selectedIndex>0)):
  /^(checkbox|radio)$/.test(e.type)?e.checked!==e.defaultChecked:e.type!=='hidden'&&e.value!==e.defaultValue);
}
module.exports={targetPoint,keyTarget,safeKey,pointer,trajectory,afterInput,mayLeave,scrollSteps,scrollFrame,preventDragClick};

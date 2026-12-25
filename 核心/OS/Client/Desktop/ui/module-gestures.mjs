// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: setupModuleGestures
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/module-gestures.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Use the rendered artwork once per drag. Only an inert image crosses to the
// transparent preview. Never send markup, file paths, or a remote avatar URL.
export function moduleDragArt(tab,doc){
 const win=doc.defaultView;
 const photo=tab.dataset.agentFace==='true'&&tab.querySelector?.('.dock-agent img.role-face');
 if(photo?.naturalWidth&&photo.naturalHeight){
  try{
   const canvas=doc.createElement('canvas'),edge=Math.min(photo.naturalWidth,photo.naturalHeight);
   canvas.width=canvas.height=128;
   canvas.getContext('2d').drawImage(photo,(photo.naturalWidth-edge)/2,(photo.naturalHeight-edge)/2,edge,edge,0,0,128,128);
   return {art:canvas.toDataURL('image/png'),size:photo.getBoundingClientRect().width};
  }catch{} // Restricted media falls back to this program's own glyph.
 }
 const svg=tab.querySelector?.(':scope > svg');
 if(!svg)return {};
 const style=win.getComputedStyle(svg),image=svg.cloneNode(true);
 image.setAttribute('xmlns','http://www.w3.org/2000/svg');
 image.setAttribute('width','128');image.setAttribute('height','128');
 for(const key of ['color','stroke','stroke-width','stroke-linecap','stroke-linejoin','fill']){
  const value=style.getPropertyValue(key);
  if(value)image.setAttribute(key,value);
 }
 return {art:'data:image/svg+xml;base64,'+win.btoa(String.fromCharCode(...new TextEncoder().encode(image.outerHTML))),size:svg.getBoundingClientRect().width};
}

// Progress is relative to the stable dock edges. Along-bar reordering never
// reaches the detach state. In particular, no width depends on the title.
export function moduleDragDistance(x,y,{left,right,top,bottom}){
 const distance=Math.max(0,(top-y)/24,(y-bottom)/32,(left-x)/24,(x-right)/48);
 return {progress:Math.min(1,distance),out:distance>=1};
}

export const reorderOnly=id=>id==='home'||id==='operations';

// Resolve against the slots at pickup. Moving to either neighbor's center
// means taking that slot, even while its icon is animating out of the way.
export function placedOrder(original,slots,id,x){
 const from=slots.findIndex(slot=>slot.id===id);
 if(from<0)return original;
 let to=from;
 for(let i=0;i<slots.length;i++){
  if(Math.abs(slots[i].center-x)<Math.abs(slots[to].center-x))to=i;
 }
 if(from===to)return original;
 const visible=slots.map(slot=>slot.id);
 visible.splice(from,1);visible.splice(to,0,id);
 return mergeModuleOrder(original,visible);
}

// Only rendered, movable slots can be reordered. The host also owns menu
// entries and hidden programs, and requires a complete permutation.
export function mergeModuleOrder(catalog,visible){
 const keys=new Set(visible);
 if(!Array.isArray(catalog)||
    keys.size!==visible.length||new Set(catalog).size!==catalog.length||visible.some(id=>!catalog.includes(id))){
  throw Error('顶栏程序已变化，请重新拖动。');
 }
 let index=0;
 return catalog.map(id=>keys.has(id)?visible[index++]:id);
}

// Pointer capture keeps a press attached to its entry during hover expansion.
// Movement starts a drag immediately; release is the sole commit point.
export function setupModuleGestures({entries,fixed=[],detach,save,preview,onError=()=>{},doc=document,delay=320}){
 const sources=[...entries,...fixed],win=doc.defaultView,ids=entries.map(([id])=>id),tabs=new Map(sources);
 const hosts=new Map(entries.map(([id,tab])=>[id,['browser','settings'].includes(id)?tab.parentElement||tab:tab]));
 const raf=fn=>win.requestAnimationFrame?win.requestAnimationFrame(fn):setTimeout(fn,16),caf=id=>win.cancelAnimationFrame?win.cancelAnimationFrame(id):clearTimeout(id);
 let order=[...ids],gesture=null,timer=null,frame=0,suppressClick=null,closed=false,serial=0;const animations=new Map();
 function paint(animate=false){
  const before=animate?new Map([...hosts].map(([id,n])=>[id,n.getBoundingClientRect?.().left])):null;
  // Preserve the current visual origin, then measure the new layout without
  // composing a previous FLIP translation into the next animation.
  if(before){for(const a of animations.values())a.cancel();animations.clear();}
  for(const [id,host]of hosts)if(host?.style)host.style.order=String(order.indexOf(id)+1);
  if(!before||win.matchMedia?.('(prefers-reduced-motion: reduce)').matches||doc.body.classList.contains('reduce-motion'))return;
  for(const [id,host]of hosts){const dx=before.get(id)-host.getBoundingClientRect?.().left;if(!Number.isFinite(dx)||Math.abs(dx)<1||!host.animate)continue;animations.get(id)?.cancel();const a=host.animate([{transform:`translateX(${dx}px)`},{transform:'translateX(0)'}],{duration:160,easing:'cubic-bezier(.2,.8,.2,1)'});animations.set(id,a);a.onfinish=()=>{if(animations.get(id)===a)animations.delete(id);};}
 }
 function layoutRect(id){
  const rect=tabs.get(id).getBoundingClientRect(),host=hosts.get(id);
  if(!animations.has(id)||!win.DOMMatrixReadOnly||!win.getComputedStyle)return rect;
  const matrix=new win.DOMMatrixReadOnly(win.getComputedStyle(host).transform);
  return {left:rect.left-matrix.m41,right:(rect.right??rect.left+rect.width)-matrix.m41,top:rect.top-matrix.m42,bottom:rect.bottom-matrix.m42,width:rect.width,height:rect.height};
 }
 function accept(value){if(gesture||!Array.isArray(value))return;order=[...new Set([...value,...ids].filter(id=>ids.includes(id)))];paint();}
 function feedback(g,action){
  if(typeof preview!=='function')return;
  const payload={action,id:g.token,module:g.id,x:g.screenX,y:g.screenY,out:g.out,progress:g.progress||0};
  if(action==='end')payload.drop=g.dropped===true;
  if(action==='begin'){
   if(reorderOnly(g.id))payload.reorderOnly=true;
   try{Object.assign(payload,moduleDragArt(g.tab,doc));}catch{}
   payload.reduced=!!win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches||doc.body.classList.contains('reduce-motion');
  }
  void Promise.resolve(preview(payload)).catch(()=>{});
 }
 function start(g){if(g.armed)return;g.armed=true;clearTimeout(timer);g.tab.classList.add('module-dragging');doc.body.classList.add('module-dragging');g.tab.setAttribute('aria-grabbed','true');feedback(g,'begin');}
 function cleanup(commit=false){
  clearTimeout(timer);timer=null;if(frame)caf(frame);frame=0;const g=gesture;gesture=null;if(!g)return;
  if(g.armed){g.dropped=commit&&g.out;feedback(g,'end');}
  // Escape may arrive long before the physical release. Only that press's
  // trailing click is consumed. A new press and keyboard activation stay live.
  suppressClick=g.tab;
  g.tab.classList.remove('module-dragging','module-drag-out');doc.body.classList.remove('module-dragging');
  if(g.armed||g.moved){
   if(g.description!=null)g.tab.setAttribute('aria-description',g.description);
   else g.tab.removeAttribute?.('aria-description');
  }
  g.tab.removeAttribute?.('aria-grabbed');
  try{g.tab.releasePointerCapture(g.pointer);}catch{}
  if(!commit){
   if(g.left!=null){const dock=doc.getElementById?.('desktop-dock');if(dock)dock.scrollLeft=g.left;}
   order=g.original;paint(true);
  }
 }
 const shown=id=>{
  const tab=tabs.get(id),host=hosts.get(id)||tab;
  return !tab.hidden&&!host.hidden&&!['data-unpinned','data-domain-child','data-dock-overflow'].some(key=>host.hasAttribute?.(key));
 };
 function queue(g){
  if(!frame)frame=raf(()=>{frame=0;if(gesture===g)update(g);});
 }
 function update(g,releasing=false){
  // Keep fixed controls out of the permutation, but crossing the hamburger
  // on the way to the first slot must not detach a program.
  const movable=hosts.has(g.id),local=reorderOnly(g.id);
  const dock=doc.getElementById?.('desktop-dock');
  const visible=g.original.filter(shown);
  if(!shown(g.id)||g.visible&&visible.join()!==g.visible){cleanup();return;}
  if(!g.slots){
   const slots=visible.map(id=>({id,rect:layoutRect(id)})).filter(({rect})=>rect.width>0&&rect.bottom>rect.top);
   const rects=[...slots.map(s=>s.rect),...fixed.filter(([id])=>shown(id)).map(([id])=>layoutRect(id))];
   if(!rects.length||movable&&!slots.some(slot=>slot.id===g.id)){cleanup();return;}
   g.visible=visible.join();
   g.left=dock?.scrollLeft||0;
   g.slots=slots.map(({id,rect})=>({id,center:rect.left+rect.width/2}));
   g.bounds={left:Math.min(...rects.map(r=>r.left)),right:Math.max(...rects.map(r=>r.right??r.left+r.width)),
    top:Math.min(...rects.map(r=>r.top)),bottom:Math.max(...rects.map(r=>r.bottom))};
  }
  const {out,progress}=moduleDragDistance(g.x,g.y,g.bounds);
  g.cancelOutside=local&&out;
  g.out=!local&&out;g.progress=local?0:progress;
  g.tab.classList.toggle('module-drag-out',g.out);
  g.tab.setAttribute('aria-description',local?'沿顶栏拖动换位，移出或 Esc 取消':g.out?'松开以独立打开，Esc 取消':'拖离顶栏可独立打开');
  if(movable&&!out&&save){
   if(!releasing&&g.moved&&dock?.scrollWidth>dock?.clientWidth){
    const bounds=dock.getBoundingClientRect();
    const menu=doc.getElementById('dock-sessions')?.getBoundingClientRect();
    const left=menu?.width?menu.right+4:bounds.left;
    // Leave even a compact edge icon’s centre available for a deliberate drop.
    const edge=Math.min(12,Math.max(0,(bounds.right-left)/4));
    const delta=g.x<left+edge?-1:g.x>bounds.right-edge?1:0;
    if(delta){
     const old=dock.scrollLeft;
     dock.scrollLeft=Math.max(0,Math.min(dock.scrollWidth-dock.clientWidth,old+delta*6));
     if(old!==dock.scrollLeft)queue(g);
    }
   }
   const x=g.x+(dock?.scrollLeft||0)-g.left;
   const next=placedOrder(g.original,g.slots,g.id,x);
   if(next.join()!==order.join()){order=next;paint(true);}
  }
  feedback(g,'move');
 }
 // A native titlebar or a child view may take the release. Re-entering
 // without the primary button cancels the preview, never commits a drop.
 const ownsTarget=(g,e)=>!e.target||e.target===g.tab||g.tab.contains?.(e.target);
 function move(e){const g=gesture;if(!g||g.pointer!==e.pointerId)return;
  if(!ownsTarget(g,e)||e.buttons!==undefined&&(e.buttons&1)===0){cleanup();return;}
  Object.assign(g,{x:e.clientX,y:e.clientY,screenX:e.screenX,screenY:e.screenY});
  if(Math.hypot(g.x-g.startX,g.y-g.startY)>6){g.moved=true;if(!g.armed)start(g);}
  if(!g.armed)return;e.preventDefault();queue(g);
 }
 function up(e){const g=gesture;if(!g||g.pointer!==e.pointerId)return;
  if(!ownsTarget(g,e)){cleanup();return;}
  if(!g.armed||!g.moved&&Math.hypot(e.clientX-g.startX,e.clientY-g.startY)<=6){cleanup();suppressClick=null;return;}
  Object.assign(g,{x:e.clientX,y:e.clientY,screenX:e.screenX,screenY:e.screenY});
  update(g,true);if(gesture!==g)return;
  const out=g.out,next=[...order];cleanup(!g.cancelOutside);e.preventDefault();e.stopPropagation();
  if(g.cancelOutside)return;
  if(out){order=g.original;paint(true);void Promise.resolve(detach(g.id,{x:e.screenX,y:e.screenY})).catch(error=>onError(error.message));}
  else if(next.join()!==g.original.join())void Promise.resolve(save(mergeModuleOrder(g.original,next.filter(shown)))).then(value=>accept(value?.order||next)).catch(error=>{order=g.original;paint(true);onError(error.message);});
 }
 const cancel=e=>{if(gesture&&(e?.pointerId==null||e.pointerId===gesture.pointer))cleanup();},key=e=>{if(e.key==='Escape'&&gesture){e.preventDefault();e.stopPropagation();cancel();}},unbind=[];
 for(const [id,tab]of sources){tab.style?.setProperty('touch-action','none');
  const down=e=>{
   if(closed||tab.hidden||e.button!==0||e.isPrimary===false)return;
   if(gesture&&gesture.pointer!==e.pointerId)return;
   if(gesture)cleanup();
   suppressClick=null;
   // Do not arm a long press when the pointer is already gone. The
   // ordinary button click remains available even if capture fails.
   try{
    tab.setPointerCapture?.(e.pointerId);
    if(tab.hasPointerCapture?.(e.pointerId)===false)return;
   }catch{return;}
   const g=gesture={id,tab,token:++serial,pointer:e.pointerId,startX:e.clientX,startY:e.clientY,x:e.clientX,y:e.clientY,screenX:e.screenX,screenY:e.screenY,original:[...order],description:tab.getAttribute?.('aria-description'),armed:false,out:false};
   timer=setTimeout(()=>{if(gesture===g)start(g);},delay);
  };
  const click=e=>{if(suppressClick===tab&&e.detail!==0){suppressClick=null;e.preventDefault();e.stopImmediatePropagation();}};
  for(const [name,fn,capture]of [['pointerdown',down],['click',click,true]]){tab.addEventListener(name,fn,capture);unbind.push(()=>tab.removeEventListener(name,fn,capture));}
 }
 // Home also owns a capture-phase desktop action. Consume the synthetic
 // mouse click before any button listener, never keyboard activation.
 const droppedClick=e=>{
  if(e.detail!==0&&suppressClick&&(e.target===suppressClick||suppressClick.contains?.(e.target))){
   suppressClick=null;e.preventDefault();e.stopImmediatePropagation();
  }
 };
 win.addEventListener?.('click',droppedClick,true);
 unbind.push(()=>win.removeEventListener?.('click',droppedClick,true));
 const visibility=()=>{if(doc.hidden)cancel();};
 for(const [name,fn]of [['pointermove',move],['pointerup',up],['pointercancel',cancel],['lostpointercapture',cancel],['visibilitychange',visibility]]){
  doc.addEventListener(name,fn,true);unbind.push(()=>doc.removeEventListener(name,fn,true));
 }
 // The drawer's own Escape handler runs on the document capture phase.
 // Cancel a captured drag before that handler can close an open drawer.
 win.addEventListener?.('keydown',key,true);doc.addEventListener('keydown',key,true);win.addEventListener?.('blur',cancel);paint();
 return {accept,close(){closed=true;cancel();for(const a of animations.values())a.cancel();animations.clear();unbind.forEach(fn=>fn());win.removeEventListener?.('keydown',key,true);doc.removeEventListener('keydown',key,true);win.removeEventListener?.('blur',cancel);}};
}

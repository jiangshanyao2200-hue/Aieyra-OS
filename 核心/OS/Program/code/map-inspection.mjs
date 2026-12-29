// AI-CHAIN: code.canvas -> lib.canvas | Direct on-canvas focus & dependency wire tracing — zero hover popups or blocking detail modals. | partners | partners.navigation

export function setupMapInspection(viewport,read,active,signal,{onFocus=()=>{}}={}){
 const doc=viewport.ownerDocument,win=doc.defaultView;
 let selected='',hovered='';
 const spot=el=>el?.closest?.('[data-inspect],[data-trace]');
 const keyFor=node=>node?.dataset.trace?'file:'+node.dataset.trace:node?.dataset.inspect||'';
 const target=key=>read()?.targets.get(key);
 const file=key=>target(key)?.dataset.file||'';
 function focusDescriptor(key){
  if(!key)return null;
  if(key.startsWith('role:'))return {role:key.slice(5)};
  if(key.startsWith('file:'))return {files:new Set([key.slice(5)])};
  if(key.startsWith('folder:')){
   const lead=key.slice(7),group=read()?.groups?.find(g=>g.lead.path===lead);
   return group?{files:new Set(group.files.map(f=>f.path))}:null;
  }
  return null;
 }
 function syncTrace(){
  const key=selected||hovered;
  read()?.trace(file(key));
  onFocus(key?focusDescriptor(key):null,selected);
 }
 function clearSelection(focus=false){
  const old=target(selected);
  if(old){
   old.setAttribute('aria-expanded','false');
   delete old.dataset.selected;
  }
  selected='';
  if(focus){
   (old||viewport).focus({preventScroll:true});
   hovered='';
  }
  syncTrace();
 }
 function select(key,keyboard=false){
  if(!key||selected===key){clearSelection(keyboard);return;}
  clearSelection(false);
  const node=target(key);
  if(!node)return;
  selected=key;
  node.setAttribute('aria-expanded','true');
  node.dataset.selected='true';
  syncTrace();
 }
 function reset(focus=false){
  hovered='';
  clearSelection(focus);
 }
 function refresh(){
  if(selected&&!target(selected)){clearSelection(false);return;}
  if(selected){
   const node=target(selected);
   node.setAttribute('aria-expanded','true');
   node.dataset.selected='true';
  }
  syncTrace();
 }
 const onPointerOver=e=>{
  if(!active()||viewport.dataset.moving)return;
  const key=keyFor(spot(e.target));
  if(key===hovered)return;
  hovered=key;
  if(!selected)syncTrace();
 };
 const onPointerLeave=()=>{
  if(!hovered)return;
  hovered='';
  if(!selected)syncTrace();
 };
 const onClick=e=>{
  if(!active()||e.defaultPrevented)return;
  const key=keyFor(spot(e.target));
  if(!key){if(selected)clearSelection(false);return;}
  select(key,false);
 };
 const onKeyDown=e=>{
  if(!active()||e.defaultPrevented||e.isComposing)return;
  if(e.key==='Escape'&&selected&&!doc.querySelector('dialog:modal')){
   e.preventDefault();e.stopImmediatePropagation();clearSelection(true);return;
  }
  if(e.key!=='Enter'&&e.key!==' ')return;
  const node=spot(e.target);
  if(!node||!viewport.contains(node))return;
  e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)select(keyFor(node),true);
 };
 const onFocusIn=e=>{
  if(!active()||selected)return;
  hovered=keyFor(spot(e.target));syncTrace();
 };
 viewport.addEventListener('focusin',onFocusIn);
 const onBlur=()=>{
  if(hovered){hovered='';if(!selected)syncTrace();}
 };
 const onVisibility=()=>{
  if(doc.hidden&&hovered){hovered='';if(!selected)syncTrace();}
 };
 viewport.addEventListener('pointerover',onPointerOver);
 viewport.addEventListener('pointerleave',onPointerLeave);
 viewport.addEventListener('click',onClick);
 win.addEventListener('keydown',onKeyDown,true);
 win.addEventListener('blur',onBlur);
 doc.addEventListener('visibilitychange',onVisibility);
 signal?.addEventListener('abort',()=>{
  viewport.removeEventListener('focusin',onFocusIn);
  viewport.removeEventListener('pointerover',onPointerOver);
  viewport.removeEventListener('pointerleave',onPointerLeave);
  viewport.removeEventListener('click',onClick);
  win.removeEventListener('keydown',onKeyDown,true);
  win.removeEventListener('blur',onBlur);
  doc.removeEventListener('visibilitychange',onVisibility);
  reset(false);
 },{once:true});
 return {refresh,reset,schedule(){},get selected(){return selected;}};
}

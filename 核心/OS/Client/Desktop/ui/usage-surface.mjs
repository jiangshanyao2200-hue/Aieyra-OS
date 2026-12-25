// AI-CHAIN: topbar.usage -> desktop.shell | 用量浮层沿原生页面已有的遮挡通道开合 | topbar | topbar.usage.hover
// A popover can leave the toolbar interactive, but cannot cover a native
// WebContentsView. Yield only its surface, keeping the mounted page and route.
export function surfaceCovered(doc){
 return doc.body?.dataset?.usageOpen==='true'||!!doc.querySelector('dialog:modal');
}

export function setupUsageSurface(viewer,trigger,dismiss){
 const doc=viewer.ownerDocument;
 let parent,next,origin,opened=false;
 const publish=()=>{
  trigger.setAttribute('aria-expanded',String(opened));
  if(opened)doc.body.dataset.usageOpen='true';else delete doc.body.dataset.usageOpen;
  doc.dispatchEvent(new doc.defaultView.CustomEvent('workspace-modal-change',{detail:{open:surfaceCovered(doc)}}));
 };
 const pointer=event=>{
  if(trigger.contains(event.target)){
   if(!opened)origin=doc.activeElement;
  }else if(opened&&!viewer.contains(event.target))dismiss(false);
  else if(!opened)origin=null;
 };
 const escape=event=>{
  if(!opened||event.key!=='Escape'||event.isComposing||doc.querySelector('dialog:modal'))return;
  event.preventDefault();event.stopImmediatePropagation();dismiss(true);
 };
 const leaving=()=>{if(opened)dismiss(false,true);};
 doc.addEventListener('pointerdown',pointer,true);
 doc.addEventListener('keydown',escape,true);
 doc.addEventListener('workspace-view-before-change',leaving);
 trigger.setAttribute('aria-expanded','false');
 trigger.setAttribute('aria-controls',viewer.id);
 function show(){
  if(opened)return;
  origin??=doc.activeElement;
  parent=viewer.parentNode;next=viewer.nextSibling;
  // On Home the shared document reader lives under a hidden view-content.
  doc.body.append(viewer);
  viewer.setAttribute('popover','manual');viewer.hidden=false;
  viewer.showPopover();
  opened=true;publish();
 }
 function hide(restore=true){
  if(!opened)return;
  opened=false;
  viewer.hidePopover();viewer.hidden=true;viewer.removeAttribute('popover');
  parent.insertBefore(viewer,next?.parentNode===parent?next:null);
  delete viewer.dataset.usageScope;delete viewer.dataset.usageOwner;
  publish();
  const target=origin;origin=parent=next=null;
  if(restore&&target?.isConnected&&target!==doc.body&&!target.closest?.('[hidden],[inert]'))target.focus({preventScroll:true});
 }
 return {show,hide,dispose(){
  hide(false);trigger.removeAttribute('aria-controls');trigger.removeAttribute('aria-expanded');
  doc.removeEventListener('pointerdown',pointer,true);doc.removeEventListener('keydown',escape,true);
  doc.removeEventListener('workspace-view-before-change',leaving);
 }};
}

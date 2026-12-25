// Retain the original app once, even if a reader moves between several chats.
// Native views observe the same navigation events as a regular foreground change.
export function createSessionReturn(doc,scope=doc){
 const marker=scope===doc?doc.body:scope;
 const allowed=node=>!!node&&(scope!==doc?scope===node||scope.contains?.(node):!!node.closest?.('#view-content,#screen,#os-home'));
 let held=null,focus=allowed(doc.activeElement)?doc.activeElement:null;
 const remember=e=>{
  if(!held&&allowed(e.target))focus=e.target;
 };
 function dispose(){
  scope.removeEventListener('focusin',remember,true);
  doc.defaultView?.removeEventListener('beforeunload',dispose);
  if(held?.node)held.node.inert=false;
  held=focus=null;if(marker?.dataset)delete marker.dataset.sessionOverlay;
 }
 scope.addEventListener('focusin',remember,true);
 doc.defaultView?.addEventListener('beforeunload',dispose,{once:true});
 return {
  dispose,
  get active(){return !!held;},
  get page(){return held?.id;},
  get key(){return held?.key;},
  hold(id,key,title,node,expanded){
   if(held)return;
   const container=node||doc.getElementById?.('screen');
   const target=container?.contains?.(focus)?focus:null;
   const selection=typeof target?.selectionStart==='number'?[target.selectionStart,target.selectionEnd,target.selectionDirection]:null;
   held={id,key,title,node,expanded,target,selection};
   if(node)node.inert=true;
   if(marker?.dataset)marker.dataset.sessionOverlay='true';
  },
  release(){
   const page=held;if(!page)return null;
   held=null;if(marker?.dataset)delete marker.dataset.sessionOverlay;
   if(page.node)page.node.inert=false;
   return page;
  },
  focus(page){
   const target=page?.target;
   if(!held&&target?.isConnected&&!target.disabled&&target.getClientRects().length&&!target.closest?.('[hidden],[inert]')){
    target.focus({preventScroll:true});
    if(page.selection){try{target.setSelectionRange(...page.selection);}catch{}}
   }
  }
 };
}

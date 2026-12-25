// AI-CHAIN: ui.halo -> ui.entry | Share one idle deadline across the document. Never stop a working or waiting halo. | eyra | eyra.workflow
// A dormant ring keeps its current animation time. A new frame from the
// host with the same state is not user activity and must not rearm it.
export function createHaloRest(doc,delay=7200){
 const win=doc.defaultView,root=doc.body;
 let timer=0,shown=false,closed=false;
 function stop(){
  if(timer)win.clearTimeout(timer);
  timer=0;
 }
 function wake(){
  if(closed||!shown)return;
  stop();
  if(root.hasAttribute('data-halo-rest'))root.removeAttribute('data-halo-rest');
  timer=win.setTimeout(()=>{
   timer=0;
   if(shown&&!closed)root.dataset.haloRest='true';
  },delay);
 }
 function visibility(){
  const next=!doc.hidden&&root.dataset.visible!=='false'&&!root.hidden;
  if(shown===next)return;
  shown=next;
  if(shown)wake();else stop();
 }
 function interact(e){
  if(!e.target?.closest?.('.halo-surface,#eyra-trigger,.role-trigger,.chat-layer-avatar'))return;
  if(e.type==='pointerover'&&e.target.closest('.halo-surface')?.contains(e.relatedTarget))return;
  wake();
 }
 for(const name of ['pointerover','pointerdown','focusin'])doc.addEventListener(name,interact,true);
 visibility();
 return {wake,visibility,close(){
  closed=true;stop();
  for(const name of ['pointerover','pointerdown','focusin'])doc.removeEventListener(name,interact,true);
  root.removeAttribute('data-halo-rest');
 }};
}

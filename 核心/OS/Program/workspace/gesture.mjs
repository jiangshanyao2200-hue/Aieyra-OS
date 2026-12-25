// Pointer capture belongs to the object being moved, never to the entire desktop.
const active=new WeakMap();
export function cancelGesture(doc){active.get(doc)?.();}
export function gesture(e,callbacks){
  if(e.button!==0||e.isPrimary===false)return;
  const node=e.currentTarget,pointer=e.pointerId;
  const doc=node.ownerDocument,win=doc.defaultView;
  cancelGesture(doc);
  const ctrl=new AbortController(),{signal}=ctrl;
  let moved=false,held=false;
  const vector=ev=>({x:ev.clientX-e.clientX,y:ev.clientY-e.clientY});
  function move(ev){
    if(ev.pointerId!==pointer)return;
    const delta=vector(ev);
    if(!moved&&Math.hypot(delta.x,delta.y)<4)return;
    if(!moved){moved=true;if(!held)callbacks.start?.();}
    callbacks.move?.(delta,ev);
  }
  function stop(ev){
    if(ev.pointerId!==pointer||signal.aborted)return;
    active.delete(doc);
    ctrl.abort();
    if(node.hasPointerCapture(pointer))node.releasePointerCapture(pointer);
    const interrupted=ev.type!=='pointerup';
    if(!moved&&callbacks.holdMs>0&&ev.timeStamp-e.timeStamp>=callbacks.holdMs)held=true;
    if(interrupted||held||(moved&&callbacks.holdMs>0)){
      // Release may still produce a click on the object under the pointer.
      // Only consume that click, never a later press or a keyboard click.
      const guard=new AbortController(),options={capture:true,signal:guard.signal};
      const done=()=>guard.abort();
      node.addEventListener('click',click=>{
        if(click.pointerId!==pointer&&!(click.pointerId==null&&click.detail>0))return;
        click.preventDefault();click.stopImmediatePropagation();
        done();
      },options);
      win.addEventListener('pointerdown',done,options);
      win.addEventListener('pagehide',done,options);
      const timer=setTimeout(done,1600);
      guard.signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
      if(interrupted||!moved)callbacks.cancel?.();
      else callbacks.end?.(vector(ev),ev);
      return;
    }
    if(moved){
      node.addEventListener('click',ev=>{ev.preventDefault();ev.stopImmediatePropagation();},{capture:true,once:true,signal:AbortSignal.timeout(80)});
      callbacks.end?.(vector(ev),ev);
    }else callbacks.tap?.(ev);
  }
  function cancel(){stop({pointerId:pointer,type:'cancel'});}
  try{node.setPointerCapture(pointer);}catch{callbacks.cancel?.();return;}
  active.set(doc,cancel);
  // Only connection handles opt in. A stationary hold arms a drag and must
  // never become a destructive click on release, even on a busy frame.
  if(callbacks.holdMs>0){
    const timer=setTimeout(()=>{
      if(moved||signal.aborted)return;
      held=true;callbacks.start?.();
    },callbacks.holdMs);
    signal.addEventListener('abort',()=>clearTimeout(timer),{once:true});
  }
  win.addEventListener('blur',cancel,{signal});
  win.addEventListener('keydown',ev=>{
    if(ev.key!=='Escape'||ev.isComposing)return;
    ev.preventDefault();ev.stopImmediatePropagation();cancel();
  },{capture:true,signal});
  node.addEventListener('pointermove',move,{signal});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])node.addEventListener(type,stop,{signal});
}

'use strict';

// Leave the native window hidden while the renderer lays out and paints.
// capturePage can stall on a reused hidden window; it is not a show condition.
function createPopupPaint({present,failed}){
 let frame=null;
 const alive=view=>Boolean(view&&!view.isDestroyed?.()&&!view.webContents?.isDestroyed?.());
 const matches=(view,id,revision)=>frame?.view===view&&frame.id===id&&frame.revision===revision;
 function cancel(){if(frame)clearTimeout(frame.timer);frame=null;}
 function reject(next){if(frame===next){cancel();failed(next.view);}}
 return {
  wait(view,id,revision){
   cancel();
   if(!alive(view))return;
   const next={view,id,revision,phase:'layout'};
   frame=next;
   view.webContents.setBackgroundThrottling(false);
   next.timer=setTimeout(()=>reject(next),2000);next.timer.unref?.();
  },
  prepare(view,id,revision,channel){
   if(!alive(view)||!matches(view,id,revision)||frame.phase!=='layout')return;
   frame.phase='paint';
   view.webContents.send(channel,{id,revision,phase:'prepare'});
  },
  painted(view,id,revision){
   if(!alive(view)||!matches(view,id,revision)||frame.phase!=='paint')return false;
   cancel();
   present(view,id,revision);
   return true;
  },
  cancel,
 };
}

module.exports={createPopupPaint};

'use strict';
// Forward activity timestamps only. An input stream must not cause one IPC per pixel.
function createPageActivity(send,{now=Date.now,schedule=setTimeout,cancel=clearTimeout}={}){
 let point=null,sent=-Infinity,timer=null,latest=0,disposed=false;
 function flush(){
  timer=null;if(disposed)return;
  sent=now();send(latest);
 }
 function input(event){
  if(disposed)return;
  const move=event.type==='mouseMove';
  if(move){
   if(![event.x,event.y].every(Number.isFinite))return;
   if(point&&Math.hypot(point.x-event.x,point.y-event.y)<4)return;
   point={x:event.x,y:event.y};
  }else if(!['keyDown','mouseDown','mouseUp','mouseWheel','touchStart','touchEnd','gestureScrollBegin','gestureScrollEnd'].includes(event.type))return;
  latest=now();
  if(move&&latest-sent<180){
   if(timer===null)timer=schedule(flush,180-(latest-sent));
   return;
  }
  if(timer!==null)cancel(timer);
  flush();
 }
 return {input,dispose(){disposed=true;if(timer!==null)cancel(timer);timer=null;point=null;}};
}
module.exports={createPageActivity};

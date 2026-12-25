'use strict';
// AI-CHAIN: topbar.window -> desktop.ipc | 核对主窗归属、工作区与松手后的实际位移 | topbar | topbar.window-drag, topbar.scale-drag
// This handler belongs to the main shell only. Never pass a native handle
// or accept an absolute window rectangle from the renderer.
function createTitlebarDrag(owner,screen){
 let press=null,previous=null;
 owner.on('will-resize',()=>{previous=null;});
 const reset=()=>{press=null;};
 for(const type of ['blur','hide','minimize','closed'])owner.on(type,reset);
 owner.webContents.on('did-start-navigation',reset);
 return function move(p,source,sender){
  if(source!==owner||owner.isDestroyed()||sender!==owner.webContents||!Number.isSafeInteger(p?.token))return {ok:false};
  if(p.phase==='end'){
   if(press?.token!==p.token)return {ok:false};
   const {moved,expected,initial}=press,final=owner.getBounds();
   const changed=moved||Math.abs(final.x-initial.x)>1||Math.abs(final.y-initial.y)>1;
   if(changed)previous={actual:final,width:press.bounds.width,height:press.bounds.height};
   reset();
   return {ok:true,result:changed?'ok':expected?'stuck':'unknown'};
  }
  if(!owner.isVisible()||owner.isMinimized()||owner.isFullScreen()||!Number.isFinite(p.dx)||!Number.isFinite(p.dy)
     ||Math.abs(p.dx)>1e6||Math.abs(p.dy)>1e6)return {ok:false};
  const dx=Math.round(p.dx),dy=Math.round(p.dy);
  if(p.phase==='begin'){
   reset();
   const x=p.origin?.x,y=p.origin?.y;
   if(!Number.isFinite(x)||!Number.isFinite(y))return {ok:false};
   const b=owner.getBounds(),initial={x:b.x,y:b.y};
   if(x<b.x-2||x>b.x+b.width+2||y<b.y-2||y>b.y+Math.ceil(80*owner.webContents.getZoomFactor())+12)return {ok:false};
   if(owner.isMaximized()){
    const normal=owner.getNormalBounds();
    owner.unmaximize();
    b.x=Math.round(x-(x-b.x)*normal.width/b.width);
    b.y=y-Math.min(50,y-b.y);
    b.width=normal.width;b.height=normal.height;
   }else if(previous&&['x','y','width','height'].every(k=>previous.actual[k]===b[k])){
    // Only reuse the intended size if this is still the exact rectangle
    // produced by our own previous gesture, including its rounded origin.
    b.width=previous.width;b.height=previous.height;
   }
   press={token:p.token,bounds:b,origin:{x,y},initial,moved:false,expected:false};
  }else if(p.phase!=='move'||press?.token!==p.token)return {ok:false};
  const b=press.bounds,{x,y}=press.origin;
  const area=screen.getDisplayNearestPoint({x:Math.round(x+dx),y:Math.round(y+dy)}).workArea;
  const clamp=(v,min,max)=>Math.round(Math.max(min,Math.min(max,v)));
  const left=clamp(b.x+dx,area.x-b.width+96,area.x+area.width-96);
  const top=clamp(b.y+dy,area.y,area.y+area.height-48);
  if(left===press.left&&top===press.top)return {ok:true};
  press.left=left;press.top=top;
  press.expected ||= Math.hypot(left-press.initial.x,top-press.initial.y)>=4;
  // Reusing the press dimensions avoids accumulating fractional DPI rounding
  // when Electron converts between screen pixels and DIPs on each move.
  owner.setBounds({x:left,y:top,width:b.width,height:b.height},false);
  if(!press.moved){
   const moved=owner.getBounds();
   press.moved=Math.abs(moved.x-press.initial.x)>1||Math.abs(moved.y-press.initial.y)>1;
  }
  return {ok:true};
 };
}
module.exports={createTitlebarDrag};

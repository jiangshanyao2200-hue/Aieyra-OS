'use strict';
const path=require('node:path');
const {BrowserWindow,webContents}=require('electron');

function intersect(a,b){
 const x=Math.max(a.x,b.x),y=Math.max(a.y,b.y);
 return {x,y,width:Math.max(0,Math.min(a.x+a.width,b.x+b.width)-x),height:Math.max(0,Math.min(a.y+a.height,b.y+b.height)-y)};
}
function inventory(home,extensions){
 const layers=[];
 const programs=new Map(extensions.state().windows.map(row=>[row.web_contents_id,row]));
 for(const win of BrowserWindow.getAllWindows()){
  if(win.isDestroyed())continue;
  const origin=win.getContentBounds(),visible=win.isVisible()&&!win.isMinimized(),seen=new Set();
  function register(wc,bounds,shown,clip){
   if(!wc||wc.isDestroyed()||seen.has(wc.id))return;
   seen.add(wc.id);let page;
   try{const u=new URL(wc.getURL());page=u.protocol==='file:'?path.basename(u.pathname).replace(/\.html?$/i,''):u.protocol==='about:'?'about:'+u.pathname:u.hostname;}
   catch{page='loading';}
   const handle=win.getNativeWindowHandle(),hwnd=handle.length===8?Number(handle.readBigUInt64LE()):handle.readUInt32LE();
   const program=programs.get(wc.id);
   layers.push({id:wc.id,page:wc===home?'home':program?.key||page,document:page,window:win.id,hwnd,opacity:win.getOpacity(),visible:visible&&shown&&program?.visible!==false&&clip.width>0&&clip.height>0,focused:wc.isFocused(),
    clip:{...clip,x:origin.x+clip.x,y:origin.y+clip.y},
    zoom:wc.getZoomFactor(),bounds:{x:origin.x+bounds.x,y:origin.y+bounds.y,width:bounds.width,height:bounds.height},z:layers.length});
  }
  const client={x:0,y:0,width:origin.width,height:origin.height};
  register(win.webContents,client,true,client);
  function walk(view,x,y,shown,clip){
   for(const child of view.children||[]){const r=child.getBounds(),box={...r,x:x+r.x,y:y+r.y},on=shown&&child.getVisible();
    const next=intersect(clip,box);register(child.webContents,box,on,next);walk(child,box.x,box.y,on,next);}
  }
  walk(win.contentView,0,0,true,client);
 }
 return layers;
}
function surface(home,extensions,query){
 const all=inventory(home,extensions),choice=query??'home';
 const matches=all.filter(r=>r.visible&&(r.id===choice||r.page===choice));
 if(matches.length!==1)throw Error(matches.length?'ambiguous surface; use numeric id':'surface not visible: '+choice);
 const item=matches[0];return {...item,wc:webContents.fromId(item.id),owner:BrowserWindow.fromId(item.window)};
}
const inside=(b,x,y)=>x>=b.x&&y>=b.y&&x<b.x+b.width&&y<b.y+b.height;
function hitLayer(home,extensions,s,p){
 const x=s.bounds.x+p.x*s.zoom,y=s.bounds.y+p.y*s.zoom;
 const stack=inventory(home,extensions).filter(r=>r.visible&&r.window===s.window&&inside(r.clip,x,y));
 const top=stack.at(-1);
 return {x,y,layer:top?.id,top:top?.page,clear:s.id===top?.id};
}
module.exports={inventory,surface,hitLayer};

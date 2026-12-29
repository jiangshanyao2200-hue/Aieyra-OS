// AI-CHAIN: hub.map -> lib.domain | Reuse bounded motion images and query only visible cells. | center | center.neural, center.wheel
// Keep original paint order, including overlapping file marks. The grid is
// independent of zoom and camera translation. Never enumerate empty space.
export function indexSites(sites,position=site=>site){
 if(sites.length<64)return null;
 const cells=new Map();
 let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
 for(let i=0;i<sites.length;i++){
  const p=position(sites[i]);
  const x=Math.floor(p.x/256),y=Math.floor(p.y/256);
  let row=cells.get(y);
  if(!row){row=new Map();cells.set(y,row);}
  let cell=row.get(x);
  if(!cell){cell=[];row.set(x,cell);}
  cell.push(i);
  left=Math.min(left,x);right=Math.max(right,x);
  top=Math.min(top,y);bottom=Math.max(bottom,y);
 }
 if(left===right&&top===bottom)return null;
 const selected=[],indices=[];
 let last=null;
 return function query(x0,y0,x1,y1){
  const l=Math.max(left,Math.floor(x0/256)),r=Math.min(right,Math.floor(x1/256));
  const t=Math.max(top,Math.floor(y0/256)),b=Math.min(bottom,Math.floor(y1/256));
  if(l===left&&r===right&&t===top&&b===bottom)return sites;
  if(last&&last.l===l&&last.r===r&&last.t===t&&last.b===b)return selected;
  last={l,r,t,b};indices.length=0;selected.length=0;
  for(const [y,row] of cells){
   if(y<t||y>b)continue;
   for(const [x,cell] of row)if(x>=l&&x<=r)for(const i of cell)indices.push(i);
  }
  // Fall back to a contiguous scan when most of the scene is in view.
  if(indices.length>sites.length*.65){last=null;return sites;}
  indices.sort((a,b)=>a-b);
  for(const i of indices)selected.push(sites[i]);
  return selected;
 };
}

export function coversMotion(a,level,px,left,top,right,bottom){
 if(!a||a.level!==level||px>a.demand*2.2||(!a.full&&px<a.demand*.39))return false;
 return right<=left||bottom<=top||left>=a.x&&top>=a.y&&right<=a.endX&&bottom<=a.endY;
}

// Only keep moving views. The final, exact-density paint is never sampled
// from this cache. ImageBitmaps avoid a synchronous readback of the canvas.
export function motionImages(canvas){
 const host=canvas.ownerDocument?.defaultView;
 const entries=[];
 function drop(entry){
  entry.image?.close();
  entry.image=null;
  entry.expired=true;
 }
 function clear(){for(const entry of entries)drop(entry);entries.length=0;}
 function remember(view){
  if(!host?.createImageBitmap||canvas.width*canvas.height>2320000||!canvas.width||!canvas.height)return;
  const slot={view,w:canvas.width,h:canvas.height,image:null,expired:false};
  // One overview plus a close-up, or two adjacent close-ups. Never queue
  // unbounded GPU captures if the compositor is slower than the wheel.
  if(entries.length===2){
   const old=entries.findIndex(e=>e.view.level===view.level&&e.view.full&&view.full);
   const i=old<0?0:old;
   if(!entries[i].image)return;
   drop(entries.splice(i,1)[0]);
  }
  entries.push(slot);
  const failed=()=>{const i=entries.indexOf(slot);if(i>=0)entries.splice(i,1);};
  try{
   host.createImageBitmap(canvas).then(image=>{
    if(slot.expired)image.close();
    else slot.image=image;
   },failed);
  }catch{failed();}
 }
 function restore(ctx,level,px,l,t,r,b){
  for(let i=entries.length-1;i>=0;i--){
   const e=entries[i];
   if(!e.image||!coversMotion(e.view,level,px,l,t,r,b))continue;
   if(canvas.width!==e.w)canvas.width=e.w;
   if(canvas.height!==e.h)canvas.height=e.h;
   ctx.resetTransform();ctx.globalAlpha=1;ctx.clearRect(0,0,e.w,e.h);
   ctx.drawImage(e.image,0,0);
   entries.splice(i,1);entries.push(e);
   return e.view;
  }
  return null;
 }
 return {remember,restore,clear};
}

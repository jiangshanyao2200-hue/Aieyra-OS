// One normalized point and magnification drive both originals, even with unequal resolutions.
const clamp=(n,min=0,max=1)=>Math.min(max,Math.max(min,n));
export function fitImage(view,image,pose){
  const scale=Math.min(view.width/image.width,view.height/image.height)*pose.zoom;
  const width=image.width*scale,height=image.height*scale;
  return {width,height,x:view.width/2-width*pose.u,y:view.height/2-height*pose.v};
}
export function zoomImage(pose,rect,pointer,factor){
  const zoom=clamp(pose.zoom*factor,.12,32),ratio=pose.zoom/zoom;
  const u=clamp(pose.u+((pointer.x-rect.x)/rect.width-pose.u)*(1-ratio));
  const v=clamp(pose.v+((pointer.y-rect.y)/rect.height-pose.v)*(1-ratio));
  return {u,v,zoom};
}
export function panImage(pose,rect,delta){
  return {...pose,u:clamp(pose.u-delta.x/rect.width),v:clamp(pose.v-delta.y/rect.height)};
}
export function compareMode(width,dpi){return width>=1080&&dpi<1.5?'pair':'wipe';}

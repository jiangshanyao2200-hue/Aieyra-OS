'use strict';
const fs=require('node:fs');
const {desktopCapturer}=require('electron');

async function captureWindow(owner,file){
  const [width,height]=owner.getSize();
  let image;
  for(let attempt=0;attempt<3;attempt++){
    const sources=await desktopCapturer.getSources({types:['window'],thumbnailSize:{width,height},fetchWindowIcons:false});
    image=sources.find(source=>source.id===owner.getMediaSourceId())?.thumbnail;
    if(image&&!image.isEmpty())break;
    await new Promise(resolve=>setTimeout(resolve,150));
  }
  if(!image||image.isEmpty())throw Error('窗口合成截图不可用');
  fs.writeFileSync(file,image.toPNG());
  return image;
}
function luminance(rgb){
  const linear=rgb.map(byte=>{const s=byte/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;});
  return linear[0]*.2126+linear[1]*.7152+linear[2]*.0722;
}
function contrastSampler(image,owner,view,pane){
  const bounds=owner.getBounds(),content=owner.getContentBounds(),layer=view.getBounds(),z=pane.getZoomFactor();
  const size=image.getSize(),bitmap=image.toBitmap();
  return field=>{
    const x=Math.round((content.x-bounds.x+layer.x+field.x*z)*size.width/bounds.width);
    const y=Math.round((content.y-bounds.y+layer.y+field.y*z)*size.height/bounds.height);
    if(x<1||x>=size.width-1||y<1||y>=size.height-1)throw Error('文字采样点越过窗口');
    const i=(y*size.width+x)*4,back=[bitmap[i+2],bitmap[i+1],bitmap[i]];
    const alpha=field.color[3]/255,fg=field.color.slice(0,3).map((b,k)=>b*alpha+back[k]*(1-alpha));
    const a=luminance(fg),b=luminance(back);
    return {...field,pixel:{x,y},back,ratio:(Math.max(a,b)+.05)/(Math.min(a,b)+.05)};
  };
}
module.exports={captureWindow,contrastSampler};

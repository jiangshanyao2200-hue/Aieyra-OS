// <AI-CHAIN v1>
// Owner: 中枢/UI
// Impact: node 中枢/AIDEBUG/hub.mjs impact ui.crop
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// 防止缩放或拖动后露出取景框边缘。
export function cropBounds(width,height,zoom,x,y,frameW,frameH){
 if(!(width>0&&height>0&&frameW>0&&frameH>0&&Number.isFinite(width)&&Number.isFinite(height)&&Number.isFinite(frameW)&&Number.isFinite(frameH))){
  return {scale:1,x:0,y:0};
 }
 const z=Number.isFinite(zoom)?Math.max(1,zoom):1;
 const scale=Math.max(frameW/width,frameH/height)*z;
 const maxX=Math.max(0,width*scale-frameW)/2,maxY=Math.max(0,height*scale-frameH)/2;
 const nx=Number.isFinite(x)?x:0,ny=Number.isFinite(y)?y:0;
 return {scale,x:Math.min(maxX,Math.max(-maxX,nx)),y:Math.min(maxY,Math.max(-maxY,ny))};
}

function compose(ctx,image,b,frameW,frameH,k){
 const w=frameW*k,h=frameH*k;
 ctx.clearRect(0,0,w,h);ctx.imageSmoothingQuality='high';
 const dw=image.width*b.scale*k,dh=image.height*b.scale*k,dx=w/2-dw/2+b.x*k,dy=h/2-dh/2+b.y*k;
 ctx.drawImage(image,dx,dy,dw,dh);
}

// File URLs and blob images are not allowed on the desktop surface.
const MAX_AVATAR_BYTES=25*1024*1024;
export async function cropAvatarFile(file,{doc=document,current=()=>true}={}){
 if(!/^image\/(png|jpeg|webp|gif|bmp)$/.test(file?.type||''))throw Error('请选择一张图片');
 if(Number(file?.size)>MAX_AVATAR_BYTES)throw Error('图片文件过大，请选择 25 MB 以内的图片');
 const url=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(Error('无法读取这张图片'));reader.onload=()=>resolve(reader.result);reader.readAsDataURL(file);});
 return current()?cropImage(url,{doc,current,title:'调整您的选择',round:true,frame:[300,300],output:[192,192]}):null;
}
// AI-NODE: ui.crop | 头像与背景裁切 | .image-crop | appearance.crop
// AI-SPEC: media.crop-owner | 裁切只返回结果；已离开的目标不发布迟到的头像或背景 | 知识库/素材库/元件/id.image-crop.md
export function cropImage(source,{title='裁切',frame=[320,320],round=false,output=[160,160],type='image/png',quality=.9,doc=document,current=()=>true}={}){
 return new Promise((resolve,reject)=>{
  const ImageCtor=doc.defaultView?.Image||Image;
  const [fw,fh]=frame,dialog=doc.createElement('dialog'),image=new ImageCtor();
  dialog.className='image-crop'+(round?' round':'');dialog.setAttribute('aria-label',title);
  const heading=doc.createElement('h2');heading.textContent=title;
  const body=doc.createElement('div');body.className='crop-body';
  const stage=doc.createElement('div');stage.className='crop-stage'+(round?' round':'');stage.style.aspectRatio=fw+' / '+fh;
  const canvas=doc.createElement('canvas');canvas.width=fw;canvas.height=fh;canvas.tabIndex=0;canvas.setAttribute('aria-label','图片位置与缩放');stage.append(canvas);
  body.append(stage);
  const actions=doc.createElement('div');actions.className='crop-actions';
  const cancel=doc.createElement('button');cancel.type='button';cancel.className='quiet';cancel.textContent='取消';
  const apply=doc.createElement('button');apply.type='button';apply.textContent='使用';actions.append(cancel,apply);
  dialog.append(heading,body,actions);doc.body.append(dialog);
  const win=doc.defaultView,prior=doc.activeElement,abort=win?.AbortController?new win.AbortController():null;
  const ctx=canvas.getContext('2d');let x=0,y=0,zoom=1,drag=null,done=false;
  const draw=()=>{
   if(!ctx)return;
   const b=cropBounds(image.width,image.height,zoom,x,y,fw,fh);x=b.x;y=b.y;
   compose(ctx,image,b,fw,fh,1);
  };
  const stopDrag=()=>{
   if(!drag)return;
   const id=drag.id;drag=null;stage.classList.remove('dragging');
   try{if(canvas.hasPointerCapture?.(id))canvas.releasePointerCapture(id);}catch{}
  };
  const cleanup=()=>{image.onload=image.onerror=null;stopDrag();abort?.abort();if(dialog.open)dialog.close();dialog.remove();};
  const finish=value=>{
   if(done)return;done=true;cleanup();
   if(prior?.isConnected&&!prior.disabled&&!prior.closest?.('[hidden],[inert]')&&(!doc.activeElement||doc.activeElement===doc.body))prior.focus({preventScroll:true});
   resolve(value);
  };
  const fail=error=>{
   if(done)return;done=true;cleanup();
   if(prior?.isConnected&&!prior.disabled&&!prior.closest?.('[hidden],[inert]')&&(!doc.activeElement||doc.activeElement===doc.body))prior.focus({preventScroll:true});
   reject(error);
  };
  const resize=v=>{const next=Math.max(1,Math.min(8,v));if(next===zoom)return;x*=next/zoom;y*=next/zoom;zoom=next;draw();};
  canvas.onpointerdown=e=>{
   if(e.button!==0||e.isPrimary===false)return;
   const f=fw/(canvas.getBoundingClientRect().width||fw);
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,f};
   try{canvas.setPointerCapture?.(e.pointerId);}catch{}
   stage.classList.add('dragging');
  };
  canvas.onpointermove=e=>{if(!drag||drag.id!==e.pointerId)return;x+=(e.clientX-drag.x)*drag.f;y+=(e.clientY-drag.y)*drag.f;drag.x=e.clientX;drag.y=e.clientY;draw();};
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(drag&&drag.id===e.pointerId)stopDrag();};
  if(abort){
   win?.addEventListener?.('blur',stopDrag,{signal:abort.signal});
   doc.addEventListener?.('visibilitychange',()=>{if(doc.hidden)stopDrag();},{signal:abort.signal});
   doc.addEventListener?.('workspace-view-before-change',()=>finish(null),{signal:abort.signal});
  }
  canvas.onwheel=e=>{e.preventDefault();if(e.deltaY)resize(zoom+(e.deltaY<0?.08:-.08));};
  dialog.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing){e.preventDefault();e.stopPropagation();finish(null);}});
  canvas.onkeydown=e=>{
   if(['+','=','-'].includes(e.key)){e.preventDefault();resize(zoom+(e.key==='-'?-.1:.1));return;}
   const m={ArrowLeft:[10,0],ArrowRight:[-10,0],ArrowUp:[0,10],ArrowDown:[0,-10]}[e.key];
   if(m){e.preventDefault();x+=m[0];y+=m[1];draw();}
  };
  apply.onclick=()=>{
   if(!current())return finish(null);
   try{
    const out=doc.createElement('canvas');[out.width,out.height]=output;
    const outCtx=out.getContext('2d');
    if(!outCtx)throw Error('无法创建画布');
    // 输出按原图取样：同一构图按输出尺寸重画，不从预览画布放大。
    compose(outCtx,image,cropBounds(image.width,image.height,zoom,x,y,fw,fh),fw,fh,output[0]/fw);
    finish(out.toDataURL(type,quality));
   }catch{fail(Error('无法导出裁切后的图片'));}
  };
  cancel.onclick=()=>finish(null);dialog.oncancel=e=>{e.preventDefault();finish(null);};
  image.onload=()=>{
   if(done||dialog.isConnected===false||!dialog.parentNode||!current())return finish(null);
   if(!(image.width>0&&image.height>0))return image.onerror?.();
   try{
    if(!ctx)throw Error('无法创建画布');
    draw();dialog.showModal();canvas.focus();
   }catch{fail(Error('无法显示图片裁切窗口'));}
  };
  image.onerror=()=>fail(Error('无法读取这张图片'));
  image.src=source;
 });
}

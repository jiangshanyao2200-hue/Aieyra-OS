import {motionAllowed,observeMotion} from './motion.mjs';

const second=1000,fadeIn=.36,fadeOut=.55,endGuard=.085;
const smooth=x=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t);};
// Film always overlays the original wallpaper. Ease in only after a decoded frame,
// and finish fading before the last frame to hide the decoder's end-of-stream.
export const frameOpacity=(t,duration)=>smooth(t/fadeIn)*smooth((duration-t-endGuard)/fadeOut);
export function motionPolicy(random=Math.random){
 const between=(min,range)=>Math.round((min+random()*range)*second);
 return {
  initial:()=>between(2,2.5),
  cooldown:()=>between(24,22)
 };
}
function keyOf(profile){
 const value=profile?.mediaRotation?.background;
 return profile?.background&&['random','theme'].includes(value?.mode)&&/^official\.bg-[a-z0-9-]{1,60}$/.test(value.id)&&/^[a-f0-9]{64}$/.test(value.digest)
  ?value.id+'/'+value.digest:'';
}

// A few generated clips open in a wider format and expand to 16:9. Measure
// only symmetric black margins, without re-encoding or trimming the source.
export function letterbox(pixels,width,height){
 const dark=y=>{
  let sum=0;
  for(let i=4*y*width;i<4*(y+1)*width;i+=4)sum+=pixels[i]+pixels[i+1]+pixels[i+2];
  return sum<width*3*9;
 };
 let top=0,bottom=0;
 while(top<height/6&&dark(top))top++;
 while(bottom<height/6&&dark(height-1-bottom))bottom++;
 const margin=Math.max(top,bottom);
 return Math.min(top,bottom)>=3&&margin<height/6&&Math.abs(top-bottom)<=2?margin+1:0;
}
function fitOpening(doc,video,crop){
 const probe=doc.createElement('canvas');
 probe.width=96;probe.height=180;
 const ctx=probe.getContext('2d',{willReadFrequently:true});
 let measured=false,margin=crop/4;
 return ()=>{
  if(!crop&&ctx&&(!measured||margin)){
   try{
    ctx.drawImage(video,0,0,96,180);
    margin=letterbox(ctx.getImageData(0,0,96,180).data,96,180);
   }catch{margin=0;}
  }
  const h=video.clientHeight,w=video.clientWidth;
  const scale=margin&&h?Math.max(1,h/(Math.max(h,w*9/16)*(1-margin/90))):1;
  video.style.transition=measured?'transform .55s ease-out':'none';
  video.style.transform=scale>1?'scale('+scale+')':'none';
  measured=true;
  return !!margin;
 };
}

export function playOnce(doc,payload,onStarted,done,onOverload){
 const win=doc.defaultView,layer=doc.createElement('div'),video=doc.createElement('video');
 const url=win.URL.createObjectURL(new win.Blob([payload.bytes],{type:'video/mp4'}));
 let fit=fitOpening(doc,video,payload.crop||0);
 let stopped=false,started=false,callback=0,fade=null;
 const native=typeof video.requestVideoFrameCallback==='function';
 const timeout=win.setTimeout(()=>finish(false),16000);
 function finish(ok){
  if(stopped)return;stopped=true;
  win.clearTimeout(timeout);
  if(native)video.cancelVideoFrameCallback(callback);else win.cancelAnimationFrame(callback);
  video.onended=video.onerror=video.onloadedmetadata=video.ontimeupdate=video.onwaiting=video.onplaying=null;
  fade?.cancel();
  video.pause();layer.remove();video.removeAttribute('src');video.load();win.URL.revokeObjectURL(url);
  done(ok);
 }
 // Run the fades on the compositor. Throttled video callbacks should never
 // leave a partially opaque last frame on screen as the decoder goes away.
 function frame(){
  if(stopped||video.readyState<2||!Number.isFinite(video.duration))return;
  const t=video.currentTime,d=video.duration;
  if(fit&&!fit())fit=null;
  if(!started){
   started=true;
   if(layer.animate&&d>fadeIn+fadeOut+endGuard){
    const ease='cubic-bezier(.333333,0,.666667,1)';
    fade=layer.animate([
     {opacity:0,offset:0,easing:ease},{opacity:1,offset:fadeIn/d},
     {opacity:1,offset:(d-fadeOut-endGuard)/d,easing:ease},{opacity:0,offset:(d-endGuard)/d},{opacity:0,offset:1}
    ],{duration:d*1000,fill:'both'});
    fade.currentTime=t*1000;
   }
   onStarted();
  }
  if(!fade)layer.style.opacity=String(frameOpacity(t,d));
  else if(Math.abs(Number(fade.currentTime)-t*1000)>90)fade.currentTime=t*1000;
 }
 layer.className='space-motion';layer.setAttribute('aria-hidden','true');layer.inert=true;layer.style.opacity='0';
 video.muted=true;video.defaultMuted=true;video.playsInline=true;video.disablePictureInPicture=true;
 video.disableRemotePlayback=true;video.preload='auto';video.tabIndex=-1;
 video.onloadedmetadata=()=>{
  if(video.videoWidth!==1280||video.videoHeight!==720||Math.abs(video.duration-10)>.15)finish(false);
 };
 video.onerror=()=>finish(false);
 video.onended=()=>finish(started);
 video.onwaiting=()=>fade?.pause();
 video.onplaying=()=>{if(fade?.playState==='paused')fade.play();};
 // Never run two detail passes during the entrance. Use the decoded video's
 // own compositor surface and evaluate the playback budget after warmup.
 let baseline,detailed=false,finishedChecking=false;
 video.ontimeupdate=()=>{
  if(started||video.currentTime>.08)frame();
  if(stopped||finishedChecking||video.currentTime<.6)return;
  const q=video.getVideoPlaybackQuality?.();
  if(!q){finishedChecking=true;return;}
  if(!baseline){
   const pixels=video.clientWidth*video.clientHeight*(win.devicePixelRatio||1)**2;
   detailed=pixels<=4608000&&!(win.navigator.deviceMemory<=2);
   if(detailed)video.style.filter='var(--space-video-filter,none)';
   baseline=q;
   return;
  }
  const frames=q.totalVideoFrames-baseline.totalVideoFrames;
  if(frames<24)return;
  const lost=q.droppedVideoFrames-baseline.droppedVideoFrames;
  baseline=q;
  if(lost*20<=frames)return;
  // Shed the filter first. If decoding remains too slow, use the native
  // cut on the next visit. Never download a second movie mid-playback.
  if(detailed){video.style.filter='none';detailed=false;return;}
  if(payload.fps===48)onOverload?.();
  finishedChecking=true;
 };
 layer.append(video);doc.body.prepend(layer);
 video.src=url;
 callback=native?video.requestVideoFrameCallback(frame):win.requestAnimationFrame(frame);
 video.play().catch(()=>finish(false));
 return ()=>finish(false);
}

export function setupWallpaperMotion(api,doc=document,{random=Math.random,now=Date.now,play=playOnce}={}){
 const win=doc.defaultView,body=doc.body,network=win.navigator.connection;
 let policy=motionPolicy(random),key='',epoch=0,timer=null,stop=null,pending=null,closed=false;
 let lastInput=now(),nextPlay=0,visible=true,preferNativeUntil=0;
 const covered=()=>Array.from(doc.querySelectorAll('dialog[open], [aria-modal="true"]:not([hidden]):not([aria-hidden="true"]), #system-windows .os-float-layer:not([hidden]) .os-float[data-window]'))
  .some(e=>e.getClientRects().length&&e.checkVisibility?.({checkVisibilityCSS:true})!==false);
 const eligible=()=>!closed&&visible&&!!key&&body.dataset.desktopPage==='home'&&body.dataset.form!=='folded'&&
  (!body.dataset.view||body.dataset.view==='home')&&body.classList.contains('has-space-background')&&
  !body.inert&&motionAllowed(doc)&&!covered();
 const cacheOnly=()=>win.navigator.onLine===false||network?.saveData===true||
  ['slow-2g','2g','3g'].includes(network?.effectiveType)||network?.type==='cellular';
 let restricted=cacheOnly();
 const preferNative=()=>{preferNativeUntil=now()+30*60*second;};
 const smoothPlayback=()=>now()>=preferNativeUntil&&!(win.navigator.deviceMemory<=2)&&
  !(win.navigator.hardwareConcurrency<=2)&&!!win.HTMLVideoElement?.prototype?.requestVideoFrameCallback;
 const send=p=>Promise.resolve(api.themeLibrary(p)).catch(()=>null);
 function invalidate(){
  ++epoch;win.clearTimeout(timer);timer=null;
  if(pending){pending=null;void send({action:'motion_cancel'});}
  const release=stop;stop=null;release?.();
 }
 function schedule(delay){
  if(!eligible()||timer!==null||stop||pending)return;
  timer=win.setTimeout(()=>{timer=null;void attempt();},Math.max(delay,nextPlay-now()));
 }
 function sync(){
  if(!eligible()){invalidate();return;}
  if(!pending&&!stop&&timer===null)schedule(policy.initial());
 }
 async function attempt(){
  if(!eligible())return;
  const idle=now()-lastInput;
  // The server and host own transfer budgets. A visible, quiet desktop need not
  // win a second probability gate, especially when playback is already local.
  if(idle<2200){schedule(2200-Math.max(0,idle)+Math.floor(random()*600));return;}
  const stamp=epoch,local=cacheOnly();
  restricted=local;
  pending={action:'motion',key,cacheOnly:local,smooth:smoothPlayback()};
  const payload=await send(pending);
  if(epoch!==stamp)return;
  pending=null;
  if(!eligible())return;
  // A reconnect during a disk read can use the normal idle delay on a miss.
  // Keep a late cache hit instead of fetching another copy.
  if(local&&!restricted&&payload?.ok&&payload.retry&&!payload.bytes){schedule(policy.initial());return;}
  if(!payload?.ok||payload.key!==key||!payload.bytes?.byteLength||payload.bytes.byteLength>8*1024*1024){
   schedule(Math.max(30000,payload?.retry||90000));return;
  }
  if(now()-lastInput<2200){schedule(policy.initial());return;}
  try{
   stop=play(doc,payload,()=>{
    if(epoch!==stamp)return;
    nextPlay=now()+policy.cooldown();
    void send({action:'motion_started',token:payload.token});
   },ok=>{
    if(epoch!==stamp)return;
    if(!ok&&payload.fps===48)preferNative();
    stop=null;schedule(ok?1000:180000);
   },preferNative);
  }catch{stop=null;schedule(180000);}
 }
 const input=()=>{
  lastInput=now();
  // Do not restart a timer or read layout on every keystroke. The pending
  // idle check rechecks the timestamp, including after a late download.
  if(!pending&&!stop)return;
  invalidate();sync();
 };
 const reconnect=()=>{
  // RTT and bandwidth changes alone must not postpone playback or reset a retry.
  const next=cacheOnly();
  if(next===restricted)return;
  restricted=next;
  if(pending&&!pending.cacheOnly&&restricted)invalidate();
  if(!stop&&!pending){win.clearTimeout(timer);timer=null;sync();}
 };
 const events=['pointerdown','keydown','wheel','touchstart','input','compositionupdate'];
 for(const e of events)doc.addEventListener(e,input,{passive:true,capture:true});
 const off=observeMotion(doc,sync);
 const surface=api.onSurfaceVisibility?.(v=>{visible=v===true||v?.visible===true;sync();});
 const watch=new win.MutationObserver(sync);
 watch.observe(body,{attributes:true,attributeFilter:['data-desktop-page','data-view','data-form','inert','class']});
 const coverSelector='dialog,[aria-modal],.os-float-layer,.os-float[data-window]';
 const overlay=new win.MutationObserver(changes=>{
  if(changes.some(e=>e.type==='attributes'?e.attributeName==='aria-modal'||e.target.matches(coverSelector):
    [...e.addedNodes,...e.removedNodes].some(n=>n.nodeType===1&&(n.matches(coverSelector)||n.childElementCount&&n.querySelector(coverSelector)))))sync();
 });
 network?.addEventListener?.('change',reconnect);
 win.addEventListener('online',reconnect);win.addEventListener('offline',reconnect);
 function close(){
  if(closed)return;
  closed=true;invalidate();watch.disconnect();overlay.disconnect();off();surface?.();
  for(const e of events)doc.removeEventListener(e,input,true);
  network?.removeEventListener?.('change',reconnect);
  win.removeEventListener('online',reconnect);win.removeEventListener('offline',reconnect);
  win.removeEventListener('pagehide',close);
 }
 win.addEventListener('pagehide',close,{once:true});
 return {
  update(profile){
   const next=keyOf(profile);
   if(next===key)return;
   invalidate();overlay.disconnect();key=next;nextPlay=0;policy=motionPolicy(random);lastInput=now();
   if(key)overlay.observe(body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','aria-modal','hidden','aria-hidden']});
   sync();
  },close
 };
}

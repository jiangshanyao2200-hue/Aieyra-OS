// AIDEBUG only. Profile our private desktop for short intervals. No production
// UI paths change and no user text, resources or URLs leave the process.
// An idle task may still be the foreground portrait. Only an ordinary
// (unmarked) idle instrument should resume movement on pointer entry.
function correctWake({resting,restAfter,mode,before,after,reduced}){
 if(resting!==true||restAfter!==false)return false;
 if(reduced||mode==='static')return before===0&&after===0;
 return (mode==='live'?before>0:mode==='idle'&&before===0)&&after>0;
}
const {setTimeout:delay}=require('node:timers/promises');
// Isolated renderer only. Mount a synthetic identity in the real desktop,
// then restore the same selection. No install and no settings transaction.
async function haloProbe(view){
 const result=await view(async()=>{
  const {haloRuntime}=await import('../../../Halo/runtime/desktop.mjs');
  const runtime=haloRuntime(document),initial=runtime.read(),surface=document.createElement('span');
  const reduced=document.body.classList.contains('reduce-motion');
  surface.className='role-ring';surface.dataset.state='idle';
  surface.style.cssText='position:fixed;left:120px;top:150px;width:56px;height:56px;z-index:600';
  const next=ms=>new Promise(r=>setTimeout(r,ms)),read=()=>{
   const active=surface.getAnimations({subtree:true}).filter(a=>a.playState==='running'&&a.effect?.getTiming().iterations===Infinity);
   return {state:surface.dataset.state,rest:document.body.hasAttribute('data-halo-rest'),
    count:active.length,first:active[0]?.currentTime,svg:surface.querySelectorAll('svg').length,
    custom:surface.querySelectorAll('svg.halo-custom').length,paused:surface.dataset.haloPaused};
  };
  const move=async()=>{
   await next(100);
   const a=read();await next(120);const b=read();
   return {...b,advancing:b.first>a.first};
  };
  try{
   document.body.append(surface);runtime.mount(surface);
   const classic=await move();
   runtime.apply({id:'local.aidebug',name:'验收样本',version:'1.0.0',digest:'0'.repeat(64),
    definition:{schema:'aieyra.halo/1',layers:[{id:'outer',shape:'ellipse',cx:50,cy:50,rx:46,ry:35,
     motion:{duration:1400,easing:'linear',frames:[{offset:0,rotate:0},{offset:1,rotate:360}]}}]}});
   const custom=await move();
   await next(7500);
   const settled=read();
   surface.dataset.state='tool';surface.dataset.effect='terminal';
   const busy=await move();
   document.body.classList.add('reduce-motion');await next(100);const quiet=read();
   document.body.classList.toggle('reduce-motion',reduced);
   surface.dataset.state='idle';const finish=await move();
   surface.style.display='none';await next(260);
   const gone=read();surface.style.display='block';const back=await move();
   runtime.apply(initial);const restored=await move();
   return {classic,custom,settled,busy,quiet,finish,gone,back,restored,reduce:reduced||matchMedia('(prefers-reduced-motion: reduce)').matches};
  }finally{
   document.body.classList.toggle('reduce-motion',reduced);
   runtime.apply(initial);surface.remove();
  }
 });
 const check=require('node:assert/strict'),v=result;
 check(v.classic.svg===1&&!v.classic.custom&&v.custom.custom===1&&v.restored.svg===1&&!v.restored.custom,JSON.stringify(v));
 check(v.settled.rest&&!v.settled.count&&!v.quiet.count&&v.gone.paused==='true'&&!v.gone.count,JSON.stringify(v));
 if(!v.reduce)for(const p of [v.classic,v.custom,v.busy,v.finish,v.back,v.restored])check(p.advancing&&p.svg===1,JSON.stringify(v));
 return result;
}

module.exports=async({view,home,phase})=>{
 const {app,webContents}=require('electron');
 const list=()=>webContents.getAllWebContents().filter(c=>!c.isDestroyed()).map(c=>({home:home.id===c.id,id:c.id,type:c.getType(),pid:c.getOSProcessId()}));
 const {fileURLToPath}=require('node:url'),path=require('node:path');
 const root=path.resolve(__dirname,'../..');
 async function auxiliary(mode){
  const rows=[];
  for(const w of webContents.getAllWebContents()){
   if(w.isDestroyed()||w.id===home.id)continue;
   const u=w.getURL();
   if(!u.startsWith('file:'))continue;
   const f=path.relative(root,fileURLToPath(u));
   if(f.startsWith('..')||path.isAbsolute(f)||!f.endsWith('.html'))continue;
   const data=await w.executeJavaScript(`(()=>{
    const key='__hubAuxiliaryEnergy',mode=${JSON.stringify(mode)};
    if(mode==='wake'){
     const item=[...document.querySelectorAll('.halo-surface[data-state=idle]')].find(el=>el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}));
     if(!item||document.hidden)return null;
     const busy=()=>item.getAnimations({subtree:true}).filter(a=>a.playState==='running').length;
     const kind=item.dataset.haloLive==='true'?'live':item.dataset.haloLive==='false'?'static':'idle';
     const resting=document.body.hasAttribute('data-halo-rest'),before=busy();
     item.dispatchEvent(new PointerEvent('pointerover',{bubbles:true}));
     return {mode:kind,resting,before,after:busy(),restAfter:document.body.hasAttribute('data-halo-rest'),
      reduced:document.body.classList.contains('reduce-motion')||matchMedia('(prefers-reduced-motion:reduce)').matches};
    }
    if(mode==='portrait'){
     // Pause only the running inner arcs, not the outer pulse or other views.
     const anim=document.getAnimations().filter(a=>a.playState==='running'&&
      a.effect?.target?.matches?.('.halo-surface[data-state=idle][data-halo-live=true] .halo :is(.halo-flow,.halo-edge)'));
     if(!anim.length||document.hidden)return null;
     window[key+'Rim']=anim;
     for(const a of anim)a.pause();
     return {names:anim.map(a=>a.animationName),arcs:anim.length};
    }
    if(mode==='resume'&&window[key+'Rim']){
     for(const a of window[key+'Rim'])if(a.playState==='paused')a.play();
     delete window[key+'Rim'];
    }
    if(mode==='pause'){
     const anim=document.getAnimations().filter(a=>a.playState==='running');
     const info={hidden:document.hidden,resting:document.body.hasAttribute('data-halo-rest'),stage:document.body?.dataset.view,targets:anim.slice(0,14).map(a=>[a.animationName||a.id,a.effect?.target?.tagName,a.effect?.target?.id]),
       videos:document.querySelectorAll('video').length,canvases:document.querySelectorAll('canvas').length};
     const track={anim,frames:0,raf:window.requestAnimationFrame};
     window[key]=track;
     window.requestAnimationFrame=function(fn){track.frames++;return track.raf.call(this,fn);};
     for(const a of anim)a.pause();
     return info;
    }
    if(mode==='resume'&&window[key]){
     const track=window[key];window.requestAnimationFrame=track.raf;
     for(const a of track.anim)if(a.playState==='paused')a.play();
     delete window[key];return {frames:track.frames};
    }
   })()`).catch(()=>null);
   if(data)rows.push({id:w.id,pid:w.getOSProcessId(),file:path.basename(f),...data});
  }
  return rows;
 }
 const sample=()=>app.getAppMetrics().map(p=>({type:p.type,pid:p.pid,cpu:p.cpu.cumulativeCPUUsage,working:p.memory.workingSetSize}));
 await delay(1700);
 const first=await view(()=>{
  const anim=document.getAnimations().filter(a=>a.playState==='running');
  const who=el=>el?[el.tagName,el.id,...el.classList].join('.').slice(0,96):'';
  const describe=a=>({name:a.animationName||a.transitionProperty||a.id,target:who(a.effect?.target),
   visible:a.effect?.target?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}),repeat:a.effect?.getTiming().iterations===Infinity});
  const videos=[...document.querySelectorAll('video')].map(v=>[who(v), v.paused, v.checkVisibility()]);
  const canvases=[...document.querySelectorAll('canvas')].map(v=>[who(v),v.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})]);
  const nodes={},frames={},raf=window.requestAnimationFrame;
  window.requestAnimationFrame=function(cb){
   const trace=new Error().stack.split('\n').slice(2,5).map(s=>s.slice(s.lastIndexOf('/')+1)).join(' ').slice(0,94);
   frames[trace]=(frames[trace]||0)+1;
   return raf.call(this,cb);
  };
  const mo=new MutationObserver(records=>{
   for(const rec of records){const k=who(rec.target.nodeType===1?rec.target:rec.target.parentElement);nodes[k]=(nodes[k]||0)+1;}
  });
  mo.observe(document.body,{subtree:true,attributes:true,childList:true,characterData:true});
  window.__hubEnergySample={anim,frames,nodes,mo,raf};
  return {running:anim.slice(0,30).map(describe),videos,canvases};
 });
 const samples=[],pages=list();
 try{
  for(const mode of ['normal','animations-paused','portrait-paused','aux-paused','no-ui','restored']){
   phase('测量空闲时的进程占用，'+mode);
   if(mode==='portrait-paused')first.portraits=await auxiliary('portrait');
   if(mode==='aux-paused')first.auxiliary=await auxiliary('pause');
   if(mode==='restored'){
    first.stats=await auxiliary('resume');
    first.wake=await auxiliary('wake');
   }
   await view(mode=>{
    const state=window.__hubEnergySample;
    if(mode==='animations-paused'){
     for(const a of state.anim)if(a.playState==='running')a.pause();
    }
    if(mode==='no-ui'){
     const style=state.style=document.createElement('style');
     style.textContent='body{visibility:hidden!important;opacity:0!important}';
     document.head.append(style);
    }
    if(mode==='restored'){
     state.style.remove();
     for(const a of state.anim)if(a.playState==='paused')a.play();
    }
   },mode);
   await delay(630);
   const time=performance.now(),a=sample();await delay(4200);const b=sample();
   const spent=a.map(p=>[p.type,p.pid,Math.round(1000*((b.find(n=>n.pid===p.pid)?.cpu??p.cpu)-p.cpu))]);
   samples.push({mode,elapsed:Math.round(performance.now()-time),spent});
  }
 }finally{
  await auxiliary('resume');
  const last=await view(()=>{
   const state=window.__hubEnergySample;
   state.mo.disconnect();window.requestAnimationFrame=state.raf;
   state.style?.remove();
   for(const a of state.anim)if(a.playState==='paused')a.play();
   delete window.__hubEnergySample;
   return {frames:state.frames,nodes:Object.entries(state.nodes).sort((a,b)=>b[1]-a[1]).slice(0,30)};
  });
  Object.assign(first,last);
 }
 const check=require('node:assert/strict');
 const active=first.wake?.filter(x=>x.file==='conversation.html'||x.file==='folded-overlay.html')||[];
 check(active.length&&active.every(correctWake),JSON.stringify(first.wake));
 if(active.some(x=>x.file==='folded-overlay.html')){
  phase('经典与自定义光圈，静息、工作、可见与减少动效');
  first.halo=await haloProbe(view);
 }
 return {pages,samples,...first};
};
module.exports.correctWake=correctWake;

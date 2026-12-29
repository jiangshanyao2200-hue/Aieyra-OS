// AI-CHAIN: hub.map -> hub.entry | Verify effective keyboard access, renderer activity and resume. | center | center.neural, center.entry, center.wheel
'use strict';
const assert=require('node:assert/strict');
const {app,screen}=require('electron');
const {setTimeout:delay}=require('node:timers/promises');

// An opt-in, off-screen test. Open real read-only content using the page's
// own key handlers. The driving events are synthetic and never leave Chromium.
async function inventory({view,phase,picture}){
 phase('减少动效，逐一核对所有节点的首屏图示、宽度和返回');
 const report=await view(async()=>{
  const page=document.getElementById('hub-view'),stage=page.querySelector('.hub-stage');
  const graph=stage.querySelector('.hub-network'),card=document.getElementById('hub-node-card');
  const body=document.getElementById('hub-doc-view'),original=document.body.classList.contains('reduce-motion');
  const ids=[...graph.querySelectorAll('.hub-neuron')].map(o=>o.dataset.node);
  const bad=[],seen=[],start=performance.now(),frame=()=>new Promise(r=>requestAnimationFrame(r));
  const key=(el,name)=>el.dispatchEvent(new KeyboardEvent('keydown',{key:name,bubbles:true,cancelable:true}));
  const top=()=>[graph.dataset.zoom,graph.dataset.pan,stage.dataset.travel].join('|');
  const before=top();
  function find(id){return graph.querySelector('.hub-neuron[data-node="'+CSS.escape(id)+'"]');}
  async function activate(item){
   const id=item.dataset.node,label=item.getAttribute('aria-label');
   item.focus({preventScroll:true});
   if(document.activeElement!==item||item.tabIndex<0||item.getAttribute('role')!=='button')bad.push([id,'focus']);
   key(item,'Enter');
   const t=performance.now();
   const heart=item.hasAttribute('data-heart');
   const growth=id==='hub.growth';
   const material=item.dataset.kind==='function-card'?'.hub-function-card[aria-label] section':
    item.dataset.kind==='motion-sample'?'.hub-motion-sample .hms-stage[inert] > *':
    id==='hub.library'?'.hub-material-report[data-shelf=ui] .hub-shelf-demo[inert]':
    id==='hub.functions'?'.hub-material-report[data-shelf=function] .hub-shelf-templates .hub-shelf-row':null;
   const visual=()=>heart?card.querySelector('.hq-sense-brief strong'):growth?body.querySelector('#hub-growth :is(.hg-hero,.hg-empty)'):body.querySelector(material||'.hub-page-cover,.hub-scene .hv-stage');
   while(!visual()&&performance.now()-t<1250)await frame();
   const surface=visual(),current=card.querySelector('.hub-card-name').textContent,at=(heart?card.querySelector('.hq-content'):body)?.textContent?.trim()||'';
   if(!label||current!==label||!at||!surface||!surface.checkVisibility()||!card.checkVisibility({checkVisibilityCSS:true})||card.inert)bad.push([id,'read',current,at.length]);
   if(surface&&surface.scrollWidth>surface.clientWidth+2)bad.push([id,'sample-width',surface.scrollWidth,surface.clientWidth]);
   const actions=[...body.querySelectorAll('button,a[href],input,select,details,summary,[role=button],[aria-expanded]')].filter(n=>!n.closest('[inert]'));
   const unsupported=actions;
   const buttons=card.querySelectorAll('.hub-block-head button'),back=buttons[0];
   const r=back?.getBoundingClientRect(),title=card.querySelector('.hub-card-name').getBoundingClientRect();
   if(buttons.length!==1||back.id!=='hub-back-fab'||!back.checkVisibility()||back.disabled||
    back.getAttribute('aria-label')!=='返回地图'||!back.querySelector('svg path')||r.left>=title.left||
    Math.abs(r.top+r.height/2-title.top-title.height/2)>=2)bad.push([id,'back alignment']);
   if(unsupported.length||card.querySelector('.hub-open-guide,#hub-viz-toggle,#hub-module-toggle'))bad.push([id,'action',unsupported[0]?.outerHTML.slice(0,96)]);
   if(!heart&&!body.querySelector(growth?'#hub-growth :is(.hg-hero,.hg-empty)':material||'.hub-inline-facts,.hub-reading,.city-source'))bad.push([id,'empty']);
   if(heart&&!['history','observed','outcomes','supply','global'].every(name=>body.querySelector('.hq-'+name)))bad.push([id,'missing']);
   if(item.dataset.kind==='lib-comp'&&!surface?.inert)bad.push([id,'active component']);
   const header=card.querySelector('.hub-block-head');
   const overflow=header.scrollWidth-header.clientWidth;
   if(overflow>2)bad.push([id,'header',overflow]);
   seen.push({id,length:at.length,ms:Math.round(performance.now()-t)});
  }
  try{
   document.body.classList.add('reduce-motion');
   await frame();
   for(const id of ids){
    const n=find(id);
    if(!n){bad.push([id,'missing']);continue;}
    await activate(n);
    key(document.activeElement,'Escape');
    await frame();
    if(!card.hidden||top()!==before||page.hidden){bad.push([id,'back',top(),before]);break;}
   }
  }finally{document.body.classList.toggle('reduce-motion',original);}
  return {bad,registered:ids.length,seen,ms:Math.round(performance.now()-start),before,after:top()};
 });
 if(report.bad.length)await picture();
 assert.equal(report.bad.length,0,JSON.stringify(report.bad.slice(0,12)));
 assert(report.seen.length>130&&report.seen.length===report.registered,JSON.stringify([report.seen.length,report.registered]));
 assert.equal(report.before,report.after);
 return report;
}

async function idle({view,home,owner,gpuMemory,phase,hidden}){
 phase((hidden?'隐藏在会话下方':'全景静止')+'，60 秒观测，保留正常业务刷新');
 await delay(800);
 const sample=()=>{
  const all=app.getAppMetrics(),renderer=all.find(p=>p.pid===home.getOSProcessId());
  const usage=p=>({cpuSeconds:p?.cpu.cumulativeCPUUsage,workingKiB:p?.memory.workingSetSize});
  return {renderer:usage(renderer),gpu:usage(all.find(p=>p.type==='GPU')),
          processes:all.length,workingKiB:all.reduce((n,p)=>n+p.memory.workingSetSize,0)};
 };
 const gpuStart=await gpuMemory(),before=sample();
 const data=await view(async()=>{
  const el=document.getElementById('hub-view'),w=el.querySelector('.hub-world');
  const raf=window.requestAnimationFrame,clock=()=>performance.now();
  const start=clock(),startPose=w.style.transform,sources={};
  const running=()=>{const c=el.querySelector('.hub-volume')?.dataset;return {pulses:+c.activePulses||0,ripples:+c.activeRipples||0,running:c.rafRunning==='true'};};
  const initial=running();
  let requested=0,last=0,total=0,mutations=0,late=0,raster=0;
  const proto=CanvasRenderingContext2D.prototype,clear=proto.clearRect;
  proto.clearRect=function(...args){
   if(el.contains(this.canvas))raster++;
   return Reflect.apply(clear,this,args);
  };
  const mo=new MutationObserver(changes=>{
   mutations+=changes.length;
   if(clock()-start>3000)late+=changes.length;
  });
  mo.observe(w,{attributes:true,subtree:true,childList:true});
  window.requestAnimationFrame=function(fn){
   total++;
   const stack=new Error().stack;
   if(/AIDEBUG\/(?:map|neural-)|infinite-canvas|spatial-domain/.test(stack)){
    const from=stack.match(/(?:map|neural-[a-z-]+|infinite-canvas|spatial-domain)\.mjs:\d+/)?.[0]||'other';
    sources[from]=(sources[from]||0)+1;
    requested++;last=clock()-start;
   }
   return raf.call(this,fn);
  };
  try{
   await new Promise(r=>setTimeout(r,60070));
   return {hidden:!el.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}),duration:Math.round(clock()-start),
    initial,final:running(),sources,requested,last:Math.round(last),total,mutations,late,raster,still:startPose===w.style.transform,
    loops:w.getAnimations({subtree:true}).filter(a=>a.playState==='running'&&a.effect?.getTiming().iterations===Infinity).length,
    signals:el.querySelector('[data-raf-running]')?.dataset.rafRunning};
  }finally{window.requestAnimationFrame=raf;proto.clearRect=clear;mo.disconnect();}
 });
 const after=sample(),gpuEnd=await gpuMemory();
 const display=screen.getDisplayMatching(owner.getBounds());
 const result={data,before,after,gpuStart,gpuEnd,display:{scale:display.scaleFactor,rate:display.displayFrequency,size:display.size}};
 assert(data.hidden===hidden&&data.duration>=60000&&data.still&&!data.loops&&data.signals!=='true',JSON.stringify(data));
 // A scheduled status refresh may repaint changed nodes. It may never
 // keep a continuous draw loop running or schedule work while hidden.
 assert(data.requested<=(hidden?0:3)&&data.raster<=(hidden?0:6),JSON.stringify(data));
 return result;
}
module.exports={inventory,idle};

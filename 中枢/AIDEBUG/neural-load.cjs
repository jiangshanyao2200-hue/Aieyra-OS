'use strict';
// Isolated desktop only. No second window. Reading process counters is optional.
const {app}=require('electron');
const wire=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');
async function bounded(job,ms,reason,optional=false){
 let timer;
 try{return await Promise.race([job,new Promise((resolve,reject)=>{
   timer=setTimeout(()=>optional?resolve({reason}):reject(Error(reason)),ms);
 })]);}finally{clearTimeout(timer);}
}
module.exports=async function sampleRenderer(home,phase,gpuMemory){
 const software=process.env.AIEYRA_AIDEBUG_SOFTWARE==='1';
 phase('仅读取当前进程图形加速状态');
 const details=app.getGPUFeatureStatus(),info=await bounded(app.getGPUInfo('basic').catch(()=>null),2400,'adapter query timeout',true);
 const config={software,composition:details.gpu_compositing,canvas:details['2d_canvas'],
   vendors:info?.gpuDevice?.map(({vendorId,deviceId,active})=>({vendorId,deviceId,active}))||[]};
 const scenes=[];
 for(const copies of [1,3,10]){
  phase('平移缩放绘制压力 '+copies+' 倍');
  const drawing=wire.evaluate(home,async copies=>{
   const {spaceLens,fibrePath}=await import('../../../../../中枢/AIDEBUG/neural-space.mjs');
   const {createNeuralRenderer}=await import('../../../../../中枢/AIDEBUG/neural-renderer.mjs');
   const actual=document.querySelector('.hub-volume');
   const {width:w,height:h}=document.querySelector('svg.hub-network').viewBox.baseVal;
   const nodes=new Map();
   for(const el of document.querySelectorAll('.hub-neuron')){
    const [x,y,radius]=el.dataset.world.split(',').map(Number);
    const p={x,y,radius,zone:el.dataset.zone,color:el.style.getPropertyValue('--node-accent'),
     region:el.hasAttribute('data-region')};
    nodes.set(el.dataset.node,p);
   }
   const edges=[...document.querySelectorAll('.hub-edges path.hub-synapse')].map(el=>{
    const {from,to,state,cross}=el.dataset;
    return {from,to,state,cross:cross==='true',membership:el.hasAttribute('data-membership')};
   });
   const canvas=document.createElement('canvas');
   canvas.width=actual.width;canvas.height=actual.height;
   const renderer=createNeuralRenderer(canvas,()=>{});
   const cols=Math.ceil(Math.sqrt(copies)),rows=Math.ceil(copies/cols);
   const sites=new Map(),wires=[];
   for(let tile=0;tile<copies;tile++){
    const key=id=>tile+':'+id,dx=tile%cols*w,dy=Math.floor(tile/cols)*h;
    for(const [id,p] of nodes)sites.set(key(id),{...p,x:p.x+dx,y:p.y+dy});
    for(const e of edges){
     const from=key(e.from),to=key(e.to);
     wires.push({...e,from,to,path:fibrePath(sites.get(from),sites.get(to),e.membership)});
    }
   }
   const width=actual.width,height=actual.height,scale=Math.min(width/(cols*w),height/(rows*h));
   const viewport={width,height,x:(width-w*cols*scale)/2,y:(height-h*rows*scale)/2,scale,ratio:1,relative:2};
   try{
    renderer.load(sites,wires);
    const ctx=canvas.getContext('2d');
    if(!ctx)throw Error('二维压力采样无法建立画布');
    const ms=[],draw=[];
    let last=0;
    for(let i=0;i<22;i++){
     const t=await new Promise(r=>requestAnimationFrame(r));
     const start=performance.now(),lens=spaceLens(cols*w/2,rows*h/2,{x:i*4,dolly:18*(i<11?i:21-i)});
     renderer.paint(lens,viewport);
     // Include readback in draw time, so queued work cannot look like a completed frame.
     ctx.getImageData(0,0,1,1);
     if(ctx.isContextLost()||Number(canvas.dataset.baseFrame)!==i+1)throw Error('二维压力采样丢帧');
     if(i>3){draw.push(performance.now()-start);ms.push(t-last);}
     last=t;
    }
    const fps=1000*ms.length/ms.reduce((a,b)=>a+b,0);
    const summary=a=>a.sort((x,y)=>x-y).filter((_,j)=>j===8||j===16||j===17).map(v=>+v.toFixed(2));
    const results=[{frames:ms.length,fps:+fps.toFixed(1),frameMs:summary(ms),drawMs:summary(draw)}];
    return {copies,count:nodes.size*copies,edges:edges.length*copies,results,renderer:'canvas2d',tiled:true};
   }finally{renderer.dispose();canvas.width=canvas.height=1;}
  },copies);
  // The counter refers to this isolated app process, never all other windows.
  const [frame,bytes]=await Promise.all([
   bounded(drawing,17400,'平移缩放采样未完成，倍率 '+copies),
   bounded(gpuMemory(),5200,'GPU memory sampling timed out',true)
  ]);
  scenes.push({...frame,bytes});
 }
 return {config,scenes};
};

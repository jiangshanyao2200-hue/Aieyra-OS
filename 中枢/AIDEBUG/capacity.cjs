'use strict';
// AIDEBUG uses a separate Windows desktop and profile. Only generated artwork
// and local window commands run here. No provider or user clipboard access.
const assert=require('node:assert/strict');
const {setTimeout:delay}=require('node:timers/promises');
const {app,screen}=require('electron');
const wire=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');
const {cpus,totalmem}=require('node:os');
const memory=()=>{
 const procs=app.getAppMetrics();
 const sum=k=>Math.round(procs.reduce((n,p)=>n+k(p),0)*100)/100;
 const cpuMeasured=procs.every(p=>Number.isFinite(p.cpu.cumulativeCPUUsage));
 return {workingMiB:sum(p=>p.memory.workingSetSize/1024),cpu:sum(p=>p.cpu.percentCPUUsage),processes:procs.length,
  cpuSeconds:cpuMeasured?sum(p=>p.cpu.cumulativeCPUUsage):null,
  gpuProcessCPUSeconds:cpuMeasured&&procs.some(p=>p.type==='GPU')?sum(p=>p.type==='GPU'?p.cpu.cumulativeCPUUsage:0):null};
};
const report=values=>{
 const list=values.toSorted((a,b)=>a-b);
 const value=p=>Math.round(list[Math.max(0,Math.ceil(list.length*p)-1)]*100)/100;
 return {n:list.length,p50:value(.5),p95:value(.95),p99:value(.99),max:value(1),over50:list.filter(n=>n>50).length};
};
module.exports=async({home,config,check,probe,handlers,picture,gpuMemory,size})=>{
 assert.equal(process.env.AIEYRA_FOREGROUND_DEMO,config);
 const view=(fn,p)=>wire.evaluate(home,fn,p),click=(selector,ms=220)=>probe.command({op:'click',selector,ms});
 const original=handlers.get('workspaceCanvas');
 const previews=new Set();
 const canvas=async(action,args={})=>{
  const r=await original({action,...args});
  if(!r.ok)throw Error(r.error?.message||r.error);
  return r.value;
 };
 const projects=new Map();let fixture;
 const {createScene,addImage}=await import('../../核心/OS/Program/workspace/scene.mjs');
 handlers.set('workspaceCanvas',async (q,...rest)=>{
  if(q.action==='open'&&fixture)q={...q,projectId:fixture};
  if(q.action==='preview')previews.add(q.file);
  if(['submit','run','clipboard','copy'].includes(q.action))throw Error('本场景不访问模型和剪贴板');
  return original(q,...rest);
 });
 try {
  // AI-CHECK: capacity.seed | function | high
  await check('capacity.seed',async phase=>{
   const sizeWide=await size.set(1180);
   phase('准备三份等间距混合尺寸样本');
   const images=await view(()=>[320,480,832,1280,2048,4096].map((w,i)=>{
    const c=document.createElement('canvas');c.width=w;c.height=i%2?w*.625:w*1.2;
    const g=c.getContext('2d'),sky=g.createLinearGradient(0,0,w,c.height);
    sky.addColorStop(0,['#294960','#794d6a','#915435','#497d77','#494070','#006885'][i]);
    sky.addColorStop(1,'#e7be9a');g.fillStyle=sky;g.fillRect(0,0,w,c.height);
    g.fillStyle='#ffe5ae';g.beginPath();g.arc(w*.64,c.height*.37,w*.12,0,Math.PI*2);g.fill();
    for(let j=0;j<3;j++){
     g.fillStyle=['#476378','#294659','#152339'][j];g.beginPath();g.moveTo(0,c.height);
     for(let x=0;x<=w;x+=3)g.lineTo(x,c.height*(.59+.115*j+.061*Math.cos(12*x/w+j*i)));
     g.lineTo(w,c.height);g.fill();
    }
    return c.toDataURL('image/png').split(',')[1];
   }));
   for(const n of [2000,500,50]){
    const {current:projectId}=await canvas('open',{create:true,name:'样本 '+n});
    const scene=createScene(projectId),media=[];
    for(const [i,raw] of images.entries()){
     media.push(await canvas('import',{projectId,bytes:Buffer.from(raw,'base64'),point:{x:0,y:0},surfaceTarget:'workspace-canvas',name:'练习 '+(i+1)+'.png'}));
    }
    for(let i=0;i<n;i++)addImage(scene,media[i%media.length],{x:340+(i%50)*212,y:94+Math.floor(i/50)*218});
    await canvas('save',{projectId,scene,revision:0});
    projects.set(n,projectId);
   }
   const d=screen.getPrimaryDisplay();
   return {sizeWide,display:{width:d.size.width,height:d.size.height,scale:d.scaleFactor,hz:d.displayFrequency},
     cpu:cpus()[0]?.model,threads:cpus().length,systemMiB:Math.round(totalmem()/1048576),canvas:app.getGPUFeatureStatus()['2d_canvas'],sources:images.length};
  });
  // AI-CHECK: capacity.workspace | motion | high
  await check('capacity.workspace',async phase=>{
   const series=[];
   for(const count of [50,500,2000]){
    phase('实际画布 '+count+' 件，滚轮缩放和平移');
    const project=fixture=projects.get(count);
    if(count!==50){
     await click('#dock-home',450);
     const loaded=require('node:events').once(home,'did-finish-load',{signal:AbortSignal.timeout(12000)});
     home.reload();await loaded;
     await wire.waitFor('首页启动器恢复',()=>view(()=>document.body.dataset.view==='home'&&!!document.querySelector('#launch-terminal')),10000);
    }
    const t=performance.now();
    await click('#dock-workspace',0);
    await wire.waitFor('项目及首图显示',()=>view(id=>document.querySelector('#workspace-module-view')?.dataset.projectId===id&&
      [...document.querySelectorAll('.ws-card img')].some(img=>img.naturalWidth>0),project),14000);
    const firstImageMs=Math.round(performance.now()-t);
    await delay(340);
    const times=[],feedback=[],cycles=[];
    for(let k=0;k<3;k++){
     const frames=await view(async()=>{
      const viewport=document.querySelector('#workspace-module-view .canvas-surface'),world=viewport.querySelector('.workspace-world');
      const tick=()=>new Promise(resolve=>requestAnimationFrame(resolve)),samples=[],input=[];
      const r=viewport.getBoundingClientRect();
      let last=await tick(),moved=0;
      for(let i=0;i<36;i++){
       const at=performance.now(),prior=world.style.transform;
       viewport.dispatchEvent(new WheelEvent('wheel',{deltaY:i<18?24:-24,clientX:r.x+r.width*.65,clientY:r.y+r.height*.5,cancelable:true,bubbles:true}));
       const now=await tick();
       samples.push(now-last);last=now;
       if(prior!==world.style.transform){moved++;input.push(performance.now()-at);}
      }
      await new Promise(r=>setTimeout(r,230));
      return {samples,input,moved,rendered:world.querySelectorAll('.ws-card').length,decoded:world.querySelectorAll('img[src]').length};
     });
     assert(frames.moved>20,JSON.stringify(frames));
     times.push(...frames.samples);feedback.push(...frames.input);cycles.push(report(frames.samples));
    }
    const at=await view(()=>{
     const root=document.getElementById('workspace-module-view'),v=root.querySelector('.canvas-surface'),box=v.getBoundingClientRect();
     for(let x=box.right-45;x>box.left+400;x-=15)for(let y=box.top+85;y<box.bottom-72;y+=32){
      const el=document.elementFromPoint(x,y);
      if(v.contains(el)&&!el.closest('button,[data-canvas-object],input,[data-canvas-input]'))return {x:Math.floor(x),y:Math.floor(y),before:v.querySelector('.workspace-world').style.transform};
     }
    });
    assert(at,'未找到空白拖动起点');
    const pan=(type,dx)=>home.sendInputEvent({type,x:at.x-dx,y:at.y,button:'left',clickCount:1,modifiers:type==='mouseUp'?[]:['leftButtonDown']});
    const span=await view(()=>{const ticks=[];window.__panTicks=ticks;const sample=t=>{if(window.__panTicks!==ticks)return;ticks.push(t);requestAnimationFrame(sample);};requestAnimationFrame(sample);return innerWidth;});
    pan('mouseDown',0);
    for(let i=1;i<=32;i++){pan('mouseMove',Math.round(i*span*.016));await delay(12);}
    pan('mouseUp',Math.round(span*.512));await delay(200);
    const state=await view(()=>{
     const ticks=window.__panTicks;delete window.__panTicks;
     const world=document.querySelector('.workspace-world');
     return {transform:world.style.transform,intervals:ticks.slice(1).map((x,i)=>x-ticks[i]),rendered:world.querySelectorAll('.ws-card').length,
      loaded:world.querySelectorAll('.ws-card img[src]').length,focus:document.activeElement?.className};
    });
    assert.notEqual(state.transform,at.before);
    const {intervals,...visible}=state;
    assert(visible.rendered&&visible.loaded&&intervals.length);
    if(count>=500)assert(visible.rendered<160&&visible.loaded<=visible.rendered,JSON.stringify(visible));
    const data={count,firstImageMs,zoom:report(times),cycles,pan:report(intervals),feedback:report(feedback),...visible,process:memory(),gpu:await gpuMemory()};
    if(count===2000)data.capture=await picture();
    if(process.env.AIEYRA_AIDEBUG_FRAME_DETAIL==='1')data.frameIntervals=times.map(t=>Number(t.toFixed(2)));
    if(count===500){
     phase('检查大档案按编号定位，缩放与导航期间不挂载旧坐标层');
     const probeNumber=await view(()=>{
      const v=document.querySelector('.workspace-viewport');
      v.focus({preventScroll:true});
      return {focused:document.activeElement===v,retired:!document.querySelector('.ws-ruler,.ws-grid'),
       numbers:[...v.querySelectorAll('.ws-card[data-number]')].map(n=>n.dataset.number).slice(0,5)};
     });
     assert(probeNumber.focused&&probeNumber.retired&&probeNumber.numbers.length,JSON.stringify(probeNumber));
     await probe.command({op:'key',key:'g',modifiers:['control'],ms:230});
     await wire.waitFor('编号输入框',()=>view(()=>document.activeElement===document.querySelector('.ws-goto')&&!document.activeElement.hidden),3500);
     await probe.command({op:'type',selector:'.ws-goto',text:'A-500'});
     await probe.command({op:'key',key:'Enter',ms:400});
     await wire.waitFor('第 500 张图片已进入视野',()=>view(()=>{
      const card=document.querySelector('.ws-card[data-number="A-500"]'),r=card?.getBoundingClientRect();
      return r&&r.left<innerWidth&&r.right>0&&r.top<innerHeight&&r.bottom>0&&document.querySelector('.ws-goto').hidden&&
       !document.querySelector('.ws-ruler,.ws-grid');
     }),6000);
     data.numberLookup={...probeNumber,located:'A-500'};
    }
    series.push(data);
   }
   return {series,previewFiles:previews.size};
  });
  // AI-CHECK: capacity.sleep | motion | high
  await check('capacity.sleep',async phase=>{
   phase('切回首页，在后台保留大项目 60 秒');
   await click('#dock-home',650);
   assert(await view(()=>document.body.dataset.view==='home'));
   const before=memory(),gpuBefore=await gpuMemory();
   const idle=await require('./workspace-rest.cjs')(view,'hidden');
   const after=memory(),gpuAfter=await gpuMemory();
   await click('#dock-workspace',550);
   await wire.waitFor('恢复原相机及图像',()=>view(at=>document.querySelector('.workspace-world')?.style.transform===at&&
     [...document.querySelectorAll('.ws-card img')].some(img=>img.naturalWidth>0),idle.at),8000);
   await click('#dock-home',600);
   return {idle,before,after,gpuBefore,gpuAfter};
  });
  // AI-CHECK: capacity.windows | motion | high
  await check('capacity.windows',async phase=>{
   const recent=[],feedback=[],observed=[],dispatch=[],firstFrames=[];
   phase('工具库窗口反复打开、移动、最小化、恢复、关闭');
   const base=memory(),geom=()=>view(()=>{
    const frame=document.querySelector('[data-window=library]'),r=frame?.querySelector('.os-caption')?.getBoundingClientRect();
    if(!r||!r.width)return null;
    return {x:Math.floor(r.x+r.width*.43),y:Math.floor(r.y+r.height/2),left:r.left};
   });
   for(let i=0;i<30;i++){
    const start=performance.now();
    const firstVisible=await view(async()=>{
     const t=performance.now();
     document.getElementById('launch-library').click();
     const clicked=performance.now()-t;
     let first;
     while(performance.now()-t<3900){
      await new Promise(r=>requestAnimationFrame(r));
      first??=performance.now()-t;
      const node=document.querySelector('[data-window=library] .os-caption');
      if(node?.checkVisibility({checkOpacity:true})&&node.getBoundingClientRect().width>0)return {clicked,first,elapsed:performance.now()-t};
     }
     return null;
    });
    assert(Number.isFinite(firstVisible?.elapsed),'工具库没有可见首帧');
    feedback.push(firstVisible.elapsed);dispatch.push(firstVisible.clicked);firstFrames.push(firstVisible.first);
    await wire.waitFor('窗口首帧',geom,4000);
    observed.push(performance.now()-start);
    await delay(270);
    const at=await geom();
    const dx=i%2?-22:22;
    const mouse=(type,delta)=>home.sendInputEvent({type,x:at.x+delta,y:at.y,button:'left',clickCount:1,modifiers:type==='mouseUp'?[]:['leftButtonDown']});
    mouse('mouseDown',0);mouse('mouseMove',dx);mouse('mouseUp',dx);await delay(65);
    const to=await geom();
    if(i%5===0){
     assert.notEqual(at.left,to.left,'标题栏没有移动');
     await view(()=>document.querySelector('[data-window=library] [data-window-action=minimize]').click());await delay(310);
     await view(()=>document.getElementById('launch-library').click());await delay(310);
    }
    await view(()=>document.querySelector('[data-window=library] [data-window-action=close]').click());
    await wire.waitFor('窗口与对应任务已释放',()=>view(()=>!document.querySelector('[data-window=library],#launch-library[data-running],.os-float-layer')),3500);
    if(i%5===4)recent.push({cycle:i+1,...memory(),nodes:await view(()=>document.querySelectorAll('#system-windows *').length)});
   }
   return {base,recent,feedback:report(feedback),dispatch:report(dispatch),firstFrames:report(firstFrames),first:feedback[0],probeRoundTrip:report(observed)};
  });
 } finally{handlers.set('workspaceCanvas',original);size.restore();}
};

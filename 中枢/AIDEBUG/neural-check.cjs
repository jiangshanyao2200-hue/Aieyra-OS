// AI-CHAIN: hub.map -> core.image-service | Test restart reconciliation on a fresh, isolated project with synthetic data. | center | center.neural
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const path=require('node:path');
const {setTimeout:delay}=require('node:timers/promises');
const {privatePath}=require('../../核心/OS/Client/Desktop/src/paths.cjs');
const wire=require('../../核心/OS/AIDEBUG/desktop-wire.cjs');

async function prepare({config,handlers,home}){
 assert(config&&config===process.env.AIEYRA_FOREGROUND_DEMO,'只可在隔离桌面建立绘图回执');
 const workspace=handlers.get('workspaceCanvas');
 const {value}=await workspace({action:'open',create:true,name:'中枢图像服务观测'});
 const projectId=value.current,id='canvas-neural-fixture';
 assert.match(projectId,/^proj-[a-f0-9-]{36}$/);
 const base=path.join(privatePath(config,'programs'),'workspace','projects',projectId);
 assert.equal((await fs.lstat(base)).isSymbolicLink(),false);
 const directory=path.join(base,'orders');
 await fs.mkdir(directory);
 const file=path.join(directory,id+'.json');
 const prompt='SYNTHETIC_PRIVATE_HUB_SENTINEL',stamp=Date.now();
 const owner={project_id:projectId,session_id:'aidebug',actor_id:'artist-default',region_id:'artist-default'};
 const receipt=(state,changed)=>JSON.stringify({projectId,id,owner,prompt,state,started:stamp,changed});
 await fs.writeFile(file,receipt('unknown',stamp+1),{flag:'wx'});
 const snapshot=async()=>{
  const r=await workspace({action:'orderActivity',projectId:'proj-other'});
  assert(r.ok&&r.value.projectId===projectId);
  assert(!JSON.stringify(r).includes(prompt),'中枢不应获得提示词');
  assert.equal(r.value.jobs.length,1);
  assert.deepEqual(Object.keys(r.value.jobs[0]).sort(),['changed','id','started','state']);
  return r.value.jobs[0].state;
 };
 assert.equal(await snapshot(),'unknown');
 const send=(state,t,from=projectId)=>home.send('workspace:canvasOrder',
  {projectId:from,job:{id,projectId:from,state,changed:stamp+t}});
 const marker=()=>wire.evaluate(home,()=>document.querySelector('.hub-neuron[data-node="core.image-service"]')?.dataset.order);
 return {
  async check(){
   await wire.waitFor('未发实时事件时从回执恢复待核对',async()=>(await marker())==='等待核对',5600);
   send('completed',7,'proj-neural-unrelated');send('failed',0);await delay(170);
   assert.equal(await marker(),'等待核对','拒绝旧事件与外部项目的同名回执');
   const chip=await wire.evaluate(home,()=>{
    const el=document.querySelector('.hub-route-stop[data-for-node="core.image-service"]');
    return {caption:el?.getAttribute('aria-label'),visible:el?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})};
   });
   assert(chip.visible&&chip.caption?.includes('等待核对'),JSON.stringify(chip));
   return chip;
  },
  async finish(){
   assert.equal(await fs.readFile(file,'utf8'),receipt('unknown',stamp+1));
   await fs.writeFile(file,receipt('completed',stamp+2));
   send('completed',2);
   await wire.waitFor('服务标记变为已完成',async()=>(await marker())==='已完成',3500);
   send('unknown',1);await delay(110);
   assert.equal(await snapshot(),'completed');
   assert.equal(await marker(),'已完成');
   assert(!await wire.evaluate(home,s=>document.querySelector('#hub-view').textContent.includes(s),prompt));
   return {restoredWithoutEvent:true,foreignIgnored:true,staleIgnored:true,redacted:true};
  }
 };
}

// Coordinates are CSS pixels, measured from the actual renderer. OS scaling
// is left untouched. Device pixel ratio includes the local test page zoom.
function observe(){
 const stage=document.querySelector('.hub-stage'),rect=stage.getBoundingClientRect();
 const nodes=Array.from(stage.querySelectorAll('.hub-neuron')),bad=[],out=[],points=[],text=[],namedRegions=[];
 const issues=[],visible=el=>el?.checkVisibility({checkOpacity:true,checkVisibilityCSS:true});
 const hitAt=r=>document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.hub-neuron')?.dataset.node;
 const overlaps=(a,b)=>a.right>b.x&&b.right>a.x&&a.bottom>b.y&&b.bottom>a.y;
 const bounded=b=>b.left>=rect.left-1&&b.right<=rect.right+1&&b.top>=rect.top-1&&b.bottom<=rect.bottom+1;
 for(const n of nodes){
  const id=n.dataset.node,r=n.querySelector('.hub-node-ring').getBoundingClientRect();
  const x=r.x+r.width/2,y=r.y+r.height/2;
  if(x<rect.left||x>rect.right||y<rect.top||y>rect.bottom)out.push(id);
  const hit=document.elementFromPoint(x,y);
  if(hit?.closest('.hub-neuron')?.dataset.node!==id)bad.push([id,hit?.closest('.hub-neuron')?.dataset.node||hit?.tagName||'']);
  points.push([id,x,y,r.width/2]);
  const title=n.querySelector('.hub-node-label');
  if(visible(title)){
   const box=title.getBoundingClientRect();
   if(!bounded(box)||!title.textContent.trim()||hitAt(box)!==id)issues.push(['title',id,hitAt(box)]);
   text.push(box);
   if(n.hasAttribute('data-region'))namedRegions.push(n.dataset.zone);
  }else if(n.hasAttribute('data-heart')||n.hasAttribute('data-region'))issues.push(['missing',id]);
 }
 const names=text.length,growth=stage.querySelector('.hub-neuron[data-node="hub.growth"]');
 for(const cls of ['.hg-name','.hg-caption']){
  const el=growth?.querySelector(cls),box=el?.getBoundingClientRect();
  if(!visible(el)||!bounded(box)||!el.textContent.trim()||hitAt(box)!=='hub.growth')issues.push(['growth',cls]);
  else text.push(box);
 }
 const reading=stage.querySelector('.chip-reading'),words=Array.from(reading?.querySelectorAll('text')||[]).filter(visible);
 if(!reading||words.length!==(reading.style.display==='none'||reading.getAttribute('visibility')==='hidden'?0:2))issues.push(['readings',words.length]);
 const chip=stage.querySelector('[data-heart] .hub-node-ring')?.getBoundingClientRect();
 let previous=chip;
 for(const word of words){
  const b=word.getBoundingClientRect(),name=word.getAttribute('class');
  if(!chip||b.top<=previous.bottom||Math.abs((b.left+b.right-chip.left-chip.right)/2)>1)issues.push(['stack',name]);
  previous=b;
  if(!bounded(b)||!word.textContent.trim()||b.width<1||hitAt(b))issues.push(['reading',name,hitAt(b)]);
  if(text.some(a=>overlaps(a,b)))issues.push(['overlap',name]);
  for(const [id,x,y,r] of points)
   if(Math.hypot(Math.max(b.x-x,0,x-b.right),Math.max(b.y-y,0,y-b.bottom))+.1<r)issues.push(['covered',name,id]);
 }
 let rings=0,captions=0;
 for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
  const [,x,y,r]=points[i],[,u,v,q]=points[j];
  if(Math.hypot(u-x,v-y)+.1<r+q)rings++;
 }
 for(let i=0;i<text.length;i++)for(let j=i+1;j<text.length;j++){
  if(overlaps(text[i],text[j]))captions++;
 }
 return {dpr:Math.round(devicePixelRatio*100)/100,w:Math.round(rect.width),h:Math.round(rect.height),
  mode:stage.dataset.projection,
  points,count:points.length,out,bad,rings,captions,issues,readings:words.length,names,namedRegions,render:stage.dataset.renderer};
}
// Exercise the actual hit surface. A bounding box around a district must
// never become an implicit navigation button in the gaps between terminals.
async function samplePicking({view,call,picture,phase}){
 phase('逐点检查图标热区、各区留白和同一节点的方向计数');
 const survey=await view(()=>{
  const stage=document.querySelector('.hub-stage'),gaps=[],wrong=[],icons=new Set();
  let samples=0,leaf;
  const hit=(x,y)=>document.elementFromPoint(x,y)?.closest('.hub-neuron');
  for(const el of stage.querySelectorAll('.hub-neuron')){
   const id=el.dataset.node,r=el.querySelector('.hub-node-ring').getBoundingClientRect();
   const x=r.x+r.width/2,y=r.y+r.height/2;
   icons.add(el.querySelector('.hub-node-glyph').innerHTML);
   if(id==='core.rpc')leaf={x,y};
   for(const [dx,dy] of [[0,0],[.42,0],[-.42,0],[0,.42],[0,-.42]]){
    samples++;
    if(hit(x+dx*r.width,y+dy*r.height)!==el)wrong.push(id);
   }
   if(!el.hasAttribute('data-region'))continue;
   for(const [dx,dy] of [[39,-33],[-39,-33],[39,33],[-39,33],[30,-20],[-30,-20],[30,20],[-30,20]]){
    const a=x+dx,b=y+dy,target=document.elementFromPoint(a,b);
    if(!target||!stage.contains(target)||target.closest('.hub-neuron,button,[data-orbit-control]'))continue;
    gaps.push({x:a,y:b,zone:el.dataset.zone});break;
   }
  }
  return {samples,wrong,gaps,leaf,icons:icons.size};
 });
 assert.deepEqual(survey.wrong,[]);
 const zones=require('./network.json').zones.map(z=>z.id).sort();
 assert(zones.includes('dev.functions')&&zones.includes('dev.library'));
 assert.deepEqual(survey.gaps.map(p=>p.zone).sort(),zones,'each distinct region needs an inert gap');
 const read=()=>view(()=>{
  const stage=document.querySelector('.hub-stage'),readout=stage.querySelector('.hub-readout');
  return {zoom:stage.querySelector('.hub-network').dataset.zoom,station:stage.dataset.station||'',
   selected:stage.querySelector('.hub-volume').dataset.selection,glance:stage.dataset.glance||'',
   boxes:stage.querySelectorAll('.hub-probe-links polygon').length,
   card:!stage.querySelector('#hub-node-card').hidden,
   flow:[...readout.querySelectorAll('.hub-flow b')].map(el=>Number(el.textContent)),
   opened:stage.querySelector('.hub-card-io').textContent.split('/').map(Number),
   unrelated:[...stage.querySelectorAll('.hub-direction')].some(el=>![el.dataset.from,el.dataset.to].includes('core.rpc'))};
 });
 const clean=await read();
 await call({op:'hover',x:survey.gaps[0].x,y:survey.gaps[0].y,ms:660});
 assert.equal((await read()).glance,'');
 for(const p of survey.gaps){
  await call({op:'click',x:p.x,y:p.y,ms:70});
  const result=await read();
  assert(!result.station&&!result.selected&&!result.card&&!result.boxes&&result.zoom===clean.zoom,JSON.stringify(result));
 }
 await call({op:'hover',...survey.leaf,ms:680});
 const peek=await read();
 assert(peek.glance==='core.rpc'&&!peek.boxes&&!peek.card&&!peek.unrelated,JSON.stringify(peek));
 const hover=await picture();
 await call({op:'click',...survey.leaf,ms:385});
 const opened=await read();
 assert(opened.card&&opened.selected==='core.rpc'&&!opened.unrelated&&!opened.boxes,JSON.stringify(opened));
 assert.deepEqual(opened.opened,peek.flow);
 const card=await picture();
 await call({op:'click',selector:'#hub-back-fab',ms:295});
 assert(!(await read()).card);
 return {samples:survey.samples,misses:survey.wrong.length,icons:survey.icons,gaps:survey.gaps.length,
  misroutes:0,glance:peek.glance,flow:opened.opened,hover,card};
}
function validateOverview({points,...data},expected){
 assert.equal(data.count,expected);
 assert(!data.rings&&!data.captions&&data.namedRegions.length===require('./network.json').zones.length&&data.names<expected&&data.names>=9&&
  !data.bad.length&&!data.out.length&&!data.issues.length,JSON.stringify(data));
 return data;
}
async function sampleDisplay({home,picture,expected,call,size,phase}){
 const original=home.getZoomFactor(),samples=[];
 const read=async()=>wire.evaluate(home,observe);
 const base=await read();
 const validate=data=>validateOverview(data,expected);
 validate(base);
 function verifyReturn(data){
  validate(data);
  // Chromium may quantize an SVG circle again after the DPR changes.
  // Keep order and identity exact. Allow at most one layout unit per edge.
  assert.deepEqual(data.points.map(p=>p[0]),base.points.map(p=>p[0]));
  for(const [i,row] of data.points.entries())for(const j of [1,2,3]){
   assert(Math.abs(row[j]-base.points[i][j])<=1/64,JSON.stringify({actual:row,expected:base.points[i]}));
  }
 }
 const choose=station=>wire.evaluate(home,station=>{
  document.querySelector('#hub-view .hub-stage').aieyraCity.visitStation(station);
 },station);
 await choose('runtime.core');await delay(430);
 const other=await read();
 const focus=await wire.evaluate(home,()=>{
  const stage=document.querySelector('.hub-stage'),r=stage.getBoundingClientRect();
  const group=document.querySelector('.hub-region[data-current]');
  const core=document.querySelector('.hub-neuron[data-region][data-zone="runtime.core"] .hub-node-ring').getBoundingClientRect();
  return {station:stage.dataset.station,zone:group?.dataset.zone,x:Math.abs(core.x+core.width/2-r.x-r.width/2),
   y:Math.abs(core.y+core.height/2-r.y-r.height/2),zoom:+document.querySelector('.hub-network').dataset.zoom};
 });
 assert(focus.station==='runtime.core'&&focus.zone===focus.station&&focus.x<1&&focus.y<26&&focus.zoom>1,JSON.stringify(focus));
 assert(other.names>8,'区域定位后应展开该区域的成员名称');
 assert.equal(base.mode,'planar');assert.equal(other.mode,'planar');assert.equal(other.count,expected);
 assert.equal(other.mode,base.mode);
 const otherSites=new Map(other.points.map(row=>[row[0],row]));
 const distance=base.points.map(([key,x,y])=>{
  const [id,u,v]=otherSites.get(key);assert.equal(id,key);
  return Math.hypot(u-x,v-y);
 }).sort((a,b)=>a-b);
 const shot=await picture();
 await choose('');await delay(410);
 const restored=await read();
 verifyReturn(restored);
 const summary=({points,...data})=>data;
 const comparison={planar:summary(base),focus,shot,
  movement:{median:distance[Math.floor(expected/2)],max:distance.at(-1)},roundTrip:true};
 const physical=base.dpr/original;
 try{
  for(const target of [1,1.25,1.5,2]){
   phase('页面像素密度 '+Math.round(target*100)+'% 下的节点遮挡与命中');
   home.setZoomFactor(target/physical);
   await wire.waitFor('像素密度生效',()=>wire.evaluate(home,t=>Math.abs(devicePixelRatio-t)<.02,target),4500);
   await delay(390);
   const metric=await read();
   validate(metric);
   samples.push({target,...summary(metric),shot:await picture()});
  }
 }finally{
  home.setZoomFactor(original);
  await delay(420);
 }
 await size.set(680);await delay(260);
 const narrow=await read();
 validate(narrow);
 const slim={...summary(narrow),shot:await picture()};
 await size.set(1180);await delay(320);
 const final=await read();
 assert.equal(final.mode,'planar');verifyReturn(final);
 return {comparison,samples,narrow:slim};
}
async function inspectRoute({home,call,key,picture,camera,phase}){
 const view=(fn,arg)=>wire.evaluate(home,fn,arg);
 const sample=()=>view(()=>{
  const stage=document.querySelector('.hub-stage').getBoundingClientRect();
  const chips=[...document.querySelectorAll('.hub-route-stop')].filter(b=>b.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}));
  const bad=[],positions=[],nodes=[];
  for(const b of chips){
   const r=b.getBoundingClientRect();
   nodes.push(b.dataset.forNode);
   if(r.left<stage.left||r.top<stage.top||r.right>stage.right||r.bottom>stage.bottom||
    positions.some(p=>r.right>p.left&&r.left<p.right&&r.bottom>p.top&&r.top<p.bottom))bad.push(b.dataset.forNode+' position');
   if(b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1||r.height<25)bad.push(b.dataset.forNode+' size');
   const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.hub-route-stop');
   if(hit!==b)bad.push(b.dataset.forNode+' hit');
   positions.push(r);
  }
  return {bad,nodes};
 });
 const result=await sample();
 assert(result.nodes.length===7&&!result.bad.length,JSON.stringify(result));
 const pose=await camera();
 phase('绘图调用链节点详情与单步返回');
 await call({op:'click',selector:'.hub-route-stop[data-for-node="core.image-service"]',ms:445});
 const card=await view(()=>{
  const m=document.querySelector('#hub-orders'),d=document.querySelector('#hub-node-card'),b=d.querySelector('.hub-block-head');
  return {text:m.getAttribute('aria-label'),visible:m.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}),
   focus:d.contains(document.activeElement),scale:getComputedStyle(d).scale==='none'?1:0,overflow:b.scrollWidth-b.clientWidth};
 });
 assert(card.focus&&card.visible&&card.text.includes('等待核对')&&card.text.includes('待核对 1')&&Number(card.scale)===1&&card.overflow<2,JSON.stringify(card));
 await call({op:'hover',selector:'#hub-orders',ms:180});
 assert(await view(()=>!document.querySelector('.hub-metric-hint:not([hidden])')&&
  !document.querySelector('#hub-orders').matches('button,[role=button]')&&
  document.querySelector('#hub-doc-view .hv-stage')?.innerText.includes('等待核对')));
 result.detail={...card,shot:await picture()};
 await key('Escape');await delay(340);
 assert(await view(()=>document.querySelector('#hub-view')?.hidden===false&&document.activeElement?.matches('.hub-stage')));
 assert.deepEqual(await camera(),pose);assert.deepEqual(await sample(),{bad:result.bad,nodes:result.nodes});
 return result;
}

// Instrument the real 2D strokes before comparing them with independent SVG
// hit areas. The hook exists only for a gesture in the isolated application.
function probeGeometry(owners){
 const canvas=document.querySelector('.hub-volume'),ctx=canvas.getContext('2d');
 if(!ctx)return false;
 const {clearRect,moveTo,bezierCurveTo,stroke}=ctx;
 // Batched network strokes use Path2D. Capture their endpoints in local
 // coordinates and apply the real context transform only at stroke time.
 const proto=window.Path2D?.prototype,batches=new WeakMap(),seen=new Set();
 const pathMove=proto?.moveTo,pathCurve=proto?.bezierCurveTo;
 let start,paths=[];
 ctx.clearRect=function(...args){paths=[];seen.clear();return clearRect.apply(this,args);};
 ctx.moveTo=function(x,y){start={x,y};return moveTo.call(this,x,y);};
 ctx.bezierCurveTo=function(...args){
  const m=this.getTransform();
  paths.push([m.transformPoint(start),m.transformPoint({x:args[4],y:args[5]})]);
  return bezierCurveTo.apply(this,args);
 };
 if(proto){
  proto.moveTo=function(x,y){
   if(!batches.has(this))batches.set(this,{curves:[]});
   batches.get(this).start={x,y};
   return pathMove.call(this,x,y);
  };
  proto.bezierCurveTo=function(...args){
   const rec=batches.get(this),end={x:args[4],y:args[5]};
   if(rec?.start){rec.curves.push([rec.start,end]);rec.start=end;}
   return pathCurve.apply(this,args);
  };
  ctx.stroke=function(...args){
   const path=args[0],result=stroke.apply(this,args),rec=batches.get(path);
   if(rec&&!seen.has(path)){
    seen.add(path);
    const m=this.getTransform();
    for(const [a,b] of rec.curves)paths.push([m.transformPoint(a),m.transformPoint(b)]);
   }
   return result;
  };
 }
 Object.defineProperty(window,'hubMeshSample',{configurable:true,get(){
  if(!paths.length)return;
  const stage=canvas.parentNode,rect=stage.getBoundingClientRect();
  const matrix=canvas.style.transform?new DOMMatrix(getComputedStyle(canvas).transform):
   new DOMMatrix().scale(rect.width/canvas.width,rect.height/canvas.height);
  const center=el=>{
   const r=el.getBoundingClientRect();
   return {x:r.x+r.width/2-rect.x,y:r.y+r.height/2-rect.y};
  };
  const nodes=[...stage.querySelectorAll('.hub-neuron .hub-node-ring')].map(center);
  // Ordinary curves join two neurons. An ownership curve starts at the
  // registered region and ends at the interactive square of its source bank.
  const regions=new Map([...stage.querySelectorAll('.hub-neuron[data-region]')].map(el=>
   [el.dataset.zone,center(el.querySelector('.hub-node-ring'))]));
  const banks=[...stage.querySelectorAll('.hub-bank-core')].map(el=>({
   id:el.dataset.bankCore,owner:regions.get(owners[el.dataset.bankCore]),...center(el.querySelector('rect'))
  }));
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const nearest=p=>Math.min(...nodes.map(q=>distance(p,q)));
  const matched=new Set(),wrong=[];
  let error=0,bankError=0;
  for(const [from,to] of paths){
   const a=matrix.transformPoint(from),b=matrix.transformPoint(to);
   const bank=banks.find(p=>distance(p,b)<1);
   if(!bank){
    error=Math.max(error,nearest(a),nearest(b));
    continue;
   }
   if(!bank.owner||matched.has(bank.id))wrong.push(bank.id);
   if(bank.owner)bankError=Math.max(bankError,distance(a,bank.owner),distance(b,bank));
   matched.add(bank.id);
  }
  error=Math.max(error,bankError);
  const complete=matched.size===banks.length&&banks.length===Object.keys(owners).length&&!wrong.length;
  return {attached:complete&&error<1,error,bankError,bankEdges:matched.size,wrong,cached:!!canvas.style.transform,
   edges:paths.length,nodes:nodes.length,drawn:canvas.checkVisibility()&&!ctx.isContextLost()};
 }});
 window.endHubMeshProbe=()=>{
  Object.assign(ctx,{clearRect,moveTo,bezierCurveTo,stroke});
  if(proto)Object.assign(proto,{moveTo:pathMove,bezierCurveTo:pathCurve});
  delete window.hubMeshSample;delete window.endHubMeshProbe;
 };
 // Rebuild pre-existing cached paths under the temporary probe. The same
 // batches must still follow the SVG terminals when reused during the pan.
 if(proto)canvas.dispatchEvent(new Event('contextrestored'));
 return true;
}
async function fallbackWhileReading({home,picture}){
 const view=fn=>wire.evaluate(home,fn);
 const available=await view(()=>{
  const c=document.querySelector('.hub-volume');
  if(!c.getContext('2d'))return false;
  window.restoreHubContext=()=>{c.dispatchEvent(new Event('contextrestored'));delete window.restoreHubContext;};
  c.dispatchEvent(new Event('contextlost',{cancelable:true}));return true;
 });
 assert(available,'2D context unavailable');
 const read=()=>view(()=>{
  const c=document.querySelector('.hub-volume');
  const paths=[...document.querySelectorAll('.hub-edges .hub-synapse')];
  return {mode:c.parentNode.dataset.renderer,hidden:c.hidden,
   visible:getComputedStyle(document.querySelector('.hub-edges')).display==='none'?0:
    paths.filter(p=>p.getBoundingClientRect().width>0&&p.getTotalLength()>0).length,
   focus:document.activeElement?.id,nodes:document.querySelectorAll('.hub-neuron').length};
 });
 let lost,shot;
 try{
  lost=await wire.waitFor('模拟画布失效时仍可阅读',async()=>{const d=await read();return d.mode==='recovery'&&d.hidden&&d.visible>0&&d;},4000);
  shot=await picture();
 }finally{await view(()=>window.restoreHubContext());}
 const ready=await wire.waitFor('还原画布、拓扑与阅读焦点',async()=>{const d=await read();return d.mode==='canvas2d'&&!d.hidden&&!d.visible&&d;},5000);
 assert(ready.nodes===lost.nodes&&ready.focus===lost.focus,JSON.stringify(ready));
 return {injected:true,lost,shot,ready};
}
// The regular desktop view owns the entire gesture. Capture frame times
// inside Chromium so IPC time does not count as a frame.
async function flightSample({home,phase}){
 phase('WASD 与右键同时操作不改变朝向，松开与失焦');
 const view=fn=>wire.evaluate(home,fn);
 const state=()=>view(()=>{
  const el=document.querySelector('.hub-stage'),c=el.querySelector('.hub-volume');
  return {travel:el.dataset.travel.split(',').map(Number),planar:!el.hasAttribute('data-yaw'),
   moving:!!el.dataset.orbiting,frame:+c.dataset.frame,read:!el.querySelector('.hub-workbench').hidden};
 });
 const key=(type,keyCode)=>home.sendInputEvent({type,keyCode});
 const point=await view(()=>{
  const stage=document.querySelector('.hub-stage'),r=stage.getBoundingClientRect();
  stage.focus({preventScroll:true});
  return {x:Math.round(r.x+r.width*.32),y:Math.round(r.y+r.height*.07)};
 });
 const pointer=(type,x)=>home.sendInputEvent({type,x:point.x+x,y:point.y,button:'right',
   clickCount:1,modifiers:type==='mouseUp'?[]:['rightButtonDown']});
 const settle=()=>wire.waitFor('镜头停稳',async()=>{const s=await state();return !s.moving&&s;},2500);
 const origin=await state();
 assert.deepEqual(origin.travel,[0,0,0]);
 await view(()=>{
  const c=document.querySelector('.hub-volume');
  const tick=window.hubTravelProbe={time:[],first:performance.now(),frame:c.dataset.frame};
  function sample(t){
   if(!window.hubTravelProbe)return;
   if(c.dataset.frame!==tick.frame){tick.time.push(t);tick.frame=c.dataset.frame;}
   requestAnimationFrame(sample);
  }
  requestAnimationFrame(sample);
 });
 try{
  key('keyDown','W');key('keyDown','D');
  await wire.waitFor('前进并向右横移',async()=>{const s=await state();return s.moving&&s.travel[0]>8&&s.travel[2]>8;},2200);
  pointer('mouseDown',0);
  for(let i=1;i<=36;i++){pointer('mouseMove',i*4);await delay(16);}
 }finally{
  pointer('mouseUp',144);key('keyUp','W');key('keyUp','D');
 }
 const forward=await settle();
 const frames=await view(()=>{
  const {time,first}=window.hubTravelProbe;delete window.hubTravelProbe;
  const ms=time.slice(1).map((t,i)=>+(t-time[i]).toFixed(2)),sorted=ms.slice().sort((a,b)=>a-b);
  return {startMs:Math.round(time[0]-first),samples:time.length,median:sorted[Math.floor(ms.length*.5)],
   p95:sorted[Math.floor(ms.length*.95)],max:sorted.at(-1),over33:ms.filter(n=>n>33.4).length,ms};
 });
 assert(forward.planar&&forward.travel[2]>60&&!forward.read&&frames.samples>3,JSON.stringify({forward,frames}));
 await delay(150);
 assert.deepEqual(await state(),forward);
 key('keyDown','S');key('keyDown','A');
 await delay(175);
 await view(()=>window.dispatchEvent(new Event('blur')));
 key('keyUp','S');key('keyUp','A');
 const reverse=await settle();
 assert(reverse.travel[0]<forward.travel[0]&&reverse.travel[2]<forward.travel[2],JSON.stringify({forward,reverse}));
 await delay(135);
 assert.deepEqual(await state(),reverse);
 await view(()=>document.querySelector('#hub-view .hub-stage').aieyraCity.reset());
 await delay(320);
 assert.deepEqual((await state()).travel,origin.travel);
 return {forward,reverse,frames};
}
module.exports={prepare,observe,validateOverview,samplePicking,sampleDisplay,inspectRoute,fallbackWhileReading,probeGeometry,flightSample};

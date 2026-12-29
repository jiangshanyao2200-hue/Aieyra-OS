// AI-CHAIN: hub.map -> lib.domain | Planar travel, navigation history and call paths. | center | center.map
import {defaultPose,spaceLens,advanceCamera} from './neural-space.mjs';
export const imagePath=['os.matrix','workspace.canvas','workspace.artist','core.image-service','workspace.receipt','workspace.original','hub.knowledge'];
export function traceMembers(id,nodes,edges){
 if(imagePath.includes(id))return imagePath.filter(n=>nodes.has(n));
 const result=new Set([id]);
 // Keep each traversal independent. A cycle must not hide an upstream
 // branch and a downstream peer's other consumers are not causal ancestors.
 for(const [a,b] of [['from','to'],['to','from']]){
  const graph=new Map();
  for(const e of edges)if(!e.membership&&nodes.has(e[a])&&nodes.has(e[b])){
   if(!graph.has(e[a]))graph.set(e[a],[]);
   graph.get(e[a]).push(e[b]);
  }
  const seen=new Set([id]),queue=[id];
  for(let i=0;i<queue.length;i++)for(const key of graph.get(queue[i])||[]){
   if(seen.has(key))continue;
   seen.add(key);result.add(key);queue.push(key);
  }
 }
 return [...result];
}

// A window resize moves the territories themselves. Keep the nearest
// surviving terminal at the same offset from the centre in each view,
// including the saved pose of a trace that temporarily reset WASD travel.
export function reframeViews(views,before,after){
 const cx=before.plane.viewW/2,cy=before.plane.viewH/2;
 const nx=after.plane.viewW/2,ny=after.plane.viewH/2;
 for(const view of new Set(views)){
  if(!view)continue;
  const {x,y,scale,orientation=defaultPose}=view;
  if(!x&&!y&&scale===1&&!orientation.x&&!orientation.y&&!orientation.dolly)continue;
  const lens=spaceLens(cx,cy,orientation),target=lens.inverse((cx-x)/scale,(cy-y)/scale);
  let distance=Infinity,from,to;
  for(const points of [before.physical,before.files]){
   if(!points)continue;
   for(const [id,p] of points){
    const d=(p.x-target.x)**2+(p.y-target.y)**2;
    if(d>=distance)continue;
    const next=after.physical.get(id)||after.files?.get(id);
    if(!next)continue;
    distance=d;from=p;to=next;
   }
  }
  if(!to)continue;
  const a=lens.point(from),b=spaceLens(nx,ny,orientation).point(to);
  view.x=nx+(x+a.x*scale-cx)-b.x*scale;
  view.y=ny+(y+a.y*scale-cy)-b.y*scale;
 }
}

export function createNeuralOrbit({stage,world,svg,reset,active,paint,flight,orienting,finish,back,traceChanged}){
 const doc=stage.ownerDocument,win=doc.defaultView;
 const marked=doc.createElement('span');marked.className='hub-status-update';marked.setAttribute('role','status');marked.hidden=true;
 stage.append(marked);
 const pose={...defaultPose};
 let frame=0,incident,stamp=0,previous=0;
 const keys=new Set(),taps=new Set();
 const speed={right:0,forward:0};
 stage.dataset.projection='planar';
 function ui(){
  const location=[pose.x,pose.y,pose.dolly].map(x=>x.toFixed(2)).join(',');
  if(stage.dataset.travel!==location)stage.dataset.travel=location;
 }
 function begin(){
  if(stage.dataset.orbiting)return;
  orienting();
  stage.dataset.orbiting='true';
  previous=win.performance.now();
 }
 function schedule(){
  if(!frame)frame=win.requestAnimationFrame(step);
 }
 // Keyboard speed is in world units
 // per second, independent of OS key repeat and refresh rate.
 function step(now){
  frame=0;
  if(!active()||doc.hidden){end(false);return;}
  const dt=Math.max(0,Math.min(.05,(now-previous)*.001));
  previous=now;
  if(keys.size||taps.size||speed.right||speed.forward){
   // Do not lose a key press released before its first animation frame.
   const pressed=k=>keys.has(k)||taps.has(k);
   const x=pressed('KeyD')-pressed('KeyA'),z=pressed('KeyW')-pressed('KeyS');
   const elapsed=taps.size?Math.max(dt,1/120):dt;
   taps.clear();
   const {aim,zoom,reduced}=flight();
   const rate=Math.max(295,Math.min(1080,1060-pose.dolly*.305))/Math.max(1,zoom*.7);
   const unit=rate/Math.max(1,Math.hypot(x,z));
   const blend=reduced?1:-Math.expm1(-elapsed/(keys.size ? .058 : .030));
   speed.right+=(unit*x-speed.right)*blend;
   speed.forward+=(unit*z-speed.forward)*blend;
   if(Math.abs(speed.right)<1)speed.right=0;
   if(Math.abs(speed.forward)<1)speed.forward=0;
   advanceCamera(pose,speed.right*elapsed,speed.forward*elapsed,aim);
  }
  if(!keys.size&&!speed.right&&!speed.forward){end();return;}
  ui();paint(false);
  if(keys.size||speed.right||speed.forward)schedule();
 }
 function end(focus=true){
  keys.clear();taps.clear();speed.right=speed.forward=0;
  if(frame){win.cancelAnimationFrame(frame);frame=0;}
  if(!stage.dataset.orbiting)return;
  stage.removeAttribute('data-orbiting');ui();paint(true);
  if(focus&&!doc.hidden)finish();
 }
 function rest(){
  if(!keys.size&&!taps.size&&!speed.right&&!speed.forward)end();
  else schedule();
 }
 function snapshot(){return {...pose};}
 function usePose(value){
  end(false);
  if(pose.x===value.x&&pose.y===value.y&&pose.dolly===value.dolly)return;
  Object.assign(pose,value);ui();paint(true);
 }
 function restore(station=''){
  end(false);Object.assign(pose,defaultPose);
  if(station)stage.dataset.station=station;else delete stage.dataset.station;
  ui();paint(true);
 }
 function message(text){
  win.clearTimeout(stamp);marked.hidden=!text;marked.textContent=text;
  if(text)stamp=win.setTimeout(()=>{marked.hidden=true;},2800);
 }
 function clear(){
  for(const n of svg.querySelectorAll('[data-trace]'))n.removeAttribute('data-trace');
  world.removeAttribute('data-tracing');incident=null;traceChanged(null,null);
 }
 function mark(ids,label,from,codeIds=null){
  const set=ids?new Set(ids):null;
  const codeSet=codeIds?.length?new Set(codeIds):null;
  incident={from,ids:ids||[],codeIds:codeIds||[],label};
  traceChanged(set,codeSet);
  for(const n of svg.querySelectorAll('.hub-neuron'))n.dataset.trace=set?.has(n.dataset.node)?'on':'off';
  for(const n of svg.querySelectorAll('.hub-edges .hub-synapse'))n.dataset.trace=set?.has(n.dataset.from)&&set?.has(n.dataset.to)?'on':'off';
  world.setAttribute('data-tracing','');
 }
 const blocked='[data-orbit-control],.hub-workbench,button,input,textarea,select,a,[contenteditable],[role=textbox]';
 const movementKey=e=>e.code||'Key'+e.key.toUpperCase();
 stage.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.keyCode===229||
     !active()||e.target.closest(blocked))return;
  const code=movementKey(e);
  if(!['KeyW','KeyA','KeyS','KeyD'].includes(code))return;
  e.preventDefault();e.stopPropagation();
  if(e.repeat||keys.has(code))return;
  keys.add(code);taps.add(code);begin();schedule();
 });
 const onKeyUp=e=>{
  if(keys.delete(movementKey(e)))rest();
 };
 win.addEventListener('keyup',onKeyUp,true);
 stage.addEventListener('focusout',e=>{
  if(stage.dataset.orbiting&&(!stage.contains(e.relatedTarget)||e.relatedTarget?.closest(blocked)))end(false);
 });
 const blur=()=>end(false);
 const cleanupListeners=()=>{
  win.removeEventListener('keyup',onKeyUp,true);
  win.removeEventListener('blur',blur);
 };
 win.addEventListener('blur',blur);
 win.addEventListener('pagehide',cleanupListeners,{once:true});
 stage.addEventListener('contextmenu',e=>{if(!e.target.closest('.hub-workbench'))e.preventDefault();});
 ui();
 return {snapshot,usePose,lens:(w,h)=>spaceLens(w/2,h/2,pose),restore,mark,clear,message,
  get tracing(){return incident;},stop(){end(false);message('');},dispose(){end(false);message('');cleanupListeners();}};
}

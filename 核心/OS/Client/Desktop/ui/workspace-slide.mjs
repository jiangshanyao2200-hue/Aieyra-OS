// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: states; baseRects; workspaceBounds; setupWorkspaceSlide
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/workspace-slide.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {motionAllowed,motionDuration,observeMotion} from './motion.mjs';

const states=new WeakMap();
const baseRects=new WeakMap();
// The host receives one unshifted base rectangle. A separate position channel moves their
// containers; measuring the DOM proxy must not feed that offset back as layout.
export function workspaceBounds(node){
 const r=node.getBoundingClientRect(),x=states.get(node.ownerDocument)?.x||0;
 // Chromium reports transformed bounds with float32 rounding. Remove that
 // noise before the host rounds to native pixels, or a tiny positive residual
 // becomes a one-pixel inset and momentarily resizes the embedded browser.
 const previous=baseRects.get(node);
 function base(value,last){
  if(Number.isFinite(last)&&Math.abs(last-value)<1/32)return last;
  const pixel=Math.round(value);
  return Math.abs(pixel-value)<1/32?pixel:value;
 }
 const bounds={x:base(r.x-x,previous?.x),y:base(r.y,previous?.y),width:base(r.width,previous?.width),height:base(r.height,previous?.height)};
 baseRects.set(node,bounds);
 return bounds;
}
export function setupWorkspaceSlide(doc,api,onError=()=>{}){
 const win=doc.defaultView,state={x:0,target:0},body=doc.body;states.set(doc,state);
 body.classList.add('workspace-slide-host');
 // A non-inherited compositor offset belongs only to the persistent surfaces.
 // Writing it on body would wake chat measurements on every animation frame.
 const surfaces=[...doc.querySelectorAll('#status-anchor,.session-drawer-head,#home-inbox,#os-home,#os-tasks,#screen,#view-surface,#bottom-bar,#status-rail,#activity-orbits,#task-tabs,#notice,#plan-pop,#diary-pop')];
 let frame=0,closed=false,pending=null,sending=false;
 async function publish(x,settled){
  pending={x,settled};if(sending||!api.workspaceShift)return;sending=true;
  try{while(pending!==null&&!closed){const next=pending;pending=null;const result=await api.workspaceShift(next);if(result?.ok===false)throw Error(result.error||'工作区位移失败');}}
  finally{sending=false;}
 }
 function paint(x,settled=false){
  const next=Number(x.toFixed(3));
  if(next!==state.x){
   state.x=next;
   for(const node of surfaces)node.style.setProperty('--workspace-x',next+'px');
  }else if(!settled)return;
  if(settled&&typeof win.Event==='function')doc.dispatchEvent(new win.Event('workspace-slide-settled'));
  void publish(state.x,settled).catch(onError);
 }
 function finish(){win.cancelAnimationFrame(frame);frame=0;paint(state.target,true);body.classList.remove('workspace-sliding');}
 function to(x,{instant=false}={}){
  const target=Math.max(0,Number(x)||0);
  if(target===state.target&&(!instant||!frame))return;
  state.target=target;win.cancelAnimationFrame(frame);
  if(instant||!motionAllowed(doc)||Math.abs(state.target-state.x)<.01){finish();return;}
  const from=state.x,started=win.performance.now(),duration=motionDuration(body,'move');body.classList.add('workspace-sliding');
  const step=now=>{const t=duration?Math.max(0,Math.min(1,(now-started)/duration)):1;
   // Monotone easing starts at the actually displayed position on reversal.
   if(t===1){finish();return;}
   paint(from+(state.target-from)*(1-Math.pow(1-t,3)));frame=win.requestAnimationFrame(step);
  };frame=win.requestAnimationFrame(step);
 }
 const stop=observeMotion(doc,allowed=>{if(!allowed)finish();});
 // Only the current native owner may move embedded pages. When Home docks or
 // detaches, republish that document's retained, settled sidebar geometry.
 let detached;
 const stopOwnership=api.onModuleState?.(value=>{const next=value.modules?.home?.detached===true;if(next===detached)return;detached=next;finish();});
 paint(0,true);
 return {to,get x(){return state.x;},close(){closed=true;win.cancelAnimationFrame(frame);stop();stopOwnership?.();body.classList.remove('workspace-slide-host');states.delete(doc);}};
}

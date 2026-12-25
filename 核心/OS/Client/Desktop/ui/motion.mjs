// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: MOTION; documents; documentOf; motionAllowed; motionDuration; setupMotion; observeMotion; bindSurfaceVisibility; cancelMotion; animateUI; moveWorkspace
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/motion.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// CSS and imperative effects share timing and interruption policy. Only owned
// decorative animations are cancelled; application state never waits on motion.
export const MOTION={fast:160,enter:240,move:360,ease:'cubic-bezier(.2,.8,.2,1)'};
const documents=new WeakMap(),owners=new WeakMap();
const documentOf=value=>value?.ownerDocument||value;
const reducedMotion='(prefers-reduced-motion: reduce)';
export function motionAllowed(value=globalThis.document){
 const doc=documentOf(value),win=doc?.defaultView;
 const media=documents.get(doc)?.media??win?.matchMedia?.(reducedMotion);
 return !doc?.hidden&&doc?.body?.dataset?.visible!=='false'&&!doc?.body?.classList?.contains?.('reduce-motion')&&!media?.matches&&(!value?.checkVisibility||value.checkVisibility({checkVisibilityCSS:true}));
}
export function motionDuration(value,kind='enter'){
 const doc=documentOf(value),raw=doc?.defaultView?.getComputedStyle?.(doc.body).getPropertyValue('--ui-'+kind)?.trim();
 const n=parseFloat(raw);return Number.isFinite(n)?Math.max(0,n*(raw.endsWith('ms')?1:1000)):(MOTION[kind]??MOTION.enter);
}
export function setupMotion(doc=globalThis.document){
 if(!doc?.body?.dataset||!doc.addEventListener)return;
 const existing=documents.get(doc);
 if(existing)return existing;
 const win=doc.defaultView,active=new Set(),listeners=new Set(),media=win?.matchMedia?.(reducedMotion);
 let allowed=motionAllowed(doc);
 const update=()=>{
  const hidden=doc.hidden||doc.body.dataset.visible==='false';
  if(doc.body.dataset.uiHidden!==String(hidden))doc.body.dataset.uiHidden=String(hidden);
  const next=motionAllowed(doc);if(next===allowed)return;allowed=next;
  if(!allowed)for(const animation of [...active])animation.cancel();
  for(const listener of listeners)listener(allowed);
 };
 const observer=win?.MutationObserver?new win.MutationObserver(update):null;
 observer?.observe(doc.body,{attributes:true,attributeFilter:['class','data-visible']});
 doc.addEventListener('visibilitychange',update);media?.addEventListener?.('change',update);
 const state={active,listeners,media,update,close(){observer?.disconnect();doc.removeEventListener('visibilitychange',update);media?.removeEventListener?.('change',update);for(const animation of [...active])animation.cancel();active.clear();listeners.clear();documents.delete(doc);}};
 documents.set(doc,state);
 // 每个文档装配一次，动画启动路径只复用既有的监听器和系统动效偏好。
 if(win){
  void import('../../../Theme/runtime/control-geometry.mjs').then(m=>{if(documents.get(doc)===state)m.setupControlGeometry(doc);}).catch(()=>{});
  void import('./tooltip.mjs').then(m=>{if(documents.get(doc)===state)m.setupTooltips(doc);}).catch(()=>{});
 }
 win?.addEventListener?.('pagehide',()=>state.close(),{once:true});update();return state;
}
export function observeMotion(doc,listener){const state=setupMotion(doc);state?.listeners.add(listener);return ()=>state?.listeners.delete(listener);}
// WebContentsView can remain document-visible after its native owner is hidden.
// Use the same explicit visibility flag as other surfaces; keep task state intact.
export function bindSurfaceVisibility(api,doc=globalThis.document){
 setupMotion(doc);let closed=false;
 const stop=api.onSurfaceVisibility?.(value=>{if(!closed)doc.body.dataset.visible=String(value?.visible===true);});
 return ()=>{if(closed)return;closed=true;stop?.();};
}
const HANDOFF_PROPS=new Set(['opacity','transform','translate','scale','rotate']);
export function cancelMotion(node,key){const owned=owners.get(node);if(key){owned?.get(key)?.cancel();owned?.delete(key);}else{for(const animation of owned?.values()||[])animation.cancel();owned?.clear();}}
// AI-SPEC: motion.single-owner | 同节点同通道只保留一段动效；减少动效不能卡住最终状态 | 知识库/素材库/元件/token.motion.md
export function animateUI(node,keyframes,{kind='enter',key='motion',...options}={}){
 const doc=node?.ownerDocument,state=setupMotion(doc);
 let owned=owners.get(node);if(!owned){owned=new Map();owners.set(node,owned);}
 const prev=owned.get(key),allowed=!!node?.animate&&motionAllowed(node);
 // Sample mid-flight presentation before cancelling an interrupted animation so
 // rapid reversals continue smoothly from the current frame without flashing.
 if(prev&&allowed&&prev.playState==='running'&&Array.isArray(keyframes)&&keyframes.length>=2&&!options.composite&&node.isConnected&&doc?.defaultView?.getComputedStyle){
  const first=keyframes[0],keys=first&&typeof first==='object'?Object.keys(first).filter(k=>HANDOFF_PROPS.has(k)):[];
  if(keys.length){
   const live=doc.defaultView.getComputedStyle(node),from={...first};
   let sampled=false;
   for(const k of keys){const v=live[k];if(typeof v==='string'&&v){from[k]=v;sampled=true;}}
   if(sampled)keyframes=[from,...keyframes.slice(1)];
  }
 }
 prev?.cancel();owned.delete(key);
 if(!allowed)return null;
 const animation=node.animate(keyframes,{duration:motionDuration(node,kind),easing:MOTION.ease,...options});
 owned.set(key,animation);state?.active.add(animation);
 const settle=keep=>{state?.active.delete(animation);if(!keep&&owned.get(key)===animation)owned.delete(key);};
 // Filled effects keep influencing pixels after finished resolves. Keep the
 // channel owned so replacement/hide can cancel that effect before entering.
 animation.finished.then(()=>settle(options.fill==='both'||options.fill==='forwards'),()=>settle(false));return animation;
}

export function setNavigationLabel(node,label){
 if(!node||node.textContent===label)return;
 node.textContent=label;
 animateUI(node,[{opacity:.45,translate:'0 2px'},{opacity:1,translate:'0 0'}],{key:'navigation-label'});
}

// Commit layout once, then translate surfaces on the compositor. Never scale
// the workspace: nonuniform scaling stretches avatars, text and hit targets.
// Native child surfaces take their final rectangle once; never sample a moving
// DOM proxy and repeatedly resize an Electron WebContentsView during the tween.
export function moveWorkspace(doc,mutate){
 const selectors='#screen,#os-home,#bottom-bar,#desktop-dock > button,#status-rail';
 const measured=[];
 for(const node of doc.querySelectorAll(selectors)){
  if(!node.getClientRects().length)continue;
  const before=node.getBoundingClientRect();
  if(before.width>0)measured.push({node,before});
 }
 const rows=measured.filter(({node:n})=>!measured.some(({node:parent})=>parent!==n&&parent.contains(n)));
 for(const {node}of rows)cancelMotion(node,'workspace-layout');
 mutate();
 if(!motionAllowed(doc))return;
 const after=rows.map(row=>({...row,after:row.node.getBoundingClientRect(),style:doc.defaultView.getComputedStyle(row.node)})),moving=[];
 for(const {node,before,after:r,style}of after){
  if(!r.width||!r.height)continue;
  const dx=before.x-r.x,dy=before.y-r.y;
  if(Math.abs(dx)+Math.abs(dy)<.5)continue;
  const base=style.transform==='none'?'':style.transform;
  const animation=animateUI(node,[{transformOrigin:'0 0',transform:`${base} translate(${dx}px,${dy}px)`},{transformOrigin:'0 0',transform:base||'none'}],{kind:'move',key:'workspace-layout'});
  if(animation)moving.push(animation);
 }
 // A native viewport resize invalidates these offsets. Synthetic layout notices
 // do not: contacts publishes one immediately after committing its insets.
 if(moving.length){const win=doc.defaultView,resize=event=>{if(event.isTrusted)for(const a of moving)a.cancel();};win.addEventListener('resize',resize);void Promise.allSettled(moving.map(a=>a.finished)).then(()=>win.removeEventListener('resize',resize));}
}

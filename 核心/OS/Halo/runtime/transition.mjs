// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Halo/runtime/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: relocateHalo
// Impact: python -B scripts/code-atlas.py show Halo/runtime/transition.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {pulsarBurst} from '../official/pulsar-burst.mjs';

// The host supplies settled geometry and its shared motion/cancellation policy.
// Classic particles belong only to the classic drawing; custom packages keep
// their own state animation and enter at the destination without a legacy burst.
export function relocateHalo(surface,from,to,{motion,obstructed=false,quiet=false,duration:requestedDuration,ringDuration,anchor}={}){
 const doc=surface.ownerDocument;
 if(!from?.width||!to?.width||!motion.motionAllowed(surface))return Object.assign(()=>{},{finished:Promise.resolve()});
 const {animateUI,motionDuration}=motion;
 const simple=quiet||obstructed||Boolean(surface.matches?.('[data-halo-custom]')||surface.dataset?.haloCustom!==undefined||surface.querySelector?.('[data-halo-custom]'));
 const duration=requestedDuration??Math.min(340,Math.max(260,motionDuration(surface,'move')*1.25));
 // The chat portrait is anchored in the compact layer on both legs. Use a
 // single monotone path and retain the last frame until the reader takes over.
 const base=anchor?.width?anchor:to;
 const pose=rect=>({
  translate:(rect.left+rect.width/2-base.left-base.width/2)+'px '+(rect.top+rect.height/2-base.top-base.height/2)+'px',
  scale:rect.width/base.width
 });
 const animation=simple&&!anchor?
  animateUI(surface,[{opacity:0,transform:'scale(.92)'},{opacity:1,transform:'none'}],{kind:'enter',key:'ring-relocation'}):
  animateUI(surface,[pose(from),pose(to)],{duration,key:'ring-relocation',easing:'cubic-bezier(.24,.68,.24,1)',fill:'both'});
 const stop=simple?null:pulsarBurst(doc,from,to,{...motion,duration,ringDuration});
 return Object.assign(()=>{animation?.cancel();stop?.();},{finished:Promise.allSettled([animation?.finished,stop?.finished])});
}

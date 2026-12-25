// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Halo/official/AGENTS.md | ring 3
// Chains: module-local; query impact before editing
// Regions: halo; mountHaloInstrument; clocks; paintHaloState
// Impact: python -B scripts/code-atlas.py show Halo/official/instrument.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import {PresenceWait,haloState,presenceCode} from './effects.mjs';
// Official classic geometry, shared by all host adapters.
// Each tool has a fixed silhouette and an independently drawn moving part.
const toolMarks = {
 terminal:['M11 13h18v14H11z','M14 17l3 3-3 3m6 0h5'],
 reader:['M14 11h9l4 4v14H14zm9 0v4h4','M17 18h7m-7 4h5m-5 4h6'],
 search:['M25 24l4 5','M25 18a7 7 0 1 1-14 0a7 7 0 0 1 14 0'],
 editor:['M12 27h15m-13-5-1 4 4-1 10-10-3-3z','M16 22l7-7'],
 typing:['M10 15h20v12H10z','M13 18h2m3 0h2m3 0h3m-13 4h2m3 0h8'],
 browser:['M10 13h20v15H10zm0 4h20','M14 21h11m-11 3h7'],
 map:['M13 12v13m0-9h9m-9 9h9','M22 14h5v4h-5zm0 9h5v4h-5z'],
 generic:['M20 11l9 5v9l-9 5-9-5v-9z','M12 16l8 5 8-5m-8 5v8'],
};
const toolGeometry=Object.entries(toolMarks).map(([id,[frame,mark]])=>
 `<g class="halo-tool" data-mark="${id}"><path d="${frame}"/><path class="tool-ink" pathLength="100" d="${mark}"/></g>`).join('');
const rim=`<svg class="halo" viewBox="0 0 40 40" aria-hidden="true"><circle class="halo-edge" cx="20" cy="20" r="15.4"/><circle class="halo-flow" cx="20" cy="20" r="15.4" pathLength="100"/>`;
const workingLayers=`<circle class="halo-wave" cx="20" cy="20" r="10"/><circle class="halo-orbit" cx="20" cy="20" r="10"/><path class="halo-cursor" d="M13 15h13M13 20h10M13 25h12M27 22v5"/><g class="halo-reader"><path d="M14 11h13v18H14zM17 15h7M17 19h6M17 23h7"/><path class="halo-scan" d="M12 19h17"/></g><g class="halo-wait"><circle cx="20" cy="9" r="1.15"/><circle cx="31" cy="20" r=".9"/><circle cx="20" cy="31" r=".75"/></g><g class="halo-long"><circle cx="20" cy="20" r="9"/><circle cx="20" cy="20" r="5"/></g><text class="halo-code" x="20" y="23" text-anchor="middle">&gt;_01</text>${toolGeometry}`;
export const halo=rim+workingLayers+'</svg>';
const resting=rim+'</svg>';
const unfinished=new WeakMap();

// Completed chat rows have no moving tool marks. Keep the SVG and portrait
// stable, and append working layers at most once if this same row goes live.
// The retained SVG can be temporarily detached while a custom theme is active.
// AI-NODE: halo.instrument | Halo 动效与状态 | mountHaloInstrument | foundation.halo, reading.portrait
export function mountHaloInstrument(node,rest=false){
 if(!node.classList.contains('halo-surface'))node.classList.add('halo-surface');
 let svg=node.querySelector(':scope > .halo');
 if(!svg&&!node.dataset.haloCustom){
  node.insertAdjacentHTML('afterbegin',rest?resting:halo);
  svg=node.querySelector(':scope > .halo');
  if(rest)unfinished.set(node,svg);
 }
 return svg;
}
function activate(node){
 const svg=unfinished.get(node);
 if(!svg)return;
 svg.insertAdjacentHTML('beforeend',workingLayers);
 unfinished.delete(node);
}
const clocks=new WeakMap();
export function paintHaloState(node,state='idle',effect='generic',{now=performance.now(),reduced=false,recent}={}){
 state=haloState(state);
 if(state!=='idle'||node.dataset.haloLive==='true')activate(node);
 let clock=clocks.get(node);if(!clock){clock={wait:new PresenceWait(),until:0,held:'generic',prior:null};clocks.set(node,clock);}
 const visual=clock.wait.project(state,effect,now);
 const receipt=typeof recent==='string'?recent:recent?.key;
 const receiptEffect=typeof recent==='string'?recent:recent?.effect;
 if(state==='tool'){clock.held=effect;clock.until=now+1600;}
 else if(receipt&&receipt!==clock.prior){clock.held=receiptEffect;clock.until=now+1600;}
 // Timer ticks only refresh the drawing. Only a snapshot can replace a receipt.
 if(recent!==undefined)clock.prior=receipt;
 if(!['tool','thinking','body','waiting','connecting','compacting'].includes(state))clock.until=0;
 const last=now<clock.until?clock.held:'';
 const toolMark=state==='tool'?effect:['waiting','connecting'].includes(state)?last:'';
 const fields={state,effect:visual.effect,carry:String(visual.carry),recent:last,toolMark,longWait:String(visual.longWait)};
 for(const [key,value] of Object.entries(fields))if(node.dataset[key]!==value)node.dataset[key]=value;
 const code=node.querySelector('.halo-code'),text=presenceCode(now,reduced);
 if(code&&state==='tool'&&effect==='terminal'&&code.textContent!==text)code.textContent=text;
 return visual;
} 


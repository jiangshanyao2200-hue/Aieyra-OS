// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: archiveCutoff; createArchiveLayout
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/chat-history-layout.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Defer only older, completed replies. Keep the last screenfuls live during
// streaming, tail handoff and short history walks. Don't attach a timer.
export const archiveCutoff=length=>length>=240?length-48:0;

function settled(e){
 return e.from!=='user'&&!e.live&&!e.work&&!e.streaming&&!e.operation&&!e.operations&&
  !e.greeting&&!e.thought&&!e.subprocess&&!e.talk&&!e.brief&&!e.stopRun&&!e.problem&&
  !e.artifacts?.length&&!e.memberCards?.length&&!e.attachments?.length&&!e.retryable;
}

// At fractional display scales ResizeObserver rounds both box sizes to CSS
// subpixels. Restore the missing fraction from the border box, without
// treating a temporary transform as a new text height.
function contentHeight(row,entry){
 const content=entry.contentRect.height;
 const border=entry.borderBoxSize?.[0]?.blockSize;
 if(!border||!content)return content;
 const difference=row.getBoundingClientRect().height-border;
 if(Math.abs(difference)>1/64)return content;
 // Chromium rounds down during conversion to intrinsic device layout units.
 return Math.ceil((content+difference)*1024)/1024;
}

// Measure the content box, not the border box. Accounting for padding twice
// caused a page of accumulated scroll error on long conversations.
export function createArchiveLayout(root){
 const win=root.ownerDocument?.defaultView;
 if(!win?.ResizeObserver||!win.CSS?.supports?.('contain-intrinsic-block-size','auto 1px'))return;
 const waiting=new Set(),measured=new WeakSet(),pending=new Map();
 let commitFrame=0;
 function flush(){
  commitFrame=0;
  for(const [row,height] of pending){
   if(!row.isConnected)continue;
   measured.add(row);
   row.style.setProperty('--chat-retained-size',height+'px');
   row.toggleAttribute('data-chat-measured',true);
  }
  pending.clear();
 }
 const observer=new win.ResizeObserver(entries=>{
  // Complete all layout reads during RO delivery, then defer content-visibility
  // attribute writes to the next animation frame so ancestor observers never loop.
  for(const entry of entries){
   const row=entry.target;
   if(!waiting.has(row)||!row.isConnected)continue;
   const height=contentHeight(row,entry);
   if(Number.isFinite(height)&&height>0){
    observer.unobserve(row);waiting.delete(row);
    pending.set(row,height);
   }
  }
  if(pending.size&&!commitFrame)commitFrame=win.requestAnimationFrame(flush);
 });
 function reset(row){
  pending.delete(row);
  if(waiting.delete(row))observer.unobserve(row);
  if(!measured.delete(row))return;
  row.removeAttribute('data-chat-measured');row.style.removeProperty('--chat-retained-size');
 }
 return {
  track(row,e,older){
   if(!older||!settled(e)){reset(row);return;}
   if(waiting.has(row)||measured.has(row)||pending.has(row))return;
   waiting.add(row);observer.observe(row);
  },
  reset,
  clear(){if(commitFrame){win.cancelAnimationFrame(commitFrame);commitFrame=0;}pending.clear();observer.disconnect();waiting.clear();}
 };
}

// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: recentHomeTurns
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/conversation-pages.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Count user inputs only after joining the two recipients. A late reply from
// outside the window must not bring a retired turn back to the visible chat.
export function recentHomeTurns(entries){
 const visible=new Set();
 let start=0;
 for(let i=entries.length-1;i>=0;i--){
  const e=entries[i];
  if(e.from!=='user')continue;
  visible.add(e.id);
  if(visible.size===10){start=i;break;}
 }
 if(!start)return entries;
 const excluded=new Set(entries.slice(0,start).filter(e=>e.from==='user').map(e=>e.id));
 return entries.slice(start).filter(e=>e.from==='user'||!excluded.has(e.runTurn||e.turnID));
}

// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: presenceRingSize
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/eyra-presence-geometry.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

// Logical pixels, shared by the main page and every native module projection.
import chatLayout from './chat-layout-schema.mjs';
const avatar=chatLayout.find(field=>field.key==='eyraAvatar');
export function presenceRingSize(height,preferred=avatar.value){
 const size=Number(preferred);
 return Math.min(Number.isFinite(size)&&size>0?size:avatar.value,Math.max(1,height-80));
}

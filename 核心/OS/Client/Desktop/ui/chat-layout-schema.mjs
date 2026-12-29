// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/ui/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: module initialization / declarations
// Impact: python -B scripts/code-atlas.py show Client/Desktop/ui/chat-layout-schema.mjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

import fields from '../../../Theme/official/default/chat-layout-schema.mjs';
export default fields;

// Same keys, units and CSS bindings as a full-width conversation. Width and
// position belong to the workspace split and are never user layout fields.
const sidebar={
 eyraAvatar:[36,24,64],userAvatar:[36,24,64],
 eyraName:[15,11,22],userName:[15,11,22],
 eyraIdentityGap:[8,0,24],userIdentityGap:[8,0,24],
 eyraTextGap:[2,0,18],userTextGap:[2,0,18],
 textSize:[14,11,22],lineHeight:[1.6,1.2,2.4],top:[20,0,64],gap:[1,0,24]
};
export const SIDEBAR_CHAT_LAYOUT=fields.filter(f=>Object.hasOwn(sidebar,f.key)).map(f=>{
 const [value,min,max]=sidebar[f.key];
 return {...f,tab:'sidebar',label:f.label.replace('Eyra ','助手'),value,min,max};
});

'use strict';
// Chromium requests several media devices together but checks each separately.
// Session grants remain scoped to the profile, site and exact device kind.
function permissionKeys(profile,permission,site,details={}){
 const info=details&&typeof details==='object'?details:{};
 let origin;try{const address=new URL(site);if(!['http:','https:'].includes(address.protocol))return [];origin=address.origin;}catch{return [];}
 let embedder=origin;
 const rawEmbedder=info.embeddingOrigin??(info.requestingUrl&&info.securityOrigin?info.securityOrigin:undefined);
 if(rawEmbedder!==undefined&&rawEmbedder!==''){
  try{const emb=new URL(rawEmbedder);if(!['http:','https:'].includes(emb.protocol))return [];embedder=emb.origin;}catch{return [];}
 }
 const kinds=permission==='media'?(Array.isArray(info.mediaTypes)?info.mediaTypes:[info.mediaType]):[''];
 if(!kinds.length||permission==='media'&&kinds.some(kind=>!['audio','video'].includes(kind)))return [];
 return [...new Set(kinds)].map(kind=>JSON.stringify([profile,origin,embedder,permission,kind]));
}
module.exports={permissionKeys};

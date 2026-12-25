// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; createModuleOrder
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/module-order.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const {MODULES}=require('./module-catalog.cjs');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {withWriteLock}=require('../../../Core/platform/config-file.cjs');
function createModuleOrder(dockFile,orderFile){
 // Operations lives in the main renderer. It owns a sortable slot, never a
 // detachable module. Keep slots for temporarily hidden and detached entries.
 const ids=MODULES.map(s=>s.id);
 if(!ids.includes('operations'))ids.splice(ids.indexOf('home')+1,0,'operations');
 let memory=ids;
 function stored(file){
  if(!file)return null;
  try{return JSON.parse(fs.readFileSync(file,'utf8'));}catch(error){if(error.code==='ENOENT'||error instanceof SyntaxError)return null;throw error;}
 }
 function read(){
  const saved=stored(orderFile)?.order??stored(dockFile)?.order??memory;
  if(!Array.isArray(saved))return [...ids];
  const order=[...new Set(saved.filter(id=>ids.includes(id)))];
  if(!order.includes('home'))order.unshift('home');
  // Older bars rendered Operations after Home through CSS. Backfill only
  // missing slots. Once moved, even Home keeps its exact saved position.
  const added=['operations','code','workspace'].filter(id=>ids.includes(id)&&!order.includes(id));
  order.splice(order.indexOf('home')+1,0,...added);
  return [...new Set([...order,...ids])];
 }
 return {read,write(order){
  if(!Array.isArray(order)||order.length!==ids.length||ids.some(id=>!order.includes(id)))throw Error('模块排序无效');
  if(orderFile)withWriteLock(orderFile,undefined,()=>{
   const tmp=path.join(path.dirname(orderFile),crypto.randomUUID()+'.tmp');
   try{fs.writeFileSync(tmp,JSON.stringify({order})+'\n',{mode:0o600,flag:'wx'});fs.renameSync(tmp,orderFile);}
   finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}
  });
  memory=[...order];return [...order];
 }};
}
module.exports={createModuleOrder};

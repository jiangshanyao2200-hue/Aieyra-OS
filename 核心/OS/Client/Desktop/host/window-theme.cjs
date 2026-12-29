// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/host/AGENTS.md | ring 1
// Chains: module-local; query impact before editing
// Regions: fs; createWindowTheme
// Impact: python -B scripts/code-atlas.py show Client/Desktop/host/window-theme.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const fs=require('node:fs'),path=require('node:path');
const {createProfileStore}=require('./profile.cjs');
const {createAppearanceStore}=require('../src/os-appearance.cjs');
// Share one fs.watchFile poller per config directory across all window surfaces.
const sharedWatchers=new Map();

function createWindowTheme(config){
 const dir=path.dirname(config),resolvedDir=path.resolve(dir),key=process.platform==='win32'?resolvedDir.toLowerCase():resolvedDir;
 const profile=createProfileStore(config),appearance=createAppearanceStore(config);
 const files=['companion-profile.json','os-appearance.json'].map(name=>path.join(dir,name));
 let stamp='',cached=null;
 function read(){
  const next=files.map(file=>{try{const s=fs.lstatSync(file);if(s.isSymbolicLink()||!s.isFile())return 'link';return s.mtimeMs+':'+s.size+':'+s.ino;}catch{return 'missing';}}).join('|');
  if(!cached||stamp!==next){
   const p=profile.read(),a=appearance.read();
   const {background,backgroundBlur,backgroundOpacity,chatBlur,chatOpacity,userRingColor}=p;
   cached={ok:true,background,backgroundBlur,backgroundOpacity,chatBlur,chatOpacity,userRingColor,
    ...(a.ok!==false?{settings:a.settings,fields:a.fields,version:a.version}:{})};stamp=next;
  }
  return cached;
 }
 function watch(changed){
  let entry=sharedWatchers.get(key);
  if(!entry){
   const listeners=new Set();
   const onChange=()=>{for(const fn of [...listeners])try{fn();}catch{}};
   for(const file of files)fs.watchFile(file,{interval:500,persistent:false},onChange);
   entry={files,listeners,onChange};
   sharedWatchers.set(key,entry);
  }
  const notify=()=>changed(read());
  entry.listeners.add(notify);
  let active=true;
  return ()=>{
   if(!active)return;
   active=false;
   entry.listeners.delete(notify);
   if(entry.listeners.size===0&&sharedWatchers.get(key)===entry){
    sharedWatchers.delete(key);
    for(const file of entry.files)fs.unwatchFile(file,entry.onChange);
   }
  };
 }
 return {read,watch};
}
module.exports={createWindowTheme};

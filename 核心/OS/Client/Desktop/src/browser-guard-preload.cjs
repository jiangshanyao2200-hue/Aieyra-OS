// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: module initialization / declarations
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/browser-guard-preload.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const listen=(channel,forwardValue=true)=>callback=>{
 if(typeof callback!=='function')return ()=>{};
 const listener=forwardValue?(_event,value)=>callback(value):()=>callback();
 ipcRenderer.on(channel,listener);
 return ()=>ipcRenderer.removeListener(channel,listener);
};
contextBridge.exposeInMainWorld('aieyraTakeover',()=>ipcRenderer.send('agent-browser:takeover'));
contextBridge.exposeInMainWorld('aieyraBrowserIcon',Object.freeze({
 open:()=>ipcRenderer.send('agent-browser:programIcon'),
 onState:listen('agent-browser:iconState',true),
 onFocus:listen('agent-browser:focusIcon',false),
}));

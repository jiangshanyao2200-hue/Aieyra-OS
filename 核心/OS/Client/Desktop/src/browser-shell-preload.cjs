// <AI-CHAIN v1>
// Map: CODEMAP.md
// Owner: Client/Desktop/src/AGENTS.md | ring 2
// Chains: module-local; query impact before editing
// Regions: module initialization / declarations
// Impact: python -B scripts/code-atlas.py show Client/Desktop/src/browser-shell-preload.cjs
// Rules: follow the linked map and nearest AGENTS; retain semantic/why comments.
// </AI-CHAIN>

'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const listen=channel=>fn=>{
 if(typeof fn!=='function')return ()=>{};
 const listener=(_event,value)=>fn(value);
 ipcRenderer.on(channel,listener);
 return ()=>ipcRenderer.removeListener(channel,listener);
};
contextBridge.exposeInMainWorld('aieyraBrowserActivity',Object.freeze({listen:listen('agent-browser:toolbarActivity')}));
contextBridge.exposeInMainWorld('aieyraBrowserTitlebar',Object.freeze({listen:listen('agent-browser:titlebar'),focusIcon:()=>ipcRenderer.send('agent-browser:focusIcon')}));
contextBridge.exposeInMainWorld('aieyraBrowser',Object.freeze({
 tip:value=>ipcRenderer.invoke('ui:tip',value),
 onReferenceNotice:listen('agent-browser:referenceNotice'),
 command:value=>ipcRenderer.send('agent-browser:command',value),
 onAccess:listen('agent-browser:access'),
 layout:value=>ipcRenderer.send('agent-browser:layout',value),
 backdropPainted:identity=>ipcRenderer.send('agent-browser:backdrop-painted',identity),
 onBackdrop:listen('agent-browser:backdrop'),
 onState:listen('agent-browser:state'),
 onShortcut:listen('agent-browser:shortcut'),
}));

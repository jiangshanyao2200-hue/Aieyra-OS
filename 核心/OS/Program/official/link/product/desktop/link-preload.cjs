'use strict';
const { contextBridge, ipcRenderer } = require('electron');
if (process.argv.includes('--aieyra-extension-kind=link')) {
  document.addEventListener('DOMContentLoaded', () => {
    document.documentElement.dataset.osHosted = 'true';
  }, {once:true});
}
contextBridge.exposeInMainWorld('linkDesktop', {
  ...(process.argv.includes('--aieyra-extension-kind=link') ? {
    growth: payload => ipcRenderer.invoke('link:growth',payload),
    onGrowthChanged: callback => {
      const listener=()=>callback();
      ipcRenderer.on('link:identity-changed',listener);
      return ()=>ipcRenderer.removeListener('link:identity-changed',listener);
    },
    programWallpaper: args => ipcRenderer.invoke('link:wallpaper',args),
    onWallpaper: callback => {
      const listener=(_event,msg)=>{if(msg?.action==='corner')callback({action:'corner',inside:msg.inside});};
      ipcRenderer.on('extension:wallpaper',listener);
      return ()=>ipcRenderer.removeListener('extension:wallpaper',listener);
    },
    onSettingsChanged: callback => {
      const listener=(_event,value)=>{if(value?.method==='saveProfile')callback({method:'saveProfile'});};
      ipcRenderer.on('extension:settingsChanged',listener);
      return ()=>ipcRenderer.removeListener('extension:settingsChanged',listener);
    },
    observing: () => ipcRenderer.invoke('link:observing'),
    avatarBounds: () => ipcRenderer.invoke('link:avatar-bounds'),
    programSections: args => ipcRenderer.invoke('link:programSections',args),
    onAppearance: callback => {
      let current;
      const changed = (_event, value) => {current=value;callback(value);};
      ipcRenderer.on('link:appearance',changed);
      void ipcRenderer.invoke('link:read-appearance')
        .then(value=>{if(current===undefined&&value)callback(value);}).catch(()=>{});
      return () => {current=null;ipcRenderer.removeListener('link:appearance',changed);};
    },
    onVisibility: callback => {
      const changed=(_event,state)=>callback(state.visible);
      ipcRenderer.on('extension:visibility',changed);
      return ()=>ipcRenderer.removeListener('extension:visibility',changed);
    },
  } : {}),
  osSeats: () => ipcRenderer.invoke('link:os-seats'),
  copyAccess: project => ipcRenderer.invoke('link:copy-access', project),
  recoverOffice: () => ipcRenderer.invoke('link:recover-office'),
  ...(process.argv.includes('--aieyra-link-cloud') ? {
    collaboration: action => ipcRenderer.invoke('link:collaboration', action),
    onIdentityChanged: callback => {
      const listener=(_event,signedIn)=>callback(signedIn===true);
      ipcRenderer.on('link:identity-changed',listener);
      return ()=>ipcRenderer.removeListener('link:identity-changed',listener);
    },
  } : {}),
});

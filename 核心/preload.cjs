const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('aieyra', {
  read: () => ipcRenderer.invoke('research:read'),
  act: (action, value) => ipcRenderer.invoke('research:act', action, value),
  observe: receive => {
    const listener = (_event, state) => receive(state);
    ipcRenderer.on('research:state', listener);
    return () => ipcRenderer.removeListener('research:state', listener);
  },
  window: action => ipcRenderer.invoke('research:window', action),
});

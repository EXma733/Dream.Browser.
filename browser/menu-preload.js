const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('menuAPI', {
  onOut: (cb) => ipcRenderer.on('menu:out', () => cb()),
  onRender: (cb) => ipcRenderer.on('menu:render', (_e, data) => cb(data)),
  action: (a) => ipcRenderer.send('menu:action', String(a)),
  close: () => ipcRenderer.send('menu:close')
});

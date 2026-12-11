const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('topnote', {
  hideWindow: () => ipcRenderer.send('window:hide'),
  quitApp: () => ipcRenderer.send('app:quit'),
});

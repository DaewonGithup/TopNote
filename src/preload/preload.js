const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('topnote', {
  loadNotes: () => ipcRenderer.invoke('notes:load'),
  saveNotes: (data) => ipcRenderer.invoke('notes:save', data),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  onSettingsChanged: (cb) => ipcRenderer.on('settings:changed', (_e, settings) => cb(settings)),
  onClickThroughChanged: (cb) => ipcRenderer.on('clickthrough:changed', (_e, on) => cb(on)),
  hideWindow: () => ipcRenderer.send('window:hide'),
  quitApp: () => ipcRenderer.send('app:quit'),
  // 종료 직전 메인이 보낸다. cb(저장)가 끝나면 메인에 알린다.
  onFlushRequest: (cb) => ipcRenderer.on('app:flush', async () => {
    try {
      await cb();
    } finally {
      ipcRenderer.send('app:flushed');
    }
  }),
});

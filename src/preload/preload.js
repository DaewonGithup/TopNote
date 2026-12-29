const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('topnote', {
  loadNotes: () => ipcRenderer.invoke('notes:load'),
  saveNotes: (data) => ipcRenderer.invoke('notes:save', data),
  saveImage: (id, bytes) => ipcRenderer.invoke('image:save', id, bytes),
  imagesToHtml: (text) => ipcRenderer.sendSync('image:html', text),
  previewImage: (id) => ipcRenderer.send('image:preview', id),
  openImage: (id) => ipcRenderer.invoke('image:open', id),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (patch) => ipcRenderer.invoke('settings:update', patch),
  resetShortcuts: () => ipcRenderer.invoke('shortcuts:reset'),
  suspendShortcuts: (on) => ipcRenderer.send('shortcuts:suspend', on),
  getCredits: () => ipcRenderer.invoke('credits:get'),
  onSettingsChanged: (cb) => ipcRenderer.on('settings:changed', (_e, settings) => cb(settings)),
  onDimmedChanged: (cb) => ipcRenderer.on('window:dimmed', (_e, on) => cb(on)),
  onOpenSettings: (cb) => ipcRenderer.on('settings:open', () => cb()),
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

const { ipcMain } = require('electron');
const { isValidNotes } = require('./notes');

// 우리 창이 보낸 메시지만 처리한다.
function registerIpc(ctx) {
  const ours = (e) => e.sender === ctx.win.webContents;

  ipcMain.handle('notes:load', (e) => {
    if (!ours(e)) throw new Error('unknown sender');
    const recovered = ctx.recovered;
    ctx.recovered = false; // 복구 안내는 한 번만 띄운다.
    return { data: ctx.notes, recovered };
  });

  ipcMain.handle('notes:save', (e, data) => {
    if (!ours(e)) throw new Error('unknown sender');
    if (!isValidNotes(data)) throw new Error('invalid notes');
    ctx.saveNotes(data);
  });

  ipcMain.handle('settings:get', (e) => {
    if (!ours(e)) throw new Error('unknown sender');
    return ctx.settings;
  });

  ipcMain.on('window:hide', (e) => ours(e) && ctx.win.hide());
  ipcMain.on('app:quit', (e) => ours(e) && ctx.requestQuit());
  ipcMain.on('app:flushed', (e) => ours(e) && ctx.onFlushed?.());
}

module.exports = { registerIpc };

const { ipcMain } = require('electron');
const { isValidNotes } = require('./notes');
const credits = require('../renderer/credits.json');

// 우리 창이 보낸 메시지만 처리한다.
function registerIpc(ctx) {
  const ours = (e) => e.sender === ctx.win.webContents;

  ipcMain.handle('notes:load', (e) => {
    if (!ours(e)) throw new Error('unknown sender');
    return { data: ctx.notes, notices: ctx.notices.splice(0) }; // 안내는 한 번만 띄운다.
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

  ipcMain.handle('settings:update', (e, patch) => {
    if (!ours(e)) throw new Error('unknown sender');
    return ctx.updateSettings(patch);
  });

  ipcMain.handle('shortcuts:reset', (e) => {
    if (!ours(e)) throw new Error('unknown sender');
    return ctx.resetShortcuts();
  });

  ipcMain.handle('credits:get', (e) => {
    if (!ours(e)) throw new Error('unknown sender');
    return credits;
  });

  ipcMain.on('shortcuts:suspend', (e, on) => ours(e) && ctx.suspendShortcuts(on === true));
  ipcMain.on('window:hide', (e) => ours(e) && ctx.win.hide());
  ipcMain.on('app:quit', (e) => ours(e) && ctx.requestQuit());
  ipcMain.on('app:flushed', (e) => ours(e) && ctx.onFlushed?.());
}

module.exports = { registerIpc };

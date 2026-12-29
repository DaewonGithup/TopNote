const { ipcMain } = require('electron');
const fs = require('fs');
const { isValidNotes } = require('./notes');
const { imageFile, saveImage, toHtml } = require('./images');
const { openImageWindow, previewImage } = require('./window');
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

  ipcMain.handle('image:save', (e, id, bytes) => {
    if (!ours(e)) throw new Error('unknown sender');
    saveImage(ctx.imagesDir, id, bytes);
  });

  // 복사 이벤트 안에서 바로 클립보드에 넣어야 하므로 동기로 답한다.
  ipcMain.on('image:html', (e, text) => {
    e.returnValue = ours(e) && typeof text === 'string' ? toHtml(ctx.imagesDir, text) : '';
  });

  // id가 null이면 미리보기를 숨긴다.
  ipcMain.on('image:preview', (e, id) => {
    if (!ours(e)) return;
    const file = id === null ? null : imageFile(ctx.imagesDir, id);
    previewImage(ctx.win, file && fs.existsSync(file) ? file : null);
  });

  // 반환: 파일이 없으면 false
  ipcMain.handle('image:open', (e, id) => {
    if (!ours(e)) throw new Error('unknown sender');
    const file = imageFile(ctx.imagesDir, id);
    if (!fs.existsSync(file)) return false;
    openImageWindow(ctx.win, file);
    return true;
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
  ipcMain.on('window:hide', (e) => ours(e) && ctx.win.minimize());
  ipcMain.on('app:quit', (e) => ours(e) && ctx.requestQuit());
  ipcMain.on('app:flushed', (e) => ours(e) && ctx.onFlushed?.());
}

module.exports = { registerIpc };

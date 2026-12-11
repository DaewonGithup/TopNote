const { app, ipcMain } = require('electron');
const { createWindow, showWindow, toggleWindow } = require('./window');
const { createTray } = require('./tray');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let win;
  let tray; // 가비지 컬렉션으로 트레이 아이콘이 사라지지 않게 참조를 유지한다.

  app.on('second-instance', () => win && showWindow(win));

  app.whenReady().then(() => {
    win = createWindow({ bounds: { width: 320, height: 400 }, acrylic: true });
    tray = createTray({ toggle: () => toggleWindow(win), quit: () => app.quit() });

    ipcMain.on('window:hide', () => win.hide());
    ipcMain.on('app:quit', () => app.quit());
  });

  app.on('window-all-closed', () => app.quit());
}

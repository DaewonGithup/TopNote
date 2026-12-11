const { app, Menu } = require('electron');
const path = require('path');
const { createWindow, showWindow, toggleWindow } = require('./window');
const { createTray } = require('./tray');
const { registerIpc } = require('./ipc');
const { readJson, writeJsonAtomic } = require('./storage');
const { normalizeSettings, isSettingsFile } = require('./settings');
const { emptyNotes, isValidNotes } = require('./notes');

const FLUSH_TIMEOUT_MS = 2000;
const BOUNDS_SAVE_DELAY_MS = 500;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  let win;
  let tray; // 가비지 컬렉션으로 트레이 아이콘이 사라지지 않게 참조를 유지한다.
  let quitting = false;

  const dataDir = app.getPath('userData');
  const notesFile = path.join(dataDir, 'notes.json');
  const settingsFile = path.join(dataDir, 'settings.json');

  // 화면에 대기 중인 저장을 끝내게 한 뒤 종료한다. 응답이 없으면 FLUSH_TIMEOUT_MS 뒤 그냥 종료한다.
  function requestQuit() {
    if (quitting) return;
    quitting = true;
    const done = () => app.quit();
    const timer = setTimeout(done, FLUSH_TIMEOUT_MS);
    ctx.onFlushed = () => { clearTimeout(timer); done(); };
    win.webContents.send('app:flush');
  }

  const ctx = {
    notes: null,
    settings: null,
    recovered: false,
    onFlushed: null,
    get win() { return win; },
    saveNotes(data) {
      ctx.notes = data;
      writeJsonAtomic(notesFile, data);
    },
    saveSettings() {
      writeJsonAtomic(settingsFile, ctx.settings);
    },
    requestQuit,
  };

  app.on('second-instance', () => win && showWindow(win));

  app.whenReady().then(() => {
    // 기본 메뉴의 Ctrl+W(창 닫기), Ctrl+R(새로고침) 등이 저장 없이 창을 닫지 않도록 메뉴를 없앤다.
    Menu.setApplicationMenu(null);

    const settingsRes = readJson(settingsFile, isSettingsFile);
    const notesRes = readJson(notesFile, isValidNotes);
    ctx.settings = normalizeSettings(settingsRes.data);
    ctx.notes = notesRes.data ?? emptyNotes();
    ctx.recovered = settingsRes.recovered || notesRes.recovered;

    win = createWindow({ bounds: ctx.settings.window, acrylic: ctx.settings.acrylic });
    tray = createTray({ toggle: () => toggleWindow(win), quit: requestQuit });
    registerIpc(ctx);

    // Alt+F4 등으로 창이 닫히려 해도 저장 후 종료 흐름을 탄다.
    win.on('close', (e) => {
      if (!quitting) {
        e.preventDefault();
        requestQuit();
      }
    });

    // 'moved'에서는 위치만 저장한다. 고배율 화면에서 제목 바를 끌어 옮기면 크기가 1px씩 달라지는데, 그 값이 누적되지 않게 하기 위해서다.
    let boundsTimer;
    let sizeChanged = false;
    const saveBounds = (sizeToo) => {
      sizeChanged ||= sizeToo;
      clearTimeout(boundsTimer);
      boundsTimer = setTimeout(() => {
        if (win.isDestroyed()) return;
        const { x, y, width, height } = win.getBounds();
        ctx.settings.window = sizeChanged ? { x, y, width, height } : { ...ctx.settings.window, x, y };
        sizeChanged = false;
        ctx.saveSettings();
      }, BOUNDS_SAVE_DELAY_MS);
    };
    win.on('moved', () => saveBounds(false));
    win.on('resized', () => saveBounds(true));
  });

  app.on('window-all-closed', () => app.quit());
}

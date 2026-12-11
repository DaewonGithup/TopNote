const { app, Menu, globalShortcut, nativeTheme, screen } = require('electron');
const path = require('path');
const { createWindow, showWindow, toggleWindow, backgroundMaterial } = require('./window');
const { createTray } = require('./tray');
const { registerIpc } = require('./ipc');
const { readJson, writeJsonAtomic } = require('./storage');
const { normalizeSettings, isSettingsFile, applyPatch } = require('./settings');
const { emptyNotes, isNotesFile, migrateNotes } = require('./notes');
const { registerGlobal, DEFAULT_SHORTCUTS } = require('./shortcuts');

const FLUSH_TIMEOUT_MS = 2000;
const BOUNDS_SAVE_DELAY_MS = 500;
const OPACITY_STEP = 5;
const HOVER_POLL_MS = 150;
const PREVIEW_MS = 1500;
const ACTION_LABELS = {
  toggleVisible: '표시/숨김',
  toggleClickThrough: '클릭 통과',
  opacityUp: '투명도 올리기',
  opacityDown: '투명도 내리기',
};

// 개발과 시험용: 실제 메모와 섞이지 않게 데이터 폴더를 바꾼다. 단일 실행 잠금도 이 폴더 기준이라 따로 뜬다.
if (process.env.TOPNOTE_USER_DATA) app.setPath('userData', process.env.TOPNOTE_USER_DATA);

// Acrylic 색조는 앱 CSS가 아니라 창의 밝기 모드를 따른다. 테마와 맞추지 않으면 Windows가 라이트 모드일 때
// 다크 테마 메모 뒤에 밝은 회색 블러가 깔려 흰 글자가 묻힌다.
const syncNativeTheme = (theme) => { nativeTheme.themeSource = theme === 'dark' ? 'dark' : 'light'; };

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

  // 클릭 통과는 저장하지 않는다. 시작할 때 항상 꺼져 있어야 해제 못 하고 갇히는 일이 없다.
  let clickThrough = false;
  function setClickThrough(on) {
    clickThrough = on;
    win.setIgnoreMouseEvents(on);
    tray.update({ clickThrough });
    win.webContents.send('clickthrough:changed', on);
    updateDim();
  }

  // 마우스가 올라가 있거나 포커스가 있으면 불투명, 아니면 설정한 불투명도로 흐리게 보인다.
  // 클릭 통과 중에는 항상 흐리게 둔다. 불투명도를 바꾼 직후 PREVIEW_MS 동안은 결과를 보여 주려고 흐리게 둔다.
  // 마우스 위치는 이벤트 대신 주기적으로 확인한다. 제목 바(drag 영역)에서는 화면 쪽 마우스 이벤트가 오지 않기 때문이다.
  let hovered = false;
  let focused = false;
  let previewTimer = null;
  let dimmed = null;
  function updateDim() {
    const next = clickThrough || previewTimer !== null || !(hovered || focused);
    if (next === dimmed) return;
    dimmed = next;
    win.webContents.send('window:dimmed', next);
  }
  function preview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => { previewTimer = null; updateDim(); }, PREVIEW_MS);
    updateDim();
  }
  function watchDim() {
    win.on('focus', () => { focused = true; updateDim(); });
    win.on('blur', () => { focused = false; updateDim(); });
    win.webContents.on('did-finish-load', () => { dimmed = null; updateDim(); }); // 새로 그린 화면에 현재 상태를 다시 보낸다.
    const timer = setInterval(() => {
      if (!win.isVisible()) return;
      const p = screen.getCursorScreenPoint();
      const b = win.getBounds();
      hovered = p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height;
      updateDim();
    }, HOVER_POLL_MS);
    win.on('closed', () => clearInterval(timer));
  }

  function changeOpacity(delta) {
    const opacity = Math.min(100, Math.max(20, ctx.settings.opacity + delta));
    if (opacity !== ctx.settings.opacity) updateSettings({ opacity });
  }

  const shortcutHandlers = {
    toggleVisible: () => toggleWindow(win),
    toggleClickThrough: () => setClickThrough(!clickThrough),
    opacityUp: () => changeOpacity(OPACITY_STEP),
    opacityDown: () => changeOpacity(-OPACITY_STEP),
  };
  const registerShortcuts = (shortcuts) => registerGlobal(globalShortcut, shortcuts, shortcutHandlers);

  // 포터블 exe는 임시 폴더에 풀려 실행되므로 원래 exe 경로(PORTABLE_EXECUTABLE_FILE)를 등록한다.
  // 개발 실행(electron .)에서는 앱 폴더를 인자로 넘겨야 같은 앱이 뜬다.
  function setAutoStart(on) {
    app.setLoginItemSettings({
      openAtLogin: on,
      path: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath,
      args: app.isPackaged ? [] : [app.getAppPath()],
    });
  }

  // 반환: { ok, settings, error }
  function updateSettings(patch) {
    const prev = ctx.settings;
    const res = applyPatch(prev, patch);
    if (res.error) return { ok: false, error: res.error, settings: prev };
    const next = res.settings;

    if (JSON.stringify(next.shortcuts) !== JSON.stringify(prev.shortcuts) && registerShortcuts(next.shortcuts).length) {
      registerShortcuts(prev.shortcuts);
      return { ok: false, error: 'SHORTCUT_IN_USE', settings: prev };
    }
    if (next.acrylic !== prev.acrylic) {
      win.setBackgroundMaterial(backgroundMaterial(next.acrylic));
      win.setBackgroundColor('#00000000'); // 실행 중 Acrylic을 끄면 창이 불투명해지는 것을 막는다.
    }
    if (next.autoStart !== prev.autoStart) setAutoStart(next.autoStart);
    if (next.theme !== prev.theme) syncNativeTheme(next.theme);
    if (next.opacity !== prev.opacity || next.sharpText !== prev.sharpText) preview();

    ctx.settings = next;
    ctx.saveSettings();
    win.webContents.send('settings:changed', next);
    return { ok: true, settings: next };
  }

  // 단축키 입력칸에서 키를 받는 동안 전역 단축키가 먼저 가로채지 않도록 잠시 해제한다.
  function suspendShortcuts(on) {
    if (on) globalShortcut.unregisterAll();
    else registerShortcuts(ctx.settings.shortcuts);
  }

  function openSettings() {
    showWindow(win);
    win.webContents.send('settings:open');
  }

  const ctx = {
    notes: null,
    settings: null,
    notices: [], // 시작 후 화면에 한 번 띄울 안내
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
    updateSettings,
    suspendShortcuts,
    resetShortcuts: () => updateSettings({ shortcuts: DEFAULT_SHORTCUTS }),
  };

  app.on('second-instance', () => win && showWindow(win));

  app.whenReady().then(() => {
    // 기본 메뉴의 Ctrl+W(창 닫기), Ctrl+R(새로고침) 등이 저장 없이 창을 닫지 않도록 메뉴를 없앤다.
    Menu.setApplicationMenu(null);

    const settingsRes = readJson(settingsFile, isSettingsFile);
    const notesRes = readJson(notesFile, isNotesFile);
    ctx.settings = normalizeSettings(settingsRes.data);
    ctx.notes = notesRes.data ? migrateNotes(notesRes.data) : emptyNotes();
    if (settingsRes.recovered || notesRes.recovered) ctx.notices.push('저장 파일이 손상되어 데이터를 복구했습니다.');
    syncNativeTheme(ctx.settings.theme);

    win = createWindow({ bounds: ctx.settings.window, material: backgroundMaterial(ctx.settings.acrylic) });
    tray = createTray({
      toggle: () => toggleWindow(win),
      toggleClickThrough: shortcutHandlers.toggleClickThrough,
      openSettings,
      quit: requestQuit,
    });
    registerIpc(ctx);
    watchDim();

    const failed = registerShortcuts(ctx.settings.shortcuts);
    if (failed.length) ctx.notices.push(`다른 프로그램이 사용 중이라 등록하지 못한 단축키가 있습니다: ${failed.map((a) => ACTION_LABELS[a]).join(', ')}`);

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

  app.on('will-quit', () => globalShortcut.unregisterAll());
  app.on('window-all-closed', () => app.quit());
}

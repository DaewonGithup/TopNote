const { BrowserWindow, screen, shell } = require('electron');
const path = require('path');
const { besideBounds } = require('./images');

const RAISE_INTERVAL_MS = 1000;
const MIN_SIZE = { width: 200, height: 120 };

// 저장된 위치가 연결된 모니터와 겹치지 않으면(모니터 분리 등) 버리고 가운데에 띄운다.
function isOnScreen(b) {
  return screen.getAllDisplays().some(({ workArea: a }) =>
    b.x < a.x + a.width && b.x + b.width > a.x && b.y < a.y + a.height && b.y + b.height > a.y);
}

function createWindow({ bounds }) {
  const placed = Number.isInteger(bounds.x) && Number.isInteger(bounds.y) && isOnScreen(bounds);
  const win = new BrowserWindow({
    width: bounds.width,
    height: bounds.height,
    ...(placed ? { x: bounds.x, y: bounds.y } : {}),
    minWidth: MIN_SIZE.width,
    minHeight: MIN_SIZE.height,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.setAlwaysOnTop(true, 'screen-saver');
  // 다른 TopMost 창에 가려져도 다시 맨 위로 올린다. moveTop은 포커스를 뺏지 않는다.
  const raise = () => {
    if (win.isDestroyed() || win.isMinimized() || !win.isVisible()) return;
    win.setAlwaysOnTop(true, 'screen-saver');
    win.moveTop();
  };
  win.on('blur', raise);
  const timer = setInterval(raise, RAISE_INTERVAL_MS);
  win.on('closed', () => clearInterval(timer));

  // 앱 안에서는 어떤 페이지로도 이동하지 않는다. 출처 링크(https)만 기본 브라우저로 연다.
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  win.once('ready-to-show', () => showWindow(win));
  win.loadFile(path.join(__dirname, '../renderer/index.html'));
  return win;
}

function showWindow(win) {
  if (win.isMinimized()) win.restore();
  win.show();
  win.setAlwaysOnTop(true, 'screen-saver');
  win.focus();
}

// 숨기기는 최소화다. hide()를 쓰면 작업 표시줄 아이콘까지 사라져 눌러서 되살릴 수 없다.
function toggleWindow(win) {
  if (win.isMinimized()) showWindow(win);
  else win.minimize();
}

// 메모 옆(오른쪽, 자리가 없으면 왼쪽)에 뜨는 이미지 창. 그림은 Chromium이 창 크기에 맞춰 보여 준다.
const besideNote = (win) => besideBounds(win.getBounds(), screen.getDisplayMatching(win.getBounds()).workArea);
function createImageWindow(win, options) {
  const w = new BrowserWindow({
    ...besideNote(win),
    parent: win, // 메모가 1초마다 맨 위로 올라와도 이미지 창이 그 위에 남는다.
    title: 'TopNote',
    minimizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    backgroundColor: '#202024',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
    ...options,
  });
  w.setAlwaysOnTop(true, 'screen-saver');
  w.on('page-title-updated', (e) => e.preventDefault()); // 제목에 파일 이름이 나오지 않게 한다.
  w.webContents.on('will-navigate', (e) => e.preventDefault());
  const close = () => w.close();
  win.on('minimize', close);
  w.on('closed', () => win.off('minimize', close));
  return w;
}

// 클릭해서 여는 창은 하나만 쓴다. 다른 이미지를 누르면 그 창의 이미지를 바꾼다.
let imageWin = null;
let openFile = null;
function openImageWindow(win, file) {
  if (!imageWin) {
    imageWin = createImageWindow(win);
    imageWin.webContents.on('before-input-event', (_e, input) => {
      if (input.type === 'keyDown' && input.key === 'Escape') imageWin?.close();
    });
    imageWin.on('closed', () => { imageWin = openFile = null; });
  }
  openFile = file;
  imageWin.loadFile(file);
  imageWin.showInactive(); // 메모에서 계속 쓸 수 있게 포커스는 옮기지 않는다.
}

// 마우스를 올린 동안만 보이는 창. file이 null이거나 이미 클릭해서 열어 둔 이미지면 숨긴다.
let previewWin = null;
let previewFile = null;
async function previewImage(win, file) {
  previewFile = file === openFile ? null : file;
  if (!previewFile) return previewWin?.hide();
  if (!previewWin) {
    previewWin = createImageWindow(win, { frame: false, focusable: false });
    previewWin.setIgnoreMouseEvents(true); // 메모와 겹쳐도 마우스가 메모에 그대로 닿아야 깜빡이지 않는다.
    previewWin.on('closed', () => { previewWin = previewFile = null; });
  }
  previewWin.setBounds(besideNote(win));
  await previewWin.loadFile(file).catch(() => {}); // 다른 이미지로 바로 옮기면 앞의 불러오기는 취소된다.
  if (previewWin && previewFile === file) previewWin.showInactive(); // 불러오는 사이 마우스가 벗어났으면 띄우지 않는다.
}

module.exports = { createWindow, showWindow, toggleWindow, openImageWindow, previewImage };

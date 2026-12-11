const { BrowserWindow, screen, shell } = require('electron');
const os = require('os');
const path = require('path');

const RAISE_INTERVAL_MS = 1000;
const MIN_SIZE = { width: 200, height: 120 };

// 저장된 위치가 연결된 모니터와 겹치지 않으면(모니터 분리 등) 버리고 가운데에 띄운다.
function isOnScreen(b) {
  return screen.getAllDisplays().some(({ workArea: a }) =>
    b.x < a.x + a.width && b.x + b.width > a.x && b.y < a.y + a.height && b.y + b.height > a.y);
}

// Acrylic은 Windows 11 22H2(빌드 22621)부터 지원한다. 그 전에는 단색 반투명 배경만 쓴다.
const ACRYLIC_SUPPORTED = Number(os.release().split('.')[2]) >= 22621;
const backgroundMaterial = (acrylic) => (acrylic && ACRYLIC_SUPPORTED ? 'acrylic' : 'none');

function createWindow({ bounds, material }) {
  const placed = Number.isInteger(bounds.x) && Number.isInteger(bounds.y) && isOnScreen(bounds);
  const win = new BrowserWindow({
    width: bounds.width,
    height: bounds.height,
    ...(placed ? { x: bounds.x, y: bounds.y } : {}),
    minWidth: MIN_SIZE.width,
    minHeight: MIN_SIZE.height,
    frame: false,
    transparent: true,
    backgroundMaterial: material,
    skipTaskbar: true,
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
    if (win.isDestroyed() || !win.isVisible()) return;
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
  win.show();
  win.setAlwaysOnTop(true, 'screen-saver');
  win.focus();
}

function toggleWindow(win) {
  if (win.isVisible()) win.hide();
  else showWindow(win);
}

module.exports = { createWindow, showWindow, toggleWindow, backgroundMaterial };

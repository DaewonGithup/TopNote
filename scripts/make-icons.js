// assets/icon.svg를 트레이(32px)와 exe(256px)용 PNG로 변환한다. 실행: npm run icons
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const assets = path.join(__dirname, '../assets');
const SIZE = 256;
const outputs = { 'icon.png': 256, 'tray.png': 32 };

app.whenReady().then(async () => {
  const svg = fs.readFileSync(path.join(assets, 'icon.svg'), 'base64');
  const win = new BrowserWindow({
    width: SIZE, height: SIZE, show: false, frame: false, transparent: true,
    webPreferences: { offscreen: true },
  });
  const html = `<body style="margin:0"><img width="${SIZE}" height="${SIZE}" src="data:image/svg+xml;base64,${svg}">`;
  await win.loadURL('data:text/html,' + encodeURIComponent(html));
  await new Promise((r) => setTimeout(r, 500));
  const image = await win.webContents.capturePage();
  for (const [name, size] of Object.entries(outputs)) {
    fs.writeFileSync(path.join(assets, name), image.resize({ width: size, height: size, quality: 'best' }).toPNG());
  }
  app.quit();
}).catch((err) => {
  console.error(err);
  app.exit(1);
});

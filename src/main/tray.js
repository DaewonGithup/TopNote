const { Tray, Menu } = require('electron');
const path = require('path');

// actions: { toggle, quit }
function createTray(actions) {
  const tray = new Tray(path.join(__dirname, '../../assets/tray.png'));
  tray.setToolTip('TopNote');
  tray.on('click', actions.toggle);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: '표시/숨김', click: actions.toggle },
    { type: 'separator' },
    { label: '종료', click: actions.quit },
  ]));
  return tray;
}

module.exports = { createTray };

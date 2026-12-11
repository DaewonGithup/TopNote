const { Tray, Menu } = require('electron');
const path = require('path');

// actions: { toggle, toggleClickThrough, openSettings, quit }. 반환된 update(state)로 체크 표시를 갱신한다.
function createTray(actions) {
  const tray = new Tray(path.join(__dirname, '../../assets/tray.png'));
  tray.setToolTip('TopNote');
  tray.on('click', actions.toggle);
  const update = ({ clickThrough }) => tray.setContextMenu(Menu.buildFromTemplate([
    { label: '표시/숨김', click: actions.toggle },
    { label: '클릭 통과', type: 'checkbox', checked: clickThrough, click: actions.toggleClickThrough },
    { label: '설정 열기', click: actions.openSettings },
    { type: 'separator' },
    { label: '종료', click: actions.quit },
  ]));
  update({ clickThrough: false });
  return { tray, update };
}

module.exports = { createTray };

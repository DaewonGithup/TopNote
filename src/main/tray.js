const { Tray, Menu } = require('electron');
const path = require('path');

const LABELS = {
  ko: { toggle: '표시/숨김', clickThrough: '클릭 통과', settings: '설정 열기', quit: '종료' },
  en: { toggle: 'Show/hide', clickThrough: 'Click-through', settings: 'Open settings', quit: 'Quit' },
};

// actions: { toggle, toggleClickThrough, openSettings, quit }. 반환된 update(state)로 체크 표시와 언어를 갱신한다.
function createTray(actions, language) {
  const tray = new Tray(path.join(__dirname, '../../assets/tray.png'));
  tray.setToolTip('TopNote');
  tray.on('click', actions.toggle);
  const state = { clickThrough: false, language };
  const update = (change) => {
    Object.assign(state, change);
    const l = LABELS[state.language] ?? LABELS.ko;
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: l.toggle, click: actions.toggle },
      { label: l.clickThrough, type: 'checkbox', checked: state.clickThrough, click: actions.toggleClickThrough },
      { label: l.settings, click: actions.openSettings },
      { type: 'separator' },
      { label: l.quit, click: actions.quit },
    ]));
  };
  update({});
  return { tray, update };
}

module.exports = { createTray };

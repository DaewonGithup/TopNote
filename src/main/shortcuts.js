// 단축키 문자열(Electron accelerator) 검증과 중복 검사. Electron에 의존하지 않는다.
const MODIFIERS = ['Control', 'Alt', 'Shift', 'Super'];
const KEY = /^([A-Z0-9]|F([1-9]|1[0-9]|2[0-4])|Up|Down|Left|Right|Space|Tab|Enter|Backspace|Delete|Insert|Home|End|PageUp|PageDown)$/;

const DEFAULT_SHORTCUTS = {
  toggleVisible: 'Control+Alt+N',
  toggleClickThrough: 'Control+Alt+T',
  opacityUp: 'Control+Alt+Up',
  opacityDown: 'Control+Alt+Down',
  newNote: 'Control+N',
};
const GLOBAL_ACTIONS = ['toggleVisible', 'toggleClickThrough', 'opacityUp', 'opacityDown'];

// 반환: 오류 코드 또는 null(통과)
function validateAccelerator(acc) {
  if (typeof acc !== 'string' || acc.length > 64) return 'INVALID_VALUE';
  const parts = acc.split('+');
  const key = parts.pop();
  const mods = parts;
  if (!KEY.test(key)) return 'INVALID_VALUE';
  if (mods.some((m) => !MODIFIERS.includes(m)) || new Set(mods).size !== mods.length) return 'INVALID_VALUE';
  if (mods.length === 0) return 'SHORTCUT_NO_MODIFIER';
  if (mods.length === 1 && mods[0] === 'Shift') return 'SHORTCUT_SHIFT_ONLY';
  return null;
}

// 수정자 순서만 다른 조합(Alt+Control+N, Control+Alt+N)을 같은 것으로 본다.
function canonical(acc) {
  const parts = acc.split('+');
  const key = parts.pop();
  return [...parts.sort((a, b) => MODIFIERS.indexOf(a) - MODIFIERS.indexOf(b)), key].join('+');
}

// 반환: 앞선 동작과 겹치는 동작 이름 또는 null
function findDuplicate(shortcuts) {
  const seen = new Set();
  for (const [action, acc] of Object.entries(shortcuts)) {
    const c = canonical(acc);
    if (seen.has(c)) return action;
    seen.add(c);
  }
  return null;
}

// 전역 단축키를 모두 다시 등록한다. gs는 Electron globalShortcut(테스트에서는 가짜 객체).
// 반환: 등록에 실패한(다른 프로그램이 쓰는) 동작 이름 목록
function registerGlobal(gs, shortcuts, handlers) {
  gs.unregisterAll();
  return GLOBAL_ACTIONS.filter((action) => !gs.register(shortcuts[action], handlers[action]));
}

module.exports = { DEFAULT_SHORTCUTS, GLOBAL_ACTIONS, validateAccelerator, canonical, findDuplicate, registerGlobal };

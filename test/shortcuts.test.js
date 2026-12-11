const test = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULT_SHORTCUTS, validateAccelerator, findDuplicate, registerGlobal } = require('../src/main/shortcuts');

test('전역 등록: 전역 동작만 등록하고 실패한 동작을 돌려준다', () => {
  const registered = [];
  const gs = {
    unregisterAll: () => registered.splice(0),
    register: (acc) => acc !== 'Control+Alt+T' && registered.push(acc) > 0,
  };
  const failed = registerGlobal(gs, DEFAULT_SHORTCUTS, {});
  assert.deepEqual(failed, ['toggleClickThrough']);
  assert.deepEqual(registered, ['Control+Alt+N', 'Control+Alt+Up', 'Control+Alt+Down']);
});

test('기본 단축키는 모두 통과하고 중복이 없다', () => {
  for (const acc of Object.values(DEFAULT_SHORTCUTS)) assert.equal(validateAccelerator(acc), null, acc);
  assert.equal(findDuplicate(DEFAULT_SHORTCUTS), null);
});

test('수정자 없는 단독 키는 거부', () => {
  assert.equal(validateAccelerator('N'), 'SHORTCUT_NO_MODIFIER');
  assert.equal(validateAccelerator('F5'), 'SHORTCUT_NO_MODIFIER');
});

test('Shift만 있는 조합은 거부, Shift와 다른 수정자 조합은 허용', () => {
  assert.equal(validateAccelerator('Shift+A'), 'SHORTCUT_SHIFT_ONLY');
  assert.equal(validateAccelerator('Control+Shift+A'), null);
  assert.equal(validateAccelerator('Super+Alt+F12'), null);
});

test('형식이 잘못된 값은 거부', () => {
  for (const bad of [undefined, 1, '', 'Control+', 'Control+Control+N', 'Ctrl+N', 'Control+a', 'Control+F25', 'Control+N+M']) {
    assert.equal(validateAccelerator(bad), 'INVALID_VALUE', String(bad));
  }
});

test('수정자 순서만 다른 조합도 중복으로 본다', () => {
  assert.equal(findDuplicate({ a: 'Control+Alt+N', b: 'Alt+Control+N' }), 'b');
  assert.equal(findDuplicate({ a: 'Control+Alt+N', b: 'Control+Shift+N' }), null);
});

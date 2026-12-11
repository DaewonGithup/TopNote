const test = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULTS, normalizeSettings, applyPatch } = require('../src/main/settings');

test('applyPatch: 정상 변경은 반영하고 나머지 값은 유지한다', () => {
  const cur = normalizeSettings({ window: { width: 300, height: 300, x: 1, y: 2 } });
  const { settings } = applyPatch(cur, { opacity: 40, theme: 'pastel' });
  assert.equal(settings.opacity, 40);
  assert.equal(settings.theme, 'pastel');
  assert.deepEqual(settings.window, cur.window);
});

test('applyPatch: 잘못된 값과 알 수 없는 키는 INVALID_VALUE', () => {
  const cur = normalizeSettings({});
  assert.deepEqual(applyPatch(cur, { opacity: 33 }), { error: 'INVALID_VALUE' });
  assert.deepEqual(applyPatch(cur, { window: { width: 999, height: 999 } }), { error: 'INVALID_VALUE' });
  assert.deepEqual(applyPatch(cur, {}), { error: 'INVALID_VALUE' });
  assert.deepEqual(applyPatch(cur, null), { error: 'INVALID_VALUE' });
  assert.deepEqual(applyPatch(cur, { shortcuts: { unknown: 'Control+K' } }), { error: 'INVALID_VALUE' });
});

test('applyPatch: 단축키 일부 변경, 오류 코드 구분, 수정자 순서 정리', () => {
  const cur = normalizeSettings({});
  const { settings } = applyPatch(cur, { shortcuts: { newNote: 'Shift+Control+M' } });
  assert.equal(settings.shortcuts.newNote, 'Control+Shift+M');
  assert.equal(settings.shortcuts.toggleVisible, 'Control+Alt+N');
  assert.deepEqual(applyPatch(cur, { shortcuts: { newNote: 'M' } }), { error: 'SHORTCUT_NO_MODIFIER' });
  assert.deepEqual(applyPatch(cur, { shortcuts: { newNote: 'Shift+M' } }), { error: 'SHORTCUT_SHIFT_ONLY' });
  assert.deepEqual(applyPatch(cur, { shortcuts: { newNote: 'Alt+Control+T' } }), { error: 'SHORTCUT_DUPLICATE' });
});

test('빈 값이나 객체가 아닌 값은 전부 기본값', () => {
  assert.deepEqual(normalizeSettings(undefined), { ...DEFAULTS });
  assert.deepEqual(normalizeSettings('x'), { ...DEFAULTS });
});

test('범위를 벗어난 값은 그 값만 기본값으로 바뀐다', () => {
  const s = normalizeSettings({ opacity: 150, theme: 'light', fontSize: 9, autoStart: 'yes', font: 'consolas' });
  assert.equal(s.opacity, 90);
  assert.equal(s.theme, 'light');
  assert.equal(s.fontSize, 14);
  assert.equal(s.autoStart, false);
  assert.equal(s.font, 'consolas');
});

test('불투명도는 10~100, 5 단위만 허용', () => {
  assert.equal(normalizeSettings({ opacity: 10 }).opacity, 10);
  assert.equal(normalizeSettings({ opacity: 15 }).opacity, 15);
  assert.equal(normalizeSettings({ opacity: 5 }).opacity, 90);
  assert.equal(normalizeSettings({ opacity: 47 }).opacity, 90);
});

test('없앤 Acrylic 설정이 v0.2.0 파일에 남아 있어도 버린다', () => {
  assert.equal('acrylic' in normalizeSettings({ acrylic: true }), false);
  assert.deepEqual(applyPatch(normalizeSettings({}), { acrylic: true }), { error: 'INVALID_VALUE' });
});

test('창 크기는 최소 크기 미만이면 기본값, 좌표는 정수일 때만 유지', () => {
  assert.deepEqual(normalizeSettings({ window: { width: 100, height: 400 } }).window, { width: 320, height: 400 });
  assert.deepEqual(normalizeSettings({ window: { width: 300, height: 200, x: 5, y: 'a' } }).window, { width: 300, height: 200 });
  assert.deepEqual(normalizeSettings({ window: { width: 300, height: 200, x: -50, y: 10 } }).window, { width: 300, height: 200, x: -50, y: 10 });
});

test('단축키가 하나라도 잘못되거나 중복이면 단축키 전체가 기본값', () => {
  const ok = { ...DEFAULTS.shortcuts, newNote: 'Control+Shift+M' };
  assert.deepEqual(normalizeSettings({ shortcuts: ok }).shortcuts, ok);
  assert.deepEqual(normalizeSettings({ shortcuts: { ...ok, newNote: 'M' } }).shortcuts, DEFAULTS.shortcuts);
  assert.equal(normalizeSettings({ shortcuts: { ...ok, newNote: 'Shift+Control+M' } }).shortcuts.newNote, 'Control+Shift+M');
  assert.deepEqual(normalizeSettings({ shortcuts: { ...ok, newNote: 'Alt+Control+N' } }).shortcuts, DEFAULTS.shortcuts);
});

test('글씨 선명하게(sharpText)는 기본 켜짐이고 불리언만 허용', () => {
  assert.equal(normalizeSettings({}).sharpText, true);
  assert.equal(normalizeSettings({ sharpText: false }).sharpText, false);
  assert.equal(normalizeSettings({ sharpText: 'no' }).sharpText, true);
  assert.equal(applyPatch(normalizeSettings({}), { sharpText: false }).settings.sharpText, false);
  assert.deepEqual(applyPatch(normalizeSettings({}), { sharpText: 0 }), { error: 'INVALID_VALUE' });
});

test('언어: ko, en만 허용하고, 파일에 없으면 넘겨준 기본값(Windows 언어)을 쓴다', () => {
  assert.equal(normalizeSettings({}).language, 'ko');
  assert.equal(normalizeSettings({}, { language: 'en' }).language, 'en');
  assert.equal(normalizeSettings({ language: 'ko' }, { language: 'en' }).language, 'ko');
  assert.equal(normalizeSettings({ language: 'fr' }, { language: 'en' }).language, 'en');
  assert.equal(applyPatch(normalizeSettings({}), { language: 'en' }).settings.language, 'en');
  assert.deepEqual(applyPatch(normalizeSettings({}), { language: 'jp' }), { error: 'INVALID_VALUE' });
});

test('알 수 없는 키는 버린다', () => {
  assert.equal('evil' in normalizeSettings({ evil: 1 }), false);
});

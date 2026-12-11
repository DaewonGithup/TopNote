const test = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULTS, normalizeSettings } = require('../src/main/settings');
const { emptyNotes, isValidNotes } = require('../src/main/notes');

test('빈 값이나 객체가 아닌 값은 전부 기본값', () => {
  assert.deepEqual(normalizeSettings(undefined), { ...DEFAULTS });
  assert.deepEqual(normalizeSettings('x'), { ...DEFAULTS });
});

test('범위를 벗어난 값은 그 값만 기본값으로 바뀐다', () => {
  const s = normalizeSettings({ opacity: 150, theme: 'light', fontSize: 9, acrylic: 'yes', font: 'consolas' });
  assert.equal(s.opacity, 90);
  assert.equal(s.theme, 'light');
  assert.equal(s.fontSize, 14);
  assert.equal(s.acrylic, true);
  assert.equal(s.font, 'consolas');
});

test('투명도는 20~100, 5 단위만 허용', () => {
  assert.equal(normalizeSettings({ opacity: 20 }).opacity, 20);
  assert.equal(normalizeSettings({ opacity: 15 }).opacity, 90);
  assert.equal(normalizeSettings({ opacity: 47 }).opacity, 90);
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

test('알 수 없는 키는 버린다', () => {
  assert.equal('evil' in normalizeSettings({ evil: 1 }), false);
});

test('메모 형식 검사', () => {
  const d = emptyNotes();
  assert.equal(isValidNotes(d), true);
  assert.equal(isValidNotes({ ...d, activeId: 'none' }), false);
  assert.equal(isValidNotes({ ...d, notes: [] }), false);
  assert.equal(isValidNotes({ ...d, notes: [{ ...d.notes[0], color: '#fff' }] }), false);
  assert.equal(isValidNotes({ ...d, notes: [d.notes[0], d.notes[0]] }), false);
});

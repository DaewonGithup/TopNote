const test = require('node:test');
const assert = require('node:assert/strict');
const { emptyNotes, isValidNotes, isNotesFile, migrateNotes } = require('../src/main/notes');

const note = (id, extra = {}) => ({ id, title: '', content: '', color: 'yellow', updatedAt: '2026-01-01T00:00:00.000Z', ...extra });
const v2 = (over = {}) => ({ version: 2, activeId: 'a', tabs: ['a'], notes: [note('a'), note('b')], ...over });

test('빈 메모 데이터는 유효하다', () => {
  assert.equal(isValidNotes(emptyNotes()), true);
});

test('v2: 탭에 없는 메모(목록에만 있는 메모)를 허용한다', () => {
  assert.equal(isValidNotes(v2()), true);
});

test('v2: 형식 오류를 거부한다', () => {
  assert.equal(isValidNotes(v2({ activeId: 'b' })), false, '활성 메모는 탭에 있어야 한다');
  assert.equal(isValidNotes(v2({ tabs: [] })), false, '탭은 하나 이상');
  assert.equal(isValidNotes(v2({ tabs: ['a', 'a'] })), false, '탭 중복');
  assert.equal(isValidNotes(v2({ tabs: ['a', 'x'] })), false, '없는 메모를 가리키는 탭');
  assert.equal(isValidNotes(v2({ notes: [note('a'), note('a')] })), false, 'id 중복');
  assert.equal(isValidNotes(v2({ notes: [note('a', { title: 'x'.repeat(51) })] })), false, '제목 50자 초과');
  assert.equal(isValidNotes(v2({ notes: [note('a', { title: undefined })] })), false, '제목 없음');
  assert.equal(isValidNotes(v2({ notes: [note('a', { color: '#fff' })] })), false, '알 수 없는 색');
  assert.equal(isValidNotes({ ...v2(), version: 1 }), false, '저장은 v2만');
});

test('v1 파일은 읽을 수 있고, 첫 줄을 제목으로 옮겨 모든 메모를 탭으로 연다', () => {
  const v1 = {
    version: 1,
    activeId: 'b',
    notes: [
      { id: 'a', content: '\n  장보기  \n우유', color: 'green', updatedAt: 't1' },
      { id: 'b', content: '', color: 'blue', updatedAt: 't2' },
      { id: 'c', content: 'y'.repeat(80), color: 'gray', updatedAt: 't3' },
    ],
  };
  assert.equal(isNotesFile(v1), true);
  const m = migrateNotes(v1);
  assert.equal(isValidNotes(m), true);
  assert.deepEqual(m.tabs, ['a', 'b', 'c']);
  assert.equal(m.activeId, 'b');
  assert.deepEqual(m.notes.map((n) => n.title), ['장보기', '', 'y'.repeat(50)]);
  assert.equal(m.notes[0].content, v1.notes[0].content, '내용은 그대로');
});

test('v2는 그대로 두고, 깨진 v1은 거부한다', () => {
  const d = v2();
  assert.equal(migrateNotes(d), d);
  assert.equal(isNotesFile({ version: 1, activeId: 'x', notes: [{ id: 'a', content: '', color: 'yellow', updatedAt: 't' }] }), false);
});

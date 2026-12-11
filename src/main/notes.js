// 메모 데이터 형식 검증과 v1 → v2 변환. Electron에 의존하지 않는다.
// v2: notes는 모든 메모(메모 목록), tabs는 탭으로 열려 있는 메모 id와 그 순서.
const crypto = require('crypto');

const COLORS = ['yellow', 'orange', 'red', 'pink', 'purple', 'blue', 'green', 'gray'];
const TITLE_MAX = 50;

function emptyNotes() {
  const id = crypto.randomUUID();
  return {
    version: 2,
    activeId: id,
    tabs: [id],
    notes: [{ id, title: '', content: '', color: 'yellow', updatedAt: new Date().toISOString() }],
  };
}

const isObj = (o) => o !== null && typeof o === 'object';
const isId = (s) => typeof s === 'string' && s.length > 0 && s.length <= 64;

function isValidNoteV1(n) {
  return isObj(n) && isId(n.id) && typeof n.content === 'string' && COLORS.includes(n.color) && typeof n.updatedAt === 'string';
}
const isValidNote = (n) => isValidNoteV1(n) && typeof n.title === 'string' && n.title.length <= TITLE_MAX;

function uniqueIds(notes) {
  const ids = new Set(notes.map((n) => n.id));
  return ids.size === notes.length ? ids : null;
}

function isValidNotes(d) {
  if (!isObj(d) || d.version !== 2 || !Array.isArray(d.notes) || d.notes.length === 0) return false;
  if (!Array.isArray(d.tabs) || d.tabs.length === 0 || new Set(d.tabs).size !== d.tabs.length) return false;
  if (!d.notes.every(isValidNote)) return false;
  const ids = uniqueIds(d.notes);
  return ids !== null && d.tabs.every((id) => ids.has(id)) && d.tabs.includes(d.activeId);
}

function isValidNotesV1(d) {
  if (!isObj(d) || d.version !== 1 || !Array.isArray(d.notes) || d.notes.length === 0) return false;
  if (!d.notes.every(isValidNoteV1)) return false;
  const ids = uniqueIds(d.notes);
  return ids !== null && ids.has(d.activeId);
}

// 파일을 읽을 때 쓰는 검사: v1도 받아서 migrateNotes로 바꾼다.
const isNotesFile = (d) => isValidNotes(d) || isValidNotesV1(d);

// v1은 제목 칸이 없고 첫 줄을 제목으로 보여 줬다. 보던 이름이 그대로 남도록 첫 줄을 제목으로 옮기고, 모든 메모를 탭으로 연다.
function migrateNotes(d) {
  if (d.version === 2) return d;
  const firstLine = (s) => (s.split('\n').map((l) => l.trim()).find(Boolean) ?? '').slice(0, TITLE_MAX);
  return {
    version: 2,
    activeId: d.activeId,
    tabs: d.notes.map((n) => n.id),
    notes: d.notes.map(({ id, content, color, updatedAt }) => ({ id, title: firstLine(content), content, color, updatedAt })),
  };
}

module.exports = { COLORS, TITLE_MAX, emptyNotes, isValidNotes, isNotesFile, migrateNotes };

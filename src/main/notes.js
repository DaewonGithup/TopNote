// 메모 데이터 형식 검증. Electron에 의존하지 않는다.
const crypto = require('crypto');

const COLORS = ['yellow', 'orange', 'red', 'pink', 'purple', 'blue', 'green', 'gray'];

function emptyNotes() {
  const id = crypto.randomUUID();
  return { version: 1, activeId: id, notes: [{ id, content: '', color: 'yellow', updatedAt: new Date().toISOString() }] };
}

function isValidNote(n) {
  return n && typeof n === 'object'
    && typeof n.id === 'string' && n.id.length > 0 && n.id.length <= 64
    && typeof n.content === 'string'
    && COLORS.includes(n.color)
    && typeof n.updatedAt === 'string';
}

function isValidNotes(d) {
  if (!d || d.version !== 1 || !Array.isArray(d.notes) || d.notes.length === 0) return false;
  if (!d.notes.every(isValidNote)) return false;
  const ids = new Set(d.notes.map((n) => n.id));
  return ids.size === d.notes.length && ids.has(d.activeId);
}

module.exports = { COLORS, emptyNotes, isValidNotes };

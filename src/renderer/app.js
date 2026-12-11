const api = window.topnote;
const $ = (id) => document.getElementById(id);
const tabsEl = $('tabs');
const editor = $('editor');
const menu = $('menu');

const SAVE_DELAY_MS = 500;
const UNDO_MS = 5000;
const NOTICE_MS = 6000;
const COLORS = {
  yellow: '#f5c542', orange: '#f08c3a', red: '#e5484d', pink: '#e66fb0',
  purple: '#9b6bdf', blue: '#4c8dff', green: '#3fb56b', gray: '#8b8d94',
};

let data;          // { version, activeId, notes: [{ id, content, color, updatedAt }] }
let settings;
let saveTimer = null;
let pendingDelete = null; // { note, index, timer }

// ---------- 저장 ----------
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, SAVE_DELAY_MS);
}

function flush() {
  clearTimeout(saveTimer);
  saveTimer = null;
  return api.saveNotes(data);
}

// ---------- 메모 ----------
const activeNote = () => data.notes.find((n) => n.id === data.activeId);
const indexOf = (id) => data.notes.findIndex((n) => n.id === id);
const touch = (note) => { note.updatedAt = new Date().toISOString(); };

function titleOf(note) {
  const line = note.content.split('\n').map((s) => s.trim()).find(Boolean);
  return line ? line.slice(0, 20) : '새 메모';
}

function render() {
  tabsEl.replaceChildren(...data.notes.map((n) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'tab';
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', String(n.id === data.activeId));
    tab.draggable = true;
    tab.dataset.id = n.id;
    tab.textContent = titleOf(n);
    tab.title = titleOf(n);
    tab.style.setProperty('--tab-color', COLORS[n.color]);
    return tab;
  }));
  tabsEl.querySelector('[aria-selected="true"]')?.scrollIntoView({ inline: 'nearest' });
}

function activate(id) {
  data.activeId = id;
  render();
  editor.value = activeNote().content;
  editor.focus();
  scheduleSave();
}

function newNote() {
  const note = { id: crypto.randomUUID(), content: '', color: 'yellow', updatedAt: new Date().toISOString() };
  data.notes.push(note);
  activate(note.id);
}

function deleteNote(id) {
  if (data.notes.length === 1) { // 마지막 메모는 지우지 않고 내용만 비운다.
    const note = data.notes[0];
    note.content = '';
    touch(note);
    activate(note.id);
    return;
  }
  finishPendingDelete();
  const index = indexOf(id);
  const [note] = data.notes.splice(index, 1);
  if (data.activeId === id) data.activeId = data.notes[Math.min(index, data.notes.length - 1)].id;
  pendingDelete = { note, index, timer: setTimeout(finishPendingDelete, UNDO_MS) };
  showToast('메모를 삭제했습니다.', '되돌리기', undoDelete, UNDO_MS);
  activate(data.activeId);
}

function finishPendingDelete() {
  if (!pendingDelete) return;
  clearTimeout(pendingDelete.timer);
  pendingDelete = null;
  hideToast();
}

function undoDelete() {
  if (!pendingDelete) return;
  const { note, index } = pendingDelete;
  data.notes.splice(Math.min(index, data.notes.length), 0, note);
  finishPendingDelete();
  activate(note.id);
}

function setColor(id, color) {
  data.notes[indexOf(id)].color = color;
  render();
  scheduleSave();
}

// ---------- 탭 메뉴(색상, 삭제) ----------
let menuFor = null;

function openMenu(id, x, y) {
  menuFor = id;
  menu.hidden = false;
  const { width, height } = menu.getBoundingClientRect();
  menu.style.left = `${Math.max(0, Math.min(x, innerWidth - width))}px`;
  menu.style.top = `${Math.max(0, Math.min(y, innerHeight - height))}px`;
  menu.querySelector('button').focus();
}

function closeMenu() {
  menu.hidden = true;
  menuFor = null;
}

for (const [name, hex] of Object.entries(COLORS)) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'swatch';
  b.setAttribute('role', 'menuitem');
  b.setAttribute('aria-label', name);
  b.title = name;
  b.style.setProperty('--swatch', hex);
  b.addEventListener('click', () => { setColor(menuFor, name); closeMenu(); });
  $('menu-colors').append(b);
}
$('menu-delete').addEventListener('click', () => { const id = menuFor; closeMenu(); deleteNote(id); });
document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target)) closeMenu(); });
window.addEventListener('blur', closeMenu);

// ---------- 안내(토스트) ----------
let toastTimer = null;

function showToast(text, actionLabel, onAction, ms) {
  clearTimeout(toastTimer);
  $('toast-text').textContent = text;
  const action = $('toast-action');
  action.hidden = !actionLabel;
  action.textContent = actionLabel ?? '';
  action.onclick = onAction ?? null;
  $('toast').hidden = false;
  toastTimer = setTimeout(hideToast, ms);
}

function hideToast() {
  clearTimeout(toastTimer);
  $('toast').hidden = true;
}

// ---------- 키 입력 ----------
const CODE_KEYS = {
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Space: 'Space', Tab: 'Tab',
  Enter: 'Enter', Backspace: 'Backspace', Delete: 'Delete', Insert: 'Insert', Home: 'Home', End: 'End',
  PageUp: 'PageUp', PageDown: 'PageDown',
};

// 키보드 이벤트를 메인과 같은 형식(수정자 순서 고정)의 accelerator로 바꾼다.
// e.key 대신 e.code를 쓰는 이유: 한글 입력 상태에서도 같은 물리 키로 인식하기 위해서다.
function acceleratorOf(e) {
  const c = e.code;
  const key = /^Key[A-Z]$/.test(c) ? c.slice(3)
    : /^Digit[0-9]$/.test(c) ? c.slice(5)
    : /^F([1-9]|1[0-9]|2[0-4])$/.test(c) ? c
    : CODE_KEYS[c];
  if (!key) return null;
  const mods = [e.ctrlKey && 'Control', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Super'].filter(Boolean);
  return [...mods, key].join('+');
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !menu.hidden) {
    closeMenu();
    editor.focus();
    return;
  }
  if (acceleratorOf(e) === settings.shortcuts.newNote) {
    e.preventDefault();
    newNote();
  }
});

// ---------- 이벤트 연결 ----------
editor.addEventListener('input', () => {
  const note = activeNote();
  note.content = editor.value;
  touch(note);
  const tab = tabsEl.querySelector('[aria-selected="true"]');
  tab.textContent = tab.title = titleOf(note);
  scheduleSave();
});

tabsEl.addEventListener('click', (e) => {
  const tab = e.target.closest('.tab');
  if (tab) activate(tab.dataset.id);
});

tabsEl.addEventListener('contextmenu', (e) => {
  const tab = e.target.closest('.tab');
  if (!tab) return;
  e.preventDefault();
  const r = tab.getBoundingClientRect();
  // 키보드(메뉴 키)로 열면 좌표가 0이므로 탭 아래에 띄운다.
  openMenu(tab.dataset.id, e.clientX || r.left, e.clientY || r.bottom);
});

// 탭 끌어서 순서 바꾸기: 대상 탭의 왼쪽 절반에 놓으면 앞, 오른쪽 절반이면 뒤.
let dragId = null;
tabsEl.addEventListener('dragstart', (e) => {
  dragId = e.target.closest('.tab')?.dataset.id ?? null;
  e.dataTransfer.effectAllowed = 'move';
});
tabsEl.addEventListener('dragover', (e) => { if (dragId) e.preventDefault(); });
tabsEl.addEventListener('drop', (e) => {
  e.preventDefault();
  const target = e.target.closest('.tab');
  if (!dragId || !target || target.dataset.id === dragId) return;
  const [moved] = data.notes.splice(indexOf(dragId), 1);
  const r = target.getBoundingClientRect();
  data.notes.splice(indexOf(target.dataset.id) + (e.clientX > r.left + r.width / 2 ? 1 : 0), 0, moved);
  render();
  scheduleSave();
});
tabsEl.addEventListener('dragend', () => { dragId = null; });
tabsEl.addEventListener('wheel', (e) => { tabsEl.scrollLeft += e.deltaY; }, { passive: true });

// ---------- 설정 적용 ----------
const FONT_FAMILIES = {
  malgun: "'Malgun Gothic', sans-serif",
  gulimche: "GulimChe, 'Malgun Gothic', monospace",
  consolas: "Consolas, 'Malgun Gothic', monospace", // Consolas에는 한글이 없어 맑은 고딕으로 보충한다.
};

function applySettings(s) {
  settings = s;
  const root = document.documentElement;
  root.dataset.theme = s.theme;
  root.style.setProperty('--opacity', String(s.opacity / 100));
  root.classList.toggle('fade-text', !s.sharpText);
  root.style.setProperty('--font', FONT_FAMILIES[s.font]);
  root.style.setProperty('--font-size', `${s.fontSize}px`);
  window.dispatchEvent(new CustomEvent('topnote:settings', { detail: s }));
}
api.onSettingsChanged(applySettings);
api.onClickThroughChanged((on) => document.body.classList.toggle('click-through', on));
api.onDimmedChanged((on) => document.documentElement.classList.toggle('dimmed', on));

$('btn-new').addEventListener('click', newNote);
$('btn-hide').addEventListener('click', () => api.hideWindow());
$('btn-quit').addEventListener('click', () => api.quitApp());
api.onFlushRequest(flush);

// ---------- 시작 ----------
(async () => {
  applySettings(await api.getSettings());
  const res = await api.loadNotes();
  data = res.data;
  activate(data.activeId);
  if (res.notices.length) showToast(res.notices.join('\n'), null, null, NOTICE_MS);
})();

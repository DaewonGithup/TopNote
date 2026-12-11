const api = window.topnote;
const $ = (id) => document.getElementById(id);
const tabsEl = $('tabs');
const editor = $('editor');
const menu = $('menu');
const listPanel = $('list');
const listEl = $('list-items');

const SAVE_DELAY_MS = 500;
const UNDO_MS = 5000;
const NOTICE_MS = 6000;
const TITLE_MAX = 50;
const COLORS = {
  yellow: '#f5c542', orange: '#f08c3a', red: '#e5484d', pink: '#e66fb0',
  purple: '#9b6bdf', blue: '#4c8dff', green: '#3fb56b', gray: '#8b8d94',
};

// { version: 2, activeId, tabs: [id], notes: [{ id, title, content, color, updatedAt }] }
// notes는 메모 목록 전체, tabs는 탭으로 열려 있는 메모와 그 순서다.
let data;
let settings;
let saveTimer = null;
let pendingDelete = null; // { note, index, tabIndex, timer }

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
const noteById = (id) => data.notes.find((n) => n.id === id);
const activeNote = () => noteById(data.activeId);
const touch = (note) => { note.updatedAt = new Date().toISOString(); };
const titleOf = (note) => note.title || t('note.untitled');
// 목록에 보일 내용 미리보기: 제목과 같은 줄(v1에서 옮겨 온 메모)은 건너뛴다.
const previewOf = (note) => note.content.split('\n').map((s) => s.trim()).find((l) => l && l !== note.title) ?? '';

function renderTabs() {
  tabsEl.replaceChildren(...data.tabs.map((id) => {
    const n = noteById(id);
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'tab';
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-selected', String(id === data.activeId));
    tab.draggable = true;
    tab.dataset.id = id;
    tab.textContent = tab.title = titleOf(n);
    tab.style.setProperty('--tab-color', COLORS[n.color]);
    return tab;
  }));
  tabsEl.querySelector('[aria-selected="true"]')?.scrollIntoView({ inline: 'nearest' });
}

function renderList() {
  if (listPanel.hidden) return;
  $('list-count').textContent = String(data.notes.length);
  listEl.replaceChildren(...data.notes.map((n) => {
    const li = document.createElement('li');
    li.dataset.id = n.id;
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'list-open';
    open.style.setProperty('--tab-color', COLORS[n.color]);
    if (data.tabs.includes(n.id)) open.classList.add('in-tab');
    const title = document.createElement('span');
    title.className = 'list-title';
    title.textContent = titleOf(n);
    const preview = document.createElement('span');
    preview.className = 'list-preview';
    preview.textContent = previewOf(n);
    open.append(title, preview);
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'list-delete';
    del.title = t('list.delete');
    del.setAttribute('aria-label', t('list.deleteNamed', { name: titleOf(n) }));
    del.textContent = '✕';
    li.append(open, del);
    return li;
  }));
}

function render() {
  renderTabs();
  renderList();
}

// 목록에서 연 메모가 탭에 없으면 맨 뒤에 탭으로 연다.
function activate(id, { focusEditor = true } = {}) {
  if (!data.tabs.includes(id)) data.tabs.push(id);
  data.activeId = id;
  render();
  editor.value = activeNote().content;
  if (focusEditor) editor.focus();
  scheduleSave();
}

function newNote() {
  closeList();
  const note = { id: crypto.randomUUID(), title: '', content: '', color: 'yellow', updatedAt: new Date().toISOString() };
  data.notes.push(note);
  activate(note.id, { focusEditor: false });
  startRename(note.id, tabsEl.querySelector(`[data-id="${note.id}"]`)); // 새 메모는 바로 제목을 입력한다.
}

// 탭 닫기: 메모는 목록에 남는다. 마지막 탭은 닫지 않는다.
function closeTab(id) {
  if (data.tabs.length === 1) return;
  const i = data.tabs.indexOf(id);
  data.tabs.splice(i, 1);
  if (data.activeId === id) data.activeId = data.tabs[Math.min(i, data.tabs.length - 1)];
  activate(data.activeId);
}

// 완전히 삭제: 목록과 탭에서 모두 지운다. 5초 동안 되돌릴 수 있다. 메모가 하나뿐이면 지우지 않고 비운다.
function deleteNote(id) {
  if (data.notes.length === 1) {
    const note = data.notes[0];
    note.title = '';
    note.content = '';
    touch(note);
    activate(note.id);
    return;
  }
  finishPendingDelete();
  const index = data.notes.findIndex((n) => n.id === id);
  const [note] = data.notes.splice(index, 1);
  const tabIndex = data.tabs.indexOf(id);
  if (tabIndex >= 0) data.tabs.splice(tabIndex, 1);
  if (data.tabs.length === 0) data.tabs.push(data.notes[0].id);
  if (data.activeId === id) data.activeId = data.tabs[Math.min(Math.max(tabIndex, 0), data.tabs.length - 1)];
  pendingDelete = { note, index, tabIndex, timer: setTimeout(finishPendingDelete, UNDO_MS) };
  showToast(t('note.deleted'), t('note.undo'), undoDelete, UNDO_MS);
  activate(data.activeId, { focusEditor: listPanel.hidden });
}

function finishPendingDelete() {
  if (!pendingDelete) return;
  clearTimeout(pendingDelete.timer);
  pendingDelete = null;
  hideToast();
}

function undoDelete() {
  if (!pendingDelete) return;
  const { note, index, tabIndex } = pendingDelete;
  data.notes.splice(Math.min(index, data.notes.length), 0, note);
  if (tabIndex >= 0) data.tabs.splice(Math.min(tabIndex, data.tabs.length), 0, note.id);
  finishPendingDelete();
  activate(note.id, { focusEditor: listPanel.hidden });
}

function setColor(id, color) {
  noteById(id).color = color;
  render();
  scheduleSave();
}

// ---------- 이름 바꾸기 ----------
// 탭이나 목록 항목(anchor) 자리에 입력칸을 띄운다. Enter나 포커스 이동이면 저장, Esc면 취소. 비우면 "새 메모"로 보인다.
function startRename(id, anchor) {
  if (!anchor) return;
  const note = noteById(id);
  const input = document.createElement('input');
  input.className = 'rename';
  input.maxLength = TITLE_MAX;
  input.value = note.title;
  input.placeholder = t('note.untitled');
  input.setAttribute('aria-label', t('note.nameLabel'));
  let done = false;
  const finish = (save) => {
    if (done) return;
    done = true;
    if (save) {
      note.title = input.value.trim().slice(0, TITLE_MAX);
      touch(note);
      scheduleSave();
    }
    render();
    if (listPanel.hidden) editor.focus();
  };
  input.addEventListener('keydown', (e) => {
    e.stopPropagation(); // 새 메모 단축키 등이 입력 중에 실행되지 않게 한다.
    if (e.key === 'Enter') { e.preventDefault(); finish(true); }
    if (e.key === 'Escape') { e.preventDefault(); finish(false); }
  });
  input.addEventListener('blur', () => finish(true));
  anchor.replaceWith(input);
  input.focus();
  input.select();
}

// ---------- 오른쪽 클릭 메뉴(색상, 이름 바꾸기, 탭 닫기, 완전히 삭제) ----------
let menuFor = null; // { id, from: 'tab' | 'list', anchor }

function openMenu(target, x, y) {
  menuFor = target;
  $('menu-close').hidden = target.from !== 'tab';
  $('menu-close').disabled = data.tabs.length === 1;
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

// 메뉴를 닫은 뒤 실행한다. 닫을 때 menuFor가 지워지므로 먼저 꺼내 둔다.
const fromMenu = (fn) => () => { const target = menuFor; closeMenu(); fn(target); };

for (const [name, hex] of Object.entries(COLORS)) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'swatch';
  b.setAttribute('role', 'menuitem');
  b.dataset.i18nTitle = b.dataset.i18nAria = `color.${name}`;
  b.style.setProperty('--swatch', hex);
  b.addEventListener('click', fromMenu((t) => setColor(t.id, name)));
  $('menu-colors').append(b);
}
$('menu-rename').addEventListener('click', fromMenu((t) => startRename(t.id, t.anchor)));
$('menu-close').addEventListener('click', fromMenu((t) => closeTab(t.id)));
$('menu-delete').addEventListener('click', fromMenu((t) => deleteNote(t.id)));
document.addEventListener('pointerdown', (e) => { if (!menu.hidden && !menu.contains(e.target)) closeMenu(); });
window.addEventListener('blur', closeMenu);

function contextAt(e, target) {
  e.preventDefault();
  const r = target.anchor.getBoundingClientRect();
  // 키보드(메뉴 키)로 열면 좌표가 0이므로 항목 아래에 띄운다.
  openMenu(target, e.clientX || r.left, e.clientY || r.bottom);
}

// ---------- 메모 목록 ----------
function openList() {
  if (typeof closePanel === 'function' && !$('settings').hidden) closePanel();
  listPanel.hidden = false;
  $('btn-list').setAttribute('aria-expanded', 'true');
  renderList();
  listEl.querySelector('.list-open')?.focus();
}

function closeList() {
  if (listPanel.hidden) return;
  listPanel.hidden = true;
  $('btn-list').setAttribute('aria-expanded', 'false');
  editor.focus();
}

$('btn-list').addEventListener('click', () => (listPanel.hidden ? openList() : closeList()));
listEl.addEventListener('click', (e) => {
  const li = e.target.closest('li');
  if (!li) return;
  if (e.target.closest('.list-delete')) return deleteNote(li.dataset.id);
  if (e.target.closest('.list-open')) {
    closeList();
    activate(li.dataset.id);
  }
});
listEl.addEventListener('contextmenu', (e) => {
  const li = e.target.closest('li');
  if (li) contextAt(e, { id: li.dataset.id, from: 'list', anchor: li.querySelector('.list-title') });
});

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
  if (e.key === 'Escape' && !listPanel.hidden) return closeList();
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
  scheduleSave();
});

tabsEl.addEventListener('click', (e) => {
  const tab = e.target.closest('.tab');
  if (tab) activate(tab.dataset.id);
});

tabsEl.addEventListener('contextmenu', (e) => {
  const tab = e.target.closest('.tab');
  if (tab) contextAt(e, { id: tab.dataset.id, from: 'tab', anchor: tab });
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
  data.tabs.splice(data.tabs.indexOf(dragId), 1);
  const r = target.getBoundingClientRect();
  data.tabs.splice(data.tabs.indexOf(target.dataset.id) + (e.clientX > r.left + r.width / 2 ? 1 : 0), 0, dragId);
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
  const languageChanged = s.language !== settings?.language;
  settings = s;
  if (languageChanged) {
    setLanguage(s.language);
    if (data) render(); // 제목 없는 메모의 "새 메모" 표시를 바꾼다.
  }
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
  // 메인이 보낸 안내는 { key, actions? } 형태다. 문구는 화면 언어로 여기서 만든다.
  const notices = res.notices.map((n) => t(`notice.${n.key}`, { actions: (n.actions ?? []).map((a) => t(`shortcut.${a}`)).join(', ') }));
  if (notices.length) showToast(notices.join('\n'), null, null, NOTICE_MS);
})();

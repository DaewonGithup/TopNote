// 설정 패널. app.js의 api, $, editor, settings, acceleratorOf, applySettings를 쓴다.
const panel = $('settings');
const settingsBtn = $('btn-settings');
const shortcutError = $('shortcut-error');

const SHORTCUT_ACTIONS = ['toggleVisible', 'toggleClickThrough', 'opacityUp', 'opacityDown', 'newNote'];
const errorText = (code) => t(`error.${code}`);
const KEY_LABELS = { Control: 'Ctrl', Super: 'Win', Up: '↑', Down: '↓', Left: '←', Right: '→' };
const MODIFIER_CODES = /^(Control|Alt|Shift|Meta|OS)(Left|Right)?$/;

const displayOf = (acc) => acc.split('+').map((k) => KEY_LABELS[k] ?? k).join(' + ');

// ---------- 열고 닫기 ----------
function openPanel() {
  closeList();
  syncControls(settings);
  panel.hidden = false;
  settingsBtn.setAttribute('aria-expanded', 'true');
  $('set-opacity').focus();
}

function closePanel() {
  stopCapture();
  panel.hidden = true;
  settingsBtn.setAttribute('aria-expanded', 'false');
  shortcutError.textContent = '';
  editor.focus();
}

settingsBtn.addEventListener('click', () => (panel.hidden ? openPanel() : closePanel()));
$('btn-close-settings').addEventListener('click', closePanel);
api.onOpenSettings(() => panel.hidden && openPanel());
panel.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !capturing) closePanel();
});

// ---------- 값 반영 ----------
function syncControls(s) {
  $('set-language').value = s.language;
  $('set-opacity').value = s.opacity;
  $('out-opacity').textContent = `${s.opacity}%`;
  $('set-sharpText').checked = s.sharpText;
  $('set-theme').value = s.theme;
  $('set-font').value = s.font;
  $('set-fontSize').value = s.fontSize;
  $('out-fontSize').textContent = `${s.fontSize}px`;
  $('set-autoStart').checked = s.autoStart;
  for (const btn of document.querySelectorAll('.capture')) {
    if (btn !== capturing) btn.textContent = displayOf(s.shortcuts[btn.dataset.action]);
  }
}
window.addEventListener('topnote:settings', (e) => {
  syncControls(e.detail);
  renderCredits(); // 출처의 용도 설명을 화면 언어로 다시 쓴다.
});

async function update(patch) {
  const res = await api.updateSettings(patch);
  applySettings(res.settings); // 실패하면 이전 값으로 되돌아간다.
  return res;
}

// 입력칸 id는 set-<설정 키>
const bind = (key, event, read) => $(`set-${key}`).addEventListener(event, (e) => update({ [key]: read(e.target) }));
bind('opacity', 'input', (el) => Number(el.value));
bind('fontSize', 'input', (el) => Number(el.value));
bind('language', 'change', (el) => el.value);
bind('theme', 'change', (el) => el.value);
bind('font', 'change', (el) => el.value);
bind('sharpText', 'change', (el) => el.checked);
bind('autoStart', 'change', (el) => el.checked);

// ---------- 단축키 입력 ----------
let capturing = null; // 키를 기다리는 버튼

for (const action of SHORTCUT_ACTIONS) {
  const row = document.createElement('div');
  row.className = 'row';
  const name = document.createElement('span');
  name.id = `sc-label-${action}`;
  name.dataset.i18n = `shortcut.${action}`;
  // 이 스크립트가 실행되기 전에 설정 응답이 먼저 와서 setLanguage가 끝났을 수 있으므로 글자를 직접 넣는다.
  name.textContent = t(name.dataset.i18n);
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'capture';
  btn.dataset.action = action;
  btn.setAttribute('aria-labelledby', name.id);
  btn.addEventListener('click', () => (capturing === btn ? stopCapture() : startCapture(btn)));
  btn.addEventListener('keydown', onCaptureKey);
  btn.addEventListener('blur', () => capturing === btn && stopCapture());
  row.append(name, btn);
  $('shortcut-list').append(row);
}

function startCapture(btn) {
  stopCapture();
  capturing = btn;
  btn.classList.add('capturing');
  btn.textContent = t('shortcut.pressKeys');
  shortcutError.textContent = '';
  api.suspendShortcuts(true);
}

function stopCapture() {
  if (!capturing) return;
  const btn = capturing;
  capturing = null;
  btn.classList.remove('capturing');
  btn.textContent = displayOf(settings.shortcuts[btn.dataset.action]);
  api.suspendShortcuts(false);
}

async function onCaptureKey(e) {
  if (capturing !== e.currentTarget) return;
  e.preventDefault();
  e.stopPropagation(); // 새 메모 단축키 등 앱 내부 단축키가 먼저 실행되지 않게 한다.
  if (e.key === 'Escape') return stopCapture();
  if (MODIFIER_CODES.test(e.code)) return; // 수정자만 누른 상태에서는 다음 키를 기다린다.
  const acc = acceleratorOf(e);
  const btn = capturing;
  if (!acc) {
    shortcutError.textContent = errorText('INVALID_VALUE');
    return;
  }
  const res = await update({ shortcuts: { [btn.dataset.action]: acc } });
  shortcutError.textContent = res.ok ? '' : errorText(res.error);
  stopCapture();
}

$('btn-reset-shortcuts').addEventListener('click', async () => {
  const res = await api.resetShortcuts();
  applySettings(res.settings);
  shortcutError.textContent = res.ok ? '' : errorText(res.error);
});

// ---------- 출처 ----------
let credits = [];
function renderCredits() {
  $('credits-list').replaceChildren(...credits.map((c) => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = c.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = c.name;
    const meta = document.createElement('div');
    meta.textContent = `${c.author} · ${c.license}${c.commercial ? '' : ` · ${t('settings.nonCommercial')}`}`;
    const usage = document.createElement('div');
    usage.className = 'hint';
    usage.textContent = c.usage[settings?.language] ?? c.usage.ko;
    li.append(a, meta, usage);
    return li;
  }));
}
api.getCredits().then((list) => { credits = list; renderCredits(); });

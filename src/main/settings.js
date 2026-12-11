// 설정 기본값과 값 검증. Electron에 의존하지 않는다.
const { DEFAULT_SHORTCUTS, validateAccelerator, canonical, findDuplicate } = require('./shortcuts');

const THEMES = ['dark', 'light', 'pastel'];
const LANGUAGES = ['ko', 'en'];
const FONTS = ['malgun', 'gulimche', 'consolas'];

const DEFAULTS = Object.freeze({
  version: 1,
  window: { width: 320, height: 400 },
  language: 'ko', // 설정 파일에 없으면 main.js가 Windows 언어로 정한다.
  opacity: 90,
  sharpText: true, // 흐려질 때 글자는 그대로 두고 배경만 흐린다.
  theme: 'dark',
  font: 'malgun',
  fontSize: 14,
  acrylic: true,
  autoStart: false,
  shortcuts: DEFAULT_SHORTCUTS,
});

const isInt = Number.isInteger;

function validWindow(w) {
  if (!w || typeof w !== 'object' || !isInt(w.width) || !isInt(w.height) || w.width < 200 || w.height < 120) return null;
  const out = { width: w.width, height: w.height };
  if (isInt(w.x) && isInt(w.y)) Object.assign(out, { x: w.x, y: w.y });
  return out;
}

function validShortcuts(s) {
  if (!s || typeof s !== 'object') return null;
  const out = {};
  for (const action of Object.keys(DEFAULT_SHORTCUTS)) {
    if (validateAccelerator(s[action]) !== null) return null;
    out[action] = canonical(s[action]); // 화면에서 키 입력과 문자열 비교로 맞춰 보기 위해 수정자 순서를 고정한다.
  }
  return findDuplicate(out) ? null : out;
}

// 값 하나가 잘못되면 그 값만 기본값으로 바꾼다. 알 수 없는 키는 버린다.
// defaults로 기본값 일부를 바꿀 수 있다(예: 처음 실행할 때 Windows 언어).
function normalizeSettings(raw, defaults = {}) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const d = { ...DEFAULTS, ...defaults };
  const pick = (ok, key) => (ok ? r[key] : d[key]);
  return {
    version: 1,
    window: validWindow(r.window) ?? { ...DEFAULTS.window },
    language: pick(LANGUAGES.includes(r.language), 'language'),
    opacity: pick(isInt(r.opacity) && r.opacity >= 20 && r.opacity <= 100 && r.opacity % 5 === 0, 'opacity'),
    sharpText: pick(typeof r.sharpText === 'boolean', 'sharpText'),
    theme: pick(THEMES.includes(r.theme), 'theme'),
    font: pick(FONTS.includes(r.font), 'font'),
    fontSize: pick(isInt(r.fontSize) && r.fontSize >= 10 && r.fontSize <= 28, 'fontSize'),
    acrylic: pick(typeof r.acrylic === 'boolean', 'acrylic'),
    autoStart: pick(typeof r.autoStart === 'boolean', 'autoStart'),
    shortcuts: validShortcuts(r.shortcuts) ?? { ...DEFAULT_SHORTCUTS },
  };
}

// settings.json은 JSON이기만 하면 읽고(개별 값은 normalizeSettings가 고침), 객체가 아니면 손상으로 본다.
const isSettingsFile = (d) => d !== null && typeof d === 'object' && !Array.isArray(d);

const PATCHABLE = ['language', 'opacity', 'sharpText', 'theme', 'font', 'fontSize', 'acrylic', 'autoStart', 'shortcuts'];

// 화면이 보낸 일부 변경(patch)을 검증해 새 설정을 만든다. 반환: { settings } 또는 { error }
// 단축키는 일부만 보내도 되고, 형식 오류와 중복을 오류 코드로 구분해 돌려준다.
function applyPatch(current, patch) {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return { error: 'INVALID_VALUE' };
  const keys = Object.keys(patch);
  if (keys.length === 0 || keys.some((k) => !PATCHABLE.includes(k))) return { error: 'INVALID_VALUE' };

  let shortcuts = current.shortcuts;
  if ('shortcuts' in patch) {
    const p = patch.shortcuts;
    if (!p || typeof p !== 'object' || Object.keys(p).some((a) => !(a in DEFAULT_SHORTCUTS))) return { error: 'INVALID_VALUE' };
    for (const acc of Object.values(p)) {
      const error = validateAccelerator(acc);
      if (error) return { error };
    }
    shortcuts = { ...current.shortcuts };
    for (const [action, acc] of Object.entries(p)) shortcuts[action] = canonical(acc);
    if (findDuplicate(shortcuts)) return { error: 'SHORTCUT_DUPLICATE' };
  }

  const next = normalizeSettings({ ...current, ...patch, shortcuts });
  if (keys.some((k) => k !== 'shortcuts' && next[k] !== patch[k])) return { error: 'INVALID_VALUE' };
  return { settings: next };
}

module.exports = { DEFAULTS, THEMES, FONTS, LANGUAGES, normalizeSettings, isSettingsFile, applyPatch };

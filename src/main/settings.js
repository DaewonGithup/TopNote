// 설정 기본값과 값 검증. Electron에 의존하지 않는다.
const { DEFAULT_SHORTCUTS, validateAccelerator, canonical, findDuplicate } = require('./shortcuts');

const THEMES = ['dark', 'light', 'pastel'];
const FONTS = ['malgun', 'gulimche', 'consolas'];

const DEFAULTS = Object.freeze({
  version: 1,
  window: { width: 320, height: 400 },
  opacity: 90,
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
function normalizeSettings(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const pick = (ok, key) => (ok ? r[key] : DEFAULTS[key]);
  return {
    version: 1,
    window: validWindow(r.window) ?? { ...DEFAULTS.window },
    opacity: pick(isInt(r.opacity) && r.opacity >= 20 && r.opacity <= 100 && r.opacity % 5 === 0, 'opacity'),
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

module.exports = { DEFAULTS, THEMES, FONTS, normalizeSettings, isSettingsFile };

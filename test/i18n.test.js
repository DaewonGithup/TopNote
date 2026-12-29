const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { STRINGS } = require('../src/renderer/i18n.js');
const { LANGUAGES } = require('../src/main/settings');
const { DEFAULT_SHORTCUTS } = require('../src/main/shortcuts');

const renderer = path.join(__dirname, '../src/renderer');

test('설정이 허용하는 언어마다 문구가 있고, 두 언어의 키가 같다', () => {
  assert.deepEqual(Object.keys(STRINGS).sort(), [...LANGUAGES].sort());
  assert.deepEqual(Object.keys(STRINGS.en).sort(), Object.keys(STRINGS.ko).sort());
  for (const [lang, dict] of Object.entries(STRINGS)) {
    for (const [k, v] of Object.entries(dict)) assert.ok(typeof v === 'string' && v, `${lang}.${k}`);
  }
});

test('화면 코드가 쓰는 키가 모두 사전에 있다', () => {
  const html = fs.readFileSync(path.join(renderer, 'index.html'), 'utf8');
  const js = ['app.js', 'images.js', 'settings.js'].map((f) => fs.readFileSync(path.join(renderer, f), 'utf8')).join('\n');
  const keys = new Set([
    ...[...html.matchAll(/data-i18n(?:-title|-aria)?="([^"]+)"/g)].map((m) => m[1]),
    ...[...js.matchAll(/\bt\('([^']+)'/g)].map((m) => m[1]),
    ...Object.keys(DEFAULT_SHORTCUTS).map((a) => `shortcut.${a}`), // `shortcut.${action}`로 만든다.
    ...['recovered', 'shortcutsFailed'].map((k) => `notice.${k}`), // main.js가 보내는 안내 키
  ]);
  for (const k of keys) assert.ok(k in STRINGS.ko, k);
});

test('화면 코드에 한국어 문구가 직접 들어 있지 않다(주석 제외)', () => {
  for (const f of ['app.js', 'images.js', 'settings.js']) {
    const lines = fs.readFileSync(path.join(renderer, f), 'utf8').split(/\r?\n/);
    const hits = lines.map((l) => l.replace(/\/\/.*$/, '')).filter((l) => /[가-힣]/.test(l));
    assert.deepEqual(hits, [], f);
  }
});

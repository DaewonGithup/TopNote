const test = require('node:test');
const assert = require('node:assert/strict');
const credits = require('../src/renderer/credits.json');

// 설계 문서 11.2장의 허용 기준. 비상업 전용은 commercial: false로 표시해야 한다.
const ALLOWED = ['CC0-1.0', 'Unlicense', 'MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', 'OFL-1.1', 'CC-BY-4.0'];
const NONCOMMERCIAL = ['CC-BY-NC-4.0'];

test('출처 목록의 모든 항목에 이름, 제작자, 라이선스, https 링크가 있다', () => {
  assert.ok(Array.isArray(credits) && credits.length > 0);
  for (const c of credits) {
    for (const key of ['name', 'author', 'license', 'url']) assert.ok(typeof c[key] === 'string' && c[key], `${c.name}: ${key}`);
    for (const lang of ['ko', 'en']) assert.ok(typeof c.usage?.[lang] === 'string' && c.usage[lang], `${c.name}: usage.${lang}`);
    assert.match(c.url, /^https:\/\//, c.name);
    assert.equal(typeof c.commercial, 'boolean', c.name);
  }
});

test('라이선스가 허용 목록에 있고, 비상업 전용은 commercial false로 표시된다', () => {
  for (const c of credits) {
    if (NONCOMMERCIAL.includes(c.license)) assert.equal(c.commercial, false, c.name);
    else assert.ok(ALLOWED.includes(c.license), `${c.name}: ${c.license}`);
  }
});

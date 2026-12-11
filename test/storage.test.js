const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { readJson, writeJsonAtomic } = require('../src/main/storage');

const dirs = [];
test.after(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

function tmpFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'topnote-test-'));
  dirs.push(dir);
  return { dir, file: path.join(dir, 'notes.json') };
}
const corruptFiles = (dir) => fs.readdirSync(dir).filter((f) => f.includes('.corrupt-'));
const hasX = (d) => d && typeof d.x === 'number';

test('첫 실행: 파일이 없으면 data null, recovered false', () => {
  const { file } = tmpFile();
  assert.deepEqual(readJson(file), { data: null, recovered: false });
});

test('쓴 내용을 그대로 읽고, 두 번째 저장부터 .bak에 직전본이 남는다', () => {
  const { file } = tmpFile();
  writeJsonAtomic(file, { x: 1 });
  assert.equal(fs.existsSync(file + '.bak'), false);
  writeJsonAtomic(file, { x: 2 });
  assert.deepEqual(readJson(file), { data: { x: 2 }, recovered: false });
  assert.deepEqual(JSON.parse(fs.readFileSync(file + '.bak', 'utf8')), { x: 1 });
  assert.equal(fs.existsSync(file + '.tmp'), false);
});

test('본 파일이 깨지면 .bak으로 복구하고 깨진 파일을 보관한다', () => {
  const { dir, file } = tmpFile();
  writeJsonAtomic(file, { x: 1 });
  writeJsonAtomic(file, { x: 2 });
  fs.writeFileSync(file, '{ broken');
  assert.deepEqual(readJson(file), { data: { x: 1 }, recovered: true });
  assert.equal(corruptFiles(dir).length, 1);
  assert.equal(fs.existsSync(file), false);
});

test('UTF-8 BOM이 붙은 파일도 정상으로 읽는다', () => {
  const { file } = tmpFile();
  fs.writeFileSync(file, '\uFEFF{"x": 1}');
  assert.deepEqual(readJson(file), { data: { x: 1 }, recovered: false });
});

test('형식 검사에 실패해도 손상으로 본다', () => {
  const { file } = tmpFile();
  writeJsonAtomic(file, { x: 1 });
  writeJsonAtomic(file, { y: 2 });
  assert.deepEqual(readJson(file, hasX), { data: { x: 1 }, recovered: true });
});

test('본 파일과 .bak이 모두 깨지면 둘 다 보관하고 빈 상태와 recovered true를 반환한다', () => {
  const { dir, file } = tmpFile();
  fs.writeFileSync(file, 'nope');
  fs.writeFileSync(file + '.bak', 'nope');
  assert.deepEqual(readJson(file), { data: null, recovered: true });
  assert.equal(corruptFiles(dir).length, 2);
  assert.ok(corruptFiles(dir).some((f) => f.startsWith('notes.bak.corrupt-')));
});

test('저장 도중 중단(.tmp만 있고 본 파일 없음)이면 .bak에서 읽는다', () => {
  const { file } = tmpFile();
  writeJsonAtomic(file, { x: 1 });
  writeJsonAtomic(file, { x: 2 });
  fs.renameSync(file, file + '.bak');
  fs.writeFileSync(file + '.tmp', '{"x": 3}');
  assert.deepEqual(readJson(file), { data: { x: 2 }, recovered: true });
});

test('복구 후 다시 저장하면 정상 상태로 돌아온다', () => {
  const { file } = tmpFile();
  writeJsonAtomic(file, { x: 1 });
  writeJsonAtomic(file, { x: 2 });
  fs.writeFileSync(file, 'bad');
  const { data } = readJson(file);
  writeJsonAtomic(file, data);
  assert.deepEqual(readJson(file), { data: { x: 1 }, recovered: false });
});

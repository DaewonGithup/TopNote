const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { imageFile, saveImage, toHtml, besideBounds } = require('../src/main/images');
const { MARKER, markerOf, idOfMarker } = require('../src/renderer/marker.js');

const ID = '0123456789ab';
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2]);

test('이미지 표시와 id가 서로 바뀌고, 글 속에서 표시만 찾는다', () => {
  const text = `가${markerOf(ID)}${markerOf('ffffffffffff')}\n⬚나`;
  assert.deepEqual(text.match(MARKER).map(idOfMarker), [ID, 'ffffffffffff']);
  assert.equal(text.replace(MARKER, ''), '가\n⬚나');
});

test('PNG만 저장하고, 잘못된 id와 덮어쓰기를 거부한다', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'topnote-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const dir = path.join(root, 'images');
  saveImage(dir, ID, PNG);
  assert.deepEqual(new Uint8Array(fs.readFileSync(imageFile(dir, ID))), PNG);
  assert.throws(() => saveImage(dir, ID, PNG), /EEXIST/);
  assert.throws(() => saveImage(dir, 'aaaaaaaaaaaa', new Uint8Array([1, 2, 3])), /invalid image/);
  for (const id of ['../notes', '0123456789AB', '', null]) assert.throws(() => imageFile(dir, id), /invalid image id/);
});

test('복사용 HTML에 그림을 넣고, 글은 그대로 보이게 바꾸고, 없는 파일은 건너뛴다', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'topnote-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  saveImage(dir, ID, PNG);
  const img = `<img src="data:image/png;base64,${Buffer.from(PNG).toString('base64')}">`;
  assert.equal(toHtml(dir, `<b>&\n  가${markerOf(ID)}나${markerOf('ffffffffffff')}다`), `&lt;b&gt;&amp;<br>&nbsp; 가${img}나다`);
});

test('이미지 창은 오른쪽, 자리가 없으면 왼쪽, 둘 다 없으면 화면 안에 놓는다', () => {
  const area = { x: 0, y: 0, width: 1000, height: 800 };
  const at = (x, width) => besideBounds({ x, y: 10, width, height: 400 }, area);
  assert.deepEqual(at(100, 300), { x: 400, y: 10, width: 300, height: 400 });
  assert.equal(at(700, 300).x, 400);
  assert.equal(at(100, 700).x, 300);
  assert.equal(at(250, 700).x, 0);
});

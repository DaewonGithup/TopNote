// 메모에 붙여넣은 이미지 파일 저장과 이미지 창 위치 계산. Electron에 의존하지 않는다.
const fs = require('fs');
const path = require('path');
const { MARKER, idOfMarker } = require('../renderer/marker.js');

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// id가 파일 이름이 되므로 형식을 검사해 다른 폴더를 가리키지 못하게 한다.
function imageFile(dir, id) {
  if (typeof id !== 'string' || !/^[0-9a-f]{12}$/.test(id)) throw new Error('invalid image id');
  return path.join(dir, `${id}.png`);
}

// shortcut: 메모에서 지운 이미지 파일은 남는다(되돌리기와 .bak이 아직 가리킬 수 있음), 폴더가 커지면 정리 기능을 넣는다.
function saveImage(dir, id, bytes) {
  const file = imageFile(dir, id);
  if (!(bytes instanceof Uint8Array) || !PNG_SIGNATURE.equals(bytes.subarray(0, 8))) throw new Error('invalid image');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(file, bytes, { flag: 'wx' }); // 이미 있는 이미지는 덮어쓰지 않는다.
}

// 메모 글을 다른 프로그램에 붙여넣을 HTML로 바꾼다. 이미지 표시 자리에 그림을 통째로 넣어야 Word와 브라우저가 모두 읽는다.
function toHtml(dir, text) {
  const imgs = (text.match(MARKER) ?? []).map((m) => {
    try {
      return `<img src="data:image/png;base64,${fs.readFileSync(imageFile(dir, idOfMarker(m)), 'base64')}">`;
    } catch {
      return ''; // 파일이 없으면 글만 복사한다.
    }
  });
  const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\t/g, '    ').replace(/^ | (?= )/gm, '&nbsp;').replace(/\n/g, '<br>'); // HTML은 이어진 공백을 하나로 줄인다.
  return text.split(MARKER).map((part, i) => escape(part) + (imgs[i] ?? '')).join('');
}

// 메모 창(b)과 같은 크기로 오른쪽, 자리가 없으면 왼쪽. 둘 다 없으면 넓은 쪽 화면 끝에 붙인다.
function besideBounds(b, area) {
  const left = b.x - area.x;
  const right = area.x + area.width - (b.x + b.width);
  const onRight = right >= b.width || (left < b.width && right >= left);
  const x = onRight ? Math.min(b.x + b.width, area.x + area.width - b.width) : Math.max(b.x - b.width, area.x);
  return { x, y: b.y, width: b.width, height: b.height };
}

module.exports = { imageFile, saveImage, toHtml, besideBounds };

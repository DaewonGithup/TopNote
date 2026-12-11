// JSON 파일의 원자적 쓰기, 직전본 백업(.bak), 손상 복구. Electron에 의존하지 않는다.
// 동기 I/O를 쓰는 이유: 저장이 겹쳐 rename 순서가 섞이는 일을 막기 위해서다(파일이 작아 지연은 무시할 수준).
const fs = require('fs');
const path = require('path');

function tryRead(file, isValid) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return { status: 'missing' };
    throw err;
  }
  try {
    const data = JSON.parse(text.replace(/^\uFEFF/, '')); // 다른 편집기가 붙인 UTF-8 BOM은 손상이 아니다.
    return isValid(data) ? { status: 'ok', data } : { status: 'corrupt' };
  } catch {
    return { status: 'corrupt' };
  }
}

// notes.json -> notes.corrupt-20260101T090000123Z.json (.bak이면 notes.bak.corrupt-....json)
function archiveCorrupt(file, isBak) {
  const { dir, name, ext } = path.parse(isBak ? file.slice(0, -'.bak'.length) : file);
  const stamp = new Date().toISOString().replace(/[-:.]/g, '');
  fs.renameSync(file, path.join(dir, `${name}${isBak ? '.bak' : ''}.corrupt-${stamp}${ext}`));
}

// 반환: { data, recovered }. 둘 다 없으면(첫 실행) data는 null, recovered는 false.
// 손상된 파일은 다음 저장 때 .bak을 덮어쓰지 않도록 따로 보관한다.
function readJson(file, isValid = () => true) {
  const main = tryRead(file, isValid);
  if (main.status === 'ok') return { data: main.data, recovered: false };
  if (main.status === 'corrupt') archiveCorrupt(file, false);

  const bak = tryRead(file + '.bak', isValid);
  if (bak.status === 'ok') return { data: bak.data, recovered: true };
  if (bak.status === 'corrupt') archiveCorrupt(file + '.bak', true);

  const firstRun = main.status === 'missing' && bak.status === 'missing';
  return { data: null, recovered: !firstRun };
}

// tmp에 쓰고 fsync -> 기존 파일을 .bak으로 -> tmp를 본 파일로.
// 마지막 두 단계 사이에 꺼지면 본 파일이 없으므로 readJson이 .bak을 읽는다.
function writeJsonAtomic(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeSync(fd, JSON.stringify(data, null, 2));
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  if (fs.existsSync(file)) fs.renameSync(file, file + '.bak');
  fs.renameSync(tmp, file);
}

module.exports = { readJson, writeJsonAtomic };

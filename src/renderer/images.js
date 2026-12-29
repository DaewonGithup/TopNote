// 이미지 붙여넣기, 복사, 미리보기, 이미지 창. app.js의 api, $, data, editor, noteById, showToast와 marker.js를 쓴다.
const mirror = $('mirror');

// ---------- 붙여넣기 ----------
let imageSaving = Promise.resolve(); // 종료 전에 app.js가 기다린다.

editor.addEventListener('paste', (e) => {
  if (e.clipboardData.getData('text/plain')) return; // Excel, Word는 글과 그림을 함께 넣는다. 글을 우선한다.
  const files = [...e.clipboardData.files].filter((f) => f.type.startsWith('image/'));
  if (!files.length) return;
  e.preventDefault();
  const noteId = data.activeId;
  imageSaving = imageSaving.then(async () => {
    for (const f of files) await insertImage(f, noteId);
  }).catch(() => showToast(t('image.saveFailed'), null, null, NOTICE_MS));
});

async function insertImage(blob, noteId) {
  // 형식을 PNG 하나로 맞춘다. 움직이는 GIF는 첫 장면만 남는다.
  const bitmap = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  canvas.getContext('2d').drawImage(bitmap, 0, 0);
  const png = await canvas.convertToBlob({ type: 'image/png' });
  const id = crypto.randomUUID().slice(-12);
  await api.saveImage(id, new Uint8Array(await png.arrayBuffer()));
  if (data.activeId === noteId) {
    editor.focus();
    document.execCommand('insertText', false, markerOf(id)); // 실행 취소가 되도록 value를 직접 바꾸지 않는다.
    return;
  }
  const note = noteById(noteId); // 저장하는 사이 다른 메모로 옮겨 갔으면 원래 메모 끝에 넣는다.
  if (!note) return;
  note.content += markerOf(id);
  touch(note);
  scheduleSave();
}

// Backspace는 보이지 않는 선택자를 하나만 지워 표시를 망가뜨리므로 표시 전체를 지운다.
editor.addEventListener('beforeinput', (e) => {
  if (!/^delete.*Backward$/.test(e.inputType) || editor.selectionStart !== editor.selectionEnd) return;
  const end = editor.selectionEnd;
  const last = editor.value.slice(0, end).match(MARKER)?.at(-1);
  if (!last || !editor.value.slice(0, end).endsWith(last)) return;
  e.preventDefault();
  editor.setSelectionRange(end - last.length, end);
  document.execCommand('delete');
});

// ---------- 복사와 잘라내기 ----------
// 다른 프로그램에는 진짜 이미지(HTML)가, TopNote와 메모장에는 표시가 든 글이 붙도록 두 형식을 함께 넣는다.
for (const type of ['copy', 'cut']) {
  editor.addEventListener(type, (e) => {
    const text = editor.value.slice(editor.selectionStart, editor.selectionEnd);
    if (!text.match(MARKER)) return;
    e.preventDefault();
    e.clipboardData.setData('text/plain', text);
    e.clipboardData.setData('text/html', api.imagesToHtml(text));
    if (type === 'cut') document.execCommand('delete');
  });
}

// ---------- 미리보기와 이미지 창 ----------
// textarea는 글자 위치를 알려 주지 않으므로, 뒤에 똑같이 배치한 투명한 글(mirror)에서 마우스 아래의 표시를 찾는다.
function imageAt(e) {
  if (!editor.value.match(MARKER)) return null;
  const r = editor.getBoundingClientRect();
  Object.assign(mirror.style, {
    left: `${r.left}px`, top: `${r.top}px`, width: `${editor.clientWidth}px`, height: `${editor.clientHeight}px`,
  });
  if (mirror.textContent !== editor.value) {
    const spans = editor.value.match(MARKER).map((m) => {
      const span = document.createElement('span');
      span.dataset.image = idOfMarker(m);
      span.textContent = m;
      return span;
    });
    mirror.replaceChildren(...editor.value.split(MARKER).flatMap((text, i) => (spans[i] ? [text, spans[i]] : [text])));
  }
  mirror.scrollTop = editor.scrollTop;
  return document.elementsFromPoint(e.clientX, e.clientY).find((el) => el.dataset.image)?.dataset.image ?? null;
}

let hovered = null; // 미리보기 중인 이미지 id
function setPreview(id) {
  if (id === hovered) return;
  hovered = id;
  editor.classList.toggle('on-image', id !== null);
  api.previewImage(id);
}
const hidePreview = () => setPreview(null);

editor.addEventListener('mousemove', (e) => {
  setPreview(e.buttons ? null : imageAt(e)); // 글을 끌어서 선택하는 중에는 띄우지 않는다.
});
editor.addEventListener('mouseleave', hidePreview);
document.addEventListener('keydown', hidePreview);

editor.addEventListener('click', async (e) => {
  const id = editor.selectionStart === editor.selectionEnd && imageAt(e);
  if (!id) return;
  hidePreview();
  if (!(await api.openImage(id))) showToast(t('image.missing'), null, null, NOTICE_MS);
});

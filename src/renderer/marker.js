// 메모 글 안의 이미지 표시: 점선 네모 글자(U+2B1A) 뒤에 이미지 id(16진수 12자리)를 보이지 않는 이형 선택자로 붙인다.
// 일반 글자라서 textarea, 실행 취소, 잘라내기와 붙여넣기, notes.json 형식을 그대로 쓴다.
const MARKER = /\u{2B1A}[\u{E0100}-\u{E010F}]{12}/gu;
const markerOf = (id) => '\u{2B1A}' + [...id].map((h) => String.fromCodePoint(0xe0100 + parseInt(h, 16))).join('');
const idOfMarker = (marker) => [...marker].slice(1).map((c) => (c.codePointAt(0) - 0xe0100).toString(16)).join('');

if (typeof module !== 'undefined') module.exports = { MARKER, markerOf, idOfMarker }; // 메인 프로세스와 테스트용

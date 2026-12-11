# TopNote 설계 문서

## 1. 개요

TopNote는 다른 창을 클릭해도 뒤로 사라지지 않고 항상 맨 위에 떠 있는 Windows용 메모 앱입니다.
사용자가 `-` 버튼이나 단축키로 직접 숨기지 않는 한 전체화면 브라우저, 폴더, 다른 프로그램 위에 계속 보입니다.

### 1.1 목표
- 어떤 창을 클릭해도 메모가 맨 위에 남아 있습니다.
- 메모가 떠 있어도 뒤의 작업을 방해하지 않습니다(투명도, 클릭 통과).
- 메모 내용을 잃지 않습니다(자동 저장, 백업, 손상 복구).

### 1.2 범위 밖
- macOS, Linux 지원.
- 독점 전체화면(Exclusive Fullscreen) 게임 위 표시. 기술적으로 보장할 수 없습니다.
- 클라우드 동기화, 계정, 다국어.

## 2. 기술 스택

| 항목 | 결정 |
|---|---|
| 대상 OS | Windows 11 (Windows 10은 Acrylic 없이 동작) |
| 런타임 | Electron (구현 시점 최신 안정판, 버전 고정) |
| 언어 | 일반 JavaScript. TypeScript, 번들러 없음 |
| 화면 | HTML, CSS, JS. 프레임워크 없음 |
| 의존성 | `electron`, `electron-builder`(개발용) 두 개만 |
| 테스트 | Node 기본 `node:test` |
| 배포 | `electron-builder` 포터블 `.exe` |

## 3. 기능 명세 (1차)

### 3.1 항상 맨 위
- 창 생성 시 `setAlwaysOnTop(true, 'screen-saver')`로 가장 높은 레벨에 둡니다.
- 다른 TopMost 창에 가려지지 않도록 다음 시점에 최상위를 다시 요청합니다(`setAlwaysOnTop` 재호출 후 `moveTop()`).
  - 창이 포커스를 잃을 때(`blur`).
  - 창이 보이는 동안 1초마다.
- 반드시 보장하는 대상: 일반 창, 탐색기 폴더, 브라우저 F11 전체화면, 전체화면 동영상, 작업 표시줄.

### 3.2 숨기기, 복구, 종료
- `-` 버튼: 창을 완전히 숨깁니다(`hide()`). 작업 표시줄에도 남지 않고 트레이 아이콘만 남습니다.
- 복구: 표시/숨김 전역 단축키(기본 `Ctrl+Alt+N`) 또는 트레이 아이콘 왼쪽 클릭. 복구할 때 창에 포커스를 주어 바로 입력할 수 있게 합니다.
- `X` 버튼: 대기 중인 저장을 마친 뒤 앱을 종료합니다. `Alt+F4`도 같은 흐름을 탑니다.
- Electron 기본 메뉴는 없앱니다. 기본 메뉴의 `Ctrl+W`, `Ctrl+R`이 저장 없이 창을 닫거나 새로고침하기 때문입니다.

### 3.3 창 모양
- 제목 표시줄이 없는 프레임리스, 투명 창입니다.
- 상단의 얇은 바를 잡고 창을 옮깁니다(`-webkit-app-region: drag`).
- `+`, 설정(톱니), `-`, `X` 버튼은 마우스가 창 위에 있을 때만 보입니다.
- 가장자리를 끌어 크기를 바꿉니다. 최소 크기 200×120, 기본 크기 320×400.
- 작업 표시줄 아이콘 없음(`skipTaskbar: true`).
- 설정 화면은 별도 창이 아니라 메모 창 안에서 덮어 보이는 패널입니다. 창이 하나여야 항상 위 처리가 단순하기 때문입니다. 패널은 세로로 스크롤됩니다.

### 3.4 투명도
- 설정 값은 "불투명도"입니다. 범위 20~100%, 5% 단위, 기본값 90%.
- 조절: 전역 단축키(기본 `Ctrl+Alt+↑`, `Ctrl+Alt+↓`)와 설정 패널의 슬라이더.
- 흐려지는 때와 선명해지는 때(v0.2.0):
  - 마우스가 메모 위에 있거나 메모에 포커스가 있으면 완전히 불투명합니다.
  - 마우스가 밖에 있고 다른 창을 클릭해 포커스가 떠나면 설정한 불투명도로 흐려집니다.
  - 클릭 통과가 켜져 있으면 마우스가 올라가 있어도 항상 흐립니다.
  - 불투명도나 "글씨는 선명하게"를 바꾼 직후 1.5초 동안은 결과를 보여 주려고 흐린 상태로 둡니다. 메모에 포커스가 있는 채로 조절하면 그대로는 결과가 보이지 않기 때문입니다.
  - 마우스 위치는 메인 프로세스가 150ms마다 `screen.getCursorScreenPoint()`로 확인합니다. 제목 바(drag 영역) 위에서는 화면 쪽 마우스 이벤트가 오지 않아 이벤트로는 판단할 수 없습니다.
- "글씨는 선명하게"(기본 켜짐): 켜면 배경 알파만 낮추고 글자는 그대로입니다. 끄면 글자와 탭, 버튼까지 같은 비율로 흐려집니다.
  - 구현: 배경은 `--bg-alpha`, 글자는 `body`의 자식 요소 `opacity`. `body` 자체에 `opacity`를 주면 투명 창에서 배경에 적용되지 않습니다.
- 알려진 한계: 다른 프로그램이 앞에 있는 상태에서 스크립트 등으로 TopNote를 띄우면 Windows가 포커스를 넘기지 않는데, Electron은 포커스를 받은 것으로 판단합니다. 이 경우 메모를 한 번 클릭했다가 밖을 클릭할 때까지 흐려지지 않습니다.

### 3.5 클릭 통과 모드
- 켜면 `setIgnoreMouseEvents(true)`로 마우스 입력이 메모 뒤의 창으로 전달됩니다.
- 켜고 끄기: 전역 단축키(기본 `Ctrl+Alt+T`)와 트레이 메뉴.
- 켜져 있는 동안 창 테두리에 얇은 강조색 선을 표시합니다.
- 설정에 저장하지 않습니다. 앱을 시작하면 항상 꺼진 상태입니다. 해제하지 못해 갇히는 상황을 막기 위해서입니다.

### 3.6 여러 메모(탭)
- 창 하나 안에서 탭으로 메모를 전환합니다. 항상 위, 투명도, 클릭 통과는 앱 전체에 한 번만 적용됩니다.
- 새 메모: `+` 버튼 또는 앱 내부 단축키(기본 `Ctrl+N`).
- 탭 이름: 내용의 첫 번째 비어 있지 않은 줄, 최대 20자. 내용이 비어 있으면 "새 메모".
- 탭 색상: 8색 팔레트(yellow, orange, red, pink, purple, blue, green, gray) 중 선택. 탭을 오른쪽 클릭해 고릅니다.
- 순서 변경: 탭을 드래그합니다.
- 삭제: 탭에서 삭제하면 목록에서 바로 빠지고, 5초 동안 "되돌리기" 안내가 뜹니다. 되돌리면 원래 위치에 다시 들어갑니다. 5초 안에 앱을 종료하면 삭제가 확정됩니다.
- 마지막 남은 메모는 삭제되지 않고 내용만 비워집니다.

### 3.7 에디터
- 일반 `textarea`를 씁니다. 실행 취소와 다시 실행은 브라우저 기본 동작을 따릅니다.
- 마크다운과 체크리스트는 2차에서 에디터를 바꾸며 넣습니다.

### 3.8 테마, 글꼴, Acrylic
- 테마: 다크(기본), 라이트, 파스텔(노랑 포스트잇). CSS 변수 묶음으로 구현합니다.
- 글꼴: 맑은 고딕(기본), 굴림체, Consolas. 시스템 글꼴을 이름으로만 지정하고 글꼴 파일은 포함하지 않습니다.
- 글자 크기: 10~28px, 기본 14px.
- Acrylic: `backgroundMaterial: 'acrylic'`. 설정에서 끌 수 있고 기본값은 켜짐입니다.
  - 끄면 단색 반투명 배경으로 바뀝니다.
  - Windows 빌드가 22621(Windows 11 22H2) 미만이면 설정과 관계없이 단색 반투명 배경을 씁니다.
  - Acrylic 색조는 앱 CSS가 아니라 창의 밝기 모드를 따릅니다. 그래서 `nativeTheme.themeSource`를 다크 테마일 때 `dark`, 라이트와 파스텔일 때 `light`로 맞춥니다. 맞추지 않으면 Windows 앱 모드가 라이트일 때 다크 테마 메모 뒤에 밝은 회색이 깔려 흰 글자가 묻힙니다(v0.1.0 버그).
  - 이 PC(Windows 11, 2026-12 시험)에서는 라이트 색조 Acrylic이 블러 없이 단색 회색으로 그려졌습니다. 일반 Electron 창에서도 같아서 Windows 쪽 동작으로 보고 있습니다.
  - 블러는 `transparent: true` 창에서만 보입니다. 실행 중에 Acrylic을 끄면 창이 불투명해지므로, 끈 직후 배경색을 투명(`#00000000`)으로 다시 지정합니다.
- 설정 패널에서는 이 값을 "불투명도"로 표시합니다. 90%가 거의 불투명이라는 뜻이 이름과 맞게 하기 위해서입니다.

### 3.9 트레이
- 왼쪽 클릭: 표시/숨김 토글.
- 오른쪽 클릭 메뉴: 표시/숨김, 클릭 통과(체크 표시), 설정 열기, 종료.
- "설정 열기"는 창이 숨겨져 있으면 먼저 창을 보인 뒤 설정 패널을 엽니다.

### 3.10 시작과 실행 정책
- 한 번에 하나만 실행합니다(`requestSingleInstanceLock`). 두 번째 실행 시도는 기존 창을 보여 줍니다.
- 로그인 시 자동 시작: 설정에서 켜고 끄며 기본값은 꺼짐입니다(`setLoginItemSettings`). 포터블 exe는 임시 폴더에 풀려 실행되므로 등록 경로로 `process.execPath`가 아닌 `PORTABLE_EXECUTABLE_FILE` 환경 변수 값을 씁니다.
- 시작하면 마지막 위치와 크기로 창이 보입니다. 마지막 종료 시 숨김 상태였어도 보이는 상태로 시작합니다.
- 저장된 위치가 현재 연결된 어떤 모니터에도 걸치지 않으면(모니터를 뺀 경우) 주 모니터 가운데에 띄웁니다.

## 4. 단축키

| 동작 | 종류 | 기본값 |
|---|---|---|
| 표시/숨김 | 전역 | `Ctrl+Alt+N` |
| 클릭 통과 켜기/끄기 | 전역 | `Ctrl+Alt+T` |
| 투명도 올리기 | 전역 | `Ctrl+Alt+↑` |
| 투명도 내리기 | 전역 | `Ctrl+Alt+↓` |
| 새 메모 | 앱 내부 | `Ctrl+N` |

- 전역 단축키는 어느 프로그램에 있어도 동작합니다(`globalShortcut`). 앱 내부 단축키는 메모 창에 포커스가 있을 때만 동작합니다. `Ctrl+N`을 전역으로 두면 다른 프로그램의 단축키를 가로채므로 앱 내부용입니다.
- 다섯 개 모두 설정 패널에서 바꿀 수 있습니다. 입력칸을 누르고 원하는 조합을 누르면 기록됩니다.
- 입력칸이 키를 기다리는 동안에는 TopNote의 전역 단축키를 잠시 해제합니다. 그대로 두면 지금 지정된 조합을 다시 누를 때 창이 숨겨집니다.
- 다른 프로그램이 전역으로 등록한 조합은 그 프로그램이 키 입력을 먼저 가져가서 입력칸에 도달하지 않습니다. 그래서 입력칸 아래에 "눌러도 반응이 없으면 다른 프로그램이 이미 쓰는 조합"이라고 안내합니다. 키가 도달했는데 등록에 실패한 경우에만 "이미 사용 중" 오류가 나옵니다.
- 저장 형식은 Electron accelerator 문자열입니다(예: `Control+Alt+N`, `Control+Alt+Up`).
- 거부 규칙. 거부하면 이전 값을 유지하고 이유를 표시합니다.
  - 수정자 키(Ctrl, Alt, Shift, Win)가 없는 단독 키.
  - 수정자가 Shift뿐인 조합. 대문자 입력을 가로채기 때문입니다.
  - 다섯 개 안에서 같은 조합이 중복될 때: "다른 동작에 이미 지정된 단축키입니다".
  - 전역 단축키 등록이 실패할 때(다른 프로그램이 사용 중): "이미 사용 중인 단축키입니다".
- "기본값으로 되돌리기" 버튼으로 다섯 개를 모두 기본값으로 되돌립니다.
- 앱을 시작할 때 다른 프로그램이 먼저 차지한 전역 단축키가 있으면, 나머지만 등록하고 등록하지 못한 동작 이름을 창 안에 안내합니다.
- 앱 내부 단축키는 `KeyboardEvent.code`(물리 키)로 비교합니다. 한글 입력 상태에서도 `Ctrl+N`이 동작하게 하기 위해서입니다.

## 5. 데이터 저장

### 5.1 위치
`%APPDATA%\TopNote\` (`app.getPath('userData')`). 저장소와 exe에는 사용자 데이터가 들어가지 않습니다.

| 파일 | 내용 |
|---|---|
| `notes.json` | 모든 메모 |
| `notes.json.bak` | 직전 저장본 |
| `settings.json` | 설정 |
| `settings.json.bak` | 직전 저장본 |
| `*.corrupt-<시각>.json` | 읽지 못한 손상 파일 보관 |

### 5.2 형식

`notes.json`
```json
{
  "version": 1,
  "activeId": "b1f0…",
  "notes": [
    { "id": "b1f0…", "content": "장보기\n우유", "color": "yellow", "updatedAt": "2025-01-01T09:00:00.000Z" }
  ]
}
```
- 배열 순서가 탭 순서입니다. 제목은 저장하지 않고 `content`에서 계산합니다.
- `id`는 `crypto.randomUUID()`로 만듭니다.

`settings.json`
```json
{
  "version": 1,
  "window": { "x": 100, "y": 100, "width": 320, "height": 400 },
  "opacity": 90,
  "theme": "dark",
  "font": "malgun",
  "fontSize": 14,
  "acrylic": true,
  "autoStart": false,
  "shortcuts": {
    "toggleVisible": "Control+Alt+N",
    "toggleClickThrough": "Control+Alt+T",
    "opacityUp": "Control+Alt+Up",
    "opacityDown": "Control+Alt+Down",
    "newNote": "Control+N"
  }
}
```

### 5.3 저장 절차
- 화면에서 입력이 멈추고 500ms 뒤 전체 메모를 메인 프로세스로 보내 저장합니다.
- 창 위치와 크기는 이동, 크기 변경이 멈추고 500ms 뒤 저장합니다.
- 원자적 쓰기 순서:
  1. `<파일>.tmp`에 쓰고 디스크에 반영(fsync)합니다.
  2. 기존 `<파일>`을 `<파일>.bak`으로 이름을 바꿉니다(기존 `.bak`은 덮어씀).
  3. `<파일>.tmp`를 `<파일>`로 이름을 바꿉니다.
- 2와 3 사이에 꺼지면 `<파일>`이 없으므로 다음 시작 때 `.bak`에서 읽습니다. 잃는 내용은 최대 마지막 저장 한 번 분량입니다.
- 종료 시: `X` 버튼, 트레이 "종료" 모두 화면에 대기 중인 저장을 먼저 끝내게 한 뒤 종료합니다. 트레이 종료는 화면의 완료 응답을 최대 2초 기다립니다.

### 5.4 읽기와 손상 복구
- `notes.json`을 읽을 때 JSON 해석 실패나 형식 검사 실패는 손상으로 봅니다.
  1. `notes.json`이 없거나 손상이면 `notes.json.bak`에서 읽습니다.
  2. `.bak`도 없거나 손상이면 빈 메모 하나로 시작합니다.
  - 손상된 파일은 어느 단계에서든 `notes.corrupt-<시각>.json`(`.bak`이면 `notes.bak.corrupt-<시각>.json`)으로 이름을 바꿔 보관합니다. 그대로 두면 다음 저장 때 손상된 본 파일이 정상 `.bak`을 덮어쓰기 때문입니다.
  3. 1이나 2가 일어나면 창 안에 "데이터를 복구했습니다" 안내를 한 번 표시합니다.
- `notes.json`과 `.bak`이 둘 다 없으면 첫 실행으로 보고 빈 메모 하나로 시작하며 안내는 띄우지 않습니다.
- `settings.json`이 해석되지 않으면 같은 순서로 `.bak`을 시도하고, 실패하면 손상 파일을 보관한 뒤 기본값으로 시작합니다.
- `settings.json`의 개별 값이 범위를 벗어나면(예: 투명도 150) 그 값만 기본값으로 바꿉니다.

## 6. 구조

### 6.1 폴더
```
TopNote/
├─ src/
│  ├─ main/            메인 프로세스
│  │  ├─ main.js        앱 시작, 단일 실행, 수명 주기
│  │  ├─ window.js      창 생성, 항상 위 유지, 위치 복원, 클릭 통과, Acrylic
│  │  ├─ tray.js        트레이 아이콘과 메뉴
│  │  ├─ shortcuts.js   단축키 검증, 중복 검사, 전역 등록
│  │  ├─ storage.js     원자적 쓰기, 백업, 손상 복구 (Electron 없이 테스트 가능)
│  │  ├─ settings.js    기본값, 값 검증 (Electron 없이 테스트 가능)
│  │  ├─ notes.js       메모 형식 검증, 빈 메모 생성 (Electron 없이 테스트 가능)
│  │  └─ ipc.js         IPC 핸들러
│  ├─ preload/
│  │  └─ preload.js     window.topnote API 노출
│  └─ renderer/
│     ├─ index.html
│     ├─ app.js         탭, 에디터, 자동 저장, 설정 패널
│     ├─ styles.css     테마 변수
│     └─ credits.json   출처 목록
├─ assets/             아이콘 (원본 SVG와 생성된 ICO/PNG)
├─ test/
├─ docs/DESIGN.md
├─ .github/workflows/ci.yml
├─ README.md
├─ THIRD_PARTY_NOTICES.md
└─ LICENSE
```
- `storage.js`, `settings.js`, `notes.js`, `shortcuts.js`의 검증 함수는 Electron을 불러오지 않는 순수 함수로 작성해 `node:test`로 바로 테스트합니다. Electron 호출(`globalShortcut.register` 등)은 이 함수들을 쓰는 쪽에 둡니다.
- 트레이와 exe 아이콘은 PNG, ICO가 필요하므로 SVG 원본에서 생성한 파일을 함께 커밋합니다. 생성 방법은 구현 때 정합니다.

### 6.2 보안 설정
- `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`.
- 화면은 로컬 파일만 불러옵니다. 외부 페이지 이동(`will-navigate`)과 새 창(`setWindowOpenHandler`)을 모두 막습니다.
- `index.html`에 CSP를 둡니다: `default-src 'self'; script-src 'self'; style-src 'self'`. 인라인 스크립트는 쓰지 않습니다.
- 화면은 preload가 노출한 `window.topnote`의 함수만 씁니다. IPC 채널 이름을 화면에 그대로 노출하지 않습니다.
- 메인 프로세스는 화면에서 받은 모든 값을 저장 전에 검증합니다.

### 6.3 IPC (`window.topnote`)

화면 → 메인 (요청, 응답)

| 함수 | 설명 |
|---|---|
| `loadNotes()` | `{ data, recovered }` 반환 |
| `saveNotes(data)` | 검증 후 원자적 저장 |
| `getSettings()` | 현재 설정 |
| `updateSettings(patch)` | 검증, 적용, 저장. `{ ok, settings, error }` 반환. `error`는 `SHORTCUT_NO_MODIFIER`, `SHORTCUT_SHIFT_ONLY`, `SHORTCUT_DUPLICATE`, `SHORTCUT_IN_USE`, `INVALID_VALUE` 중 하나 |
| `resetShortcuts()` | 단축키 기본값 복원 |
| `hideWindow()` | `-` 버튼 |
| `quitApp()` | `X` 버튼. 화면은 저장을 끝낸 뒤 호출 |
| `getCredits()` | `credits.json` 내용 (화면에서 `file://`로 JSON을 직접 읽지 않기 위해 메인이 읽어 전달) |

메인 → 화면 (이벤트)

| 이벤트 | 설명 |
|---|---|
| `onSettingsChanged(cb)` | 단축키로 투명도가 바뀌는 등 설정 변경 |
| `onClickThroughChanged(cb)` | 클릭 통과 상태 변경, 테두리 표시용 |
| `onOpenSettings(cb)` | 트레이 "설정 열기" |
| `onFlushRequest(cb)` | 종료 전 저장 요청. 화면은 저장 후 응답 |

## 7. 설정 기본값과 검증

| 키 | 기본값 | 허용 값 |
|---|---|---|
| `window` | 320×400, 주 모니터 가운데 | 너비 ≥ 200, 높이 ≥ 120, 정수 |
| `opacity` | 90 | 20~100, 5의 배수 |
| `theme` | `dark` | `dark`, `light`, `pastel` |
| `font` | `malgun` | `malgun`, `gulimche`, `consolas` |
| `fontSize` | 14 | 10~28 정수 |
| `acrylic` | `true` | 불리언 |
| `autoStart` | `false` | 불리언 |
| `shortcuts.*` | 4장 표 | 4장 거부 규칙 통과 |
| 항상 위 재요청 주기 | 1초 | 코드 상수, 설정 아님 |

## 8. 테스트

### 8.1 자동 테스트 (`npm test` = `node --test`)
- `storage`: 원자적 쓰기 후 내용 일치, `.bak` 생성, 본 파일 손상 시 `.bak` 복구, 둘 다 손상 시 손상 파일 보관과 빈 상태 반환, 파일이 없을 때 첫 실행 처리, 쓰기 중단(`.tmp`만 남고 본 파일 없음) 상황 복구. 테스트는 임시 폴더에서만 실행합니다.
- `settings`: 기본값, 범위 밖 값의 개별 기본값 대체, 알 수 없는 키 무시.
- `shortcuts`: 수정자 없는 키 거부, Shift만 있는 조합 거부, 중복 거부, 정상 조합 통과.
- `credits`: 모든 항목에 `name`, `license`, `url`이 있는지, `license`가 허용 목록(11장)에 있는지.
- 테스트용 메모는 가짜 내용만 씁니다.

### 8.2 수동 점검 체크리스트 (릴리스 전)
- [ ] 브라우저 F11 전체화면을 클릭해도 메모가 위에 있다.
- [ ] 전체화면 동영상(YouTube 전체화면) 위에 있다.
- [ ] 탐색기 폴더, 작업 표시줄, 시작 메뉴를 클릭한 뒤에도 위에 있다.
- [ ] 작업 관리자의 "항상 위" 창을 클릭한 뒤 1초 안에 메모가 다시 위로 온다.
- [ ] `-` 후 작업 표시줄에 아이콘이 없고, 단축키와 트레이 클릭으로 다시 보인다.
- [ ] 클릭 통과 중 메모 위 클릭이 뒤 창에 전달되고, 테두리가 표시되며, 단축키와 트레이로 해제된다.
- [ ] 재시작하면 클릭 통과가 꺼져 있다.
- [ ] 투명도 단축키로 배경만 흐려지고 글자는 선명하다.
- [ ] Acrylic 켜고 끄기가 바로 반영되고, 창 이동과 크기 조절이 버벅이지 않는다.
- [ ] 다른 프로그램이 쓰는 단축키로 바꾸면 "이미 사용 중" 안내가 나온다.
- [ ] 두 번째 실행 시 새 창이 아니라 기존 창이 보인다.
- [ ] 자동 시작을 켜고 재부팅하면 포터블 exe가 실행된다.
- [ ] 모니터를 뺀 뒤 시작하면 주 모니터에 창이 보인다.
- [ ] 입력 직후 작업 관리자로 강제 종료해도 다시 열면 내용이 남아 있다(최대 500ms 분량 손실).
- [ ] 설정 패널의 "오픈소스 및 출처"에 목록이 보인다.

## 9. 빌드와 배포
- `npm start`: 개발 실행(`electron .`).
- `npm test`: 자동 테스트.
- `npm run dist`: `electron-builder --win portable`로 `dist/TopNote-<버전>.exe` 생성.
- 릴리스: 로컬에서 빌드하고 `gh release create v<버전> dist/TopNote-<버전>.exe`로 올립니다. 1차에는 릴리스를 자동화하지 않습니다.

## 10. GitHub 운영

### 10.1 저장소
- 공개(public) 저장소 `DaewonGithup/TopNote`.
- 커밋 작성자는 이 저장소의 로컬 설정만 씁니다: `user.name = DaewonGithup`, `user.email = 323015319+DaewonGithup@users.noreply.github.com`. 전역 Git 설정은 바꾸지 않습니다.

### 10.2 브랜치, 커밋, PR
- 저장소를 만드는 첫 커밋(LICENSE, `.gitignore`)만 `main`에 직접 올리고, 그 뒤로는 `main`에 직접 푸시하지 않습니다.
- 브랜치 이름: `feat/…`, `fix/…`, `docs/…`, `chore/…`.
- 커밋 메시지: Conventional Commits, 제목은 영어(예: `feat: add click-through toggle`).
- PR 본문: 한국어로 무엇을, 왜, 어떻게 확인했는지 짧게 씁니다.
- 머지: Squash merge. 머지한 브랜치는 삭제합니다.

### 10.3 작업 권한
- 확인 없이 진행하고 결과만 알립니다: 커밋, 푸시, PR 생성과 머지, 태그, 릴리스, 브랜치 삭제, 저장소 설정 변경.
- 매번 확인을 받습니다: `main` 강제 푸시, 저장소 삭제.

### 10.4 CI
- `.github/workflows/ci.yml` 하나. `pull_request`와 `main` 푸시 때 `windows-latest`에서 `npm ci`, `npm test`를 실행합니다.

### 10.5 공개 저장소 안전 규칙
- 토큰, 비밀번호, 개인 이메일, 실제 메모 내용을 커밋하지 않습니다.
- 푸시 전에 변경 내용에서 토큰 형태(`gho_`, `ghp_`, `github_pat_` 등)와 이메일 형태 문자열을 검색합니다. noreply 주소는 예외입니다.
- `.gitignore`: `node_modules/`, `dist/`.

## 11. 라이선스와 출처

### 11.1 프로젝트 라이선스
MIT. 저장소 루트의 `LICENSE` 파일.

### 11.2 외부 자료 허용 기준
| 구분 | 라이선스 | 사용 |
|---|---|---|
| 조건 없음 | CC0, 퍼블릭 도메인, Unlicense | 사용 |
| 출처 표기 필요 | MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0, OFL-1.1(글꼴), CC-BY-4.0 | 출처 표기 후 사용 |
| 비상업 전용 | CC-BY-NC 등 | 원칙적으로 쓰지 않음. 대안이 없을 때만 목록에 "비상업 전용" 표시 후 사용 |
| 금지 | GPL, LGPL, AGPL, ND(변경 금지), 라이선스 불명 | 사용하지 않음 |

### 11.3 1차에 쓰는 외부 자료
| 이름 | 라이선스 | 용도 |
|---|---|---|
| Electron (Chromium, Node.js 포함) | MIT (Chromium 구성 요소는 각자 라이선스) | 런타임 |
| electron-builder | MIT | 빌드 도구, exe에 포함되지 않음 |

- 버튼 아이콘과 앱 아이콘은 직접 그린 SVG입니다.
- 글꼴은 Windows에 설치된 것을 이름으로만 지정하므로 재배포하지 않습니다.
- Electron이 함께 배포하는 `LICENSE.electron.txt`, `LICENSES.chromium.html`은 `win-unpacked`에 들어가고, 포터블 exe는 이 폴더를 그대로 묶습니다(v0.1.0 빌드에서 확인).

### 11.4 출처 표기
- `src/renderer/credits.json`이 유일한 원본입니다.
  ```json
  [
    { "name": "Electron", "author": "OpenJS Foundation and Electron contributors", "license": "MIT", "url": "https://github.com/electron/electron", "usage": "런타임", "commercial": true }
  ]
  ```
- 설정 패널 맨 아래 "오픈소스 및 출처"에서 이 목록을 보여 줍니다.
- `THIRD_PARTY_NOTICES.md`와 README의 출처 절은 `credits.json`과 같은 내용으로 유지합니다.
- 외부 자료를 추가하는 PR은 `credits.json` 항목 추가가 필수이고, 8.1의 테스트가 형식을 검사합니다.

## 12. 구현 순서 (PR 단위)
1. `feat/scaffold`: `package.json`, 프레임리스 창, 항상 위 유지, 숨기기와 트레이, 단일 실행.
2. `feat/storage`: `storage.js`, `settings.js`, 테스트, CI 워크플로.
3. `feat/notes`: 탭, 에디터, 자동 저장, 삭제 되돌리기, 손상 복구 안내.
4. `feat/shortcuts`: 전역과 앱 내부 단축키, 투명도, 클릭 통과.
5. `feat/settings-panel`: 설정 패널, 단축키 변경, 자동 시작, 출처 화면, 테마, 글꼴, Acrylic. (원래 6번 `feat/theme`을 합쳤습니다. 설정 패널의 컨트롤이 바로 동작해야 확인할 수 있기 때문입니다.)
6. `chore/release`: 포터블 빌드, README, `THIRD_PARTY_NOTICES.md`, 수동 점검 후 v0.1.0 릴리스.

## 13. 2차 기능 (1차 이후)
- 마크다운과 체크리스트(`- [ ]` 입력 시 체크박스).
- 화면 가장자리 도킹과 자동 숨김.
- 클립보드 기록 붙여넣기.
- 타이머와 알람(`@15:00`).
- 메모 버전 기록.
- 마우스가 올라오면 선명, 벗어나면 흐리게.

## 14. 확인하지 않은 위험
- 투명 프레임리스 창과 Acrylic 조합에서 가장자리 크기 조절은 동작했습니다(v0.1.0 시험). 끌 때 버벅임은 사람 눈으로 확인하지 않았습니다.
- 전체화면 Electron 창이 포커스를 가진 상태에서 메모가 위에 보이는 것은 확인했습니다. 실제 브라우저 F11과 전체화면 동영상 위는 확인하지 않았습니다.
- 1초 주기 최상위 재요청이 다른 TopMost 창(작업 관리자 등)과 서로 위로 올라오려고 번갈아 깜빡일 수 있습니다. 문제가 있으면 주기를 늘리거나 `blur` 시점에만 재요청합니다.
- 포터블 exe의 자동 시작 경로(`PORTABLE_EXECUTABLE_FILE`)는 exe 파일을 옮기면 끊깁니다. 설정 패널에서 다시 켜면 새 경로로 등록됩니다.

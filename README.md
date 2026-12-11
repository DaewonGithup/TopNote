# TopNote

다른 창을 클릭해도 뒤로 사라지지 않고 항상 맨 위에 떠 있는 Windows용 메모 앱입니다.
`-` 버튼이나 단축키로 직접 숨기지 않는 한 전체화면 브라우저, 폴더, 다른 프로그램 위에 계속 보입니다.

> **English**: TopNote is an always-on-top note app for Windows. It stays above full-screen browsers, folders and other apps until you hide it with `-` or a shortcut. The app supports Korean and English (Settings → Language). Download the portable exe from [Releases](https://github.com/DaewonGithup/TopNote/releases).

## 기능

- 항상 맨 위: 다른 창을 클릭해도 메모가 위에 남습니다.
- 숨기기와 복구: `-` 버튼으로 완전히 숨기고, 단축키나 트레이 아이콘으로 다시 불러옵니다.
- 클릭 통과: 켜면 메모 위를 클릭해도 뒤의 창이 클릭됩니다. 앱을 다시 시작하면 항상 꺼져 있습니다.
- 불투명도(20~100%): 메모 밖을 클릭하면 흐려지고, 마우스를 올리거나 클릭하면 불투명해집니다. "글씨는 선명하게"를 끄면 글자도 함께 흐려집니다.
- 여러 메모: 탭으로 전환하고, 메모 목록에서 모든 메모를 봅니다. 탭을 닫아도 메모는 목록에 남고, 목록에서 지워야 완전히 삭제됩니다(5초 안에 되돌리기 가능).
- 제목: 새 메모를 만들면 바로 제목을 입력합니다. 탭이나 목록을 오른쪽 클릭해 이름과 색상을 바꿉니다.
- 자동 저장: 입력이 멈추고 0.5초 뒤 저장하고, 직전 저장본을 백업합니다.
- 테마(다크, 라이트, 파스텔), 글꼴, 글자 크기, Acrylic(블러) 배경, 로그인 시 자동 시작, 한국어와 영어.

## 단축키

모두 설정(톱니 버튼)에서 바꿀 수 있습니다.

| 동작 | 기본값 | 동작 범위 |
|---|---|---|
| 표시/숨김 | `Ctrl+Alt+N` | 어디서나 |
| 클릭 통과 켜기/끄기 | `Ctrl+Alt+T` | 어디서나 |
| 불투명도 올리기 | `Ctrl+Alt+↑` | 어디서나 |
| 불투명도 내리기 | `Ctrl+Alt+↓` | 어디서나 |
| 새 메모 | `Ctrl+N` | 메모 창 안에서만 |

## 설치와 실행

[Releases](https://github.com/DaewonGithup/TopNote/releases)에서 `TopNote-<버전>.exe`를 받아 실행합니다. 설치 과정이 없는 포터블 실행 파일입니다.
코드 서명을 하지 않아서 처음 실행할 때 Windows SmartScreen 경고가 나올 수 있습니다. "추가 정보 → 실행"을 누르면 됩니다.

메모와 설정은 `%APPDATA%\TopNote\`의 `notes.json`, `settings.json`에 저장됩니다.

## 개발

Node.js(LTS)가 필요합니다.

```
npm install
npm start      # 개발 실행
npm test       # 자동 테스트
npm run dist   # dist/TopNote-<버전>.exe 빌드
npm run icons  # assets/icon.svg에서 PNG 아이콘 다시 생성
```

시험할 때 실제 메모와 섞이지 않게 하려면 `TOPNOTE_USER_DATA` 환경 변수로 데이터 폴더를 바꿉니다. 이 폴더가 다르면 이미 실행 중인 TopNote와 별개로 하나 더 뜹니다.

```
$env:TOPNOTE_USER_DATA = "$env:TEMP\topnote-dev"; npm start
```

설계는 [docs/DESIGN.md](docs/DESIGN.md)에 있습니다.

## 라이선스와 출처

TopNote는 MIT 라이선스입니다. [LICENSE](LICENSE)를 참고하세요.
사용한 오픈소스는 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)와 앱의 설정 → "오픈소스 및 출처"에 있습니다.

| 이름 | 라이선스 | 용도 |
|---|---|---|
| [Electron](https://github.com/electron/electron) | MIT | 앱 런타임 |
| [electron-builder](https://github.com/electron-userland/electron-builder) | MIT | exe 빌드 도구(실행 파일에는 포함되지 않음) |

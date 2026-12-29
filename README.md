# TopNote

다른 창을 클릭해도 뒤로 사라지지 않고 항상 맨 위에 떠 있는 Windows용 메모 앱입니다.
`-` 버튼이나 단축키로 직접 숨기지 않는 한 전체화면 브라우저, 폴더, 다른 프로그램 위에 계속 보입니다.

> **English**: TopNote is an always-on-top note app for Windows. It stays above full-screen browsers, folders and other apps until you hide it with `-` or a shortcut. The app supports Korean and English (Settings → Language). Download the portable exe from [Releases](https://github.com/DaewonGithup/TopNote/releases).

## 사용법

**설치, 단축키, 자주 묻는 질문은 [daewongithup.github.io/topnote/guide](https://daewongithup.github.io/topnote/guide/)에 있습니다.** 실행 파일은 [Releases](https://github.com/DaewonGithup/TopNote/releases/latest)에서 받습니다. 설치 과정이 없는 포터블 exe입니다.

메모와 설정은 `%APPDATA%\TopNote\`의 `notes.json`, `settings.json`에 저장됩니다.

## 문의

버그나 건의는 [Issues](https://github.com/DaewonGithup/TopNote/issues)에 남겨 주세요. 누구나 볼 수 있는 게시판이니 메모 내용이나 개인정보는 적지 말아 주세요.

> **English**: Please report bugs and ideas in [Issues](https://github.com/DaewonGithup/TopNote/issues). Issues are public, so leave out personal information.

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

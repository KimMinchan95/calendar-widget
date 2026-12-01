# Calendar Widget

Tauri v2 + React 기반 데스크톱 캘린더 위젯. 서버 없이 폴더에 JSON으로 일정을 저장합니다.

## 개발

```
pnpm install
pnpm tauri dev
pnpm tauri build
```

Rust(rustup)가 필요합니다.

## 저장 구조

기본 폴더는 `문서/CalendarWidget` 이며 설정에서 변경할 수 있습니다. OneDrive, iCloud Drive 안에 두면 Windows와 Mac 사이에 동기화됩니다.

```
CalendarWidget/
├─ events/2026-12.json
└─ settings.json
```

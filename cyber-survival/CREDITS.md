# 네온 아포칼립스: 벙커 77

폐허가 된 네오서울, 벙커 77의 마지막 생존자 **카이-07**과 관리 AI **루나**의 방치형 생존 게임입니다.
웹 프로토타입이며, 이후 Android APK(Play Store)로 패키징할 수 있도록 설계했습니다.

## 실행

```
index.html 을 열면 바로 실행됩니다. (빌드 과정 없음)
```

정적 호스팅(GitHub Pages)에서 그대로 동작합니다.

## 구성

| 파일 | 역할 |
| --- | --- |
| `index.html` | 화면 구조, SVG 아이콘 스프라이트 |
| `style.css` | 픽셀 사이버펑크 UI |
| `content.js` | 세계관·챕터·시설·장비·루나 대사 데이터 |
| `core.js` | 게임 규칙 시뮬레이션 (DOM 비의존, Node에서도 실행 가능) |
| `sprites.js` | SD 픽셀아트 스프라이트 로더 (`kai_*.png`, `luna_*.png` 생성형 아트, 마젠타 크로마키 → 투명 PNG) |
| `audio.js` | Web Audio 절차 생성 BGM·효과음 |
| `ui.js` | 화면 렌더링, 단면 벙커 연출, 저장 |

## 조작

- 벙커 단면의 방을 누르면 해당 시설을 강화할 수 있습니다.
- 하단 탭: 기지 / 탐색 / 강화 / 일지
- 우측 `2×`, `+` 버튼: 보상형 광고 자리 (웹에서는 시뮬레이션)
- `localStorage`에 자동 저장, 오프라인 8시간까지 정산

## 광고 연동 지점 (APK 전환 시)

`ui.js`의 `window.CSG_ADS.showRewarded(type, onReward, onCancel)` 한 곳만
AdMob 보상형 광고 호출로 교체하면 됩니다. (`type` = `boost` | `supply`)

## 크레딧

- 아트: 생성형 픽셀아트 + 직접 제작한 도트 스프라이트
- 폰트: [Galmuri11](https://github.com/quiple/galmuri) by quiple — SIL Open Font License 1.1
- 사운드: Web Audio API 절차 생성 (외부 음원 없음)

# beomsu-commerce web

beomsu-commerce의 Next.js(App Router, TypeScript) 화면. API는 [backend](https://github.com/beomsu-commerce/backend), 추천 모델과 실험 기록은 [personalization](https://github.com/beomsu-commerce/personalization) 저장소에 있다.

[![CI](https://github.com/beomsu-commerce/web/actions/workflows/ci.yml/badge.svg)](https://github.com/beomsu-commerce/web/actions/workflows/ci.yml)

| 경로 | 화면 | backend 필요 |
|---|---|---|
| `/` | 카탈로그 연결 상태 | 필요. 없으면 실패 화면이 뜬다 |
| `/personalization` | 개인화 홈 | 기본(`stub`)은 필요 없다 |
| `/personalization/console` | 실험 콘솔 | 필요 없다 |
| `/personalization/experiments/{id}` | 실험 상세 | 필요 없다 |
| `/shorts` | 숏폼 피드 | 필요 |
| `/live/{id}` | 라이브 방송 시청 | 필요 |

장바구니와 주문을 포함한 상점 화면은 backend가 직접 서빙한다(`http://localhost:8080`).

## 실행

```bash
npm install
npm run dev                 # http://localhost:3000
```

- CI는 Node.js 22로 돈다
- backend가 필요한 화면은 backend 저장소를 따로 받아 띄운다

```bash
git clone https://github.com/beomsu-commerce/backend.git
cd backend
docker compose up -d
./gradlew -p commerce bootRun   # http://localhost:8080
```

## 데이터 출처 (API_MODE)

| 모드 | 개인화 홈 | 상점 카탈로그 |
|---|---|---|
| `stub`(기본) | 같은 앱의 `/stub/*` 라우트가 **목 계약**을 HTTP로 서빙 | Spring `GET /api/v1/categories` |
| `real` | Spring `GET /api/v1/personalization/homepage` | 〃 |

```bash
API_MODE=real SPRING_API=http://localhost:8080 npm run dev
```

- 카탈로그, 숏폼, 라이브는 모드와 무관하게 항상 Spring을 쓴다
- `real`의 개인화 홈은 데모 계정으로 로그인해 토큰을 얻는다. 계정은 `DEMO_USER`, `DEMO_PASSWORD`로 바꾼다

## 실험 기록

- 실험 콘솔과 상세는 모드와 무관하게 `fixtures/experiments.json`, `fixtures/exp-*.json`을 읽는다
- backend에 실험 API가 없다([#2](https://github.com/beomsu-commerce/web/issues/2))
- 화면의 값은 저장해 둔 측정 기록이다. 실시간 값은 아니다
- `_mock: true`인 파일(`exp-overload.json`, `exp-trace.json`)은 화면에 예시 값이라고 적는다
- 과부하 실험은 측정이 끝났지만 상세 화면의 값은 아직 예시다

## 연동 실패를 일부러 만들어 보기

backend를 띄우지 않아도 **연동 지점의 실패**를 재현할 수 있다. 스텁에 손잡이를 달아 두었다.

```bash
curl 'localhost:3000/stub/homepage?delay=800'   # 800ms 지연
curl 'localhost:3000/stub/homepage?fail=503'    # 503 실패
```

화면에서도 같은 값을 넘길 수 있다.

```
/personalization?delay=3000     # 느린 백엔드
/personalization?fail=503       # 죽은 백엔드
```

이 손잡이는 개인화 홈에만 있다. 실험 콘솔과 상세는 파일을 읽어서 주입이 없다. **실 API에는 이런 손잡이가 없다** — 그래서 주입은 stub에서만 동작한다.

## 구조

| 위치 | 무엇 |
|---|---|
| `app/globals.css` | 디자인 토큰 + 컴포넌트 클래스 |
| `components/SiteHeader.tsx` | 헤더·내비·데이터 출처 배지 |
| `components/ui.tsx` | `Badge`·`Kpi`·`MockBadge` |
| `components/DataTable.tsx` | 모노 숫자 표 |
| `components/LineChart.tsx` | 인라인 SVG 라인 차트(의존성 0) |
| `components/Charts.tsx` | 가로 막대(`Bars`)·요청 타임라인(`Timeline`) |
| `lib/contracts.ts` | 계약 타입 — fixture와 실 API가 같은 모양 |
| `components/ShortsFeed.tsx`, `components/LiveViewer.tsx` | 숏폼 피드, 라이브 시청 |
| `lib/api.ts` | 데이터 출처 결정(`API_MODE`)·실패를 숨기지 않는 결과 타입 |
| `lib/fixtures.ts` | 목 계약과 실험 기록 파일(`fixtures/`) 로더 |
| `app/stub/[...path]/route.ts` | 목 계약 스텁(지연·실패 주입) |

## 왜 스텁을 두는가

- backend, MySQL, 추천 모델을 띄우지 않고 개인화 화면을 볼 수 있다
- 지연과 실패를 원하는 값으로 넣어 로딩, 타임아웃, 폴백 화면을 확인할 수 있다
- 처음에는 개인화 API가 없던 때 연동 문제를 먼저 보려고 만들었다([backend #155](https://github.com/beomsu-commerce/backend/issues/155))

## 스크립트

| 명령 | 무엇 |
|---|---|
| `npm run dev` | 개발 서버(3000). `scripts/dev.mjs`가 `NODE_ENV=development`를 고정한다 |
| `npm run build` | 프로덕션 빌드 |
| `npm run start` | 빌드 결과 실행 |
| `npm run typecheck` | 타입 검사 |
| `npm test` | 단위 테스트(Vitest) |

## 배포 형태

**SSR(Node 유지)을 기본으로 한다.** 이 화면들은 신선도·지연을 재는 것이 목적이라 요청 시 계산이 자연스럽다.

- 프론트와 백엔드를 **독립 배포**해야 하거나 Node 런타임을 없애야 하면 `output: 'export'`(정적)로 바꾼다
- 대신 서버 컴포넌트의 데이터 페칭을 잃는다. 지금은 바꾸지 않는다 — 이유는 [ADR-032](https://github.com/beomsu-commerce/backend/blob/main/docs/adr/ADR-032-frontend-nextjs-adoption.md)

데모 실행은 단계가 늘었다(백엔드 + 프론트). 실패 지점도 늘었다: 백엔드만 죽으면 카탈로그가, 프론트만 죽으면 화면 전체가 안 뜬다.

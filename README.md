# 집스펙 (ZIPSPEC) — 내 아파트 실측·가전 배치 DB (v2.0)

모바일 우선 4화면 SPA. 정적 파일만으로 동작합니다 (백엔드 0, 비용 ₩0, 외부 CDN 의존 0 — Three.js·폰트 모두 로컬 vendor).

- **라이브**: https://listen-drim.github.io/zipspec/
- **흐름**: ① 메인 검색 → ② 단지 · 전체 9타입 → ③ 84B 2D 도면(SVG) → ④ 주방 냉장고장 3D

> ⚠️ **데이터 정직 고지**
> - **면적·세대수**: 청약홈 공고·보도 기준 (오산세교 힐데스하임 A20BL 합 715세대 · 9타입)
> - **치수·배치**: 사전점검 실측 전 · 예시. 화면 곳곳에 `실측 전 · 예시` 배지로 고지합니다.
> - **도면**: 분양 도면 복제 없이 직접 그린 **CAD풍 도식 평면도 SVG** (저작권 0). 상대 배치는 공개 자료 기준, 치수는 미표기.

## 실행

```bash
python3 -m http.server 8791
# 브라우저에서 http://127.0.0.1:8791/ 열기
```

ES module(`importmap`)을 쓰기 때문에 `file://`이 아닌 로컬 HTTP 서버로 열어야 합니다.
GitHub Pages 등 정적 호스팅에 폴더째 올리면 그대로 배포됩니다 (`.nojekyll` 포함 — `main` 브랜치 `/` 루트).

## 해시 라우팅 (v2.0)

| 해시 | 화면 |
|---|---|
| `#/` (기본) | ① 메인 검색 — 단지 검색 · `사전점검 임박` 카드 2곳 · `+ 우리 단지 추가 요청` · **하단 탭바 없음** |
| `#/complex/osan-hildesheim` | ② 단지 · 전체 9타입 (84B만 `가장 많은 타입` + `3D 가능 →`, 나머지 8개 `요청`) |
| `#/plan/osan-hildesheim/84B` | ③ 84B 2D 도면 SVG — 핀 4곳 (`냉장고장 · 3D` 활성 / `식세기`·`세탁실`·`현관 반입` 준비 중) |
| `#/kitchen/osan-hildesheim/84B` | ④ 주방 냉장고장 3D (v1.2 그대로) + 상단 좌측 `← 2D 도면` |

### 하위 호환 (v1.2 공유 링크)

`index.html?opt=homebar&b0=…` 또는 `index.html#?opt=…` 형태의 이전 공유 링크를 열면
자동으로 `#/kitchen/osan-hildesheim/84B?opt=…` 로 정규화되어 **④ 3D 화면이 옵션 그대로** 열립니다.
3D 화면의 `공유` 버튼은 `#/kitchen/osan-hildesheim/84B?opt=…&b0=…&f0=…&cam=…` 형식의 링크를 복사합니다.

| 키 | 의미 |
|---|---|
| `opt` | 배치 옵션 id (`kitchenfit` · `homebar` · `basic`) |
| `b0`, `b1` | 칸별 가전 product id (`sam-kf4d`, `lg-free4d`, `sam-kimchi`, `empty` …) |
| `f0`, `f1` | 칸별 패널 마감 (`satin` · `mist` · `graphite` · `mint`) |
| `w0`,`d0`,`h0` (· `1`) | 기본값과 다를 때만 포함되는 실측값(mm) |
| `o0`, `o1` | 뒷벽 콘센트 있음 = `1` (실효 깊이 −20mm) |
| `cam` | 카메라 프리셋 (`front` · `diag` · `side`) |
| `doors` | `1` 이면 문 열린 상태로 시작 |
| `ab` | 활성 칸 index |

## 파일 구성

```
zipspec/
├── index.html          4개 화면 섹션 · 84B 도식 평면도 SVG · 시트(검색/실측/요청) · 토스트
├── styles.css          v1.2 3D 스타일 + v2.0 4화면(그리드/카드/도면/핀/요청 시트) 반응형
├── app.js              v1.2 Three.js 3D 씬·판정 엔진 + v2.0 해시 라우터·검색·요청 시트·공유 URL
├── data.js             배치 옵션 3종 · 가전 10종 · 마감 4색 · 카메라 3종 + 단지/9타입 데이터
├── fonts/              Noto Sans KR 서브셋 woff2 (사용 글자만, 각 ~67KB)
├── vendor/             three.module.js r169 · OrbitControls · RoomEnvironment (로컬 사본)
└── .nojekyll           GitHub Pages Jekyll 처리 비활성화
```

## 요청 버튼 · GA4 / Google Form 연결 방법

지금은 서버·설문이 연결되지 않았기 때문에 **가짜 ID·가짜 URL을 넣지 않았습니다.**
`요청`(타입 8개) · `식세기`/`세탁실`/`현관 반입` 핀 · `영통자이 센트럴파크` · `우리 단지 추가 요청` 을 누르면:

1. **요청 시트**가 열리고 `요청 기록하기` → `localStorage['zipspec.requests.v1']` 에 기록 (같은 요청 횟수 카운트 → 버튼이 `요청됨 N` 으로 바뀜)
2. `요청 내용 복사` → 클립보드로 요약 텍스트 복사 (단톡방·커뮤니티에 바로 붙여넣기)
3. 내부적으로 `dataLayer` 이벤트를 쌓습니다: `screen_view`, `request_submit`

### 실제 집계를 켜려면 `app.js` 상단의 `ZIPSEC_CONFIG` 값만 채우면 됩니다

```js
const ZIPSEC_CONFIG = {
  GA4_MEASUREMENT_ID: '',        // 예: 'G-ABC1234567' → gtag.js 자동 로드 + event 전송
  GOOGLE_FORM_URL: '',           // 예: 'https://docs.google.com/forms/d/e/1FAIpQL…/viewform'
  GOOGLE_FORM_ENTRY_TYPE: '',    // 사전채움 entry ID (요청 대상)  예: 'entry.1234567890'
  GOOGLE_FORM_ENTRY_MEMO: '',    // 사전채움 entry ID (한 줄 메모) 예: 'entry.9876543210'
};
```

- **GA4만**: `GA4_MEASUREMENT_ID`를 채우면 `trackEvent()`가 `gtag('event', …)`로 전송됩니다.
  - GA4에서 확인할 이벤트: `screen_view`(`screen_name`: home/complex/plan/kitchen), `request_submit`(`request_kind`: type/pin/complex/complex_add, `complex_id`, `unit_type`, `pin`)
- **Google Form까지**: `GOOGLE_FORM_URL`을 채우면 `요청 기록하기`가 기록과 함께 새 탭으로 사전채움된 설문을 엽니다.
  - 설문에 단답형 질문 2개(요청 대상 · 메모)를 만들고, 질문의 `entry.xxxx` ID를 `GOOGLE_FORM_ENTRY_*`에 넣으면 됩니다.
- 값이 비어 있으면 외부 요청·전송은 **전혀 일어나지 않습니다** (네트워크 0).

## v2.0 QA 수정 5건 요약

1. **84B 2D 도면 동선·핀 위치 정정** — 남향 4-Bay(아래: `침실3 · 침실2 · 거실 · 안방`), 북측 리어(위: `다용도실 · 주방 · 욕실1/복도 · 현관 · 드레스룸/욕실2`). 핀 4곳을 실제 위치에: `냉장고장 · 3D`(주방 북벽 냉장고장, 싱크대 옆), `식세기`(주방 싱크대·ㄱ자 조리대 옆), `세탁실`(다용도실), `현관 반입`(현관).
2. **실제 공고 데이터 vs 예시 분리 + 요청 버튼 처리** — ② 화면에 `면적·세대수: 청약홈 공고·보도 기준 (합 715세대)` / `치수·배치: 실측 전 · 예시` 를 별도 행으로 분리. `요청`은 시트 → localStorage 기록 + 클립보드 복사 + `dataLayer` 이벤트 스텁(가짜 GA4/Form ID 없음, 위 CONFIG만 채우면 연결).
3. **하단 탭바 제거** — ① 메인은 검색바 + 카드 + 요청 버튼만. 탭바 없음.
4. **④ 3D 상단 `← 2D 도면` 버튼** — 데스크톱·모바일 360px 모두 top-left, 브랜드·배지·공유 버튼과 겹침 0. 누르면 `#/plan/osan-hildesheim/84B`.
5. **실측 완료/실측 전 배지 분리** — `D-17 오산세교 힐데스하임` 카드에 `3D 1타입`(에메랄드) + `실측 전 · 예시 치수`(앰버) 배지 분리. D-day는 `2027-01-09` KST 자정 기준 동적 계산(오산세교 D-17 · 영통자이 `2027-01-16` D-24).

## v1.2 3D 기능 (그대로 유지)

| 기능 | 내용 |
|---|---|
| **배치 옵션 3종** | `키친핏 빌트인` · `홈바 + 수납장` · `기본 2칸` — 실시간 재구축 |
| **가전 검색·교체** | 대표 규격 10종 · 키워드·카테고리 칩 · 3D 레이캐스트 탭 |
| **패널 색상** | 새틴 베이지 · 미스트 화이트 · 그라파이트 · 클레이 민트 |
| **여유/돌출 판정** | 좌우·상단·깊이 mm 계산, ≥20mm 돌출 레드 밴드 + 바닥 치수선(`170mm`) |
| **문 열기** | 4도어 · 1도어(풀하이트 단일 도어) · 양문형 · 3도어 · 와인셀러, 84.8° 트윈·내부 선반·LED |
| **실측값 수정** | W·D·H ±10 스텝 + 뒷벽 콘센트(−20mm) |
| **공유** | 요약 + `#/kitchen/osan-hildesheim/84B?…` 복원 URL 클립보드 복사 |

## 참고

- 가전 스펙은 브랜드 사진·로고 없이 **수치 표기만** 사용한 대표 규격 예시입니다.
- 텍스처(타일·오크·대리석·글라스 셰인)는 Canvas 절차 생성이라 이미지 자산이 없습니다.
- 내부 QA 훅: `window.IPJUFIT` (`screen()`, `navigate()`, `applyRoute()`, `openRequest()`, `submitRequest()`, `loadRequests()`, `trackEvent()`, `ddayDays()`, `config`, 그리고 v1.2 3D 훅 전부)

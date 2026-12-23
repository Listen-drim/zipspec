/* ==========================================================================
   집스펙 (ZIPSPEC) — 주방 냉장고장 1벽면 3D 프로토타입 · 데이터 (2026-12)
   모든 치수는 "대표 규격 예시" 입니다. 사전점검 실측 전 임시값.
   ========================================================================== */
window.IPJUFIT_DATA = {
  site: {
    complex: '오산세교 힐데스하임 84B',
    room: '주방 냉장고장',
    honesty: '예시 치수 · 사전점검 실측 전',
  },

  /* 패널 색상 (냉장고 도어 마감) */
  finishes: [
    { id: 'satin',    name: '새틴 베이지',   hex: '#CDBEAA' },
    { id: 'mist',     name: '미스트 화이트', hex: '#E4E0D7' },
    { id: 'graphite', name: '그라파이트',   hex: '#47484C' },
    { id: 'mint',     name: '클레이 민트',   hex: '#ADC5B5' },
  ],

  /* 3가지 벽면 배치 옵션
     - frontZ: 캐비닛 도어 앞면까지의 기본 깊이(mm)
     - bays  : 가전이 들어가는 칸(개구부)의 예시 실측값 (w 가로 · d 깊이 · h 높이) */
  layouts: [
    {
      id: 'kitchenfit',
      name: '키친핏 빌트인',
      sub: '4도어+김냉',
      desc: '왼쪽 팬트리 · 빌트인 4도어 · 김치냉장고 · 오른쪽 더블 팬트리',
      frontZ: 720,
      bays: [
        { id: 'b1', label: '칸 1', w: 960, d: 720, h: 1900, productId: 'sam-kf4d' },
        { id: 'b2', label: '칸 2', w: 660, d: 720, h: 1900, productId: 'sam-kimchi' },
      ],
    },
    {
      id: 'homebar',
      name: '홈바 + 수납장',
      sub: '오크 홈바+4도어',
      desc: '왼쪽 팬트리 · 오크 홈바 니치 · 4도어 냉장고 · 슬림 팬트리',
      frontZ: 720,
      bays: [
        { id: 'b1', label: '칸 1', w: 960, d: 720, h: 1900, productId: 'sam-kf4d' },
      ],
    },
    {
      id: 'basic',
      name: '기본 2칸',
      sub: '840·프리스탠딩',
      desc: '깊이 840mm 2칸 + 넓은 상부장 — 프리스탠딩 4도어도 쏙',
      frontZ: 840,
      bays: [
        { id: 'b1', label: '칸 1', w: 1200, d: 840, h: 1900, productId: 'sam-free4d' },
        { id: 'b2', label: '칸 2', w: 1200, d: 840, h: 1900, productId: 'lg-kimchi' },
      ],
    },
  ],

  /* 가전 10종 — 대표 규격 예시 (브랜드 사진/로고 없음, 스펙 표기만) */
  products: [
    {
      id: 'sam-kf4d', brand: '삼성', name: '비스포크 키친핏 4도어',
      w: 912, d: 678, h: 1853, kind: 'f4', doors: 4, surface: 'glass', finish: 'satin',
      cats: ['4도어'], keywords: ['삼성', '비스포크', '키친핏', '빌트인', '4도어', '쿼드'],
      note: '빌트인 · 720mm 장 적합', protrude: false,
    },
    {
      id: 'lg-fitmax', brand: 'LG', name: '오브제 Fit&Max 4도어',
      w: 914, d: 690, h: 1860, kind: 'f4', doors: 4, surface: 'glass', finish: 'mist',
      cats: ['4도어'], keywords: ['LG', '오브제', '핏맥스', 'Fit&Max', '빌트인', '4도어'],
      note: '빌트인 · 720mm 장 적합', protrude: false,
    },
    {
      id: 'sam-free4d', brand: '삼성', name: '프리스탠딩 4도어',
      w: 912, d: 840, h: 1853, kind: 'f4', doors: 4, surface: 'metal', finish: 'graphite',
      cats: ['4도어', 'protrude'], keywords: ['삼성', '프리스탠딩', '4도어', '메탈', '돌출'],
      note: '깊이 840 · 720mm 칸에서 돌출', protrude: true,
    },
    {
      id: 'lg-free4d', brand: 'LG', name: '프리스탠딩 4도어',
      w: 914, d: 890, h: 1860, kind: 'f4', doors: 4, surface: 'glass', finish: 'graphite',
      cats: ['4도어', 'protrude'], keywords: ['LG', '프리스탠딩', '4도어', '돌출', '대용량'],
      note: '깊이 890 · 720mm 칸에서 크게 돌출', protrude: true,
    },
    {
      id: 'sam-kimchi', brand: '삼성', name: '키친핏 1도어 김치냉장고',
      w: 595, d: 678, h: 1853, kind: 'f1', doors: 1, surface: 'glass', finish: 'satin',
      cats: ['1도어/김냉'], keywords: ['삼성', '키친핏', '김치', '김냉', '1도어', '빌트인'],
      note: '빌트인 · 1도어 김치', protrude: false,
    },
    {
      id: 'lg-kimchi', brand: 'LG', name: '오브제 1도어 김치/냉동',
      w: 595, d: 688, h: 1860, kind: 'f1', doors: 1, surface: 'glass', finish: 'mint',
      cats: ['1도어/김냉'], keywords: ['LG', '오브제', '김치', '김냉', '냉동', '1도어'],
      note: '1도어 김치 / 냉동 겸용', protrude: false,
    },
    {
      id: 'side', brand: '', name: '양문형 대용량 냉장고',
      w: 912, d: 745, h: 1780, kind: 'side', doors: 2, surface: 'metal', finish: 'mist',
      cats: ['기타', 'protrude'], keywords: ['양문형', '대용량', '냉장고', '돌출'],
      note: '깊이 745 · 720mm 칸에서 살짝 돌출', protrude: true,
    },
    {
      id: 'sam-3door', brand: '삼성', name: '키친핏 3도어 냉장고',
      w: 912, d: 678, h: 1853, kind: 'f3', doors: 3, surface: 'glass', finish: 'satin',
      cats: ['기타'], keywords: ['삼성', '키친핏', '3도어', '빌트인'],
      note: '빌트인 · 3도어', protrude: false,
    },
    {
      id: 'wine', brand: '', name: '슬림 1도어 와인셀러',
      w: 595, d: 655, h: 1853, kind: 'wine', doors: 1, surface: 'glass', finish: 'graphite',
      cats: ['기타'], keywords: ['와인', '와인셀러', '슬림', '1도어', '셀러'],
      note: '틴티드 글라스 · 슬림', protrude: false,
    },
    {
      id: 'empty', brand: '', name: '수납/빈 공간',
      w: 0, d: 0, h: 0, kind: 'empty', doors: 0, surface: 'none', finish: 'satin',
      cats: ['기타'], keywords: ['빈', '비우기', '수납', '없음', '제거'],
      note: '가전 없이 칸을 비웁니다', protrude: false,
    },
  ],

  /* 가전 검색 카테고리 칩 */
  searchCats: [
    { id: 'all',      name: '전체' },
    { id: '4도어',     name: '4도어' },
    { id: '1도어/김냉', name: '1도어/김냉' },
    { id: '기타',      name: '기타' },
    { id: 'protrude', name: '돌출 주의' },
  ],

  /* 카메라 프리셋 */
  cameras: [
    { id: 'front', name: '정면' },
    { id: 'diag',  name: '대각선' },
    { id: 'side',  name: '측면(돌출)' },
  ],

  /* ==========================================================================
     v2.0 · 단지 / 타입 데이터
     - 면적·세대수·사전점검 일정: 청약홈 공고·보도 기준 (실데이터)
     - 치수·배치: 사전점검 실측 전 · 예시
     ========================================================================== */
  dataNote: {
    official: '면적·세대수: 청약홈 공고·보도 기준 (합 715세대)',
    example: '치수·배치: 실측 전 · 예시',
  },

  complexes: [
    {
      id: 'osan-hildesheim',
      name: '오산세교 힐데스하임',
      shortName: '오산세교 힐데스하임',
      region: '오산 · 세교2지구 A20BL',
      keywords: ['오산', '오산세교', '세교', '세교2지구', 'a20bl', 'a20', '힐데스하임', '벌음동', '원건설'],
      households: 715,
      blocks: 9,
      precheckStart: '2027-01-09',
      precheckEnd: '2027-01-11',
      precheckLabel: '2027-01-09~11',
      status: 'live',
      badges: [
        { text: '3D 1타입', kind: 'emerald' },
        { text: '실측 전 · 예시 치수', kind: 'warn' },
      ],
      types: [
        { code: '69A', area: 69.71, households: 136 },
        { code: '69B', area: 69.89, households: 15 },
        { code: '69C', area: 69.73, households: 25 },
        { code: '69D', area: 69.76, households: 25 },
        { code: '72',  area: 72.97, households: 22 },
        { code: '84A', area: 84.96, households: 50 },
        { code: '84B', area: 84.91, households: 221, has3d: true, tag: '가장 많은 타입', note: '4-Bay 판상형 · 견본주택 대표 타입' },
        { code: '84C', area: 84.96, households: 100 },
        { code: '84D', area: 84.89, households: 121 },
      ],
    },
    {
      id: 'yeongtong-xi',
      name: '영통자이 센트럴파크',
      shortName: '영통자이 센트럴파크',
      region: '수원 · 영통구',
      keywords: ['영통', '영통자이', '센트럴파크', '자이', '수원'],
      households: 580,
      blocks: null,
      precheckStart: '2027-01-16',
      precheckEnd: '2027-01-17',
      precheckLabel: '2027-01-16~17',
      status: 'soon',
      badges: [
        { text: '준비 중 · 요청', kind: 'soon' },
      ],
      types: [],
    },
  ],
};

/* ==========================================================================
   집스펙 (ZIPSPEC) — 주방 냉장고장 1벽면 3D 프로토타입 · 데이터 (2026-12)
   - 가전 치수(official): LG전자 공식 제품 스펙·설치가이드 기준 (2026-12 확인)
   - 알코브 치수: 오산세교 힐데스하임 A20BL 본청약 입주자모집공고 + LG 공식 설치 기준,
     사전점검(2027-01-09~11) 실측 전 설계 기준치
   - 그 외 대표 규격(비-official) 항목은 기존처럼 "대표 규격 예시"
   ========================================================================== */
window.IPJUFIT_DATA = {
  site: {
    complex: '오산세교 힐데스하임 84B',
    room: '주방 냉장고장',
    ceiling: 2300,                 // 공고문 공식 천장고(mm) — 1층·기준층 동일 2,300
    honesty: '실측 전 · 공식 기준',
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
     - bays  : 가전이 들어가는 칸(개구부) w 가로 · d 깊이 · h 높이 (mm)
     - v3.0: 3개 옵션 모두 같은 벽면 알코브 총 폭 1,646mm를 공유한다 (옵션 전환에도 총 폭·복도 시작 고정).
         · 키친핏 빌트인 = 칸 1 947 + 칸 2 699
         · 기본 2칸 = 같은 947 / 699 분할, 깊이만 840
         · 홈바 + 수납장 = 오크 홈바 니치 660 + 냉장고 칸 986 (= 1,646 − 660)
     - kitchenfit(기본 옵션 · 4도어/3도어형) 기본값은 LG 공식 설치 기준:
         · 칸 1: LG 빌트인 4도어 BC4S1AA1(914) + 본체 측면 16.5×2 = 947
         · 칸 2: LG 빌트인 3도어 김치 BC3K1AA1(666) + 본체 측면 16.5×2 = 699
         · 깊이 720 (공식 최소 700 · 720 설계 권장) / 높이 1,880 (제품 1,860 + 상단 20) */
  layouts: [
    {
      id: 'kitchenfit',
      name: '키친핏 빌트인',
      sub: 'LG 4도어+김냉',
      desc: '2칸 알코브 · LG 빌트인 4도어 BC4S1AA1 · 빌트인 3도어 김치 BC3K1AA1',
      frontZ: 720,
      bays: [
        { id: 'b1', label: '칸 1', w: 947, d: 720, h: 1880, productId: 'lg-bc4s1' },
        { id: 'b2', label: '칸 2', w: 699, d: 720, h: 1880, productId: 'lg-bc3k1' },
      ],
    },
    {
      id: 'homebar',
      name: '홈바 + 수납장',
      sub: '오크 홈바+4도어',
      desc: '같은 1,646mm 알코브 안 · 오크 홈바 니치 660 + 4도어 냉장고 칸 986',
      frontZ: 720,
      bays: [
        { id: 'b1', label: '칸 1', w: 986, d: 720, h: 1900, productId: 'sam-kf4d' },
      ],
    },
    {
      id: 'basic',
      name: '기본 2칸',
      sub: '840·프리스탠딩',
      desc: '같은 1,646mm 알코브 · 깊이 840mm 기본 2칸 — 프리스탠딩 4도어도 쏙',
      frontZ: 840,
      bays: [
        { id: 'b1', label: '칸 1', w: 947, d: 840, h: 1900, productId: 'sam-free4d' },
        { id: 'b2', label: '칸 2', w: 699, d: 840, h: 1900, productId: 'lg-kimchi' },
      ],
    },
  ],

  /* 가전 — 상단 5종은 공고문 옵션 모델(LG)의 공식 치수, 나머지는 대표 규격 예시 (사진/로고 없음, 스펙 표기만)
     - official: true → 화면에 `공식` 표기 · 출처는 README v2.8 표 참조 */
  products: [
    {
      id: 'lg-bc4s1', brand: 'LG', name: '빌트인 4도어 BC4S1AA1',
      w: 914, d: 698, h: 1860, kind: 'f4', doors: 4, surface: 'glass', finish: 'mist', official: true,
      cats: ['4도어'], keywords: ['LG', '오브제컬렉션', '빌트인', 'BC4S1AA1', '613L', '4도어', '공고', '공식'],
      note: 'LG 공식 스펙 · 613L · 상냉장/하냉동', protrude: false,
    },
    {
      id: 'lg-bc3k1', brand: 'LG', name: '빌트인 3도어 김치 BC3K1AA1',
      w: 666, d: 685, h: 1860, kind: 'f3', doors: 3, surface: 'glass', finish: 'mist', official: true,
      cats: ['1도어/김냉'], keywords: ['LG', '오브제컬렉션', '빌트인', '김치', '김냉', '3도어', 'BC3K1AA1', '323L', '공고', '공식'],
      note: 'LG 공식 스펙 · 323L · 김치 3도어', protrude: false,
    },
    {
      id: 'lg-bc1l2', brand: 'LG', name: '컨버터블 냉장 1도어 BC1L2AA',
      w: 595, d: 670, h: 1860, kind: 'f1', doors: 1, surface: 'glass', finish: 'mist', official: true,
      cats: ['컨버터블'], keywords: ['LG', '오브제컬렉션', '컨버터블', '냉장', '1도어', 'BC1L2AA', '386L', '공고', '공식'],
      note: 'LG 공식 스펙 · 냉장 전용 386L', protrude: false,
    },
    {
      id: 'lg-bc1f2', brand: 'LG', name: '컨버터블 냉동 1도어 BC1F2AA',
      w: 595, d: 670, h: 1860, kind: 'f1', doors: 1, surface: 'glass', finish: 'mist', official: true,
      cats: ['컨버터블'], keywords: ['LG', '오브제컬렉션', '컨버터블', '냉동', '1도어', 'BC1F2AA', '321L', '공고', '공식'],
      note: 'LG 공식 스펙 · 냉동 전용 321L', protrude: false,
    },
    {
      id: 'lg-bc1k2', brand: 'LG', name: '컨버터블 김치 1도어 BC1K2AAC',
      w: 595, d: 670, h: 1860, kind: 'f1', doors: 1, surface: 'glass', finish: 'mist', official: true,
      cats: ['컨버터블'], keywords: ['LG', '오브제컬렉션', '컨버터블', '김치', '김냉', '1도어', 'BC1K2AAC', '324L', '공고', '공식'],
      note: 'LG 공식 스펙 · 김치 전용 324L', protrude: false,
    },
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
    { id: '컨버터블',  name: '컨버터블' },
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
     - 치수·배치: 사전점검 실측 전 · 공식 기준(LG 공식 스펙·설치가이드)
     ========================================================================== */
  dataNote: {
    official: '면적·세대수: 청약홈 공고·보도 기준 (합 715세대)',
    example: '치수·배치: 실측 전 · 공식 기준',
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
        { text: '실측 전 · 공식 기준', kind: 'warn' },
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
      address: '경기도 수원시 영통구 영통동 961-11',
      mgmtNo: '2024000012',
      keywords: ['영통', '영통자이', '센트럴파크', '자이', '수원', '영통동', '961-11', '2024000012'],
      households: 580,
      blocks: null,
      precheckStart: '2027-01-16',
      precheckEnd: '2027-01-17',
      precheckLabel: '2027-01-16~17',
      moveIn: '2027-03 예정',
      status: 'live',
      honesty: '실측 전 · 예시 치수',
      badges: [
        { text: '4타입 2D · 84A 3D', kind: 'emerald' },
        { text: '실측 전 · 예시 치수', kind: 'warn' },
      ],
      types: [
        { code: '84A', area: 84.92, supply: 109.51, households: 291, general: 159, special: 132, hasPlan: true, has3d: true, tag: '가장 많은 타입', note: '남향 4-Bay 판상형 · 알파룸' },
        { code: '84B', area: 84.93, supply: 109.64, households: 103, general: 46,  special: 57,  hasPlan: true, has3d: false, note: '4-Bay + 베타룸' },
        { code: '84C', area: 85.00, supply: 110.28, households: 107, general: 48,  special: 59,  hasPlan: true, has3d: false, note: '4-Bay 좌우 반전형' },
        { code: '84D', area: 84.98, supply: 109.81, households: 79,  general: 37,  special: 42,  hasPlan: true, has3d: false, note: '타워형 4-Bay' },
      ],
    },
  ],

  /* 거실 제품 — TV·소파 (냉장고 products와 같은 구조: w×d×h mm, official=공식/판매 스펙 확인)
     TV 치수는 스탠드 제외 본체 기준, 소파는 외경 기준. 2026-12 웹 스펙 확인. */
  livingCats: [
    { id: 'all', name: '전체' },
    { id: 'tv', name: 'TV' },
    { id: 'sofa', name: '소파' },
  ],
  livingProducts: [
    { id: 'lg-oled65c6', style: 'lg-oled', ref: 'https://cleanrental.co.kr/rental/goods/2365/LG-%EC%98%AC%EB%A0%88%EB%93%9C-evo-AI-%28%EC%8A%A4%ED%83%A0%EB%93%9C%ED%98%95%29',  kind: 'tv', brand: 'LG', name: '올레드 evo OLED65C6SNA', inch: 65, w: 1441, d: 45, h: 826, official: true,
      cats: ['tv'], keywords: ['LG', '올레드', 'OLED', '65인치', '65'], note: 'OLED evo · 스탠드 제외' },
    { id: 'sam-qn65', kind: 'tv', brand: '삼성', name: 'Neo QLED 65인치', inch: 65, w: 1446, d: 26, h: 829, official: true,
      cats: ['tv'], keywords: ['삼성', '네오QLED', 'Neo', 'QLED', '65인치', '65'], note: 'Neo QLED · 스탠드 제외' },
    { id: 'sam-qn75', style: 'samsung-neo', ref: 'https://price.enuri.com/catalog/147007198',  kind: 'tv', brand: '삼성', name: 'Neo QLED KQ75QNH80AFXKR', inch: 75, w: 1667, d: 52, h: 958, official: true,
      cats: ['tv'], keywords: ['삼성', '네오QLED', 'Neo', 'QLED', '75인치', '75', 'KQ75QNH80'], note: 'Neo QLED · 스탠드 제외' },
    { id: 'lg-oled77', kind: 'tv', brand: 'LG', name: '올레드 evo 77인치', inch: 77, w: 1712, d: 48, h: 982, official: false,
      cats: ['tv'], keywords: ['LG', '올레드', 'OLED', '77인치', '77'], note: 'OLED evo · 대표 규격 예시' },
    { id: 'sam-qn85', kind: 'tv', brand: '삼성', name: 'Neo QLED 85인치', inch: 85, w: 1892, d: 27, h: 1082, official: true,
      cats: ['tv'], keywords: ['삼성', '네오QLED', 'Neo', 'QLED', '85인치', '85'], note: 'Neo QLED · 스탠드 제외' },
    { id: 'lg-qned86', kind: 'tv', kindLabel: 'TV', brand: 'LG', name: 'QNED 86인치', inch: 86, w: 1927, d: 44, h: 1104, official: false,
      cats: ['tv'], keywords: ['LG', 'QNED', '86인치', '86'], note: 'QNED · 대표 규격 예시' },
    { id: 'jakomo-dears4', style: 'dears', ref: 'https://www.jakomo.co.kr/goods/goods_list.php?page=52&cateCd=009',  kind: 'sofa', brand: '자코모', name: '디얼스 데이위브 패브릭 4인용', seats: 4, w: 2900, d: 1000, h: 900, official: true,
      cats: ['sofa'], keywords: ['자코모', '디얼스', '패브릭', '4인', '4인용'], note: '패브릭 · 좌방석 깊이 600' },
    { id: 'jakomo-beya4', style: 'beya', ref: 'https://www.jakomo.co.kr/goods/goods_view.php?goodsNo=1000971903',  kind: 'sofa', brand: '자코모', name: '베야 젠위브 패브릭 4인용', seats: 4, w: 2920, d: 970, h: 880, official: true,
      cats: ['sofa'], keywords: ['자코모', '베야', '젠위브', '패브릭', '4인', '4인용'], note: '패브릭 · 좌방석 깊이 630' },
    { id: 'jakomo-eloa4', style: 'eloa', ref: 'https://www.enuri.com/detail.jsp?modelno=102607862',  kind: 'sofa', brand: '자코모', name: '엘로아 포위브 패브릭 4인용', seats: 4, w: 2850, d: 1010, h: 880, official: true,
      cats: ['sofa'], keywords: ['자코모', '엘로아', '포위브', '패브릭', '4인', '4인용'], note: '기능성 패브릭' },
    { id: 'hanssem-goose4', kind: 'sofa', brand: '한샘', name: '데일리 구스 모듈 패브릭 4인용', seats: 4, w: 2900, d: 1040, h: 850, official: false,
      cats: ['sofa'], keywords: ['한샘', '데일리', '구스', '모듈', '패브릭', '4인', '4인용'], note: '모듈형 · 대표 규격 예시' },
    { id: 'jakomo-couch4', kind: 'sofa', brand: '자코모', name: '시그니처 하이 코너카우치형 4인용', seats: 4, w: 3015, d: 1000, h: 980, chaise: 1950, official: true,
      cats: ['sofa'], keywords: ['자코모', '시그니처', '카우치', '코너', '패브릭', '4인'], note: '코너카우치 · 카우치 깊이 1,950' },
    { id: 'sofa-3rep', kind: 'sofa', brand: '', name: '3인 패브릭 소파 (대표 규격)', seats: 3, w: 2200, d: 950, h: 860, official: false,
      cats: ['sofa'], keywords: ['3인', '3인용', '패브릭'], note: '대표 규격 예시' },
  ],
};

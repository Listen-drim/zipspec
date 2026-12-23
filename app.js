/* =========================================================================
   집스펙 (ZIPSPEC) — 주방 냉장고장 1벽면 3D 프로토타입 (Three.js r169, 로컬 vendor)
   ========================================================================= */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const D = window.IPJUFIT_DATA;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const MM = 0.001;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const PRODUCTS = Object.fromEntries(D.products.map((p) => [p.id, p]));
const FINISH = Object.fromEntries(D.finishes.map((f) => [f.id, f]));
const LAYOUT = Object.fromEntries(D.layouts.map((l) => [l.id, l]));
const isMobileMQ = window.matchMedia('(max-width: 920px)');

/* ─────────────── STATE ─────────────── */
const state = {
  layoutId: 'kitchenfit',
  activeBay: 0,
  doorsOpen: false,
  preset: 'front',
  searchCat: 'all',
  searchQ: '',
};

/* v3.0 — 벽면(알코브) 고정 기준 폭 · 선택 제품/색상 공유
   실제 아파트 콘크리트 벽면은 옵션을 바꿔도 총 폭이 늘어나지 않는다.
   키친핏 빌트인 기준 총 폭(칸 1 947 + 칸 2 699 = 1,646mm)을 3개 옵션이 그대로 공유한다.
     · 키친핏 빌트인 / 기본 2칸 : 칸 1 = alcoveW[0], 칸 2 = alcoveW[1]
     · 홈바 + 수납장 : 오크 홈바 니치 660 고정 + 냉장고 칸 = 총 폭 − 660 (= 986)
   '실측값 수정'으로 가로 폭을 바꾸면 이 전역 기준(alcoveW)이 모든 옵션에 함께 반영된다. */
const ALCOVE_BASE_W = [LAYOUT.kitchenfit.bays[0].w, LAYOUT.kitchenfit.bays[1].w]; // [947, 699]
const alcoveW = [ALCOVE_BASE_W[0], ALCOVE_BASE_W[1]];
const alcoveTotalMm = () => alcoveW[0] + alcoveW[1];

/* 레이아웃별 상태 — 깊이·높이·콘센트 편집값만 레이아웃별로 유지 */
const bayState = {};
for (const l of D.layouts) {
  bayState[l.id] = l.bays.map((b) => {
    const p = PRODUCTS[b.productId] || PRODUCTS.empty;
    return { w: b.w, d: b.d, h: b.h, outlet: false, productId: b.productId, finish: p.finish || 'satin' };
  });
}

/* v3.0 — 선택 제품·패널 색상(칸 1·칸 2)은 옵션 전환에도 유지되는 전역 선택 */
const sel = [null, null];
function initSelectionFromLayout(id) {
  LAYOUT[id].bays.forEach((b, i) => {
    const p = PRODUCTS[b.productId] || PRODUCTS.empty;
    sel[i] = { productId: b.productId, finish: p.finish || 'satin' };
  });
}
initSelectionFromLayout('kitchenfit');

const layoutDef = () => LAYOUT[state.layoutId];
/* 칸 폭은 전역 알코브 기준에서 매번 계산, 제품·색상은 전역 선택(sel)을 그대로 반영 */
function bayWidthMm(id, i) {
  return id === 'homebar' ? alcoveTotalMm() - Math.round(HOMEBAR_W * 1000) : alcoveW[i];
}
function bays() {
  const arr = bayState[state.layoutId];
  arr.forEach((b, i) => {
    b.w = bayWidthMm(state.layoutId, i);
    const s = sel[i];
    if (s) { b.productId = s.productId; b.finish = s.finish; }
  });
  return arr;
}
const activeBayState = () => bays()[state.activeBay];
const activeProduct = () => PRODUCTS[activeBayState().productId] || PRODUCTS.empty;
const bayLabel = (i) => layoutDef().bays[i].label;
const LIMITS = { w: [450, 1400], d: [480, 1100], h: [1300, 2300] };

/* v2.4 · 실제 84B 도면 배치 (북측 주방 벽 + 동측 냉장고장 + 다용도실 문 + 오른쪽 열린 복도)
   - COOK_D  : 북측(왼쪽) 주방 조리대 깊이 — 벽 코너에서 다용도실 문 개구부가 시작되는 지점
   - DOOR_W  : 다용도실(유틸리티) 출입문 개구부 폭 (풀하이트)
   - PANEL_W : 문틀과 냉장고장 사이 평벽(타우프 그레이지) 패널 폭
   - CORRIDOR_W      : 냉장고장 오른쪽(남측)에 열린 복도 폭 — 실제 2D 도면처럼 벽이 알코브 우측 끝선에서
                       직각으로 꺾여 끝나고, 그 오른쪽은 욕실1·침실2·침실3·현관으로 이어지는 열린 복도다
   - CORRIDOR_LEN    : 복도가 동쪽(현관 방향, -z)으로 깊게 이어지는 길이
   - CORRIDOR_WALL_T : 복도 북측 벽(욕실1 벽) 마감 엣지 두께
   v2.3: 문틀·평벽 패널·냉장고장 상부장·칸 개구부의 앞면이 모두 z = frontZ 한 평면에 정렬되고,
         냉장고장 알코브(칸 1·칸 2)만 frontZ 뒤로 D만큼 패여 들어간다.
   v2.4: 냉장고장 오른쪽 닫힌 평벽(v2.3 RIGHT_W 900mm)과 가짜 창 개구부를 제거하고,
         알코브 우측 끝선에서 직각으로 동쪽(-z)으로 꺾이는 복도 북측 벽 + 열린 복도로 재구성한다. */
const COOK_D = 0.60, DOOR_W = 0.86, PANEL_W = 0.40;
const CORRIDOR_W = 1.20;        // 열린 복도 폭 (실제 도면 비례 ≈1.1m)
const CORRIDOR_LEN = 4.40;      // 복도 깊이 (현관 방향)
const CORRIDOR_WALL_T = 0.12;   // 복도 북측 벽 마감 엣지 두께 (120mm)
const COOK_LEN = 3.0;      // 북측 조리대 길이 (동측 벽면 z = frontZ 에서 남쪽으로)
const WALL_T = 0.05;       // 동측 평벽 패널 두께 (앞면은 항상 z = frontZ)
const HOMEBAR_W = 0.66;    // '홈바 + 수납장' 배치의 오크 홈바 니치 폭 — 칸 2(660) 자리

/* 냉장고장 알코브(개구부) 폭 — v3.0: 옵션과 무관한 벽면 고정 총 폭(기본 1,646mm) 하나만 사용
   (홈바 옵션도 660 니치 + (총 폭 − 660) 냉장고 칸 = 같은 총 폭) */
function recessWidthMm() {
  return alcoveTotalMm();
}
function layoutWidthMm() { return recessWidthMm() + Math.round(CORRIDOR_W * 1000); }
/* 3D 씬 전체 폭 = 조리대 깊이(코너 구간) + 다용도실 문 + 평벽 패널 + 냉장고장 알코브 + 열린 복도 폭 */
function roomWidthMm() { return Math.round((COOK_D + DOOR_W + PANEL_W) * 1000) + layoutWidthMm(); }
function wallStartX(W) { return -W / 2 + COOK_D + DOOR_W + PANEL_W; }

/* ─────────────── CLEARANCE ENGINE ─────────────── */
function clearance(bay, product) {
  const effD = bay.d - (bay.outlet ? 20 : 0);
  if (!product || product.kind === 'empty') {
    return { level: 'empty', badge: '비어 있음', short: '비어 있음', sideTotal: null, sideEach: null, top: null, depth: null, effD, reason: '' };
  }
  const sideTotal = bay.w - product.w;
  const sideEach = Math.floor(sideTotal / 2);
  const top = bay.h - product.h;
  const depth = effD - product.d;
  let level = 'ok', badge = '', short = '', reason = '';
  if (sideTotal < 0 || top < 0) {
    level = 'fail';
    if (sideTotal < 0 && top < 0) reason = `가로 ${-sideTotal}mm · 높이 ${-top}mm 초과`;
    else if (sideTotal < 0) reason = `가로 ${-sideTotal}mm 초과`;
    else reason = `높이 ${-top}mm 초과`;
    badge = '설치 불가 · 치수 초과';
    short = '치수 초과';
  } else if (depth <= -20) {
    level = 'danger';
    badge = `−${-depth}mm 돌출`;
    short = badge;
    reason = `깊이 ${-depth}mm 돌출`;
  } else if (depth < 0) {
    level = 'warn';
    badge = `돌출 ${-depth}mm`;
    short = `−${-depth}mm 돌출`;
    reason = `깊이 ${-depth}mm 돌출`;
  } else if (sideEach < 10 || top < 10) {
    level = 'warn';
    badge = sideEach < 10 ? '측면 간격 부족' : '상단 간격 부족';
    short = sideEach < 10 ? '측면 부족' : '상단 부족';
    reason = badge;
  } else {
    level = 'ok';
    badge = depth === 0 ? '딱 맞음 · 0mm' : `여유 +${depth}mm`;
    short = depth === 0 ? '딱 맞음' : `+${depth}mm`;
  }
  return { level, badge, short, sideTotal, sideEach, top, depth, effD, reason };
}

/* ─────────────── RENDERER / SCENE / CAMERA ─────────────── */
const stage = $('#stage');
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#EAE6DF');

const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 80);
camera.position.set(0, 1.5, 5.6);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.09;
controls.rotateSpeed = 0.62;
controls.zoomSpeed = 0.8;
controls.enablePan = false;
controls.minDistance = 1.7;
controls.maxDistance = 7.2;
controls.minPolarAngle = 1.39;
controls.maxPolarAngle = 1.525;
controls.minAzimuthAngle = -0.85;
controls.maxAzimuthAngle = 1.35;
controls.target.set(0, 1.2, 0.4);

/* environment reflections */
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new RoomEnvironment();
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  scene.environmentIntensity = 0.38;
  pmrem.dispose();
}

/* static lights */
const hemi = new THREE.HemisphereLight('#FFF4E4', '#B4A998', 0.42);
scene.add(hemi);

const keyLight = new THREE.DirectionalLight('#FFEBD5', 1.80);
keyLight.position.set(4.6, 3.3, 4.2);
keyLight.target.position.set(0.0, 1.0, 0.45);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.left = -4.8;
keyLight.shadow.camera.right = 4.8;
keyLight.shadow.camera.top = 4.0;
keyLight.shadow.camera.bottom = -1.6;
keyLight.shadow.camera.near = 0.5;
keyLight.shadow.camera.far = 16;
keyLight.shadow.bias = -0.0006;
keyLight.shadow.normalBias = 0.03;
scene.add(keyLight, keyLight.target);

const fillLight = new THREE.DirectionalLight('#F4F1EA', 0.34);
fillLight.position.set(-4.0, 2.4, 5.5);
scene.add(fillLight);

/* ─────────────── PROCEDURAL TEXTURES ─────────────── */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

const tex = {};
function initTextures() {
  /* 바닥 (v2.2): 강마루 — 따뜻한 라이트 베이지/페일 오크 플랭크 (1.2m × 1.2m 타일, 200mm 폭 6줄) */
  tex.floor = canvasTexture(1024, 1024, (g) => {
    const r = rng(11);
    g.fillStyle = '#CDBD9E'; g.fillRect(0, 0, 1024, 1024);
    const ROWS = 6, RH = 1024 / ROWS;
    for (let row = 0; row < ROWS; row++) {
      const y0 = row * RH;
      const joint = Math.floor(r() * 1024);
      const tone = r();
      const rr = Math.round(202 + tone * 15 + (r() - 0.5) * 9);
      const gg = Math.round(186 + tone * 15 + (r() - 0.5) * 8);
      const bb = Math.round(156 + tone * 17 + (r() - 0.5) * 8);
      g.fillStyle = `rgb(${rr},${gg},${bb})`;
      g.fillRect(0, y0, 1024, RH);
      const grd = g.createLinearGradient(0, y0, 0, y0 + RH);
      grd.addColorStop(0, 'rgba(96,78,54,.06)');
      grd.addColorStop(0.28, 'rgba(255,246,228,.06)');
      grd.addColorStop(0.74, 'rgba(255,246,228,.03)');
      grd.addColorStop(1, 'rgba(96,78,54,.08)');
      g.fillStyle = grd; g.fillRect(0, y0, 1024, RH);
      // 결: 플랭크 길이 방향(캔버스 x)으로 길게 흐르는 부드러운 나뭇결
      for (let k = 0; k < 44; k++) {
        const y = y0 + 6 + r() * (RH - 12);
        const dark = r() < 0.55;
        g.strokeStyle = dark ? `rgba(126,102,72,${0.035 + r() * 0.07})` : `rgba(250,240,220,${0.05 + r() * 0.085})`;
        g.lineWidth = 0.7 + r() * 2.0;
        const amp = 0.6 + r() * 2.0, fq = 0.004 + r() * 0.012, ph = r() * 6.28;
        g.beginPath();
        for (let x = 0; x <= 1024; x += 24) {
          const yy = y + Math.sin(x * fq + ph) * amp;
          if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy);
        }
        g.stroke();
      }
      for (let k = 0; k < 3; k++) {
        const cx2 = r() * 1024, cy2 = y0 + RH * (0.2 + r() * 0.6), rad = 60 + r() * 120;
        const gg2 = g.createRadialGradient(cx2, cy2, 0, cx2, cy2, rad);
        gg2.addColorStop(0, r() < 0.5 ? 'rgba(255,246,226,.07)' : 'rgba(120,98,70,.05)');
        gg2.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gg2; g.beginPath(); g.arc(cx2, cy2, rad, 0, 6.2832); g.fill();
      }
      // 플랭크 이음줄 + 어긋난 끝 이음
      g.strokeStyle = 'rgba(104,84,58,.42)'; g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(0, y0 + 1); g.lineTo(1024, y0 + 1); g.stroke();
      g.strokeStyle = 'rgba(104,84,58,.32)'; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(joint, y0); g.lineTo(joint, y0 + RH); g.stroke();
      g.strokeStyle = 'rgba(255,246,228,.18)'; g.lineWidth = 1.0;
      g.beginPath(); g.moveTo(0, y0 + 3); g.lineTo(1024, y0 + 3); g.stroke();
    }
  });
  tex.floor.repeat.set(22 / 1.2, 22 / 1.2);

  /* 오크 우드 (홈바 니치) */
  tex.oak = canvasTexture(512, 512, (g) => {
    const r = rng(23);
    g.fillStyle = '#8E6E4C'; g.fillRect(0, 0, 512, 512);
    const grd = g.createLinearGradient(0, 0, 0, 512);
    grd.addColorStop(0, 'rgba(70,44,18,.14)'); grd.addColorStop(0.5, 'rgba(255,222,176,.08)'); grd.addColorStop(1, 'rgba(66,42,16,.16)');
    g.fillStyle = grd; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 300; i++) {
      const y = r() * 512, lw = 0.6 + r() * 2.6;
      const dark = r() < 0.62;
      g.strokeStyle = dark ? `rgba(72,46,20,${0.05 + r() * 0.11})` : `rgba(226,188,140,${0.05 + r() * 0.10})`;
      g.lineWidth = lw;
      const amp = 1.5 + r() * 5, ph = r() * 6.28, fq = 0.006 + r() * 0.016;
      g.beginPath();
      for (let x = 0; x <= 512; x += 16) {
        const yy = y + Math.sin(x * fq + ph) * amp;
        if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy);
      }
      g.stroke();
    }
    for (let k = 0; k < 4; k++) {
      const kx = r() * 512, ky = r() * 512;
      for (let q = 0; q < 4; q++) {
        g.strokeStyle = `rgba(64,40,18,${0.14 - q * 0.03})`; g.lineWidth = 3 - q * 0.6;
        g.beginPath(); g.ellipse(kx, ky, 6 + q * 5, 2.5 + q * 2.2, 0, 0, 6.2832); g.stroke();
      }
    }
  });

  /* 북측 주방 벽 (v2.2): 화이트-아이보리 포세린 슬래브 + 따뜻한 그레이브라운 대각 결 (4.8m × 2.4m 1장) */
  tex.marble = canvasTexture(2048, 1024, (g) => {
    const r = rng(37);
    g.fillStyle = '#EFECE7'; g.fillRect(0, 0, 2048, 1024);
    // 은은한 웜톤 클라우딩
    for (let i = 0; i < 26; i++) {
      const x = r() * 2048, y = r() * 1024, rad = 120 + r() * 320;
      const warm = r() < 0.62;
      const grd = g.createRadialGradient(x, y, 0, x, y, rad);
      grd.addColorStop(0, warm ? `rgba(213,201,186,${0.10 + r() * 0.10})` : `rgba(255,254,250,${0.16 + r() * 0.14})`);
      grd.addColorStop(0.55, warm ? `rgba(216,205,190,${0.04 + r() * 0.05})` : 'rgba(255,254,250,.05)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.beginPath(); g.arc(x, y, rad, 0, 6.2832); g.fill();
    }
    // 대각 결: 왼쪽 아래 → 오른쪽 위로 완만하게 상승하며 흔들리는 긴 줄기
    const vein = (x0, y0, x1, y1, bend, width, alpha) => {
      const pts = [];
      const N = 10;
      for (let i = 0; i <= N; i++) {
        const tt = i / N;
        const bx = x0 + (x1 - x0) * tt;
        const by = y0 + (y1 - y0) * tt + Math.sin(tt * Math.PI) * bend + (r() - 0.5) * 26;
        pts.push([bx, by]);
      }
      const draw = (lw, col) => {
        g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < N; i++) {
          const xm = (pts[i][0] + pts[i + 1][0]) / 2, ym = (pts[i][1] + pts[i + 1][1]) / 2;
          g.quadraticCurveTo(pts[i][0], pts[i][1], xm, ym);
        }
        g.lineTo(pts[N][0], pts[N][1]); g.stroke();
      };
      draw(width * 5.2, `rgba(181,166,152,${alpha * 0.22})`);
      draw(width * 2.4, `rgba(160,142,126,${alpha * 0.42})`);
      draw(width, `rgba(112,94,80,${alpha * 0.85})`);
      for (let b = 0; b < 3; b++) {
        const st = pts[2 + Math.floor(r() * (N - 4))];
        const ex = st[0] + 120 + r() * 220, ey = st[1] - 60 + r() * 120;
        g.strokeStyle = `rgba(126,108,94,${alpha * 0.34})`; g.lineWidth = 1.1 + r() * 1.4;
        g.beginPath(); g.moveTo(st[0], st[1]); g.quadraticCurveTo((st[0] + ex) / 2, st[1] + (r() - 0.5) * 60, ex, ey); g.stroke();
      }
    };
    vein(1050, 660, 2040, 190, -26, 5.2, 1.0);
    vein(820, 520, 1500, 280, -18, 2.4, 0.64);
    vein(1480, 640, 2000, 520, 14, 1.8, 0.52);
    vein(760, 240, 1300, 90, -14, 1.6, 0.44);
    vein(1250, 330, 1800, 140, -12, 1.3, 0.38);
    vein(300, 780, 1000, 560, -22, 2.6, 0.60);
    vein(120, 420, 640, 210, -16, 1.5, 0.40);
    vein(60, 900, 520, 700, -16, 1.2, 0.34);
    for (let i = 0; i < 16; i++) {
      const sx = r() * 2048, sy = r() * 1024, lx = sx + 120 + r() * 260, ly = sy - 40 - r() * 130;
      vein(sx, sy, lx, ly, (r() - 0.5) * 30, 0.7 + r() * 0.7, 0.22 + r() * 0.16);
    }
  });
  tex.marble.repeat.set(1, 1);

  /* 인덕션 쿡탑 상판 (v2.2) */
  tex.cooktop = canvasTexture(512, 512, (g) => {
    g.fillStyle = '#0B0B0C'; g.fillRect(0, 0, 512, 512);
    const zones = [[146, 140, 70], [366, 140, 70], [146, 350, 58], [366, 350, 58]];
    for (const [x, y, rad] of zones) {
      g.strokeStyle = 'rgba(96,100,106,.55)'; g.lineWidth = 3;
      g.beginPath(); g.arc(x, y, rad, 0, 6.2832); g.stroke();
      g.strokeStyle = 'rgba(80,84,90,.35)'; g.lineWidth = 2;
      g.beginPath(); g.arc(x, y, rad * 0.42, 0, 6.2832); g.stroke();
    }
    g.fillStyle = 'rgba(150,154,160,.20)'; g.fillRect(120, 462, 272, 30);
    for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(214,218,222,.55)'; g.fillRect(146 + i * 36, 473, 10, 8); }
  });

  /* 헤어라인 스테인리스 (레인지후드 v2.2) */
  tex.hood = canvasTexture(256, 256, (g) => {
    const r = rng(53);
    g.fillStyle = '#CFD2D5'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 420; i++) {
      const x = r() * 256;
      g.strokeStyle = r() < 0.5 ? `rgba(255,255,255,${0.05 + r() * 0.12})` : `rgba(110,114,120,${0.04 + r() * 0.10})`;
      g.lineWidth = 0.6 + r() * 1.6;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - 0.5) * 4, 256); g.stroke();
    }
  });

  /* 모델하우스 안내문 (평벽 패널 부착) */
  tex.paper = canvasTexture(160, 220, (g) => {
    g.fillStyle = '#F8F6F2'; g.fillRect(0, 0, 160, 220);
    g.strokeStyle = 'rgba(120,116,110,.35)'; g.lineWidth = 2; g.strokeRect(1, 1, 158, 218);
    g.fillStyle = 'rgba(90,90,92,.75)'; g.fillRect(18, 18, 70, 8);
    g.fillStyle = 'rgba(130,130,132,.50)';
    for (let i = 0; i < 11; i++) g.fillRect(18, 44 + i * 14, 100 + (i % 3) * 8, 4);
    g.fillStyle = 'rgba(70,120,190,.55)'; g.fillRect(18, 196, 52, 8);
  });
  tex.paper.wrapS = tex.paper.wrapT = THREE.ClampToEdgeWrapping;

  /* 창가 햇살 번짐 (바닥에 얹는 소프트 그라디언트) */
  tex.sun = canvasTexture(256, 256, (g) => {
    const grd = g.createRadialGradient(128, 128, 4, 128, 128, 128);
    grd.addColorStop(0, 'rgba(255,248,232,.95)');
    grd.addColorStop(0.45, 'rgba(255,246,228,.55)');
    grd.addColorStop(1, 'rgba(255,246,228,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  });
  tex.sun.wrapS = tex.sun.wrapT = THREE.ClampToEdgeWrapping;

  /* 글라스 도어 스튜디오 반사 셰인 (부드러운 대각 하이라이트) */
  tex.sheen = canvasTexture(256, 512, (g) => {
    g.clearRect(0, 0, 256, 512);
    const lg = g.createLinearGradient(0, 0, 256, 380);
    lg.addColorStop(0.00, 'rgba(255,255,255,0.34)');
    lg.addColorStop(0.18, 'rgba(255,255,255,0.10)');
    lg.addColorStop(0.38, 'rgba(255,255,255,0)');
    lg.addColorStop(0.58, 'rgba(255,255,255,0.04)');
    lg.addColorStop(0.72, 'rgba(255,255,255,0.13)');
    lg.addColorStop(0.80, 'rgba(255,255,255,0.02)');
    lg.addColorStop(1.00, 'rgba(255,255,255,0)');
    g.fillStyle = lg; g.fillRect(0, 0, 256, 512);
    const rg = g.createRadialGradient(56, 40, 8, 56, 40, 330);
    rg.addColorStop(0, 'rgba(255,255,255,0.26)');
    rg.addColorStop(0.55, 'rgba(255,255,255,0.04)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 256, 512);
    const bg = g.createLinearGradient(0, 380, 0, 512);
    bg.addColorStop(0, 'rgba(0,0,0,0)');
    bg.addColorStop(1, 'rgba(30,24,16,0.10)');
    g.fillStyle = bg; g.fillRect(0, 0, 256, 512);
  });
  tex.sheen.wrapS = tex.sheen.wrapT = THREE.ClampToEdgeWrapping;
}

/* ─────────────── GEOMETRY HELPERS ─────────────── */
let dynamic = new THREE.Group();
scene.add(dynamic);

let doorPivots = [];
let innerLights = [];
let hitMeshes = [];
let bayAnchors = [];
let needsRender = true;
let needsBuild = false;

/* v2.8 · 공고문 공식 천장고 2,300mm (1층·기준층 동일) — 상부장·천장·조명을 이 높이에 맞춘다 */
const CEIL_H = ((D.site && D.site.ceiling) || 2300) * MM;
const DOOR_TOP = CEIL_H;
const DOOR_BOT = 0.075;
/* 도어 최대 개방각 ≈ 85°. 90° 미만이면 문이 힌지선을 넘지 않아 이웃 칸 도어와
   간섭·관통하지 않는다 (v1.2: 95° → 85° 로 줄여 나란한 두 칸의 도어 충돌 제거). */
const DOOR_OPEN_MAX = 1.48;
const KIND_DOORS = { f4: 4, f1: 1, side: 2, f3: 3, wine: 1, empty: 0 };

function clearGroup(g) {
  g.traverse((o) => {
    if (o.isMesh || o.isLine || o.isLineSegments || o.isPoints) {
      if (o.geometry) o.geometry.dispose();
      const m = o.material;
      if (Array.isArray(m)) m.forEach((x) => x && x.dispose && x.dispose());
      else if (m && m.dispose) m.dispose();
    }
  });
  g.clear();
}

function addBox(parent, w, h, d, mat, x, y, z, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = opts.cast !== false;
  mesh.receiveShadow = opts.receive !== false;
  parent.add(mesh);
  return mesh;
}

/* 문짝 그리드 (균등 분할) — 뒤에 어두운 리빌(그림자 홈) 패널 */
function doorGrid(parent, x0, x1, y0, y1, cols, rows, zFront, M, mat = null, gap = 0.0045, thick = 0.019) {
  mat = mat || M.cab;
  const w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  addBox(parent, w, h, 0.004, M.dark, cx, cy, zFront - 0.0225, { cast: false, receive: false });
  const dw = (w - gap * (cols + 1)) / cols;
  const dh = (h - gap * (rows + 1)) / rows;
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const dx = x0 + gap + c * (dw + gap) + dw / 2;
    const dy = y0 + gap + r * (dh + gap) + dh / 2;
    addBox(parent, dw, dh, thick, mat, dx, dy, zFront - thick / 2, { cast: false });
  }
}

/* 문짝 세로 분할 (지정 높이에서 컷) */
function doorCuts(parent, x0, x1, y0, y1, cuts, cols, zFront, M, mat = null, gap = 0.0045, thick = 0.019) {
  mat = mat || M.cab;
  addBox(parent, x1 - x0, y1 - y0, 0.004, M.dark, (x0 + x1) / 2, (y0 + y1) / 2, zFront - 0.0225, { cast: false, receive: false });
  const edges = [y0, ...cuts, y1];
  for (let r = 0; r < edges.length - 1; r++) {
    const ya = edges[r] + (r === 0 ? gap : gap / 2);
    const yb = edges[r + 1] - (r === edges.length - 2 ? gap : gap / 2);
    const w = x1 - x0, dw = (w - gap * (cols + 1)) / cols;
    for (let c = 0; c < cols; c++) {
      const dx = x0 + gap + c * (dw + gap) + dw / 2;
      addBox(parent, dw, yb - ya, thick, mat, dx, (ya + yb) / 2, zFront - thick / 2, { cast: false });
    }
  }
}

function blockSolid(parent, x0, x1, y0, y1, fz, M, mat = null) {
  const d = fz - 0.02;
  if (d <= 0.02) return;
  addBox(parent, x1 - x0, y1 - y0, d, mat || M.cabSide, (x0 + x1) / 2, (y0 + y1) / 2, d / 2);
}

function plinthSolid(parent, x0, x1, fz, M) {
  const d = Math.max(0.05, fz - 0.06);
  addBox(parent, x1 - x0, 0.068, d, M.toe || M.dark, (x0 + x1) / 2, 0.034, d / 2, { cast: false });
}

/* ─────────────── MATERIALS (v2.2 · 실제 모델하우스 팔레트) ─────────────── */
function makeMaterials() {
  return {
    cab: new THREE.MeshStandardMaterial({ color: '#C4BCB1', roughness: 0.72 }),          // 웜 라이트 타우프-그레이지
    cabSide: new THREE.MeshStandardMaterial({ color: '#B3ABA0', roughness: 0.78 }),
    toe: new THREE.MeshStandardMaterial({ color: '#8D857B', roughness: 0.80 }),          // 한 단계 짙은 타우프 그레이 토킥
    dark: new THREE.MeshStandardMaterial({ color: '#2C2A27', roughness: 0.92 }),
    wall: new THREE.MeshStandardMaterial({ color: '#C4BCB1', roughness: 0.86 }),         // 동측 냉장고장 벽면 패널
    wallMatte: new THREE.MeshStandardMaterial({ color: '#CFC8BD', roughness: 0.94 }),    // 평벽(페인트벽) — 캐비닛보다 반 톤 밝은 웜 토프-그레이지
    cavity: new THREE.MeshStandardMaterial({ color: '#D2CBC0', roughness: 0.86 }),
    oak: new THREE.MeshStandardMaterial({ map: tex.oak, color: '#D8C7B2', roughness: 0.62 }),
    quartz: new THREE.MeshStandardMaterial({ color: '#F3F1ED', roughness: 0.24, envMapIntensity: 0.75 }),
    marble: new THREE.MeshStandardMaterial({ map: tex.marble, roughness: 0.30, envMapIntensity: 0.55 }),
    floor: new THREE.MeshStandardMaterial({ map: tex.floor, color: '#F0DFC4', roughness: 0.58, envMapIntensity: 0.5 }),
    ceil: new THREE.MeshStandardMaterial({ color: '#EAE6DF', roughness: 0.95, emissive: '#EAE6DF', emissiveIntensity: 0.66 }),
    led: new THREE.MeshBasicMaterial({ color: '#FFF3DC', toneMapped: false }),
    ceilTrim: new THREE.MeshStandardMaterial({ color: '#D8D2C8', roughness: 0.8 }),
    trim: new THREE.MeshStandardMaterial({ color: '#F0EDE7', roughness: 0.55 }),
    doorLeaf: new THREE.MeshStandardMaterial({ color: '#EDEAE3', roughness: 0.6 }),
    utilWall: new THREE.MeshStandardMaterial({ color: '#8B857D', roughness: 0.92 }),
    utilFloor: new THREE.MeshStandardMaterial({ color: '#7F7B74', roughness: 0.88 }),
    steel: new THREE.MeshStandardMaterial({ color: '#C7CACE', metalness: 0.86, roughness: 0.28, envMapIntensity: 1.1 }),
    steelBrushed: new THREE.MeshStandardMaterial({ map: tex.hood, color: '#F2F4F6', metalness: 0.32, roughness: 0.28, envMapIntensity: 2.0 }),
    steelDark: new THREE.MeshStandardMaterial({ color: '#7A7E83', metalness: 0.75, roughness: 0.32 }),
    ovenFrame: new THREE.MeshStandardMaterial({ color: '#17181A', metalness: 0.45, roughness: 0.42 }),
    blackGlass: new THREE.MeshPhysicalMaterial({ color: '#0C0C0D', metalness: 0.1, roughness: 0.07, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.9 }),
    cooktopTop: new THREE.MeshStandardMaterial({ map: tex.cooktop, roughness: 0.08, metalness: 0.1, envMapIntensity: 0.7 }),
    pot: new THREE.MeshStandardMaterial({ color: '#232221', roughness: 0.5, metalness: 0.4 }),
    paper: new THREE.MeshStandardMaterial({ map: tex.paper, roughness: 0.85 }),
    labelBlue: new THREE.MeshStandardMaterial({ color: '#2F6FB0', roughness: 0.5 }),
  };
}

/* ─────────────── ROOM (v2.4 · 실제 84B 도면 배치: 북측 조리대 왼쪽 벽 + 동측 평벽 한 면 + 다용도실 문 + 오른쪽 열린 복도) ───────────────
   동측 벽면의 앞면은 전부 z = frontZ 한 평면: 다용도실 문틀·평벽 패널·냉장고장 상부장·칸 개구부까지.
   냉장고장 알코브(칸 1·칸 2)와 다용도실만 frontZ 뒤로 패여 들어간다.
   v2.4: 냉장고장 칸 2 우측 끝선에서 벽이 직각으로 꺼져 끝나고, 오른쪽은 열린 복도(buildCorridor)다. */
function buildRoom(parent, W, fz, M) {
  const half = W / 2;
  const xCorner = -half;
  const xDoor0 = xCorner + COOK_D;          // 다용도실 문 개구부 시작(왼쪽) — 북측 조리대 깊이만큼 코너에서 떨어짐
  const xDoor1 = xDoor0 + DOOR_W;
  const xPanel1 = xDoor1 + PANEL_W;         // 이 지점부터 냉장고장 캐비닛 개구부
  const xRecessEnd = xPanel1 + recessWidthMm() * MM;   // 냉장고장 알코브(2칸) 오른쪽 끝 = 복도 시작 코너
  const DOOR_H = 2.30;
  const faceZ = fz - WALL_T / 2;            // 평벽 패널 중심 z (앞면 = fz)
  const facade = (x0, x1, y0, y1, mat = M.wallMatte) =>
    addBox(parent, x1 - x0, y1 - y0, WALL_T, mat, (x0 + x1) / 2, (y0 + y1) / 2, faceZ, { cast: false });

  // ── 바닥: 강마루 (warm pale-oak plank) ──
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), M.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 3.0);
  floor.receiveShadow = true;
  parent.add(floor);

  // ── 천장: 클린 매트 오프화이트 (공식 천장고 2,300mm) ──
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), M.ceil);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, CEIL_H, 3.0);
  parent.add(ceil);

  // ── 북측 주방 벽(왼쪽 벽): 화이트-아이보리 포세린 슬래브 + 따뜻한 대각 결 ──
  const nw = new THREE.Mesh(new THREE.PlaneGeometry(4.8, CEIL_H), M.marble);
  nw.rotation.y = Math.PI / 2;
  nw.position.set(-half, CEIL_H / 2, fz + 2.1);
  nw.receiveShadow = true;
  parent.add(nw);

  // ── 동측 벽면: 앞면 전체가 z = fz 한 평면 (문·냉장고장 알코브만 안쪽으로 패임) ──
  facade(xCorner, xDoor0, 0, 3.0);                       // 왼쪽(북측 코너) 벽
  facade(xDoor0, xDoor1, DOOR_H, 3.0);                   // 다용도실 문 상부 린텔
  facade(xDoor1, xPanel1, 0, 3.0);                       // 문틀 ↔ 냉장고장 사이 평벽 패널
  facade(xPanel1, xRecessEnd, DOOR_TOP, 3.0);            // 냉장고장 상부장 위 벽 띠
  // v2.4: 평벽은 알코브 우측 끝선(xRecessEnd)에서 끝난다 — 오른쪽은 닫힌 평벽이 아니라 열린 복도.

  // 다용도실 리세스(문 안쪽 어두운 실내) — fz 뒤로 uD만큼 패인 공간
  const uD = 1.15, uCX = (xDoor0 + xDoor1) / 2;
  const uFloor = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W, uD), M.utilFloor);
  uFloor.rotation.x = -Math.PI / 2;
  uFloor.position.set(uCX, 0.003, fz - uD / 2);
  parent.add(uFloor);
  const uCeil = new THREE.Mesh(new THREE.PlaneGeometry(DOOR_W, uD), M.utilWall);
  uCeil.rotation.x = Math.PI / 2;
  uCeil.position.set(uCX, DOOR_H, fz - uD / 2);
  parent.add(uCeil);
  addBox(parent, DOOR_W + 0.12, 2.6, 0.05, M.utilWall, uCX, 1.3, fz - uD - 0.025, { cast: false });
  addBox(parent, 0.05, 2.6, uD, M.utilWall, xDoor0 - 0.025, 1.3, fz - uD / 2, { cast: false });
  addBox(parent, 0.05, 2.6, uD, M.utilWall, xDoor1 + 0.025, 1.3, fz - uD / 2, { cast: false });

  // 문틀 트림 (화이트) — 벽면과 같은 면. 안쪽 문선(jamb)은 fz 뒤로 들어간 깊이
  const fT = 0.055;
  addBox(parent, fT, DOOR_H + fT, 0.05, M.trim, xDoor0 - fT / 2 + 0.012, (DOOR_H + fT) / 2, fz + 0.006, { cast: false });
  addBox(parent, fT, DOOR_H + fT, 0.05, M.trim, xDoor1 + fT / 2 - 0.012, (DOOR_H + fT) / 2, fz + 0.006, { cast: false });
  addBox(parent, DOOR_W + fT * 2, fT, 0.05, M.trim, uCX, DOOR_H + fT / 2 - 0.004, fz + 0.006, { cast: false });
  addBox(parent, 0.02, DOOR_H, 0.16, M.trim, xDoor0 + 0.01, DOOR_H / 2, fz - 0.07, { cast: false });
  addBox(parent, 0.02, DOOR_H, 0.16, M.trim, xDoor1 - 0.01, DOOR_H / 2, fz - 0.07, { cast: false });
  addBox(parent, DOOR_W, 0.02, 0.16, M.trim, uCX, DOOR_H - 0.01, fz - 0.07, { cast: false });
  // 열린 문짝 (힌지: 남쪽 문틀, 안쪽으로 열려 있음)
  const leafW = 0.80, leafH = DOOR_H - 0.05, leafT = 0.036;
  addBox(parent, leafT, leafH, leafW, M.doorLeaf, xDoor1 - 0.085, leafH / 2 + 0.01, fz - leafW / 2 - 0.02, { cast: false });
  addBox(parent, 0.018, 0.11, 0.012, M.steelDark, xDoor1 - 0.112, 1.05, fz - leafW + 0.075, { cast: false });

  // 문틀 ↔ 냉장고장 사이 평벽 패널에 붙은 안내문 2장 (벽면과 같은 면)
  const paperX = xDoor1 + PANEL_W / 2;
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(0.205, 0.29), M.paper);
  p1.position.set(paperX, 1.60, fz + 0.004); parent.add(p1);
  const p2 = new THREE.Mesh(new THREE.PlaneGeometry(0.205, 0.235), M.paper);
  p2.position.set(paperX, 1.30, fz + 0.004); parent.add(p2);

  // ── v2.4: 냉장고장 오른쪽(남측) 열린 복도 — 복도 북측 벽(욕실1 벽) + 욕실1 문 + 열린 통로(현관 방향) ──
  buildCorridor(parent, fz, xRecessEnd, M);

  // 복도 쪽 자연광이 강마루 바닥에 떨어지는 소프트 그라디언트
  const sun = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 2.2),
    new THREE.MeshBasicMaterial({ map: tex.sun, transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  sun.rotation.x = -Math.PI / 2;
  sun.rotation.z = 0.55;
  sun.position.set(xRecessEnd + CORRIDOR_W * 0.58, 0.004, fz - 2.05);
  parent.add(sun);

  // ── 천장: 북측 주방 벽을 따라가는 슬림 매립형 선형 조명 바 (천장 2,300 바로 아래) ──
  const stripX = -half + 0.40, stripLen = 2.5, stripZ = fz + 1.35;
  addBox(parent, 0.085, 0.006, stripLen, M.ceilTrim, stripX, CEIL_H - 0.003, stripZ, { cast: false, receive: false });
  addBox(parent, 0.042, 0.004, stripLen - 0.10, M.led, stripX, CEIL_H - 0.007, stripZ, { cast: false, receive: false });

  // ── 실내 조명: 냉장고장 알코브 앞면 + 북측 조리대를 비추는 스폿 (천장 아래) ──
  const cabCX = xPanel1 + (recessWidthMm() * MM) / 2;
  for (const dx of [-0.58, 0.0, 0.58]) {
    const sp = new THREE.SpotLight('#FFEBD0', 5.2, 4.8, 0.72, 0.92, 2);
    sp.position.set(cabCX + dx, CEIL_H - 0.02, fz + 0.50);
    sp.target.position.set(cabCX + dx, 0.55, fz + 0.02);
    parent.add(sp, sp.target);
  }
  for (const dz2 of [fz + 0.62, fz + 1.78]) {
    const sp = new THREE.SpotLight('#FFF0DA', 4.6, 4.2, 0.85, 0.92, 2);
    sp.position.set(-half + 0.62, CEIL_H - 0.02, dz2);
    sp.target.position.set(-half + 0.34, 0.95, dz2);
    parent.add(sp, sp.target);
  }

  buildNorthCounter(parent, W, fz, M);
}

/* ─────────────── 열린 복도 (v2.4 · 실제 2D 도면: 냉장고장 우측 끝선에서 직각으로 꺾여 동쪽 현관 방향으로 이어지는 복도) ───────────────
   - 복도 북측 벽: x = xRecessEnd ~ +CORRIDOR_WALL_T, z = fz ~ fz - CORRIDOR_LEN, 높이 3.0
     · 120mm 마감 엣지( 화이트) + 화이트 코너 몰딩 + 걸레받이
     · 복도 쪽 벽면(+x)에 욕실1 문(닫힌 화이트 도어) — 실제 도면처럼 남쪽 복도를 향해 있음
   - 바닥은 같은 페일 오크 강마루·천장은 같은 매트 화이트 평면이 복도 위로 끊김 없이 이어짐
   - 복도 남측(침실2 벽)은 카메라 시야를 가리지 않게 깊은 쪽(z ≤ fz - 1.05)만 최소 벽 코너로 암시
   - 복도 끝(현관 방향)은 밝은 자연광 개구부로 마감 */
function buildCorridor(parent, fz, xRecessEnd, M) {
  const H = 3.0, L = CORRIDOR_LEN;
  const xC0 = xRecessEnd;                         // 알코브 우측 끝선 = 복도 북측 벽 앞모서리
  const xC1 = xRecessEnd + CORRIDOR_WALL_T;       // 복도 북측 벽 복도 쪽 면
  const xS = xRecessEnd + CORRIDOR_W;             // 복도 남측 경계면 (침실2 벽)
  const zEnd = fz - L;

  // ── 복도 북측 벽 (알코브 우측 끝선에서 직각으로 동쪽(-z)으로 길게 이어짐) ──
  addBox(parent, CORRIDOR_WALL_T, H, L, M.wallMatte, xC0 + CORRIDOR_WALL_T / 2, H / 2, fz - L / 2, { cast: false });
  // 앞쪽 마감 엣지(벽 두께 120mm 면) + 화이트 코너 몰딩
  addBox(parent, CORRIDOR_WALL_T, H, 0.008, M.trim, xC0 + CORRIDOR_WALL_T / 2, H / 2, fz + 0.004, { cast: false });
  addBox(parent, 0.030, H, 0.012, M.trim, xC0 + 0.015, H / 2, fz + 0.006, { cast: false });
  addBox(parent, 0.014, H, 0.034, M.trim, xC1 + 0.007, H / 2, fz - 0.017, { cast: false });
  // 걸레받이 (복도 북측 벽면)
  addBox(parent, 0.014, 0.09, L, M.trim, xC1 + 0.007, 0.045, fz - L / 2, { cast: false });

  // ── 욕실1 문 (복도 북측 벽면 · 실제 도면처럼 남쪽 복도를 향해 있음) ──
  const bdW = 0.80, bdH = 2.06;
  const bdZ1 = fz - 2.02, bdZ0 = bdZ1 - bdW;      // 근쪽(z 큰 쪽) → 먼쪽
  const bdC = (bdZ0 + bdZ1) / 2;
  // 문틀 (화이트, 벽면보다 24mm 앞으로)
  addBox(parent, 0.026, bdH + 0.07, 0.065, M.trim, xC1 + 0.012, (bdH + 0.07) / 2, bdZ1 + 0.033, { cast: false });
  addBox(parent, 0.026, bdH + 0.07, 0.065, M.trim, xC1 + 0.012, (bdH + 0.07) / 2, bdZ0 - 0.033, { cast: false });
  addBox(parent, 0.026, 0.065, bdW + 0.131, M.trim, xC1 + 0.012, bdH + 0.0375, bdC, { cast: false });
  // 닫힌 문짝 (화이트 도어 · 벽면보다 19mm 앞)
  addBox(parent, 0.030, bdH - 0.012, bdW - 0.012, M.doorLeaf, xC1 + 0.004, (bdH - 0.012) / 2, bdC);
  // 스틸 레버 손잡이
  addBox(parent, 0.055, 0.020, 0.115, M.steelDark, xC1 + 0.030, 1.02, bdZ1 - 0.115, { cast: false });
  addBox(parent, 0.016, 0.046, 0.046, M.steelDark, xC1 + 0.020, 1.02, bdZ1 - 0.062, { cast: false });

  // ── 복도 남측 벽(침실2 벽 · 복도 면은 −x 를 향함) ──
  addBox(parent, 0.12, H, L, M.wallMatte, xS + 0.06, H / 2, fz - L / 2, { cast: false });
  addBox(parent, 0.014, 0.09, L, M.trim, xS - 0.007, 0.045, fz - L / 2, { cast: false });   // 걸레받이(복도 면)
  addBox(parent, 0.014, H, 0.030, M.trim, xS - 0.007, H / 2, fz - 0.015, { cast: false }); // 입구 모서리 몰딩

  // ── 침실2 벽 코너 (전면 오른쪽) — 복도 입구 남측에서 화면 오른쪽으로 이어지는 최소 벽면
  //    카메라 시야를 가리지 않게 전면 평면(z = fz) 위에만 둡니다.
  const fwW = 2.60, fwX0 = xS, fwC = fwX0 + fwW / 2;
  addBox(parent, fwW, 3.0, WALL_T, M.wallMatte, fwC, 1.5, fz - WALL_T / 2, { cast: false });
  addBox(parent, fwW, 0.09, 0.014, M.trim, fwC, 0.045, fz + 0.007, { cast: false });       // 걸레받이
  addBox(parent, 0.030, H, 0.012, M.trim, fwX0 + 0.015, H / 2, fz + 0.006, { cast: false }); // 화이트 코너 몰딩

  // ── 복도 끝 (현관 방향) — 밝은 자연광 개구부 (천장 2,300 높이에 맞춤) ──
  const etX0 = xC0, etX1 = xS + 0.12, etC = (etX0 + etX1) / 2, etW = etX1 - etX0;
  addBox(parent, etW, H, 0.10, M.wallMatte, etC, H / 2, zEnd - 0.05, { cast: false });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#FFF9EF', toneMapped: false });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(etW - 0.30, CEIL_H), glowMat);
  glow.position.set(etC, CEIL_H / 2, zEnd + 0.012);
  parent.add(glow);
  addBox(parent, 0.085, CEIL_H, 0.12, M.trim, etX0 + 0.245, CEIL_H / 2, zEnd + 0.02, { cast: false });
  addBox(parent, 0.085, CEIL_H, 0.12, M.trim, etX1 - 0.245, CEIL_H / 2, zEnd + 0.02, { cast: false });
  addBox(parent, etW - 0.30, 0.09, 0.12, M.trim, etC, CEIL_H - 0.05, zEnd + 0.02, { cast: false });
  addBox(parent, 0.055, CEIL_H, 0.14, M.trim, etC, CEIL_H / 2, zEnd + 0.015, { cast: false });

  // 복도 천장 슬림 매립형 조명 바 (복도 중앙을 따라, 천장 2,300 바로 아래)
  const cMidX = (xC1 + xS) / 2;
  addBox(parent, 0.060, 0.006, L - 0.9, M.ceilTrim, cMidX, CEIL_H - 0.003, fz - L / 2, { cast: false, receive: false });
  addBox(parent, 0.030, 0.004, L - 1.1, M.led, cMidX, CEIL_H - 0.007, fz - L / 2, { cast: false, receive: false });

  // 복도 천장 스폿 조명 (북측 벽면·욕실1 문을 부드럽게 비춤 · 천장 아래)
  for (const dz of [fz - 1.15, fz - 2.55, fz - 3.75]) {
    const sp = new THREE.SpotLight('#FFEBD0', 3.4, 4.6, 0.86, 0.92, 2);
    sp.position.set(xC1 + 0.46, CEIL_H - 0.02, dz);
    sp.target.position.set(xC1 + 0.30, 0.85, dz);
    parent.add(sp, sp.target);
  }
}

/* ─────────────── 북측 주방 조리대 (v2.3 · 실제 모델하우스 사진 그대로) ───────────────
   왼쪽 벽(x = -W/2)에 붙어 동측 평벽(z = frontZ) 코너에서 남쪽으로 이어진다.
   모듈(벽 코너부터): [코너장 0.65][오븐·인덕션 0.60][수납장 0.60][식세기 0.60][끝 수납장 0.55] */
function buildNorthCounter(parent, W, fz, M) {
  const cg = new THREE.Group();
  cg.position.set(-W / 2, 0, 0);
  cg.rotation.y = -Math.PI / 2;   // 로컬 +x → 월드 +z(조리대 길이), 로컬 +z → 월드 -x(벽 안쪽)
  parent.add(cg);
  const dz = (d) => -d;           // 벽에서 실내로 들어오는 깊이 d → 로컬 z 좌표

  const z0 = fz;                  // 동측 평벽 코너 (z = frontZ)
  const CL = COOK_LEN;            // 3.0
  const zc = z0 + CL / 2, len = CL;
  const DEP = 0.60, topY = 0.906;

  // 몸통 · 토킥(짙은 타우프 그레이, 50mm 들어간 형태) · 상판(밝은 웜화이트 쿼츠)
  addBox(cg, len, 0.80, 0.56, M.cabSide, zc, 0.47, dz(0.30));
  addBox(cg, len, 0.075, 0.50, M.toe, zc, 0.0375, dz(0.30), { cast: false });
  addBox(cg, len, 0.038, 0.63, M.quartz, zc, 0.887, dz(0.315));
  addBox(cg, len, 0.008, 0.010, M.dark, zc, 0.864, dz(0.612), { cast: false, receive: false });
  // 남쪽 끝 마감 패널
  addBox(cg, 0.019, 0.86, DEP, M.cabSide, z0 + CL - 0.01, 0.47, dz(0.30));

  // 도어/서랍 전면 패널 헬퍼 (로컬 z = -depth 가 앞면)
  const front = (za, zb, ya, yb, mat = M.cab, gap = 0.0045, thick = 0.019, depth = 0.60) => {
    const w = zb - za, h = yb - ya;
    addBox(cg, w, h, 0.004, M.dark, (za + zb) / 2, (ya + yb) / 2, dz(depth - thick - 0.002), { cast: false, receive: false });
    addBox(cg, w - gap * 2, h - gap * 2, thick, mat, (za + zb) / 2, (ya + yb) / 2, dz(depth - thick / 2), { cast: false });
  };

  const b0 = z0, b1 = z0 + 0.65, b2 = z0 + 1.25, b3 = z0 + 1.85, b4 = z0 + 2.45, b5 = z0 + 3.00;

  // [1] 코너 수납장 0.65
  front(b0 + 0.002, b1 - 0.002, 0.085, 0.618);
  front(b0 + 0.002, b1 - 0.002, 0.626, 0.860);
  // [2] 빌트인 오븐 + 인덕션 모듈 0.60
  front(b1 + 0.002, b1 + 0.022, 0.085, 0.860, M.cab, 0.002);
  front(b2 - 0.022, b2 - 0.002, 0.085, 0.860, M.cab, 0.002);
  front(b1 + 0.022, b2 - 0.022, 0.085, 0.252);                 // 오븐 아래 서랍
  const omC = (b1 + b2) / 2;                                     // 0.50
  const ovW = 0.556, ovB = 0.258, ovT = 0.836, ovH = ovT - ovB;
  addBox(cg, ovW, ovH, 0.024, M.ovenFrame, omC, (ovB + ovT) / 2, dz(0.60 - 0.012), { cast: false });   // 프레임
  addBox(cg, ovW - 0.045, ovH - 0.155, 0.010, M.blackGlass, omC, (ovB + ovT) / 2 - 0.035, dz(0.60 + 0.004), { cast: false }); // 블랙 글라스
  addBox(cg, ovW - 0.045, 0.085, 0.008, M.blackGlass, omC, ovT - 0.075, dz(0.60 + 0.003), { cast: false }); // 상단 컨트롤 스트립
  addBox(cg, 0.075, 0.030, 0.004, new THREE.MeshBasicMaterial({ color: '#E7E1D2', toneMapped: false }), omC + 0.13, ovT - 0.075, dz(0.60 + 0.008), { cast: false, receive: false }); // 표시창
  // 오븐 손잡이 바 (수평, 다크 스틸)
  const hb = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, ovW - 0.09, 18), M.steelDark);
  hb.rotation.z = Math.PI / 2; hb.position.set(omC, ovT - 0.018, dz(0.60 + 0.030)); hb.castShadow = true; cg.add(hb);
  for (const sx of [-1, 1]) {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.030, 12), M.steelDark);
    st.rotation.x = Math.PI / 2; st.position.set(omC + sx * (ovW / 2 - 0.085), ovT - 0.018, dz(0.60 + 0.016)); cg.add(st);
  }
  // [3] 수납장 0.60
  front(b2 + 0.002, b3 - 0.002, 0.085, 0.618);
  front(b2 + 0.002, b3 - 0.002, 0.626, 0.860);
  // [4] 빌트인 식세기 0.60 — 오븐 왼쪽(남쪽). 상단 가로 손잡이 홈이 있는 플랫 패널
  front(b3 + 0.002, b4 - 0.002, 0.085, 0.852, M.cab, 0.0045, 0.019, 0.598);
  addBox(cg, 0.562, 0.020, 0.012, M.steelDark, (b3 + b4) / 2, 0.782, dz(0.60 + 0.006), { cast: false });
  addBox(cg, 0.562, 0.034, 0.006, M.cabSide, (b3 + b4) / 2, 0.806, dz(0.60 - 0.003), { cast: false });
  // [5] 끝 수납장 0.55
  front(b4 + 0.002, b5 - 0.002, 0.085, 0.618);
  front(b4 + 0.002, b5 - 0.002, 0.626, 0.860);

  // 인덕션 쿡탑 상판 (블랙 글라스 + 존 표시 텍스처) + 검정 냄비
  const ctW = 0.58, ctD = 0.52;
  addBox(cg, ctW, 0.008, ctD, M.blackGlass, omC, topY + 0.004, dz(0.30), { cast: false });
  const ctTop = new THREE.Mesh(new THREE.PlaneGeometry(ctW, ctD), M.cooktopTop);
  ctTop.rotation.x = -Math.PI / 2;
  ctTop.position.set(omC, topY + 0.0085, dz(0.30)); cg.add(ctTop);
  // 냄비 (검정, 뚜껑 + 손잡이 2개)
  const potX = omC, potZ = dz(0.34), potY = topY + 0.0085;
  const potBody = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.096, 0.112, 40), M.pot);
  potBody.position.set(potX, potY + 0.056, potZ); potBody.castShadow = true; cg.add(potBody);
  const potLid = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.014, 40), M.pot);
  potLid.position.set(potX, potY + 0.118, potZ); potLid.castShadow = true; cg.add(potLid);
  const potKnob = new THREE.Mesh(new THREE.SphereGeometry(0.016, 18, 12), M.pot);
  potKnob.position.set(potX, potY + 0.136, potZ); potKnob.castShadow = true; cg.add(potKnob);
  for (const sx of [-1, 1]) {
    const hdl = new THREE.Mesh(new THREE.BoxGeometry(0.030, 0.014, 0.036), M.pot);
    hdl.position.set(potX + sx * 0.118, potY + 0.086, potZ); cg.add(hdl);
  }

  // 브러시드 스테인리스 사각 침니형 레인지후드 (쿡탑 바로 위 · 상부장 없음)
  const hdW = 0.60, hdD = 0.46, hdH = 0.72, hdB = 1.58;
  addBox(cg, hdW, hdH, hdD, M.steelBrushed, omC, hdB + hdH / 2, dz(hdD / 2));
  addBox(cg, hdW + 0.028, 0.034, hdD + 0.022, M.steelBrushed, omC, hdB + 0.017, dz(hdD / 2 + 0.011));
  addBox(cg, hdW - 0.09, 0.006, hdD - 0.09, M.dark, omC, hdB - 0.001, dz(hdD / 2), { cast: false });
  // 작은 에너지 라벨 (앞면 왼쪽 아래)
  addBox(cg, 0.062, 0.042, 0.003, M.labelBlue, omC - hdW / 2 + 0.058, hdB + 0.060, dz(hdD + 0.0015), { cast: false });

  // 카운터 위 소품: 검정 페퍼밀 (벽 코너 쪽 끝)
  const mill = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.030, 0.27, 20), M.pot);
  mill.position.set(z0 + 0.13, topY + 0.135, dz(0.34)); mill.castShadow = true; cg.add(mill);
  const millTop = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 12), M.pot);
  millTop.position.set(z0 + 0.13, topY + 0.282, dz(0.34)); cg.add(millTop);
}

/* ─────────────── CABINETRY WALL (3 options · v2.3: 2칸 알코브 안으로 패인 배치) ───────────────
   모든 모듈의 앞면 = frontZ. 칸(가전 알코브)은 frontZ 뒤로 D만큼 들어가고, 상부장이 그 위를 덮는다.
   오른쪽 tall 수납장은 실제 84B 도면에 없어 제거 — 오른쪽은 buildRoom 의 연속 평벽이다. */
function bayTopY(bi) { return Math.min(bays()[bi].h * MM + 0.008, DOOR_TOP - 0.14); }

function buildWall(parent, W, fz, M, startX) {
  const bs = bays();
  // v3.2: 오산세교 84B는 기존처럼 W에서 계산하고, 영통자이 84A는 자기 씬의 알코브 왼끝을 넘긴다
  let x = (typeof startX === 'number') ? startX : wallStartX(W);   // 다용도실 문 + 평벽 패널 오른쪽에서 시작
  const bayW = (i) => bs[i].w * MM;

  const topCab = (bi, bx) => {
    const y0 = bayTopY(bi);
    blockSolid(parent, bx, bx + bayW(bi), y0, DOOR_TOP, fz, M);
    doorCuts(parent, bx, bx + bayW(bi), y0 + 0.004, DOOR_TOP, [], bs[bi].w >= 800 ? 2 : 1, fz, M);
  };

  if (state.layoutId === 'homebar') {
    // 홈바 + 수납장: 같은 2칸 알코브 폭 안에서 오크 홈바 니치(칸 2 자리) + 4도어 냉장고 1칸
    buildHomebar(parent, x, HOMEBAR_W, fz, M); x += HOMEBAR_W;
    buildBay(parent, 0, x, bayW(0), bs[0], fz, M); topCab(0, x); x += bayW(0);
  } else {
    buildBay(parent, 0, x, bayW(0), bs[0], fz, M); topCab(0, x); x += bayW(0);
    buildBay(parent, 1, x, bayW(1), bs[1], fz, M); topCab(1, x); x += bayW(1);
  }
}

/* 오크 홈바 + 수납장 (2칸 알코브 안 · 홈바 니치 폭 HOMEBAR_W 0.66m) */
function buildHomebar(parent, x0, w, fz, M) {
  const x1 = x0 + w, cx = x0 + w / 2;
  const yTop = 1.925;   // upper cabinet bottom
  const yBtm = 1.03;    // niche floor (counter top)
  const nDepth = 0.46;
  const zBack = fz - nDepth;
  const zMid = (fz + zBack) / 2, nLen = fz - zBack;
  const hN = yTop - yBtm;

  // upper cabinet
  blockSolid(parent, x0, x1, yTop, DOOR_TOP, fz, M);
  doorCuts(parent, x0, x1, yTop + 0.004, DOOR_TOP, [], 2, fz, M);

  // niche box (oak)
  addBox(parent, w, hN, 0.02, M.oak, cx, (yTop + yBtm) / 2, zBack - 0.01, { cast: false });
  addBox(parent, 0.02, hN, nLen, M.oak, x0 + 0.01, (yTop + yBtm) / 2, zMid, { cast: false });
  addBox(parent, 0.02, hN, nLen, M.oak, x1 - 0.01, (yTop + yBtm) / 2, zMid, { cast: false });
  addBox(parent, w, 0.02, nLen, M.oak, cx, yTop - 0.01, zMid, { cast: false });
  // niche floor slab
  addBox(parent, w, 0.03, nLen + 0.004, M.oak, cx, yBtm - 0.015, zMid);
  // LED strip under the top panel
  addBox(parent, w - 0.10, 0.010, 0.028, M.led, cx, yTop - 0.024, fz - 0.06, { cast: false, receive: false });
  // warm lights in niche (back wall 반사 핫스팟을 줄이려 앞쪽에서 비춤)
  const pl1 = new THREE.PointLight('#FFC98A', 0.11, 1.9, 2);
  pl1.position.set(cx - 0.2, yTop - 0.16, fz - 0.13); parent.add(pl1);
  const pl2 = new THREE.PointLight('#FFD6A6', 0.07, 1.5, 2);
  pl2.position.set(cx + 0.22, yBtm + 0.22, fz - 0.14); parent.add(pl2);

  // cafe props — 니치 폭에 맞춰 소품 스케일 조정 (좁은 니치에서도 좌우로 넘치지 않게)
  buildCafeProps(parent, cx, yBtm, zBack, fz, M, Math.min(1, (w - 0.08) / 0.86));

  // drawers below
  blockSolid(parent, x0, x1, 0.075, 1.0, fz, M);
  plinthSolid(parent, x0, x1, fz, M);
  doorCuts(parent, x0, x1, 0.08, 0.998, [0.70], 2, fz, M);
}

/* ── 홈바 소품용 지오메트리 헬퍼 (라운드 박스 · 라테 프로파일) ── */
function roundedRectShape(w, h, r) {
  const rr = Math.max(0.0008, Math.min(r, w / 2 - 0.0006, h / 2 - 0.0006));
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + rr, y);
  s.lineTo(x + w - rr, y); s.absarc(x + w - rr, y + rr, rr, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - rr); s.absarc(x + w - rr, y + h - rr, rr, 0, Math.PI / 2, false);
  s.lineTo(x + rr, y + h); s.absarc(x + rr, y + h - rr, rr, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + rr); s.absarc(x + rr, y + rr, rr, Math.PI, Math.PI * 1.5, false);
  return s;
}
function roundedBoxGeo(w, h, d, r, bevel = 0.006) {
  const bt = Math.min(bevel, d / 2 - 0.001, w / 2 - 0.002, h / 2 - 0.002);
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(w, h, r), {
    depth: Math.max(0.002, d - bt * 2), bevelEnabled: true, bevelThickness: bt, bevelSize: bt,
    bevelSegments: 4, curveSegments: 10,
  });
  geo.translate(0, 0, -(d / 2 - bt));
  return geo;
}
function latheGeo(pts, seg = 44) {
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
}

function buildCafeProps(parent, cx, y0, zBack, fz, M, scale = 1) {
  const g = new THREE.Group();
  parent.add(g);
  if (scale !== 1) {
    // 니치 안 좌석 중심(cx, y0, 니치 중앙 z) 기준으로 균일 스케일
    const zc = (zBack + fz) / 2;
    g.scale.setScalar(scale);
    g.position.set(cx * (1 - scale), y0 * (1 - scale), zc * (1 - scale));
  }
  const z = fz - 0.25;

  const ceramic = new THREE.MeshPhysicalMaterial({ color: '#F5F2EC', roughness: 0.16, metalness: 0.0, clearcoat: 0.92, clearcoatRoughness: 0.08, envMapIntensity: 1.05 });
  // v1.2: 홈바 컵 — 민트 대신 오크/그레이지 팔레트의 따뜻한 세라믹 (오프화이트 · 베이지 · 매트 토프)
  const ceramicWarm = new THREE.MeshPhysicalMaterial({ color: '#EFE8DC', roughness: 0.24, metalness: 0.0, clearcoat: 0.72, clearcoatRoughness: 0.22, envMapIntensity: 1.0 });
  const ceramicBeige = new THREE.MeshPhysicalMaterial({ color: '#D6C3AB', roughness: 0.34, metalness: 0.0, clearcoat: 0.5, clearcoatRoughness: 0.38, envMapIntensity: 0.95 });
  const ceramicTaupe = new THREE.MeshPhysicalMaterial({ color: '#AE9B86', roughness: 0.64, metalness: 0.0, clearcoat: 0.12, clearcoatRoughness: 0.72, envMapIntensity: 0.8 });
  const steel = new THREE.MeshStandardMaterial({ color: '#C9CDD1', roughness: 0.22, metalness: 0.92, envMapIntensity: 1.15 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: '#2C2B29', roughness: 0.36, metalness: 0.72 });
  const wood = new THREE.MeshStandardMaterial({ map: tex.oak, color: '#A07E5A', roughness: 0.55 });
  const coffee = new THREE.MeshStandardMaterial({ color: '#3B2415', roughness: 0.3 });
  const trayMat = new THREE.MeshStandardMaterial({ color: '#2B2622', roughness: 0.52, metalness: 0.14 });

  const mesh = (geo, mat, x, y, zz, cast = true) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, zz); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m;
  };

  // 슬림 트레이 (라운드 모서리)
  mesh(roundedBoxGeo(0.60, 0.015, 0.238, 0.02, 0.004), trayMat, cx, y0 + 0.0075, z + 0.004, false);
  const ty = y0 + 0.015; // 트레이 윗면

  /* ── 에스프레소 머신 ── */
  const mx = cx - 0.285;
  const mz = z - 0.022;
  // 드립 트레이 + 그릴 슬랏
  mesh(roundedBoxGeo(0.265, 0.016, 0.228, 0.016, 0.004), steel, mx, ty + 0.008, mz + 0.030);
  for (let i = 0; i < 5; i++) {
    mesh(new THREE.BoxGeometry(0.175, 0.003, 0.010), darkSteel, mx, ty + 0.017, mz + 0.086 - i * 0.020, false);
  }
  // 상부 바디 (라운드 베벨 세라믹)
  mesh(roundedBoxGeo(0.235, 0.200, 0.205, 0.038, 0.012), ceramic, mx, ty + 0.034 + 0.100, mz - 0.016);
  // 전면 브루 헤드 리세스 (다크)
  mesh(roundedBoxGeo(0.196, 0.072, 0.012, 0.012, 0.003), darkSteel, mx, ty + 0.060, mz + 0.088);
  // 그룹 헤드 + 포터필터
  mesh(new THREE.CylinderGeometry(0.030, 0.032, 0.046, 28), steel, mx, ty + 0.112, mz + 0.090);
  mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.022, 28), steel, mx, ty + 0.080, mz + 0.090);
  mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.012, 24), darkSteel, mx, ty + 0.064, mz + 0.090, false);
  // 포터필터 스테인리스 핸들
  mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.014, 16), steel, mx, ty + 0.080, mz + 0.106).rotation.x = Math.PI / 2;
  const pfHandle = mesh(new THREE.CylinderGeometry(0.010, 0.012, 0.118, 18), wood, mx, ty + 0.078, mz + 0.172);
  pfHandle.rotation.x = Math.PI / 2;
  // 추출 컵 (작은 유리컵)
  const shotGlass = new THREE.MeshPhysicalMaterial({ color: '#E8F1F4', roughness: 0.06, transparent: true, opacity: 0.5, clearcoat: 1, envMapIntensity: 1.2 });
  mesh(latheGeo([[0, 0], [0.022, 0], [0.028, 0.008], [0.031, 0.046], [0.029, 0.048], [0.025, 0.008], [0, 0.006]]), shotGlass, mx, ty + 0.018, mz + 0.090, false);
  // 상단 컵 워머 플레이트 + 레일
  const topY = ty + 0.034 + 0.200;
  mesh(roundedBoxGeo(0.245, 0.012, 0.215, 0.03, 0.004), steel, mx, topY + 0.008, mz - 0.016);
  for (const rx of [-0.095, 0.095]) {
    const rail = mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.190, 10), steel, mx + rx, topY + 0.030, mz - 0.016, false);
    rail.rotation.x = Math.PI / 2;
  }
  // 워머 위 소형 컵 2개 (겹침) — 따뜻한 세라믹 오프화이트 + 매트 토프
  const warmCup = latheGeo([[0, 0], [0.020, 0], [0.030, 0.004], [0.036, 0.046], [0.038, 0.052], [0.035, 0.054], [0.032, 0.046], [0.026, 0.008], [0, 0.006]]);
  mesh(warmCup, ceramicWarm, mx - 0.038, topY + 0.016, mz - 0.016);
  mesh(warmCup, ceramicTaupe, mx - 0.036, topY + 0.060, mz - 0.016);
  // 압력 게이지
  const gauge = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.010, 24), steel, mx + 0.050, ty + 0.202, mz + 0.082);
  gauge.rotation.x = Math.PI / 2;
  const gface = mesh(new THREE.CircleGeometry(0.018, 24), ceramic, mx + 0.050, ty + 0.202, mz + 0.088, false);
  const gneedle = mesh(new THREE.BoxGeometry(0.0025, 0.013, 0.002), darkSteel, mx + 0.050, ty + 0.207, mz + 0.0895, false);
  gneedle.rotation.z = -0.6;
  // 스팀 완드 (곡선 튜브)
  const wandCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(mx + 0.100, ty + 0.150, mz + 0.060),
    new THREE.Vector3(mx + 0.130, ty + 0.135, mz + 0.085),
    new THREE.Vector3(mx + 0.132, ty + 0.080, mz + 0.105),
    new THREE.Vector3(mx + 0.125, ty + 0.042, mz + 0.112),
  ]);
  mesh(new THREE.TubeGeometry(wandCurve, 24, 0.0042, 8, false), steel, 0, 0, 0, false);
  // 스팀 노브
  const knob = mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.018, 18), darkSteel, mx + 0.100, ty + 0.190, mz + 0.070);
  knob.rotation.z = Math.PI / 2;

  /* ── 세라믹 주전자 (라테 프로파일 + 구스넥 스파우트 + 우드 핸들) ── */
  const kx = cx + 0.295;
  const kz = z - 0.012;
  const kettleProfile = [
    [0.0, 0.0], [0.056, 0.0], [0.064, 0.006], [0.075, 0.038], [0.078, 0.078], [0.073, 0.116],
    [0.060, 0.150], [0.047, 0.172], [0.037, 0.184], [0.034, 0.196],
  ];
  mesh(latheGeo(kettleProfile, 48), ceramic, kx, ty + 0.003, kz);
  mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.012, 28), ceramic, kx, ty + 0.003 + 0.199, kz);
  mesh(new THREE.SphereGeometry(0.013, 18, 12), darkSteel, kx, ty + 0.003 + 0.216, kz);
  const kSpout = new THREE.CatmullRomCurve3([
    new THREE.Vector3(kx - 0.066, ty + 0.075, kz),
    new THREE.Vector3(kx - 0.105, ty + 0.118, kz),
    new THREE.Vector3(kx - 0.128, ty + 0.176, kz),
    new THREE.Vector3(kx - 0.150, ty + 0.194, kz),
  ]);
  mesh(new THREE.TubeGeometry(kSpout, 24, 0.0085, 12, false), ceramic, 0, 0, 0);
  const kHandle = new THREE.CatmullRomCurve3([
    new THREE.Vector3(kx + 0.046, ty + 0.182, kz),
    new THREE.Vector3(kx + 0.106, ty + 0.168, kz),
    new THREE.Vector3(kx + 0.122, ty + 0.102, kz),
    new THREE.Vector3(kx + 0.070, ty + 0.052, kz),
  ]);
  mesh(new THREE.TubeGeometry(kHandle, 28, 0.0085, 12, false), wood, 0, 0, 0);

  /* ── 컵 + 소서 (라테 프로파일) ── */
  const cupProfile = [
    [0.0, 0.0], [0.020, 0.0], [0.031, 0.004], [0.038, 0.048], [0.041, 0.057],
    [0.038, 0.060], [0.035, 0.052], [0.028, 0.008], [0.0, 0.006],
  ];
  const cupGeo = latheGeo(cupProfile, 40);
  const saucerGeo = latheGeo([[0, 0.002], [0.050, 0.002], [0.082, 0.013], [0.088, 0.017], [0.086, 0.011], [0.052, 0.0], [0, 0.0]], 44);
  const coffeeGeo = new THREE.CylinderGeometry(0.030, 0.030, 0.002, 24);
  const cupHandleGeo = new THREE.TorusGeometry(0.013, 0.0042, 8, 18, Math.PI * 1.25);
  const cupSet = (ux, uz, mat, rotY = 0) => {
    const sg = mesh(saucerGeo, mat, ux, ty + 0.002, uz);
    const c = mesh(cupGeo, mat, ux, ty + 0.008, uz);
    mesh(coffeeGeo, coffee, ux, ty + 0.008 + 0.050, uz, false);
    const hnd = mesh(cupHandleGeo, mat, ux + 0.038, ty + 0.008 + 0.031, uz);
    hnd.rotation.z = -0.5; hnd.rotation.y = rotY;
    sg.receiveShadow = true; c.castShadow = true;
  };
  cupSet(cx + 0.045, z + 0.058, ceramic, 0.35);
  cupSet(cx + 0.115, z + 0.030, ceramicBeige, -0.6);
  // 트레이에 놓인 작은 스탠딩 컵 1개 (손님 자리)
  mesh(saucerGeo, ceramic, cx - 0.005, ty + 0.002, z - 0.070);
  const soloCup = mesh(cupGeo, ceramic, cx - 0.005, ty + 0.008, z - 0.070);
  mesh(coffeeGeo, coffee, cx - 0.005, ty + 0.008 + 0.050, z - 0.070, false);
  const soloH = mesh(cupHandleGeo, ceramic, cx - 0.005 + 0.038, ty + 0.008 + 0.031, z - 0.070);
  soloH.rotation.z = -0.5; soloH.rotation.y = 0.2;
  soloCup.castShadow = true;
}

/* 가전이 들어가는 칸 + 돌출 경고 */
function buildBay(parent, idx, x0, wm, b, fz, M) {
  const prod = PRODUCTS[b.productId] || PRODUCTS.empty;
  const H = b.h * MM, D = b.d * MM;
  const x1 = x0 + wm, cx = x0 + wm / 2;
  const backZ = fz - D;
  const zPostFront = fz - 0.025;
  const zLen = zPostFront - backZ;
  const zMid = (zPostFront + backZ) / 2;

  // posts / top / back
  addBox(parent, 0.018, H, zLen, M.cabSide, x0 - 0.009, H / 2, zMid, { cast: false });
  addBox(parent, 0.018, H, zLen, M.cabSide, x1 + 0.009, H / 2, zMid, { cast: false });
  addBox(parent, wm + 0.036, 0.02, zLen, M.cavity, cx, H + 0.01, zMid, { cast: false });
  addBox(parent, wm, H, 0.02, M.cavity, cx, H / 2, backZ - 0.008, { cast: false });
  // dark reveal line just under the top cabinet
  addBox(parent, wm, 0.007, 0.02, M.dark, cx, H + 0.0035, fz - 0.028, { cast: false });

  bayAnchors[idx] = { x: cx, y: H + 0.12, y2: H + 0.29, z: fz - 0.02 };

  if (prod.kind !== 'empty') {
    const fm = buildFridge(prod, b.finish);
    const pd = prod.d * MM, pw = prod.w * MM, ph = prod.h * MM;
    const protrude = Math.max(0, pd - D);
    const fridgeFrontZ = pd <= D ? fz - 0.004 : backZ + pd;
    fm.group.position.set(cx, 0, fridgeFrontZ);
    parent.add(fm.group);
    for (const m of fm.hitMeshes) { m.userData.bay = idx; hitMeshes.push(m); }
    for (const p of fm.pivots) doorPivots.push(p);
    for (const il of fm.innerLights) innerLights.push(il);
    if (protrude > 0.0005) addProtrusion(parent, cx, pw, ph, fz, protrude, x0, x1, H);
  }

  // clickable bay hit plane (empty bays / gaps)
  const hitMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  const hit = new THREE.Mesh(new THREE.PlaneGeometry(wm, H), hitMat);
  hit.position.set(cx, H / 2, fz - 0.03);
  hit.userData.bay = idx;
  parent.add(hit);
  hitMeshes.push(hit);
}

function makeDimSprite(text) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 168;
  const g = c.getContext('2d');
  const pad = 12, r = (168 - pad * 2) / 2;
  g.fillStyle = '#FF3B30';
  g.beginPath();
  g.moveTo(pad + r, pad); g.lineTo(512 - pad - r, pad);
  g.arc(512 - pad - r, 84, r, -Math.PI / 2, Math.PI / 2);
  g.lineTo(pad + r, 168 - pad);
  g.arc(pad + r, 84, r, Math.PI / 2, Math.PI * 1.5);
  g.closePath(); g.fill();
  g.fillStyle = '#fff';
  g.font = '700 92px "NotoKR", "Apple SD Gothic Neo", system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, 88);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }));
}

function addProtrusion(parent, cx, pw, ph, fz, prot, x0, x1, H) {
  const RED = '#FF3B30';
  const mm = Math.round(prot * 1000);
  const bandMat = new THREE.MeshBasicMaterial({ color: RED, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const edgeMat = new THREE.MeshBasicMaterial({ color: RED, toneMapped: false });
  const lineMat = new THREE.LineBasicMaterial({ color: RED, transparent: true, opacity: 0.98, toneMapped: false });
  const zC = fz + prot / 2, th = 0.006;

  // 1) 돌출부 측면 밴드(좌/우) + 상단 스트립 — 전면 도어는 깨끗하게 유지
  const sl = addBox(parent, th, ph, prot, bandMat, cx - pw / 2 - th / 2, ph / 2 + 0.003, zC, { cast: false, receive: false });
  const sr = addBox(parent, th, ph, prot, bandMat, cx + pw / 2 + th / 2, ph / 2 + 0.003, zC, { cast: false, receive: false });
  const tp = addBox(parent, pw + th * 2, th, prot, bandMat, cx, ph + 0.003 + th / 2, zC, { cast: false, receive: false });
  sl.renderOrder = sr.renderOrder = tp.renderOrder = 4;

  // 2) 밝은 #FF3B30 솔리드 외곽 와이어프레임
  const boxGeo = new THREE.BoxGeometry(pw + th * 2, ph + th, prot);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), lineMat);
  edges.position.set(cx, ph / 2 + 0.003, zC);
  edges.renderOrder = 5;
  parent.add(edges);
  // 굵은 프론트 외곽 바 (얇은 1px 선을 보강하는 크리스프 아웃라인)
  const bar = 0.008, zF = fz + prot + 0.004;
  addBox(parent, pw + bar * 2, bar, 0.008, edgeMat, cx, ph + bar / 2, zF, { cast: false, receive: false });
  addBox(parent, pw + bar * 2, bar, 0.008, edgeMat, cx, bar / 2 + 0.001, zF, { cast: false, receive: false });
  addBox(parent, bar, ph + bar, 0.008, edgeMat, cx - pw / 2 - bar / 2, ph / 2 + 0.003, zF, { cast: false, receive: false });
  addBox(parent, bar, ph + bar, 0.008, edgeMat, cx + pw / 2 + bar / 2, ph / 2 + 0.003, zF, { cast: false, receive: false });

  // 3) 점선 기준 프레임 (칸 개구부 · 돌출된 냉장고 전면)
  const pts = [];
  const pushRect = (xa, xb, ya, yb, z) => {
    pts.push(
      new THREE.Vector3(xa, ya, z), new THREE.Vector3(xb, ya, z),
      new THREE.Vector3(xb, ya, z), new THREE.Vector3(xb, yb, z),
      new THREE.Vector3(xb, yb, z), new THREE.Vector3(xa, yb, z),
      new THREE.Vector3(xa, yb, z), new THREE.Vector3(xa, ya, z)
    );
  };
  pushRect(x0, x1, 0.010, H, fz + 0.008);
  pushRect(cx - pw / 2, cx + pw / 2, 0.010, ph, fz + prot + 0.008);
  const dash = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineDashedMaterial({ color: RED, dashSize: 0.035, gapSize: 0.022, toneMapped: false })
  );
  dash.computeLineDistances();
  parent.add(dash);

  // 4) 바닥 치수선 + 양방향 화살표 (캐비닛 앞면 기준선 → 돌출 전면)
  const yF = 0.012;
  const ax = cx - pw / 2 - 0.115;
  addBox(parent, 0.007, 0.004, prot + 0.07, edgeMat, ax, yF, zC, { cast: false, receive: false });
  const coneGeo = new THREE.ConeGeometry(0.024, 0.072, 18);
  const aF = new THREE.Mesh(coneGeo, edgeMat);
  aF.rotation.x = Math.PI / 2; aF.position.set(ax, yF, fz + prot + 0.036); parent.add(aF);
  const aB = new THREE.Mesh(coneGeo, edgeMat);
  aB.rotation.x = -Math.PI / 2; aB.position.set(ax, yF, fz - 0.036); parent.add(aB);
  // 연장 틱: 냉장고 모서리 ↔ 치수선
  addBox(parent, 0.112, 0.004, 0.008, edgeMat, ax + 0.052, yF, fz, { cast: false, receive: false });
  addBox(parent, 0.112, 0.004, 0.008, edgeMat, ax + 0.052, yF, fz + prot, { cast: false, receive: false });
  // 바닥 점선: 캐비닛 앞면 기준선 · 돌출 전면선
  const dpts = [
    new THREE.Vector3(x0 - 0.12, yF, fz), new THREE.Vector3(x1 + 0.10, yF, fz),
    new THREE.Vector3(x0 - 0.12, yF, fz + prot), new THREE.Vector3(x1 + 0.10, yF, fz + prot),
  ];
  const floorDash = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(dpts),
    new THREE.LineDashedMaterial({ color: RED, dashSize: 0.04, gapSize: 0.03, toneMapped: false })
  );
  floorDash.computeLineDistances();
  parent.add(floorDash);

  // 5) 치수 라벨 스프라이트 (170mm) — 밝은 바닥 타일 위, 돌출 전면 모서리 앞·바깥(+x,+z)에 배치해
  //    어두운 토킥/걸레받이 선·치수선과 겹치지 않게 함 (데스크톱 측면/대각선 · 모바일 360px 공통)
  const sprite = makeDimSprite(`${mm}mm`);
  sprite.position.set(ax + 0.22, 0.06, fz + prot + 0.34);
  sprite.scale.set(0.32, 0.105, 1);
  parent.add(sprite);
}

/* ─────────────── FRIDGE BUILDER ─────────────── */
function buildFridge(prod, finishId) {
  const f = FINISH[finishId] || FINISH[prod.finish] || FINISH.satin;
  const w = prod.w * MM, d = prod.d * MM, h = prod.h * MM;
  const doorCount = prod.doors != null ? prod.doors : (KIND_DOORS[prod.kind] ?? 1);  // 1도어 / 2도어 / 4도어 분기 기준
  const g = new THREE.Group();

  const isGlass = prod.surface === 'glass';
  const doorMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(f.hex),
    roughness: isGlass ? 0.20 : 0.42,
    metalness: isGlass ? 0.0 : 0.55,
    clearcoat: isGlass ? 0.72 : 0.12,
    clearcoatRoughness: 0.12,
    sheen: isGlass ? 0.35 : 0.0,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color(isGlass ? '#FFFFFF' : '#D8D2C8'),
    envMapIntensity: isGlass ? 1.15 : 0.85,
  });
  const bevelMat = new THREE.MeshStandardMaterial({ color: '#1B1A18', roughness: 0.42, metalness: 0.45 });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#181715', roughness: 0.48, metalness: 0.4 });
  const grooveMat = new THREE.MeshStandardMaterial({ color: '#1C1B19', roughness: 0.72, metalness: 0.2 });
  const anodMat = new THREE.MeshStandardMaterial({ color: '#1C1B19', roughness: 0.30, metalness: 0.8 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1D1C1B', roughness: 0.55, metalness: 0.25 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#151515', roughness: 0.35, metalness: 0.6 });
  const linerMat = new THREE.MeshStandardMaterial({ color: '#E4E4E0', roughness: 0.82 });
  const kickMat = new THREE.MeshStandardMaterial({ color: '#141312', roughness: 0.5, metalness: 0.3 });
  const footMat = new THREE.MeshStandardMaterial({ color: '#2B2926', roughness: 0.45, metalness: 0.55 });
  const shelfMat = new THREE.MeshPhysicalMaterial({ color: '#C7E4EF', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.52, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.3, side: THREE.DoubleSide, depthWrite: false });
  const silverMat = new THREE.MeshStandardMaterial({ color: '#C9D0D5', roughness: 0.24, metalness: 0.9, envMapIntensity: 1.15 });
  const binMat = new THREE.MeshPhysicalMaterial({ color: '#B7D0DA', roughness: 0.32, metalness: 0, transparent: true, opacity: 0.58, clearcoat: 0.5, clearcoatRoughness: 0.18, envMapIntensity: 0.95 });
  const binLipMat = new THREE.MeshStandardMaterial({ color: '#D5DEE2', roughness: 0.3, metalness: 0.55, envMapIntensity: 1.0 });
  const ledMat = new THREE.MeshBasicMaterial({ color: '#FFF7E8', toneMapped: false });
  const sheenMat = new THREE.MeshBasicMaterial({ map: tex.sheen, transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false });

  /* ── 본체 (토킥 · 레벨링 피트 위로 살짝 띄움) ── */
  const FOOT_H = 0.05;
  const body = new THREE.Group();
  body.position.y = FOOT_H;
  g.add(body);

  const shellT = 0.018;
  const bw = w - 0.004, bh = h - FOOT_H - 0.002;
  const bzFront = -0.036;
  const bd = d - 0.056;
  const byC = bh / 2, bzC = bzFront - bd / 2;

  // hollow shell
  addBox(body, shellT, bh, bd, darkMat, -(bw - shellT) / 2, byC, bzC);
  addBox(body, shellT, bh, bd, darkMat, +(bw - shellT) / 2, byC, bzC);
  addBox(body, bw, shellT, bd, darkMat, 0, bh - shellT / 2, bzC);
  addBox(body, bw, shellT, bd, darkMat, 0, shellT / 2, bzC);
  addBox(body, bw - shellT * 2, bh - shellT * 2, shellT, darkMat, 0, byC, bzFront - bd + shellT / 2);

  // interior liner
  const iw = bw - shellT * 2, ih = bh - shellT * 2;
  const izBack = bzFront - bd + shellT;
  addBox(body, iw, ih, 0.004, linerMat, 0, byC, izBack + 0.004, { cast: false });
  addBox(body, 0.004, ih, bd - shellT * 2, linerMat, -(bw / 2 - shellT - 0.002), byC, bzC, { cast: false });
  addBox(body, 0.004, ih, bd - shellT * 2, linerMat, +(bw / 2 - shellT - 0.002), byC, bzC, { cast: false });
  addBox(body, iw, 0.004, bd - shellT * 2, linerMat, 0, shellT + 0.002, bzC, { cast: false });
  addBox(body, iw, 0.004, bd - shellT * 2, linerMat, 0, bh - shellT - 0.002, bzC, { cast: false });

  // 진한 토킥 + 4개 레벨링 피트 (실제 설치된 가전처럼 띄워 보임)
  const kickD = Math.max(0.06, d - 0.19);
  addBox(g, w - 0.07, 0.032, kickD, kickMat, 0, 0.018, -0.085 - kickD / 2, { cast: false });
  for (const sx of [-1, 1]) for (const sz of [-0.058, -(d - 0.078)]) {
    const ft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.018, 16), footMat);
    ft.position.set(sx * (w / 2 - 0.055), FOOT_H - 0.010, sz);
    g.add(ft);
  }

  /* ── 블랙 섀시 프레임 + 개별 글라스 도어 ── */
  const eg = 0.012;   // 외곽 리빌 (검정 프레임)
  const gap = 0.008;  // 도어 사이 세로 간격
  const frameZ = -0.028, frameD = 0.016;
  // perimeter chassis ring
  addBox(body, bw, eg, frameD, frameMat, 0, bh - eg / 2, frameZ, { cast: false });
  addBox(body, bw, eg, frameD, frameMat, 0, eg / 2, frameZ, { cast: false });
  addBox(body, eg, bh, frameD, frameMat, -bw / 2 + eg / 2, byC, frameZ, { cast: false });
  addBox(body, eg, bh, frameD, frameMat, bw / 2 - eg / 2, byC, frameZ, { cast: false });

  const pivots = [], hits = [];

  // 도어 1장: 다크 비벨 베이스 + 살짝 도드라진 글라스 패널 + 스튜디오 셰인 + 밝은 내피(라이너)
  const swingDoor = (hx, y0, dw, dh, dir, max = DOOR_OPEN_MAX) => {
    const pivot = new THREE.Group();
    pivot.position.set(hx, y0, 0);
    body.add(pivot);
    const cxp = dir < 0 ? dw / 2 : -dw / 2;
    addBox(pivot, dw, dh, 0.022, bevelMat, cxp, dh / 2, -0.019, { cast: false });
    const glass = addBox(pivot, dw - 0.008, dh - 0.008, 0.010, doorMat, cxp, dh / 2, -0.005);
    // 문 안쪽 라이너 (실제 냉장고 내피처럼 밝은 회색)
    addBox(pivot, dw - 0.014, dh - 0.014, 0.003, linerMat, cxp, dh / 2, -0.0305, { cast: false, receive: false });
    if (isGlass) {
      const sheen = new THREE.Mesh(new THREE.PlaneGeometry(dw - 0.012, dh - 0.012), sheenMat);
      sheen.position.set(cxp, dh / 2, 0.0012);
      sheen.renderOrder = 1;
      pivot.add(sheen);
    }
    pivots.push({ obj: pivot, type: 'swing', dir, max });
    hits.push(glass);
    return { pivot, mesh: glass, cx: cxp, dw, dh, dir };
  };

  // 도어 자유단(문 중앙 쪽) 안쪽 가스켓 — 문 닫힘 시 중앙 틈으로 내부가 비치지 않게.
  // 도어와 함께 열리므로 문을 열면 중앙 막대(멀리언)처럼 남지 않는다.
  const addFreeEdgeGasket = (d) => {
    const gx = d.dir < 0 ? d.dw + 0.0015 : -d.dw - 0.0015;
    addBox(d.pivot, 0.0075, d.dh - 0.004, 0.016, frameMat, gx, d.dh / 2, -0.021, { cast: false, receive: false });
  };

  // 1도어 도어용 세로 엣지 손잡이: 자유단 쪽에 파인 슬림 세로 홈 + 아노다이징 트림 (가로 분할선 없음)
  const addEdgeHandle = (pivot, cxp, dw, dh, side = 1) => {
    const hh = dh * 0.64, hy = dh * 0.5;
    const hx = cxp + side * (dw / 2 - 0.046);
    addBox(pivot, 0.015, hh, 0.005, grooveMat, hx, hy, -0.0006, { cast: false, receive: false });
    addBox(pivot, 0.005, hh, 0.006, anodMat, hx - side * 0.010, hy, -0.0003, { cast: false, receive: false });
  };

  // 도어 안쪽 빈 포켓 (문 열면 보이는 랙)
  const addDoorBins = (pivot, cxp, dw, dh) => {
    if (dw < 0.30 || dh < 0.45) return;
    const bw2 = dw - 0.055, depth = 0.052;
    const zb = -0.032;                 // 라이너 바깥면
    const zc = zb - depth / 2;
    for (const yb of [dh * 0.30, dh * 0.62]) {
      addBox(pivot, bw2, 0.008, depth, binMat, cxp, yb, zc, { cast: false, receive: false });
      addBox(pivot, bw2, 0.036, 0.006, binMat, cxp, yb + 0.022, zb - depth + 0.003, { cast: false, receive: false });
      addBox(pivot, 0.006, 0.036, depth, binMat, cxp - bw2 / 2 + 0.003, yb + 0.022, zc, { cast: false, receive: false });
      addBox(pivot, 0.006, 0.036, depth, binMat, cxp + bw2 / 2 - 0.003, yb + 0.022, zc, { cast: false, receive: false });
      addBox(pivot, bw2, 0.006, 0.010, binLipMat, cxp, yb + 0.041, zb - depth + 0.004, { cast: false });
    }
  };

  // 강화유리 선반 (연한 시안-화이트 + 헤어라인 실버 전면 트림)
  const zShelfF = -0.094, zShelfB = izBack + 0.018;
  const shelf = (y) => {
    const sd = zShelfF - zShelfB, zc = (zShelfF + zShelfB) / 2;
    const pane = addBox(body, iw - 0.010, 0.006, sd, shelfMat, 0, y, zc, { cast: false, receive: false });
    pane.renderOrder = 2;
    addBox(body, iw - 0.010, 0.011, 0.012, silverMat, 0, y, zShelfF - 0.004, { cast: false });
    addBox(body, iw - 0.010, 0.003, 0.005, silverMat, 0, y + 0.005, zShelfF + 0.0015, { cast: false, receive: false });
  };

  // 하단 크리스퍼(채소) 드로어 2개 — 반투명 프로스트 빈 + 손잡이 립
  const addCrispers = (yBase, zoneH) => {
    const zF = -0.098, zB = izBack + 0.022;
    const dd = zF - zB, zc = (zF + zB) / 2;
    const dw2 = (iw - 0.026) / 2;
    const dh2 = Math.min(0.27, zoneH * 0.70);
    for (const s of [-1, 1]) {
      const x = s * (dw2 / 2 + 0.0065);
      const bin = addBox(body, dw2, dh2, dd, binMat, x, yBase + dh2 / 2, zc, { cast: false, receive: false });
      bin.renderOrder = 2;
      addBox(body, dw2 + 0.004, 0.010, 0.016, binLipMat, x, yBase + dh2 - 0.004, zF + 0.002, { cast: false });
      addBox(body, dw2 * 0.52, 0.016, 0.008, grooveMat, x, yBase + dh2 - 0.046, zF + 0.002, { cast: false });
      addBox(body, dw2 * 0.52, 0.005, 0.010, binLipMat, x, yBase + dh2 - 0.031, zF + 0.004, { cast: false });
      // 세로 엣지 하이라이트 (두 드로어 구분)
      addBox(body, 0.006, dh2, 0.012, binLipMat, x - dw2 / 2 + 0.003, yBase + dh2 / 2, zF + 0.001, { cast: false });
      addBox(body, 0.006, dh2, 0.012, binLipMat, x + dw2 / 2 - 0.003, yBase + dh2 / 2, zF + 0.001, { cast: false });
    }
  };

  // 은은한 병 실루엣 액센트 (과하지 않게)
  const addBottles = (y, xs) => {
    const tints = ['#9DB7A8', '#B9C7D6', '#D7B78F'];
    xs.forEach((bx, i) => {
      const mat = new THREE.MeshPhysicalMaterial({ color: tints[i % 3], roughness: 0.12, metalness: 0, transparent: true, opacity: 0.55, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.1 });
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.029, 0.165, 20), mat);
      b.position.set(bx, y + 0.003 + 0.0825, zShelfF - 0.115);
      body.add(b);
      const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.050, 16), mat);
      nk.position.set(bx, y + 0.003 + 0.190, zShelfF - 0.115);
      body.add(nk);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.016, 12), silverMat);
      cap.position.set(bx, y + 0.003 + 0.222, zShelfF - 0.115);
      body.add(cap);
    });
  };

  // 손잡이 홈 (가로 24mm) — 어두운 홈 + 아노다이징 다크 트림 스트립
  const handlePocket = (mid) => {
    const pocketH = 0.024;
    // 칸막이 밴드 (문 열면 보이는 상·하칸 구분 섀시)
    addBox(body, iw, 0.034, (bzFront - 0.030) - izBack - 0.06, frameMat, 0, mid, bzC + 0.012, { cast: false, receive: false });
    // 손잡이 홈의 깊은 그림자 바닥 (도어 앞면에서 20mm 안쪽)
    addBox(body, bw - eg * 2, pocketH, 0.024, grooveMat, 0, mid, -0.032, { cast: false, receive: false });
    // 아노다이징 다크 트림 스트립 (홈 아래쪽 립에 슬림하게)
    addBox(body, bw - eg * 2 - 0.002, 0.007, 0.010, anodMat, 0, mid - pocketH / 2 + 0.0045, -0.0145, { cast: false });
    return pocketH;
  };

  const addInteriorLight = () => {
    addBox(body, iw - 0.12, 0.014, 0.050, ledMat, 0, bh - 0.062, bzFront - 0.088, { cast: false, receive: false });
  };

  if (prod.kind === 'f4' && doorCount === 4) {
    const mid = bh * 0.49;
    const pocketH = 0.024;
    const dw = (bw - eg * 2 - gap) / 2;
    const upperBottom = mid + pocketH / 2;
    const lowerTop = mid - pocketH / 2;
    const uh = bh - eg - upperBottom;
    const lh = lowerTop - eg;
    const dUL = swingDoor(-bw / 2 + eg, upperBottom, dw, uh, -1);
    const dUR = swingDoor(+bw / 2 - eg, upperBottom, dw, uh, +1);
    const dLL = swingDoor(-bw / 2 + eg, eg, dw, lh, -1);
    const dLR = swingDoor(+bw / 2 - eg, eg, dw, lh, +1);
    for (const d of [dUL, dUR, dLL, dLR]) { addDoorBins(d.pivot, d.cx, d.dw, d.dh); addFreeEdgeGasket(d); }
    // v1.2: 상칸 좌우 도어 사이 세로 멀리언 제거 — 프렌치도어는 문을 열면 좌우가 뚫려 있다.
    // 상칸(냉장)·하칸(냉동)을 나누는 가로 선반/중간 바닥(handlePocket)만 유지.
    handlePocket(mid);
    // 상칸 선반 2단 + 병 액센트
    shelf(upperBottom + uh * 0.32);
    shelf(upperBottom + uh * 0.64);
    addBottles(upperBottom + uh * 0.32, [-0.19, -0.115, -0.04]);
    // 하칸: 크리스퍼 2개 + 선반 1단
    addCrispers(shellT + 0.010, lh * 0.40);
    shelf(lh * 0.66);
    addInteriorLight();
  } else if (prod.kind === 'f1' && doorCount === 1) {
    // v1.2: 1도어 김치냉장고 — 상·하로 쪼개지 않은 풀하이트 수직 단일 도어 + 세로 엣지 손잡이
    const dw = bw - eg * 2;
    const dh = bh - eg * 2;
    const d = swingDoor(-bw / 2 + eg, eg, dw, dh, -1);
    addDoorBins(d.pivot, d.cx, d.dw, d.dh);
    addEdgeHandle(d.pivot, d.cx, d.dw, d.dh, +1);
    shelf(bh * 0.32);
    shelf(bh * 0.60);
    shelf(bh * 0.80);
    addCrispers(shellT + 0.010, bh * 0.36);
    addInteriorLight();
  } else if (prod.kind === 'side' && doorCount === 2) {
    const dw = (bw - eg * 2 - gap) / 2;
    const dL = swingDoor(-bw / 2 + eg, eg, dw, bh - eg * 2, -1);
    const dR = swingDoor(+bw / 2 - eg, eg, dw, bh - eg * 2, +1);
    for (const d of [dL, dR]) addDoorBins(d.pivot, d.cx, d.dw, d.dh);
    addBox(body, gap + 0.004, bh - eg * 2, frameD, frameMat, 0, byC, frameZ, { cast: false });
    shelf(bh * 0.60); shelf(bh * 0.42); shelf(bh * 0.26);
    addCrispers(shellT + 0.010, bh * 0.16);
    addInteriorLight();
  } else if (prod.kind === 'f3' && doorCount === 3) {
    const dy = bh * 0.33;
    const pocketH = 0.024;
    const dw = (bw - eg * 2 - gap) / 2;
    const dUL = swingDoor(-bw / 2 + eg, dy + pocketH / 2, dw, bh - eg - (dy + pocketH / 2), -1);
    const dUR = swingDoor(+bw / 2 - eg, dy + pocketH / 2, dw, bh - eg - (dy + pocketH / 2), +1);
    for (const d of [dUL, dUR]) addDoorBins(d.pivot, d.cx, d.dw, d.dh);
    addBox(body, gap + 0.004, bh - dy - eg * 2, frameD, frameMat, 0, (bh + dy) / 2 + eg / 2, frameZ, { cast: false });
    handlePocket(dy);
    // freezer drawer (slides out)
    const dp = new THREE.Group();
    body.add(dp);
    const dhF = dy - pocketH / 2 - eg;
    addBox(dp, bw - eg * 2, dhF, 0.022, bevelMat, 0, eg + dhF / 2, -0.019, { cast: false });
    const dm = addBox(dp, bw - eg * 2 - 0.008, dhF - 0.008, 0.010, doorMat, 0, eg + dhF / 2, -0.005);
    hits.push(dm);
    pivots.push({ obj: dp, type: 'slide', dir: 1, max: 0.34 });
    addBox(dp, bw - 0.09, 0.03, d * 0.5, linerMat, 0, eg + dhF * 0.16, -0.035 - d * 0.27, { cast: false });
    addBox(dp, bw - 0.09, 0.16, 0.02, linerMat, 0, eg + dhF * 0.16 + 0.08, -0.035 - d * 0.52, { cast: false });
    shelf(dy + (bh - dy) * 0.38); shelf(dy + (bh - dy) * 0.70);
    addInteriorLight();
  } else if (prod.kind === 'wine') {
    const fw = bw - eg * 2, fh = bh - eg * 2, bar = 0.034;
    const pivot = new THREE.Group();
    pivot.position.set(-bw / 2 + eg, eg, 0);
    body.add(pivot);
    addBox(pivot, bar, fh, 0.036, trimMat, bar / 2, fh / 2, -0.018);
    addBox(pivot, bar, fh, 0.036, trimMat, fw - bar / 2, fh / 2, -0.018);
    addBox(pivot, fw, bar, 0.036, trimMat, fw / 2, bar / 2, -0.018);
    addBox(pivot, fw, bar, 0.036, trimMat, fw / 2, fh - bar / 2, -0.018);
    const glassMat = new THREE.MeshPhysicalMaterial({ color: '#221D19', roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.58, clearcoat: 1, envMapIntensity: 1.3 });
    const pane = addBox(pivot, fw - bar * 2 + 0.012, fh - bar * 2 + 0.012, 0.006, glassMat, fw / 2, fh / 2, -0.016, { cast: false });
    addBox(pivot, 0.016, 0.42, 0.02, trimMat, fw - 0.02, fh * 0.52, 0.012);
    pivots.push({ obj: pivot, type: 'swing', dir: -1, max: DOOR_OPEN_MAX });
    hits.push(pane);
    // racks + bottles
    const wood = new THREE.MeshStandardMaterial({ map: tex.oak, roughness: 0.65 });
    const bottleMat = new THREE.MeshPhysicalMaterial({ color: '#1E3322', roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.9 });
    const bx = (iw - 0.08) / 4;
    for (let r = 0; r < 4; r++) {
      const ry = 0.10 + r * (ih - 0.2) / 4;
      addBox(body, iw - 0.02, 0.014, 0.05, wood, 0, ry, bzC, { cast: false });
      for (let c = 0; c < 4; c++) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, bd * 0.62, 14), bottleMat);
        b.rotation.x = Math.PI / 2;
        b.position.set(-iw / 2 + 0.07 + c * bx, ry + 0.045, bzC - 0.02);
        body.add(b);
      }
    }
  }

  const innerLight = new THREE.PointLight('#FFF7E8', 0, 2.2, 2);
  innerLight.position.set(0, bh * 0.62, -d * 0.45);
  body.add(innerLight);
  const topLight = new THREE.PointLight('#ECF7FF', 0, 2.0, 2);
  topLight.position.set(0, bh - 0.20, bzFront - 0.16);
  body.add(topLight);

  return {
    group: g, pivots, hitMeshes: hits,
    innerLights: [{ light: innerLight, max: 0.62 }, { light: topLight, max: 0.44 }],
  };
}

/* ═══════════════════════════════════════════════════════════════════════════
   씬 프로필: 영통자이 센트럴파크 84A 전용 주방 (v3.2 · 2026-12-23)
   원본 도면(청약홈 109A㎡ 확장A형 = 84A · 전용 84.92㎡) 평면 스크린샷을 픽셀로 실측해 만든 전용 씬.
   오산세교 84B 씬(buildRoom/buildCorridor)과 코드·좌표를 공유하지 않는다.
   · 1px = 11.76mm (냉장고장 패널 폭 140px = 1,646mm 기준 · 실측 전 · 예시 치수)
   · 카메라: 식당(서쪽)에서 냉장고장(동쪽 벽면) 정면을 바라봄 → 화면 왼쪽 = 북, 오른쪽 = 남
   · 냉장고장: 동측 벽면 한 면(x −823..+823 = 1,646mm), 정면이 서쪽(식당·거실)을 향한다
   · 왼쪽(북): 다용도실 문(북측 문틀 힌지, 다용도실 안쪽으로 열림) — 도면처럼 알코브 바로 왼쪽
   · 주방: 북측 벽(왼쪽 벽) 싱크대 2.16m + 서측 벽(알파룸 벽) 인덕션 조리대 + 남측 회귀(펜인슐라) = ㄷ자 주방
   · 오른쪽(남): 안방 문(북측 문틀 힌지, 안방 안쪽으로 열림) + 안방 서측 벽
     — 오산세교 84B의 '오른쪽 열린 복도 · 욕실1 문'은 84A 도면에 없다 (욕실2·파우더룸·안방은 벽 뒤 동측)
   · 주방 남쪽은 벽 없이 거실로 열림
   ═══════════════════════════════════════════════════════════════════════════ */
const YT84A = {
  alcoveHalf: 0.823,          // 1,646 / 2
  leftWallX: -2.123,          // 북측 벽(왼쪽 벽) — 알코브 왼끝에서 1.30m (기둥 90 + 문 600 + 벽 610)
  rightEndX: 2.55,            // 안방 서측 벽 오른쪽 끝(장면 오른쪽 경계)
  wallT: 0.05,
  utilDoor: { x0: -1.517, x1: -0.917, top: 2.10 },   // 폭 600 · 북측 문틀 힌지
  bedDoor:  { x0: 0.941,  x1: 1.501,  top: 2.10 },   // 폭 560 · 북측 문틀 힌지
  utilRoom: { southX: -0.941, zBack: -1.52 },
  bedRoom:  { northX: 0.823,  zBack: -1.50 },
  northCounter: { z1: 2.155, depth: 0.60, top: 0.906 },
  sink:    { z0: 0.93, z1: 1.33, x0: -2.04, x1: -1.68 },
  drain:   { z0: 1.40, z1: 1.68 },
  winKitchen: { z0: 1.19, z1: 2.06, y0: 1.05, y1: 2.15 },
  winUtil:    { z0: -0.16, z1: -0.76, y0: 1.05, y1: 2.15 },
  shaft:   { x0: -2.123, x1: -1.67, z0: -0.82, z1: -1.48 },
  westCounter: { x0: -2.123, x1: -0.176, z0: 2.155, z1: 2.743 },
  peninsula:   { x0: -0.565, x1: -0.176, z0: 1.414, z1: 2.155 },
  cooktop: { x0: -1.294, x1: -0.823, z0: 2.19, z1: 2.48 },
};
const YT84A_W = YT84A.rightEndX - YT84A.leftWallX;            // 4.673m

/* 영통자이 84A 방 + 동측 벽면(z=0) + 문 2개 + ㄷ자 주방 조리대 */
function buildYT84ARoom(parent, fz, M) {
  const H = CEIL_H, C = YT84A, WT = C.wallT;
  const lx = C.leftWallX, rx = C.rightEndX;
  const topY = C.northCounter.top;
  const matUtilFloor = new THREE.MeshStandardMaterial({ color: '#D7D4CE', roughness: 0.92 });
  const matUtilWall = new THREE.MeshStandardMaterial({ color: '#E4E1DA', roughness: 0.94 });
  const matBedFloor = new THREE.MeshStandardMaterial({ color: '#D2C2A4', roughness: 0.86 });
  const matGlow = new THREE.MeshBasicMaterial({ color: '#FFFDF7', toneMapped: false });

  /* ── 바닥(강마루) · 천장(2,300) ── */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), M.floor);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 3.0); floor.receiveShadow = true; parent.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), M.ceil);
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, 3.0); parent.add(ceil);

  /* ── 동측(뒤) 벽면 z = 0 — 두께 50mm 는 뒤(−z)로 ── */
  const wallZ0 = (x0, x1, y0, y1, z = -WT / 2, t = WT, mat = M.wallMatte) =>
    addBox(parent, x1 - x0, y1 - y0, t, mat, (x0 + x1) / 2, (y0 + y1) / 2, z, { cast: false });
  wallZ0(lx, C.utilDoor.x0, 0, H);                          // 왼쪽 벽 코너 ~ 다용도실 문
  wallZ0(C.utilDoor.x0, C.utilDoor.x1, C.utilDoor.top, H);  // 다용도실 문 상부 린텔
  wallZ0(C.utilDoor.x1, C.bedDoor.x0, 0, H);               // 다용도실 문 ~ 안방 문 (알코브 뒤)
  wallZ0(C.bedDoor.x0, C.bedDoor.x1, C.bedDoor.top, H);     // 안방 문 상부 린텔
  wallZ0(C.bedDoor.x1, rx, 0, H);                          // 안방 서측 벽 — 오른쪽은 열린 복도가 아니라 벽이다

  /* ── 북측(왼쪽) 벽 x = leftWallX: z = 다용도실 뒤 ~ 서측 조리대 끝(2.743) ── */
  const zWallEnd = C.westCounter.z1;
  addBox(parent, WT, H, zWallEnd - C.utilRoom.zBack, M.wallMatte, lx - WT / 2, H / 2, (zWallEnd + C.utilRoom.zBack) / 2, { cast: false });
  addBox(parent, 0.014, 0.09, zWallEnd, M.trim, lx + 0.007, 0.045, zWallEnd / 2, { cast: false });

  /* 왼쪽 벽 창 (밝은 주광 패널 + 화이트 창틀) */
  const winOnLeft = (w) => {
    const zc = (w.z0 + w.z1) / 2, yc = (w.y0 + w.y1) / 2, wz = Math.abs(w.z1 - w.z0), wy = w.y1 - w.y0;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(wz, wy), matGlow);
    pane.rotation.y = Math.PI / 2;
    pane.position.set(lx + 0.002, yc, zc);
    parent.add(pane);
    const ft = 0.045, fd = 0.06, fx = lx + fd / 2 - 0.01;
    addBox(parent, fd, ft, wz + ft * 2, M.trim, fx, w.y1 + ft / 2, zc, { cast: false });
    addBox(parent, fd, ft, wz + ft * 2, M.trim, fx, w.y0 - ft / 2, zc, { cast: false });
    addBox(parent, fd, wy + ft * 2, ft, M.trim, fx, yc, w.z1 + ft / 2, { cast: false });
    addBox(parent, fd, wy + ft * 2, ft, M.trim, fx, yc, w.z0 - ft / 2, { cast: false });
    addBox(parent, fd * 0.7, wy, 0.035, M.trim, fx, yc, zc, { cast: false });
  };
  winOnLeft(C.winKitchen);
  winOnLeft(C.winUtil);

  /* ── 다용도실 (냉장고장 왼쪽 · 문 뒤) ── */
  {
    const u = C.utilRoom, wX = u.southX - lx, dZ = -u.zBack;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(wX, dZ), matUtilFloor);
    f.rotation.x = -Math.PI / 2; f.position.set((lx + u.southX) / 2, 0.002, u.zBack / 2); parent.add(f);
    addBox(parent, WT, H, dZ, matUtilWall, u.southX + WT / 2, H / 2, u.zBack / 2, { cast: false });
    addBox(parent, wX + WT, H, WT, matUtilWall, (lx + u.southX) / 2, H / 2, u.zBack - WT / 2, { cast: false });
    // 도면의 X 표시 덕트 샤프트 (안쪽 모서리)
    const sh = C.shaft;
    addBox(parent, sh.x1 - sh.x0, H, sh.z0 - sh.z1, matUtilWall, (sh.x0 + sh.x1) / 2, H / 2, (sh.z0 + sh.z1) / 2, { cast: false });
    const pl = new THREE.PointLight('#FFF1DC', 1.5, 3.2, 2);
    pl.position.set((lx + u.southX) / 2, 2.0, u.zBack / 2); parent.add(pl);
  }

  /* ── 안방 (안방 문 뒤 · 안방 북벽 x = 0.823 / 안방 서측 벽은 위 wallZ0) ── */
  {
    const b = C.bedRoom, wX = rx - b.northX, dZ = -b.zBack;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(wX, dZ), matBedFloor);
    f.rotation.x = -Math.PI / 2; f.position.set((b.northX + rx) / 2, 0.002, b.zBack / 2); parent.add(f);
    addBox(parent, WT, H, dZ, matUtilWall, b.northX + WT / 2, H / 2, b.zBack / 2, { cast: false });
    addBox(parent, wX + WT, H, WT, matUtilWall, (b.northX + rx) / 2, H / 2, b.zBack - WT / 2, { cast: false });
    addBox(parent, WT, H, dZ, matUtilWall, rx - WT / 2, H / 2, b.zBack / 2, { cast: false });
    const pl = new THREE.PointLight('#FFE9CC', 1.4, 3.4, 2);
    pl.position.set((b.northX + rx) / 2, 2.0, b.zBack / 2); parent.add(pl);
  }

  /* ── 문틀 · 열린 문짝 (힌지 = 북측 문틀, 안쪽(−z)으로 열림) ── */
  const doorSet = (d, leafW, angleDeg) => {
    const fT = 0.055, leafH = d.top - 0.055;
    addBox(parent, fT, d.top + fT, WT + 0.04, M.trim, d.x0 - fT / 2 + 0.008, (d.top + fT) / 2, -WT / 2, { cast: false });
    addBox(parent, fT, d.top + fT, WT + 0.04, M.trim, d.x1 + fT / 2 - 0.008, (d.top + fT) / 2, -WT / 2, { cast: false });
    addBox(parent, d.x1 - d.x0 + fT * 2, fT, WT + 0.04, M.trim, (d.x0 + d.x1) / 2, d.top + fT / 2 - 0.004, -WT / 2, { cast: false });
    addBox(parent, fT, d.top + fT, 0.016, M.trim, d.x0 - fT / 2 + 0.008, (d.top + fT) / 2, 0.008, { cast: false });
    addBox(parent, fT, d.top + fT, 0.016, M.trim, d.x1 + fT / 2 - 0.008, (d.top + fT) / 2, 0.008, { cast: false });
    addBox(parent, d.x1 - d.x0 + fT * 2, fT, 0.016, M.trim, (d.x0 + d.x1) / 2, d.top + fT / 2 - 0.004, 0.008, { cast: false });
    const g = new THREE.Group();
    g.position.set(d.x0 + 0.012, 0, -0.045);
    g.rotation.y = THREE.MathUtils.degToRad(angleDeg);
    parent.add(g);
    addBox(g, leafW, leafH, 0.038, M.doorLeaf, leafW / 2, leafH / 2 + 0.008, 0);
    addBox(g, 0.02, 0.11, 0.06, M.steelDark, leafW - 0.075, 1.02, 0.045, { cast: false });
  };
  doorSet(C.utilDoor, C.utilDoor.x1 - C.utilDoor.x0 - 0.02, 82);
  doorSet(C.bedDoor, C.bedDoor.x1 - C.bedDoor.x0 - 0.02, 84);

  /* ── 북측 벽(왼쪽) 싱크대 조리대: x = 왼쪽 벽 ~ +0.60m, z = 0 ~ 2.155 ── */
  {
    const D = C.northCounter.depth, zLen = C.northCounter.z1;
    addBox(parent, D, 0.038, zLen, M.quartz, lx + D / 2, topY - 0.019, zLen / 2);
    addBox(parent, D - 0.04, 0.80, zLen, M.cabSide, lx + (D - 0.04) / 2, 0.47, zLen / 2);
    addBox(parent, D - 0.10, 0.075, zLen, M.toe, lx + (D - 0.10) / 2, 0.0375, zLen / 2, { cast: false });
    addBox(parent, 0.004, 0.008, zLen, M.dark, lx + D - 0.042, topY - 0.042, zLen / 2, { cast: false, receive: false });
    const fx = lx + D - 0.04;
    const panel = (za, zb, ya, yb) => {
      const t = 0.019;
      addBox(parent, 0.004, yb - ya, zb - za, M.dark, fx - t - 0.002, (ya + yb) / 2, (za + zb) / 2, { cast: false, receive: false });
      addBox(parent, t, yb - ya - 0.008, zb - za - 0.008, M.cab, fx - t / 2, (ya + yb) / 2, (za + zb) / 2, { cast: false });
    };
    const mods = [[0.0, 0.55], [0.55, 1.15], [1.15, 1.75], [1.75, 2.155]];
    mods.forEach(([a, b], i) => {
      if (i === 2) { panel(a + 0.003, b - 0.003, 0.62, 0.855); panel(a + 0.003, b - 0.003, 0.32, 0.615); panel(a + 0.003, b - 0.003, 0.085, 0.315); }
      else panel(a + 0.003, b - 0.003, 0.085, 0.855);
    });
    // 싱크 (작은 웜-스틸 볼 + 배수대 + 수전)
    const sk = C.sink, scx = (sk.x0 + sk.x1) / 2, scz = (sk.z0 + sk.z1) / 2;
    addBox(parent, 0.42, 0.006, 0.46, M.steel, scx, topY + 0.003, scz, { cast: false });
    addBox(parent, 0.34, 0.004, 0.38, M.steelDark, scx, topY + 0.0075, scz, { cast: false });
    addBox(parent, 0.06, 0.004, 0.06, M.dark, scx, topY + 0.0092, scz, { cast: false, receive: false });
    const dr = C.drain;
    for (let k = 0; k < 5; k++) addBox(parent, 0.34, 0.003, 0.012, M.steel, scx, topY + 0.0015, dr.z0 + 0.05 + k * 0.05, { cast: false });
    const fpx = sk.x0 + 0.02, fpz = scz;
    const fbase = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.05, 16), M.steel);
    fbase.position.set(fpx, topY + 0.025, fpz); parent.add(fbase);
    const fneck = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.30, 16), M.steel);
    fneck.position.set(fpx, topY + 0.20, fpz); parent.add(fneck);
    const farm = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.02, 0.02), M.steel);
    farm.position.set(fpx + 0.09, topY + 0.345, fpz); parent.add(farm);
    const ftip = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.07, 12), M.steel);
    ftip.position.set(fpx + 0.185, topY + 0.315, fpz); parent.add(ftip);
  }

  /* ── 서측 벽(알파룸 벽) 조리대 + 남측 회귀(펜인슐라) = ㄷ자 주방 ── */
  {
    const wc = C.westCounter, pen = C.peninsula;
    addBox(parent, wc.x1 - wc.x0, 0.038, wc.z1 - wc.z0, M.quartz, (wc.x0 + wc.x1) / 2, topY - 0.019, (wc.z0 + wc.z1) / 2);
    addBox(parent, wc.x1 - wc.x0, 0.80, wc.z1 - wc.z0 - 0.04, M.cabSide, (wc.x0 + wc.x1) / 2, 0.47, (wc.z0 + wc.z1) / 2 + 0.02);
    addBox(parent, wc.x1 - wc.x0, 0.075, wc.z1 - wc.z0 - 0.10, M.toe, (wc.x0 + wc.x1) / 2, 0.0375, (wc.z0 + wc.z1) / 2 + 0.05, { cast: false });
    // 서측 조리대 도어 (앞면 z = wc.z0 + 0.04) — 북측 조리대와 만나는 모서리(x<-1.523)는 생략
    const wfz = wc.z0 + 0.04;
    const wpan = (xa, xb, ya, yb) => {
      const t = 0.019;
      addBox(parent, xb - xa, yb - ya, 0.004, M.dark, (xa + xb) / 2, (ya + yb) / 2, wfz - t - 0.002, { cast: false, receive: false });
      addBox(parent, xb - xa - 0.008, yb - ya - 0.008, t, M.cab, (xa + xb) / 2, (ya + yb) / 2, wfz - t / 2, { cast: false });
    };
    [[-1.523, -0.85], [-0.85, -0.176]].forEach(([a, b]) => wpan(a + 0.003, b - 0.003, 0.085, 0.855));
    // 남측 회귀(펜인슐라)
    addBox(parent, pen.x1 - pen.x0, 0.038, pen.z1 - pen.z0, M.quartz, (pen.x0 + pen.x1) / 2, topY - 0.019, (pen.z0 + pen.z1) / 2);
    addBox(parent, pen.x1 - pen.x0 - 0.02, 0.80, pen.z1 - pen.z0 - 0.04, M.cabSide, (pen.x0 + pen.x1) / 2 + 0.01, 0.47, (pen.z0 + pen.z1) / 2 + 0.02);
    addBox(parent, pen.x1 - pen.x0 - 0.08, 0.075, pen.z1 - pen.z0 - 0.10, M.toe, (pen.x0 + pen.x1) / 2 + 0.01, 0.0375, (pen.z0 + pen.z1) / 2 + 0.05, { cast: false });
    const pfz = pen.z0 + 0.04;
    addBox(parent, pen.x1 - pen.x0 - 0.02, 0.77, 0.004, M.dark, (pen.x0 + pen.x1) / 2, 0.47, pfz - 0.021, { cast: false, receive: false });
    addBox(parent, pen.x1 - pen.x0 - 0.028, 0.762, 0.019, M.cab, (pen.x0 + pen.x1) / 2, 0.47, pfz - 0.0095, { cast: false });
    // 펜인슐라 +x(거실 쪽) 끝면 도어
    addBox(parent, 0.004, 0.77, 0.60, M.dark, pen.x1 - 0.022, 0.47, (pen.z0 + pen.z1) / 2 + 0.03, { cast: false, receive: false });
    addBox(parent, 0.019, 0.762, 0.592, M.cab, pen.x1 - 0.0095, 0.47, (pen.z0 + pen.z1) / 2 + 0.03, { cast: false });
    // 인덕션 (2버너 도미노 · 도면의 검은 쿡탑)
    const ct = C.cooktop, ccx = (ct.x0 + ct.x1) / 2, ccz = (ct.z0 + ct.z1) / 2;
    addBox(parent, ct.x1 - ct.x0, 0.008, ct.z1 - ct.z0, M.blackGlass, ccx, topY + 0.004, ccz, { cast: false });
    for (const bx of [ccx - (ct.x1 - ct.x0) / 4 + 0.01, ccx + (ct.x1 - ct.x0) / 4 - 0.01]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.006, 8, 32), M.steelDark);
      ring.rotation.x = -Math.PI / 2; ring.position.set(bx, topY + 0.0085, ccz); parent.add(ring);
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.040, 0.004, 8, 24), M.steelDark);
      ring2.rotation.x = -Math.PI / 2; ring2.position.set(bx, topY + 0.0085, ccz); parent.add(ring2);
    }
  }

  /* ── 천장 선형 조명 · 스폿 ── */
  addBox(parent, 0.06, 0.006, 1.7, M.ceilTrim, 0.05, H - 0.003, 1.25, { cast: false, receive: false });
  addBox(parent, 0.03, 0.004, 1.55, M.led, 0.05, H - 0.007, 1.25, { cast: false, receive: false });
  for (const dx of [-0.52, 0.0, 0.52]) {
    const sp = new THREE.SpotLight('#FFEBD0', 4.6, 5.0, 0.74, 0.92, 2);
    sp.position.set(dx, H - 0.02, fz + 0.62);
    sp.target.position.set(dx, 0.6, fz - 0.02);
    parent.add(sp, sp.target);
  }
  for (const dz2 of [0.7, 1.7]) {
    const sp = new THREE.SpotLight('#FFF0DA', 4.2, 4.2, 0.85, 0.92, 2);
    sp.position.set(lx + 0.75, H - 0.02, dz2);
    sp.target.position.set(lx + 0.35, 0.95, dz2);
    parent.add(sp, sp.target);
  }
  const spW = new THREE.SpotLight('#FFF0DA', 3.4, 4.0, 0.85, 0.92, 2);
  spW.position.set(-0.9, H - 0.02, 2.45);
  spW.target.position.set(-0.9, 0.9, 2.35);
  parent.add(spW, spW.target);
}

/* ─────────────── BUILD ORCHESTRATION ─────────────── */
let builtProfile = null;
function build() {
  clearGroup(dynamic);
  doorPivots = [];
  innerLights = [];
  hitMeshes = [];
  bayAnchors = [];

  const bs = bays();
  normalizeBayDims();
  state.activeBay = clamp(state.activeBay, 0, bs.length - 1);
  const fz = layoutDef().frontZ * MM;
  const M = makeMaterials();
  const prof = sceneProfile();

  if (prof === 'yeongtong-84a') {
    buildYT84ARoom(dynamic, fz, M);
    buildWall(dynamic, YT84A_W, fz, M, -YT84A.alcoveHalf);
  } else if (prof === 'osan-84b') {
    const W = roomWidthMm() * MM;
    buildRoom(dynamic, W, fz, M);
    buildWall(dynamic, W, fz, M);
  }
  dynamic.updateMatrixWorld(true);
  builtProfile = prof;

  applyDoorValue(doorTween.v);
  needsRender = true;
}

function normalizeBayDims() {
  const bs = bays();
  for (const b of bs) {
    // v3.0: 가로 폭(w)은 alcoveW 전역 기준에서 계산된 값이므로 여기서 다시 자르지 않는다
    b.d = Math.round(clamp(b.d, LIMITS.d[0], LIMITS.d[1]));
    b.h = Math.round(clamp(b.h, LIMITS.h[0], LIMITS.h[1]));
  }
}

/* ─────────────── DOOR TWEEN ─────────────── */
const doorTween = { active: false, t0: 0, dur: 720, from: 0, to: 0, v: 0 };

function applyDoorValue(v) {
  for (const p of doorPivots) {
    if (p.type === 'swing') p.obj.rotation.y = p.dir * p.max * v;
    else if (p.type === 'slide') p.obj.position.z = p.max * v;
  }
  for (const l of innerLights) l.light.intensity = l.max * v;
  needsRender = true;
}

function setDoors(open, instant = false) {
  state.doorsOpen = !!open;
  if (instant) {
    doorTween.v = open ? 1 : 0;
    doorTween.active = false;
    applyDoorValue(doorTween.v);
  } else {
    doorTween.from = doorTween.v;
    doorTween.to = open ? 1 : 0;
    doorTween.t0 = performance.now();
    doorTween.dur = 720;
    doorTween.active = true;
  }
  syncUI();
}

/* ─────────────── CAMERA PRESETS ─────────────── */
let userOrbited = false;
let camTween = { active: false };

function applyPreset(name, instant = false) {
  state.preset = name;
  userOrbited = false;
  if (sceneProfile() === 'yeongtong-84a') { applyPresetYT84A(name, instant); return; }
  const W = roomWidthMm() * MM;
  // v3.0: 옵션을 바꿔도 카메라·구도가 1mm도 움직이지 않도록 기준 깊이는 키친핏 720mm 고정
  const fz = LAYOUT.kitchenfit.frontZ * MM;
  const Wpx = stage.clientWidth || 1280, Hpx = stage.clientHeight || 800;
  const mob = isMobileMQ.matches;
  const railPx = mob ? 0 : 372;
  const aspectEff = Math.max(0.4, (Wpx - railPx) / Hpx);
  const t = Math.tan((camera.fov * Math.PI) / 360);
  // v2.4: 다용도실 문 + 평벽 패널 + 냉장고장 2칸 알코브 + 오른쪽 열린 복도가 꽉 차게 들어오는 구도
  let fitW = W * 0.95;
  if (mob) fitW = Math.max(W * 0.88, 3.2);
  else if (aspectEff < 0.95) fitW = Math.min(fitW, 2.95);
  const distBase = Math.max(3.0 / 2 / t, fitW / 2 / (t * aspectEff));

  let dir, target = new THREE.Vector3(), k = 1;
  if (name === 'front') {
    dir = new THREE.Vector3(0, 0.075, 1); target.set(mob ? 0.03 : -0.12, 1.2, fz - 0.30); k = 1.0;
  } else if (name === 'diag') {
    dir = new THREE.Vector3(0.52, 0.26, 0.82); target.set(mob ? -0.08 : -0.12, 1.14, fz - 0.42); k = 1.04;
  } else {
    dir = new THREE.Vector3(0.84, 0.14, 0.54); target.set(mob ? -0.10 : 0.02, 1.06, fz - 0.20); k = 1.0;
  }
  dir.normalize();
  const dist = clamp(distBase * k, 1.9, 7.05);
  controls.maxDistance = 7.2;
  controls.minPolarAngle = 1.39;
  const pos = target.clone().addScaledVector(dir, dist);

  if (instant) {
    camTween.active = false;
    camera.position.copy(pos);
    controls.target.copy(target);
    controls.update();
    needsRender = true;
  } else {
    camTween = {
      active: true, t0: performance.now(), dur: 650,
      fromP: camera.position.clone(), toP: pos,
      fromT: controls.target.clone(), toT: target,
    };
  }
  renderCamPills();
  syncUrl();
}

/* v3.2 — 영통자이 84A 전용 카메라 (식당 쪽에서 냉장고장 벽면을 바라보는 구도) */
function applyPresetYT84A(name, instant = false) {
  const fz = LAYOUT.kitchenfit.frontZ * MM;
  const Wpx = stage.clientWidth || 1280, Hpx = stage.clientHeight || 800;
  const mob = isMobileMQ.matches;
  const railPx = mob ? 0 : 372;
  const aspectEff = Math.max(0.4, (Wpx - railPx) / Hpx);
  const t = Math.tan((camera.fov * Math.PI) / 360);
  const W = YT84A_W;
  let fitW = W * 0.94;
  // 모바일(세로): 냉장고장(1,646) + 왼쪽 다용도실 문 + 오른쪽 안방 문이 모두 들어오는 폭(3.30m)까지 당겨서 본다
  if (mob) fitW = Math.max(3.30, W * 0.72);
  else if (aspectEff < 0.95) fitW = Math.min(fitW, 2.95);
  const distBase = Math.max(3.0 / 2 / t, fitW / 2 / (t * aspectEff));

  let dir, target = new THREE.Vector3(), k = 1;
  if (name === 'front') {
    // 정면: 식당 쪽에서 냉장고장 벽면을 바라봄 — 왼쪽 다용도실 문·오른쪽 안방 문이 함께 보이고,
    // 앞쪽 서측 조리대·펜인슐라(0.9m)가 왼쪽 시야를 가리지 않도록 살짝 높은 시점
    dir = new THREE.Vector3(0.04, 0.30, 1); target.set(0.0, 1.08, fz - 0.42); k = 1.0;
  } else if (name === 'diag') {
    dir = new THREE.Vector3(0.48, 0.25, 0.84); target.set(0.06, 1.10, fz - 0.47); k = 1.03;
  } else {
    dir = new THREE.Vector3(0.84, 0.13, 0.53); target.set(0.10, 1.04, fz - 0.52); k = 1.0;
  }
  dir.normalize();
  const dist = clamp(distBase * k, 1.9, 11.6);
  controls.maxDistance = 12.0;
  controls.minPolarAngle = 1.20;   // 84A: 앞쪽 ㄷ자 조리대(0.9m) 위로 내려다보는 시점 허용 (≈최대 21° 상향 시점)
  controls.maxDistance = 12.0;
  // 데스크톱: 오른쪽 372px 레일에 가리지 않도록 시선 중심을 보이는 영역 가운데로 옮긴다
  if (!mob && railPx > 0 && (Wpx - railPx) > 120) {
    const viewW = 2 * dist * t * (Wpx / Hpx);
    target.x -= (railPx / 2) * (viewW / Wpx);
  }
  const pos = target.clone().addScaledVector(dir, dist);

  if (instant) {
    camTween.active = false;
    camera.position.copy(pos);
    controls.target.copy(target);
    controls.update();
    needsRender = true;
  } else {
    camTween = {
      active: true, t0: performance.now(), dur: 650,
      fromP: camera.position.clone(), toP: pos,
      fromT: controls.target.clone(), toT: target,
    };
  }
  renderCamPills();
  syncUrl();
}

/* ─────────────── UI ─────────────── */
const el = {
  labels: $('#labels'), camPills: $('#camPills'), opts: $('#opts'), bayChips: $('#bayChips'),
  prodName: $('#prodName'), prodMeta: $('#prodMeta'), statusBadge: $('#statusBadge'),
  finishRow: $('#finishRow'), clearRows: $('#clearRows'), clearLine: $('#clearLine'),
  btnSearch: $('#btnSearch'), btnDoor: $('#btnDoor'), btnDoorTxt: $('#btnDoorTxt'), btnMeasure: $('#btnMeasure'), btnShare: $('#btnShare'),
  scrim: $('#scrim'), searchSheet: $('#searchSheet'), measureSheet: $('#measureSheet'),
  searchSub: $('#searchSub'), searchInput: $('#searchInput'), searchChips: $('#searchChips'), plist: $('#plist'),
  measureSub: $('#measureSub'), inW: $('#inW'), inD: $('#inD'), inH: $('#inH'), outletChk: $('#outletChk'),
  mResult: $('#mResult'), btnResetMeasure: $('#btnResetMeasure'), toast: $('#toast'), hint: $('.orbit-hint'),
};

const IC = {
  ok: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 7"/></svg>',
  warn: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4l9 15.5H3z"/><path d="M12 10v4M12 16.8v.2"/></svg>',
  danger: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  fail: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  empty: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><path d="M5 12h14"/></svg>',
};

function fmt(n) { return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(Math.round(n)) + 'mm'; }

function renderCamPills() {
  el.camPills.innerHTML = D.cameras.map((cm) =>
    `<button type="button" class="cam-pill ${state.preset === cm.id ? 'on' : ''}" data-cam="${cm.id}">${cm.name}</button>`
  ).join('');
}

function clearRowsHTML(b, p, c) {
  if (c.level === 'empty') {
    return `<div class="cr"><span class="cl">칸 실측값</span><span class="cv">${b.w} × ${b.d} × ${b.h} mm</span></div>
            <div class="cr"><span class="cl">뒷벽 콘센트</span><span class="cv">${b.outlet ? '있음 · 깊이 −20mm' : '없음'}</span></div>`;
  }
  const sCls = c.sideTotal < 0 ? 'danger' : (c.sideEach < 10 ? 'warn' : 'ok');
  const tCls = c.top < 0 ? 'danger' : (c.top < 10 ? 'warn' : 'ok');
  const dCls = c.depth <= -20 ? 'danger' : (c.depth < 0 ? 'warn' : 'ok');
  const sideTxt = c.sideTotal < 0 ? `${fmt(c.sideTotal)} 부족` : `${fmt(c.sideEach)}<span class="subv">양옆 각</span>`;
  return `
    <div class="cr"><span class="cl">좌우 여유<span class="subv">${b.w} − ${p.w}</span></span><span class="cv ${sCls}">${sideTxt}</span></div>
    <div class="cr"><span class="cl">상단 여유<span class="subv">${b.h} − ${p.h}</span></span><span class="cv ${tCls}">${c.top < 0 ? fmt(c.top) + ' 부족' : fmt(c.top)}</span></div>
    <div class="cr"><span class="cl">깊이${b.outlet ? '<span class="subv">콘센트 −20 반영</span>' : '<span class="subv">' + b.d + ' − ' + p.d + '</span>'}</span><span class="cv ${dCls}">${c.depth < 0 ? fmt(c.depth) + ' 돌출' : fmt(c.depth) + ' 여유'}</span></div>`;
}

function glyph(p) {
  const st = '#262522';
  if (p.kind === 'empty') {
    return `<svg viewBox="0 0 36 48"><rect x="2.5" y="2.5" width="31" height="43" rx="5" fill="none" stroke="#9CA3AF" stroke-width="1.8" stroke-dasharray="4 4"/><path d="M18 17v14M11 24h14" stroke="#9CA3AF" stroke-width="1.8" stroke-linecap="round"/></svg>`;
  }
  const solid = (FINISH[p.finish] && FINISH[p.finish].hex) || '#D9CCB7';
  if (p.kind === 'wine') {
    return `<svg viewBox="0 0 36 48"><rect x="2" y="2" width="32" height="44" rx="4" fill="#2B2622" stroke="#111" stroke-width="2"/><path d="M8 16h20M8 25h20M8 34h20" stroke="#6B5A44" stroke-width="1.8" stroke-linecap="round"/></svg>`;
  }
  let inner = '';
  if (p.kind === 'f4') inner = `<path d="M18 2v44M2 24h32" stroke="${st}" stroke-width="1.7"/>`;
  else if (p.kind === 'f1') inner = `<path d="M27.5 15v18" stroke="${st}" stroke-width="2" stroke-linecap="round"/>`;
  else if (p.kind === 'side') inner = `<path d="M18 2v44" stroke="${st}" stroke-width="1.7"/>`;
  else if (p.kind === 'f3') inner = `<path d="M2 33h32M18 2v31" stroke="${st}" stroke-width="1.7"/>`;
  return `<svg viewBox="0 0 36 48"><rect x="2" y="2" width="32" height="44" rx="4" fill="${solid}" stroke="${st}" stroke-width="2"/>${inner}</svg>`;
}

function syncUI() {
  const bs = bays();
  const L = layoutDef();
  if (state.activeBay >= bs.length) state.activeBay = bs.length - 1;

  // layout options
  el.opts.innerHTML = D.layouts.map((l) =>
    `<button type="button" class="opt ${l.id === state.layoutId ? 'on' : ''}" data-layout="${l.id}" role="tab" aria-selected="${l.id === state.layoutId}"><b>${l.name}</b><small>${l.sub}</small></button>`
  ).join('');

  // bay chips
  el.bayChips.innerHTML = bs.map((b, i) => {
    const p = PRODUCTS[b.productId] || PRODUCTS.empty;
    const c = clearance(b, p);
    const nm = p.kind === 'empty' ? '비어 있음' : p.name;
    return `<button type="button" class="bay-chip ${i === state.activeBay ? 'on' : ''}" data-bay="${i}" data-level="${c.level}"><span class="dot"></span><span>${L.bays[i].label}</span><span class="bc-name">${nm}</span></button>`;
  }).join('');

  // product card
  const b = activeBayState(), p = activeProduct();
  const c = clearance(b, p);
  el.prodName.textContent = p.kind === 'empty' ? `${bayLabel(state.activeBay)} · 비어 있음` : (p.brand ? `${p.brand} ${p.name}` : p.name);
  el.prodMeta.textContent = p.kind === 'empty'
    ? `${b.w} × ${b.d} × ${b.h} mm 빈 칸 · 가전을 골라 넣어 보세요`
    : `${p.official ? '공식' : '예시'} ${p.w} × ${p.d} × ${p.h} mm`;
  el.statusBadge.dataset.level = c.level;
  el.statusBadge.innerHTML = `${IC[c.level] || ''}<span>${c.badge}</span>`;

  // finish swatches
  el.finishRow.innerHTML = `<span class="fl">패널 색상</span>` +
    D.finishes.map((f) =>
      `<button type="button" class="sw ${b.finish === f.id ? 'on' : ''}" data-finish="${f.id}" title="${f.name}" aria-label="${f.name}" style="background:${f.hex}"></button>`
    ).join('') +
    `<span class="fname">${(FINISH[b.finish] && FINISH[b.finish].name) || ''}</span>`;

  // clearance rows
  el.clearRows.innerHTML = clearRowsHTML(b, p, c);
  el.clearLine.textContent = c.level === 'empty'
    ? `빈 칸 · ${b.w} × ${b.d} × ${b.h} mm`
    : `좌우 ${fmt(c.sideEach)} · 상단 ${fmt(c.top)} · 깊이 ${fmt(c.depth)}${b.outlet ? ' (콘센트 −20)' : ''}`;

  // door button
  el.btnDoorTxt.textContent = state.doorsOpen ? '문 닫기' : '문 열기';
  el.btnDoor.classList.toggle('on', state.doorsOpen);

  renderCamPills();

  // 3D-anchored bay badges
  el.labels.innerHTML = '';
  bs.forEach((bb, i) => {
    const pp = PRODUCTS[bb.productId] || PRODUCTS.empty;
    const cc = clearance(bb, pp);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bay-badge' + (i === state.activeBay ? ' active' : '');
    btn.dataset.level = cc.level;
    btn.dataset.bay = i;
    btn.innerHTML = `<span class="dot"></span><span class="bb-name">${L.bays[i].label}</span><span class="bb-txt"><span class="bb-full">${cc.badge}</span><span class="bb-short">${cc.short || cc.badge}</span></span>`;
    el.labels.appendChild(btn);
  });

  // sheets
  if (openSheetId === 'search') renderSearch();
  if (openSheetId === 'measure') {
    el.measureSub.textContent = `${bayLabel(state.activeBay)} · ${b.w} × ${b.d} × ${b.h} mm`;
  }
  updateMeasureResult();
  updateLabels();
  syncUrl();
}

const _v = new THREE.Vector3();
function updateLabels() {
  const w = stage.clientWidth, h = stage.clientHeight;
  const mob = isMobileMQ.matches;
  const kids = el.labels.children;
  const items = [];
  for (let i = 0; i < kids.length; i++) {
    const elb = kids[i];
    const a = bayAnchors[i];
    if (!a) { elb.style.display = 'none'; continue; }
    _v.set(a.x, mob ? a.y : (i % 2 === 0 ? a.y : a.y2), a.z).project(camera);
    const x = (_v.x * 0.5 + 0.5) * w;
    const y = (-_v.y * 0.5 + 0.5) * h;
    const vis = _v.z < 1 && x > -30 && x < w + 30 && y > 0 && y < h + 30;
    elb.style.display = vis ? '' : 'none';
    if (vis) items.push({ elb, x, y });
  }
  if (mob && items.length > 1) {
    // 모바일: 같은 윗줄에 정렬되므로 뱃지끼리 겹치지 않게 좌우로 최소 간격만 밀어줌
    items.sort((a, b) => a.x - b.x);
    for (const it of items) it.w = it.elb.offsetWidth || 0;
    for (let k = 1; k < items.length; k++) {
      const prev = items[k - 1], cur = items[k];
      const minX = prev.x + (prev.w + cur.w) / 2 + 4;
      if (cur.x < minX) cur.x = minX;
    }
    for (let k = items.length - 1; k >= 0; k--) {
      const it = items[k];
      const maxX = w - it.w / 2 - 5;
      if (it.x > maxX) it.x = maxX;
      if (k > 0) {
        const prev = items[k - 1];
        const minX = it.x - (prev.w + it.w) / 2 - 4;
        if (prev.x > minX) prev.x = minX;
      }
    }
    for (const it of items) {
      const minX = it.w / 2 + 5;
      if (it.x < minX) it.x = minX;
    }
  }
  for (const it of items) {
    it.elb.style.transform = `translate3d(${it.x.toFixed(1)}px, ${it.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
  }
}

/* ─────────────── ACTIONS ─────────────── */
let toastTimer = 0;
function toast(msg, dur = 1400) {
  el.toast.textContent = msg;
  el.toast.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.toast.classList.remove('on'), dur);
}

function selectBay(i) {
  if (i < 0 || i >= bays().length) return;
  state.activeBay = i;
  syncUI();
  if (openSheetId === 'measure') syncMeasureInputs(true);
}

function setLayout(id) {
  if (!LAYOUT[id] || state.layoutId === id) return;
  state.layoutId = id;
  state.activeBay = Math.min(state.activeBay, bays().length - 1);
  build();
  applyPreset(state.preset, true);
  syncUI();
  toast(`${LAYOUT[id].name} 배치로 전환`, 800);
}

/* v3.0: 제품·색상은 전역 선택(sel)에 저장 → 옵션을 바꿔도 칸 1·칸 2 선택이 그대로 유지된다 */
function setProduct(bayIdx, pid) {
  const b = bays()[bayIdx];
  const p = PRODUCTS[pid];
  if (!b || !p) return;
  if (!sel[bayIdx]) sel[bayIdx] = { productId: pid, finish: p.finish || 'satin' };
  sel[bayIdx].productId = pid;
  if (p.kind !== 'empty') sel[bayIdx].finish = p.finish || 'satin';
  build();
  syncUI();
}

function setFinish(bayIdx, fid) {
  const b = bays()[bayIdx];
  if (!b || !FINISH[fid]) return;
  if (!sel[bayIdx]) sel[bayIdx] = { productId: b.productId, finish: fid };
  sel[bayIdx].finish = fid;
  build();
  syncUI();
}

/* v3.0: 가로 폭은 벽면 고정 기준(alcoveW) 하나로 관리 — 어느 옵션에서 바꿔도 3개 옵션 총 폭이 함께 바뀐다 */
function setAlcoveWidth(bayIdx, val) {
  let n = Number(val);
  if (!Number.isFinite(n)) return;
  n = Math.round(clamp(n, LIMITS.w[0], LIMITS.w[1]));
  if (state.layoutId === 'homebar') {
    // 홈바 니치 660 고정 → 냉장고 칸 폭이 곧 '총 폭 − 660'
    const total = n + Math.round(HOMEBAR_W * 1000);
    alcoveW[0] = Math.round(clamp(total - alcoveW[1], LIMITS.w[0], LIMITS.w[1]));
    alcoveW[1] = total - alcoveW[0];
  } else {
    alcoveW[bayIdx] = n;
  }
}

function setDim(field, val, fromStepper = false) {
  const b = activeBayState();
  let n = Number(val);
  if (!Number.isFinite(n)) return;
  n = Math.round(clamp(n, LIMITS[field][0], LIMITS[field][1]));
  if (field === 'w') {
    const prevW = b.w, prev0 = alcoveW[0], prev1 = alcoveW[1];
    setAlcoveWidth(state.activeBay, n);
    if (bays()[state.activeBay].w === prevW && alcoveW[0] === prev0 && alcoveW[1] === prev1) {
      if (fromStepper) syncMeasureInputs(true);
      return;
    }
    scheduleBuild();
    syncUI();
    if (fromStepper) syncMeasureInputs(true);
    return;
  }
  if (b[field] === n) { if (fromStepper) syncMeasureInputs(true); return; }
  b[field] = n;
  scheduleBuild();
  syncUI();
  if (fromStepper) syncMeasureInputs(true);
}

function scheduleBuild() {
  if (needsBuild) return;
  needsBuild = true;
}

function resetMeasure() {
  const def = layoutDef().bays[state.activeBay];
  const b = activeBayState();
  // 가로 폭은 공통 고정 기준(1646 = 947 + 699)으로 되돌림
  alcoveW[0] = ALCOVE_BASE_W[0]; alcoveW[1] = ALCOVE_BASE_W[1];
  b.d = def.d; b.h = def.h; b.outlet = false;
  build();
  syncMeasureInputs(true);
  syncUI();
  toast('기본 실측값으로 되돌렸어요');
}

/* ─────────────── SHEETS ─────────────── */
let openSheetId = null;
const reqSheetEl = document.getElementById('requestSheet');

function openSheet(id) {
  openSheetId = id;
  el.scrim.classList.add('on');
  el.searchSheet.classList.toggle('on', id === 'search');
  el.measureSheet.classList.toggle('on', id === 'measure');
  if (reqSheetEl) reqSheetEl.classList.toggle('on', id === 'request');
  el.searchSheet.setAttribute('aria-hidden', id === 'search' ? 'false' : 'true');
  el.measureSheet.setAttribute('aria-hidden', id === 'measure' ? 'false' : 'true');
  if (reqSheetEl) reqSheetEl.setAttribute('aria-hidden', id === 'request' ? 'false' : 'true');
  if (id === 'search') {
    renderSearch();
    // v3.0: 자동 포커스 제거 — 칸 선택·검색 시트 오픈만으로 모바일 키보드가 올라오지 않는다.
    // 사용자가 검색 입력창을 직접 탭할 때만 키보드가 뜬다.
  }
  if (id === 'measure') {
    syncMeasureInputs(true);
    syncUI();
  }
}

function closeSheets() {
  if (!openSheetId) return;
  openSheetId = null;
  el.scrim.classList.remove('on');
  el.searchSheet.classList.remove('on');
  el.measureSheet.classList.remove('on');
  if (reqSheetEl) reqSheetEl.classList.remove('on');
  el.searchSheet.setAttribute('aria-hidden', 'true');
  el.measureSheet.setAttribute('aria-hidden', 'true');
  if (reqSheetEl) reqSheetEl.setAttribute('aria-hidden', 'true');
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
}

function productStat(p) {
  const b = activeBayState();
  if (p.kind === 'empty') return { level: 'empty', text: '비우기' };
  const c = clearance(b, p);
  let text;
  if (c.level === 'ok') text = `여유 +${c.depth}`;
  else if (c.level === 'warn') text = c.depth < 0 ? `돌출 ${-c.depth}` : '간격 좁음';
  else if (c.level === 'danger') text = `돌출 ${-c.depth}`;
  else text = '설치 불가';
  return { level: c.level, text };
}

function renderSearch() {
  const b = activeBayState();
  el.searchSub.textContent = `${bayLabel(state.activeBay)} · ${b.w} × ${b.d} × ${b.h} mm${b.outlet ? ' · 콘센트 −20mm' : ''}`;
  el.searchChips.innerHTML = D.searchCats.map((cat) => {
    const cnt = cat.id === 'all' ? D.products.length
      : cat.id === 'protrude' ? D.products.filter((p) => p.protrude).length
      : D.products.filter((p) => p.cats.includes(cat.id)).length;
    return `<button type="button" class="chip ${state.searchCat === cat.id ? 'on' : ''}" data-cat="${cat.id}">${cat.name}<span class="cnt">${cnt}</span></button>`;
  }).join('');

  const q = state.searchQ.trim().toLowerCase();
  const cat = state.searchCat;
  const items = D.products.filter((p) => {
    if (cat === 'protrude') { if (!p.protrude) return false; }
    else if (cat !== 'all') { if (!p.cats.includes(cat)) return false; }
    if (!q) return true;
    const hay = `${p.brand} ${p.name} ${p.keywords.join(' ')} ${p.note}`.toLowerCase();
    return q.split(/\s+/).every((tk) => hay.includes(tk));
  });
  if (!items.length) {
    el.plist.innerHTML = `<div class="pempty">검색 결과가 없어요.<br>다른 키워드로 찾아보세요 (예: 키친핏, 김치, 4도어)</div>`;
    return;
  }
  el.plist.innerHTML = items.map((p) => {
    const st = productStat(p);
    const on = p.id === b.productId;
    const name = p.brand ? `<span class="bd">${p.brand}</span>${p.name}` : p.name;
    const meta = p.kind === 'empty' ? '가전 없이 칸을 비웁니다' : `${p.official ? '공식' : '예시'} ${p.w} × ${p.d} × ${p.h} mm · ${p.note}`;
    return `<button type="button" class="pitem ${on ? 'on' : ''}" data-pid="${p.id}">
      <span class="pico">${glyph(p)}</span>
      <span class="pinfo"><b>${name}</b><small>${meta}</small></span>
      <span class="pstat ${st.level}">${st.text}</span>
    </button>`;
  }).join('');
}

function syncMeasureInputs(force = false) {
  const b = activeBayState();
  el.inW.value = b.w; el.inD.value = b.d; el.inH.value = b.h;
  el.outletChk.checked = !!b.outlet;
  el.measureSub.textContent = `${bayLabel(state.activeBay)} · ${b.w} × ${b.d} × ${b.h} mm`;
}

function updateMeasureResult() {
  if (!el.mResult) return;
  const b = activeBayState(), p = activeProduct();
  const c = clearance(b, p);
  if (c.level === 'empty') {
    el.mResult.innerHTML = `지금은 <b>빈 칸</b>이에요. 치수만 바꿔 두면 다음 가전을 넣을 때 바로 비교돼요.`;
    return;
  }
  const nm = p.brand ? `${p.brand} ${p.name}` : p.name;
  const dTxt = c.depth < 0 ? `<b class="danger">${fmt(c.depth)} 돌출</b>` : `<b class="ok">${fmt(c.depth)} 여유</b>`;
  const sTxt = c.sideTotal < 0 ? `<b class="danger">${fmt(c.sideTotal)}</b>` : `<b class="${c.sideEach < 10 ? 'warn' : 'ok'}">${c.sideTotal < 0 ? '' : fmt(c.sideEach)}</b>`;
  const tTxt = c.top < 0 ? `<b class="danger">${fmt(c.top)}</b>` : `<b class="${c.top < 10 ? 'warn' : 'ok'}">${fmt(c.top)}</b>`;
  el.mResult.innerHTML = `지금 값으로는 <b>${nm}</b> 기준 · 좌우 ${sTxt} · 상단 ${tTxt} · 깊이 ${dTxt}${b.outlet ? ' <span style="color:#6B7280">(콘센트 −20 반영)</span>' : ''}`;
}

/* ─────────────── EVENTS ─────────────── */
el.opts.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-layout]');
  if (btn) setLayout(btn.dataset.layout);
});
el.bayChips.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-bay]');
  if (btn) selectBay(Number(btn.dataset.bay));
});
el.labels.addEventListener('click', (e) => {
  const btn = e.target.closest('.bay-badge[data-bay]');
  if (btn) selectBay(Number(btn.dataset.bay));
});
el.finishRow.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-finish]');
  if (btn) setFinish(state.activeBay, btn.dataset.finish);
});
el.camPills.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-cam]');
  if (btn) applyPreset(btn.dataset.cam, false);
});
el.btnSearch.addEventListener('click', () => openSheet('search'));
el.btnMeasure.addEventListener('click', () => openSheet('measure'));
el.btnDoor.addEventListener('click', () => setDoors(!state.doorsOpen));
if (el.btnShare) el.btnShare.addEventListener('click', doShare);
el.scrim.addEventListener('click', closeSheets);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheets(); });

$$('[data-close]').forEach((b) => b.addEventListener('click', closeSheets));

el.searchChips.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-cat]');
  if (!btn) return;
  state.searchCat = btn.dataset.cat;
  renderSearch();
});
el.searchInput.addEventListener('input', () => {
  state.searchQ = el.searchInput.value || '';
  renderSearch();
});
el.plist.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-pid]');
  if (!btn) return;
  const pid = btn.dataset.pid;
  setProduct(state.activeBay, pid);
  const p = PRODUCTS[pid];
  toast(`${bayLabel(state.activeBay)} · ${p.kind === 'empty' ? '수납/빈 공간' : (p.brand ? p.brand + ' ' : '') + p.name} 배치`);
  closeSheets();
});

// measure steppers & inputs
el.measureSheet.addEventListener('click', (e) => {
  const sb = e.target.closest('.step-btn');
  if (!sb) return;
  const field = sb.closest('.stepper').dataset.field;
  setDim(field, activeBayState()[field] + Number(sb.dataset.delta), true);
});
const dimInputs = { w: el.inW, d: el.inD, h: el.inH };
for (const [field, inp] of Object.entries(dimInputs)) {
  inp.addEventListener('input', () => {
    const v = Number(inp.value);
    if (!Number.isFinite(v) || inp.value === '') return;
    setDim(field, v, false);
  });
  inp.addEventListener('blur', () => syncMeasureInputs(true));
  inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { inp.blur(); } });
}
el.outletChk.addEventListener('change', () => {
  activeBayState().outlet = el.outletChk.checked;
  scheduleBuild();
  syncUI();
});
el.btnResetMeasure.addEventListener('click', resetMeasure);

/* pointer: tap vs drag → raycast */
let ptrDown = null;
canvas.addEventListener('pointerdown', (e) => {
  ptrDown = { x: e.clientX, y: e.clientY };
  hideHint();
});
canvas.addEventListener('pointerup', (e) => {
  if (!ptrDown) return;
  const dx = e.clientX - ptrDown.x, dy = e.clientY - ptrDown.y;
  ptrDown = null;
  if (Math.hypot(dx, dy) > 8) return; // 드래그(회전)는 탭으로 치지 않음
  const rect = canvas.getBoundingClientRect();
  const ndc = new THREE.Vector2(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1
  );
  camera.updateMatrixWorld();
  dynamic.updateMatrixWorld(true);
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(hitMeshes, false);
  if (hits.length) {
    const idx = hits[0].object.userData.bay;
    if (idx != null && idx < bays().length) {
      state.activeBay = idx;
      syncUI();
      openSheet('search');
    }
  }
});
const raycaster = new THREE.Raycaster();

controls.addEventListener('start', () => {
  userOrbited = true;
  camTween.active = false;
  hideHint();
});

let hintHidden = false;
function hideHint() {
  if (hintHidden) return;
  hintHidden = true;
  if (el.hint) el.hint.classList.add('hide');
}

/* ─────────────── RESIZE ─────────────── */
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  const aspect = w / h;
  camera.aspect = aspect;
  camera.fov = aspect < 0.8 ? 50 : aspect < 1.05 ? 44 : 36;   // 좁은 화면일수록 화각을 살짝 넓힘
  const mob = isMobileMQ.matches;
  if (!mob) camera.setViewOffset(w, h, Math.min(236, Math.round(w * 0.185)), 0, w, h);
  else camera.clearViewOffset();
  camera.updateProjectionMatrix();
  if (!userOrbited) applyPreset(state.preset, true);
  needsRender = true;
}

if (window.ResizeObserver) new ResizeObserver(() => resize()).observe(stage);
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 220));
isMobileMQ.addEventListener && isMobileMQ.addEventListener('change', () => resize());

/* ─────────────── RENDER LOOP ─────────────── */
let firstFrameDone = false;
function frame(now) {
  requestAnimationFrame(frame);
  if (needsBuild) { needsBuild = false; build(); }

  let active = false;

  if (doorTween.active) {
    const tt = clamp((now - doorTween.t0) / doorTween.dur, 0, 1);
    doorTween.v = doorTween.from + (doorTween.to - doorTween.from) * easeOutCubic(tt);
    applyDoorValue(doorTween.v);
    if (tt >= 1) { doorTween.v = doorTween.to; doorTween.active = false; }
    active = true;
  }

  if (camTween.active) {
    const tt = clamp((now - camTween.t0) / camTween.dur, 0, 1);
    const e = easeInOutCubic(tt);
    camera.position.lerpVectors(camTween.fromP, camTween.toP, e);
    controls.target.lerpVectors(camTween.fromT, camTween.toT, e);
    if (tt >= 1) camTween.active = false;
    active = true;
  }

  const moved = controls.update();
  if (active || moved || needsRender) {
    renderer.render(scene, camera);
    updateLabels();
    needsRender = false;
    if (!firstFrameDone) {
      firstFrameDone = true;
      window.IPJUFIT.ready = true;
      document.documentElement.dataset.ready = '1';
    }
  }
}

/* ─────────────── SHARE / URL STATE ─────────────── */
let activeScreen = '';
const OSAN_KITCHEN_ROUTE = '#/kitchen/osan-hildesheim/84B';
const kitchenCtx = { complexId: 'osan-hildesheim', typeCode: '84B' };
/* v3.2 — 단지·타입별 전용 3D 씬 프로필. 다른 단지의 3D 씬을 재사용하지 않는다.
     'osan-84b'      : 오산세교 힐데스하임 84B — 북측 조리대(왼쪽 벽) + 다용도실 문 + 동측 일자 냉장고장 + 오른쪽 열린 복도(욕실1 문)
     'yeongtong-84a' : 영통자이 센트럴파크 84A — ㄷ자 주방(북측 싱크대·서측 인덕션) + 동측 냉장고장 + 왼쪽 다용도실 문 + 오른쪽 안방 문 */
const KITCHEN_SCENE = {
  'osan-hildesheim:84B': 'osan-84b',
  'yeongtong-xi:84A': 'yeongtong-84a',
};
function sceneProfile() {
  return KITCHEN_SCENE[`${kitchenCtx.complexId}:${kitchenCtx.typeCode}`] || null;
}
function planHash(complexId, typeCode) { return `#/plan/${complexId}/${typeCode}`; }
function kitchenHash(complexId, typeCode) { return `#/kitchen/${complexId}/${typeCode}`; }
function complexById(id) { return D.complexes.find((c) => c.id === id) || null; }
function typeOf(c, code) { return c && c.types ? (c.types.find((t) => t.code === code) || null) : null; }
function kitchenSite() {
  const c = complexById(kitchenCtx.complexId);
  const isOsan = kitchenCtx.complexId === 'osan-hildesheim';
  return {
    name: c ? c.name : D.site.complex,
    typeCode: kitchenCtx.typeCode,
    isOsan,
    honesty: isOsan ? D.site.honesty : ((c && c.honesty) || '실측 전 · 예시 치수'),
    honestyLong: isOsan ? D.site.honesty : '실측 전 · 예시 치수 (영통자이 84A 원본 도면 비례 기준 예시값 · 공식 치수 아님)',
  };
}
const SHARE_KEYS = ['opt', 'b0', 'b1', 'f0', 'f1', 'w0', 'd0', 'h0', 'w1', 'd1', 'h1', 'o0', 'o1', 'cam', 'doors', 'ab'];

function baseUrl() {
  return location.href.split('#')[0].split('?')[0];
}
function buildShareParams() {
  const p = new URLSearchParams();
  p.set('opt', state.layoutId);
  // v3.0: 제품·색상은 옵션 공통 전역 선택 → 현재 옵션에 없는 칸(홈바의 칸 2)도 함께 기록
  for (let i = 0; i < 2; i++) {
    const s = sel[i];
    if (!s) continue;
    p.set('b' + i, s.productId);
    if (s.finish) p.set('f' + i, s.finish);
  }
  // v3.0: 가로 폭은 벽면 고정 기준(전역) 하나 — 기본 1646(947+699)과 다를 때만 기록
  if (alcoveW[0] !== ALCOVE_BASE_W[0]) p.set('w0', alcoveW[0]);
  if (alcoveW[1] !== ALCOVE_BASE_W[1]) p.set('w1', alcoveW[1]);
  bays().forEach((b, i) => {
    if (b.outlet) p.set('o' + i, '1');
    const def = layoutDef().bays[i];
    if (b.d !== def.d) p.set('d' + i, b.d);
    if (b.h !== def.h) p.set('h' + i, b.h);
  });
  p.set('cam', state.preset);
  if (state.doorsOpen) p.set('doors', '1');
  return p;
}
function shareUrl() {
  return `${baseUrl()}${kitchenHash(kitchenCtx.complexId, kitchenCtx.typeCode)}?${buildShareParams().toString()}`;
}
function syncUrl() {
  if (activeScreen !== 'kitchen') return;
  try { history.replaceState(null, '', shareUrl()); } catch (e) { /* file:// 등 */ }
}
function shareSummary() {
  const L = layoutDef();
  const ks = kitchenSite();
  const lines = [`[집스펙 ZIPSPEC] ${ks.name} ${ks.typeCode} · 주방 냉장고장 3D 미리보기`];
  lines.push(`배치: ${L.name} (${L.sub})`);
  bays().forEach((b, i) => {
    const p = PRODUCTS[b.productId] || PRODUCTS.empty;
    const c = clearance(b, p);
    const nm = p.kind === 'empty' ? '비어 있음' : (p.brand ? `${p.brand} ${p.name}` : p.name);
    const spec = p.kind === 'empty' ? `${b.w}×${b.d}×${b.h}` : `${p.w}×${p.d}×${p.h}`;
    let res;
    if (c.level === 'empty') res = `빈 칸 (${b.w}×${b.d}×${b.h})`;
    else res = `${c.depth < 0 ? fmt(c.depth) + ' 돌출' : '여유 ' + fmt(c.depth)} · 좌우 ${fmt(c.sideEach)} · 상단 ${fmt(c.top)} · 깊이 ${fmt(c.depth)}`;
    lines.push(`${L.bays[i].label}: ${nm} (${spec}) · ${res}`);
  });
  lines.push(`※ ${ks.honestyLong}`);
  lines.push(shareUrl());
  return lines.join('\n');
}
async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(text); return true; }
  } catch (e) { /* fallthrough */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch (e) { return false; }
}
async function doShare() {
  syncUrl();
  const ok = await copyToClipboard(shareSummary());
  toast(ok ? '공유 링크 · 요약을 복사했어요' : '복사 권한이 없어요 · 주소창 링크를 복사해 주세요', 1400);
}
function hashQuery() {
  const h = location.hash || '';
  const qi = h.indexOf('?');
  return new URLSearchParams(qi >= 0 ? h.slice(qi + 1) : '');
}
function readShareQuery() {
  const q = new URLSearchParams(location.search.replace(/^\?/, ''));
  const out = new URLSearchParams();
  if ([...q.keys()].some((k) => SHARE_KEYS.includes(k))) q.forEach((v, k) => out.set(k, v));
  else hashQuery().forEach((v, k) => out.set(k, v));
  return out;
}
function applyUrlState(q0) {
  const q = q0 || readShareQuery();
  if (![...q.keys()].length) return false;
  const get = (k) => (q.has(k) ? q.get(k) : null);
  const opt = get('opt');
  if (opt && LAYOUT[opt]) {
    state.layoutId = opt;
    // v3.0: URL의 옵션 기본값에서 시작 → 아래 b/f 파라미터가 덮어씀 (공유 링크 복원)
    initSelectionFromLayout(opt);
  }
  for (let i = 0; i < 2; i++) {
    const pid = get('b' + i);
    if (pid && PRODUCTS[pid]) {
      const p = PRODUCTS[pid];
      if (!sel[i]) sel[i] = { productId: pid, finish: p.finish || 'satin' };
      sel[i].productId = pid;
      if (p.kind !== 'empty') sel[i].finish = p.finish || 'satin';
    }
    const fid = get('f' + i);
    if (fid && FINISH[fid] && sel[i]) sel[i].finish = fid;
    const rawW = get('w' + i);
    if (rawW != null && rawW !== '') {
      const v = Number(rawW);
      if (Number.isFinite(v)) alcoveW[i] = Math.round(clamp(v, LIMITS.w[0], LIMITS.w[1]));
    }
  }
  const bs = bays();
  bs.forEach((b, i) => {
    for (const k of ['d', 'h']) {
      const raw = get(k + i);
      if (raw == null || raw === '') continue;
      const v = Number(raw);
      if (Number.isFinite(v)) b[k] = Math.round(clamp(v, LIMITS[k][0], LIMITS[k][1]));
    }
    const o = get('o' + i);
    if (o != null) b.outlet = (o === '1' || o === 'true');
  });
  const cam = get('cam');
  if (cam && D.cameras.some((c) => c.id === cam)) state.preset = cam;
  const ab = get('ab');
  if (ab != null && Number.isFinite(Number(ab))) state.activeBay = clamp(Math.round(Number(ab)), 0, bs.length - 1);
  const doors = get('doors');
  if (doors === '1' || doors === 'true') state.doorsOpen = true;
  return true;
}

/* ═══════════════════════════════════════════════════════════════════════
   v2.0 — 4-SCREEN SPA (hash routing)
   #/                                → ① 메인 검색
   #/complex/osan-hildesheim         → ② 단지 · 전체 9타입
   #/plan/osan-hildesheim/84B        → ③ 84B 2D 도면 SVG
   #/kitchen/osan-hildesheim/84B     → ④ 주방 냉장고장 3D (v1.2)
   이전 v1.2 공유 링크(?opt=… / #?opt=…)는 ④로 바로 열립니다.
   ═══════════════════════════════════════════════════════════════════════ */

/* ─────────────── ANALYTICS / REQUEST PLUG-IN CONFIG ─────────────── */
/* 비어 있으면 아무 것도 호출하지 않습니다 (가짜 ID·가짜 URL 없음).
   GA4·Tally 요청 폼을 연결할 때 아래 값만 채우면 바로 동작:
   ① GA4_MEASUREMENT_ID  예: 'G-ABC1234567'
   ② TALLY_FORM_URL      예: 'https://tally.so/r/Ge0D0p' (숨김 필드 target·memo를 쿼리로 전달) */
const ZIPSEC_CONFIG = {
  GA4_MEASUREMENT_ID: 'G-4D7E79Q81X',
  TALLY_FORM_URL: 'https://tally.so/r/Ge0D0p',
};

function initAnalytics() {
  window.dataLayer = window.dataLayer || [];
  const id = ZIPSEC_CONFIG.GA4_MEASUREMENT_ID;
  if (!/^G-[A-Z0-9]+$/i.test(id)) return;
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', id);
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
  document.head.appendChild(s);
}
function trackEvent(name, params) {
  try {
    window.dataLayer = window.dataLayer || [];
    if (ZIPSEC_CONFIG.GA4_MEASUREMENT_ID && typeof window.gtag === 'function') window.gtag('event', name, params || {});
    else window.dataLayer.push(Object.assign({ event: name }, params || {}));
  } catch (e) { /* noop */ }
}
function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ─────────────── D-DAY (KST 자정 기준) ─────────────── */
function ddayDays(dateStr) {
  const parts = String(dateStr || '').split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  const kst = new Date(Date.now() + 9 * 3600 * 1000);
  const today = Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate());
  return Math.round((Date.UTC(parts[0], parts[1] - 1, parts[2]) - today) / 86400000);
}
function ddayBadge(dateStr) {
  const n = ddayDays(dateStr);
  if (n == null) return { label: '', cls: 'done' };
  if (n > 0) return { label: `D-${n}`, cls: n <= 21 ? 'hot' : 'cool' };
  if (n === 0) return { label: 'D-DAY', cls: 'hot' };
  return { label: '사전점검 종료', cls: 'done' };
}
function refreshDdays(root) {
  $$('[data-dday]', root || document).forEach((node) => {
    const dd = ddayBadge(node.dataset.dday);
    node.textContent = dd.label;
    node.classList.remove('dd-hot', 'dd-cool', 'dd-done');
    node.classList.add('dd-' + dd.cls);
  });
}

/* ─────────────── ① HOME — 검색 · 사전점검 임박 카드 ─────────────── */
function homeMatches(c, q) {
  const tokens = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const hay = [c.name, c.shortName, c.region].concat(c.keywords || []).join(' ').toLowerCase();
  return tokens.every((t) => hay.includes(t));
}
function planThumbSvg() {
  return `<svg viewBox="0 0 78 78" fill="none" aria-hidden="true">
    <rect x="9" y="13" width="60" height="52" rx="2" fill="#FFFFFF" stroke="#1A1B1E" stroke-width="2"/>
    <path d="M9 39h60M24 39v26M40 39v26M55 39v26M24 13v21M39 13v21M55 13v21" stroke="#1A1B1E" stroke-width="1.3"/>
    <rect x="25.5" y="24" width="11" height="8" fill="#0E7C5B" opacity=".28"/>
    <circle cx="31" cy="28" r="2.2" fill="#0E7C5B"/>
    <path d="M17 65h44" stroke="#1A1B1E" stroke-width="2"/>
  </svg>`;
}
function complexCardHTML(c) {
  const dd = ddayBadge(c.precheckStart);
  const live = c.status === 'live';
  const badges = c.badges.map((b) => `<span class="bdg bdg-${b.kind}">${escapeHtml(b.text)}</span>`).join('');
  const attrs = live
    ? `data-go="#/complex/${c.id}"`
    : `data-request="complex" data-req-complex-id="${c.id}"`;
  return `<article class="cc ${live ? 'cc-live' : 'cc-soon'}" data-complex="${c.id}">
    <button type="button" class="cc-main" ${attrs} aria-label="${escapeHtml(c.name)} ${live ? '열기' : '요청하기'}">
      <span class="cc-top"><span class="dd dd-${dd.cls}">${dd.label}</span><span class="cc-region">${escapeHtml(c.region)}</span></span>
      <span class="cc-name">${escapeHtml(c.name)}</span>
      <span class="cc-meta">${c.households}세대 · ${escapeHtml(c.precheckLabel)} 사전점검</span>
      <span class="cc-badges">${badges}</span>
    </button>
    ${live ? `<span class="cc-thumb">${planThumbSvg()}</span>` : ''}
    <span class="cc-chev" aria-hidden="true"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg></span>
  </article>`;
}
function renderHome(q) {
  const listEl = $('#homeList'), emptyEl = $('#homeEmpty'), countEl = $('#homeCount');
  if (!listEl) return;
  const query = String(q == null ? (state.homeQuery || '') : q).trim();
  state.homeQuery = query;
  const items = D.complexes.filter((c) => homeMatches(c, query));
  if (countEl) countEl.textContent = `${items.length}곳 · 다가오는 순`;
  if (emptyEl) emptyEl.hidden = items.length > 0;
  if (!items.length) {
    listEl.innerHTML = '';
    const msg = $('#homeEmptyMsg');
    if (msg) msg.textContent = query ? `‘${query}’에 해당하는 단지가 아직 없어요. 요청을 남겨 주세요.` : '찾는 단지가 아직 없나요? 요청을 남겨 주세요.';
    const b = $('#homeEmptyReq');
    if (b) b.dataset.q = query;
    return;
  }
  listEl.innerHTML = items.map(complexCardHTML).join('');
  refreshDdays(listEl);
}

/* ─────────────── ② COMPLEX — 전체 타입 (오산세교 9타입 / 영통자이 4타입) ─────────────── */
function renderComplexScreen(complexId) {
  const c = (complexId && complexById(complexId)) || D.complexes.find((x) => x.id === 'osan-hildesheim');
  const listEl = $('#typeList');
  if (!c || !listEl) return;
  const isOsan = c.id === 'osan-hildesheim';
  const rEl = $('#cRegion'), nEl = $('#cName'), mEl = $('#cMeta'), sEl = $('#srcChip'), srEl = $('#typeSecR');
  if (rEl) rEl.textContent = c.region;
  if (nEl) nEl.textContent = c.name;
  if (mEl) {
    const dd = ddayBadge(c.precheckStart);
    const meta = [
      `<span class="dd dd-${dd.cls}" data-dday="${c.precheckStart}">${dd.label}</span>`,
      `<span class="c-meta-t">${c.households}세대${c.blocks ? ` · ${c.blocks}개동` : ''}</span>`,
      `<span class="c-meta-t">사전점검 ${escapeHtml(c.precheckLabel)}</span>`,
    ];
    if (c.moveIn) meta.push(`<span class="c-meta-t">입주 ${escapeHtml(c.moveIn)}</span>`);
    mEl.innerHTML = meta.join('');
  }
  if (sEl) sEl.textContent = isOsan
    ? `청약홈 공고 기준 · 합 ${c.households}세대 · 실측 전 · 공식 기준`
    : `청약홈 주택관리번호 ${c.mgmtNo} · 합 ${c.households}세대 · ${c.honesty}`;
  if (srEl) srEl.textContent = isOsan
    ? `${c.types.length}개 타입 · 전용 69~84㎡`
    : `${c.types.length}개 타입 · 전용 ${Math.floor(Math.min(...c.types.map((t) => t.area)))}~${Math.ceil(Math.max(...c.types.map((t) => t.area)))}㎡`;
  const sec = $('#screen-complex');
  if (sec) sec.setAttribute('aria-label', `${c.name} 전체 타입`);
  listEl.innerHTML = c.types.map((t) => {
    const meta = `전용 ${t.area.toFixed(2)}㎡ · ${t.households}세대`;
    if (t.has3d) {
      const tags = [];
      if (t.tag) tags.push(`<span class="ty-tag">${escapeHtml(t.tag)}</span>`);
      if (t.hasPlan) tags.push('<span class="ty-tag ty-tag-3d">3D 가능</span>');
      const note = `냉장고장 3D · ${t.note || '4-Bay 판상형'}`;
      return `<button type="button" class="ty ty-live" data-go="${planHash(c.id, t.code)}" aria-label="${t.code} 타입 2D 도면 보기">
        <span class="ty-code">${t.code}</span>
        <span class="ty-info">
          <b>${meta}</b>
          <small>${escapeHtml(note)}</small>
          ${tags.length ? `<span class="ty-tags">${tags.join('')}</span>` : ''}
        </span>
        <span class="ty-cta ty-go">${t.hasPlan ? '2D 도면 보기 →' : '3D 가능 →'}</span>
      </button>`;
    }
    if (t.hasPlan) {
      return `<button type="button" class="ty ty-live ty-plan" data-go="${planHash(c.id, t.code)}" aria-label="${t.code} 타입 2D 도면 보기">
        <span class="ty-code">${t.code}</span>
        <span class="ty-info">
          <b>${meta}</b>
          <small>${escapeHtml(t.note || '')}${t.supply ? ` · <span class="nw">공급 ${t.supply.toFixed(2)}㎡</span>` : ''}</small>
        </span>
        <span class="ty-cta ty-go">2D 도면 보기 →</span>
      </button>`;
    }
    return `<div class="ty">
      <span class="ty-code">${t.code}</span>
      <span class="ty-info"><b>${meta}</b><small>2D 도면 준비 중</small></span>
      <button type="button" class="ty-cta ty-req" data-request="type" data-req-complex-id="${c.id}" data-req-type="${t.code}">요청</button>
    </div>`;
  }).join('');
  refreshDdays();
}

/* ─────────────── REQUEST SHEET — GA4 request_submit + Tally form (target·memo) ─────────────── */
let reqCtx = null;

function requestCtxFromEl(el) {
  const ds = el.dataset || {};
  const kind = ds.request;
  if (kind === 'type') {
    const c = D.complexes.find((x) => x.id === (ds.reqComplexId || 'osan-hildesheim'));
    const t = c && c.types.find((x) => x.code === ds.reqType);
    if (!c || !t) return null;
    return {
      kind, key: `type:${c.id}:${t.code}`,
      title: '타입 도면 요청', sub: c.name,
      targetKicker: '요청 타입', targetMain: `${t.code} 타입`,
      targetSub: `전용 ${t.area.toFixed(2)}㎡ · ${t.households}세대 · 2D 도면 준비 중`,
      summary: `${c.name} ${t.code} 타입 2D 도면 요청`,
      track: { request_kind: 'type', complex_id: c.id, unit_type: t.code },
    };
  }
  if (kind === 'pin') {
    const pin = ds.reqPin || '';
    const cid = ds.reqComplexId || 'osan-hildesheim';
    const tc = ds.reqType || '84B';
    const c = complexById(cid);
    const cname = c ? c.name : '오산세교 힐데스하임';
    return {
      kind, key: ds.reqKey || `pin:${cid}:${tc}:${pin}`,
      title: '준비 중 기능 요청', sub: `${cname} ${tc} · 2D 도면`,
      targetKicker: '요청 핀', targetMain: pin, targetSub: '아직 준비 중 · 이 위치의 실측·배치 도면 요청',
      summary: `${cname} ${tc} · ${pin} 배치 요청`,
      track: { request_kind: 'pin', complex_id: cid, unit_type: tc, pin },
    };
  }
  if (kind === 'complex') {
    const c = D.complexes.find((x) => x.id === ds.reqComplexId) || D.complexes.find((x) => x.id === 'yeongtong-xi');
    if (!c) return null;
    return {
      kind, key: `complex:${c.id}`,
      title: '단지 준비 요청', sub: c.name,
      targetKicker: '요청 단지', targetMain: c.name,
      targetSub: `${c.households}세대 · ${c.precheckLabel} 사전점검 · 준비 중`,
      summary: `${c.name} 단지 도면·3D 준비 요청`,
      track: { request_kind: 'complex', complex_id: c.id },
    };
  }
  // complex-add
  const q = ds.q || '';
  return {
    kind: 'complex-add', key: `complex-add:${q}`,
    title: '우리 단지 추가 요청', sub: '아직 집스펙에 없는 단지',
    targetKicker: '요청 단지', targetMain: q ? `‘${q}’` : '단지명은 메모에 적어 주세요',
    targetSub: '단지명·타입·평형을 메모에 적으면 정리가 쉬워요',
    summary: q ? `새 단지 추가 요청: ${q}` : '새 단지 추가 요청',
    track: { request_kind: 'complex_add' },
  };
}
function openRequest(ctx) {
  if (!ctx) return;
  reqCtx = ctx;
  const titleEl = $('#reqTitle'), subEl = $('#reqSub'), tgtEl = $('#reqTarget');
  if (titleEl) titleEl.textContent = ctx.title;
  if (subEl) subEl.textContent = ctx.sub;
  if (tgtEl) {
    tgtEl.innerHTML = `<span class="rt-k">${escapeHtml(ctx.targetKicker)}</span><span class="rt-v">${escapeHtml(ctx.targetMain)}</span><span class="rt-s">${escapeHtml(ctx.targetSub)}</span>`;
  }
  const memo = $('#reqMemo'); if (memo) memo.value = '';
  const res = $('#reqResult'); if (res) { res.hidden = true; res.innerHTML = ''; }
  openSheet('request');
}
function submitRequest() {
  if (!reqCtx) return;
  const memo = (($('#reqMemo') && $('#reqMemo').value) || '').trim();
  trackEvent('request_submit', Object.assign({ request_key: reqCtx.key, request_summary: reqCtx.summary, memo_length: memo.length }, reqCtx.track || {}));
  const form = ZIPSEC_CONFIG.TALLY_FORM_URL;
  let opened = false;
  if (form) {
    try {
      const u = new URL(form);
      u.searchParams.set('target', reqCtx.summary);
      if (memo) u.searchParams.set('memo', memo);
      window.open(u.toString(), '_blank', 'noopener');
      opened = true;
    } catch (e) { /* 잘못된 URL이면 이동 없음 */ }
  }
  const res = $('#reqResult');
  if (res) {
    res.hidden = false;
    res.innerHTML = opened
      ? '<b>요청 양식을 새 창에서 열었어요.</b><br><span>도면 사진이 있으면 함께 올려 주세요.</span>'
      : '<b>요청을 보낼 수 없어요.</b><br><span>잠시 후 다시 시도해 주세요.</span>';
  }
  toast(opened ? '요청 양식을 열었어요' : '요청을 보낼 수 없어요');
}

/* ─────────────── ROUTER ─────────────── */
const screenEls = $$('.screen');
const ROUTES = [
  { name: 'home',    screen: 'home',    re: /^\/?$/ },
  { name: 'complex', screen: 'complex', re: /^\/complex\/([a-z0-9-]+)\/?$/ },
  { name: 'plan',    screen: 'plan',    re: /^\/plan\/([a-z0-9-]+)\/([A-Za-z0-9]+)\/?$/ },
  { name: 'kitchen', screen: 'kitchen', re: /^\/kitchen\/([a-z0-9-]+)\/([A-Za-z0-9]+)\/?$/ },
  { name: 'living',  screen: 'living',  re: /^\/living\/([a-z0-9-]+)\/([A-Za-z0-9]+)\/?$/ },
];

/* ─────────────── PLAN 2D — 오산세교 84B 정적 도면 + 영통자이 4타입 동적 도면 ─────────────── */
const planBoardEl = $('#planBoard');
const planBackEl = $('#planBack');
const planScreenEl = $('#screen-plan');
const planHeadEls = {
  kicker: $('#plKicker'), title: $('#plTitle'), sub: $('#plSub'),
  badges: $('#plBadges'), legend: $('#planLegend'), cta: $('#planCta'),
};
let OSAN_PLAN_SNAP = null;
function snapshotOsanPlan() {
  if (!planBoardEl || OSAN_PLAN_SNAP) return;
  OSAN_PLAN_SNAP = {
    board: planBoardEl.innerHTML,
    kicker: planHeadEls.kicker ? planHeadEls.kicker.textContent : '',
    title: planHeadEls.title ? planHeadEls.title.textContent : '',
    sub: planHeadEls.sub ? planHeadEls.sub.textContent : '',
    badges: planHeadEls.badges ? planHeadEls.badges.innerHTML : '',
    legend: planHeadEls.legend ? planHeadEls.legend.innerHTML : '',
    cta: planHeadEls.cta ? planHeadEls.cta.innerHTML : '',
    back: planBackEl ? (planBackEl.dataset.go || '#/complex/osan-hildesheim') : '#/complex/osan-hildesheim',
    aria: planScreenEl ? (planScreenEl.getAttribute('aria-label') || '') : '',
  };
}
function planPinsHTML(complexId, typeCode, pins) {
  return pins.map((pn) => {
    const cls = pn.cls || 'pin';
    const style = `left:${pn.left}%; top:${pn.top}%`;
    const inner = `<span class="pe" aria-hidden="true">${pn.pe}</span><span>${escapeHtml(pn.label)}</span>`;
    if (pn.go) {
      return `<button type="button" class="${cls}" id="pin-${pn.id}" data-go="${pn.go}" style="${style}" aria-label="${escapeHtml(pn.aria)}">${inner}</button>`;
    }
    const keyAttr = pn.reqKey ? ` data-req-key="${escapeHtml(pn.reqKey)}"` : '';
    return `<button type="button" class="${cls}" id="pin-${pn.id}" data-request="pin" data-req-complex-id="${complexId}" data-req-type="${typeCode}" data-req-pin="${escapeHtml(pn.req || pn.label)}"${keyAttr} style="${style}" aria-label="${escapeHtml(pn.aria)}">${inner}</button>`;
  }).join('');
}
function renderPlanScreen(complexId, typeCode) {
  snapshotOsanPlan();
  const c = complexById(complexId);
  const t = typeOf(c, typeCode);
  const plans = window.IPJUFIT_PLANS || {};
  const plan = plans[complexId] && plans[complexId][typeCode];
  if (!plan) {
    // 오산세교 84B — index.html 정적 SVG 복원
    if (OSAN_PLAN_SNAP) {
      if (planBoardEl) planBoardEl.innerHTML = OSAN_PLAN_SNAP.board;
      if (planHeadEls.kicker) planHeadEls.kicker.textContent = OSAN_PLAN_SNAP.kicker;
      if (planHeadEls.title) planHeadEls.title.textContent = OSAN_PLAN_SNAP.title;
      if (planHeadEls.sub) planHeadEls.sub.textContent = OSAN_PLAN_SNAP.sub;
      if (planHeadEls.badges) planHeadEls.badges.innerHTML = OSAN_PLAN_SNAP.badges;
      if (planHeadEls.legend) planHeadEls.legend.innerHTML = OSAN_PLAN_SNAP.legend;
      if (planHeadEls.cta) planHeadEls.cta.innerHTML = OSAN_PLAN_SNAP.cta;
      if (planBackEl) planBackEl.dataset.go = OSAN_PLAN_SNAP.back;
      if (planScreenEl) planScreenEl.setAttribute('aria-label', OSAN_PLAN_SNAP.aria || '2D 도면');
    }
    return;
  }
  const has3d = !!(t && t.has3d);
  const nReq = plan.pins.filter((x) => !x.go).length;
  if (planHeadEls.kicker) planHeadEls.kicker.textContent = `${c.name} · ${typeCode}`;
  if (planHeadEls.title) planHeadEls.title.textContent = `${typeCode} 2D 도면`;
  if (planHeadEls.sub) planHeadEls.sub.textContent = `전용 ${t.area.toFixed(2)}㎡ · 공급 ${t.supply.toFixed(2)}㎡ · ${t.households}세대 · ${t.note}`;
  if (planHeadEls.badges) planHeadEls.badges.innerHTML = `<span class="bdg bdg-warn">도식 평면도 · 실측 전 예시</span>${has3d ? '<span class="bdg bdg-emerald">주방 3D 가능</span>' : ''}`;
  if (planBoardEl) planBoardEl.innerHTML = plan.svg + planPinsHTML(complexId, typeCode, plan.pins);
  if (planHeadEls.legend) planHeadEls.legend.innerHTML = has3d
    ? `<span><i class="lg on"></i>3D 준비 1곳</span><span><i class="lg"></i>준비 중 ${nReq}곳 · 누르면 요청</span>`
    : `<span><i class="lg"></i>준비 중 ${nReq}곳 · 누르면 요청</span>`;
  if (planHeadEls.cta) planHeadEls.cta.innerHTML = has3d
    ? `<button class="cta-btn" type="button" data-go="${kitchenHash(complexId, typeCode)}"><span class="pe" aria-hidden="true">🍳</span> 냉장고장 눌러서 3D 배치 보기 <span class="ar">→</span></button>`
    : `<button class="cta-btn" type="button" data-request="pin" data-req-complex-id="${complexId}" data-req-type="${typeCode}" data-req-pin="냉장고장 3D"><span class="pe" aria-hidden="true">🍳</span> 냉장고장 3D 준비 중 · 요청하기 <span class="ar">→</span></button>`;
  if (planBackEl) planBackEl.dataset.go = `#/complex/${complexId}`;
  if (planScreenEl) planScreenEl.setAttribute('aria-label', `${c.name} ${typeCode} 2D 도면`);
}
/* 주방 3D 상단 크롬 — 단지별 정직 고지(오산: 공식 기준 / 영통자이: 예시 치수) */
function applyKitchenChrome() {
  const ks = kitchenSite();
  const chip = $('#honestyChip');
  if (chip) {
    const tx = chip.querySelector('span');
    if (tx) tx.textContent = ks.honesty;
    chip.classList.toggle('example', !ks.isOsan);
    chip.setAttribute('aria-label', ks.isOsan ? '치수 기준: 실측 전 · 공식 기준' : '치수 기준: 실측 전 · 예시 치수');
  }
  const back = $('#btnBack2D');
  if (back) back.setAttribute('aria-label', `${ks.name} ${ks.typeCode} 2D 도면으로 돌아가기`);
  const note = $('#searchSheetNote');
  if (note) note.textContent = ks.isOsan
    ? 'LG 공식 치수 기준 · 실제 설치 공간은 사전점검 실측이 필요해요'
    : `${ks.name} ${ks.typeCode}는 실측 전 · 예시 치수 기준 · 사전점검 때 실측이 필요해요`;
}
function parseHash() {
  let h = location.hash || '';
  if (h.startsWith('#')) h = h.slice(1);
  const qi = h.indexOf('?');
  const path = qi >= 0 ? h.slice(0, qi) : h;
  const query = new URLSearchParams(qi >= 0 ? h.slice(qi + 1) : '');
  return { path: path || '/', query };
}
function resolveInitialRoute() {
  // 이전 v1.2 공유 링크(?opt=… 또는 #?opt=…) → ④ 주방 3D로 바로 (해시 라우트로 정규화)
  const search = new URLSearchParams(location.search.replace(/^\?/, ''));
  const isLegacySearch = [...search.keys()].some((k) => SHARE_KEYS.includes(k));
  const isLegacyHash = /^#\?/.test(location.hash || '');
  if (isLegacySearch || isLegacyHash) {
    const qs = isLegacySearch ? location.search.replace(/^\?/, '') : location.hash.slice(2);
    const canonical = `${baseUrl()}${OSAN_KITCHEN_ROUTE}?${qs}`;
    try { history.replaceState(null, '', canonical); } catch (e) { location.hash = OSAN_KITCHEN_ROUTE + '?' + qs; }
  }
}
function applyShareQuery(q) {
  if (!applyUrlState(q)) return;
  build();
  syncMeasureInputs(true);
  syncUI();
  if (state.doorsOpen) setDoors(true, true);
  else if (doorTween.v !== 0) setDoors(false, true);
  applyPreset(state.preset, true);
}
function navigate(hash) {
  if (location.hash === hash) { applyRoute(); return; }
  location.hash = hash;
}
function applyRoute() {
  const { path, query } = parseHash();
  let route = ROUTES.find((r) => r.re.test(path));
  if (!route) {
    route = ROUTES[0];
    try { history.replaceState(null, '', baseUrl() + '#/'); } catch (e) { location.hash = '#/'; }
  }
  const m = route.re.exec(route.name === 'home' ? path : path) || [];
  let complexId = null, typeCode = null;
  if (route.name === 'complex') {
    complexId = (m[1] && complexById(m[1])) ? m[1] : 'osan-hildesheim';
    if (m[1] !== complexId) {
      try { history.replaceState(null, '', baseUrl() + '#/complex/' + complexId); } catch (e) { /* noop */ }
    }
  } else if (route.name === 'plan' || route.name === 'kitchen' || route.name === 'living') {
    const c = complexById(m[1]);
    const t = typeOf(c, m[2]);
    const ok = !!(c && t && t.hasPlan && (route.name !== 'kitchen' || t.has3d) && (route.name !== 'living' || (m[1] === 'yeongtong-xi' && m[2] === '84A')));
    if (!ok) {
      const fallback = route.name === 'kitchen' ? OSAN_KITCHEN_ROUTE : planHash('osan-hildesheim', '84B');
      route = route.name === 'kitchen' ? ROUTES[3] : ROUTES[2];
      complexId = 'osan-hildesheim'; typeCode = '84B';
      try { history.replaceState(null, '', baseUrl() + fallback); } catch (e) { location.hash = fallback; }
    } else {
      complexId = m[1]; typeCode = m[2];
    }
  }
  const name = route.name;
  const changed = name !== activeScreen;
  activeScreen = name;
  screenEls.forEach((s) => s.classList.toggle('on', s.dataset.screen === route.screen));
  document.documentElement.dataset.screen = name;
  if (name !== 'kitchen') closeSheets();
  if (name === 'home') {
    document.title = '집스펙 (ZIPSPEC) · 내 아파트 실측·가전 배치 DB';
    renderHome();
  }
  if (name === 'complex') {
    const c = complexById(complexId) || D.complexes[0];
    document.title = `${c.name} · 전체 ${c.types.length}타입 · 집스펙 ZIPSPEC`;
    renderComplexScreen(c.id);
  }
  if (name === 'plan') {
    const c = complexById(complexId);
    document.title = `${typeCode} 2D 도면 · ${c.name} · 집스펙 ZIPSPEC`;
    renderPlanScreen(c.id, typeCode);
  }
  if (name === 'living') {
    document.title = '영통자이 센트럴파크 84A 거실 3D · 집스펙 ZIPSPEC';
  }
  if (name === 'kitchen') {
    kitchenCtx.complexId = complexId; kitchenCtx.typeCode = typeCode;
    // v3.2: 단지·타입이 바뀌면 그 타입의 전용 씬으로 다시 짓는다 (다른 단지 3D 씬 재사용 금지)
    if (builtProfile !== sceneProfile()) { build(); syncMeasureInputs(true); syncUI(); }
    const c = complexById(complexId);
    document.title = `${c.name} ${typeCode} 주방 3D · 집스펙 ZIPSPEC`;
    applyKitchenChrome();
    if ([...query.keys()].length) applyShareQuery(query);
    requestAnimationFrame(() => {
      resize();
      if (!userOrbited) applyPreset(state.preset, true);
      needsRender = true;
    });
    syncUrl();
  }
  if (changed) {
    const sc = document.querySelector('.screen.on');
    if (sc) sc.scrollTop = 0;
    const params = { screen_name: name };
    if (complexId) params.complex_id = complexId;
    if (typeCode) params.unit_type = typeCode;
    trackEvent('screen_view', params);
  }
}

/* ─────────────── v2.0 EVENTS ─────────────── */
const homeSearchEl = $('#homeSearch'), homeClearEl = $('#homeSearchClear');
if (homeSearchEl) {
  homeSearchEl.addEventListener('input', () => {
    const v = homeSearchEl.value || '';
    if (homeClearEl) homeClearEl.hidden = !v;
    renderHome(v);
  });
}
if (homeClearEl) {
  homeClearEl.addEventListener('click', () => {
    if (homeSearchEl) { homeSearchEl.value = ''; homeSearchEl.focus(); }
    homeClearEl.hidden = true;
    renderHome('');
  });
}
const homeEmptyReqEl = $('#homeEmptyReq');
if (homeEmptyReqEl) {
  homeEmptyReqEl.addEventListener('click', () => openRequest(requestCtxFromEl({ dataset: { request: 'complex-add', q: homeEmptyReqEl.dataset.q || '' } })));
}
const btnBack2DEl = $('#btnBack2D');
if (btnBack2DEl) {
  btnBack2DEl.addEventListener('click', () => { closeSheets(); navigate(planHash(kitchenCtx.complexId, kitchenCtx.typeCode)); });
}
const reqSubmitEl = $('#reqSubmit');
if (reqSubmitEl) reqSubmitEl.addEventListener('click', submitRequest);

document.addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]');
  if (go) { e.preventDefault(); navigate(go.dataset.go); return; }
  const rq = e.target.closest('[data-request]');
  if (rq) { e.preventDefault(); openRequest(requestCtxFromEl(rq)); return; }
});

/* v2.4 QA 훅 — 레이캐스트로 동측 벽면 평면(z = frontZ) 정렬·알코브 깊이·열린 복도(냉장고장 우측)를 측정 (mm) */
function geometryProbe() {
  if (sceneProfile() === 'yeongtong-84a') return geometryProbeYT84A();
  dynamic.updateMatrixWorld(true);
  const fz = layoutDef().frontZ * MM;
  const half = (roomWidthMm() * MM) / 2;
  const xDoor0 = -half + COOK_D, xDoor1 = xDoor0 + DOOR_W, xPanel1 = xDoor1 + PANEL_W;
  const recessW = recessWidthMm() * MM;
  const xRecessEnd = xPanel1 + recessW, xRightEnd = half;
  const xC1 = xRecessEnd + CORRIDOR_WALL_T;      // 복도 북측 벽 복도 쪽 면
  const xS = xRecessEnd + CORRIDOR_W;            // 복도 남측 경계면 (침실2 벽)
  const bs = bays();
  const bayCx = (i) => {
    let x = xPanel1 + (state.layoutId === 'homebar' ? HOMEBAR_W : 0);
    for (let k = 0; k < i; k++) x += bs[k].w * MM;
    return x + (bs[i].w * MM) / 2;
  };
  const meshes = [];
  dynamic.traverse((o) => { if (o.isMesh && o.geometry && o.material && o.material.colorWrite !== false) meshes.push(o); });
  const rc = new THREE.Raycaster();
  const rayHit = (x, y) => {
    rc.set(new THREE.Vector3(x, y, 8), new THREE.Vector3(0, 0, -1));
    const hit = rc.intersectObjects(meshes, false)[0];
    if (!hit) return null;
    const gp = hit.object.geometry.parameters || {};
    return { z: hit.point.z, w: gp.width || null, h: gp.height || null, d: gp.depth || null };
  };
  const ray = (x, y) => { const h = rayHit(x, y); return h ? h.z : null; };
  const mm = (z) => (z == null ? null : Math.round((z - fz) * 10000) / 10);
  const axisHit = (ox, oy, oz, dx, dy, dz) => {
    rc.set(new THREE.Vector3(ox, oy, oz), new THREE.Vector3(dx, dy, dz).normalize());
    const h = rc.intersectObjects(meshes, false)[0];
    return h ? { p: h.point, m: h.object.material, geo: h.object.geometry } : null;
  };
  const faces = {
    doorWall: mm(ray(xDoor0 - 0.30, 1.35)),          // 다용도실 문 왼쪽 평벽 (조리대·후드 위 빈 벽면)
    doorLintel: mm(ray((xDoor0 + xDoor1) / 2, 2.36)), // 문 상부 벽
    panel: mm(ray(xDoor1 + 0.10, 0.55)),             // 문틀 ↔ 알코브 평벽 패널
    topCab: mm(ray(bayCx(0) - 0.20, 2.18)),          // 상부장 도어 앞면 (도어 중앙 홈은 피함)
    wallAbove: mm(ray(bayCx(0), 2.42)),              // 상부장 위 벽 띠
    bay1Front: mm(ray(bayCx(0) - 0.25, 1.0)),        // 칸 1 가전 문 앞면 (문 사이 홈은 피함)
  };
  if (bs.length > 1) faces.bay2Front = mm(ray(bayCx(1), 1.0));

  // ── v2.4: 냉장고장 오른쪽 = 열린 복도 (v2.3 의 닫힌 평벽·가짜 창 개구부 없음) ──
  // (1) 복도 폭 중앙 정면(+z → −z) 레이: fz 앞 닫힌 평벽이 아니라 복도 깊은 끝(현관 방향)에서만 히트해야 열린 복도
  const openHit = rayHit((xRecessEnd + xS) / 2, 1.10);
  const corridorOpen = openHit ? openHit.z < fz - 1.6 : true;
  const corridorOpenHitMm = openHit ? Math.round((openHit.z - fz) * 1000) : null;
  // (2) 복도 북측 벽면(x) — 복도 안에서 −x 방향 레이
  const nHit = axisHit(xC1 + 0.50, 1.10, fz - 1.20, -1, 0, 0);      // 욕실1 문보다 근쪽 벽면
  const northWallFromRecessMm = nHit ? Math.round((nHit.p.x - xRecessEnd) * 1000) : null; // ≈ 120
  const sHit = axisHit(xC1 + 0.50, 1.10, fz - 2.20, 1, 0, 0);        // 복도 남측(침실2 벽)
  const southWallFromRecessMm = sHit ? Math.round((sHit.p.x - xRecessEnd) * 1000) : null; // ≈ 1200
  // (2b) 복도 입구 남측(전면 오른쪽) — 침실2 벽 코너가 평면(z = frontZ)에 있는지
  const frontCornerMm = mm(ray(xS + 0.50, 1.10));                  // ≈ 0 (전면 평면 위 침실2 벽 코너)
  // (3) 욕실1 문 — 복도 북측 벽면의 문 위치(깊이 2.42m 지점)에서 −x 레이: 문짝 앞면이 벽면보다 약 19mm 앞
  const bMid = axisHit(xC1 + 0.50, 1.05, fz - 2.42, -1, 0, 0);
  const bathDoorMm = bMid ? Math.round((bMid.p.x - xRecessEnd) * 1000) : null;      // ≈ 139
  // (4) 복도 바닥 — 같은 페일 오크 강마루 평면이 끊김 없이 이어짐
  const fHit = axisHit(xC1 + 0.50, 1.30, fz - 3.30, 0, -1, 0);
  const floorY = fHit ? Math.round(fHit.p.y * 1000) : null;
  const floorOak = !!(fHit && fHit.m && fHit.m.map === tex.floor);

  // ── v2.8: 천장고 — 복도 위 빈 지점에서 위쪽(+y) 레이: 공고문 공식 2,300mm ──
  const cUp = axisHit(xC1 + 0.20, 1.0, fz - 1.5, 0, 1, 0);
  const ceilYmm = cUp ? Math.round(cUp.p.y * 1000) : null;

  // 벽면 구간(문틀 오른쪽 ~ 복도 앞)에서 평면보다 앞으로 나온 가장 앞쪽 면 (아치트라브 31mm 허용)
  const box = new THREE.Box3();
  let frontMost = -Infinity;
  for (const m of dynamic.children) {
    if (!m.isMesh || !m.material || m.material.colorWrite === false) continue;
    box.setFromObject(m);
    if (box.max.x < xDoor0 + 0.05 || box.min.x > xRightEnd + 0.01) continue;
    if (box.min.z > fz + 0.5 || box.max.z > fz + 1.0) continue;
    if (box.max.z > frontMost) frontMost = box.max.z;
  }
  const wallVals = ['doorWall', 'doorLintel', 'panel', 'topCab', 'wallAbove'].map((k) => faces[k]);
  return {
    layout: state.layoutId, fzMm: Math.round(fz * 1000), recessMm: recessWidthMm(), wallMm: roomWidthMm(),
    /* v3.0: 3개 옵션 공통 고정 알코브 폭·복도 시작 X(월드 mm) — 옵션 전환에도 0mm 고정 검증용 */
    alcoveTotalMm: alcoveTotalMm(), bayWidthsMm: bs.map((b) => b.w),
    recessStartXmm: Math.round(xPanel1 * 1000), recessEndXmm: Math.round(xRecessEnd * 1000),
    corridorStartXmm: Math.round(xRecessEnd * 1000),
    corridorStartMeasuredXmm: nHit ? Math.round((nHit.p.x - CORRIDOR_WALL_T) * 1000) : null,
    selections: sel.map((s) => (s ? { productId: s.productId, finish: s.finish } : null)),
    camera: { x: +camera.position.x.toFixed(4), y: +camera.position.y.toFixed(4), z: +camera.position.z.toFixed(4), tx: +controls.target.x.toFixed(4), ty: +controls.target.y.toFixed(4), tz: +controls.target.z.toFixed(4) },
    ceilYmm,
    faces, wallSpreadMm: Math.round((Math.max(...wallVals) - Math.min(...wallVals)) * 100) / 100,
    frontMostMm: Math.round((frontMost - fz) * 10000) / 10,
    corridor: {
      open: corridorOpen, openHitMm: corridorOpenHitMm, widthMm: Math.round(CORRIDOR_W * 1000), lenMm: Math.round(CORRIDOR_LEN * 1000),
      wallThicknessMm: Math.round(CORRIDOR_WALL_T * 1000),
      northWallFromRecessMm, southWallFromRecessMm, frontCornerMm, bathDoorMm, floorY, floorOak,
    },
  };
}

/* v3.2 QA 훅 — 영통자이 84A 전용 씬 검증: ① 냉장고장 벽면·알코브(mm) ② 왼쪽 다용도실 문·오른쪽 안방 문(열림)
   ③ 오른쪽에 열린 복도가 없음(벽) ④ ㄷ자 주방(북측 싱크대·서측 인덕션·펜인슐라) ⑤ 천장고 */
function geometryProbeYT84A() {
  dynamic.updateMatrixWorld(true);
  const C = YT84A;
  const fz = layoutDef().frontZ * MM;
  const bs = bays();
  const bayCx = (i) => {
    let x = -C.alcoveHalf + (state.layoutId === 'homebar' ? HOMEBAR_W : 0);
    for (let k = 0; k < i; k++) x += bs[k].w * MM;
    return x + (bs[i].w * MM) / 2;
  };
  const meshes = [];
  dynamic.traverse((o) => { if (o.isMesh && o.geometry && o.material && o.material.colorWrite !== false) meshes.push(o); });
  const rc = new THREE.Raycaster();
  const rayHit = (x, y, z0 = 8) => {
    rc.set(new THREE.Vector3(x, y, z0), new THREE.Vector3(0, 0, -1));
    const hit = rc.intersectObjects(meshes, false)[0];
    return hit ? { z: hit.point.z, mat: hit.object.material } : null;
  };
  const ray = (x, y) => { const h = rayHit(x, y); return h ? h.z : null; };
  const mm = (z) => (z == null ? null : Math.round((z - fz) * 10000) / 10);
  const axisHit = (ox, oy, oz, dx, dy, dz) => {
    rc.set(new THREE.Vector3(ox, oy, oz), new THREE.Vector3(dx, dy, dz).normalize());
    const h = rc.intersectObjects(meshes, false)[0];
    return h ? { p: h.point, m: h.object.material } : null;
  };
  const yOf = (x, z) => {
    rc.set(new THREE.Vector3(x, 3.0, z), new THREE.Vector3(0, -1, 0));
    const h = rc.intersectObjects(meshes, false)[0];
    return h ? Math.round(h.point.y * 1000) : null;
  };

  const faces = {
    topCab: mm(ray(bayCx(0) - 0.20, 2.18)),        // 상부장 앞면 (= 알코브 기준면 fz)
    topCab2: mm(ray(bayCx(bs.length - 1) - 0.20, 2.18)),
    bay1Front: mm(ray(bayCx(0) - 0.25, 1.0)),      // 칸 1 가전 앞면
    utilLintel: mm(ray((C.utilDoor.x0 + C.utilDoor.x1) / 2, 2.25)),   // 다용도실 문 상부 벽
    utilPierLeft: mm(ray(C.utilDoor.x0 - 0.20, 1.0)),                 // 문 북측(왼쪽) 벽
    utilPierRight: mm(ray(C.utilDoor.x1 + 0.04, 1.0)),                // 문 남측(오른쪽) 기둥
    bedLintel: mm(ray((C.bedDoor.x0 + C.bedDoor.x1) / 2, 2.25)),      // 안방 문 상부 벽
    rightWall: mm(ray(C.rightEndX - 0.30, 1.1)),                      // 안방 문 오른쪽 벽 (= 열린 복도 아님)
  };
  if (bs.length > 1) faces.bay2Front = mm(ray(bayCx(1), 1.0));

  // 문 안쪽(열린 문 너머) 깊이 — 문짝은 힌지에서 안쪽(−z)으로 열려 있고 안쪽 공간이 보인다
  const utilIn = rayHit((C.utilDoor.x0 + C.utilDoor.x1) / 2, 1.35);
  const bedIn = rayHit((C.bedDoor.x0 + C.bedDoor.x1) / 2, 1.35);
  // 오른쪽 열린 복도 여부: 알코브 오른끝에서 +0.75m 지점을 정면(+z→−z)으로 쏘면 벽(fz 기준 0)에 막혀야 함 (열린 복도면 깊숙이 뚫림)
  const rightHit = rayHit(C.alcoveHalf + 0.75, 1.10);
  const corridorOpen = rightHit ? rightHit.z < fz - 1.0 : true;

  // ㄷ자 주방
  const northCounterTop = yOf(C.leftWallX + 0.32, 0.45);      // 북측 싱크대 (북측 벽 코너 쪽)
  const northCounterTop2 = yOf(C.leftWallX + 0.32, 1.90);     // 북측 싱크대 (남측 끝 쪽)
  const diningFloor = yOf(-0.80, 1.90);                        // 식당 바닥 (조리대 아닌 곳)
  const westCounterTop = yOf(-0.55, 2.45);                     // 서측(알파룸 벽) 조리대
  const peninsulaTop = yOf(-0.37, 1.80);                       // 남측 회귀(펜인슐라)
  const peninsulaEndFloor = yOf(-0.37, 1.05);                  // 펜인슐라 끝 바깥(열린 식당)
  const cooktopHit = (() => {
    rc.set(new THREE.Vector3(-1.06, 3.0, 2.335), new THREE.Vector3(0, -1, 0));
    const h = rc.intersectObjects(meshes, false)[0];
    return h ? Math.round(h.point.y * 1000) : null;
  })();
  const sinkHit = yOf(-1.74, 1.13);
  const winHit = axisHit(-1.6, 1.60, 1.6, -1, 0, 0);
  const cUp = axisHit(0.2, 1.0, 1.2, 0, 1, 0);
  const ceilYmm = cUp ? Math.round(cUp.p.y * 1000) : null;

  return {
    sceneProfile: 'yeongtong-84a',
    layout: state.layoutId, fzMm: Math.round(fz * 1000), recessMm: recessWidthMm(), wallMm: Math.round(YT84A_W * 1000),
    alcoveTotalMm: alcoveTotalMm(), bayWidthsMm: bs.map((b) => b.w),
    alcoveLeftMm: Math.round(-YT84A.alcoveHalf * 1000), alcoveRightMm: Math.round(YT84A.alcoveHalf * 1000),
    leftWallMm: Math.round(C.leftWallX * 1000), rightEndMm: Math.round(C.rightEndX * 1000),
    selections: sel.map((s) => (s ? { productId: s.productId, finish: s.finish } : null)),
    camera: { x: +camera.position.x.toFixed(4), y: +camera.position.y.toFixed(4), z: +camera.position.z.toFixed(4), tx: +controls.target.x.toFixed(4), ty: +controls.target.y.toFixed(4), tz: +controls.target.z.toFixed(4) },
    ceilYmm, faces,
    doors: {
      util: { x0Mm: Math.round(C.utilDoor.x0 * 1000), x1Mm: Math.round(C.utilDoor.x1 * 1000), widthMm: Math.round((C.utilDoor.x1 - C.utilDoor.x0) * 1000), openDepthMm: utilIn ? Math.round((utilIn.z - fz) * 1000) : null },
      bedroom: { x0Mm: Math.round(C.bedDoor.x0 * 1000), x1Mm: Math.round(C.bedDoor.x1 * 1000), widthMm: Math.round((C.bedDoor.x1 - C.bedDoor.x0) * 1000), openDepthMm: bedIn ? Math.round((bedIn.z - fz) * 1000) : null },
    },
    corridor: { open: corridorOpen, rightWallMm: rightHit ? mm(rightHit.z) : null },
    kitchen: {
      northCounterTopMm: northCounterTop, northCounterTop2Mm: northCounterTop2, diningFloorMm: diningFloor,
      westCounterTopMm: westCounterTop, peninsulaTopMm: peninsulaTop, peninsulaEndFloorMm: peninsulaEndFloor,
      cooktopTopMm: cooktopHit, sinkTopMm: sinkHit,
      windowHit: !!winHit, windowEmissive: !!(winHit && winHit.m && winHit.m.isMeshBasicMaterial),
    },
  };
}

/* v2.8 QA 훅 — 문 열기(≈85°) 상태의 도어별 월드 AABB와 상호 간섭(겹침) 여부 */
function doorProbe() {
  dynamic.updateMatrixWorld(true);
  const boxOf = (p) => new THREE.Box3().setFromObject(p.obj);
  const boxes = doorPivots.map((p, i) => {
    const b = boxOf(p);
    return {
      i, type: p.type, rotDeg: p.type === 'swing' ? Math.round(Math.abs(p.obj.rotation.y) * 1800 / Math.PI) / 10 : 0,
      min: b.min.toArray().map((v) => Math.round(v * 1000)), max: b.max.toArray().map((v) => Math.round(v * 1000)),
    };
  });
  const overlaps = [];
  for (let a = 0; a < doorPivots.length; a++) for (let b2 = a + 1; b2 < doorPivots.length; b2++) {
    const A = boxOf(doorPivots[a]).expandByScalar(-0.0005);
    const B = boxOf(doorPivots[b2]).expandByScalar(-0.0005);
    if (A.intersectsBox(B)) overlaps.push([a, b2]);
  }
  return {
    count: doorPivots.length,
    maxDeg: boxes.reduce((m, b) => Math.max(m, b.rotDeg), 0),
    overlaps, boxes,
  };
}

/* ─────────────── TEST / QA HOOKS ─────────────── */
window.IPJUFIT = {
  ready: false,
  state,
  geometryProbe,
  doorProbe,
  sceneProfile,
  profileMap: KITCHEN_SCENE,
  rules: { ceilMm: Math.round(CEIL_H * 1000), doorTopMm: Math.round(DOOR_TOP * 1000), doorOpenRad: DOOR_OPEN_MAX },
  bays,
  activeBayState,
  activeProduct,
  clearance: () => clearance(activeBayState(), activeProduct()),
  clearanceFor: (pid) => clearance(activeBayState(), PRODUCTS[pid]),
  setLayout,
  selectBay,
  setProduct: (pid) => { setProduct(state.activeBay, pid); },
  setFinish: (fid) => setFinish(state.activeBay, fid),
  openDoors: setDoors,
  setMeasure: (o) => { if (o && o.w != null) setAlcoveWidth(state.activeBay, o.w); const rest = Object.assign({}, o); delete rest.w; Object.assign(activeBayState(), rest); build(); syncMeasureInputs(true); syncUI(); },
  resetMeasure,
  setPreset: (name, instant = true) => applyPreset(name, instant),
  openSheet,
  closeSheets,
  openSearchFor: (i) => { selectBay(i); openSheet('search'); },
  shareUrl,
  shareSummary,
  doShare,
  syncUrl,
  debugRay: (nx, ny) => {
    raycaster.setFromCamera(new THREE.Vector2(nx, ny), camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    return { count: hitMeshes.length, hits: hits.slice(0, 4).map((h) => ({ bay: h.object.userData.bay, d: +h.distance.toFixed(3), g: h.object.geometry.type })) };
  },
  camera,
  controls,
  scene,
  /* v2.0 router / request hooks */
  navigate,
  applyRoute,
  applyShareQuery,
  openRequest,
  submitRequest,
  trackEvent,
  ddayDays,
  screen: () => activeScreen,
  config: ZIPSEC_CONFIG,
};

/* ─────────────── BOOT ─────────────── */
initAnalytics();
initTextures();
resolveInitialRoute();
snapshotOsanPlan();
build();
applyRoute();
resize();
syncUI();
if (state.doorsOpen) setDoors(true, true);
requestAnimationFrame(frame);
window.addEventListener('hashchange', () => applyRoute());

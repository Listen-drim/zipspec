/* 집스펙 — 영통자이 센트럴파크 84A 거실 3D
   2D 도면(plans.js 84A)과 동일 구조:
   - 거실 rect x174.8~300.7 / y132.8~269.7 (125.9×136.9, 비율 0.92) → 4,600×5,000mm 예시 치수
   - 남측 전면 창호 x190.2~285.3 (거실 폭의 75.5%, 서측에서 12.2% 지점 시작)
   - 북측은 주방·식당으로 개방, 동측 북단에 안방 문 개구부(y135.0~156.1), 서측 벽은 y175.5부터
   마감재: 공고 옵션표 기준 추정 (기본 강마루·웜화이트 벽지 / STYLE UP 아트월 시트패널·리니어조명 /
   바닥 마감 옵션 포셀린타일). 84A 실물 유니트 없음 — 실측 전·예시. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const $ = (s) => document.querySelector(s);
let W = 4.6, D = 5.0; const H = 2.4, COVE_H = 2.5; // m, 실측 입력 시 갱신
const PRODUCTS = (window.IPJUFIT_DATA && window.IPJUFIT_DATA.livingProducts) || [];
const byId = (id) => PRODUCTS.find((p) => p.id === id);
const state = {
  tv: byId('sam-qn75'), sofa: byId('jakomo-dears4'),
  floor: 'wood', art: 'basic', cam: 'sofa', chaiseSide: 'south', roomW: 4600, roomD: 5000, measured: false, showStand: true, showBar: true,
  sheetKind: 'tv', searchCat: 'all', searchQ: '',
};
const tvM = () => ({ w: state.tv.w / 1000, h: state.tv.h / 1000, d: state.tv.d / 1000 });
const sofaM = () => ({
  w: state.sofa.w / 1000, d: state.sofa.d / 1000, h: state.sofa.h / 1000,
  chaise: state.sofa.chaise ? state.sofa.chaise / 1000 : 0,
  seats: state.sofa.seats || (state.sofa.w >= 2600 ? 4 : 3),
});

let renderer, scene, camera, controls, built = false, dyn = null, raf = 0, ceilingGroup = null;

function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const woodTex = () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#CDBD9E'; g.fillRect(0, 0, w, h);
  const rows = 6;
  for (let i = 0; i < rows; i++) {
    const y = (h / rows) * i, l = 0.94 + Math.random() * 0.1;
    g.fillStyle = `rgb(${202 * l | 0},${186 * l | 0},${156 * l | 0})`; g.fillRect(0, y, w, h / rows);
    g.strokeStyle = 'rgba(120,88,55,.35)'; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    const joint = ((i * 197) % w);
    g.beginPath(); g.moveTo(joint, y); g.lineTo(joint, y + h / rows); g.stroke();
    for (let k = 0; k < 26; k++) {
      g.strokeStyle = `rgba(140,105,65,${0.05 + Math.random() * 0.08})`;
      const gy = y + Math.random() * (h / rows);
      g.beginPath(); g.moveTo(0, gy);
      g.bezierCurveTo(w * .3, gy + 2, w * .6, gy - 2, w, gy + 1); g.stroke();
    }
  }
}, 2.2, 2.4);
const tileTex = () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#DDD8CF'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${150 + Math.random() * 60 | 0},${140 + Math.random() * 50 | 0},${125 + Math.random() * 40 | 0},.12)`;
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
  g.strokeStyle = '#CFC9BE'; g.lineWidth = 3;
  for (let i = 0; i <= 2; i++) {
    g.beginPath(); g.moveTo((w / 2) * i, 0); g.lineTo((w / 2) * i, h); g.stroke();
    g.beginPath(); g.moveTo(0, (h / 2) * i); g.lineTo(w, (h / 2) * i); g.stroke();
  }
}, 2.3, 2.5);
const wallTex = (base) => canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 1800; i++) {
    g.fillStyle = `rgba(120,110,95,${Math.random() * 0.05})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1.4, 1.4);
  }
}, 3, 1.4);
const panelTex = () => canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#D6CBB8'; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 64) {
    g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x, 0, 30, h);
    g.strokeStyle = 'rgba(105,90,70,.45)'; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke();
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(120,100,75,${Math.random() * 0.07})`;
    g.fillRect(Math.random() * w, Math.random() * h, 1.5, 6);
  }
}, 2.4, 1.2);
// 화면: 삼성 Neo QLED 실제 제품 이미지의 그린·블루 추상 화면을 참고 (변형 금지 원칙)
const screenTex = () => canvasTex(512, 288, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, w, h);
  gr.addColorStop(0, '#0B5FA5'); gr.addColorStop(.35, '#19B8A6'); gr.addColorStop(.65, '#7ED957'); gr.addColorStop(1, '#C6F16D');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const blob = (x, y, r, c) => { const rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, c); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  blob(w * .18, h * .3, 150, 'rgba(0,60,180,.75)');
  blob(w * .55, h * .45, 190, 'rgba(220,255,190,.85)');
  blob(w * .85, h * .25, 140, 'rgba(30,200,90,.8)');
  blob(w * .35, h * .85, 160, 'rgba(0,150,200,.7)');
});

const M = {
  wall: () => new THREE.MeshStandardMaterial({ color: '#CFC8BD', roughness: .94 }),
  ceil: () => new THREE.MeshStandardMaterial({ color: '#EAE6DF', roughness: .95, emissive: '#EAE6DF', emissiveIntensity: .66 }),
  trim: () => new THREE.MeshStandardMaterial({ color: '#F0EDE7', roughness: .55 }),
  frame: () => new THREE.MeshStandardMaterial({ color: '#EDEEF0', roughness: .45, metalness: .25 }),
};
function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function rbox(w, h, d, mat, x, y, z) {
  // 둥근 모서리 박스 (실제 가구 형태 유지, 과한 변형 금지)
  const r = Math.min(.06, w / 2 - .01, h / 2 - .01, d / 2 - .01);
  const shape = new THREE.Shape();
  const hw = w / 2 - r, hh = h / 2 - r;
  shape.moveTo(-hw, -h / 2); shape.lineTo(hw, -h / 2); shape.absarc(hw, -hh, r, -Math.PI / 2, 0);
  shape.lineTo(w / 2, hh); shape.absarc(hw, hh, r, 0, Math.PI / 2);
  shape.lineTo(-hw, h / 2); shape.absarc(-hw, hh, r, Math.PI / 2, Math.PI);
  shape.lineTo(-w / 2, -hh); shape.absarc(-hw, -hh, r, Math.PI, Math.PI * 1.5);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: Math.max(.01, d - r * 2), bevelEnabled: true, bevelThickness: r, bevelSize: r * .9, bevelSegments: 3, curveSegments: 8 });
  geo.translate(0, 0, -d / 2 + r);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}

function buildRoom(g) {
  const floorMat = new THREE.MeshStandardMaterial({
    map: state.floor === 'wood' ? woodTex() : tileTex(),
    roughness: state.floor === 'wood' ? .58 : .34, envMapIntensity: .5,
    color: state.floor === 'wood' ? '#F0DFC4' : '#FFFFFF',
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; g.add(floor);
  // 북측 주방·식당으로 이어지는 바닥 연장 (개방 구조 표현)
  const ext = new THREE.Mesh(new THREE.PlaneGeometry(W * .72, 2.6), floorMat);
  ext.rotation.x = -Math.PI / 2; ext.position.set(.25, -.001, -D / 2 - 1.3); ext.receiveShadow = true; g.add(ext);

  const wall = M.wall(), trim = M.trim();
  // 서측 벽 (도면: y175.5~269.7 구간만 벽, 북단은 복도 개방) → 남측 68.8% 구간
  const westLen = D * (94.2 / 136.9);
  g.add(box(.12, H, westLen, wall, -W / 2 - .06, H / 2, D / 2 - westLen / 2));
  // 동측 벽 (아트월/TV 벽) — 공고 '거실 후면 아트월', 아트월은 통상 안방 쪽 벽(84A는 동측 안방)이라는 근거로 배치. 실물 확인 전 추정
  // 안방 문 개구부(북단 y135~156.1) 제외
  const doorZ = -D / 2 + D * ((156.1 - 132.8) / 136.9); // 개구부 남단
  const eastLen = D / 2 - doorZ;
  const artMat = state.art === 'styleup'
    ? new THREE.MeshStandardMaterial({ map: panelTex(), roughness: .82 })
    : new THREE.MeshStandardMaterial({ color: '#C4BCB1', roughness: .86 });
  g.add(box(.12, H, eastLen, artMat, W / 2 + .06, H / 2, doorZ + eastLen / 2));
  // 동측 북단 벽 조각 + 문 개구부 상인방
  const northSeg = doorZ - (-D / 2) - .9;
  if (northSeg > 0) g.add(box(.12, H, northSeg, wall, W / 2 + .06, H / 2, -D / 2 + northSeg / 2));
  g.add(box(.12, H - 2.1, .9, wall, W / 2 + .06, 2.1 + (H - 2.1) / 2, doorZ - .45));
  // 안방 문 (닫힌 상태, 웜화이트 도어)
  const door = box(.05, 2.1, .88, new THREE.MeshStandardMaterial({ color: '#EDEAE3', roughness: .6 }), W / 2 + .02, 1.05, doorZ - .45);
  g.add(door);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(.03, 16, 12),
    new THREE.MeshStandardMaterial({ color: '#B9BDC4', metalness: .8, roughness: .3 }));
  knob.position.set(W / 2 - .04, 1.02, doorZ - .78); g.add(knob);

  const southStart = g.children.length;
  // 남측 창호 벽: 창 폭 = 거실 폭 75.5%, 서측 12.2% 지점 시작 (도면 비율)
  const winW = W * .755, winX0 = -W / 2 + W * .122, winX1 = winX0 + winW;
  const sill = .25, head = 2.32;
  g.add(box(winX0 + W / 2, H, .14, wall, (-W / 2 + winX0) / 2, H / 2, D / 2 + .07));
  g.add(box(W / 2 - winX1, H, .14, wall, (winX1 + W / 2) / 2, H / 2, D / 2 + .07));
  g.add(box(winW, sill, .14, wall, (winX0 + winX1) / 2, sill / 2, D / 2 + .07));
  g.add(box(winW, H - head, .14, wall, (winX0 + winX1) / 2, (head + H) / 2, D / 2 + .07));
  // 창호 프레임 4분할 + 유리
  const frame = M.frame();
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(winW, head - sill),
    new THREE.MeshPhysicalMaterial({ color: '#DCE9EC', transparent: true, opacity: .22, roughness: .06, metalness: 0 }));
  glass.position.set((winX0 + winX1) / 2, (sill + head) / 2, D / 2 + .07); glass.rotation.y = Math.PI; g.add(glass);
  for (let i = 0; i <= 4; i++) {
    const x = winX0 + (winW / 4) * i;
    g.add(box(.055, head - sill, .09, frame, x, (sill + head) / 2, D / 2 + .07));
  }
  g.add(box(winW, .055, .09, frame, (winX0 + winX1) / 2, head - .03, D / 2 + .07));
  g.add(box(winW, .055, .09, frame, (winX0 + winX1) / 2, sill + .03, D / 2 + .07));
  g.add(box(winW, .04, .07, frame, (winX0 + winX1) / 2, 1.05, D / 2 + .07));
  // 창밖 하늘·원경
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(30, 12),
    new THREE.MeshBasicMaterial({ map: canvasTex(512, 256, (c, w, h) => {
      const gr = c.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#BFD9E8'); gr.addColorStop(.62, '#E9EFEA'); gr.addColorStop(1, '#CBD8C4');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(140,160,150,.5)';
      for (let i = 0; i < 9; i++) { const bw = 26 + Math.random() * 40; c.fillRect(i * 60 + 6, h * .52 + Math.random() * 18, bw, h * .48); }
    }) }));
  sky.position.set(0, 3.2, D / 2 + 7); sky.rotation.y = Math.PI; g.add(sky);
  // 커튼 (양쪽, 린넨)
  const curtMat = new THREE.MeshStandardMaterial({ color: '#EFE7DA', roughness: .95, side: THREE.DoubleSide });
  [winX0 + .16, winX1 - .16].forEach((x) => {
    const geo = new THREE.PlaneGeometry(.42, head - .02, 24, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 34) * .035);
    geo.computeVertexNormals();
    const cur = new THREE.Mesh(geo, curtMat);
    cur.position.set(x, head / 2, D / 2 - .13); cur.rotation.y = Math.PI; cur.castShadow = true; g.add(cur);
  });
  g.add(box(winW + .3, .035, .035, frame, (winX0 + winX1) / 2, head + .05, D / 2 - .13));

  g.children.slice(southStart).forEach((o) => { o.castShadow = false; }); // 창호 그림자는 냉장고장처럼 부드럽게 — 강한 창틀 그림자 제거
  // 천장 + 우물천장(2.5m) 박스 + 간접조명
  ceilingGroup = new THREE.Group(); g.add(ceilingGroup);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), M.ceil());
  ceil.rotation.x = Math.PI / 2; ceil.position.y = H; ceilingGroup.add(ceil);
  const coveW = W - 1.1, coveD = D - 1.5;
  const cove = new THREE.Mesh(new THREE.PlaneGeometry(coveW, coveD), M.ceil());
  cove.rotation.x = Math.PI / 2; cove.position.set(0, COVE_H, .15); ceilingGroup.add(cove);
  const coveSide = M.trim();
  [[0, .15 - coveD / 2, coveW, .05], [0, .15 + coveD / 2, coveW, .05]].forEach(([x, z, w2, d2]) =>
    ceilingGroup.add(box(w2, COVE_H - H, d2, coveSide, x, (H + COVE_H) / 2, z)));
  [[-coveW / 2, .15], [coveW / 2, .15]].forEach(([x, z]) =>
    ceilingGroup.add(box(.05, COVE_H - H, coveD, coveSide, x, (H + COVE_H) / 2, z)));
  const glowMat = new THREE.MeshBasicMaterial({ color: '#FFE3B8' });
  [[0, .15 - coveD / 2 + .07, coveW - .1, .03], [0, .15 + coveD / 2 - .07, coveW - .1, .03]].forEach(([x, z, w2, d2]) =>
    ceilingGroup.add(box(w2, .015, d2, glowMat, x, H + .012, z)));
  if (state.art === 'styleup') {
    // 단천장 리니어조명 (STYLE UP)
    g.add(box(.06, .02, coveD - .5, glowMat, W / 2 - .55, H - .01, .15));
    g.add(box(.1, .035, coveD - .4, M.trim(), W / 2 - .55, H + .005, .15));
  }
  // 다운라이트
  const dlMat = new THREE.MeshBasicMaterial({ color: '#FFF1D6' });
  [[-1.5, -1.7], [1.5, -1.7], [-1.5, 2.0], [1.5, 2.0]].forEach(([x, z]) => {
    const dl = new THREE.Mesh(new THREE.CircleGeometry(.055, 20), dlMat);
    dl.rotation.x = Math.PI / 2; dl.position.set(x, H - .005, z); ceilingGroup.add(dl);
  });
  // 걸레받이
  g.add(box(.03, .09, westLen, trim, -W / 2 + .015, .045, D / 2 - westLen / 2));
  g.add(box(.03, .09, eastLen, trim, W / 2 - .015, .045, doorZ + eastLen / 2));
  // 북측 주방 힌트: 아일랜드/식탁 실루엣 (개방 구조)
  const kitchenMat = new THREE.MeshStandardMaterial({ color: '#E7E0D2', roughness: .7 });
  g.add(box(2.0, .9, .85, kitchenMat, .25, .45, -D / 2 - 2.15));
  g.add(box(2.1, .05, .95, new THREE.MeshStandardMaterial({ color: '#F4F0E8', roughness: .35 }), .25, .925, -D / 2 - 2.15));
  return { doorZ, eastLen };
}

function buildFurniture(g, doorZ) {
  const tv = tvM(), sofa = sofaM();
  const tvZ = .55; // 동측 벽 남측 구간 중앙 (문 개구부 회피)
  // TV (벽걸이) + 사운드바 + 낮은 TV장
  const tvG = new THREE.Group();
  const body = box(Math.max(.03, tv.d), tv.h, tv.w, new THREE.MeshStandardMaterial({ color: '#14161A', roughness: .35, metalness: .3 }), 0, 0, 0);
  tvG.add(body);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(tv.w - .012, tv.h - .012),
    new THREE.MeshBasicMaterial(state.tv.style === 'lg-oled' ? { color: '#0A0B0D' } : { map: screenTex() })); // LG 실제 이미지: 꺼진 블랙 화면 / 삼성: 그린·블루 추상
  scr.rotation.y = -Math.PI / 2; scr.position.x = -(Math.max(.03, tv.d) / 2 + .004); tvG.add(scr);
  tvG.position.set(W / 2 - Math.max(.03, tv.d) / 2 - .03, 1.28, tvZ); g.add(tvG);
  if (state.showBar) g.add(box(.07, .065, 1.05, new THREE.MeshStandardMaterial({ color: '#26282D', roughness: .5 }), W / 2 - .1, .62, tvZ));
  const standMat = new THREE.MeshStandardMaterial({ color: '#C8B295', roughness: .55 });
  if (state.showStand) { g.add(box(.42, .34, Math.max(1.8, tv.w + .25), standMat, W / 2 - .24, .2, tvZ));
  g.add(box(.44, .03, Math.max(1.84, tv.w + .29), new THREE.MeshStandardMaterial({ color: '#E9DFCE', roughness: .4 }), W / 2 - .24, .385, tvZ)); } // TV장·사운드바는 예시 가구

  // 소파 (서측, 동측 TV를 바라봄) — 등받이가 서쪽
  // 제품별 실제 이미지 참고 (변형 금지): 디얼스 올리브+버튼, 베야 크림 라운드, 엘로아 라이트블루 가죽+헤드레스트
  const STYLES = {
    dears: { fab: '#6E6C58', fab2: '#66644F', split: 2, buttons: true, cushion: '#F2C500', leg: '#C99A68' },
    beya: { fab: '#EFE9DC', fab2: '#E7DFCF', split: 3, buttons: false, cushion: '#D8D2C4', leg: '#8A7A63' },
    eloa: { fab: '#A9C2D4', fab2: '#9DB6C9', split: 4, buttons: false, cushion: '#C9A27A', leg: '#9AA0A6', headrest: true },
  };
  const sty = STYLES[state.sofa.style] || { fab: '#C9BFA9', fab2: '#BBAE97', split: sofa.seats, buttons: false, cushion: '#A8B8A4', leg: '#8A7A63', generic: true };
  const fab = new THREE.MeshStandardMaterial({ color: sty.fab, roughness: .98 });
  const fab2 = new THREE.MeshStandardMaterial({ color: sty.fab2, roughness: .98 });
  const sofaX = -W / 2 + sofa.d / 2 + .12;
  const sg = new THREE.Group();
  const sh = sofa.h || .9; // 제품 높이(mm) 반영
  sg.add(rbox(sofa.d, .34, sofa.w, fab, 0, .28, 0));                       // 좌판 베이스
  sg.add(rbox(.22, sh - .28, sofa.w, fab, -sofa.d / 2 + .11, .28 + (sh - .28) / 2, 0)); // 등받이 (제품 높이)
  [-1, 1].forEach((s) => sg.add(rbox(sofa.d * .92, sh * .52, .26, fab, .02, sh * .4, s * (sofa.w / 2 - .13)))); // 낮은 곡선 팔걸이 (실제 이미지)
  const seats = sty.split; // 실제 제품 분할 수
  const innerW = sofa.w - .48;
  for (let i = 0; i < seats; i++) {
    const z = -innerW / 2 + (innerW / seats) * (i + .5);
    sg.add(rbox(sofa.d - .3, .17, innerW / seats - .035, fab2, .07, .5, z));   // 방석
    const back = rbox(.17, Math.max(.34, sh - .46), innerW / seats - .035, fab2, -sofa.d / 2 + .3, .5 + Math.max(.34, sh - .46) / 2, z);
    back.rotation.z = .1; sg.add(back);
    // 등받이 버튼 디테일 (실제 이미지의 퀼팅 버튼)
    const btnMat = new THREE.MeshStandardMaterial({ color: '#4C4A3A', roughness: .9 });
    for (let r = 0; sty.buttons && r < 2; r++) for (let c = 0; c < 3; c++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(.014, 10, 8), btnMat);
      b.position.set(-sofa.d / 2 + .395, .62 + r * .17, z - innerW / seats / 4 + c * (innerW / seats / 4));
      sg.add(b);
    }
  }
  if (sty.headrest) for (let i = 0; i < seats; i++) {
    const z = -innerW / 2 + (innerW / seats) * (i + .5);
    const hr = rbox(.14, .22, innerW / seats - .06, fab2, -sofa.d / 2 + .24, sh + .04, z);
    hr.rotation.z = .35; sg.add(hr);
  }
  if (sofa.chaise) sg.add(rbox(sofa.chaise - sofa.d + .5, .42, .85, fab, sofa.d / 2 + (sofa.chaise - sofa.d) / 2 - .25, .32, (state.chaiseSide === 'south' ? 1 : -1) * (sofa.w / 2 - .55)));
  [[-.4, -1], [.4, -1], [-.4, 1], [.4, 1]].forEach(([dx, s]) =>
    sg.add(box(.05, .12, .05, new THREE.MeshStandardMaterial({ color: sty.leg, roughness: .55 }), dx * sofa.d, .06, s * (sofa.w / 2 - .18))));
  // 쿠션 포인트
  const cushMat = new THREE.MeshStandardMaterial({ color: sty.cushion, roughness: .95 });
  [-.7, .75].forEach((z) => {
    const cu = rbox(.14, .42, .42, cushMat, -sofa.d / 2 + .42, Math.min(.68, sh - .2), z);
    cu.rotation.z = .18; cu.rotation.x = .08; sg.add(cu);
  });
  sg.position.set(sofaX, 0, tvZ); g.add(sg);

  // 러그 + 커피테이블
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.5, Math.max(2.6, sofa.w + .3)),
    new THREE.MeshStandardMaterial({ map: wallTex('#D8CDB8'), roughness: 1 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(sofaX + sofa.d / 2 + 1.05, .006, tvZ);
  rug.receiveShadow = true; g.add(rug);
  const tableMat = new THREE.MeshStandardMaterial({ color: '#B99F7E', roughness: .45 });
  g.add(box(.62, .04, 1.15, tableMat, sofaX + sofa.d / 2 + .62, .36, tvZ));
  [[-.26, -.5], [.26, -.5], [-.26, .5], [.26, .5]].forEach(([dx, dz]) =>
    g.add(box(.04, .35, .04, tableMat, sofaX + sofa.d / 2 + .62 + dx, .175, tvZ + dz)));

  // 플로어 스탠드 + 식물 (창가 남동 코너)
  const lampMat = new THREE.MeshStandardMaterial({ color: '#3A3D42', roughness: .4, metalness: .5 });
  g.add(box(.03, 1.55, .03, lampMat, -W / 2 + .32, .78, tvZ - sofa.w / 2 - .38));
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(.17, .2, .26, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: '#F3E9D6', roughness: .9, side: THREE.DoubleSide, emissive: '#FFDFae', emissiveIntensity: .35 }));
  shade.position.set(-W / 2 + .32, 1.62, tvZ - sofa.w / 2 - .38); g.add(shade);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(.21, .16, .38, 20),
    new THREE.MeshStandardMaterial({ color: '#CFC4B2', roughness: .8 }));
  pot.position.set(W / 2 - .42, .19, D / 2 - .45); pot.castShadow = true; g.add(pot);
  const leafMat = new THREE.MeshStandardMaterial({ color: '#5F7D5A', roughness: .9 });
  for (let i = 0; i < 14; i++) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6), leafMat);
    const a = (i / 14) * Math.PI * 2;
    leaf.scale.set(.45, 1.5, .8);
    leaf.position.set(W / 2 - .42 + Math.cos(a) * .17, .85 + (i % 4) * .17, D / 2 - .45 + Math.sin(a) * .17);
    leaf.rotation.set(Math.sin(a) * .5, a, Math.cos(a) * .5);
    leaf.castShadow = true; g.add(leaf);
  }
  // 시청 거리 점선 (소파 앞면 → TV 화면)
  const lineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(sofaX + sofa.d / 2, .3, tvZ),
    new THREE.Vector3(W / 2 - .12, .3, tvZ),
  ]);
  const line = new THREE.Line(lineGeo, new THREE.LineDashedMaterial({ color: '#8A7A63', dashSize: .09, gapSize: .06, transparent: true, opacity: .75 }));
  line.computeLineDistances(); g.add(line);
  return { tvZ, sofaX };
}

function verdict() {
  const tv = tvM(), sofa = sofaM();
  const inch = state.tv.inch || Math.round(Math.hypot(state.tv.w, state.tv.h) / 25.4);
  const sofaFrontX = -W / 2 + .12 + sofa.d;
  const dist = (W / 2 - .08) - sofaFrontX;               // TV 화면~소파 앞면
  const eye = dist + .45;                                 // 눈 위치 추정
  const rec = inch * .0254 * 1.6;                     // 권장 시청거리 하한(대각×1.6)
  const wallLeft = (D * (113.6 / 136.9)) - tv.w;          // 동측 벽 구간 대비 TV 여유(길이 방향)
  const sofaLeft = D - sofa.w;
  const ok = eye >= rec * .92;
  return {
    dist, eye, rec, wallLeft, sofaLeft, ok,
    html: `<div class="lv-row"><span>시청 거리 (눈 기준${state.measured ? ', 실측' : ', 예시 치수'})</span><b>${state.measured ? eye.toFixed(2) + 'm' : `약 ${(eye - .3).toFixed(1)}~${(eye + .3).toFixed(1)}m`}</b></div>
      <div class="lv-row"><span>${inch}인치 권장 거리</span><b>${rec.toFixed(1)}m 이상</b></div>
      <div class="lv-row"><span>TV 벽 여유 (양쪽 합)</span><b>약 ${wallLeft.toFixed(1)}m</b></div>
      <div class="lv-row"><span>소파 양쪽 여유 (합)</span><b>약 ${sofaLeft.toFixed(1)}m</b></div>
      ${state.measured ? '' : '<div class="lv-note warn">거실 치수는 도면 비율 기반 예시라 ±0.3m 오차가 있을 수 있어요. 사전점검 실측 후 확정돼요.</div>'}
      <div class="lv-note ${ok ? 'ok' : 'warn'}">${ok
        ? '시청 거리가 권장 범위에 들어와요. 소파 뒤·옆 동선도 확보돼요.'
        : '권장 시청 거리보다 가까워요. TV를 한 단계 줄이거나 소파를 서측 벽에 붙여 보세요.'}</div>`,
  };
}

function syncUrl() {
  if (!location.hash.startsWith('#/living/')) return;
  const q = new URLSearchParams();
  const put = (key, p) => { if (p.id.startsWith('custom-')) q.set(key, `custom:${p.w}x${p.d}x${p.h}:${encodeURIComponent(p.name)}`); else q.set(key, p.id); };
  put('tv', state.tv); put('sofa', state.sofa);
  if (state.floor !== 'wood') q.set('floor', state.floor);
  if (state.art !== 'basic') q.set('art', state.art);
  if (state.chaiseSide !== 'south') q.set('chaise', state.chaiseSide);
  if (state.cam !== 'sofa') q.set('cam', state.cam);
  if (state.measured) q.set('room', `${state.roomW}x${state.roomD}`);
  try { history.replaceState(null, '', `${location.pathname}${location.search}#/living/yeongtong-xi/84A?${q}`); } catch (e) { /* noop */ }
}
function applyUrlState() {
  const qi = location.hash.indexOf('?');
  if (qi < 0) return;
  const q = new URLSearchParams(location.hash.slice(qi + 1));
  const parse = (v, kind) => {
    if (!v) return null;
    if (v.startsWith('custom:')) {
      const m = v.match(/^custom:(\d+)x(\d+)x(\d+):(.*)$/);
      if (!m) return null;
      const [, w, d, h, name] = m;
      return { id: `custom-${kind}-url`, kind, brand: '', name: decodeURIComponent(name) || '직접 입력', w: +w, d: +d, h: +h, official: false, cats: [kind], keywords: [], note: '직접 입력 치수', seats: kind === 'sofa' ? (+w >= 2600 ? 4 : 3) : undefined };
    }
    const p = byId(v); return p && p.kind === kind ? p : null;
  };
  const tv = parse(q.get('tv'), 'tv'), sofa = parse(q.get('sofa'), 'sofa');
  if (tv) state.tv = tv;
  if (sofa) state.sofa = sofa;
  if (['wood', 'tile'].includes(q.get('floor'))) state.floor = q.get('floor');
  if (['basic', 'styleup'].includes(q.get('art'))) state.art = q.get('art');
  if (['south', 'north'].includes(q.get('chaise'))) state.chaiseSide = q.get('chaise');
  if (['sofa', 'window', 'top'].includes(q.get('cam'))) state.cam = q.get('cam');
  const rm = (q.get('room') || '').match(/^(\d+)x(\d+)$/);
  if (rm) { state.roomW = +rm[1]; state.roomD = +rm[2]; state.measured = true; }
}
function rebuild() {
  W = state.roomW / 1000; D = state.roomD / 1000;
  if (dyn) { scene.remove(dyn); dyn.traverse((o) => { o.geometry?.dispose?.(); }); }
  dyn = new THREE.Group();
  const { doorZ } = buildRoom(dyn);
  dyn.traverse((o) => { if (o.isMesh) o.castShadow = false; }); // 벽·천장 그림자 제거 (냉장고장 톤), 가구만 그림자
  buildFurniture(dyn, doorZ);
  scene.add(dyn);
  const v = verdict();
  const el = $('#lvVerdict'); if (el) el.innerHTML = v.html;
  syncPanel(v); syncUrl(); updateLabels();
  document.querySelectorAll('[data-lv]').forEach((b) => {
    const [k, val] = b.dataset.lv.split(':');
    b.classList.toggle('on', String(state[k]) === val);
  });
}


const fmtMm = (p) => `${p.w.toLocaleString()} × ${p.d.toLocaleString()} × ${p.h.toLocaleString()} mm`;
const prodLabel = (p) => (p.brand ? `${p.brand} ${p.name}` : p.name);
function syncPanel(v) {
  const set = (id, txt) => { const e = $(id); if (e) e.textContent = txt; };
  set('#lvTvName', prodLabel(state.tv));
  set('#lvTvMeta', `${state.tv.official ? '스펙 확인' : '예시'}${state.tv.style ? '' : ' · 형태 예시'} ${fmtMm(state.tv)} · ${state.tv.note || ''}`);
  set('#lvSofaName', prodLabel(state.sofa));
  set('#lvSofaMeta', `${state.sofa.official ? '스펙 확인' : '예시'}${state.sofa.style ? '' : ' · 형태 예시'} ${fmtMm(state.sofa)} · ${state.sofa.note || ''}`);
  const tvB = $('#lvTvBadge'), sofaB = $('#lvSofaBadge');
  if (tvB) { tvB.textContent = v.ok ? '시청거리 OK' : '가까움'; tvB.className = `status-badge ${v.ok ? 'ok' : 'warn'}`; }
  if (sofaB) {
    const left = v.sofaLeft;
    sofaB.textContent = left >= .6 ? '여유 있음' : left >= 0 ? '빡빡함' : '초과';
    sofaB.className = `status-badge ${left >= .6 ? 'ok' : left >= 0 ? 'warn' : 'bad'}`;
  }
}
function productStat(p) {
  if (p.kind === 'tv') {
    const inch = p.inch || Math.round(Math.hypot(p.w, p.h) / 25.4);
    const eye = (W / 2 - .08) - (-W / 2 + .12 + sofaM().d) + .45;
    const rec = inch * .0254 * 1.6;
    return eye >= rec * .92 ? { level: 'ok', text: '시청거리 OK' } : { level: 'warn', text: '거리 가까움' };
  }
  const left = D - p.w / 1000;
  return left >= .6 ? { level: 'ok', text: `양쪽 여유 ${left.toFixed(1)}m` }
    : left >= 0 ? { level: 'warn', text: '빡빡함' } : { level: 'bad', text: '거실 폭 초과' };
}
function renderSheet() {
  const cats = (window.IPJUFIT_DATA && window.IPJUFIT_DATA.livingCats) || [];
  $('#lvSheetTitle').textContent = state.sheetKind === 'tv' ? 'TV 검색 · 교체' : '소파 검색 · 교체';
  $('#lvChips').innerHTML = cats.map((cat) => {
    const cnt = cat.id === 'all' ? PRODUCTS.length : PRODUCTS.filter((p) => p.cats.includes(cat.id)).length;
    return `<button type="button" class="chip ${state.searchCat === cat.id ? 'on' : ''}" data-lv-cat="${cat.id}">${cat.name}<span class="cnt">${cnt}</span></button>`;
  }).join('');
  const q = state.searchQ.trim().toLowerCase();
  const items = PRODUCTS.filter((p) => {
    if (state.searchCat !== 'all' && !p.cats.includes(state.searchCat)) return false;
    if (!q) return true;
    const hay = `${p.brand} ${p.name} ${(p.keywords || []).join(' ')} ${p.note || ''}`.toLowerCase();
    return q.split(/\s+/).every((tk) => hay.includes(tk));
  });
  $('#lvPlist').innerHTML = items.length ? items.map((p) => {
    const st = productStat(p);
    const on = (p.kind === 'tv' ? state.tv.id : state.sofa.id) === p.id;
    const ico = p.kind === 'tv' ? '📺' : '🛋️';
    return `<button type="button" class="pitem ${on ? 'on' : ''}" data-lv-pid="${p.id}">
      <span class="pico">${ico}</span>
      <span class="pinfo"><b>${p.brand ? `<span class="bd">${p.brand}</span>` : ''}${p.name}</b><small>${p.official ? '스펙 확인' : '예시'} ${fmtMm(p)} · ${p.note || ''}</small></span>
      <span class="pstat ${st.level}">${st.text}</span>
    </button>`;
  }).join('') : '<div class="pempty">검색 결과가 없어요.<br>아래 직접 입력으로 치수를 넣어 보세요.</div>';
  const cur = state.sheetKind === 'tv' ? state.tv : state.sofa;
  $('#lvCustomW').value = cur.w; $('#lvCustomD').value = cur.d; $('#lvCustomH').value = cur.h;
}
function openSheet(kind, focusCustom = false) {
  state.sheetKind = kind; state.searchCat = kind; state.searchQ = '';
  const inp = $('#lvSearchInput'); if (inp) inp.value = '';
  renderSheet();
  $('#lvSheet').classList.add('on'); $('#lvSheet').setAttribute('aria-hidden', 'false');
  $('#lvScrim').classList.add('on');
  if (focusCustom) setTimeout(() => $('#lvCustomName').focus(), 60);
}
function closeSheet() {
  $('#lvSheet').classList.remove('on'); $('#lvSheet').setAttribute('aria-hidden', 'true');
  $('#lvScrim').classList.remove('on');
}
function applyProduct(p) {
  if (p.kind === 'tv') state.tv = p; else state.sofa = p;
  rebuild(); closeSheet();
}


const labelDefs = () => {
  const tv = tvM(), sofa = sofaM(), v = verdict();
  return [
    { id: 'tv', text: `TV ${state.tv.w.toLocaleString()}mm`, pos: new THREE.Vector3(W / 2 - .1, 1.28 + tv.h / 2 + .14, .55) },
    { id: 'sofa', text: `소파 ${state.sofa.w.toLocaleString()}mm`, pos: new THREE.Vector3(-W / 2 + sofa.d / 2 + .12, (sofa.h || .9) + .16, .55) },
    { id: 'dist', text: state.measured ? `시청 ${v.eye.toFixed(2)}m` : `시청 약 ${(v.eye - .3).toFixed(1)}~${(v.eye + .3).toFixed(1)}m`, pos: new THREE.Vector3(.15, .32, .55) },
  ];
};
function updateLabels() {
  const wrap = $('#lvLabels'); if (!wrap) return;
  wrap.innerHTML = labelDefs().map((l) => `<span class="lv-label" data-lv-label="${l.id}">${l.text}</span>`).join('');
}
function projectLabels() {
  const wrap = $('#lvLabels'); if (!wrap || !camera) return;
  const r = wrap.parentElement.getBoundingClientRect();
  labelDefs().forEach((l) => {
    const el = wrap.querySelector(`[data-lv-label="${l.id}"]`); if (!el) return;
    const p = l.pos.clone().project(camera);
    const behind = p.z > 1;
    el.style.display = behind ? 'none' : '';
    el.style.left = `${(p.x * .5 + .5) * r.width}px`;
    el.style.top = `${(-p.y * .5 + .5) * r.height}px`;
  });
}

const CAMS = {
  sofa: { pos: [-1.62, 1.62, .55], tgt: [2.2, 1.15, .55], label: '소파 시점' },
  window: { pos: [1.7, 1.7, 2.15], tgt: [-1.6, .8, -.4], label: '창가 시점' },
  top: { pos: [-2.6, 4.6, 3.4], tgt: [.2, 0, .1], label: '전체 보기' },
};
function setCam(name) {
  state.cam = name;
  const c = CAMS[name];
  camera.position.set(...c.pos); controls.target.set(...c.tgt); controls.update();
  if (ceilingGroup) ceilingGroup.visible = name !== 'top';
  syncUrl();
  document.querySelectorAll('[data-lv-cam]').forEach((b) => b.classList.toggle('on', b.dataset.lvCam === name));
}

function init() {
  const canvas = $('#glLiving'); if (!canvas || built) return;
  built = true;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.92; // 냉장고장 3D와 동일 톤
  scene = new THREE.Scene();
  scene.background = new THREE.Color('#EAE6DF');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = 0.38;
  camera = new THREE.PerspectiveCamera(46, 1, .1, 60);
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = .09; controls.rotateSpeed = .62; controls.zoomSpeed = .8; controls.enablePan = false;
  controls.maxPolarAngle = Math.PI * .52; controls.minDistance = .8; controls.maxDistance = 11;

  scene.add(new THREE.HemisphereLight('#FFF4E4', '#B4A998', 0.42));
  const sun = new THREE.DirectionalLight('#FFEBD5', 1.80);
  sun.position.set(-3.2, 4.2, 6.8); sun.target.position.set(1.2, .8, .2); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -5; sun.shadow.camera.right = 5;
  sun.shadow.camera.top = 5; sun.shadow.camera.bottom = -5;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight('#F4F1EA', 0.34);
  fill.position.set(-4.0, 2.4, 5.5); scene.add(fill);
  const coveLight = new THREE.PointLight('#FFC98A', 0.11, 1.9, 2);
  coveLight.position.set(0, 2.3, .15); scene.add(coveLight);

  applyUrlState(); rebuild(); setCam(state.cam);
  const resize = () => {
    const r = canvas.parentElement.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height; camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(canvas.parentElement);
  resize();
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (!document.querySelector('#screen-living.on')) return;
    controls.update(); renderer.render(scene, camera); projectLabels();
  };
  loop();

  document.querySelectorAll('[data-lv]').forEach((b) => b.addEventListener('click', () => {
    const [k, val] = b.dataset.lv.split(':');
    state[k] = val;
    rebuild();
  }));
  document.querySelectorAll('[data-lv-open]').forEach((b) =>
    b.addEventListener('click', () => openSheet(b.dataset.lvOpen)));
  document.querySelectorAll('[data-lv-custom]').forEach((b) =>
    b.addEventListener('click', () => openSheet(b.dataset.lvCustom, true)));
  const roomBind = (id, key) => { const el = $(id); if (el) el.addEventListener('change', () => { const v = +el.value; if (v >= 2500 && v <= 9000) { state[key] = v; state.measured = true; const m = $('#lvMeasured'); if (m) m.checked = true; rebuild(); } }); };
  roomBind('#lvRoomW', 'roomW'); roomBind('#lvRoomD', 'roomD');
  const meas = $('#lvMeasured'); if (meas) meas.addEventListener('change', () => { state.measured = meas.checked; rebuild(); });
  document.querySelectorAll('[data-lv-toggle]').forEach((b) => b.addEventListener('click', () => { state[b.dataset.lvToggle] = !state[b.dataset.lvToggle]; b.classList.toggle('on', state[b.dataset.lvToggle]); rebuild(); }));
  $('#lvShare').addEventListener('click', async () => {
    syncUrl();
    const text = `영통자이 84A 거실 배치 — TV ${prodLabel(state.tv)} · 소파 ${prodLabel(state.sofa)}\n${location.href}`;
    try { await navigator.clipboard.writeText(text); $('#lvShare span').textContent = '복사됨'; }
    catch (e) { $('#lvShare span').textContent = '공유'; }
    setTimeout(() => { $('#lvShare span').textContent = '공유'; }, 1600);
  });
  $('#lvSheetClose').addEventListener('click', closeSheet);
  $('#lvScrim').addEventListener('click', closeSheet);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
  $('#lvSearchInput').addEventListener('input', (e) => { state.searchQ = e.target.value || ''; renderSheet(); });
  $('#lvChips').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-lv-cat]'); if (!btn) return;
    state.searchCat = btn.dataset.lvCat; renderSheet();
  });
  $('#lvPlist').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-lv-pid]'); if (!btn) return;
    const p = byId(btn.dataset.lvPid); if (p) applyProduct(p);
  });
  $('#lvCustomForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const w = Number($('#lvCustomW').value), d = Number($('#lvCustomD').value), h = Number($('#lvCustomH').value);
    if (!(w > 0 && d > 0 && h > 0)) return;
    const kind = state.sheetKind;
    applyProduct({
      id: `custom-${kind}-${Date.now()}`, kind, brand: '',
      name: $('#lvCustomName').value.trim() || (kind === 'tv' ? '직접 입력 TV' : '직접 입력 소파'),
      w, d, h, official: false, cats: [kind], keywords: [], note: '직접 입력 치수',
      inch: kind === 'tv' ? Math.round(Math.hypot(w, h) / 25.4) : undefined,
      seats: kind === 'sofa' ? (w >= 2600 ? 4 : 3) : undefined,
    });
  });
  document.querySelectorAll('[data-lv-cam]').forEach((b) =>
    b.addEventListener('click', () => setCam(b.dataset.lvCam)));
}

function maybeInit() {
  if (location.hash.startsWith('#/living/')) requestAnimationFrame(init);
}
window.addEventListener('hashchange', maybeInit);
maybeInit();

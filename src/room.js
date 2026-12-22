// 무대: 크리스마스 이브 해병대 생활관
import {
  Group, Mesh, PlaneGeometry, ShapeGeometry, Shape, Path, ConeGeometry, ExtrudeGeometry, TubeGeometry,
  CatmullRomCurve3, Vector3, InstancedMesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Color,
  BufferGeometry, BufferAttribute, AdditiveBlending, DoubleSide, TorusGeometry, CylinderGeometry
} from 'three';
import { M, J, box, sph, cap, cyl, geo, toon, std, glow, canvasTex, fitText, FONT, bake, rand, addOutline } from './lib.js';
import { camoMat, giftMesh } from './rig.js';

const PI = Math.PI;
export const WALLZ = -3.5;
export const WIN = { x0: -2.75, x1: -.05, y0: 2.0, y1: 3.75 };
export const MOON = new Vector3(1.7, -7.5, 12.5).normalize();
export const TREE = new Vector3(2.8, 0, -1.75);
export const NEXT = new Vector3(1.52, 0, .42);
export const SANTA = new Vector3(4.45, 0, -.3);
export const LOCKER = { x: -5.2, z: -.15, ry: .34, w: 1.5, h: 2.6, d: .66 };
const LCOL = [0xff4d4d, 0xffd34d, 0x4dff88, 0x4db8ff, 0xff8af0];

// ---------- 텍스처 ----------
function woodTex(base, rep, plank = 8) {
  return canvasTex(512, 512, (g, w, h) => {
    const [r0, g0, b0] = base;
    for (let i = 0; i < plank; i++) {
      const y = i * h / plank, v = rand(-14, 14);
      g.fillStyle = `rgb(${r0 + v},${g0 + v * .8},${b0 + v * .6})`; g.fillRect(0, y, w, h / plank);
      for (let k = 0; k < 26; k++) {
        g.strokeStyle = `rgba(30,18,10,${rand(.05, .22)})`; g.lineWidth = rand(.6, 1.8);
        const yy = y + rand(2, h / plank - 2);
        g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(w * .3, yy + rand(-3, 3), w * .6, yy + rand(-3, 3), w, yy + rand(-2, 2)); g.stroke();
      }
      g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, y, w, 2.5);
      const off = (i % 2) * 170 + rand(0, 60);
      for (let x = off % 256; x < w; x += 256) g.fillRect(x, y, 2.5, h / plank);
    }
  }, { repeat: rep });
}
function wallTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#323c2b'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${rand(.01, .05)})`; g.fillRect(rand(0, w), rand(0, h), rand(1, 3), rand(1, 3)) }
    g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, 0, 3, h);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(3, 0, 2, h);
  }, { repeat: [1, 1] });
}
function textPlane(w, h, px, draw, lit = true) {
  const t = canvasTex(Math.round(px * w / h), px, draw);
  return new Mesh(geo(`tp${w},${h}`, () => new PlaneGeometry(w, h)), lit ? toon(0xffffff, { map: t, transparent: true }) : new MeshBasicMaterial({ map: t, transparent: true }));
}
function skyTex() {
  return canvasTex(1024, 640, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#030820'); s.addColorStop(.6, '#132251'); s.addColorStop(1, '#2a3d74');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${rand(.2, .9)})`; const r = rand(.5, 1.6); g.beginPath(); g.arc(rand(0, w), rand(0, h * .6), r, 0, 7); g.fill() }
    const mx = 700, my = 150, mg = g.createRadialGradient(mx, my, 20, mx, my, 170); mg.addColorStop(0, 'rgba(255,248,220,.55)'); mg.addColorStop(1, 'rgba(255,248,220,0)');
    g.fillStyle = mg; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fbf3d6'; g.beginPath(); g.arc(mx, my, 46, 0, 7); g.fill();
    g.fillStyle = 'rgba(200,190,160,.35)'; for (const [x, y, r] of [[-12, -10, 10], [14, 8, 7], [-4, 18, 6]]) { g.beginPath(); g.arc(mx + x, my + y, r, 0, 7); g.fill() }
    // 먼 산
    g.fillStyle = '#1c2c5e'; g.beginPath(); g.moveTo(0, h * .7);
    for (let x = 0; x <= w; x += 32) g.lineTo(x, h * .62 + Math.sin(x * .011) * 30 + Math.sin(x * .031) * 14);
    g.lineTo(w, h); g.lineTo(0, h); g.fill();
    // 부대 건물들
    let x = 0;
    while (x < w) {
      const bw = rand(90, 190), bh = rand(70, 170), y = h - bh;
      g.fillStyle = '#0b1433'; g.fillRect(x, y, bw, bh);
      g.fillStyle = '#e8eefc'; g.fillRect(x - 3, y - 7, bw + 6, 9);
      for (let wy = y + 24; wy < h - 20; wy += 34) for (let wx = x + 14; wx < x + bw - 18; wx += 30)
        if (Math.random() < .35) { g.fillStyle = Math.random() < .8 ? '#ffd27a' : '#9fd0ff'; g.fillRect(wx, wy, 12, 14) }
      x += bw + rand(6, 30);
    }
    g.fillStyle = '#eef3ff'; g.fillRect(0, h - 26, w, 26);
  });
}

// ---------- 줄전구 ----------
function catenary(x0, x1, y, sag, n) { const a = []; for (let i = 0; i <= n; i++) { const t = i / n; a.push([x0 + (x1 - x0) * t, y - sag * 4 * t * (1 - t)]) } return a }

export function buildRoom(scene, gifts) {
  const st = new Group(), R = {};
  // 바닥
  const floor = new Mesh(new PlaneGeometry(20, 13), std(0xffffff, .7, 0, { map: woodTex([104, 72, 46], [5, 3.2]) }));
  floor.rotation.x = -PI / 2; floor.position.set(0, 0, 1.2); floor.receiveShadow = true; scene.add(floor);
  // 뒷벽 (창문 구멍)
  const sh = new Shape(); sh.moveTo(-10, 0); sh.lineTo(10, 0); sh.lineTo(10, 6); sh.lineTo(-10, 6); sh.lineTo(-10, 0);
  const hole = new Path(); hole.moveTo(WIN.x0, WIN.y0); hole.lineTo(WIN.x0, WIN.y1); hole.lineTo(WIN.x1, WIN.y1); hole.lineTo(WIN.x1, WIN.y0); hole.lineTo(WIN.x0, WIN.y0); sh.holes.push(hole);
  const wt = wallTex(); wt.repeat.set(1 / 1.3, 1 / 6);
  const wall = new Mesh(new ShapeGeometry(sh), std(0xffffff, .92, 0, { map: wt }));
  wall.position.z = WALLZ; wall.castShadow = true; wall.receiveShadow = true; scene.add(wall);
  // 바깥에서 빛이 새지 않게 두께
  const back = new Mesh(new ShapeGeometry(sh), new MeshBasicMaterial({ color: 0x0b0f1c }));
  back.position.z = WALLZ - .22; back.rotation.y = PI; back.position.x = 0; back.scale.x = -1;
  // 창틀 깊이
  const wood = toon(0x6b4a30), woodL = toon(0x8a6440), woodD = toon(0x4a3220);
  const wx = (WIN.x0 + WIN.x1) / 2, ww = WIN.x1 - WIN.x0, wh = WIN.y1 - WIN.y0, wy = (WIN.y0 + WIN.y1) / 2;
  for (const [x, y, w, h] of [[WIN.x0 - .06, wy, .12, wh + .24], [WIN.x1 + .06, wy, .12, wh + .24], [wx, WIN.y1 + .06, ww + .24, .12]])
    st.add(M(box(w, h, .3, .02), wood, { p: [x, y, WALLZ - .05] }, true));
  st.add(M(box(ww + .5, .1, .42, .03), woodL, { p: [wx, WIN.y0 - .02, WALLZ + .04] }, true));
  st.add(M(box(.07, wh, .06, .01), wood, { p: [wx, wy, WALLZ - .1], cast: false }));
  st.add(M(box(ww, .07, .06, .01), wood, { p: [wx, wy + .1, WALLZ - .1], cast: false }));
  for (const [x, y, z, w, h, d] of [[WIN.x0 - .01, wy, WALLZ - .12, .02, wh, .24], [WIN.x1 + .01, wy, WALLZ - .12, .02, wh, .24], [wx, WIN.y0 + .01, WALLZ - .12, ww, .02, .24], [wx, WIN.y1 - .01, WALLZ - .12, ww, .02, .24]])
    st.add(M(box(w, h, d, .005), woodD, { p: [x, y, z], cast: false }));
  // 하늘
  const sky = new Mesh(new PlaneGeometry(10.5, 6.6), new MeshBasicMaterial({ map: skyTex(), fog: false }));
  sky.position.set(wx + .4, 2.55, -8.2); scene.add(sky);
  // 아래 징두리 판자
  const wain = new Mesh(new PlaneGeometry(20, 1.05), std(0xffffff, .75, 0, { map: woodTex([84, 58, 38], [6, 1], 4) }));
  wain.position.set(0, .525, WALLZ + .01); wain.receiveShadow = true; scene.add(wain);
  st.add(M(box(20, .07, .07, .02), woodL, { p: [0, 1.06, WALLZ + .03], cast: false }));
  // 왼쪽 벽
  const lw = new Mesh(new PlaneGeometry(9, 6), std(0xffffff, .92, 0, { map: wallTex() }));
  lw.rotation.y = PI / 2; lw.position.set(-8.2, 3, 1); lw.receiveShadow = true; scene.add(lw);

  // ---------- 침상 ----------
  const bx0 = -4.15, bx1 = 1.95, bz0 = -3.45, bz1 = -1.45, bw = bx1 - bx0, bcx = (bx0 + bx1) / 2, bcz = (bz0 + bz1) / 2;
  st.add(M(box(bw, .5, bz1 - bz0, .02), std(0x4f3621, .8), { p: [bcx, .25, bcz], recv: true }));
  st.add(M(box(bw + .08, .08, bz1 - bz0 + .08, .03), woodL, { p: [bcx, .54, bcz], recv: true }, true));
  for (let x = bx0 + .5; x < bx1; x += .62) st.add(M(box(.03, .44, .02, .005), toon(0x2a1c12), { p: [x, .25, bz1 + .005], cast: false }));
  // 개어 둔 모포
  for (let i = 0; i < 3; i++) st.add(M(box(.62, .1, .5, .04), toon(i % 2 ? 0x6b7a52 : 0x5a6b48), { p: [1.55, .63 + i * .1, -2.35], r: [0, rand(-.08, .08), 0] }, true));
  // 자는 해병들 (숨 쉬기 때문에 따로)
  R.sleepers = [];
  for (const x0 of [-3.55, -1.85, -.15]) {
    const g = J(x0, .58, -2.45); scene.add(g);
    g.add(M(box(.5, .13, .38, .06), toon(0xe9e4d6), { p: [0, .065, 0] }, true));
    const hd = J(.04, .23, .03); g.add(hd);
    hd.add(M(sph(.165, 16, 12), toon(0xefc29a), {}, true));
    hd.add(M(sph(.168, 16, 12), toon(0x2b241e), { p: [-.04, .04, -.03], s: [1, .82, 1] }));
    for (const s of [-1, 1]) hd.add(M(box(.05, .012, .02, .005), toon(0x1c1813), { p: [.03 + s * .02, .02, .155], r: [0, 0, s * .2], cast: false }));
    hd.rotation.set(-.3, .5, -.15);
    const bl = M(cap(.27, 1.0, 14), toon(0x5a6b48), { p: [.86, .18, .02], r: [0, 0, PI / 2], s: [1, 1, 1.25] }, true); g.add(bl);
    g.add(M(box(.06, .3, .55, .02), toon(0x465538), { p: [.5, .3, .02], r: [0, 0, -.2], cast: false }));
    R.sleepers.push({ g, bl, hd, ph: rand(0, 6) });
  }
  // 벽에 건 팔각모
  for (const x of [-3.45, -1.75, -.05]) {
    st.add(M(sph(.03, 8, 6), toon(0x999999), { p: [x, 1.66, WALLZ + .02], cast: false }));
    st.add(M(cyl(.19, .18, .15, 8), camoMat(), { p: [x, 1.55, WALLZ + .2], r: [-.12, PI / 8, 0] }, true));
    st.add(M(box(.27, .02, .12, .01), toon(0x33322b), { p: [x, 1.49, WALLZ + .4], r: [.1, 0, 0], cast: false }));
  }

  // ---------- 관물대 ----------
  const L = LOCKER, lk = J(L.x, 0, L.z); lk.rotation.y = L.ry;
  const lw2 = L.w, lh = L.h, ld = L.d, lm = toon(0x7a5636), lin = toon(0x24180f), lsh = toon(0x8a6440);
  for (const s of [-1, 1]) lk.add(M(box(.08, lh, ld, .02), lm, { p: [s * lw2 / 2, lh / 2, 0] }, true));
  lk.add(M(box(lw2 + .08, .08, ld, .02), lm, { p: [0, lh, 0] }, true));
  lk.add(M(box(lw2, .12, ld, .02), lm, { p: [0, .06, 0] }, true));
  lk.add(M(box(lw2, lh, .04, .01), lin, { p: [0, lh / 2, -ld / 2 + .02], recv: true }));
  for (const y of [.86, 1.66]) lk.add(M(box(lw2 - .04, .06, ld - .06, .015), lsh, { p: [0, y, .01], recv: true }, true));
  lk.add(M(cyl(.015, .015, lw2 - .1, 6), toon(0x999999), { p: [0, 2.4, -.12], r: [0, 0, PI / 2], cast: false }));
  for (const [x, c] of [[-.52, camoMat()], [-.38, toon(0x5d6842)]]) {
    lk.add(M(box(.24, .5, .05, .02), c, { p: [x, 2.1, -.18], r: [0, .3, 0] }, true));
  }
  // 문 (열려 있다)
  R.doors = [];
  for (const s of [-1, 1]) {
    const hinge = J(s * lw2 / 2, 0, ld / 2); lk.add(hinge);
    const d = M(box(lw2 / 2 - .02, lh - .06, .05, .015), lm, { p: [-s * (lw2 / 4), lh / 2, 0] }, true);
    hinge.add(d);
    d.add(M(box(.04, .22, .04, .01), toon(0xc9a13a), { p: [-s * (lw2 / 4 - .08), 0, .04], cast: false }));
    hinge.rotation.y = s * 1.9; hinge.userData.s = s; R.doors.push(hinge);
  }
  const sign = textPlane(1.34, .3, 64, (g, w, h) => {
    g.fillStyle = '#c8102e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2c14e'; g.lineWidth = 4; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, '내 관물대', h * .62, w - 30); g.fillText('내 관물대', w / 2, h / 2 + 3);
  });
  lk.add(M(box(lw2 + .1, .36, .08, .03), toon(0xc8102e), { p: [0, lh + .24, ld / 2 - .06] }, true));
  sign.position.set(0, lh + .24, ld / 2 - .015); lk.add(sign);
  scene.add(lk); R.locker = lk;
  R.slot = (i, v = new Vector3()) => {
    const row = Math.floor(i / 4) % 3, col = i % 4, layer = Math.floor(i / 12);
    v.set(-lw2 / 2 + .23 + col * .345, [.12, .9, 1.7][row] + layer * .26, .06 + (layer % 2) * .04);
    return lk.localToWorld(v);
  };

  // ---------- 트리 ----------
  const T = J(TREE.x, 0, TREE.z); scene.add(T); R.tree = T;
  T.add(M(cyl(.44, .34, .44, 20), toon(0xc8102e), { p: [0, .22, 0] }, true));
  T.add(M(cyl(.455, .455, .09, 20), toon(0xf2c14e), { p: [0, .34, 0], cast: false }));
  T.add(M(cyl(.4, .4, .02, 16), toon(0x2a1c12), { p: [0, .44, 0], cast: false }));
  T.add(M(cyl(.09, .12, .5, 10), toon(0x5a3a22), { p: [0, .65, 0] }));
  const green = new MeshStandardMaterial({ color: 0x1d7a42, roughness: .82, flatShading: true });
  const tiers = [[.72, 1.2, 1.2], [1.36, 1.05, .96], [1.98, .9, .72], [2.52, .76, .48]];
  for (const [y, h, r] of tiers) {
    const g = new ConeGeometry(r, h, 12, 3);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const yy = p.getY(i); if (yy < h / 2 - .01) { const k = yy < -h / 2 + .01 ? 1.12 : 1; p.setXYZ(i, p.getX(i) * k * rand(.9, 1.1), yy + rand(-.04, .04), p.getZ(i) * k * rand(.9, 1.1)) } }
    g.computeVertexNormals();
    const m = M(g, green, { p: [0, y + h / 2, 0] }, true); T.add(m);
  }
  // 반짝 장식 공
  const orn = new InstancedMesh(sph(.075, 14, 10), new MeshStandardMaterial({ roughness: .25, metalness: .35 }), 26);
  const o = new Object3D(), oc = [0xc8102e, 0x3d7bd9, 0xf2c14e, 0xd9d9e8, 0xc8102e, 0xf2c14e];
  for (let i = 0; i < 26; i++) {
    const [y, h, r] = tiers[i % 4], k = rand(.15, .85), a = i * 2.39 + rand(-.2, .2);
    const rr = r * (1 - k) * .98 + .04, yy = y + h * k;
    o.position.set(Math.cos(a) * rr, yy, Math.sin(a) * rr); o.scale.setScalar(rand(.8, 1.25)); o.updateMatrix();
    orn.setMatrixAt(i, o.matrix); orn.setColorAt(i, new Color(oc[i % oc.length]));
  }
  orn.castShadow = true; T.add(orn);
  // 전구 (나선)
  const TB = 54, tb = [];
  for (let i = 0; i < TB; i++) {
    const k = i / TB, y = .8 + k * 2.42, a = k * PI * 2 * 4.2;
    let r = 0; for (const [ty, th, tr] of tiers) if (y >= ty && y <= ty + th) r = Math.max(r, tr * (1 - (y - ty) / th));
    r = r * 1.0 + .03;
    tb.push(new Vector3(Math.cos(a) * r, y, Math.sin(a) * r).add(T.position));
  }
  // 금색 줄
  const tin = new TubeGeometry(new CatmullRomCurve3(tb.map(v => v.clone().sub(T.position).multiplyScalar(1.01).add(new Vector3(0, -.05, 0)))), 220, .016, 5, false);
  T.add(M(tin, toon(0xf2c14e), { cast: false }));
  // 별
  const star = new Shape();
  for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, r = i % 2 ? .1 : .24; i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r) }
  const sg = new ExtrudeGeometry(star, { depth: .06, bevelEnabled: true, bevelThickness: .025, bevelSize: .02, bevelSegments: 2 }); sg.center();
  R.star = M(sg, glow(0xffd65a, 2.2), { p: [0, 3.42, 0], cast: false }); T.add(R.star);

  // 선물 더미
  const pile = [[1, -.62, -.95, .4, .3], [0, -.1, -.55, .34, -.4], [3, .55, -.85, .42, .2], [2, -.55, -.2, .3, .6], [4, .5, -.25, .36, -.2], [5, 1.05, -.75, .3, .5], [1, .05, .05, .28, .1], [0, 1.0, -.1, .3, -.3]];
  for (const [gi, x, z, s, ry] of pile) { const gm = giftMesh(gifts[gi], s); gm.position.set(TREE.x + x, 0, TREE.z + 1.0 + z); gm.rotation.y = ry; st.add(gm) }

  // ---------- 산타 책상 ----------
  const dk = J(SANTA.x + 1.12, 0, SANTA.z - .05); scene.add(dk);
  for (const s of [-1, 1]) dk.add(M(box(.07, 1.05, .07, .02), woodD, { p: [.12, .52, s * .26] }, true));
  dk.add(M(box(.5, .06, .7, .02), wood, { p: [.05, 1.08, 0], r: [0, 0, .32] }, true));
  dk.add(M(box(.4, .05, .5, .02), woodD, { p: [.12, .25, 0] }, true));
  // 착한 해병 명단 두루마리
  const scrollT = canvasTex(128, 1024, (g, w, h) => {
    g.fillStyle = '#f5efdf'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c8102e'; g.font = `400 30px ${FONT}`; g.textAlign = 'center'; g.fillText('착한 해병', w / 2, 40);
    const names = ['아쎄이', '황근출', '박준', '김해병', '최상병', '이병장', '정일병', '강하사'];
    g.font = `400 20px ${FONT}`; g.textAlign = 'left';
    for (let y = 80, i = 0; y < h - 20; y += 34, i++) {
      g.fillStyle = '#3a3026'; g.fillText(names[i % names.length], 12, y);
      g.strokeStyle = i % 3 === 1 ? '#c8102e' : '#2f8f5b'; g.lineWidth = 3; g.beginPath();
      if (i % 3 === 1) { g.moveTo(92, y - 14); g.lineTo(112, y + 2); g.moveTo(112, y - 14); g.lineTo(92, y + 2) } else { g.moveTo(92, y - 6); g.lineTo(100, y); g.lineTo(114, y - 16) }
      g.stroke();
    }
  });
  const path = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    if (t < .2) { const k = t / .2; path.push([.22 - k * .42, 1.16 - k * .12]) }
    else if (t < .55) { const k = (t - .2) / .35; path.push([-.2 - Math.sin(k * PI / 2) * .18, 1.04 - k * 1.02]) }
    else { const k = (t - .55) / .45; path.push([-.38 - k * .75, .02 + Math.max(0, k - .8) * .5 * Math.sin((k - .8) * 12)]) }
  }
  const sp = new Float32Array(path.length * 6), su = new Float32Array(path.length * 4), si = [];
  path.forEach(([x, y], i) => { sp.set([x, y, -.2, x, y, .2], i * 6); su.set([0, 1 - i / (path.length - 1), 1, 1 - i / (path.length - 1)], i * 4); if (i) { const a = (i - 1) * 2; si.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } });
  const sgeo = new BufferGeometry(); sgeo.setAttribute('position', new BufferAttribute(sp, 3)); sgeo.setAttribute('uv', new BufferAttribute(su, 2)); sgeo.setIndex(si); sgeo.computeVertexNormals();
  const scroll = new Mesh(sgeo, toon(0xffffff, { map: scrollT, side: DoubleSide })); scroll.castShadow = true; dk.add(scroll);
  dk.add(M(cyl(.05, .05, .44, 12), toon(0xe8dcc0), { p: [-1.12, .06, 0], r: [PI / 2, 0, 0] }, true));
  // 초
  dk.add(M(cyl(.045, .05, .18, 12), toon(0xfff4dc), { p: [.18, 1.25, .24] }, true));
  R.flame = M(geo('flame', () => new ConeGeometry(.035, .11, 10)), glow(0xffb347, 3), { p: [.18, 1.4, .24], cast: false }); dk.add(R.flame);
  R.flameW = new Vector3(); R.flame.getWorldPosition(R.flameW);

  // ---------- 벽 장식 ----------
  const ban = textPlane(2.6, .72, 128, (g, w, h) => {
    g.fillStyle = '#c8102e'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f2c14e'; g.lineWidth = 7; g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = '#ffd23f'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, '무적해병', h * .66, w - 60); g.fillText('무적해병', w / 2, h / 2 + 4);
  });
  ban.position.set(-4.85, 3.3, WALLZ + .06); ban.castShadow = false; scene.add(ban); R.banner = ban;
  for (const s of [-1, 1]) st.add(M(cyl(.008, .008, .5, 4), toon(0x2a1c12), { p: [-4.85 + s * 1.05, 3.85, WALLZ + .04], r: [0, 0, s * .5], cast: false }));
  const board = textPlane(1.7, .5, 96, (g, w, h) => {
    g.fillStyle = '#f3eee2'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#c8102e'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, '착한 해병 명단', h * .6, w - 40); g.fillText('착한 해병 명단', w / 2, h / 2 + 3);
  });
  st.add(M(box(1.86, .64, .06, .03), wood, { p: [4.75, 3.15, WALLZ + .04] }, true));
  board.position.set(4.75, 3.15, WALLZ + .075); scene.add(board);
  // 시계
  const ck = J(.9, 3.25, WALLZ + .05); scene.add(ck);
  const face = canvasTex(128, 128, (g) => {
    g.fillStyle = '#f7f3e6'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill();
    g.fillStyle = '#1f2117'; for (let i = 0; i < 12; i++) { const a = i * PI / 6; g.save(); g.translate(64 + Math.sin(a) * 52, 64 - Math.cos(a) * 52); g.rotate(a); g.fillRect(-2, -6, 4, i % 3 ? 8 : 13); g.restore() }
    g.fillStyle = '#c8102e'; g.font = `400 16px ${FONT}`; g.textAlign = 'center'; g.fillText('해병대', 64, 92);
  });
  ck.add(M(cyl(.3, .3, .05, 28), toon(0xffffff, { map: face }), { r: [PI / 2, 0, 0], cast: false }));
  ck.add(M(geo('ckrim', () => new TorusGeometry(.3, .035, 8, 28)), toon(0x2a2a2a), { cast: false }));
  R.hh = J(0, 0, .035); R.mh = J(0, 0, .04); ck.add(R.hh, R.mh);
  R.hh.add(M(box(.03, .15, .01, .004), toon(0x1f2117), { p: [0, .065, 0], cast: false }));
  R.mh.add(M(box(.02, .23, .01, .004), toon(0x1f2117), { p: [0, .1, 0], cast: false }));
  // 창 아래 라디에이터 대신 작은 스피커 · 전투모 선반 생략, 화분 하나
  // 줄전구
  const bulbs = [];
  const wire = [];
  for (let s = -7.5; s < 7.4; s += 3) {
    const pts = catenary(s, s + 3, 4.42, .42, 24);
    wire.push(...pts.map(([x, y]) => new Vector3(x, y, WALLZ + .08)));
    for (let i = 1; i < 10; i++) { const k = i / 10, x = s + 3 * k, y = 4.42 - .42 * 4 * k * (1 - k); bulbs.push(new Vector3(x, y - .07, WALLZ + .1)) }
  }
  st.add(M(new TubeGeometry(new CatmullRomCurve3(wire), 400, .012, 4, false), toon(0x0b0f22), { cast: false }));
  // 침상 앞 모서리 줄전구도 하나
  for (let i = 0; i < 16; i++) { const k = i / 15; bulbs.push(new Vector3(bx0 + .2 + k * (bw - .4), .5 - Math.abs(Math.sin(k * PI * 3)) * .1, bz1 + .06)) }
  R.bulbs = [...bulbs, ...tb];
  R.wallBulbs = bulbs.length;
  const bm = new InstancedMesh(cap(.032, .05, 8), new MeshBasicMaterial({ color: 0xffffff }), R.bulbs.length);
  R.bulbs.forEach((v, i) => { o.position.copy(v); o.rotation.set(0, 0, 0); o.scale.setScalar(i < bulbs.length ? 1 : .8); o.updateMatrix(); bm.setMatrixAt(i, o.matrix); bm.setColorAt(i, new Color(LCOL[i % 5])) });
  bm.frustumCulled = false; scene.add(bm); R.bulbMesh = bm; R.LCOL = LCOL.map(c => new Color(c));

  // 정적인 것들 합치기
  scene.add(bake(st));
  st.traverse(x => { if (x.isMesh && x.geometry.type === 'TubeGeometry') x.geometry.dispose() });
  R.wall = wall; R.sky = sky;

  // 창으로 들어오는 달빛 기둥 (가짜 볼륨)
  const corners = [[WIN.x0, WIN.y0], [WIN.x1, WIN.y0], [WIN.x1, WIN.y1], [WIN.x0, WIN.y1]];
  const top = corners.map(([x, y]) => new Vector3(x, y, WALLZ));
  const bot = corners.map(([x, y]) => new Vector3(x, y, WALLZ).addScaledVector(MOON, y / -MOON.y));
  const vp = [], va = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, a = top[i], b = top[j], c = bot[j], d = bot[i];
    vp.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);
    va.push(1, 1, 0, 1, 0, 0);
  }
  const bg = new BufferGeometry(); bg.setAttribute('position', new BufferAttribute(new Float32Array(vp), 3)); bg.setAttribute('a', new BufferAttribute(new Float32Array(va), 1));
  const beamMat = new MeshBasicMaterial({ color: 0x8fb0ff, transparent: true, opacity: .1, depthWrite: false, side: DoubleSide, blending: AdditiveBlending });
  beamMat.onBeforeCompile = s => {
    s.vertexShader = 'attribute float a; varying float vA;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vA = a;');
    s.fragmentShader = 'varying float vA;\n' + s.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse, opacity * vA * vA );');
  };
  const beam = new Mesh(bg, beamMat); beam.renderOrder = 3; scene.add(beam); R.beam = beam;
  R.beamBox = { top, bot };
  return R;
}

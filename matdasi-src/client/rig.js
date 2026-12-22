// 등장인물: 해병(팀 색 팔각모 띠·명찰, 황근출 스킨), 맛다시 캔
// 산타 긴빠이 3D의 해병(src/rig.js) 모양을 참고해 부품 수를 줄인 가벼운 버전
import { Group, Mesh, PlaneGeometry, Sprite, SpriteMaterial, CylinderGeometry, Color } from 'three';
import { M, J, box, sph, cap, cyl, geo, toon, glow, canvasTex, fitText, damp, starTex, olMat } from './lib.js';

const PI = Math.PI;
const SKIN = 0xe8b48c, SKIN_H = 0xb06a35, YEL = 0xffcd00;
const plane = (w, h) => geo(`p${w},${h}`, () => new PlaneGeometry(w, h));

let CAMO = null;
export function camoMat() {
  if (CAMO) return CAMO;
  const t = canvasTex(64, 64, (g) => {
    g.fillStyle = '#958f79'; g.fillRect(0, 0, 64, 64);
    const cols = ['#2a2926', '#5b6157', '#c4c7c0', '#6e6a58'];
    for (let i = 0; i < 300; i++) {
      g.fillStyle = cols[i % 4];
      g.fillRect((Math.random() * 32 | 0) * 2, (Math.random() * 32 | 0) * 2, 2 * (1 + (Math.random() * 3 | 0)), 2 * (1 + (Math.random() * 2 | 0)));
    }
  }, { repeat: [1.5, 1.5], nearest: true });
  CAMO = toon(0xffffff, { map: t });
  return CAMO;
}
const TAGS = new Map();
function tagMat(text, bg, fg) {
  const k = text + bg + fg;
  if (TAGS.has(k)) return TAGS.get(k);
  const t = canvasTex(128, 48, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, 128, 48);
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    fitText(g, text, 38, 116); g.fillText(text, 64, 26);
  });
  const m = toon(0xffffff, { map: t });
  TAGS.set(k, m);
  return m;
}
const decal = (mat, w, h, p) => { const m = new Mesh(plane(w, h), mat); m.position.set(p[0], p[1], p[2]); return m };

// ---------- 맛다시 캔 ----------
export const CAN_H = 0.26, CAN_R = 0.13;
const CAN_STYLE = [
  { bg: '#d8262e', fg: '#fff6d8', txt: '맛다시', top: 0xb9b9b9 },
  { bg: '#2557c8', fg: '#ffe37a', txt: '특제', top: 0xd8d8e0 },
  { bg: '#e7b416', fg: '#7a1010', txt: '전설', top: 0xffe58a },
];
let CANM = null;
export function canMats() {
  if (CANM) return CANM;
  CANM = CAN_STYLE.map((s, i) => {
    const t = canvasTex(256, 64, (g) => {
      g.fillStyle = s.bg; g.fillRect(0, 0, 256, 64);
      g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, 6, 256, 5); g.fillRect(0, 53, 256, 5);
      g.fillStyle = s.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (const x of [64, 192]) { fitText(g, s.txt, 40, 110); g.fillText(s.txt, x, 34) }
    });
    const side = toon(0xffffff, { map: t });
    const top = i === 2 ? glow(0xffe58a, 1.3) : toon(s.top);
    if (i === 2) side.emissive = new Color(0x5a3a00);
    return [side, top, top];
  });
  return CANM;
}
export const canGeo = () => geo('can', () => new CylinderGeometry(CAN_R, CAN_R, CAN_H, 14, 1));
export function makeCan(tier, outline = true) {
  const m = new Mesh(canGeo(), canMats()[tier]);
  m.castShadow = true;
  if (outline) { const o = new Mesh(canGeo(), olMat); o.userData.ol = 1; m.add(o) }
  return m;
}

// ---------- 해병 ----------
// o = {color: 팀 색 '#rrggbb', hgc: 황근출}
export class Marine {
  constructor(o) {
    const hgc = !!o.hgc;
    const skin = toon(hgc ? SKIN_H : SKIN), camo = camoMat(), team = toon(new Color(o.color).getHex());
    const boot = toon(0x171513);
    const root = this.root = new Group();
    const body = this.body = J(); root.add(body);
    const hips = this.hips = J(0, 0.88, 0); body.add(hips);
    hips.add(M(box(hgc ? 0.4 : 0.36, 0.2, 0.25, 0.08), camo, {}, true));
    const leg = (x) => {
      const th = J(x, -0.04, 0); hips.add(th);
      th.add(M(cap(0.09, 0.24), camo, { p: [0, -0.19, 0] }, true));
      const kn = J(0, -0.39, 0); th.add(kn);
      kn.add(M(cap(0.084, 0.24), camo, { p: [0, -0.18, 0] }, true));
      const ft = J(0, -0.39, 0); kn.add(ft);
      ft.add(M(box(0.16, 0.12, 0.28, 0.05), boot, { p: [0, 0, 0.05] }, true));
      return { th, kn, ft };
    };
    this.legL = leg(0.105); this.legR = leg(-0.105);
    const spine = this.spine = J(0, 0.08, 0); hips.add(spine);
    const tw = hgc ? 0.52 : 0.44;
    spine.add(M(box(tw, 0.47, 0.27, 0.1), hgc ? skin : camo, { p: [0, 0.24, 0] }, true));
    if (hgc) {
      for (const s of [-1, 1]) spine.add(M(sph(0.12, 12, 10), skin, { p: [s * 0.115, 0.34, 0.11], s: [1, 0.72, 0.5] }));
      spine.add(M(box(0.53, 0.07, 0.29, 0.02), toon(0x2b2a24), { p: [0, 0.02, 0] }));
    } else {
      spine.add(decal(tagMat('해병', '#d0122f', '#ffd23f'), 0.13, 0.05, [0.115, 0.38, 0.1365]));
    }
    // 팀 색 띠 (가슴)
    spine.add(M(box(tw + 0.02, 0.07, 0.29, 0.02), team, { p: [0, 0.06, 0] }));

    const neck = J(0, 0.48, 0); spine.add(neck);
    neck.add(M(cyl(0.07, 0.085, 0.12, 8), skin, { p: [0, 0.02, 0] }));
    const head = this.head = J(0, 0.2, 0); neck.add(head);
    head.add(M(sph(0.2, 18, 14), skin, { s: [1, 1.02, 0.97] }, true));
    const eyeMat = hgc ? glow(0xff2a1a, 3) : toon(0x141414);
    this.eyes = [-1, 1].map(s => { const e = M(cap(0.022, 0.028, 6), eyeMat, { p: [s * 0.075, 0.02, 0.178], cast: false }); head.add(e); return e });
    this.brows = [-1, 1].map(s => { const b = M(box(0.08, 0.022, 0.02, 0.008), toon(0x191613), { p: [s * 0.075, 0.085, 0.18], cast: false }); b.userData.s = s; head.add(b); return b });
    this.mouth = M(box(0.07, 0.016, 0.02, 0.007), toon(0x3a1010), { p: [0, -0.088, 0.178], cast: false }); head.add(this.mouth);
    // 팔각모 + 팀 색 띠
    const c = J(0, hgc ? 0.13 : 0.145, 0); head.add(c);
    c.add(M(cyl(0.218, 0.207, 0.17, 8), camo, { r: [0, PI / 8, 0] }, true));
    c.add(M(cyl(0.222, 0.222, 0.05, 8), team, { p: [0, -0.05, 0], r: [0, PI / 8, 0] }));
    c.add(M(box(0.3, 0.024, 0.13, 0.011), toon(0x33322b), { p: [0, -0.07, 0.185], r: [0.12, 0, 0] }, true));
    if (hgc) c.add(decal(tagMat('황근출', '#b3121e', '#ffd23f'), 0.15, 0.06, [0, 0.02, 0.203]));

    const ar = hgc ? 0.088 : 0.07;
    const arm = (x) => {
      const sh = J(x, 0.41, 0); spine.add(sh);
      sh.add(M(cap(ar, 0.2), hgc ? skin : camo, { p: [0, -0.14, 0] }, true));
      const el = J(0, -0.3, 0); sh.add(el);
      el.add(M(cap(ar * 0.92, 0.17), skin, { p: [0, -0.12, 0] }, true));
      const hd = J(0, -0.27, 0); el.add(hd);
      hd.add(M(sph(0.062, 10, 8), skin, {}, true));
      return { sh, el };
    };
    this.armL = arm(tw / 2 + 0.045); this.armR = arm(-tw / 2 - 0.045);
    // 맛다시 드는 자리 (두 팔 사이, 가슴 앞)
    this.hold = J(0, 0.12, 0.3); spine.add(this.hold);
    this.cans = [];
    this.carryKey = '';
    // 기절 별
    this.stars = new Group(); this.stars.position.y = 2.05; this.stars.visible = false; root.add(this.stars);
    const sm = new SpriteMaterial({ map: STAR(), depthWrite: false });
    for (let i = 0; i < 3; i++) { const s = new Sprite(sm); s.scale.setScalar(0.28); this.stars.add(s) }

    this.a = { hy: 0.88, lean: 0, roll: 0, hx: 0, hY: 0, ls: 0, lz: 0.1, le: -0.15, rs: 0, rz: -0.1, re: -0.15, lt: 0, lk: 0, rt: 0, rk: 0, by: 0 };
    this.ph = 0; this.blink = 2; this.faceK = '';
  }

  // tiers: 들고 있는 맛다시 목록 (문자열 '012')
  setCarry(tiers) {
    if (tiers === this.carryKey) return;
    this.carryKey = tiers;
    for (const c of this.cans) this.hold.remove(c);
    this.cans = [];
    for (let i = 0; i < tiers.length; i++) {
      const can = makeCan(+tiers[i]);
      can.position.set((i % 2 ? 0.07 : -0.07) * (i > 0 ? 1 : 0), 0.02 + i * (CAN_H * 0.82), i % 2 ? 0.02 : 0);
      can.rotation.y = i * 0.9;
      this.hold.add(can);
      this.cans.push(can);
    }
  }

  face(k) {
    if (k === this.faceK) return; this.faceK = k;
    const E = EYE[k] || EYE.normal;
    for (const e of this.eyes) e.scale.set(E[0], E[1], 1);
    for (const b of this.brows) {
      const s = b.userData.s;
      const R = { normal: [0, 0.085], sneaky: [s * 0.28, 0.075], shock: [-s * 0.1, 0.118], happy: [0, 0.095], sad: [-s * 0.35, 0.09], angry: [s * 0.4, 0.075] }[k] || [0, 0.085];
      b.rotation.z = R[0]; b.position.y = R[1];
    }
    const Mo = { normal: [1, 1], sneaky: [0.85, 1], shock: [0.75, 4.2], happy: [1.1, 2.4], sad: [0.8, 1], angry: [1, 2] }[k] || [1, 1];
    this.mouth.scale.set(Mo[0], Mo[1], 1);
  }

  // s = {speed(m/s), carry(개수), stun, dash, steal, mood:'win'|'lose'|''}
  update(dt, t, s) {
    const run = s.speed > 0.4;
    this.ph += dt * (run ? 4 + s.speed * 1.6 : 0);
    const P = pose(s, this.ph, t, run);
    const a = this.a;
    const k = s.stun ? 18 : 14;
    for (const key in P) a[key] = damp(a[key], P[key], k, dt);
    this.hips.position.y = a.hy;
    this.body.position.y = a.by;
    this.spine.rotation.set(a.lean, 0, a.roll);
    this.head.rotation.set(a.hx, a.hY, 0);
    this.armL.sh.rotation.set(a.ls, 0, a.lz); this.armL.el.rotation.x = a.le;
    this.armR.sh.rotation.set(a.rs, 0, a.rz); this.armR.el.rotation.x = a.re;
    this.legL.th.rotation.x = a.lt; this.legL.kn.rotation.x = a.lk;
    this.legR.th.rotation.x = a.rt; this.legR.kn.rotation.x = a.rk;
    this.face(s.stun ? 'shock' : s.mood === 'win' ? 'happy' : s.mood === 'lose' ? 'sad' : s.steal ? 'sneaky' : s.dash ? 'angry' : 'normal');
    // 눈 깜빡임
    this.blink -= dt;
    if (this.blink < 0) this.blink = 2 + Math.random() * 3;
    const ey = this.blink < 0.12 && !s.stun ? 0.12 : (EYE[this.faceK] || EYE.normal)[1];
    for (const e of this.eyes) e.scale.y = ey;
    // 기절 별
    this.stars.visible = !!s.stun;
    if (s.stun) this.stars.children.forEach((st, i) => { const q = t * 5 + i * 2.09; st.position.set(Math.cos(q) * 0.32, Math.sin(t * 8 + i) * 0.04, Math.sin(q) * 0.32) });
  }
}
const EYE = { normal: [1, 1], sneaky: [1.1, 0.42], shock: [1.5, 1.7], happy: [1.1, 0.3], sad: [1, 0.55], angry: [1.1, 0.7] };

let STARM = null;
const STAR = () => STARM || (STARM = starTex());

// 자세
function pose(s, ph, t, run) {
  const sn = Math.sin(ph), c = Math.cos(ph), mx = Math.max;
  const P = { hy: 0.88, lean: 0.03, roll: 0, hx: 0, hY: 0, ls: 0.05, lz: 0.12, le: -0.18, rs: 0.05, rz: -0.12, re: -0.18, lt: 0, lk: 0, rt: 0, rk: 0, by: 0 };
  const hug = () => { P.ls = -1.05; P.lz = 0.22; P.le = -0.62; P.rs = -1.05; P.rz = -0.22; P.re = -0.62 };
  if (s.stun) {
    P.hy = 0.86; P.lean = -0.3 + Math.sin(t * 9) * 0.06; P.hx = 0.2; P.roll = Math.sin(t * 7) * 0.12;
    P.ls = -0.2; P.lz = 1.6; P.le = -0.4; P.rs = -0.2; P.rz = -1.6; P.re = -0.4; P.lt = -0.2; P.lk = 0.35; P.rt = 0.1;
    return P;
  }
  if (s.mood === 'win') {
    P.hy = 0.9 + Math.abs(Math.sin(t * 7)) * 0.05; P.by = Math.abs(Math.sin(t * 7)) * 0.14;
    P.ls = -0.3; P.lz = 2.4 + Math.sin(t * 14) * 0.15; P.le = -0.4; P.rs = -0.3; P.rz = -2.4 - Math.sin(t * 14) * 0.15; P.re = -0.4;
    P.hx = -0.15;
    return P;
  }
  if (s.mood === 'lose') {
    P.hy = 0.82; P.lean = 0.3; P.hx = 0.45; P.lk = 0.2; P.rk = 0.2; P.lt = -0.12; P.rt = -0.12;
    return P;
  }
  if (s.dash) {
    P.hy = 0.8; P.lean = 0.75; P.hx = -0.35; P.lt = -1.1; P.lk = 0.9; P.rt = 0.7; P.rk = 0.3;
    P.ls = 0.9; P.lz = 0.3; P.le = -0.3; P.rs = 0.9; P.rz = -0.3; P.re = -0.3;
    return P;
  }
  if (s.steal) {
    const w = Math.sin(t * 22) * 0.12;
    P.hy = 0.7; P.lean = 0.8; P.hx = -0.25; P.lt = -0.6; P.rt = -0.35; P.lk = 0.95; P.rk = 0.6;
    P.ls = -1.3 + w; P.lz = 0.15; P.le = -0.25; P.rs = -1.3 - w; P.rz = -0.15; P.re = -0.25;
    if (s.carry) hug();
    return P;
  }
  if (run) {
    P.hy = 0.84 + Math.abs(sn) * 0.06; P.lean = 0.25; P.by = Math.abs(sn) * 0.05;
    P.lt = -0.95 * sn; P.rt = 0.95 * sn;
    P.lk = 0.35 + 1.25 * mx(0, -c); P.rk = 0.35 + 1.25 * mx(0, c);
    P.ls = 0.95 * sn; P.lz = 0.14; P.le = -1.45; P.rs = -0.95 * sn; P.rz = -0.14; P.re = -1.45;
    P.hx = -0.12; P.roll = sn * 0.05;
    if (s.carry) { hug(); P.lean = 0.14 }
    return P;
  }
  P.lean = 0.02 + Math.sin(t * 1.6) * 0.015; P.hY = Math.sin(t * 0.5) * 0.3; P.hx = 0.03;
  P.lz = 0.1 + Math.sin(t * 1.6) * 0.02; P.rz = -P.lz;
  if (s.carry) hug();
  return P;
}

// 등장인물: 해병(계급별 군복 · 황근출), 산타, 선물 상자
import { Group, Mesh, PlaneGeometry, TorusGeometry, Sprite, SpriteMaterial, Color } from 'three';
import { M, J, box, sph, cap, cyl, geo, toon, glow, canvasTex, fitText, FONT, damp, dampAngle, clamp, addOutline, glowTex } from './lib.js';

const PI = Math.PI;
const SKIN = 0xe8b48c, SKIN_H = 0xb06a35, RED = 0xb3121e, YEL = 0xffcd00, GOLD = 0xe7c35a;
const torus = (r, t, a = 8, b = 20, arc = PI * 2) => geo(`t${r},${t},${a},${b},${arc}`, () => new TorusGeometry(r, t, a, b, arc));
const plane = (w, h) => geo(`p${w},${h}`, () => new PlaneGeometry(w, h));

// ---------- 텍스처 ----------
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
const TT = new Map();
function tagMat(text, bg, fg, w = 128, h = 48, clear = false) {
  const k = [text, bg, fg, w, h, clear].join('|');
  if (TT.has(k)) return TT.get(k);
  const t = canvasTex(w, h, (g) => {
    if (!clear) { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 4; g.strokeRect(2, 2, w - 4, h - 4) }
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    fitText(g, text, h * .8, w - 14);
    g.fillText(text, w / 2, h / 2 + h * .05);
  });
  const m = toon(0xffffff, { map: t, transparent: clear, alphaTest: clear ? .3 : 0 });
  TT.set(k, m);
  return m;
}
function decal(mat, w, h, p, r) { const m = new Mesh(plane(w, h), mat); m.position.set(...p); if (r) m.rotation.set(...r); return m }

// ---------- 해병 ----------
// K = {tier:0병사|1부사관|2위관|3영관|4장군, ins, hgc}, badge = 계급장 텍스처 재질
export class Marine {
  constructor(K, badgeMat) {
    this.K = K;
    const hgc = !!K.hgc, tier = K.tier, gen = tier === 4 && !hgc;
    const skin = toon(hgc ? SKIN_H : SKIN), camo = camoMat();
    const top = hgc ? skin : tier === 0 ? toon(RED) : tier <= 2 ? camo : toon(tier === 3 ? 0x5d6842 : 0x2f3825);
    const pants = hgc ? camo : tier === 0 ? toon(RED) : tier <= 2 ? camo : toon(tier === 3 ? 0x4f5937 : 0x283020);
    const boot = toon(0x171513), hand = gen ? toon(0xf4f1e8) : skin, gold = toon(GOLD);
    const root = this.root = new Group();
    const body = this.body = J(); root.add(body);
    const hips = this.hips = J(0, .88, 0); body.add(hips);
    hips.add(M(box(hgc ? .4 : .36, .2, .25, .08), pants, {}, true));

    const leg = (x) => {
      const th = J(x, -.04, 0); hips.add(th);
      th.add(M(cap(.088, .24), pants, { p: [0, -.19, 0] }, true));
      if (tier === 0 && !hgc) th.add(M(cap(.012, .3, 6), toon(YEL), { p: [x > 0 ? .082 : -.082, -.19, 0], cast: false }));
      const kn = J(0, -.39, 0); th.add(kn);
      kn.add(M(cap(.082, .24), pants, { p: [0, -.18, 0] }, true));
      if (tier === 0 && !hgc) kn.add(M(cap(.012, .28, 6), toon(YEL), { p: [x > 0 ? .077 : -.077, -.18, 0], cast: false }));
      const ft = J(0, -.39, 0); kn.add(ft);
      ft.add(M(box(.16, .12, .28, .05), boot, { p: [0, -.0, .05] }, true));
      if (tier === 0 && !hgc) ft.add(M(box(.165, .03, .285, .012), toon(0xece8dc), { p: [0, -.045, .05], cast: false }));
      return { th, kn, ft };
    };
    this.legL = leg(.105); this.legR = leg(-.105);

    const spine = this.spine = J(0, .08, 0); hips.add(spine);
    const tw = hgc ? .52 : .44;
    spine.add(M(box(tw, .47, .27, .1), top, { p: [0, .24, 0] }, true));
    if (hgc) {
      for (const s of [-1, 1]) {
        spine.add(M(sph(.125, 16, 12), skin, { p: [s * .115, .34, .11], s: [1, .72, .5] }, true));
        spine.add(M(sph(.11, 14, 10), skin, { p: [s * .25, .41, 0], s: [1, .9, 1] }, true));
        for (let i = 0; i < 3; i++) spine.add(M(box(.085, .06, .03, .014), toon(0xa25f2e), { p: [s * .048, .19 - i * .072 + .03, .132], cast: false }));
      }
      spine.add(M(box(.53, .07, .29, .02), toon(0x2b2a24), { p: [0, .02, 0] }, true));
      spine.add(M(box(.08, .07, .03, .01), gold, { p: [.12, .02, .146], cast: false }));
    } else if (tier === 0) {
      spine.add(decal(tagMat('해병', '', '#ffd23f', 128, 56, true), .2, .088, [0, .32, .1365]));
      spine.add(M(box(.22, .025, .03, .01), toon(YEL), { p: [0, .47, .1], cast: false }));
    } else if (tier === 1) {
      spine.add(M(box(tw + .045, .36, .315, .08), toon(0x4a4d40), { p: [0, .25, 0] }, true));
      for (const s of [-1, 1]) spine.add(M(box(.1, .1, .06, .02), toon(0x3a3d32), { p: [s * .1, .15, .17] }, true));
    } else if (tier === 2) {
      for (const s of [-1, 1]) spine.add(M(box(.05, .47, .02, .01), toon(0x3b3a2c), { p: [s * .11, .24, .14], r: [0, 0, s * .12], cast: false }));
      const bino = J(0, .2, .175); spine.add(bino);
      for (const s of [-1, 1]) bino.add(M(cyl(.036, .04, .1, 12), toon(0x222222), { p: [s * .042, 0, 0], r: [PI / 2, 0, 0] }, true));
    } else {
      spine.add(M(box(tw + .02, .065, .29, .02), toon(gen ? 0xc9a13a : 0x4a3520), { p: [0, .05, 0] }, true));
      spine.add(M(box(.07, .07, .03, .01), gold, { p: [.0, .05, .15], cast: false }));
      for (let i = 0; i < 3; i++) spine.add(M(sph(.016, 8, 6), gold, { p: [0, .15 + i * .1, .137], cast: false }));
      if (gen) for (const [y, sy] of [[.4, 1.5], [.42, 1.15]]) spine.add(M(torus(.075, .011, 6, 18, PI), toon(0xf2c14e), { p: [-.15, y, .142], r: [.1, 0, PI], s: [1, sy, 1], cast: false }));
    }
    // 이름표 · 계급장
    if (!hgc && tier >= 1) spine.add(decal(tagMat('해병', '#d0122f', '#ffd23f'), .12, .045, [.115, .38, tier === 1 ? .16 : .1365]));
    if (!hgc && badgeMat) spine.add(decal(badgeMat, .13, .047, [-.115, .38, tier === 1 ? .16 : .1365]));

    // 머리
    const neck = this.neck = J(0, .48, 0); spine.add(neck);
    neck.add(M(cyl(.07, .085, .12, 10), skin, { p: [0, .02, 0] }));
    const head = this.head = J(0, .2, 0); neck.add(head);
    head.add(M(sph(.2, 22, 16), skin, { s: [1, 1.02, .97] }, true));
    for (const s of [-1, 1]) head.add(M(sph(.05, 10, 8), skin, { p: [s * .195, -.01, 0], s: [.55, 1, .9] }, true));
    head.add(M(sph(.03, 10, 8), skin, { p: [0, -.025, .195], s: [1, .8, .9], cast: false }));
    const eyeMat = hgc ? glow(0xff2a1a, 3.2) : toon(0x141414);
    this.eyes = [-1, 1].map(s => { const e = M(cap(.022, .028, 8), eyeMat, { p: [s * .075, hgc ? .005 : .02, .178], cast: false }); head.add(e); return e });
    this.brows = [-1, 1].map(s => { const b = M(box(.08, .022, .02, .008), toon(gen ? 0x8d8d8d : 0x191613), { p: [s * .075, .085, .18], cast: false }); b.userData.s = s; head.add(b); return b });
    this.mouth = M(box(.07, .016, .02, .007), toon(0x3a1010), { p: [0, -.088, .178], cast: false }); head.add(this.mouth);
    if (hgc) for (const s of [-1, 1]) { const sp = new Sprite(new SpriteMaterial({ map: glowTex(), color: 0xff3a22, transparent: true, depthWrite: false, blending: 2 })); sp.scale.setScalar(.2); sp.position.set(s * .075, .0, .22); sp.renderOrder = 8; head.add(sp) }
    if (tier === 3 && !hgc) head.add(M(box(.11, .025, .02, .01), toon(0x191613), { p: [0, -.058, .188], cast: false }));
    if (gen) {
      head.add(M(box(.2, .05, .03, .015), toon(0x111418), { p: [0, .025, .19], cast: false }));
      for (const s of [-1, 1]) head.add(M(sph(.06, 10, 8), toon(0x9c9c9c), { p: [s * .17, .05, -.02], s: [.6, 1, 1] }));
    }
    // 모자: 병사~위관·황근출은 팔각모, 영관·장군은 정모
    if (tier <= 2 || hgc) {
      const c = J(0, hgc ? .13 : .145, hgc ? .012 : 0); head.add(c); if (hgc) c.rotation.x = .1;
      c.add(M(cyl(.218, .207, .17, 8), camo, { r: [0, PI / 8, 0] }, true));
      c.add(M(box(.3, .024, .13, .011), toon(0x33322b), { p: [0, -.07, .185], r: [hgc ? .3 : .12, 0, 0] }, true));
      if (hgc) c.add(decal(tagMat('황근출', '#b3121e', '#ffd23f', 160, 64), .15, .06, [0, .02, .203]));
      else if (badgeMat) c.add(decal(badgeMat, .12, .044, [0, .02, .203]));
    } else {
      const cm = toon(gen ? 0x1b2014 : 0x3f482a);
      head.add(M(cyl(.245, .2, .13, 22), cm, { p: [0, .16, 0] }, true));
      head.add(M(cyl(.207, .207, .045, 22), toon(0x111111), { p: [0, .09, 0] }));
      head.add(M(box(.27, .02, .14, .01), toon(0x111111), { p: [0, .075, .2], r: [.32, 0, 0] }, true));
      head.add(M(sph(.035, 10, 8), gold, { p: [0, .17, .23], s: [1, 1, .5], cast: false }));
      if (gen) head.add(M(torus(.11, .01, 5, 16, PI), toon(0xf2c14e), { p: [0, .075, .21], r: [-1.25, 0, 0], cast: false }));
    }

    // 팔
    const ar = hgc ? .088 : .07;
    const arm = (x) => {
      const sh = J(x, .41, 0); spine.add(sh);
      sh.add(M(cap(ar, .2), top, { p: [0, -.14, 0] }, true));
      const el = J(0, -.3, 0); sh.add(el);
      el.add(M(cap(ar * .92, .17), hgc ? skin : top, { p: [0, -.12, 0] }, true));
      if (tier >= 3 && !hgc) el.add(M(torus(ar * .95, .012, 6, 16), toon(0xe7c35a), { p: [0, -.19, 0], r: [PI / 2, 0, 0], cast: false }));
      const hd = J(0, -.27, 0); el.add(hd);
      hd.add(M(sph(.062, 12, 10), hand, { p: [0, -.01, 0] }, true));
      return { sh, el, hd };
    };
    this.armL = arm(tw / 2 + .045); this.armR = arm(-tw / 2 - .045);
    // 선물 드는 자리
    this.hold = J(0, .2, .36); spine.add(this.hold);
    // 땀방울
    this.sweat = [-1, 1].map(s => { const d = new Sprite(new SpriteMaterial({ map: dropTex(), transparent: true, depthWrite: false })); d.scale.set(.07, .1, 1); d.position.set(s * .2, .14, .12); d.visible = false; head.add(d); return d });

    this.a = { hy: .88, lean: 0, roll: 0, hx: 0, hY: 0, ls: 0, lz: .1, le: -.15, rs: 0, rz: -.1, re: -.15, lt: 0, lk: 0, rt: 0, rk: 0, lf: 0, rf: 0, by: 0, pr: 0 };
    this.blink = 2; this.faceK = '';
    this.root.traverse(o => { if (o.isMesh && !o.userData.ol) o.castShadow = o.castShadow !== false });
  }
  face(k) {
    if (k === this.faceK) return; this.faceK = k;
    const [el, er] = this.eyes, m = this.mouth;
    const E = { normal: [1, 1], sneaky: [1.1, .42], sweat: [1.25, 1.3], shock: [1.5, 1.7], happy: [1.1, .3], sad: [1, .55] }[k] || [1, 1];
    for (const e of [el, er]) e.scale.set(E[0], E[1], 1);
    for (const b of this.brows) {
      const s = b.userData.s;
      const R = { normal: [0, .085], sneaky: [s * .28, .075], sweat: [-s * .35, .105], shock: [-s * .1, .118], happy: [0, .095], sad: [-s * .35, .09] }[k] || [0, .085];
      b.rotation.z = R[0]; b.position.y = R[1];
    }
    const Mo = { normal: [1, 1, 0], sneaky: [.85, 1, .25], sweat: [.6, 1.6, 0], shock: [.75, 4.2, 0], happy: [1.1, 2.4, 0], sad: [.8, 1, -.2] }[k] || [1, 1, 0];
    m.scale.set(Mo[0], Mo[1], 1); m.rotation.z = Mo[2];
    for (const d of this.sweat) d.visible = k === 'sweat' || k === 'shock';
  }
  // 자세 갱신: P는 목표 각도
  apply(P, dt, k = 14) {
    const a = this.a;
    for (const key in P) a[key] = damp(a[key], P[key], k, dt);
    this.hips.position.y = a.hy;
    // pr: 엎드림 정도(0 서 있음 → 1 바닥에 납작). 몸 전체를 앞으로 눕히고 가운데가 제자리에 오게 민다
    const pr = a.pr;
    this.body.rotation.x = pr * 1.5;
    this.body.position.y = a.by + pr * .12;
    this.body.position.z = -pr * .92;
    // 들고 있던 선물은 엎드리면 머리 앞 바닥으로, 똑바로 선 채로
    this.hold.position.set(0, .2 + pr * .8, .36 - pr * .22);
    this.hold.rotation.x = -pr * 1.5;
    this.spine.rotation.set(a.lean, 0, a.roll);
    this.head.rotation.set(a.hx, a.hY, 0);
    this.armL.sh.rotation.set(a.ls, 0, a.lz); this.armL.el.rotation.x = a.le;
    this.armR.sh.rotation.set(a.rs, 0, a.rz); this.armR.el.rotation.x = a.re;
    this.legL.th.rotation.x = a.lt; this.legL.kn.rotation.x = a.lk; this.legL.ft.rotation.x = a.lf;
    this.legR.th.rotation.x = a.rt; this.legR.kn.rotation.x = a.rk; this.legR.ft.rotation.x = a.rf;
  }
  tick(dt, t) {
    // 눈 깜빡임
    this.blink -= dt;
    const b = this.blink < .12 && this.faceK !== 'shock';
    if (this.blink < 0) this.blink = 2 + Math.random() * 3.5;
    for (const e of this.eyes) e.scale.y = b ? .12 : ({ normal: 1, sneaky: .42, sweat: 1.3, shock: 1.7, happy: .3, sad: .55 }[this.faceK] || 1);
    for (const [i, d] of this.sweat.entries()) if (d.visible) { const k = (t * 1.6 + i * .5) % 1; d.position.y = .16 - k * .18; d.material.opacity = 1 - k }
  }
}
let DROP = null;
function dropTex() {
  return DROP || (DROP = canvasTex(32, 48, (g) => {
    g.fillStyle = '#9fdcff'; g.strokeStyle = '#2a6f99'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(16, 3); g.bezierCurveTo(28, 22, 30, 44, 16, 44); g.bezierCurveTo(2, 44, 4, 22, 16, 3); g.fill(); g.stroke();
    g.fillStyle = '#fff'; g.fillRect(11, 26, 4, 9);
  }));
}

// 자세 만들기
export function poseMarine(k, ph, t, x = 0) {
  const s = Math.sin(ph), c = Math.cos(ph), mx = Math.max;
  const P = { hy: .88, lean: .03, roll: 0, hx: 0, hY: 0, ls: .05, lz: .12, le: -.18, rs: .05, rz: -.12, re: -.18, lt: 0, lk: 0, rt: 0, rk: 0, lf: 0, rf: 0, by: 0, pr: 0 };
  const hug = () => { P.ls = -1.05; P.lz = .22; P.le = -.62; P.rs = -1.05; P.rz = -.22; P.re = -.62 };
  switch (k) {
    case 'idle': case 'cidle':
      P.lean = .02 + Math.sin(t * 1.6) * .015; P.hY = Math.sin(t * .5) * .35; P.hx = .03;
      P.lz = .1 + Math.sin(t * 1.6) * .02; P.rz = -P.lz;
      if (k === 'cidle') hug();
      break;
    case 'sneak': case 'csneak': case 'freeze': case 'cfreeze': {
      const f = k === 'freeze' || k === 'cfreeze';
      const q = f ? 1.25 : ph, S = Math.sin(q), C = Math.cos(q);
      P.hy = .79 + (f ? 0 : Math.abs(S) * .035); P.lean = .32;
      P.lt = -.55 * S - .12; P.rt = .55 * S - .12;
      P.lk = .25 + .75 * mx(0, -C); P.rk = .25 + .75 * mx(0, C);
      P.lf = -.25 + .3 * S; P.rf = -.25 - .3 * S;
      P.hx = -.18; P.hY = f ? 0 : Math.sin(ph * .5) * .3; P.roll = S * .04;
      P.ls = -.85 + S * .12; P.lz = .32; P.le = -1.75;
      P.rs = -.85 - S * .12; P.rz = -.32; P.re = -1.75;
      if (k[0] === 'c') { hug(); P.lean = .12; P.hx = -.05 }
      if (f) { P.hY = .5; P.roll = .02 }
      break;
    }
    // 멈추면 바닥에 납작 엎드린다(포복). pfreeze는 산타가 보고 있을 때: 얼굴을 묻고 덜덜
    case 'prone': case 'cprone': case 'pfreeze': case 'cpfreeze': {
      const w = k === 'pfreeze' || k === 'cpfreeze', c = k[0] === 'c';
      P.pr = 1; P.hy = .88; P.lean = -.04 + Math.sin(t * 2.2) * (w ? .006 : .018);
      P.hx = w ? -.25 : -1.02; P.hY = w ? 0 : Math.sin(t * .7) * .38;
      P.lt = .06; P.rt = .04; P.lk = .14; P.rk = w ? .12 : .42 + Math.sin(t * 1.3) * .08; P.lf = 1.05; P.rf = .95;
      if (c) { P.ls = -2.3; P.lz = .26; P.le = -.6; P.rs = -2.3; P.rz = -.26; P.re = -.6 }
      else if (w) { P.ls = -2.55; P.lz = .55; P.le = -1.05; P.rs = -2.55; P.rz = -.55; P.re = -1.05 }
      else { P.ls = -1.9; P.lz = .5; P.le = -1.25; P.rs = -1.9; P.rz = -.5; P.re = -1.25 }
      break;
    }
    case 'run': case 'crun':
      P.hy = .84 + Math.abs(s) * .06; P.lean = .28; P.by = Math.abs(s) * .05;
      P.lt = -.95 * s; P.rt = .95 * s;
      P.lk = .35 + 1.25 * mx(0, -c); P.rk = .35 + 1.25 * mx(0, c);
      P.lf = .2 * s; P.rf = -.2 * s;
      P.ls = .95 * s; P.lz = .14; P.le = -1.45; P.rs = -.95 * s; P.rz = -.14; P.re = -1.45;
      P.hx = -.12; P.roll = s * .05;
      if (k === 'crun') { hug(); P.lean = .16 }
      break;
    case 'grab': {
      const g = clamp(x, 0, 1), w = Math.sin(t * 22) * .08;
      P.hy = .88 - .2 * g; P.lean = .25 + .65 * g; P.hx = -.2;
      P.lt = -.55 * g; P.rt = -.3 * g; P.lk = .9 * g; P.rk = .55 * g; P.lf = -.3 * g;
      P.ls = -1.25 * g + w; P.lz = .15; P.le = -.25; P.rs = -1.25 * g - w; P.rz = -.15; P.re = -.25;
      break;
    }
    case 'shock':
      P.hy = .9; P.lean = -.25; P.hx = .12; P.by = .05;
      P.ls = -.2; P.lz = 2.55; P.le = -.35; P.rs = -.2; P.rz = -2.55; P.re = -.35;
      P.lt = -.2; P.lk = .35; P.rt = .1;
      break;
    case 'salute':
      P.lean = -.06; P.hx = -.05;
      P.rs = -PI / 2; P.rz = -1.02; P.re = -2.5;
      P.ls = .02; P.lz = .07; P.le = -.05;
      P.lt = .02; P.rt = .02;
      break;
    case 'flex':
      P.lean = -.04; P.hx = .02; P.hY = .15;
      P.ls = -PI / 2; P.lz = PI / 2 - .05; P.le = -1.75;
      P.rs = -PI / 2; P.rz = -PI / 2 + .05; P.re = -1.75;
      P.lt = -.12; P.rt = .12;
      break;
    case 'cheer':
      P.hy = .9 + Math.abs(Math.sin(t * 7)) * .05; P.by = Math.abs(Math.sin(t * 7)) * .12;
      P.ls = -.3; P.lz = 2.4 + Math.sin(t * 14) * .15; P.le = -.4; P.rs = -PI / 2; P.rz = -1.02; P.re = -2.5;
      P.hx = -.1;
      break;
    case 'sad':
      P.hy = .82; P.lean = .3; P.hx = .45; P.ls = .1; P.lz = .05; P.rs = .1; P.rz = -.05; P.le = -.05; P.re = -.05;
      P.lk = .2; P.rk = .2; P.lt = -.12; P.rt = -.12;
      break;
  }
  return P;
}

// ---------- 산타 ----------
export class Santa {
  constructor() {
    const red = toon(0xc8102e), redD = toon(0x8e0b1f), fur = toon(0xfbf8f1), black = toon(0x1b1b1b),
      skin = toon(0xffd3b6), gold = toon(0xe0b040), pink = toon(0xec8e7a), glove = toon(0xf3efe6);
    const root = this.root = new Group();
    for (const s of [-1, 1]) {
      root.add(M(cap(.13, .22), redD, { p: [s * .17, .34, 0] }, true));
      root.add(M(box(.24, .18, .36, .07), black, { p: [s * .17, .09, .05] }, true));
    }
    const body = this.body = J(0, .52, 0); root.add(body);
    body.add(M(sph(.52, 26, 20), red, { p: [0, .5, 0], s: [1, 1.04, .9] }, true));
    body.add(M(torus(.46, .09, 10, 30), fur, { p: [0, .12, 0], r: [PI / 2, 0, 0], s: [1, .9, 1] }, true));
    body.add(M(cyl(.505, .515, .11, 30), black, { p: [0, .38, 0], s: [1, 1, .9] }));
    body.add(M(box(.17, .14, .05, .02), gold, { p: [0, .38, .465] }, true));
    body.add(M(box(.08, .06, .06, .01), black, { p: [0, .38, .47], cast: false }));
    this.front = M(box(.14, .5, .06, .03), fur, { p: [0, .7, .4], r: [-.42, 0, 0] }, true); body.add(this.front);
    body.add(M(torus(.2, .085, 10, 22), fur, { p: [0, .98, 0], r: [PI / 2, 0, 0] }, true));
    const arm = (x) => {
      const sh = J(x, .84, 0); body.add(sh);
      sh.add(M(cap(.115, .2), red, { p: [0, -.15, 0] }, true));
      const el = J(0, -.32, 0); sh.add(el);
      el.add(M(cap(.105, .17), red, { p: [0, -.12, 0] }, true));
      el.add(M(torus(.1, .05, 8, 18), fur, { p: [0, -.25, 0], r: [PI / 2, 0, 0] }, true));
      const hd = J(0, -.31, 0); el.add(hd);
      hd.add(M(sph(.1, 14, 12), glove, {}, true));
      return { sh, el, hd };
    };
    this.armL = arm(.5); this.armR = arm(-.5);
    // 깃펜
    this.quill = J(0, -.02, .05); this.armR.hd.add(this.quill);
    this.quill.add(M(cyl(.004, .035, .32, 6), toon(0xfffaf0), { p: [0, .12, 0], r: [0, 0, 0] }, true));
    this.quill.rotation.set(.9, 0, .5);
    // 머리
    const head = this.head = J(0, 1.06, 0); body.add(head);
    head.add(M(sph(.25, 24, 18), skin, { p: [0, .2, 0] }, true));
    head.add(M(sph(.21, 18, 14), fur, { p: [0, .22, -.1], s: [1.18, .95, .9] }, true));
    this.eyesN = [-1, 1].map(s => M(sph(.03, 10, 8), toon(0x1a1a1a), { p: [s * .085, .25, .225], cast: false }));
    this.eyesR = [-1, 1].map(s => M(sph(.034, 10, 8), glow(0xff2020, 3.5), { p: [s * .085, .25, .225], cast: false }));
    for (const e of this.eyesN) head.add(e);
    for (const e of this.eyesR) { e.visible = false; head.add(e) }
    for (const s of [-1, 1]) head.add(M(torus(.065, .011, 6, 20), gold, { p: [s * .085, .25, .238], cast: false }));
    head.add(M(cyl(.008, .008, .05, 6), gold, { p: [0, .255, .243], r: [0, 0, PI / 2], cast: false }));
    this.brows = [-1, 1].map(s => { const b = M(cap(.028, .07, 8), fur, { p: [s * .09, .335, .205], r: [0, 0, PI / 2] }, true); b.userData.s = s; head.add(b); return b });
    head.add(M(sph(.068, 12, 10), pink, { p: [0, .19, .25] }, true));
    for (const s of [-1, 1]) head.add(M(sph(.06, 10, 8), pink, { p: [s * .145, .16, .18], s: [1, .6, .5], cast: false }));
    for (const [x, y, z, r] of [[0, .02, .15, .2], [.14, .07, .12, .15], [-.14, .07, .12, .15], [0, -.13, .1, .16], [.1, -.07, .1, .13], [-.1, -.07, .1, .13], [0, -.25, .06, .11], [.18, .14, .05, .1], [-.18, .14, .05, .1]])
      head.add(M(sph(r, 14, 12), fur, { p: [x, y, z] }, true));
    this.mouth = M(sph(.055, 12, 10), toon(0x5a1010), { p: [0, .085, .245], s: [1, .65, .4], cast: false }); this.mouth.visible = false; head.add(this.mouth);
    for (const s of [-1, 1]) head.add(M(sph(.1, 12, 10), fur, { p: [s * .075, .125, .235], s: [1.15, .5, .55], r: [0, 0, s * .35] }, true));
    head.add(M(torus(.24, .075, 10, 26), fur, { p: [0, .37, 0], r: [PI / 2, 0, 0] }, true));
    const hat = J(0, .4, -.02); head.add(hat); hat.rotation.set(-.28, 0, .12);
    hat.add(M(cyl(.03, .235, .44, 18), red, { p: [0, .21, 0] }, true));
    this.tip = J(0, .42, 0); hat.add(this.tip); this.tip.rotation.z = -1.1;
    this.tip.add(M(cyl(.01, .045, .2, 10), red, { p: [0, .08, 0] }, true));
    this.tip.add(M(sph(.08, 14, 12), fur, { p: [0, .2, 0] }, true));
    this.a = { yaw: PI / 2, sy: 0, hy: 0, hx: .3, ls: -.7, lz: .25, le: -1, rs: -1.1, rz: -.2, re: -.9, lean: 0 };
    this.st = '';
  }
  mood(st) {
    if (st === this.st) return; this.st = st;
    const mad = st === 'caught';
    for (const e of this.eyesN) e.visible = !mad;
    for (const e of this.eyesR) e.visible = mad;
    this.mouth.visible = mad || st === 'laugh';
    for (const b of this.brows) b.rotation.z = PI / 2 + (mad ? b.userData.s * .45 : st === 'watch' ? b.userData.s * .15 : 0);
    this.front.visible = true;
  }
  // tx,tz: 해병 위치 (돌아볼 때 쳐다볼 곳)
  update(dt, st, tx, tz, t) {
    this.mood(st);
    const a = this.a, r = this.root;
    const face = Math.atan2(tx - r.position.x, tz - r.position.z);
    const P = { yaw: PI / 2, sy: 0, hy: Math.sin(t * .8) * .06, hx: .32, ls: -.75, lz: .3, le: -1.05, rs: -1.15 + Math.sin(t * 8) * .06, rz: -.15, re: -.85 + Math.sin(t * 8 + 1) * .14, lean: .06 };
    let k = 5;
    if (st === 'warn') {
      P.yaw = PI / 2 - .5; P.sy = 0; P.hy = -1.05 + Math.sin(t * 40) * .03; P.hx = .05; P.rs = -.6; P.re = -.6; k = 9;
    } else if (st === 'watch' || st === 'caught') {
      P.yaw = face; P.hy = 0; P.hx = .06; k = 10;
      P.ls = .15; P.lz = .62; P.le = -1.7; P.rs = .15; P.rz = -.62; P.re = -1.7; P.lean = -.03;
      if (st === 'caught') { P.rs = -1.5; P.rz = -.05; P.re = -.05; P.lean = .14; P.hx = -.05 }
    } else if (st === 'laugh') {
      P.yaw = face; P.hy = 0; P.hx = -.25 + Math.sin(t * 16) * .06; P.ls = .1; P.lz = .62; P.le = -1.7; P.rs = .1; P.rz = -.62; P.re = -1.7; P.lean = -.12; k = 7;
    } else if (st === 'menu') {
      P.hx = .3;
    }
    a.yaw = dampAngle(a.yaw, P.yaw, k, dt);
    for (const key of ['sy', 'hy', 'hx', 'ls', 'lz', 'le', 'rs', 'rz', 're', 'lean']) a[key] = damp(a[key], P[key], k * 1.4, dt);
    r.rotation.y = a.yaw;
    const sh = st === 'caught' ? Math.sin(t * 50) * .02 : st === 'laugh' ? Math.abs(Math.sin(t * 16)) * .04 : 0;
    this.body.position.y = .52 + Math.sin(t * 2) * .012 + sh;
    this.body.rotation.set(a.lean, 0, 0);
    this.body.scale.set(1 + Math.sin(t * 2) * .012, 1, 1 + Math.sin(t * 2) * .012);
    this.head.rotation.set(a.hx, a.hy, 0);
    this.armL.sh.rotation.set(a.ls, 0, a.lz); this.armL.el.rotation.x = a.le;
    this.armR.sh.rotation.set(a.rs, 0, a.rz); this.armR.el.rotation.x = a.re;
    this.tip.rotation.z = -1.1 + Math.sin(t * 1.3) * .12;
    this.quill.visible = st !== 'caught';
  }
}

// ---------- 선물 ----------
const GM = new Map();
function giftMats(g) {
  if (GM.has(g)) return GM.get(g);
  const c = new Color(g.c), lid = c.clone().offsetHSL(0, 0, .06);
  const label = canvasTex(192, 72, (x) => {
    x.fillStyle = '#fbf6e4'; x.fillRect(0, 0, 192, 72);
    x.strokeStyle = g.r === '#ffffff' ? '#2f8f5b' : g.r; x.lineWidth = 6; x.strokeRect(3, 3, 186, 66);
    x.fillStyle = '#1f2117'; x.textAlign = 'center'; x.textBaseline = 'middle';
    fitText(x, g.n, 44, 170); x.fillText(g.n, 96, 39);
  });
  const m = { body: toon(c.getHex()), lid: toon(lid.getHex()), rib: toon(new Color(g.r).getHex()), label: toon(0xffffff, { map: label }) };
  GM.set(g, m);
  return m;
}
export function giftMesh(g, big) {
  const m = giftMats(g), s = big ?? (g.w < .75 ? .36 : .29), G = new Group();
  G.add(M(box(s, s * .76, s * .88, .03), m.body, { p: [0, s * .38, 0] }, true));
  G.add(M(box(s * 1.07, s * .17, s * .95, .025), m.lid, { p: [0, s * .79, 0] }, true));
  G.add(M(box(s * .17, s * .78, s * .9, .01), m.rib, { p: [0, s * .39, 0], cast: false }));
  G.add(M(box(s * 1.01, s * .78, s * .17, .01), m.rib, { p: [0, s * .39, 0], cast: false }));
  G.add(M(box(s * .18, s * .18, s * .97, .01), m.rib, { p: [0, s * .79, 0], cast: false }));
  for (const k of [-1, 1]) G.add(M(torus(s * .13, s * .045, 6, 14), m.rib, { p: [k * s * .13, s * .93, 0], r: [0, 0, k * .5], s: [1, .75, 1] }, true));
  G.add(M(sph(s * .065, 10, 8), m.rib, { p: [0, s * .9, 0] }));
  G.add(decal(m.label, s * .62, s * .23, [0, s * .33, s * .445]));
  G.userData.s = s;
  return G;
}

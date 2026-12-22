// 3D 화면: 생활관, 관물대, 보급창고, 해병, 맛다시, 효과, 카메라, 그래픽 자동 조절
import {
  Scene, PerspectiveCamera, WebGLRenderer, HemisphereLight, DirectionalLight, Mesh, Group, PlaneGeometry,
  MeshBasicMaterial, InstancedMesh, Object3D, Sprite, SpriteMaterial, Color, CircleGeometry, RingGeometry,
  CylinderGeometry, Vector3, PCFSoftShadowMap, SRGBColorSpace, DoubleSide, AdditiveBlending, Fog, ConeGeometry,
} from 'three';
import { M, J, box, sph, cyl, geo, toon, glow, canvasTex, fitText, damp, clamp, lerp, lerpAngle, olMat, OLW, glowTex, shadowTex, FONT } from './lib.js';
import { Marine, makeCan, canGeo, canMats, CAN_H } from './rig.js';
import { ARENA, BASES, BASE_R, DEPOT_R, CRATE_R, COLORS } from '../shared/rules.js';

const PI = Math.PI;
const isTouch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const QUALITY = ['low', 'mid', 'hi'];

export class View {
  constructor(canvasEl, labelsEl) {
    this.canvas = canvasEl;
    this.labelsEl = labelsEl;
    const dpr = window.devicePixelRatio || 1;
    this.renderer = new WebGLRenderer({ canvas: canvasEl, antialias: !(isTouch && dpr >= 2), powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.scene = new Scene();
    this.scene.background = new Color(0x17202e);
    this.scene.fog = new Fog(0x17202e, 34, 60);
    this.camera = new PerspectiveCamera(45, 1, 0.5, 120);
    this.camera.position.set(0, 18, 20);
    this.cam = { x: 0, z: 0, shake: 0, mode: 'orbit', orbit: 0 };
    this.tmpV = new Vector3();

    const hemi = new HemisphereLight(0xfff4e0, 0x4a4438, 1.6);
    this.scene.add(hemi);
    const sun = this.sun = new DirectionalLight(0xffffff, 1.7);
    sun.position.set(-8, 20, 10);
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera;
    sc.left = -15; sc.right = 15; sc.top = 15; sc.bottom = -15; sc.near = 1; sc.far = 50;
    sun.shadow.bias = -0.0015;
    this.scene.add(sun, sun.target);

    this.players = [];      // slot → {m: Marine, blob, ring, label, x, z, rot}
    this.items = new Map(); // id → {mesh, tier, born}
    this.dying = [];
    this.parts = [];
    this.baseVis = [];
    this.buildWorld();

    // 그래픽: 폰은 중간, PC는 높음에서 시작해 느리면 낮춘다
    this.q = isTouch ? 1 : 2;
    this.fps = { n: 0, t: 0, cool: 0 };
    this.setQuality(this.q);
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  setQuality(q) {
    this.q = q;
    const dpr = window.devicePixelRatio || 1;
    this.renderer.setPixelRatio(q === 2 ? Math.min(dpr, 2) : q === 1 ? Math.min(dpr, 1.5) : Math.min(dpr, 1));
    const sh = q === 2;
    if (this.renderer.shadowMap.enabled !== sh) {
      this.renderer.shadowMap.enabled = sh;
      this.sun.castShadow = sh;
      this.scene.traverse(o => { if (o.material && !Array.isArray(o.material)) o.material.needsUpdate = true });
    }
    olMat.visible = q > 0;
    for (const p of this.players) if (p) p.blob.visible = !sh;
    this.resize();
  }
  get qualityName() { return QUALITY[this.q] }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.portrait = w / h < 0.85;
    this.camera.fov = this.portrait ? 50 : 42;
    this.camera.updateProjectionMatrix();
    OLW.value = this.portrait ? 0.016 : 0.012;
  }

  // ---------- 생활관 ----------
  buildWorld() {
    const S = this.scene;
    const W = ARENA + 0.3;
    // 바닥 (연두색 리놀륨 타일)
    const floorT = canvasTex(128, 128, (g) => {
      g.fillStyle = '#7f9a6e'; g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; g.fillRect(Math.random() * 128, Math.random() * 128, 6 + Math.random() * 20, 2) }
      g.strokeStyle = 'rgba(40,55,35,.35)'; g.lineWidth = 2; g.strokeRect(1, 1, 126, 126);
    }, { repeat: [ARENA, ARENA] });
    const floor = new Mesh(new PlaneGeometry(W * 2, W * 2), toon(0xffffff, { map: floorT }));
    floor.rotation.x = -PI / 2; floor.receiveShadow = true;
    S.add(floor);
    const outside = new Mesh(new PlaneGeometry(90, 90), new MeshBasicMaterial({ color: 0x10161f }));
    outside.rotation.x = -PI / 2; outside.position.y = -0.02;
    S.add(outside);

    // 벽: 뒤쪽은 높게(창문·장식), 옆은 중간, 앞은 낮게(카메라를 가리지 않게)
    const wallM = toon(0xe9e1c9), lowM = toon(0x4f6b45), trimM = toon(0x3b4a33);
    const wall = (w, h, d, x, z) => {
      S.add(M(box(w, h, d, 0.04), wallM, { p: [x, h / 2, z], recv: true }));
      S.add(M(box(w + 0.02, Math.min(h, 0.9), d + 0.02, 0.04), lowM, { p: [x, Math.min(h, 0.9) / 2, z] }));
    };
    wall(W * 2 + 1.2, 3.4, 0.6, 0, -W - 0.3);
    wall(0.6, 1.5, W * 2 + 1.2, -W - 0.3, 0);
    wall(0.6, 1.5, W * 2 + 1.2, W + 0.3, 0);
    S.add(M(box(W * 2 + 1.2, 0.45, 0.6, 0.04), trimM, { p: [0, 0.22, W + 0.3] }));
    // 창문 (밖은 눈 오는 밤)
    const winT = canvasTex(128, 96, (g) => {
      const gr = g.createLinearGradient(0, 0, 0, 96); gr.addColorStop(0, '#0d1838'); gr.addColorStop(1, '#2a3f72');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 96);
      g.fillStyle = '#fff';
      for (let i = 0; i < 40; i++) { g.globalAlpha = 0.4 + Math.random() * 0.6; g.beginPath(); g.arc(Math.random() * 128, Math.random() * 96, 0.8 + Math.random() * 1.6, 0, 7); g.fill() }
      g.globalAlpha = 1; g.fillStyle = '#e8eef8'; g.fillRect(0, 84, 128, 12);
      g.strokeStyle = '#d8d2bd'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 90); g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 96); g.stroke();
    });
    const winM = new MeshBasicMaterial({ map: winT });
    for (const x of [-8, 8]) {
      const w = new Mesh(new PlaneGeometry(3.2, 2.1), winM);
      w.position.set(x, 2.05, -W + 0.01); S.add(w);
    }
    // 필승 · 메리 크리스마스
    const signT = canvasTex(256, 96, (g) => {
      g.fillStyle = '#b3121e'; g.fillRect(0, 0, 256, 96);
      g.strokeStyle = '#ffd23f'; g.lineWidth = 6; g.strokeRect(5, 5, 246, 86);
      g.fillStyle = '#ffd23f'; g.textAlign = 'center'; g.textBaseline = 'middle';
      fitText(g, '필 승', 70, 220); g.fillText('필 승', 128, 52);
    });
    const sign = new Mesh(new PlaneGeometry(2.6, 0.98), new MeshBasicMaterial({ map: signT }));
    sign.position.set(0, 2.55, -W + 0.02); S.add(sign);
    const xmasT = canvasTex(512, 64, (g) => {
      g.fillStyle = '#1f6b3a'; g.fillRect(0, 0, 512, 64);
      g.fillStyle = '#fff6d8'; g.textAlign = 'center'; g.textBaseline = 'middle';
      fitText(g, '메리 크리스마스 · 맛다시는 관물대에', 40, 480); g.fillText('메리 크리스마스 · 맛다시는 관물대에', 256, 34);
    });
    const xmas = new Mesh(new PlaneGeometry(6.4, 0.8), new MeshBasicMaterial({ map: xmasT }));
    xmas.position.set(0, 1.45, -W + 0.02); S.add(xmas);
    // 전구 줄
    const bulbCols = [0xff4040, 0xffd040, 0x40c0ff, 0x60ff80];
    this.bulbs = [];
    for (let i = 0; i <= 32; i++) {
      const x = -W + i * (W * 2 / 32), y = 3.25 - Math.sin((i % 8) / 8 * PI) * 0.35;
      const b = new Mesh(sph(0.07, 8, 6), glow(bulbCols[i % 4], 1.6));
      b.position.set(x, y, -W + 0.08); S.add(b); this.bulbs.push(b);
    }

    // 보급창고: 가운데 상자 더미 + 작은 트리
    const crateT = canvasTex(128, 128, (g) => {
      g.fillStyle = '#a8784a'; g.fillRect(0, 0, 128, 128);
      g.strokeStyle = '#6e4a28'; g.lineWidth = 8; g.strokeRect(4, 4, 120, 120);
      g.beginPath(); g.moveTo(8, 8); g.lineTo(120, 120); g.stroke();
      g.fillStyle = 'rgba(40,30,20,.75)'; g.textAlign = 'center'; g.textBaseline = 'middle';
      fitText(g, '보급', 44, 100); g.fillText('보급', 64, 66);
    });
    const crateM = toon(0xffffff, { map: crateT });
    const dep = new Group();
    for (const [x, z, y, s, r] of [[-0.42, -0.3, 0, 0.82, 0.2], [0.45, -0.2, 0, 0.78, -0.15], [0, 0.45, 0, 0.8, 0.4], [0.05, -0.05, 0.8, 0.74, 0.1]])
      dep.add(M(box(s, s, s, 0.04), crateM, { p: [x, y + s / 2, z], r: [0, r, 0] }, true));
    const tree = J(0.05, 1.54, -0.05); dep.add(tree);
    const treeM = toon(0x1f7a3d);
    for (const [y, r, h] of [[0.25, 0.42, 0.55], [0.6, 0.33, 0.48], [0.9, 0.22, 0.4]]) {
      const c = new Mesh(geo(`cone${r}`, () => new ConeGeometry(r, h, 10)), treeM);
      c.position.y = y; c.castShadow = true; tree.add(c);
    }
    tree.add(M(sph(0.07, 8, 6), glow(0xffd84a, 2.2), { p: [0, 1.15, 0] }));
    const orn = [0xe2453c, 0x3a7be0, 0xf0b429];
    for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 0.15 + (i % 3) * 0.3, r = 0.36 - (i % 3) * 0.1; tree.add(M(sph(0.045, 8, 6), toon(orn[i % 3]), { p: [Math.sin(a) * r, y, Math.cos(a) * r], cast: false })) }
    S.add(dep);
    // 보급 구역 표시 (노랑·검정 줄무늬 고리)
    const hazT = canvasTex(256, 16, (g) => {
      for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#1d1d1d' : '#f0c020'; g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 16, 0); g.lineTo(i * 16 + 8, 16); g.lineTo(i * 16 - 8, 16); g.fill() }
    }, { repeat: [6, 1] });
    const haz = new Mesh(new RingGeometry(DEPOT_R + 0.05, DEPOT_R + 0.3, 64, 1), new MeshBasicMaterial({ map: hazT, transparent: true, opacity: 0.85 }));
    haz.rotation.x = -PI / 2; haz.position.y = 0.012; S.add(haz);
    const depFloor = new Mesh(new CircleGeometry(DEPOT_R + 0.05, 48), new MeshBasicMaterial({ color: 0x5e6f50, transparent: true, opacity: 0.55 }));
    depFloor.rotation.x = -PI / 2; depFloor.position.y = 0.008; S.add(depFloor);

    // 관물대 4개
    for (let i = 0; i < 4; i++) this.baseVis.push(this.buildBase(i));
    this.blobT = shadowTex();
    this.glowT = glowTex();
  }

  buildBase(i) {
    const S = this.scene;
    const [bx, bz] = BASES[i], col = new Color(COLORS[i]);
    const g = new Group(); g.position.set(bx, 0, bz); S.add(g);
    const mat = new Mesh(new CircleGeometry(BASE_R, 48), new MeshBasicMaterial({ color: col, transparent: true, opacity: 0.22, depthWrite: false }));
    mat.rotation.x = -PI / 2; mat.position.y = 0.01; g.add(mat);
    const ring = new Mesh(new RingGeometry(BASE_R - 0.14, BASE_R, 64), new MeshBasicMaterial({ color: col }));
    ring.rotation.x = -PI / 2; ring.position.y = 0.014; g.add(ring);
    // 관물대는 구석 쪽, 가운데를 바라본다
    const d = Math.hypot(bx, bz), dx = bx / d, dz = bz / d;
    const locker = new Group();
    locker.position.set(dx * 2.75, 0, dz * 2.75);
    locker.rotation.y = Math.atan2(-dx, -dz);
    g.add(locker);
    const lm = toon(0x6b6f45), dark = toon(0x3f4228);
    locker.add(M(box(2.3, 2.1, 0.6, 0.05), lm, { p: [0, 1.05, 0], recv: true }, true));
    for (const x of [-0.58, 0, 0.58]) locker.add(M(box(0.03, 1.9, 0.02, 0.005), dark, { p: [x, 1.05, 0.305], cast: false }));
    for (const x of [-0.29, 0.29, 0.87, -0.87]) locker.add(M(box(0.05, 0.16, 0.04, 0.01), toon(0xc9c3a6), { p: [x * 0.97, 1.1, 0.32], cast: false }));
    locker.add(M(box(2.32, 0.16, 0.62, 0.03), toon(col.getHex()), { p: [0, 2.12, 0] }));
    // 맛다시 더미 (인스턴스)
    const pile = new Group();
    pile.position.set(dx * 1.45, 0, dz * 1.45);
    pile.rotation.y = locker.rotation.y;
    g.add(pile);
    const inst = [0, 1, 2].map(t => { const m = new InstancedMesh(canGeo(), canMats()[t], 60); m.count = 0; m.castShadow = true; pile.add(m); return m });
    // 잠금 벽
    const wallM = new MeshBasicMaterial({ color: col, transparent: true, opacity: 0.3, side: DoubleSide, depthWrite: false });
    const lockWall = new Mesh(new CylinderGeometry(BASE_R, BASE_R, 1.8, 48, 1, true), wallM);
    lockWall.position.y = 0.9; lockWall.visible = false; g.add(lockWall);
    const padT = canvasTex(64, 64, (c) => {
      c.lineWidth = 7; c.strokeStyle = '#2b2b2b'; c.beginPath(); c.arc(32, 26, 13, PI, 0); c.stroke();
      c.fillStyle = '#ffcd00'; c.strokeStyle = '#2b2b2b'; c.lineWidth = 4; c.fillRect(13, 26, 38, 30); c.strokeRect(13, 26, 38, 30);
      c.fillStyle = '#2b2b2b'; c.beginPath(); c.arc(32, 39, 5, 0, 7); c.fill(); c.fillRect(30, 40, 4, 9);
    });
    const pad = new Sprite(new SpriteMaterial({ map: padT, depthTest: false }));
    pad.scale.setScalar(0.9); pad.position.set(dx * 2.75, 2.9, dz * 2.75); pad.visible = false; pad.renderOrder = 10; g.add(pad);
    const label = this.mkLabel('base');
    return { g, inst, lockWall, pad, label, lockerPos: new Vector3(bx + dx * 2.75, 2.5, bz + dz * 2.75), key: '' };
  }

  mkLabel(cls) {
    const el = document.createElement('div');
    el.className = 'lbl ' + cls;
    this.labelsEl.appendChild(el);
    return el;
  }

  // ---------- 판 시작: 해병 만들기 ----------
  setPlayers(members, mySlot) {
    for (const p of this.players) if (p) { this.scene.remove(p.root); p.label.remove() }
    this.players = [];
    this.mySlot = mySlot;
    for (const m of members) {
      const [slot, nick, human, hgc] = m;
      const mar = new Marine({ color: COLORS[slot], hgc: !!hgc });
      const root = new Group(); root.add(mar.root);
      const blob = new Mesh(geo('blob', () => new PlaneGeometry(1.1, 1.1)), new MeshBasicMaterial({ map: this.blobT, transparent: true, depthWrite: false }));
      blob.rotation.x = -PI / 2; blob.position.y = 0.02; blob.visible = this.q < 2;
      root.add(blob);
      const ring = new Mesh(geo('pring', () => new RingGeometry(0.5, 0.62, 32)), new MeshBasicMaterial({ color: COLORS[slot], transparent: true, opacity: slot === mySlot ? 0.95 : 0.55, depthWrite: false }));
      ring.rotation.x = -PI / 2; ring.position.y = 0.025; root.add(ring);
      if (mar.root.children) mar.root.traverse(o => { if (o.isMesh && !o.userData.ol) o.castShadow = true });
      this.scene.add(root);
      const label = this.mkLabel(slot === mySlot ? 'me' : '');
      label.style.setProperty('--c', COLORS[slot]);
      const p = { slot, root, m: mar, blob, ring, label, x: 0, z: 0, rot: 0, nick, human, lastX: 0, lastZ: 0, speed: 0, dashFx: 0 };
      this.players[slot] = p;
      this.setNick(slot, nick, human);
    }
  }
  setNick(slot, nick, human) {
    const p = this.players[slot];
    if (!p) return;
    p.nick = nick; p.human = human;
    p.label.innerHTML = '';
    const n = document.createElement('span'); n.className = 'n';
    n.textContent = (slot === this.mySlot ? '나 · ' : '') + nick;
    const bar = document.createElement('i'); bar.className = 'steal';
    p.label.append(n, bar);
    p.stealBar = bar;
  }

  // ---------- 맛다시 ----------
  setItems(list) {
    const seen = new Set();
    for (const [id, tier, x, z] of list) {
      seen.add(id);
      let it = this.items.get(id);
      if (!it) {
        const mesh = makeCan(tier);
        mesh.position.set(x, CAN_H / 2, z);
        mesh.rotation.y = Math.random() * 6;
        mesh.scale.setScalar(0.01);
        this.scene.add(mesh);
        it = { mesh, tier, born: 0, x, z };
        if (tier === 2) {
          const gl = new Sprite(new SpriteMaterial({ map: this.glowT, color: 0xffd040, blending: AdditiveBlending, depthWrite: false, transparent: true }));
          gl.scale.setScalar(1.4); mesh.add(gl); it.glow = gl;
        }
        this.items.set(id, it);
      } else if (it.x !== x || it.z !== z) { it.x = x; it.z = z; it.mesh.position.set(x, CAN_H / 2, z) }
    }
    for (const [id, it] of this.items) if (!seen.has(id)) { this.items.delete(id); this.dying.push({ mesh: it.mesh, t: 0 }) }
  }

  // ---------- 관물대 점수·잠금 ----------
  setBases(bs, tick, scores, nicks) {
    for (let i = 0; i < 4; i++) {
      const b = bs[i], v = this.baseVis[i];
      const key = b[0] + ',' + b[1] + ',' + b[2];
      if (key !== v.key) {
        v.key = key;
        const dummy = new Object3D();
        // 많이 쌓이면 비싼 것부터 보이게: 전설 15·특제 30까지, 나머지 자리를 일반이 채운다 (최대 60개)
        const s2 = Math.min(b[2], 15), s1 = Math.min(b[1], 30), shown = [Math.min(b[0], 60 - s1 - s2), s1, s2];
        let k = 0;
        for (let t = 0; t < 3; t++) {
          const m = v.inst[t];
          for (let j = 0; j < shown[t]; j++, k++) {
            const layer = Math.floor(k / 15), w = k % 15, col = w % 5, row = Math.floor(w / 5);
            dummy.position.set((col - 2) * 0.29 + (layer % 2) * 0.14, CAN_H / 2 + layer * CAN_H, (row - 1) * 0.29 + (layer % 2) * 0.1);
            dummy.rotation.set(0, (j * 1.7) % 6.28, 0);
            dummy.updateMatrix();
            m.setMatrixAt(j, dummy.matrix);
          }
          m.count = shown[t];
          m.instanceMatrix.needsUpdate = true;
        }
      }
      v.lockUntil = b[3];
      v.score = scores[i]; v.nick = nicks[i];
    }
    this.tick = tick;
  }

  // ---------- 효과 ----------
  puff(x, y, z, color = 0xd8d2c0, n = 4, spd = 1.2, size = 0.5, life = 0.45) {
    for (let i = 0; i < n; i++) {
      if (this.parts.length > 80) return;
      const s = new Sprite(new SpriteMaterial({ map: this.glowT, color, transparent: true, depthWrite: false }));
      s.position.set(x + (Math.random() - 0.5) * 0.3, y, z + (Math.random() - 0.5) * 0.3);
      s.scale.setScalar(size);
      this.scene.add(s);
      const a = Math.random() * 6.28;
      this.parts.push({ s, vx: Math.cos(a) * spd, vy: 0.6 + Math.random() * spd, vz: Math.sin(a) * spd, t: 0, life, size });
    }
  }
  hit(x, z, me) {
    this.puff(x, 1.2, z, 0xfff1a0, 10, 3, 0.45, 0.5);
    this.puff(x, 0.3, z, 0xd8d2c0, 6, 1.5, 0.8, 0.6);
    if (me) this.cam.shake = 0.35;
  }
  sparkle(x, z, color = 0xffd84a) { this.puff(x, 0.6, z, color, 8, 1.6, 0.35, 0.7) }

  // 화면 좌표 (DOM 표시용)
  project(x, y, z) {
    const v = this.tmpV.set(x, y, z).project(this.camera);
    return [(v.x * 0.5 + 0.5) * window.innerWidth, (-v.y * 0.5 + 0.5) * window.innerHeight, v.z < 1];
  }

  // ---------- 매 프레임 ----------
  // st = {ps: [{slot,x,z,rot,flags,carry,steal}], follow:{x,z}|null, tick, moods:{slot:'win'|'lose'}}
  frame(dt, t, st) {
    // 해병
    for (const sp of st.ps) {
      const p = this.players[sp.slot];
      if (!p) continue;
      const dx = sp.x - p.lastX, dz = sp.z - p.lastZ;
      const sp2 = Math.hypot(dx, dz) / Math.max(dt, 1e-3);
      p.speed = damp(p.speed, Math.min(sp2, 15), 12, dt);
      p.lastX = sp.x; p.lastZ = sp.z;
      p.root.position.set(sp.x, 0, sp.z);
      p.rot = sp.rot;
      p.root.rotation.y = sp.rot;
      const stun = !!(sp.flags & 1), dash = !!(sp.flags & 2), imm = !!(sp.flags & 4);
      p.m.setCarry(sp.carry);
      p.m.update(dt, t, { speed: p.speed, carry: sp.carry.length, stun, dash, steal: sp.steal > 0, mood: st.moods ? st.moods[sp.slot] : '' });
      // 기절 뒤 무적은 깜빡임
      p.m.root.visible = !(imm && !stun && Math.floor(t * 12) % 2 === 0);
      if (dash) { p.dashFx -= dt; if (p.dashFx <= 0) { p.dashFx = 0.05; this.puff(sp.x, 0.2, sp.z, 0xd8d2c0, 1, 0.6, 0.6, 0.35) } }
      // 이름표
      const [lx, ly, vis] = this.project(sp.x, 2.25, sp.z);
      p.label.style.transform = `translate(${lx | 0}px,${ly | 0}px) translate(-50%,-100%)`;
      p.label.style.display = vis ? '' : 'none';
      p.label.classList.toggle('ai', !!(sp.flags & 8));
      if (p.stealBar) { p.stealBar.style.display = sp.steal > 0 ? '' : 'none'; p.stealBar.style.setProperty('--p', Math.min(1, sp.steal / 75)) }
    }
    // 관물대 라벨·잠금
    for (let i = 0; i < 4; i++) {
      const v = this.baseVis[i];
      const locked = v.lockUntil > (st.tick || 0);
      v.lockWall.visible = locked; v.pad.visible = locked;
      if (locked) { v.lockWall.material.opacity = 0.22 + Math.sin(t * 6) * 0.06; v.pad.position.y = 2.9 + Math.sin(t * 3) * 0.08 }
      const present = !!this.players[i];
      v.label.style.display = present ? '' : 'none';
      if (present) {
        const [lx, ly, vis] = this.project(v.lockerPos.x, v.lockerPos.y + 0.6, v.lockerPos.z);
        v.label.style.transform = `translate(${lx | 0}px,${ly | 0}px) translate(-50%,-100%)`;
        if (!vis) v.label.style.display = 'none';
        const txt = (v.score || 0) + '점';
        if (v.label.textContent !== txt) v.label.textContent = txt;
        v.label.style.setProperty('--c', COLORS[i]);
      }
    }
    // 바닥 맛다시
    for (const it of this.items.values()) {
      it.born += dt;
      const s = Math.min(1, it.born * 5);
      it.mesh.scale.setScalar(s * (it.tier === 2 ? 2.1 : 1.6));
      if (it.tier === 2) { it.mesh.rotation.y += dt * 2; it.mesh.position.y = CAN_H * 1.2 + Math.sin(t * 3 + it.x) * 0.1 }
      else {
        it.mesh.position.y = CAN_H * 0.8;
        if (it.tier === 1) it.mesh.rotation.y += dt * 0.8;
      }
    }
    for (let i = this.dying.length - 1; i >= 0; i--) {
      const d = this.dying[i]; d.t += dt;
      d.mesh.scale.setScalar(Math.max(0.01, 1 - d.t * 6));
      d.mesh.position.y += dt * 2;
      if (d.t > 0.17) { this.scene.remove(d.mesh); this.dying.splice(i, 1) }
    }
    // 입자
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const q = this.parts[i]; q.t += dt;
      const k = q.t / q.life;
      q.s.position.x += q.vx * dt; q.s.position.y += q.vy * dt; q.s.position.z += q.vz * dt;
      q.vy -= 2 * dt;
      q.s.material.opacity = 1 - k;
      q.s.scale.setScalar(q.size * (1 + k));
      if (k >= 1) { this.scene.remove(q.s); q.s.material.dispose(); this.parts.splice(i, 1) }
    }
    // 전구 반짝
    if (this.q > 0) for (let i = 0; i < this.bulbs.length; i++) this.bulbs[i].visible = ((t * 2 + i) | 0) % 3 !== 0;

    // 카메라
    const c = this.cam, cam = this.camera;
    if (st.follow) {
      const lim = this.portrait ? 7.5 : 6;
      c.x = damp(c.x, clamp(st.follow.x, -lim, lim), 6, dt);
      c.z = damp(c.z, clamp(st.follow.z, -lim - 1, lim), 6, dt);
      const h = this.portrait ? 17 : 13.5, back = this.portrait ? 9.5 : 9.5;
      cam.position.set(c.x, h, c.z + back);
      cam.lookAt(c.x, 0, c.z - 0.6);
    } else {
      c.orbit += dt * 0.08;
      const r = this.portrait ? 25 : 20;
      cam.position.set(Math.sin(c.orbit) * r, this.portrait ? 21 : 15, Math.cos(c.orbit) * r);
      cam.lookAt(0, 0, 0);
    }
    if (c.shake > 0) {
      c.shake = Math.max(0, c.shake - dt);
      cam.position.x += (Math.random() - 0.5) * c.shake * 0.8;
      cam.position.y += (Math.random() - 0.5) * c.shake * 0.8;
    }
    this.sun.position.set(cam.position.x - 8, 20, cam.position.z);
    this.sun.target.position.set(cam.position.x, 0, cam.position.z - 10);

    this.renderer.render(this.scene, cam);
    this.autoQuality(dt);
  }

  autoQuality(dt) {
    const f = this.fps;
    if (document.hidden || dt > 0.25) { f.n = 0; f.t = 0; return }
    f.n++; f.t += dt;
    if (f.cool > 0) { f.cool -= dt; f.n = 0; f.t = 0; return }
    if (f.t >= 2.5) {
      const fps = f.n / f.t;
      f.n = 0; f.t = 0;
      this.lastFps = fps;
      if (fps < 40 && this.q > 0) { this.setQuality(this.q - 1); f.cool = 3; if (this.onQuality) this.onQuality(this.qualityName, fps) }
    }
  }
}

export { lerp, lerpAngle };

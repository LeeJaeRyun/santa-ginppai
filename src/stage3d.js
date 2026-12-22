// 산타 몰래 긴빠이 3D 무대 (three.js)
// 게임 규칙·점수는 index.html이 그대로 맡고, 여기서는 매 프레임 상태를 받아 3D로 그리기만 한다.
import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, HemisphereLight, DirectionalLight, PointLight, SpotLight,
  Vector3, Vector2, ACESFilmicToneMapping, SRGBColorSpace, PCFShadowMap, WebGLRenderTarget, HalfFloatType,
  UnsignedByteType, Mesh, ConeGeometry, MeshBasicMaterial, AdditiveBlending, Sprite, SpriteMaterial, RingGeometry,
  DoubleSide, Group
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { buildRoom, MOON, TREE, NEXT, SANTA, WIN, WALLZ } from './room.js';
import { Marine, Santa, poseMarine, giftMesh } from './rig.js';
import { Dots, Burst, Rings, Confetti, PS } from './fx.js';
import { OLW, damp, clamp, rand, glowTex, sparkTex, canvasTex, canvas as mkCanvas, fitText, FONT, toon, lerp } from './lib.js';

const STASH = 168, PILE = 520, PZ = .95, MX0 = -4.05, MX1 = .92;
const mapX = gx => MX0 + (gx - STASH) / (PILE - STASH) * (MX1 - MX0);
const FACE = { idle: 'normal', cidle: 'normal', sneak: 'sneaky', csneak: 'sneaky', run: 'sneaky', crun: 'sneaky', freeze: 'sweat', cfreeze: 'sweat', prone: 'sneaky', cprone: 'sneaky', pfreeze: 'sweat', cpfreeze: 'sweat', shock: 'shock', grab: 'sneaky', salute: 'normal', cheer: 'happy', sad: 'sad', flex: 'normal' };

function markTex(ch, bg, fg) {
  return canvasTex(96, 112, (g) => {
    g.fillStyle = '#15110c'; g.beginPath(); g.roundRect(6, 6, 84, 84, 20); g.fill();
    g.beginPath(); g.moveTo(36, 86); g.lineTo(48, 108); g.lineTo(60, 86); g.fill();
    g.fillStyle = bg; g.beginPath(); g.roundRect(12, 12, 72, 72, 15); g.fill();
    g.beginPath(); g.moveTo(40, 82); g.lineTo(48, 98); g.lineTo(56, 82); g.fill();
    g.fillStyle = fg; g.font = `400 64px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 48, 52);
  });
}
function zTex() {
  return canvasTex(64, 64, (g) => {
    g.fillStyle = '#dce6ff'; g.font = `400 54px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Z', 32, 34);
  });
}

export async function create(o) {
  try { await Promise.race([document.fonts.load(`64px 'Do Hyeon'`), new Promise(r => setTimeout(r, 1500))]) } catch (e) { }
  const cv = o.canvas;
  let renderer;
  try { renderer = new WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance', stencil: false }) }
  catch (e) { return null }
  if (!renderer.capabilities.isWebGL2) { renderer.dispose(); return null }
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const hf = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const mobile = matchMedia('(pointer: coarse)').matches;
  let q = clamp(o.q ?? (mobile ? 1 : 2), 0, 2);

  // ---------- 장면 ----------
  const scene = new Scene();
  scene.background = new Color(0x0a0d18);
  scene.fog = new Fog(0x0a0d18, 16, 30);
  const cam = new PerspectiveCamera(34, 16 / 9, .1, 60);
  cam.position.set(0, 3.15, 10.95);

  const hemi = new HemisphereLight(0x6070b0, 0x2a1a10, 1.05);
  const HEMI = hemi.color.clone(), RED = new Color(0xc04040);
  const moon = new DirectionalLight(0xa9c2ff, 3.4);
  const wc = new Vector3((WIN.x0 + WIN.x1) / 2, (WIN.y0 + WIN.y1) / 2, WALLZ);
  moon.position.copy(wc).addScaledVector(MOON, -10);
  moon.target.position.copy(wc).addScaledVector(MOON, 4);
  moon.castShadow = true;
  Object.assign(moon.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
  moon.shadow.bias = -.0004; moon.shadow.normalBias = .025; moon.shadow.radius = 3;
  const fill = new DirectionalLight(0xffe4cc, .6); fill.position.set(1.5, 6, 12);
  const treeL = new PointLight(0xffa860, 6, 7, 2); treeL.position.set(TREE.x - .3, 1.8, TREE.z + 1.0);
  const spot = new SpotLight(0xff3030, 0, 16, .3, .55, 1.1);
  scene.add(hemi, moon, moon.target, fill, treeL, spot, spot.target);

  const room = buildRoom(scene, o.gifts);
  const candle = new PointLight(0xffb060, 1.1, 3, 2); candle.position.copy(room.flameW).add(new Vector3(0, .12, 0)); scene.add(candle);

  // ---------- 효과 ----------
  const GLOW = glowTex(), SPARK = sparkTex();
  const NB = room.bulbs.length;
  const bulbDots = new Dots(NB + 4, GLOW); scene.add(bulbDots.mesh);
  const snow = new Dots(170, GLOW); scene.add(snow.mesh);
  const flakes = Array.from({ length: 170 }, () => ({ x: rand(WIN.x0 - 1.6, WIN.x1 + 1.6), y: rand(.8, 5), z: rand(-7.8, -3.9), v: rand(.25, .6), s: rand(.03, .075), p: rand(0, 6) }));
  const dust = new Dots(60, GLOW); scene.add(dust.mesh);
  const motes = Array.from({ length: 60 }, () => ({ u: Math.random(), w: Math.random(), k: rand(.1, .95), p: rand(0, 6), s: rand(.025, .05) }));
  const sparks = new Dots(180, SPARK); scene.add(sparks.mesh);
  const burst = new Burst(sparks, 0, 180);
  const zd = new Dots(18, zTex(), false); scene.add(zd.mesh);
  const zs = Array.from({ length: 18 }, (_, i) => ({ t: -i * .5, s: i % 3 }));
  const rings = new Rings(scene);
  const confetti = new Confetti(scene);
  const qm = new Sprite(new SpriteMaterial({ map: markTex('?', '#f2c14e', '#1a1200'), depthTest: false, transparent: true }));
  const em = new Sprite(new SpriteMaterial({ map: markTex('!', '#ff3b3b', '#ffffff'), depthTest: false, transparent: true }));
  for (const s of [qm, em]) { s.scale.set(.5, .58, 1); s.renderOrder = 20; s.visible = false; scene.add(s) }
  // 산타 시선 (빨간 빛기둥)
  const coneG = new ConeGeometry(1, 1, 28, 1, true); coneG.translate(0, -.5, 0);
  const coneM = new MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending, side: DoubleSide });
  coneM.onBeforeCompile = s => {
    s.vertexShader = 'varying float vV;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vV = uv.y;');
    s.fragmentShader = 'varying float vV;\n' + s.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse, opacity * ( .15 + .85 * vV ) );');
  };
  const cone = new Mesh(coneG, coneM); cone.renderOrder = 6; cone.visible = false; scene.add(cone);
  // 다음 선물 표시 고리
  const nring = new Mesh(new RingGeometry(.22, .3, 40).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0xffcd00, transparent: true, opacity: .6, depthWrite: false, blending: AdditiveBlending }));
  nring.position.set(NEXT.x, .03, NEXT.z); nring.renderOrder = 4; scene.add(nring);

  // ---------- 등장인물 ----------
  const santa = new Santa(); santa.root.position.copy(SANTA); santa.root.rotation.y = Math.PI / 2; scene.add(santa.root);
  const BM = new Map();
  async function badgeMat(t, n) {
    const k = t + '-' + n;
    if (BM.has(k)) return BM.get(k);
    let m = null;
    try {
      const im = o.badge && o.badge(t, n);
      if (im) {
        await im.decode();
        const tex = canvasTex(176, 64, (g) => g.drawImage(im, 0, 0, 176, 64));
        m = toon(0xffffff, { map: tex });
      }
    } catch (e) { }
    BM.set(k, m);
    return m;
  }
  let marine = null, mKey = '', pend = '';
  const mPos = new Vector3(mapX(STASH), 0, PZ);
  async function setSkin(K) {
    const k = `${K.tier}-${K.ins}-${K.hgc ? 1 : 0}`;
    if (k === mKey || k === pend) return;
    pend = k;
    const bm = await badgeMat(K.tier, K.ins);
    if (pend !== k) return;
    const m = new Marine(K, bm);
    if (marine) {
      m.root.position.copy(marine.root.position); m.root.rotation.copy(marine.root.rotation);
      Object.assign(m.a, marine.a); scene.remove(marine.root);
      burst.spawn(26, mPos.x, 1.1, PZ, { col: [1, 1, 1], speed: 1.6, l0: .4, l1: .9, s0: .2, s1: .4, grav: -1 });
    }
    marine = m; mKey = k; pend = '';
    scene.add(m.root);
    if (carryMesh) m.hold.add(carryMesh);
  }

  // ---------- 선물 상태 ----------
  let curNext = null, nextMesh = null, nextPop = 1, curCarry = null, carryMesh = null, carryPop = 1;
  const stashM = [], flying = [];
  const tmp = new Vector3(), tmp2 = new Vector3();
  function fly(mesh, from, to, dur, h, end) { mesh.position.copy(from); scene.add(mesh); flying.push({ mesh, from: from.clone(), to: to.clone(), t: 0, dur, h, end, r0: mesh.rotation.y }) }

  // ---------- 화질 ----------
  const rt = new WebGLRenderTarget(4, 4, { type: hf ? HalfFloatType : UnsignedByteType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, cam));
  const bloom = new UnrealBloomPass(new Vector2(256, 256), .7, .42, .96);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  function resize() {
    const w = cv.clientWidth || 960, h = cv.clientHeight || 540;
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  function setQ(n) {
    q = clamp(n, 0, 2);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, [1, 1.5, 2][q]));
    bloom.enabled = q > 0 && hf;
    const sm = [512, 1024, 2048][q];
    if (moon.shadow.mapSize.x !== sm) { moon.shadow.mapSize.set(sm, sm); if (moon.shadow.map) { moon.shadow.map.dispose(); moon.shadow.map = null } }
    resize();
  }
  setQ(q);
  const ro = new ResizeObserver(resize); ro.observe(cv);
  let lost = false;
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; o.onFail && o.onFail('lost') });

  // ---------- 카메라 ----------
  const cP = cam.position.clone(), cT = new Vector3(0, 1.35, -.7), dP = new Vector3(), dT = new Vector3();
  let fov = 34, shake = 0;

  // ---------- 상태 추적 ----------
  let t = 0, wasRun = false, lvStart = 0, mode = 'menu', modeT = 0, phase = 0, prevSa = 'away', prevNoise = 0, ringT = 0, watchK = 0;
  let perfWin = 0, slowN = 0, dash = 0;

  function frame(v, dtIn) {
    if (lost) return;
    const dt = Math.min(dtIn, .05); t += dt; modeT += dt;
    setSkin(v.K);
    // 모드 전환
    if (!v.game) mode = 'menu';
    else if (v.run && !wasRun) { mode = 'play'; modeT = 0; lvStart = v.lv }
    else if (!v.run && wasRun) {
      mode = v.lv > lvStart ? 'promo' : 'fail'; modeT = 0;
      if (mode === 'promo') {
        confetti.spawn(mPos.x, 1.6, PZ, 110);
        burst.spawn(40, mPos.x, 1.4, PZ, { cols: [[1, .85, .3], [1, 1, 1], [1, .4, .4]], speed: 3, l0: .6, l1: 1.4, s0: .12, s1: .3, grav: 1.5 });
      }
    }
    wasRun = v.run;
    // 판이 새로 시작하면 관물대 비우기
    if (v.stash.length < stashM.length) { for (const m of stashM) scene.remove(m); stashM.length = 0 }

    // ---------- 해병 ----------
    const tx = mapX(v.x), dx = tx - mPos.x;
    if (Math.abs(dx) > .5) { dash = .35; burst.spawn(10, mPos.x, .3, PZ, { col: [.7, .7, .8], speed: 1, s0: .15, s1: .3, grav: -.5, l0: .3, l1: .6 }) }
    if (dash > 0) { dash -= dt; mPos.x = damp(mPos.x, tx, 14, dt) } else mPos.x = tx;
    const grabbing = mode === 'play' && v.moving && !v.carry && v.x >= PILE - .5 && v.grab > 0;
    if (mode === 'play' && v.moving && !grabbing) phase += Math.abs(dx) / (v.running ? .55 : .4) * Math.PI;
    let pk;
    if (mode === 'menu') pk = 'idle';
    else if (mode === 'promo') pk = modeT < 1.6 ? 'cheer' : (v.K.hgc ? 'flex' : 'salute');
    else if (mode === 'fail') pk = 'sad';
    else if (v.hold > 0) pk = 'shock';
    else if (grabbing) pk = 'grab';
    else if (v.moving) pk = (v.carry ? 'c' : '') + (v.running ? 'run' : 'sneak');
    // 판 도중 멈추면 엎드린다. 산타가 보고 있으면 얼굴을 묻고 떤다
    else if (v.sa === 'watch') pk = v.carry ? 'cpfreeze' : 'pfreeze';
    else pk = v.carry ? 'cprone' : 'prone';
    const frozen = pk === 'freeze' || pk === 'cfreeze' || pk === 'pfreeze' || pk === 'cpfreeze';
    let yaw;
    if (mode !== 'play') yaw = mode === 'menu' ? .45 + Math.sin(t * .4) * .2 : .1;
    else if (v.hold > 0) yaw = Math.PI / 2 - .3;
    else if (pk === 'freeze' || pk === 'cfreeze') yaw = v.carry ? -.75 : .75;
    else yaw = v.carry ? -Math.PI / 2 + .38 : Math.PI / 2 - .38;
    if (marine) {
      const m = marine;
      m.root.position.set(mPos.x, 0, PZ);
      m.root.rotation.y = damp(m.root.rotation.y, yaw, frozen ? 20 : 11, dt);
      m.face(FACE[pk] || 'normal');
      m.apply(poseMarine(pk, phase, t, v.grab / .6), dt, pk === 'shock' || frozen ? 22 : 12);
      if (frozen) m.body.position.x = Math.sin(t * 60) * .006;
      else m.body.position.x = 0;
      m.tick(dt, t);
    }

    // ---------- 선물 ----------
    if (v.next !== curNext) {
      if (nextMesh) scene.remove(nextMesh);
      curNext = v.next; nextMesh = giftMesh(curNext, .32); scene.add(nextMesh); nextPop = 0;
    }
    nextPop = Math.min(1, nextPop + dt * 3);
    if (nextMesh) {
      const e = nextPop < 1 ? 1 + Math.sin(nextPop * Math.PI) * .35 * (1 - nextPop) - (1 - nextPop) * .6 : 1;
      nextMesh.scale.setScalar(Math.max(.01, e));
      nextMesh.position.set(NEXT.x, .05 + Math.sin(t * 3) * .04, NEXT.z);
      nextMesh.rotation.y = Math.sin(t * .8) * .5 - .3;
    }
    nring.material.opacity = .35 + Math.sin(t * 4) * .2;
    const vip = curNext && curNext.v >= 100;
    nring.scale.setScalar(1 + Math.sin(t * 4) * .06 + (vip ? .25 : 0));
    if (vip && Math.random() < dt * 6) burst.spawn(1, NEXT.x + rand(-.25, .25), rand(.2, .6), NEXT.z + rand(-.2, .2), { col: [1, .85, .3], speed: .3, grav: -.4, l0: .5, l1: 1 });
    if (v.carry !== curCarry) {
      const had = curCarry, hadMesh = carryMesh;
      if (had && hadMesh) {
        hadMesh.getWorldPosition(tmp); hadMesh.removeFromParent();
        hadMesh.scale.setScalar(1);
        if (v.stash.length > stashM.length) {
          const i = stashM.length, small = giftMesh(had, .27);
          stashM.push(small);
          room.slot(i, tmp2);
          small.visible = false; scene.add(small); small.position.copy(tmp2); small.rotation.y = room.locker.rotation.y + rand(-.15, .15);
          hadMesh.rotation.y = room.locker.rotation.y;
          fly(hadMesh, tmp, tmp2, .38, .9, () => { small.visible = true; burst.spawn(18, tmp2.x, tmp2.y + .2, tmp2.z, { cols: [[1, .85, .3], [1, 1, .8]], speed: 2.4, s0: .08, s1: .2 }); lockerKick = 1 });
        } else {
          // 압수: 산타 쪽 더미로 날아간다
          fly(hadMesh, tmp, tmp2.set(TREE.x + rand(-.4, .4), .2, TREE.z + .9), .7, 1.6, null);
        }
      }
      curCarry = v.carry; carryMesh = null;
      if (curCarry) {
        carryMesh = giftMesh(curCarry, .3); carryPop = 0;
        carryMesh.position.set(0, -.12, 0);
        if (marine) marine.hold.add(carryMesh);
        burst.spawn(14, NEXT.x, .5, NEXT.z, { cols: [[1, .9, .4], [1, 1, 1]], speed: 2, s0: .07, s1: .18 });
      }
    }
    // 실행 중에 3D가 늦게 켜졌으면 관물대를 바로 채운다
    while (stashM.length < v.stash.length - (flying.length ? 1 : 0) && stashM.length < v.stash.length) {
      const i = stashM.length, sm = giftMesh(v.stash[i], .27); room.slot(i, tmp2); sm.position.copy(tmp2); sm.rotation.y = room.locker.rotation.y; scene.add(sm); stashM.push(sm);
    }
    if (carryMesh) { carryPop = Math.min(1, carryPop + dt * 5); carryMesh.scale.setScalar(.4 + .6 * carryPop + Math.sin(carryPop * Math.PI) * .2) }
    for (const f of flying) {
      f.t += dt; const k = Math.min(1, f.t / f.dur), e = k * k * (3 - 2 * k);
      f.mesh.position.lerpVectors(f.from, f.to, e); f.mesh.position.y += Math.sin(k * Math.PI) * f.h;
      f.mesh.rotation.y = f.r0 + k * Math.PI * 2; f.mesh.rotation.z = Math.sin(k * Math.PI) * .6;
      if (!f.end) f.mesh.scale.setScalar(1 - k * .7);
      if (k >= 1) { scene.remove(f.mesh); f.done = 1; f.end && f.end() }
    }
    for (let i = flying.length - 1; i >= 0; i--) if (flying[i].done) flying.splice(i, 1);
    // 관물대 문 들썩
    lockerKick = Math.max(0, lockerKick - dt * 2.5);
    for (const d of room.doors) d.rotation.y = d.userData.s * (1.9 - Math.sin(lockerKick * Math.PI * 3) * lockerKick * .35);
    room.locker.scale.y = 1 + Math.sin(lockerKick * Math.PI * 4) * lockerKick * .03;

    // ---------- 산타 ----------
    let sst = v.sa;
    if (mode === 'menu') sst = 'menu';
    else if (mode === 'fail') sst = modeT < 3 ? 'laugh' : 'away';
    else if (mode === 'promo') sst = 'away';
    santa.update(dt, sst, mPos.x, PZ, t);
    santa.head.getWorldPosition(tmp);
    const top = tmp.y + .78;
    qm.visible = mode === 'play' && v.sa === 'warn';
    em.visible = mode === 'play' && (v.sa === 'caught' || (v.sa === 'watch' && v.moving && v.hold <= 0));
    for (const s of [qm, em]) { s.position.set(tmp.x - .1, top + Math.abs(Math.sin(t * 9)) * .08, tmp.z); const k = 1 + Math.sin(t * 18) * .04; s.scale.set(.5 * k, .58 * k, 1) }
    // 노려보기
    const watching = mode === 'play' && (v.sa === 'watch' || v.sa === 'caught');
    watchK = damp(watchK, watching ? 1 : 0, watching ? 10 : 5, dt);
    cone.visible = watchK > .02;
    if (cone.visible) {
      tmp.y += .26;
      tmp2.set(mPos.x, .9, PZ);
      const d = tmp2.clone().sub(tmp), L = d.length();
      cone.position.copy(tmp); cone.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), d.normalize());
      cone.scale.set(.75 + L * .05, L * 1.05, .75 + L * .05);
      coneM.opacity = watchK * (v.sa === 'caught' ? .34 : .2) * (1 + Math.sin(t * 20) * .1);
    }
    spot.position.copy(tmp); spot.target.position.set(mPos.x, .8, PZ);
    spot.intensity = watchK * (v.sa === 'caught' ? 90 : 45);
    hemi.color.copy(HEMI).lerp(RED, watchK * (v.sa === 'caught' ? .55 : .3));
    if (v.sa !== prevSa) {
      if (v.sa === 'caught' && mode === 'play') { shake = .5; burst.spawn(24, mPos.x, 1.6, PZ, { col: [1, .3, .3], speed: 2.5, s0: .1, s1: .25 }) }
      if (v.sa === 'warn' && mode === 'play' && prevNoise > 90) rings.spawn(mPos.x, PZ, 3.2, [1, .15, .1], 1);
      prevSa = v.sa;
    }
    prevNoise = v.noise;
    // 소음 파문
    if (mode === 'play' && v.moving && v.hold <= 0 && !grabbing) {
      ringT -= dt;
      if (ringT <= 0) { ringT = v.running ? .2 : .5; const k = v.noise / 100; if (k > .1) rings.spawn(mPos.x, PZ, .45 + k * 1.4, [1, 1 - .85 * k, .25 * (1 - k)], .75) }
      if (v.running && Math.random() < dt * 8) burst.spawn(1, mPos.x, .08, PZ + rand(-.15, .15), { col: [.6, .55, .5], speed: .5, s0: .12, s1: .22, grav: -.3, l0: .3, l1: .6 });
    } else ringT = 0;
    rings.update(dt);

    // ---------- 방 ----------
    for (const s of room.sleepers) {
      const b = Math.sin(t * 1.25 + s.ph);
      s.bl.scale.set(1 + b * .06, 1, 1.25 + b * .03); s.hd.rotation.z = -.15 + b * .03;
    }
    zs.forEach((z, i) => {
      z.t += dt; if (z.t > 3) z.t -= 3.6;
      const sl = room.sleepers[i % 3], k = z.t / 3;
      if (z.t < 0) { zd.hide(i); return }
      sl.g.getWorldPosition(tmp);
      zd.set(i, tmp.x + .1 + k * .35 + Math.sin(k * 6 + i) * .05, tmp.y + .45 + k * .9, tmp.z + .1, .85, .9, 1, k < .2 ? k * 5 : 1 - (k - .2) / .8, .12 + k * .16);
    });
    zd.commit();
    room.star.rotation.y = t * .8;
    room.banner.rotation.z = Math.sin(t * .7) * .01;
    room.flame.scale.set(1 + Math.sin(t * 23) * .08, 1 + Math.sin(t * 17) * .18, 1);
    candle.intensity = 1.1 + Math.sin(t * 19) * .15 + Math.sin(t * 7.3) * .12;
    treeL.intensity = 6 + Math.sin(t * 2.4) * .8;
    // 시계 (23:00 → 06:00)
    const mins = v.clock ?? (23 * 60 + (t * 2) % 420);
    room.mh.rotation.z = -(mins % 60) / 60 * Math.PI * 2; room.hh.rotation.z = -((mins / 60) % 12) / 12 * Math.PI * 2;
    // 전구 깜빡임
    const bm = room.bulbMesh, L = room.LCOL, C = new Color();
    for (let i = 0; i < NB; i++) {
      const wall = i < room.wallBulbs;
      const on = wall ? Math.sin(t * 3 + i * 1.7) > -.3 : Math.sin(t * 4 - i * .55) > -.2;
      const c = L[i % 5];
      C.copy(c).multiplyScalar(on ? 3 : .12); bm.setColorAt(i, C);
      const p = room.bulbs[i];
      if (on) bulbDots.set(i, p.x, p.y, p.z + .02, c.r * .55, c.g * .55, c.b * .55, 1, wall ? .62 : .42); else bulbDots.hide(i);
    }
    bm.instanceColor.needsUpdate = true;
    room.star.getWorldPosition(tmp); const sp = 1.6 + Math.sin(t * 3) * .25;
    bulbDots.set(NB, tmp.x, tmp.y, tmp.z + .05, 1, .8, .35, 1, sp);
    bulbDots.set(NB + 1, room.flameW.x, room.flameW.y + .03, room.flameW.z, 1, .65, .25, 1, .7 + Math.sin(t * 19) * .05);
    bulbDots.hide(NB + 2);
    bulbDots.set(NB + 3, NEXT.x, .25, NEXT.z, 1, .8, .3, .35 + Math.sin(t * 4) * .1, vip ? 1.4 : .9);
    bulbDots.commit();
    // 눈 · 먼지
    flakes.forEach((f, i) => {
      f.y -= f.v * dt; if (f.y < .5) { f.y = 5; f.x = rand(WIN.x0 - 1.6, WIN.x1 + 1.6) }
      snow.set(i, f.x + Math.sin(t * .8 + f.p) * .15, f.y, f.z, .8, .85, .95, .9, f.s);
    });
    snow.commit();
    const B = room.beamBox;
    motes.forEach((m, i) => {
      const k = (m.k + Math.sin(t * .05 + m.p) * .05 + 1) % 1, u = (m.u + Math.sin(t * .13 + m.p) * .04 + 1) % 1, w = (m.w + Math.cos(t * .11 + m.p) * .04 + 1) % 1;
      tmp.lerpVectors(B.top[0], B.top[1], u).lerp(tmp2.lerpVectors(B.top[3], B.top[2], u), w);
      const bt = new Vector3().lerpVectors(B.bot[0], B.bot[1], u).lerp(new Vector3().lerpVectors(B.bot[3], B.bot[2], u), w);
      tmp.lerp(bt, k);
      const a = (.4 + .6 * Math.sin(t * 1.5 + m.p * 3) ** 2) * .5;
      dust.set(i, tmp.x, tmp.y, tmp.z, .7, .8, 1, a, m.s);
    });
    dust.commit();
    burst.update(dt); sparks.commit();
    confetti.update(dt);

    // ---------- 카메라 ----------
    let k = 2.4;
    if (mode === 'menu') {
      const a = Math.sin(t * .11) * .3;
      dP.set(Math.sin(a) * 10.8, 3.4 + Math.sin(t * .17) * .2, -.6 + Math.cos(a) * 10.8); dT.set(Math.sin(a) * 1.5, 1.3, -.8); fov = damp(fov, 34, 2, dt);
    } else if (mode === 'promo' && modeT < 3.2) {
      dP.set(mPos.x + 1.0, 1.75, PZ + 5.6); dT.set(mPos.x + 1.05, 1.15, PZ); fov = damp(fov, 32, 3, dt); k = 3.2;
    } else if (mode === 'play' && v.hold > 0) {
      // 걸린 순간: 해병과 산타가 한 화면에 들어오게 당겨 잡는다
      const sx = SANTA.x - .15, span = sx - mPos.x + 2.6, d = clamp(span / .98, 4.8, 10.6), cx = (mPos.x + sx) / 2;
      dP.set(cx + .25, 1.8 + d * .11, .3 + d); dT.set(cx, 1.22, .3); fov = damp(fov, 31, 5, dt); k = 4;
    } else {
      const cx = clamp(mPos.x * .07, -.3, .25) + .05;
      dP.set(cx, 3.15 - watchK * .12, 10.95 - watchK * .35); dT.set(cx * .8, 1.32, -.8); fov = damp(fov, 34 - watchK * 1.2, 3, dt);
    }
    cP.x = damp(cP.x, dP.x, k, dt); cP.y = damp(cP.y, dP.y, k, dt); cP.z = damp(cP.z, dP.z, k, dt);
    cT.x = damp(cT.x, dT.x, k, dt); cT.y = damp(cT.y, dT.y, k, dt); cT.z = damp(cT.z, dT.z, k, dt);
    shake = Math.max(0, shake - dt * 1.2);
    cam.position.copy(cP); if (shake > 0) cam.position.add(tmp.set(rand(-1, 1), rand(-1, 1), 0).multiplyScalar(shake * .12));
    cam.lookAt(cT);
    if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix() }
    PS.value = renderer.domElement.height / (2 * Math.tan(cam.fov * Math.PI / 360));
    bloom.strength = .7 + watchK * (v.sa === 'caught' ? .45 : .12);

    composer.render(dt);

    // ---------- 성능 감시: 느리면 화질을 낮추고, 그래도 많이 느리면 2D로 ----------
    const now = performance.now(), raw = now - lastNow; lastNow = now;
    if (!o.fixed && !document.hidden && raw > 0 && raw < 250) {
      perf.push(raw);
      if (perf.length >= 90) {
        perf.sort((a, b) => a - b);
        const med = perf[45]; perf.length = 0; perfWin++;
        if (perfWin > 2) {
          if (med > 30 && q > 0) { if (++slowN >= 2) { setQ(q - 1); slowN = 0; o.onQ && o.onQ(q) } }
          else if (med > 55 && q === 0) { if (++slowN >= 3) o.onFail && o.onFail('slow') }
          else slowN = 0;
        }
      }
    }
  }
  let lastNow = performance.now();
  const perf = [];
  let lockerKick = 0;

  // ---------- 2D 글자를 얹을 화면 좌표 (960x540 기준) ----------
  const pv = new Vector3();
  const toScreen = v3 => { v3.project(cam); return { x: (v3.x + 1) * 480, y: (1 - v3.y) * 270 } };
  function anchor(gx, h = 2) { return toScreen(pv.set(mapX(gx), h, PZ)) }
  function santaHead() { santa.head.getWorldPosition(pv); pv.y += .55; return toScreen(pv) }
  function pileTop() { return toScreen(pv.set(NEXT.x, 1.02, NEXT.z)) }
  function stashTop() { room.slot(0, pv); pv.y = 3.1; return toScreen(pv) }

  // ---------- 계급 카드용 3D 초상 ----------
  async function portrait(K) {
    const bm = await badgeMat(K.tier, K.ins);
    const m = new Marine(K, bm);
    const kind = K.hgc ? 'flex' : 'salute';
    m.apply(poseMarine(kind, 0, 0), 1, 1e4); m.face('normal');
    for (const e of m.eyes) e.scale.y = 1;
    m.root.rotation.y = .38;
    const sc = new Scene();
    sc.add(new HemisphereLight(0xfff4e6, 0x3a3020, 1.6));
    const key = new DirectionalLight(0xfff0dc, 2.6); key.position.set(2.5, 4, 5);
    const rim = new DirectionalLight(0xffd27a, 3.2); rim.position.set(-3, 3, -4);
    const rim2 = new DirectionalLight(0xff6a5a, 1.6); rim2.position.set(3, 1, -4);
    sc.add(key, rim, rim2, m.root);
    const W = 560, H = 880, c = mkCanvas(W, H);
    const r = new WebGLRenderer({ canvas: c, alpha: true, antialias: true, preserveDrawingBuffer: true });
    r.outputColorSpace = SRGBColorSpace; r.toneMapping = ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.setClearColor(0, 0);
    const pc = new PerspectiveCamera(23, W / H, .1, 50); pc.position.set(.55, 1.05, 5.55); pc.lookAt(0, 1.0, 0);
    const old = OLW.value; OLW.value = .0042;
    r.render(sc, pc);
    OLW.value = old;
    const out = mkCanvas(W, H); out.getContext('2d').drawImage(c, 0, 0);
    r.dispose(); r.forceContextLoss && r.forceContextLoss();
    return out;
  }

  function dispose() {
    lost = true; ro.disconnect();
    composer.dispose && composer.dispose(); renderer.dispose(); renderer.forceContextLoss && renderer.forceContextLoss();
  }
  return { frame, anchor, santaHead, pileTop, stashTop, portrait, setQ, quality: () => q, dispose };
}

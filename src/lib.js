// 공용 도구: 재질·지오메트리 캐시·외곽선·캔버스 텍스처·정적 메시 합치기
import {
  Mesh, Group, MeshToonMaterial, MeshStandardMaterial, MeshBasicMaterial, DataTexture, RedFormat,
  NearestFilter, BackSide, CanvasTexture, SRGBColorSpace, RepeatWrapping, SphereGeometry,
  CapsuleGeometry, CylinderGeometry, BufferAttribute, Color
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
// 프레임 속도와 상관없이 부드럽게 따라가기
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export function dampAngle(a, b, k, dt) {
  let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * (1 - Math.exp(-k * dt));
}

// ---------- 만화풍 음영 ----------
let GRAD = null;
export function gradTex() {
  if (GRAD) return GRAD;
  GRAD = new DataTexture(new Uint8Array([72, 150, 214, 255]), 4, 1, RedFormat);
  GRAD.minFilter = GRAD.magFilter = NearestFilter;
  GRAD.generateMipmaps = false;
  GRAD.needsUpdate = true;
  return GRAD;
}
const TM = new Map();
export function toon(color, o) {
  if (o) return new MeshToonMaterial({ color, gradientMap: gradTex(), ...o });
  if (!TM.has(color)) TM.set(color, new MeshToonMaterial({ color, gradientMap: gradTex() }));
  return TM.get(color);
}
const SM = new Map();
export function std(color, rough = .8, metal = 0, o) {
  if (o) return new MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
  const k = color + '|' + rough + '|' + metal;
  if (!SM.has(k)) SM.set(k, new MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
  return SM.get(k);
}
// 밝게 빛나는 재질 (블룸이 잡는다)
export function glow(color, k = 2.4) {
  const c = new Color(color).multiplyScalar(k);
  return new MeshBasicMaterial({ color: c });
}

// ---------- 외곽선 (뒷면을 법선 방향으로 부풀린다, 화면에서 거의 같은 두께) ----------
export const OLW = { value: .0105 };
export const olMat = new MeshBasicMaterial({ color: 0x15110c, side: BackSide });
olMat.onBeforeCompile = s => {
  s.uniforms.OLW = OLW;
  s.vertexShader = 'uniform float OLW;\n' + s.vertexShader.replace('#include <project_vertex>', `
    vec4 mvPosition = vec4( transformed, 1.0 );
    #ifdef USE_INSTANCING
      mvPosition = instanceMatrix * mvPosition;
    #endif
    mvPosition = modelViewMatrix * mvPosition;
    mvPosition.xyz += normalize( normalMatrix * normal ) * OLW * ( 1.0 - mvPosition.z * 0.09 );
    gl_Position = projectionMatrix * mvPosition;`);
};

// ---------- 지오메트리 캐시 ----------
const GC = new Map();
export const geo = (k, f) => { if (!GC.has(k)) GC.set(k, f()); return GC.get(k) };
export const box = (w, h, d, r = .03) => geo(`b${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 2, Math.max(.001, Math.min(r, w / 2 - .002, h / 2 - .002, d / 2 - .002))));
export const sph = (r, a = 18, b = 14) => geo(`s${r},${a},${b}`, () => new SphereGeometry(r, a, b));
export const cap = (r, l, a = 12) => geo(`c${r},${l},${a}`, () => new CapsuleGeometry(r, l, 5, a));
export const cyl = (t, b, h, a = 16, open = false) => geo(`y${t},${b},${h},${a},${open}`, () => new CylinderGeometry(t, b, h, a, 1, open));

// 메시 만들기: p={p:[x,y,z], r:[x,y,z], s:n|[x,y,z], cast, recv}, ol=외곽선
export function M(g, mat, p = {}, ol = false) {
  const m = new Mesh(g, mat);
  if (p.p) m.position.set(p.p[0], p.p[1], p.p[2]);
  if (p.r) m.rotation.set(p.r[0], p.r[1], p.r[2]);
  if (p.s !== undefined) typeof p.s === 'number' ? m.scale.setScalar(p.s) : m.scale.set(p.s[0], p.s[1], p.s[2]);
  m.castShadow = p.cast !== false;
  m.receiveShadow = !!p.recv;
  if (ol) addOutline(m);
  return m;
}
export function addOutline(m) {
  const o = new Mesh(m.geometry, olMat);
  o.castShadow = false; o.receiveShadow = false; o.userData.ol = 1;
  m.add(o);
  return m;
}
export function J(x = 0, y = 0, z = 0) { const g = new Group(); g.position.set(x, y, z); return g }

// ---------- 캔버스 텍스처 ----------
export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
export function canvasTex(w, h, draw, o = {}) {
  const c = canvas(w, h), g = c.getContext('2d');
  draw(g, w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  if (o.repeat) { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(o.repeat[0], o.repeat[1]) }
  if (o.nearest) { t.magFilter = NearestFilter }
  return t;
}
export const FONT = "'Do Hyeon','Apple SD Gothic Neo','Malgun Gothic',sans-serif";
export function fitText(g, t, size, max, weight = '400') {
  g.font = `${weight} ${size}px ${FONT}`;
  while (size > 8 && g.measureText(t).width > max) { size -= 2; g.font = `${weight} ${size}px ${FONT}` }
  return size;
}
// 부드러운 동그라미 빛
export function glowTex() {
  return canvasTex(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.55)');
    r.addColorStop(.6, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  });
}
// 반짝이 (네 갈래 별)
export function sparkTex() {
  return canvasTex(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 14);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#fff';
    for (const [a, b] of [[1, 0], [0, 1]]) {
      g.beginPath();
      g.moveTo(32 - 30 * a, 32 - 30 * b); g.quadraticCurveTo(32, 32, 32 + 30 * a, 32 + 30 * b);
      g.quadraticCurveTo(32, 32, 32 - 30 * a, 32 - 30 * b); g.fill();
      g.beginPath(); g.ellipse(32, 32, a ? 30 : 2.2, b ? 30 : 2.2, 0, 0, 7); g.fill();
    }
  });
}

// ---------- 움직이지 않는 것들은 재질별로 한 덩어리로 (그리기 호출 줄이기) ----------
export function bake(group) {
  group.updateMatrixWorld(true);
  const by = new Map();
  group.traverse(o => {
    if (!o.isMesh || o.userData.keep) return;
    const k = o.material.uuid + (o.castShadow ? 'c' : '') + (o.receiveShadow ? 'r' : '');
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(o);
  });
  const out = new Group();
  for (const list of by.values()) {
    const gs = list.map(o => {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal' && a !== 'uv') g.deleteAttribute(a);
      if (!g.attributes.uv) g.setAttribute('uv', new BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (!g.attributes.normal) g.computeVertexNormals();
      g.morphAttributes = {};
      g.applyMatrix4(o.matrixWorld);
      return g;
    });
    const merged = mergeGeometries(gs, false);
    gs.forEach(g => g.dispose());
    if (!merged) continue;
    const m = new Mesh(merged, list[0].material);
    m.castShadow = list[0].castShadow;
    m.receiveShadow = list[0].receiveShadow;
    out.add(m);
  }
  return out;
}

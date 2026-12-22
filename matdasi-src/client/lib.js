// 공용 도구: 만화풍 재질·외곽선·지오메트리 캐시·캔버스 텍스처
// (산타 긴빠이 3D 버전의 src/lib.js에서 복사해 필요한 것만 남김)
import {
  Mesh, Group, MeshToonMaterial, MeshBasicMaterial, DataTexture, RedFormat, NearestFilter, BackSide,
  CanvasTexture, SRGBColorSpace, RepeatWrapping, SphereGeometry, CapsuleGeometry, CylinderGeometry, Color,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export function dampAngle(a, b, k, dt) {
  const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * (1 - Math.exp(-k * dt));
}
export function lerpAngle(a, b, t) {
  const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * t;
}

// ---------- 만화풍 음영 ----------
let GRAD = null;
export function gradTex() {
  if (GRAD) return GRAD;
  GRAD = new DataTexture(new Uint8Array([90, 160, 220, 255]), 4, 1, RedFormat);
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
export function glow(color, k = 2) {
  return new MeshBasicMaterial({ color: new Color(color).multiplyScalar(k) });
}

// ---------- 외곽선 (뒷면을 법선 방향으로 부풀린다) ----------
export const OLW = { value: 0.012 };
export const olMat = new MeshBasicMaterial({ color: 0x15110c, side: BackSide });
olMat.onBeforeCompile = (s) => {
  s.uniforms.OLW = OLW;
  s.vertexShader = 'uniform float OLW;\n' + s.vertexShader.replace('#include <project_vertex>', `
    vec4 mvPosition = vec4( transformed, 1.0 );
    #ifdef USE_INSTANCING
      mvPosition = instanceMatrix * mvPosition;
    #endif
    mvPosition = modelViewMatrix * mvPosition;
    mvPosition.xyz += normalize( normalMatrix * normal ) * OLW * ( 1.0 - mvPosition.z * 0.06 );
    gl_Position = projectionMatrix * mvPosition;`);
};
export function addOutline(m) {
  const o = new Mesh(m.geometry, olMat);
  o.userData.ol = 1;
  m.add(o);
  return m;
}

// ---------- 지오메트리 캐시 ----------
const GC = new Map();
export const geo = (k, f) => { if (!GC.has(k)) GC.set(k, f()); return GC.get(k) };
export const box = (w, h, d, r = 0.03) => geo(`b${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 2, Math.max(0.001, Math.min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002))));
export const sph = (r, a = 16, b = 12) => geo(`s${r},${a},${b}`, () => new SphereGeometry(r, a, b));
export const cap = (r, l, a = 10) => geo(`c${r},${l},${a}`, () => new CapsuleGeometry(r, l, 4, a));
export const cyl = (t, b, h, a = 14, open = false) => geo(`y${t},${b},${h},${a},${open}`, () => new CylinderGeometry(t, b, h, a, 1, open));

// 메시 만들기: p={p:[x,y,z], r:[x,y,z], s:n|[x,y,z]}, ol=외곽선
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
  if (o.nearest) t.magFilter = NearestFilter;
  return t;
}
export const FONT = "'Do Hyeon','Apple SD Gothic Neo','Malgun Gothic',sans-serif";
export function fitText(g, t, size, max, weight = '400') {
  g.font = `${weight} ${size}px ${FONT}`;
  while (size > 8 && g.measureText(t).width > max) { size -= 2; g.font = `${weight} ${size}px ${FONT}` }
  return size;
}
export function glowTex() {
  return canvasTex(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.55)');
    r.addColorStop(0.6, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  });
}
export function starTex() {
  return canvasTex(64, 64, (g) => {
    g.fillStyle = '#ffd84a'; g.strokeStyle = '#6b4a00'; g.lineWidth = 4;
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 12 : 28;
      g.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r);
    }
    g.closePath(); g.fill(); g.stroke();
  });
}
export function shadowTex() {
  return canvasTex(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(0,0,0,.5)'); r.addColorStop(0.6, 'rgba(0,0,0,.28)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  });
}

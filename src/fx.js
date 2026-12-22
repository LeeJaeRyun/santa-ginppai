// 효과: 점 입자(전구 빛무리·눈·먼지·반짝이·Z), 소음 파문, 꽃가루
import {
  BufferGeometry, BufferAttribute, Points, ShaderMaterial, AdditiveBlending, NormalBlending, Mesh,
  RingGeometry, MeshBasicMaterial, InstancedMesh, PlaneGeometry, DoubleSide, Object3D, Color
} from 'three';
import { rand } from './lib.js';

const VS = `attribute vec4 pc; attribute float ps; uniform float uScale; varying vec4 vC;
void main(){ vC = pc; vec4 mv = modelViewMatrix * vec4( position, 1.0 ); gl_PointSize = ps * uScale / max( .1, -mv.z ); gl_Position = projectionMatrix * mv; }`;
const FS = `uniform sampler2D map; varying vec4 vC;
void main(){ vec4 t = texture2D( map, gl_PointCoord ); gl_FragColor = vec4( vC.rgb * t.rgb, vC.a * t.a ); if ( gl_FragColor.a < .003 ) discard;
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export const PS = { value: 300 };

// 점 묶음: 한 번에 그린다
export class Dots {
  constructor(n, map, add = true) {
    this.n = n;
    const g = this.g = new BufferGeometry();
    this.p = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n);
    g.setAttribute('position', new BufferAttribute(this.p, 3));
    g.setAttribute('pc', new BufferAttribute(this.c, 4));
    g.setAttribute('ps', new BufferAttribute(this.s, 1));
    const m = new ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { map: { value: map }, uScale: PS }, transparent: true, depthWrite: false, blending: add ? AdditiveBlending : NormalBlending });
    this.mesh = new Points(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
  }
  set(i, x, y, z, r, gg, b, a, s) {
    const p = this.p, c = this.c; p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z;
    c[i * 4] = r; c[i * 4 + 1] = gg; c[i * 4 + 2] = b; c[i * 4 + 3] = a; this.s[i] = s;
  }
  hide(i) { this.s[i] = 0; this.c[i * 4 + 3] = 0 }
  commit() { for (const k of ['position', 'pc', 'ps']) this.g.attributes[k].needsUpdate = true }
}

// 튀는 입자들 (반짝이·연기)
export class Burst {
  constructor(dots, from, count) { this.d = dots; this.from = from; this.count = count; this.list = []; for (let i = 0; i < count; i++) dots.hide(from + i) }
  spawn(n, x, y, z, o = {}) {
    for (let i = 0; i < n; i++) {
      if (this.list.length >= this.count) this.list.shift();
      const sp = o.speed ?? 2.2, a = Math.random() * Math.PI * 2, u = rand(o.up0 ?? .2, o.up1 ?? 1);
      const col = o.cols ? o.cols[i % o.cols.length] : (o.col || [1, .85, .4]);
      this.list.push({
        x: x + rand(-.05, .05), y: y + rand(-.05, .05), z: z + rand(-.05, .05),
        vx: Math.cos(a) * sp * rand(.3, 1), vy: u * sp, vz: Math.sin(a) * sp * rand(.3, 1) * (o.flat ? .3 : 1),
        life: 0, max: rand(o.l0 ?? .5, o.l1 ?? 1.1), s: rand(o.s0 ?? .08, o.s1 ?? .2), col, g: o.grav ?? 4, drag: o.drag ?? 1.5
      });
    }
  }
  update(dt) {
    const L = this.list;
    for (const p of L) {
      p.life += dt; p.vy -= p.g * dt;
      const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; p.vz *= k;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < .02) { p.y = .02; p.vy *= -.3 }
    }
    this.list = L.filter(p => p.life < p.max);
    for (let i = 0; i < this.count; i++) {
      const p = this.list[i], j = this.from + i;
      if (!p) { this.d.hide(j); continue }
      const k = p.life / p.max, a = k < .15 ? k / .15 : 1 - (k - .15) / .85, tw = .65 + .35 * Math.sin(p.life * 30 + i);
      this.d.set(j, p.x, p.y, p.z, p.col[0] * tw, p.col[1] * tw, p.col[2] * tw, a, p.s * (1 - k * .4));
    }
  }
}

// 소음 파문
export class Rings {
  constructor(scene, n = 7) {
    this.list = [];
    const g = new RingGeometry(.82, 1, 40);
    g.rotateX(-Math.PI / 2);
    for (let i = 0; i < n; i++) {
      const m = new Mesh(g, new MeshBasicMaterial({ color: 0xffcd00, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending }));
      m.visible = false; m.renderOrder = 4; scene.add(m);
      this.list.push({ m, t: 1, max: 1, r0: .3, r1: 1 });
    }
    this.i = 0;
  }
  spawn(x, z, r1, col, life = .7) {
    const R = this.list[this.i++ % this.list.length];
    R.t = 0; R.max = life; R.r1 = r1; R.m.position.set(x, .025, z); R.m.material.color.setRGB(col[0], col[1], col[2]); R.m.visible = true;
  }
  update(dt) {
    for (const R of this.list) {
      if (!R.m.visible) continue;
      R.t += dt; const k = R.t / R.max;
      if (k >= 1) { R.m.visible = false; continue }
      const r = R.r0 + (R.r1 - R.r0) * (1 - (1 - k) * (1 - k));
      R.m.scale.set(r, 1, r); R.m.material.opacity = (1 - k) * .9;
    }
  }
}

// 꽃가루 (진급 축하)
export class Confetti {
  constructor(scene, n = 140) {
    const g = new PlaneGeometry(.07, .12);
    this.m = new InstancedMesh(g, new MeshBasicMaterial({ side: DoubleSide }), n);
    this.m.frustumCulled = false; this.n = n; this.list = []; this.o = new Object3D();
    const c = new Color(0, 0, 0);
    for (let i = 0; i < n; i++) { this.o.scale.setScalar(0); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix); this.m.setColorAt(i, c) }
    scene.add(this.m);
    this.cols = [0xc8102e, 0xffcd00, 0x2f8f5b, 0x3d7bd9, 0xffffff, 0xff8af0].map(h => new Color(h).multiplyScalar(1.4));
  }
  spawn(x, y, z, k = 90) {
    this.list = [];
    for (let i = 0; i < Math.min(k, this.n); i++) {
      const a = Math.random() * Math.PI * 2, s = rand(1.5, 4.2);
      this.list.push({ x, y, z, vx: Math.cos(a) * s * .6, vy: rand(3, 6.5), vz: Math.sin(a) * s * .45, rx: rand(0, 6), ry: rand(0, 6), wr: rand(4, 12), t: 0, max: rand(2.2, 3.4) });
      this.m.setColorAt(i, this.cols[i % this.cols.length]);
    }
    this.m.instanceColor.needsUpdate = true;
  }
  update(dt) {
    const o = this.o;
    for (let i = 0; i < this.n; i++) {
      const p = this.list[i];
      if (!p || p.t > p.max) { if (p && !p.dead) { p.dead = 1 } o.scale.setScalar(0); o.position.set(0, -10, 0); o.updateMatrix(); this.m.setMatrixAt(i, o.matrix); continue }
      p.t += dt; p.vy -= 6 * dt; const k = Math.exp(-2.2 * dt); p.vx *= k; p.vz *= k; if (p.vy < -1.2) p.vy = -1.2;
      p.x += p.vx * dt + Math.sin(p.t * 3 + i) * .01; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < .03) { p.y = .03; p.vx = p.vz = 0 }
      p.rx += p.wr * dt; p.ry += p.wr * .7 * dt;
      o.position.set(p.x, p.y, p.z); o.rotation.set(p.rx, p.ry, 0); o.scale.setScalar(p.t > p.max - .4 ? (p.max - p.t) / .4 : 1); o.updateMatrix();
      this.m.setMatrixAt(i, o.matrix);
    }
    this.m.instanceMatrix.needsUpdate = true;
  }
}

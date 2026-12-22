// AI 해병: 빈자리를 채우고, 연결이 끊긴 사람 대신 뛴다
import { DT, TICK, BASES, BASE_R, CRATE_R, DEPOT_R, ITEMS, BAG, COST, UPS } from './rules.js';

const hypot = Math.hypot;
const score = (b) => b.n[0] * ITEMS[0].pts + b.n[1] * ITEMS[1].pts + b.n[2] * ITEMS[2].pts;
const near = (x, z, i, extra = 0) => hypot(x - BASES[i][0], z - BASES[i][1]) < BASE_R + extra;

export const BOT_NAMES = ['AI 김해병', 'AI 이해병', 'AI 박해병', 'AI 최해병', 'AI 정해병', 'AI 강해병', 'AI 조해병', 'AI 윤해병', 'AI 장해병', 'AI 임해병'];

export class Bot {
  constructor(slot) {
    this.slot = slot;
    this.skill = 0.5 + Math.random() * 0.35;
    this.greed = Math.random();
    this.aggro = Math.random();
    this.next = 0;
    this.goal = { k: 'wander', x: 0, z: 2 };
    this.wob = Math.random() * 6.28;
    this.buyAt = 0;
    const order = UPS.slice().sort(() => Math.random() - 0.5);
    this.pref = order;
  }

  think(g, p) {
    if (p.stun > 0) return [0, 0, 0];
    const t = g.tick;
    if (t >= this.next) {
      this.decide(g, p);
      this.next = t + 3 + Math.floor(Math.random() * 7 * (1.3 - this.skill));
    }
    // 업그레이드
    if (t >= this.buyAt) {
      this.buyAt = t + TICK * (1 + Math.random() * 2);
      for (const k of this.pref) {
        const i = UPS.indexOf(k), c = COST[k][p.up[i]];
        if (c !== undefined && p.money >= c + Math.random() * 6) { g.buy(p.slot, k); break }
      }
    }
    let b = 0;
    // 잠그기: 내 관물대 안에서 적이 다가오면
    if (near(p.x, p.z, p.slot, 0.2) && t >= p.lockCdUntil && score(g.bases[p.slot]) > 2) {
      for (const o of g.players) {
        if (!o || o === p || o.stun > 0) continue;
        if (near(o.x, o.z, p.slot, 2.2) && Math.random() < 0.2 * this.skill) { b |= 2; break }
      }
    }
    const G = this.goal;
    if (G.k === 'hunt') {
      const o = g.players[G.who];
      if (o) { G.x = o.x; G.z = o.z }
    }
    let dx = G.x - p.x, dz = G.z - p.z, d = hypot(dx, dz);
    let mx = 0, mz = 0;
    const stay = G.k === 'steal' ? 0.5 : 0.25;
    if (d > stay) {
      mx = dx / d; mz = dz / d;
      // 가운데 상자 더미 · 잠긴 관물대 피하기
      const avoid = (cx, cz, r) => {
        const ex = p.x - cx, ez = p.z - cz, e = hypot(ex, ez);
        if (e < r && e > 0.01) {
          const k = (r - e) / r * 1.6;
          mx += ex / e * k; mz += ez / e * k;
          // 옆으로 돌아가기
          const side = (ex * mz - ez * mx) > 0 ? 1 : -1;
          mx += -ez / e * k * side * 0.8; mz += ex / e * k * side * 0.8;
        }
      };
      avoid(0, 0, CRATE_R + 1.4);
      for (let i = 0; i < BASES.length; i++)
        if (i !== p.slot && g.bases[i].lockUntil > t) avoid(BASES[i][0], BASES[i][1], BASE_R + 1.2);
      this.wob += DT * 2.3;
      const wa = Math.sin(this.wob) * 0.35 * (1.1 - this.skill);
      const c = Math.cos(wa), s = Math.sin(wa);
      [mx, mz] = [mx * c - mz * s, mx * s + mz * c];
      const l = hypot(mx, mz) || 1;
      mx /= l; mz /= l;
      if (d < 1.2 && G.k !== 'hunt') { mx *= Math.max(0.35, d / 1.2); mz *= Math.max(0.35, d / 1.2) }
    }
    // 박치기
    if (p.dashCd <= 0) {
      if (G.k === 'hunt' && d < 2.6 && Math.random() < 0.5 * this.skill) b |= 1;
      else if ((G.k === 'home' || G.k === 'item') && d > 7 && !p.carry.length && Math.random() < 0.02 * this.skill) b |= 1;
    }
    return [mx, mz, b];
  }

  decide(g, p) {
    const cap = BAG[p.up[1]], me = p.slot, t = g.tick;
    const home = { k: 'home', x: BASES[me][0], z: BASES[me][1] };
    const carryV = p.carry.reduce((s, c) => s + ITEMS[c].pts, 0);
    const dHome = hypot(p.x - home.x, p.z - home.z);

    // 1) 가방이 찼거나 비싼 걸 들었으면 집으로
    if (p.carry.length >= cap || (carryV >= 3 && Math.random() < 0.85) || (p.carry.length && g.timeLeft < dHome / 4 + 2)) { this.goal = home; return }

    // 2) 내 관물대를 터는 놈
    for (const o of g.players) {
      if (!o || o === p || o.stun > 0) continue;
      if (o.stealFrom === me && dHome < 10 && Math.random() < 0.45 + this.aggro * 0.5) {
        this.goal = { k: 'hunt', who: o.slot, x: o.x, z: o.z }; return;
      }
    }
    // 3) 가까이서 맛다시 들고 가는 놈 들이받기
    if (p.dashCd < 0.6 && !p.carry.length) {
      let best = null, bv = 0;
      for (const o of g.players) {
        if (!o || o === p || o.stun > 0 || o.imm > 0 || !o.carry.length) continue;
        const d = hypot(o.x - p.x, o.z - p.z);
        const v = o.carry.reduce((s, c) => s + ITEMS[c].pts, 0) / (d + 1);
        if (d < 5.5 && v > bv) { bv = v; best = o }
      }
      if (best && Math.random() < 0.25 + this.aggro * 0.55) { this.goal = { k: 'hunt', who: best.slot, x: best.x, z: best.z }; return }
    }
    // 4) 들고 있는데 근처에 주울 게 없으면 집으로
    const items = [...g.items.values()].filter(it => {
      for (let i = 0; i < BASES.length; i++) if (i !== me && g.bases[i].lockUntil > t && near(it.x, it.z, i, 0.4)) return false;
      return true;
    });
    let bi = null, bs = 0;
    for (const it of items) {
      const d = hypot(it.x - p.x, it.z - p.z);
      let s = ITEMS[it.tier].pts / (d + 2.5);
      if (it.tier === 2) s *= 2.2;
      if (s > bs) { bs = s; bi = it }
    }
    if (p.carry.length && (!bi || hypot(bi.x - p.x, bi.z - p.z) > 4.5)) { this.goal = home; return }

    // 5) 남의 관물대 털기
    if (this.goal.k === 'steal') {
      const v = this.goal.who, b = g.bases[v];
      if (b.lockUntil <= t && score(b) > 0 && p.carry.length < cap) return;
    }
    let target = -1, tv = 0;
    for (let i = 0; i < BASES.length; i++) {
      if (i === me || !g.players[i]) continue;
      const b = g.bases[i], s = score(b);
      if (b.lockUntil > t || s < 6) continue;
      const owner = g.players[i];
      const guard = near(owner.x, owner.z, i, 1.5) ? 0.35 : 1;
      const v = s * guard / (hypot(BASES[i][0] - p.x, BASES[i][1] - p.z) + 6);
      if (v > tv) { tv = v; target = i }
    }
    const lead = Math.max(...g.players.filter(Boolean).map(o => score(g.bases[o.slot])));
    const behind = lead - score(g.bases[me]);
    if (target >= 0 && Math.random() < 0.12 + this.greed * 0.35 + (behind > 10 ? 0.25 : 0) - (bi && bi.tier === 2 ? 0.5 : 0)) {
      this.goal = { k: 'steal', who: target, x: BASES[target][0], z: BASES[target][1] }; return;
    }
    // 6) 맛다시 줍기
    if (bi) { this.goal = { k: 'item', x: bi.x, z: bi.z }; return }
    if (this.goal.k !== 'wander' || hypot(this.goal.x - p.x, this.goal.z - p.z) < 0.6) {
      const a = Math.random() * 6.28, r = CRATE_R + 1 + Math.random() * DEPOT_R;
      this.goal = { k: 'wander', x: Math.sin(a) * r, z: Math.cos(a) * r };
    }
  }
}

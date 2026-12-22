// 한 판의 판정. 서버가 돌리고, 클라이언트는 내 움직임 예측(moveStep)만 같이 쓴다.
import {
  DT, TICK, DUR, ARENA, PR, CRATE_R, DEPOT_R, BASE_R, BASES, ITEMS, SPAWN_EVERY, DEPOT_MAX, GROUND_MAX,
  LEGEND_AT, SPEED, SPD, BAG, LOCK, LOCK_CD, COST, UPS, INCOME_BASE, INCOME_RATE, DASH_V, DASH_T, DASH_CD,
  HIT_R, STUN, IMMUNE, KNOCK, STEAL_T, PICK_R,
} from './rules.js';
import { Bot } from './bot.js';

const hypot = Math.hypot;

export function carryWeight(carry) {
  let w = 0;
  for (const t of carry) w += ITEMS[t].w;
  return w;
}
export function speedOf(p) {
  return SPEED * SPD[p.up[0]] * Math.max(0.5, 1 - carryWeight(p.carry));
}
export const baseScore = (b) => b.n[0] * ITEMS[0].pts + b.n[1] * ITEMS[1].pts + b.n[2] * ITEMS[2].pts;
export const inBase = (x, z, i, extra = 0) => hypot(x - BASES[i][0], z - BASES[i][1]) < BASE_R + extra;

// 벽·상자·잠긴 남의 관물대에서 밀어낸다. w = {tick, bases:[{lockUntil}]}
export function collide(p, w) {
  const L = ARENA - PR;
  if (p.x < -L) p.x = -L; else if (p.x > L) p.x = L;
  if (p.z < -L) p.z = -L; else if (p.z > L) p.z = L;
  pushOut(p, 0, 0, CRATE_R + PR);
  for (let i = 0; i < BASES.length; i++) {
    if (i === p.slot || !w.bases[i] || w.bases[i].lockUntil <= w.tick) continue;
    pushOut(p, BASES[i][0], BASES[i][1], BASE_R + PR);
  }
}
function pushOut(p, cx, cz, r) {
  let dx = p.x - cx, dz = p.z - cz, d = hypot(dx, dz);
  if (d >= r) return;
  if (d < 1e-4) { dx = cx === 0 ? 1 : -Math.sign(cx); dz = 0; d = 1 }
  p.x = cx + dx / d * r; p.z = cz + dz / d * r;
}

// 입력 하나 = 한 틱 움직임. inp = [mx, mz, b] (b: 1 박치기, 2 잠금)
export function moveStep(p, inp, w) {
  const mx = inp[0], mz = inp[1], b = inp[2];
  if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - DT);
  if (p.imm > 0) p.imm = Math.max(0, p.imm - DT);
  let vx = 0, vz = 0;
  if (p.stun > 0) {
    p.stun = Math.max(0, p.stun - DT);
    vx = p.kx; vz = p.kz;
    p.kx *= 0.8; p.kz *= 0.8;
    p.dash = 0;
  } else {
    let len = hypot(mx, mz);
    if ((b & 1) && p.dashCd <= 0) {
      let dx = mx, dz = mz;
      if (len < 0.2) { dx = Math.sin(p.rot); dz = Math.cos(p.rot) } else { dx /= len; dz /= len }
      p.dash = DASH_T; p.dashCd = DASH_CD; p.dx = dx; p.dz = dz;
    }
    if (p.dash > 0) {
      vx = p.dx * DASH_V; vz = p.dz * DASH_V;
      p.dash = Math.max(0, p.dash - DT);
    } else if (len > 0.05) {
      const k = (len > 1 ? 1 / len : 1) * speedOf(p);
      vx = mx * k; vz = mz * k;
    }
  }
  p.x += vx * DT; p.z += vz * DT;
  if ((vx || vz) && p.stun <= 0) p.rot = Math.atan2(vx, vz);
  collide(p, w);
}

export function newPlayer(slot, nick, hgc) {
  return {
    slot, nick, hgc: !!hgc, x: BASES[slot][0] * 0.82, z: BASES[slot][1] * 0.82, rot: Math.atan2(-BASES[slot][0], -BASES[slot][1]),
    stun: 0, dash: 0, dashCd: 0, dx: 0, dz: 1, kx: 0, kz: 0, imm: 0,
    carry: [], money: 0, up: [0, 0, 0], stealT: 0, stealFrom: -1, lockCdUntil: 0,
    queue: [], ack: 0, ctl: null, lag: 0, hist: [], human: false,
  };
}

let NEXT_ID = 1;

export class Game {
  // members: [{slot, nick, hgc, human}]
  constructor(members, opts = {}) {
    this.dur = opts.dur || DUR;
    this.tick = 0;
    this.endTick = this.dur * TICK;
    this.over = false;
    this.players = [];
    this.bases = BASES.map(() => ({ n: [0, 0, 0], lockUntil: 0 }));
    this.items = new Map();
    this.events = [];
    this.itemsDirty = true;
    this.basesDirty = true;
    this.spawnAcc = 0;
    this.legendDone = 0;
    for (const m of members) {
      const p = newPlayer(m.slot, m.nick, m.hgc);
      p.human = !!m.human;
      if (!p.human) p.ctl = new Bot(m.slot);
      this.players[m.slot] = p;
    }
    // 처음부터 맛다시 몇 개
    for (let i = 0; i < 6; i++) this.spawn(i < 4 ? 0 : 1);
  }
  get timeLeft() { return Math.max(0, (this.endTick - this.tick) * DT) }
  get elapsed() { return this.tick * DT }

  score(slot) { return baseScore(this.bases[slot]) }

  push(slot, inp) {
    const p = this.players[slot];
    if (!p) return;
    if (p.queue.length > 30) p.queue.splice(0, p.queue.length - 20);
    p.queue.push(inp);
  }

  // 업그레이드 사기
  buy(slot, key) {
    const p = this.players[slot], i = UPS.indexOf(key);
    if (!p || i < 0 || this.over) return false;
    const lv = p.up[i], cost = COST[key][lv];
    if (cost === undefined || p.money < cost) return false;
    p.money -= cost; p.up[i] = lv + 1;
    this.events.push(['buy', slot, i, lv + 1]);
    return true;
  }

  tryLock(p) {
    if (p.stun > 0 || this.tick < p.lockCdUntil) return;
    if (!inBase(p.x, p.z, p.slot, 0.3)) return;
    const b = this.bases[p.slot];
    b.lockUntil = this.tick + Math.round(LOCK[p.up[2]] * TICK);
    p.lockCdUntil = this.tick + Math.round(LOCK_CD * TICK);
    this.basesDirty = true;
    this.events.push(['lock', p.slot]);
  }

  spawn(tier, x, z) {
    if (this.items.size >= GROUND_MAX && x === undefined) return null;
    if (x === undefined) {
      for (let k = 0; k < 8; k++) {
        const a = Math.random() * Math.PI * 2, r = CRATE_R + 0.45 + Math.random() * (DEPOT_R - CRATE_R - 0.45);
        x = Math.sin(a) * r; z = Math.cos(a) * r;
        let ok = true;
        for (const it of this.items.values()) if (hypot(it.x - x, it.z - z) < 0.55) { ok = false; break }
        if (ok) break;
      }
    }
    const it = { id: NEXT_ID++, tier, x, z };
    this.items.set(it.id, it);
    this.itemsDirty = true;
    return it;
  }

  depotCount() {
    let n = 0;
    for (const it of this.items.values()) if (hypot(it.x, it.z) < DEPOT_R + 0.3) n++;
    return n;
  }

  // 떨어뜨리기: 주위에 흩뿌린다
  dropAll(p) {
    if (!p.carry.length) return;
    const L = ARENA - 0.5;
    for (const t of p.carry) {
      const a = Math.random() * Math.PI * 2, r = 0.7 + Math.random() * 1.1;
      let x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r;
      x = Math.max(-L, Math.min(L, x)); z = Math.max(-L, Math.min(L, z));
      if (hypot(x, z) < CRATE_R + 0.2) { const d = hypot(x, z) || 1; x = x / d * (CRATE_R + 0.3); z = z / d * (CRATE_R + 0.3) }
      this.spawn(t, x, z);
    }
    p.carry = [];
  }

  step() {
    if (this.over) return;
    const tick = this.tick;
    const ps = this.players.filter(Boolean);

    // 1) 움직임: 사람은 받아 둔 입력을, AI는 생각해서
    for (const p of ps) {
      let n = 1;
      if (p.ctl) {
        const inp = p.ctl.think(this, p);
        p.queue.length = 0;
        this.move(p, inp);
        continue;
      }
      if (p.queue.length > 4) n = 3; else if (p.queue.length > 2) n = 2;
      if (!p.queue.length) { this.move(p, [0, 0, 0]); continue }
      for (let i = 0; i < n && p.queue.length; i++) {
        const q = p.queue.shift();
        p.ack = q[3];
        this.move(p, q);
      }
    }

    // 2) 지난 위치 기록 (박치기 판정 지연 보정용)
    for (const p of ps) {
      p.hist.push(p.x, p.z);
      if (p.hist.length > 20) p.hist.splice(0, 2);
    }

    // 3) 박치기
    for (const a of ps) {
      if (a.dash <= 0 || a.stun > 0) continue;
      for (const v of ps) {
        if (v === a || v.stun > 0 || v.imm > 0) continue;
        let hit = hypot(a.x - v.x, a.z - v.z) < HIT_R;
        if (!hit && a.lag > 0) {
          const k = v.hist.length / 2 - 1 - Math.min(a.lag, v.hist.length / 2 - 1);
          hit = hypot(a.x - v.hist[k * 2], a.z - v.hist[k * 2 + 1]) < HIT_R;
        }
        if (!hit) continue;
        v.stun = STUN; v.imm = STUN + IMMUNE; v.dash = 0; v.stealT = 0; v.stealFrom = -1;
        v.kx = a.dx * KNOCK; v.kz = a.dz * KNOCK;
        const lost = v.carry.length;
        this.dropAll(v);
        this.events.push(['hit', a.slot, v.slot, lost]);
      }
    }

    // 4) 줍기 · 내려놓기 · 긴빠이
    for (const p of ps) {
      if (p.stun > 0) continue;
      const cap = BAG[p.up[1]];
      if (p.carry.length < cap) {
        let best = null, bd = PICK_R;
        for (const it of this.items.values()) {
          const d = hypot(it.x - p.x, it.z - p.z);
          if (d < bd) { bd = d; best = it }
        }
        if (best) {
          this.items.delete(best.id); this.itemsDirty = true;
          p.carry.push(best.tier);
          this.events.push(['pick', p.slot, best.tier]);
        }
      }
      if (p.carry.length && inBase(p.x, p.z, p.slot)) {
        const b = this.bases[p.slot];
        let pts = 0;
        for (const t of p.carry) { b.n[t]++; pts += ITEMS[t].pts }
        p.carry = []; this.basesDirty = true;
        this.events.push(['dep', p.slot, pts]);
      }
      // 남의 관물대 안에 서 있으면 하나씩
      let from = -1;
      for (let i = 0; i < BASES.length; i++) if (i !== p.slot && this.players[i] && inBase(p.x, p.z, i)) { from = i; break }
      const b = from >= 0 ? this.bases[from] : null;
      if (b && b.lockUntil <= tick && p.carry.length < cap && (b.n[0] + b.n[1] + b.n[2]) > 0) {
        if (p.stealFrom !== from) { p.stealFrom = from; p.stealT = 0 }
        p.stealT += DT;
        if (p.stealT >= STEAL_T - 1e-6) {
          p.stealT = 0;
          const t = b.n[2] ? 2 : b.n[1] ? 1 : 0;
          b.n[t]--; p.carry.push(t); this.basesDirty = true;
          this.events.push(['stl', p.slot, from, t]);
        }
      } else { p.stealT = 0; p.stealFrom = -1 }
    }

    // 5) 수입
    if (tick % TICK === 0) {
      for (const p of ps) p.money += INCOME_BASE + this.score(p.slot) * INCOME_RATE;
    }

    // 6) 보급
    this.spawnAcc += DT;
    if (this.spawnAcc >= SPAWN_EVERY) {
      this.spawnAcc -= SPAWN_EVERY;
      if (this.depotCount() < DEPOT_MAX) {
        const r = Math.random();
        const t = r < 0.025 ? 2 : r < 0.3 ? 1 : 0;
        if (this.spawn(t) && t === 2) this.events.push(['leg']);
      }
    }
    if (this.legendDone < LEGEND_AT.length && tick >= LEGEND_AT[this.legendDone] * TICK) {
      this.legendDone++;
      if (this.spawn(2)) this.events.push(['leg']);
    }
    for (const b of this.bases) if (b.lockUntil && b.lockUntil === tick) this.basesDirty = true;

    this.tick++;
    if (this.tick >= this.endTick) this.over = true;
  }

  move(p, inp) {
    moveStep(p, inp, this);
    if ((inp[2] & 2)) this.tryLock(p);
  }

  ranking() {
    return this.players.filter(Boolean)
      .map(p => ({ slot: p.slot, nick: p.nick, score: this.score(p.slot), money: Math.floor(p.money), human: p.human }))
      .sort((a, b) => b.score - a.score || b.money - a.money || a.slot - b.slot);
  }
}

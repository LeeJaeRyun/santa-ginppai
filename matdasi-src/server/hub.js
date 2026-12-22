// 방·매칭·연결 관리. 소켓 종류와 상관없이 돈다 (로컬 ws, Cloudflare 방 하나짜리, 브라우저 안 연습 판)
// 소켓은 표준 WebSocket 모양이면 된다: send, close, readyState, addEventListener('message'|'close'|'error')
// Cloudflare에서는 방마다 Hub가 하나씩 뜬다: code로 방 코드를 고정하고, 방 상태가 바뀌면 onRoom으로 알리고,
// 빠른 입장 방을 못 찾으면 requeue로 클라이언트를 매칭으로 돌려보낸다.
import { Game } from '../shared/sim.js';
import { Bot, BOT_NAMES } from '../shared/bot.js';
import { TICK, DUR, COUNTDOWN, QUICK_WAIT, MAX_PLAYERS, ROOM_CHARS, UPS, cleanNick } from '../shared/rules.js';

const r2 = (v) => Math.round(v * 100) / 100;
const r3 = (v) => Math.round(v * 1000) / 1000;
const OPEN = 1;
const decoder = typeof TextDecoder !== 'undefined' ? new TextDecoder() : null;

// 진행 중인 빠른 입장 방에 끼워 줄 최소 남은 시간(초): 90초, 짧은 판이면 절반
export const joinMin = (dur) => Math.min(90, (dur || DUR) / 2);

export class Hub {
  constructor(o = {}) {
    this.rooms = new Map();
    this.conns = new Set();
    this.dur = o.dur;                       // 테스트용 판 길이
    this.quickWait = o.quickWait ?? QUICK_WAIT;
    this.maxRooms = o.maxRooms || 400;
    this.maxPerIp = o.maxPerIp || 12;
    this.log = o.log || (() => {});
    this.now = o.now || (() => Date.now());
    this.timer = null;
    this.t0 = 0;
    this.ticks = 0;
    this.ipCount = new Map();
    this.fixedCode = o.code || null;        // 방 하나짜리 Hub (Cloudflare)
    this.onRoom = o.onRoom || null;         // 방 상태 바뀜 알림
    this.requeue = !!o.requeue;             // 빠른 입장은 매칭으로 돌려보낸다
  }

  stats() {
    let players = 0;
    for (const r of this.rooms.values()) players += r.members.filter(m => m && m.conn).length;
    return { rooms: this.rooms.size, conns: this.conns.size, players };
  }

  // 연결을 받기 전에: 한 IP가 너무 많이 붙으면 거절
  canAccept(ip) {
    return !ip || (this.ipCount.get(ip) || 0) < this.maxPerIp;
  }

  attach(ws, meta = {}) {
    const ip = meta.ip || '';
    if (ip) this.ipCount.set(ip, (this.ipCount.get(ip) || 0) + 1);
    const c = new Conn(this, ws, ip);
    this.conns.add(c);
    this.ensureLoop();
    return c;
  }

  ensureLoop() {
    if (this.timer) return;
    this.t0 = this.now();
    this.ticks = 0;
    this.timer = setInterval(() => this.loop(), 1000 / TICK / 2);
    if (this.timer.unref) this.timer.unref();
  }

  loop() {
    const now = this.now();
    let due = Math.floor((now - this.t0) * TICK / 1000) - this.ticks;
    if (due > 4) { this.ticks += due - 4; due = 4 }  // 너무 밀리면 따라잡지 말고 버린다
    for (let i = 0; i < due; i++) {
      this.ticks++;
      for (const r of this.rooms.values()) r.update(now);
    }
    if (!this.conns.size && !this.rooms.size) { clearInterval(this.timer); this.timer = null }
  }

  newCode() {
    if (this.fixedCode) return this.rooms.has(this.fixedCode) ? null : this.fixedCode;
    for (let k = 0; k < 50; k++) {
      let s = '';
      for (let i = 0; i < 4; i++) s += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
      if (!this.rooms.has(s)) return s;
    }
    return null;
  }

  createRoom(priv) {
    if (this.rooms.size >= this.maxRooms) return null;
    const code = this.newCode();
    if (!code) return null;
    const r = new Room(this, code, priv);
    this.rooms.set(code, r);
    this.log('room+', code, priv ? 'priv' : 'quick');
    return r;
  }

  // 빠른 입장: 기다리는 공개 방 → AI가 섞인 진행 중 공개 방 → 새 방
  quick(c, nick, hgc) {
    let best = null, bn = -1;
    for (const r of this.rooms.values()) {
      if (r.priv || r.phase !== 'lobby') continue;
      const n = r.humanCount();
      if (n < MAX_PLAYERS && n > bn) { best = r; bn = n }
    }
    if (!best) {
      for (const r of this.rooms.values()) {
        if (r.priv || r.phase !== 'play' || r.game.timeLeft < joinMin(this.dur)) continue;
        const n = r.humanCount();
        if (n < MAX_PLAYERS && r.members.some(m => m && !m.human) && n > bn) { best = r; bn = n }
      }
    }
    if (!best) best = this.createRoom(false);
    if (!best && this.requeue) return c.err('requeue', '자리를 다시 찾는 중…');
    if (!best) return c.err('busy', '서버가 붐벼요. 잠시 뒤에 다시 해 주세요.');
    best.addHuman(c, nick, hgc);
  }
}

class Conn {
  constructor(hub, ws, ip) {
    this.hub = hub; this.ws = ws; this.ip = ip;
    this.room = null; this.slot = -1;
    this.rtt = 150; this.lastPing = 0;
    this.win = 0; this.count = 0;
    this.closed = false;
    ws.addEventListener('message', (e) => this.onMsg(e.data));
    ws.addEventListener('close', () => this.onClose());
    ws.addEventListener('error', () => { });
  }
  send(s) {
    if (this.ws.readyState !== OPEN) return;
    try { this.ws.send(s) } catch { }
  }
  json(o) { this.send(JSON.stringify(o)) }
  err(code, m) { this.json({ t: 'err', c: code, m }) }

  onMsg(data) {
    if (this.closed) return;
    if (typeof data !== 'string') {
      try { data = decoder ? decoder.decode(data) : String(data) } catch { return }
    }
    const now = this.hub.now();
    if (now - this.win > 1000) { this.win = now; this.count = 0 }
    if (++this.count > 90 || data.length > 600) return;   // 도배 무시
    let m;
    try { m = JSON.parse(data) } catch { return }
    if (Array.isArray(m)) {                                // 입력: [seq, mx, mz, b]
      if (this.room) this.room.input(this, m);
      return;
    }
    if (!m || typeof m.t !== 'string') return;
    const h = this.hub;
    switch (m.t) {
      case 'quick': {
        const nick = cleanNick(m.nick) || '무명 해병';
        this.leave();
        h.quick(this, nick, !!m.hgc || nick.includes('황근출'));
        break;
      }
      case 'create': {
        const nick = cleanNick(m.nick) || '무명 해병';
        this.leave();
        const r = h.createRoom(true);
        if (!r) return this.err('busy', '서버가 붐벼요. 잠시 뒤에 다시 해 주세요.');
        r.addHuman(this, nick, nick.includes('황근출'));
        break;
      }
      case 'join': {
        const nick = cleanNick(m.nick) || '무명 해병';
        const r = h.rooms.get(String(m.code || '').toUpperCase().slice(0, 4));
        if (!r) return this.err('noroom', '방을 찾을 수 없어요. 판이 끝났거나 링크가 잘못됐어요.');
        if (this.room === r) return;
        this.leave();
        r.addHuman(this, nick, nick.includes('황근출'));
        break;
      }
      case 'rejoin': {
        const r = h.rooms.get(String(m.code || '').toUpperCase().slice(0, 4));
        const mem = r && r.members[m.slot | 0];
        if (!r || !mem || !mem.human || mem.key !== m.key) return this.err('noroom', '방이 사라졌어요.');
        this.leave();
        r.reattach(this, m.slot | 0);
        break;
      }
      case 'start': if (this.room) this.room.requestStart(this); break;
      case 'buy': if (this.room) this.room.buy(this, m.k); break;
      case 'again': if (this.room) this.room.again(this); break;
      case 'leave': this.leave(); break;
      case 'pong': if (typeof m.s === 'number') this.rtt = this.rtt * 0.6 + Math.min(2000, Math.max(0, now - m.s)) * 0.4; break;
      case 'ping': this.json({ t: 'pong', c: m.c }); break;
    }
  }

  leave() { if (this.room) this.room.remove(this, true) }

  onClose() {
    if (this.closed) return;
    this.closed = true;
    this.hub.conns.delete(this);
    if (this.ip) {
      const n = (this.hub.ipCount.get(this.ip) || 1) - 1;
      if (n <= 0) this.hub.ipCount.delete(this.ip); else this.hub.ipCount.set(this.ip, n);
    }
    if (this.room) this.room.remove(this, false);
  }
}

class Room {
  constructor(hub, code, priv) {
    this.hub = hub; this.code = code; this.priv = priv;
    this.members = new Array(MAX_PLAYERS).fill(null);
    this.phase = 'lobby';
    this.host = -1;
    this.deadline = priv ? 0 : hub.now() + hub.quickWait * 1000;
    this.game = null;
    this.goAt = 0;
    this.lastLobby = 0;
    this.lonelySince = 0;
    this.result = null;
    this.phaseAt = hub.now();      // 지금 단계에 들어온 때 (오래 놀면 방을 닫는다)
  }
  humanCount() { return this.members.filter(m => m && m.human).length }

  // 매칭에 알릴 방 요약
  summary(closed) {
    const now = this.hub.now(), g = this.game;
    let ends = 0;
    if (g && (this.phase === 'count' || this.phase === 'play')) ends = now + g.timeLeft * 1000 + (this.phase === 'count' ? Math.max(0, this.goAt - now) : 0);
    return {
      code: this.code, priv: this.priv, phase: closed ? 'closed' : this.phase,
      humans: this.humanCount(), ai: g && this.phase !== 'end' ? this.members.filter(m => m && !m.human).length : 0,
      dl: this.deadline, ends,
    };
  }
  changed(closed) { if (this.hub.onRoom) try { this.hub.onRoom(this.summary(closed)) } catch { } }
  setPhase(p) { this.phase = p; this.phaseAt = this.hub.now() }

  // 오래 방치된 방: 알리고 연결까지 닫는다
  shut(msg) {
    const s = JSON.stringify({ t: 'err', c: 'closed', m: msg });
    for (const m of this.online()) { const c = m.conn; c.send(s); c.room = null; try { c.ws.close(4001, 'closed') } catch { } }
    this.close();
  }
  online() { return this.members.filter(m => m && m.conn) }

  addHuman(c, nick, hgc) {
    let slot = -1, takeover = false;
    if (this.phase === 'lobby') slot = this.members.findIndex(m => !m);
    else {
      slot = this.members.findIndex(m => m && !m.human);
      takeover = slot >= 0;
      if (slot < 0 && this.phase === 'end') slot = this.members.findIndex(m => !m);
    }
    if (slot < 0) return c.err('full', '방이 꽉 찼어요 (최대 4명).');
    const key = Math.random().toString(36).slice(2, 12);
    const mem = { slot, nick, hgc, human: true, conn: c, key, offAt: 0 };
    this.members[slot] = mem;
    c.room = this; c.slot = slot;
    if (this.host < 0 || !this.members[this.host] || !this.members[this.host].human) this.host = slot;
    c.json({ t: 'room', code: this.code, priv: this.priv, slot, key });
    if (this.game && takeover && this.phase !== 'end') {
      const p = this.game.players[slot];
      p.nick = nick; p.hgc = hgc; p.human = true; p.ctl = null; p.queue.length = 0;
      this.game.events.push(['join', slot, nick, hgc ? 1 : 0]);
    }
    this.hub.log('join', this.code, slot, nick);
    if (this.phase === 'lobby') {
      this.sendLobby();
      if (!this.priv && this.humanCount() >= MAX_PLAYERS) this.startCount();
    } else if (this.phase === 'end') c.json(this.endMsg());
    else this.sendFull(c);
    this.changed();
  }

  reattach(c, slot) {
    const mem = this.members[slot];
    if (mem.conn && mem.conn !== c) { const old = mem.conn; old.room = null; try { old.ws.close(4000, 'replaced') } catch { } }
    mem.conn = c; mem.offAt = 0;
    c.room = this; c.slot = slot;
    c.json({ t: 'room', code: this.code, priv: this.priv, slot, key: mem.key });
    if (this.game && this.phase !== 'end') {
      const p = this.game.players[slot];
      p.ctl = null; p.queue.length = 0; p.human = true; p.ack = 0;
    }
    if (this.phase === 'lobby') this.sendLobby();
    else if (this.phase === 'end') c.json(this.endMsg());
    else this.sendFull(c);
  }

  // left=true: 스스로 나감, false: 연결이 끊김(다시 들어올 수 있음)
  remove(c, left) {
    const mem = this.members[c.slot];
    c.room = null;
    if (!mem || mem.conn !== c) return;
    mem.conn = null;
    mem.offAt = this.hub.now();
    if (this.phase === 'lobby') {
      if (left) this.members[c.slot] = null;
      this.fixHost();
      this.sendLobby();
    } else if (this.game && this.phase !== 'end') {
      const p = this.game.players[c.slot];
      p.ctl = new Bot(c.slot);            // AI가 대신 뛴다
      if (left) { mem.human = false; mem.key = null }
    } else if (left) {
      this.members[c.slot] = null;
      this.fixHost();
    }
    if (!this.online().length && this.phase === 'lobby' && !this.priv) return this.close();
    this.changed();
  }

  fixHost() {
    const h = this.members[this.host];
    if (h && h.human && (h.conn || this.phase !== 'lobby')) return;
    const next = this.members.find(m => m && m.human && m.conn);
    this.host = next ? next.slot : -1;
  }

  close() {
    for (const m of this.members) if (m && m.conn) { m.conn.room = null; m.conn = null }
    this.hub.rooms.delete(this.code);
    this.hub.log('room-', this.code);
    this.changed(true);
  }

  requestStart(c) {
    if (this.phase !== 'lobby') return;
    if (this.priv && c.slot !== this.host) return;
    this.startCount();
  }

  startCount() {
    if (this.phase !== 'lobby') return;
    const used = new Set(this.members.filter(Boolean).map(m => m.nick));
    const names = BOT_NAMES.filter(n => !used.has(n)).sort(() => Math.random() - 0.5);
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const m = this.members[i];
      if (m && m.human && !m.conn) this.members[i] = null;      // 로비에서 끊긴 사람은 빼고
      if (!this.members[i]) this.members[i] = { slot: i, nick: names.pop() || 'AI 해병', hgc: false, human: false, conn: null, key: null };
    }
    this.game = new Game(this.members.map(m => ({ slot: m.slot, nick: m.nick, hgc: m.hgc, human: m.human })), { dur: this.hub.dur });
    for (const m of this.members) if (m.human && !m.conn) this.game.players[m.slot].ctl = new Bot(m.slot);
    this.setPhase('count');
    this.goAt = this.hub.now() + COUNTDOWN * 1000;
    this.hub.log('start', this.code, this.humanCount());
    for (const m of this.online()) this.sendFull(m.conn);
    this.changed();
  }

  input(c, a) {
    if (this.phase !== 'play' || !this.game) return;
    const seq = a[0], mx = +a[1], mz = +a[2], b = a[3] | 0;
    if (!Number.isInteger(seq) || !Number.isFinite(mx) || !Number.isFinite(mz)) return;
    const p = this.game.players[c.slot];
    if (!p || p.ctl) return;
    this.game.push(c.slot, [Math.max(-1, Math.min(1, mx)), Math.max(-1, Math.min(1, mz)), b & 3, seq]);
  }

  buy(c, k) {
    if (this.phase !== 'play' || !UPS.includes(k)) return;
    this.game.buy(c.slot, k);
  }

  again(c) {
    if (this.phase !== 'end') return;
    if (!this.priv) {
      const m = this.members[c.slot]; const nick = m ? m.nick : '무명 해병', hgc = m && m.hgc;
      this.remove(c, true);
      if (this.hub.requeue) return c.json({ t: 'requeue' });     // 매칭부터 다시
      this.hub.quick(c, nick, hgc); return;
    }
    if (c.slot !== this.host) return;
    for (let i = 0; i < MAX_PLAYERS; i++) {
      const m = this.members[i];
      if (m && (!m.human || !m.conn)) this.members[i] = null;
    }
    this.setPhase('lobby'); this.game = null; this.result = null;
    this.fixHost();
    this.sendLobby();
    this.changed();
  }

  update(now) {
    const on = this.online().length;
    if (!on) {
      if (!this.lonelySince) this.lonelySince = now;
      if (now - this.lonelySince > 30000) return this.close();
    } else this.lonelySince = 0;
    if (this.phase === 'end' && now - this.phaseAt > 180000) return this.shut('시간이 지나 방을 닫았어요.');
    if (this.phase === 'lobby' && now - this.phaseAt > 900000) return this.shut('오래 기다려서 방을 닫았어요.');

    // 핑 (지연 측정 겸 연결 유지)
    for (const m of this.online()) {
      const c = m.conn;
      if (now - c.lastPing > 2000) { c.lastPing = now; c.json({ t: 'ping', s: now }) }
    }

    if (this.phase === 'lobby') {
      // 로비에서 끊긴 채 10초 지나면 자리 비우기
      let changed = false;
      for (let i = 0; i < MAX_PLAYERS; i++) {
        const m = this.members[i];
        if (m && !m.conn && now - m.offAt > 10000) { this.members[i] = null; changed = true }
      }
      if (changed) { this.fixHost(); if (!this.humanCount()) return this.close() }
      if (!this.priv && this.humanCount() && now >= this.deadline) return this.startCount();
      if (changed || now - this.lastLobby > 1000) this.sendLobby();
      return;
    }
    if (this.phase === 'count') {
      if (now >= this.goAt) {
        this.setPhase('play');
        for (const m of this.online()) m.conn.json({ t: 'go' });
        this.changed();
      }
      return;
    }
    if (this.phase === 'play') {
      const g = this.game;
      for (const m of this.members) {
        if (m.conn) g.players[m.slot].lag = Math.max(0, Math.min(8, Math.round((m.conn.rtt / 2 + 100) / 50)));
      }
      g.step();
      this.broadcast();
      if (g.over) {
        this.setPhase('end');
        this.result = g.ranking();
        this.hub.log('end', this.code, this.result.map(r => r.nick + ':' + r.score).join(' '));
        const msg = JSON.stringify(this.endMsg());
        for (const m of this.online()) m.conn.send(msg);
        // 끝난 뒤엔 AI 자리를 비워 둔다 (다음 판 로비에서 다시 채운다)
        this.changed();
      }
    }
  }

  endMsg() {
    return { t: 'end', priv: this.priv, host: this.host, code: this.code, r: (this.result || []).map(r => [r.slot, r.nick, r.score, r.human ? 1 : 0]) };
  }

  sendLobby() {
    this.lastLobby = this.hub.now();
    const wait = this.priv ? -1 : Math.max(0, Math.ceil((this.deadline - this.lastLobby) / 1000));
    const msg = JSON.stringify({
      t: 'lobby', code: this.code, priv: this.priv, host: this.host, wait,
      m: this.members.filter(Boolean).map(m => [m.slot, m.nick, m.conn ? 0 : 1, m.hgc ? 1 : 0]),
    });
    for (const m of this.online()) m.conn.send(msg);
  }

  playersArr() {
    return this.game.players.map(p => [
      p.slot, r2(p.x), r2(p.z), r2(p.rot),
      (p.stun > 0 ? 1 : 0) | (p.dash > 0 ? 2 : 0) | (p.imm > 0 ? 4 : 0) | (p.ctl ? 8 : 0),
      p.carry.join(''), p.stealT > 0 ? Math.round(p.stealT * 100) : 0,
    ]);
  }
  itemsArr() { return [...this.game.items.values()].map(it => [it.id, it.tier, r2(it.x), r2(it.z)]) }
  basesArr() { return this.game.bases.map(b => [b.n[0], b.n[1], b.n[2], b.lockUntil]) }
  me(slot) {
    const p = this.game.players[slot];
    return {
      a: p.ack, m: Math.floor(p.money), u: p.up, st: r3(p.stun), da: r3(p.dash), dc: r3(p.dashCd),
      dx: r3(p.dx), dz: r3(p.dz), kx: r3(p.kx), kz: r3(p.kz), im: r3(p.imm), lc: p.lockCdUntil,
    };
  }

  sendFull(c) {
    const g = this.game;
    c.json({
      t: 'full', code: this.code, priv: this.priv, slot: c.slot, phase: this.phase,
      cd: this.phase === 'count' ? Math.max(0, (this.goAt - this.hub.now()) / 1000) : 0,
      k: g.tick, end: g.endTick,
      m: this.members.map(m => [m.slot, m.nick, m.human ? 1 : 0, m.hgc ? 1 : 0]),
      p: this.playersArr(), it: this.itemsArr(), bs: this.basesArr(), me: this.me(c.slot),
    });
  }

  broadcast() {
    const g = this.game;
    const o = { t: 's', k: g.tick, p: this.playersArr() };
    if (g.itemsDirty) { o.it = this.itemsArr(); g.itemsDirty = false }
    if (g.basesDirty) { o.bs = this.basesArr(); g.basesDirty = false }
    if (g.events.length) { o.ev = g.events; }
    const head = JSON.stringify(o).slice(0, -1) + ',"me":';
    g.events = [];
    for (const m of this.members) if (m.conn) m.conn.send(head + JSON.stringify(this.me(m.slot)) + '}');
  }
}

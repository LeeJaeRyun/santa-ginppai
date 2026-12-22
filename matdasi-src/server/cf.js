// Cloudflare Workers 진입점. 방 하나 = Durable Object 하나라서, 같은 방 코드로 붙은 해병은 늘 같은 곳에서 만난다.
//   /ws?a=create            → 매칭(MatchDO)이 새 코드를 주고, 그 방으로
//   /ws?a=quick             → 매칭이 들어갈 공개 방(또는 새 코드)을 고르고, 그 방으로
//   /ws?a=join|rejoin&code= → 그 코드의 방으로 바로
// 방(RoomDO)은 server/hub.js의 Hub를 방 하나짜리로 돌리고, 상태가 바뀔 때마다 매칭에 알린다.
import { Hub, joinMin } from './hub.js';
import { ROOM_CHARS, MAX_PLAYERS, QUICK_WAIT } from '../shared/rules.js';

// 우리 사이트(배포·미리보기)와 로컬 개발에서만 붙게 한다
const ALLOW = /^https:\/\/santa-ginppai[a-z0-9-]*\.vercel\.app$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
// 지역 고정(locationHint)은 안 한다: 무료 플랜에서 한국 접속은 시애틀·도쿄 같은 곳으로 들어오기도 해서,
// 아시아로 고정하면 한국→시애틀→아시아로 돌아 오히려 느려졌다(282ms). 고정이 없으면 처음 연 사람 가까이에 뜬다.
const CODE = /^[A-Z0-9]{4}$/;
const JSON_H = { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' };

const matcher = (env) => env.MATCH.get(env.MATCH.idFromName('mm'));

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
      if (url.pathname === '/health') {
        const r = await matcher(env).fetch('https://match/stats');
        return new Response(await r.text(), { headers: JSON_H });
      }
      return new Response('맛다시 긴빠이 게임 서버', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    const origin = req.headers.get('origin');
    if (origin && !ALLOW.test(origin)) return new Response('forbidden', { status: 403 });

    const a = url.searchParams.get('a');
    let code = (url.searchParams.get('code') || '').toUpperCase();
    if (a === 'create' || a === 'quick') {
      const r = await matcher(env).fetch(`https://match/alloc?a=${a}`, { method: 'POST' });
      if (!r.ok) return new Response('busy', { status: 503 });
      code = (await r.json()).code;
    } else if (a !== 'join' && a !== 'rejoin') return new Response('bad request', { status: 400 });
    if (!CODE.test(code)) return new Response('bad code', { status: 400 });

    const room = env.ROOM.get(env.ROOM.idFromName(code));
    const h = new Headers(req.headers);
    h.set('x-room', code);
    return room.fetch(new Request(req, { headers: h }));
  },
};

// ---------- 방 하나 ----------
export class RoomDO {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env;
    this.hub = null;
    this.vc = 0;
  }

  setup(code) {
    if (this.hub) return;
    const env = this.env;
    this.hub = new Hub({
      code,
      maxRooms: 1,
      requeue: true,
      dur: env.DUR ? +env.DUR : undefined,
      quickWait: env.QUICK_WAIT ? +env.QUICK_WAIT : undefined,
      onRoom: (s) => this.report(s),
      log: (...a) => console.log('[room]', ...a),
    });
  }

  // 매칭에 상태 알리기. 순서가 뒤바뀌어 도착해도 v가 큰 것만 쓰인다.
  report(s) {
    s.v = Date.now() * 100 + (this.vc = (this.vc + 1) % 100);
    matcher(this.env).fetch('https://match/report', { method: 'POST', body: JSON.stringify(s) }).catch(() => { });
  }

  async fetch(req) {
    const code = req.headers.get('x-room');
    if (!code) return new Response('no room', { status: 400 });
    this.setup(code);
    const ip = req.headers.get('cf-connecting-ip') || '';
    if (!this.hub.canAccept(ip)) return new Response('too many connections', { status: 429 });
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    server.accept();
    this.hub.attach(server, { ip });
    return new Response(null, { status: 101, webSocket: client });
  }
}

// ---------- 매칭 (하나뿐) ----------
// 방 목록을 SQLite에 둔다. 방들이 상태를 알려 오고, 빠른 입장·방 만들기 때 코드를 골라 준다.
export class MatchDO {
  constructor(ctx, env) {
    this.env = env;
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS rooms (
      code TEXT PRIMARY KEY, priv INTEGER, phase TEXT, humans INTEGER, ai INTEGER,
      dl INTEGER, ends INTEGER, v INTEGER, at INTEGER)`);
    this.sql.exec('CREATE INDEX IF NOT EXISTS rooms_q ON rooms(priv, phase)');
    this.lastClean = 0;
  }

  one(q, ...b) { return this.sql.exec(q, ...b).toArray()[0] }

  async fetch(req) {
    const url = new URL(req.url);
    const now = Date.now();
    if (url.pathname === '/report') {
      const s = await req.json();
      if (!CODE.test(s.code || '')) return new Response('bad', { status: 400 });
      this.sql.exec(`INSERT INTO rooms (code, priv, phase, humans, ai, dl, ends, v, at) VALUES (?,?,?,?,?,?,?,?,?)
        ON CONFLICT(code) DO UPDATE SET priv=excluded.priv, phase=excluded.phase, humans=excluded.humans, ai=excluded.ai,
          dl=excluded.dl, ends=excluded.ends, v=excluded.v, at=excluded.at WHERE excluded.v > rooms.v`,
        s.code, s.priv ? 1 : 0, String(s.phase), s.humans | 0, s.ai | 0, +s.dl || 0, +s.ends || 0, +s.v || 0, now);
      return new Response('ok');
    }
    if (url.pathname === '/alloc') {
      this.clean(now);
      const a = url.searchParams.get('a');
      if (a === 'quick') {
        // 기다리는 공개 방 → AI가 섞인 진행 중 공개 방(joinMin 넘게 남음) → 새 방. hub.js의 quick()과 같은 순서
        let r = this.one(`SELECT code FROM rooms WHERE priv=0 AND phase='lobby' AND humans < ? AND dl > ? ORDER BY humans DESC LIMIT 1`,
          MAX_PLAYERS, now + 700);
        if (!r) r = this.one(`SELECT code FROM rooms WHERE priv=0 AND phase='play' AND ai > 0 AND ends > ? ORDER BY humans DESC LIMIT 1`,
          now + joinMin(this.env.DUR ? +this.env.DUR : 0) * 1000 + 500);
        if (r) {
          // 방이 다음 소식을 보내기 전에 몰려와도 넘치지 않게 미리 한 자리 센다
          this.sql.exec(`UPDATE rooms SET humans = humans + 1, ai = CASE WHEN phase='play' THEN ai - 1 ELSE ai END WHERE code = ?`, r.code);
          return Response.json({ code: r.code });
        }
        const code = this.newCode(now);
        if (!code) return new Response('busy', { status: 503 });
        const wait = (this.env.QUICK_WAIT ? +this.env.QUICK_WAIT : QUICK_WAIT) * 1000;
        this.sql.exec(`INSERT OR REPLACE INTO rooms (code, priv, phase, humans, ai, dl, ends, v, at) VALUES (?,0,'lobby',1,0,?,0,?,?)`,
          code, now + wait, now * 100, now);
        return Response.json({ code });
      }
      if (a === 'create') {
        const code = this.newCode(now);
        if (!code) return new Response('busy', { status: 503 });
        this.sql.exec(`INSERT OR REPLACE INTO rooms (code, priv, phase, humans, ai, dl, ends, v, at) VALUES (?,1,'lobby',0,0,0,0,?,?)`,
          code, now * 100, now);
        return Response.json({ code });
      }
      return new Response('bad', { status: 400 });
    }
    if (url.pathname === '/stats') {
      const r = this.one(`SELECT count(*) AS rooms, coalesce(sum(humans), 0) AS players FROM rooms WHERE phase != 'closed' AND at > ?`, now - 1800000);
      return Response.json({ ok: true, rooms: r.rooms, players: r.players });
    }
    return new Response('not found', { status: 404 });
  }

  // 쓰는 중이 아닌 코드 하나 (예약만 하고 1분 넘게 안 온 코드, 닫힌 방 코드는 다시 쓴다)
  newCode(now) {
    const buf = new Uint8Array(4);
    for (let k = 0; k < 40; k++) {
      crypto.getRandomValues(buf);
      let s = '';
      for (const b of buf) s += ROOM_CHARS[b % ROOM_CHARS.length];
      const r = this.one('SELECT phase, humans, at FROM rooms WHERE code = ?', s);
      if (!r || r.phase === 'closed' || (r.at < now - 60000 && r.phase === 'lobby' && r.humans === 0)) return s;
    }
    return null;
  }

  // 1분에 한 번: 닫힌 지 10분 지난 방, 손님이 안 온 예약, 30분 넘게 소식 없는 방을 지운다
  clean(now) {
    if (now - this.lastClean < 60000) return;
    this.lastClean = now;
    this.sql.exec(`DELETE FROM rooms WHERE (phase='closed' AND at < ?) OR (humans = 0 AND phase='lobby' AND at < ?) OR at < ?`,
      now - 600000, now - 60000, now - 1800000);
  }
}

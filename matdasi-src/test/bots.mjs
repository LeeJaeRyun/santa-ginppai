// 서버 통합 시험: 진짜 웹소켓 클라이언트로 방 만들기·초대 입장·재접속·빠른 입장을 끝까지 돌려 본다.
//   MATDASI_DUR=15 MATDASI_WAIT=2 node server/dev.js   (다른 창)
//   node test/bots.mjs [ws://localhost:8790/ws]
// Cloudflare 서버(방마다 따로 뜸)도 같은 시험으로 본다:
//   npx wrangler dev --var DUR:15 --var QUICK_WAIT:2   → node test/bots.mjs ws://localhost:8787/ws
import WebSocket from 'ws';

const URL_ = process.argv[2] || 'ws://localhost:8790/ws';
// 실서버(3분 판)에 돌릴 때는 END_MS=240000 처럼 판 끝 대기를 늘린다
const END_MS = +process.env.END_MS || 120000;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ };

class Client {
  constructor(name) {
    this.name = name; this.msgs = []; this.waiters = [];
    this.seq = 0; this.snaps = 0; this.room = null; this.ended = null; this.lastSnap = null;
  }
  // a: create | join | rejoin | quick (Cloudflare는 이걸로 방을 고른다)
  open(a, code) {
    const url = URL_ + (URL_.includes('?') ? '&' : '?') + 'a=' + a + (code ? '&code=' + code : '');
    return new Promise((res, rej) => {
      this.ws = new WebSocket(url, { headers: { origin: 'http://localhost:8790' } });
      this.ws.on('open', res); this.ws.on('error', rej);
      this.ws.on('message', (d) => {
        const m = JSON.parse(d.toString());
        if (m.t === 'ping') return this.send({ t: 'pong', s: m.s });
        if (m.t === 's') { this.snaps++; this.lastSnap = m }
        if (m.t === 'room') this.room = m;
        if (m.t === 'end') this.ended = m;
        this.msgs.push(m);
        this.waiters = this.waiters.filter(w => !(w.f(m) && (w.res(m), true)));
      });
    });
  }
  send(o) { this.ws.send(JSON.stringify(o)) }
  wait(f, ms = 8000) {
    const hit = this.msgs.find(f);
    if (hit) return Promise.resolve(hit);
    return new Promise((res, rej) => {
      const w = { f, res };
      this.waiters.push(w);
      setTimeout(() => rej(new Error(this.name + ' timeout')), ms);
    });
  }
  // 무작위로 돌아다니며 박치기
  drive() {
    let a = Math.random() * 6.28;
    this.iv = setInterval(() => {
      a += (Math.random() - 0.5) * 0.6;
      this.ws.readyState === 1 && this.ws.send(JSON.stringify([++this.seq, Math.sin(a), Math.cos(a), Math.random() < 0.05 ? 1 : 0]));
      if (Math.random() < 0.01) this.send({ t: 'buy', k: ['spd', 'bag', 'lck'][Math.floor(Math.random() * 3)] });
    }, 50);
  }
  stop() { clearInterval(this.iv) }
  close() { this.stop(); this.ws.close() }
}

async function main() {
  // 1) 방 만들기 → 초대 코드로 입장 → 방장이 시작
  const A = new Client('A'), B = new Client('B');
  await A.open('create');
  A.send({ t: 'create', nick: '방장해병' });
  const room = await A.wait(m => m.t === 'room');
  ok(room.priv && room.code.length === 4, '방 만들기: 코드 ' + room.code);
  await B.open('join', room.code);
  B.send({ t: 'join', code: room.code.toLowerCase(), nick: '친구해병' });
  await B.wait(m => m.t === 'room');
  const lob = await A.wait(m => m.t === 'lobby' && m.m.length === 2);
  ok(lob.host === room.slot, '로비에 둘, 방장 표시');
  B.send({ t: 'start' });                           // 방장이 아니면 무시
  await sleep(300);
  ok(!A.msgs.some(m => m.t === 'full'), '방장 아닌 사람의 시작은 무시');
  A.send({ t: 'start' });
  const full = await B.wait(m => m.t === 'full');
  ok(full.m.length === 4 && full.m.filter(x => x[2] === 0).length === 2, '빈 두 자리를 AI가 채움');
  await A.wait(m => m.t === 'go', 5000);
  A.drive(); B.drive();
  await sleep(3000);
  ok(A.snaps > 40 && B.snaps > 40, `스냅샷 수신 A=${A.snaps} B=${B.snaps}`);
  const meA = A.lastSnap.me;
  ok(meA.a > 30, '입력 확인 번호(ack) 진행: ' + meA.a);

  // 2) B 연결 끊김 → AI가 대신 → 같은 열쇠로 재접속
  const bRoom = B.room;
  B.close();
  await sleep(600);
  const fl = A.lastSnap.p.find(p => p[0] === bRoom.slot)[4];
  ok(fl & 8, '끊긴 해병은 AI가 대신 뜀');
  const B2 = new Client('B2');
  await B2.open('rejoin', bRoom.code);
  B2.send({ t: 'rejoin', code: bRoom.code, slot: bRoom.slot, key: bRoom.key });
  const f2 = await B2.wait(m => m.t === 'full');
  ok(f2.slot === bRoom.slot, '재접속하면 같은 자리로');
  B2.drive();
  await sleep(500);
  ok(!(A.lastSnap.p.find(p => p[0] === bRoom.slot)[4] & 8), '재접속 뒤 AI 손 뗌');

  // 3) 진행 중인 초대 방에 또 들어오면 AI 자리를 이어받음
  const C = new Client('C');
  await C.open('join', room.code);
  C.send({ t: 'join', code: room.code, nick: '늦은해병' });
  const fc = await C.wait(m => m.t === 'full');
  ok(fc.m.filter(x => x[2] === 1).length === 3, '진행 중 입장: AI 자리 이어받기');
  C.drive();

  // 4) 빠른 입장 혼자 → AI와 시작
  const Q = new Client('Q');
  await Q.open('quick');
  Q.send({ t: 'quick', nick: '혼자해병' });
  const qr = await Q.wait(m => m.t === 'room');
  ok(!qr.priv, '빠른 입장 방 배정 ' + qr.code);
  await Q.wait(m => m.t === 'lobby');
  const qf = await Q.wait(m => m.t === 'full', 15000);
  ok(qf.m.filter(x => x[2] === 0).length === 3, '빠른 입장 혼자: AI 셋과 시작');
  await Q.wait(m => m.t === 'go', 5000);
  Q.drive();

  // 4-1) 진행 중인 빠른 입장 방이 있으면 다음 사람은 그 방 AI 자리로 (매칭이 방을 기억하는지)
  await sleep(500);
  const P = new Client('P');
  await P.open('quick');
  P.send({ t: 'quick', nick: '합류해병' });
  const pr = await P.wait(m => m.t === 'room');
  const pf = await P.wait(m => m.t === 'full');
  ok(pr.code === qr.code && pf.m.filter(x => x[2] === 1).length === 2, `빠른 입장 합류: 같은 방 ${pr.code}, 사람 둘`);
  P.drive();

  // 4-2) 없는 방 코드
  const N = new Client('N');
  await N.open('join', 'ZZZZ');
  N.send({ t: 'join', code: 'ZZZZ', nick: '길잃은해병' });
  const ne = await N.wait(m => m.t === 'err');
  ok(ne.c === 'noroom', '없는 방 코드는 noroom');
  N.close();

  // 5) 끝까지
  const end = await A.wait(m => m.t === 'end', END_MS);
  ok(end.r.length === 4, '판 끝: ' + end.r.map(r => `${r[1]}:${r[2]}`).join(' '));
  await B2.wait(m => m.t === 'end', 5000); await C.wait(m => m.t === 'end', 5000);
  ok(true, '셋 다 결과 받음');
  // 한 판 더: 방장이 로비로
  A.send({ t: 'again' });
  const l2 = await C.wait(m => m.t === 'lobby' && m.m.length === 3, 5000);
  ok(l2.m.length === 3, '한 판 더: 사람 셋이 로비로, AI는 빠짐');
  await Q.wait(m => m.t === 'end', END_MS);
  ok(true, '빠른 입장 판도 끝까지');
  // 공개 방 한 판 더: 로컬 서버는 바로 새 자리, Cloudflare는 매칭부터 다시(requeue)
  Q.msgs.length = 0;
  Q.send({ t: 'again' });
  const qa = await Q.wait(m => m.t === 'room' || m.t === 'requeue', 5000);
  ok(true, '빠른 입장 한 판 더: ' + qa.t);
  for (const c of [A, B2, C, Q, P]) c.close();
  console.log(fail ? `\n${fail}개 실패` : '\n모두 통과');
  process.exit(fail ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(1) });

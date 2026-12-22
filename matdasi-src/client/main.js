// 맛다시 긴빠이: 화면 흐름(메뉴 → 로비 → 판 → 결과), 서버 메시지, 내 움직임 예측, 남 움직임 보간, HUD
import { View } from './view.js';
import { Input } from './input.js';
import { Net } from './net.js';
import { sfx, unlockAudio, toggleMute, isMuted } from './audio.js';
import { Hub } from '../server/hub.js';
import { moveStep, inBase } from '../shared/sim.js';
import { TICK, DT, ITEMS, UPS, UP_NAMES, COST, BAG, LOCK, DASH_CD, LOCK_CD, COLORS, BASES, cleanNick, MAX_PLAYERS } from '../shared/rules.js';
import { lerp, lerpAngle } from './lib.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const local = /^(localhost|127\.0\.0\.1|192\.168\.|10\.)/.test(location.hostname);
const SERVER = params.get('server')
  || (local ? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws` : (document.querySelector('meta[name=matdasi-server]') || {}).content);
// 서버 주소에 할 일과 방 코드를 붙인다 (Cloudflare는 이걸 보고 방을 고른다. 로컬 서버는 무시)
const wsUrl = (a, code) => SERVER + (SERVER.includes('?') ? '&' : '?') + 'a=' + a + (code ? '&code=' + encodeURIComponent(code) : '');
const TOUCH = matchMedia('(pointer: coarse)').matches;
document.body.classList.toggle('touch', TOUCH);

const store = {
  get(k) { try { return localStorage.getItem(k) } catch { return null } },
  set(k, v) { try { localStorage.setItem(k, v) } catch { } },
};
const sess = {
  get() { try { return JSON.parse(sessionStorage.getItem('matdasi-s') || 'null') } catch { return null } },
  set(v) { try { v ? sessionStorage.setItem('matdasi-s', JSON.stringify(v)) : sessionStorage.removeItem('matdasi-s') } catch { } },
};

// ---------- 상태 ----------
const S = {
  phase: 'menu',       // menu | connecting | lobby | count | play | end
  room: null,          // {code, priv, slot, key}
  offline: false,
  lobby: null,
  retry: 0,
  wantRoom: false,     // 연결이 끊기면 다시 붙어야 하는지
  lastMode: null,
};
let G = null;          // 진행 중인 판 (클라이언트 쪽)
let localHub = null;

const view = new View($('stage'), $('labels'));
view.onQuality = (q, fps) => console.log('[matdasi] 그래픽', q, fps.toFixed(0) + 'fps');
const input = new Input($('stage'), $('joy'), (k) => buy(k));
const net = new Net(onMsg, onDrop);

// ---------- 메뉴 ----------
const nickEl = $('nick');
nickEl.value = store.get('matdasi-nick') || store.get('ginppai-nick') || '';
const invite = (params.get('r') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
if (invite.length === 4) {
  $('invite').hidden = false;
  $('inviteCode').textContent = invite;
}
function myNick() {
  let n = cleanNick(nickEl.value);
  if (!n) { n = '해병' + (100 + Math.floor(Math.random() * 900)); nickEl.value = n }
  store.set('matdasi-nick', n);
  return n;
}
function show(id) {
  for (const el of document.querySelectorAll('.screen')) el.hidden = el.id !== id;
}
function setPhase(p) {
  S.phase = p;
  document.body.dataset.phase = p;
  input.enabled = p === 'play';
  if (p !== 'play') input.reset();
  $('hud').hidden = !(p === 'play' || p === 'count');
  if (p === 'menu') show('menu');
  else if (p === 'connecting') show('connecting');
  else if (p === 'lobby') show('lobby');
  else if (p === 'end') show('end');
  else show('');
}
function menuMsg(m) { $('menuMsg').textContent = m || ''; $('menuMsg').hidden = !m }

async function go(mode, code) {
  unlockAudio();
  menuMsg('');
  const nick = myNick();
  S.lastMode = mode;
  setPhase('connecting');
  $('connMsg').textContent = '서버에 연결하는 중…';
  const msg = mode === 'quick' ? { t: 'quick', nick } : mode === 'create' ? { t: 'create', nick } : { t: 'join', code, nick };
  try {
    if (!SERVER || params.get('offline')) throw new Error('no server');
    await net.connect(wsUrl(mode, code));
    S.offline = false;
  } catch (e) {
    if (mode !== 'quick') { setPhase('menu'); return menuMsg('서버에 연결할 수 없어요. 잠시 뒤에 다시 해 주세요.') }
    // 빠른 입장은 브라우저 안에서 AI와 연습 판
    localHub = localHub || new Hub({ quickWait: 0, maxPerIp: 99 });
    await net.local(localHub);
    S.offline = true;
  }
  S.wantRoom = true;
  S.retry = 0;
  net.send(msg);
}

$('bQuick').onclick = () => { S.requeue = 0; go('quick') };
$('bCreate').onclick = () => go('create');
$('bJoin').onclick = () => {
  const code = $('code').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length !== 4) return menuMsg('방 코드 4자리를 넣어 주세요.');
  go('join', code);
};
$('bInvite').onclick = () => go('join', invite);
$('code').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('bJoin').click() });
nickEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') (invite.length === 4 ? $('bInvite') : $('bQuick')).click() });
$('bCancel').onclick = () => leaveToMenu();
$('mute').onclick = () => { unlockAudio(); $('mute').classList.toggle('off', toggleMute()) };
$('mute').classList.toggle('off', isMuted());
addEventListener('pointerdown', unlockAudio, { once: true });

function leaveToMenu(msg) {
  S.wantRoom = false;
  if (net.open) net.send({ t: 'leave' });
  net.close();
  S.room = null; sess.set(null); G = null;
  view.setPlayers([], -1);
  if (invite && location.search) history.replaceState(null, '', location.pathname);
  setPhase('menu');
  menuMsg(msg || '');
}

// ---------- 로비 ----------
function inviteUrl(code) { return `${location.origin}/matdasi?r=${code}` }
$('bLeave').onclick = () => leaveToMenu();
$('bStart').onclick = () => { unlockAudio(); net.send({ t: 'start' }) };
$('bShare').onclick = async () => {
  const url = inviteUrl(S.room.code);
  const text = `맛다시 긴빠이 같이 하자! 방 코드 ${S.room.code}`;
  if (navigator.share) { try { await navigator.share({ title: '맛다시 긴빠이', text, url }); return } catch { } }
  copyLink();
};
$('bCopy').onclick = copyLink;
async function copyLink() {
  const url = inviteUrl(S.room.code);
  let ok = false;
  try { await navigator.clipboard.writeText(url); ok = true } catch { }
  if (!ok) { const el = $('lLink'); el.focus(); el.select(); try { ok = document.execCommand('copy') } catch { } }
  toast(ok ? '초대 링크를 복사했어요. 친구에게 보내세요!' : '링크를 길게 눌러 복사해 주세요.', 'lobby');
}

function renderLobby(m) {
  S.lobby = m;
  setPhase('lobby');
  $('lCode').textContent = m.code;
  $('lLink').value = inviteUrl(m.code);
  $('lPriv').hidden = !m.priv;
  $('lQuick').hidden = m.priv;
  const me = S.room && S.room.slot;
  const list = $('lList');
  list.innerHTML = '';
  for (let i = 0; i < MAX_PLAYERS; i++) {
    const mm = m.m.find(x => x[0] === i);
    const li = document.createElement('li');
    li.style.setProperty('--c', COLORS[i]);
    if (mm) {
      li.innerHTML = `<b></b><span></span>`;
      li.querySelector('b').textContent = mm[1];
      li.querySelector('span').textContent = [i === me ? '나' : '', i === m.host && m.priv ? '방장' : '', mm[2] ? '연결 끊김' : ''].filter(Boolean).join(' · ');
    } else {
      li.className = 'empty';
      li.innerHTML = '<b>빈자리</b><span>시작하면 AI 해병이 채워요</span>';
    }
    list.appendChild(li);
  }
  const host = m.priv && m.host === me;
  $('bStart').hidden = m.priv ? !host : false;
  $('bStart').textContent = m.priv ? '시작하기' : '바로 시작';
  $('lHostWait').hidden = !m.priv || host;
  $('lWait').textContent = m.wait > 0 ? `다른 해병을 찾는 중… ${m.wait}초 뒤 시작` : '곧 시작해요';
  $('lOffline').hidden = !S.offline;
}

// ---------- 서버 메시지 ----------
function onMsg(data) {
  let m;
  try { m = JSON.parse(data) } catch { return }
  switch (m.t) {
    case 'ping': net.send({ t: 'pong', s: m.s }); break;
    case 'room':
      S.requeue = 0;
      S.room = { code: m.code, priv: m.priv, slot: m.slot, key: m.key };
      if (!S.offline) sess.set(S.room);
      S.retry = 0;
      hideConn();
      history.replaceState(null, '', m.priv ? `${location.pathname}?r=${m.code}` : location.pathname);
      break;
    case 'lobby': G = null; view.setPlayers([], -1); renderLobby(m); break;
    case 'full': startGame(m); break;
    case 'go':
      if (G) { G.playing = true; G.acc = 0; setPhase('play'); bigText('긴빠이 개시!', 900); sfx.beep(true) }
      break;
    case 's': if (G) onSnap(m); break;
    case 'end': endGame(m); break;
    case 'requeue': requeue(); break;      // 공개 방 한 판 더: 매칭부터 다시
    case 'err':
      if (m.c === 'requeue') requeue();
      else if (m.c === 'noroom' || m.c === 'full' || m.c === 'busy' || m.c === 'closed') leaveToMenu(m.m);
      else toast(m.m || '오류');
      break;
  }
}

// 빠른 입장 자리를 다시 찾는다 (매칭이 고른 방이 그새 찼거나 시작했을 때)
function requeue() {
  S.wantRoom = false;
  if ((S.requeue = (S.requeue || 0) + 1) > 3) return leaveToMenu('서버가 붐벼요. 잠시 뒤에 다시 해 주세요.');
  go('quick');
}

// 연결이 끊겼을 때: 방에 있었다면 다시 붙는다
function onDrop() {
  if (!S.wantRoom) return;
  if (S.offline) return leaveToMenu('연습 판이 끝났어요.');
  if (!S.room) { setPhase('menu'); return menuMsg('연결이 끊겼어요. 다시 해 주세요.') }
  showConn('연결이 끊겼어요. 다시 연결하는 중…');
  reconnect();
}
async function reconnect() {
  while (S.wantRoom && S.room && S.retry < 10) {
    const wait = Math.min(8000, 400 * 2 ** S.retry++);
    await new Promise(r => setTimeout(r, wait));
    if (!S.wantRoom || net.open) return;
    try {
      await net.connect(wsUrl('rejoin', S.room.code), 5000);
      net.send({ t: 'rejoin', code: S.room.code, slot: S.room.slot, key: S.room.key });
      return;
    } catch { }
  }
  if (S.wantRoom) { hideConn(); leaveToMenu('서버와 연결이 끊겼어요.') }
}
function showConn(t) { $('conn').hidden = false; $('conn').textContent = t }
function hideConn() { $('conn').hidden = true }

// ---------- 판 ----------
function startGame(m) {
  hideConn();
  const slot = m.slot;
  const ps = [];
  for (const p of m.p) ps[p[0]] = p;
  G = {
    slot, members: m.m, endTick: m.end, tick: m.k,
    snaps: [{ k: m.k, ps }], items: m.it, bases: m.bs, me: m.me,
    pred: null, prevX: 0, prevZ: 0, corrX: 0, corrZ: 0, pending: [], seq: (G && G.slot === slot ? G.seq : 0), acc: 0,
    clockOff: null, playing: m.phase === 'play', moods: null, hud: 0, alertAt: 0,
  };
  const me = ps[slot];
  G.pred = fromServer(me, m.me);
  G.prevX = G.pred.x; G.prevZ = G.pred.z;
  view.setPlayers(m.m, slot);
  view.setItems(m.it);
  view.setBases(m.bs, m.k, scores(), nicks());
  buildHud();
  $('offline').hidden = !S.offline;
  if (m.phase === 'count') {
    setPhase('count');
    countdown(m.cd);
  } else {
    setPhase('play');
    toast('판에 들어왔어요! 맛다시를 관물대로 날라요.');
  }
}

function fromServer(p, me) {
  return {
    slot: p[0], x: p[1], z: p[2], rot: p[3], stun: me.st, dash: me.da, dashCd: me.dc, dx: me.dx, dz: me.dz,
    kx: me.kx, kz: me.kz, imm: me.im, carry: [...p[5]].map(Number), up: me.u,
  };
}
const scores = () => G.bases.map(b => b[0] * ITEMS[0].pts + b[1] * ITEMS[1].pts + b[2] * ITEMS[2].pts);
const nicks = () => { const a = []; for (const m of G.members) a[m[0]] = m[1]; return a };
const world = () => ({ tick: G.tick, bases: G.bases.map(b => ({ lockUntil: b[3] })) });

function serverTick() {
  if (G.clockOff === null) return G.tick;
  return (performance.now() - G.clockOff) * TICK / 1000;
}

function onSnap(s) {
  const now = performance.now();
  const sample = now - s.k * 1000 / TICK;
  if (G.clockOff === null || sample < G.clockOff) G.clockOff = sample;
  else G.clockOff += (sample - G.clockOff) * 0.01;
  if (!G.playing) { G.playing = true; setPhase('play') }
  G.tick = s.k;
  const ps = [];
  for (const p of s.p) ps[p[0]] = p;
  G.snaps.push({ k: s.k, ps });
  if (G.snaps.length > 40) G.snaps.shift();
  if (s.it) { G.items = s.it; view.setItems(s.it) }
  if (s.bs) { G.bases = s.bs }
  view.setBases(G.bases, s.k, scores(), nicks());
  G.me = s.me;
  // 내 움직임 맞추기: 서버가 처리한 데까지 버리고, 남은 입력을 다시 적용
  const pend = G.pending;
  while (pend.length && pend[0][0] <= s.me.a) pend.shift();
  const old = G.pred;
  const np = fromServer(ps[G.slot], s.me);
  const w = world();
  for (const q of pend) moveStep(np, [q[1], q[2], q[3]], w);
  const dx = np.x - old.x, dz = np.z - old.z;
  G.prevX += dx; G.prevZ += dz;
  G.corrX -= dx; G.corrZ -= dz;
  if (Math.hypot(G.corrX, G.corrZ) > 2.5) { G.corrX = G.corrZ = 0; G.prevX = np.x; G.prevZ = np.z }
  G.pred = np;
  if (s.ev) for (const e of s.ev) onEvent(e);
}

function clientTick() {
  const inp = input.sample();
  const p = G.pred;
  G.prevX = p.x; G.prevZ = p.z;
  if ((inp[2] & 1) && p.dashCd <= 0 && p.stun <= 0) sfx.dash();
  if ((inp[2] & 2) && !inBase(p.x, p.z, G.slot, 0.3)) { inp[2] &= ~2; toast('잠금은 내 관물대 안에서만 돼요.') }
  moveStep(p, inp, world());
  const seq = ++G.seq;
  G.pending.push([seq, inp[0], inp[1], inp[2]]);
  if (G.pending.length > 60) G.pending.shift();
  net.raw(JSON.stringify([seq, inp[0], inp[1], inp[2]]));
}

function buy(k) {
  if (!G || S.phase !== 'play') return;
  unlockAudio();
  const i = UPS.indexOf(k), lv = G.me.u[i], c = COST[k][lv];
  if (c === undefined) return toast(`${UP_NAMES[k]}은 이미 최고예요.`);
  if (G.me.m < c) return toast(`돈이 모자라요 (${UP_NAMES[k]} ${c}).`);
  net.send({ t: 'buy', k });
}

// 남 해병 위치: 조금 과거를 보간해서 부드럽게
const INTERP = 2.4;
function remoteState(slot, rt) {
  const sn = G.snaps;
  let a = sn[0], b = null;
  for (let i = sn.length - 1; i >= 0; i--) if (sn[i].k <= rt) { a = sn[i]; b = sn[i + 1] || null; break }
  const pa = a.ps[slot];
  if (!pa) return null;
  let x = pa[1], z = pa[2], rot = pa[3];
  if (b && b.ps[slot]) {
    const pb = b.ps[slot], f = Math.min(1, (rt - a.k) / (b.k - a.k));
    x = lerp(pa[1], pb[1], f); z = lerp(pa[2], pb[2], f); rot = lerpAngle(pa[3], pb[3], f);
  }
  return { slot, x, z, rot, flags: pa[4], carry: pa[5], steal: pa[6] };
}

function frameState(dt) {
  if (!G) return { ps: [], follow: null, tick: 0 };
  const latest = G.snaps[G.snaps.length - 1];
  const rt = serverTick() - INTERP;
  const ps = [];
  for (const m of G.members) {
    const slot = m[0];
    if (slot === G.slot) continue;
    const st = remoteState(slot, rt);
    if (st) ps.push(st);
  }
  // 나
  const p = G.pred, a = Math.min(1, G.acc / DT);
  const k = Math.exp(-10 * dt);
  G.corrX *= k; G.corrZ *= k;
  const lp = latest.ps[G.slot];
  const mine = {
    slot: G.slot, x: lerp(G.prevX, p.x, a) + G.corrX, z: lerp(G.prevZ, p.z, a) + G.corrZ, rot: p.rot,
    flags: (p.stun > 0 ? 1 : 0) | (p.dash > 0 ? 2 : 0) | (p.imm > 0 ? 4 : 0) | (lp ? lp[4] & 8 : 0),
    carry: lp ? lp[5] : '', steal: lp ? lp[6] : 0,
  };
  ps.push(mine);
  G.mine = mine;
  return { ps, follow: S.phase === 'end' ? null : { x: mine.x, z: mine.z }, tick: serverTick(), moods: G.moods };
}

// ---------- 사건 ----------
function posOf(slot) {
  if (!G) return [0, 0];
  if (slot === G.slot && G.mine) return [G.mine.x, G.mine.z];
  const st = remoteState(slot, serverTick() - INTERP);
  return st ? [st.x, st.z] : [0, 0];
}
const nickOf = (slot) => { const m = G && G.members.find(x => x[0] === slot); return m ? m[1] : '?' };

function onEvent(e) {
  const me = G.slot;
  switch (e[0]) {
    case 'hit': {
      const [x, z] = posOf(e[2]);
      view.hit(x, z, e[1] === me || e[2] === me);
      if (e[2] === me) { sfx.hit(); toast(e[3] ? `${nickOf(e[1])}에게 박치기 당했다! 맛다시 ${e[3]}개를 떨어뜨렸다` : `${nickOf(e[1])}에게 박치기 당했다!`, 'bad') }
      else if (e[1] === me) { sfx.hit(); pop(x, z, e[3] ? '박치기! 털어라!' : '박치기!', 'good') }
      break;
    }
    case 'pick': if (e[1] === me) sfx.pick(e[2]); break;
    case 'dep': {
      const [bx, bz] = BASES[e[1]];
      view.sparkle(bx, bz, e[1] === me ? 0xffd84a : 0xffffff);
      if (e[1] === me) { sfx.dep(e[2]); pop(bx, bz, `+${e[2]}점`, 'good') }
      break;
    }
    case 'stl': {
      const [x, z] = posOf(e[1]);
      if (e[1] === me) { sfx.steal(); pop(x, z, `긴빠이! +${ITEMS[e[3]].pts}`, 'good') }
      if (e[2] === me) {
        sfx.robbed();
        const now = performance.now();
        if (now - G.alertAt > 2500) { G.alertAt = now; toast(`${nickOf(e[1])}이(가) 내 관물대를 털고 있다! 박치기하거나 잠가라!`, 'bad') }
        document.body.classList.remove('robbed'); void document.body.offsetWidth; document.body.classList.add('robbed');
      }
      break;
    }
    case 'lock': {
      const [bx, bz] = BASES[e[1]];
      view.sparkle(bx, bz, 0x9fd8ff);
      if (e[1] === me) { sfx.lock(); toast(`관물대 잠금! ${LOCK[G.me.u[2]]}초 동안 아무도 못 들어와요.`) }
      break;
    }
    case 'buy':
      if (e[1] === me) { sfx.buy(); toast(`${UP_NAMES[UPS[e[2]]]} ${e[3] + 1}단계!`, 'good') }
      break;
    case 'leg': sfx.legend(); toast('전설의 맛다시가 보급창고에 떨어졌다! (10점)', 'gold'); break;
    case 'join': {
      const m = G.members.find(x => x[0] === e[1]);
      if (m) { m[1] = e[2]; m[2] = 1 }
      view.setNick(e[1], e[2], true);
      if (e[1] !== me) toast(`${e[2]} 해병이 AI 자리를 이어받았다!`);
      break;
    }
  }
}

// ---------- 결과 ----------
function endGame(m) {
  S.endMsg = m;
  if (G) {
    G.playing = false;
    G.moods = {};
    const top = m.r[0];
    for (const r of m.r) G.moods[r[0]] = r === top ? 'win' : 'lose';
  }
  setPhase('end');
  const myRank = m.r.findIndex(r => r[0] === (S.room && S.room.slot));
  const mine = m.r[myRank];
  $('eTitle').textContent = myRank === 0 ? '1등! 긴빠이 왕' : myRank > 0 ? `${myRank + 1}등` : '판 끝';
  $('eSub').textContent = mine ? `내 관물대 ${mine[2]}점` : '';
  const list = $('eList');
  list.innerHTML = '';
  m.r.forEach((r, i) => {
    const li = document.createElement('li');
    li.style.setProperty('--c', COLORS[r[0]]);
    li.className = r[0] === (S.room && S.room.slot) ? 'me' : '';
    li.innerHTML = `<em>${i + 1}</em><b></b><span>${r[2]}점</span>`;
    li.querySelector('b').textContent = r[1] + (r[3] ? '' : ' (AI)');
    list.appendChild(li);
  });
  const host = m.priv && m.host === (S.room && S.room.slot);
  $('bAgain').hidden = m.priv && !host;
  $('bAgain').textContent = m.priv ? '같은 방에서 한 판 더' : '한 판 더';
  $('eHostWait').hidden = !m.priv || host;
  if (myRank === 0) sfx.win(); else sfx.lose();
}
$('bAgain').onclick = () => {
  if (S.offline) { leaveToMenu(); return go('quick') }
  net.send({ t: 'again' });
};
$('bMenu').onclick = () => leaveToMenu();

// ---------- HUD ----------
function buildHud() {
  const ups = $('ups');
  ups.innerHTML = '';
  UPS.forEach((k, i) => {
    const b = document.createElement('button');
    b.className = 'up';
    b.innerHTML = `<i>${['👟', '🎒', '🔒'][i]}</i><b>${UP_NAMES[k]}</b><span></span>${TOUCH ? '' : `<kbd>${i + 1}</kbd>`}`;
    input.bindButton(b, () => buy(k));
    b.addEventListener('click', (e) => { e.preventDefault() });
    ups.appendChild(b);
  });
}
input.bindButton($('bDash'), () => { input.dashLatch = true });
input.bindButton($('bLock'), () => { input.lockLatch = true });

function updateHud() {
  if (!G) return;
  const tick = serverTick();
  const left = Math.max(0, Math.ceil((G.endTick - (G.playing ? tick : G.tick)) / TICK));
  const tEl = $('timer');
  tEl.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  tEl.classList.toggle('hurry', left <= 15 && S.phase === 'play');
  // 점수판
  const sc = scores(), ns = nicks();
  const order = G.members.map(m => m[0]).sort((a, b) => sc[b] - sc[a] || a - b);
  const board = $('board');
  const html = order.map(s => `<li style="--c:${COLORS[s]}" class="${s === G.slot ? 'me' : ''}"><b>${esc(ns[s] || '')}</b><span>${sc[s]}</span></li>`).join('');
  if (board.dataset.h !== html) { board.innerHTML = html; board.dataset.h = html }
  // 돈·업그레이드
  const me = G.me;
  $('money').textContent = me.m;
  [...$('ups').children].forEach((b, i) => {
    const k = UPS[i], lv = me.u[i], c = COST[k][lv];
    b.querySelector('span').textContent = c === undefined ? '최고' : `${c}`;
    b.classList.toggle('max', c === undefined);
    b.classList.toggle('can', c !== undefined && me.m >= c);
    b.querySelector('b').dataset.lv = '●'.repeat(lv + 1) + '○'.repeat(3 - lv);
  });
  // 가방
  const lp = G.snaps[G.snaps.length - 1].ps[G.slot];
  const carry = lp ? lp[5] : '', cap = BAG[me.u[1]];
  let bag = '';
  for (let i = 0; i < cap; i++) bag += `<i class="t${i < carry.length ? carry[i] : 'x'}"></i>`;
  const bagEl = $('bag');
  if (bagEl.dataset.h !== bag) { bagEl.innerHTML = bag; bagEl.dataset.h = bag }
  // 박치기·잠금 쿨타임
  const p = G.pred;
  const dashK = p.dashCd > 0 ? p.dashCd / DASH_CD : 0;
  $('bDash').style.setProperty('--cd', dashK.toFixed(3));
  $('bDash').classList.toggle('ready', dashK === 0 && p.stun <= 0);
  const myBase = G.bases[G.slot];
  const lockLeft = Math.max(0, (myBase[3] - tick) / TICK);
  const cdLeft = Math.max(0, (me.lc - tick) / TICK);
  const inMine = inBase(p.x, p.z, G.slot, 0.3);
  const lb = $('bLock');
  lb.style.setProperty('--cd', (cdLeft / LOCK_CD).toFixed(3));
  lb.classList.toggle('ready', cdLeft <= 0 && inMine);
  lb.querySelector('span').textContent = lockLeft > 0 ? `잠김 ${Math.ceil(lockLeft)}` : cdLeft > 0 ? `${Math.ceil(cdLeft)}초` : inMine ? '잠그기' : '관물대에서';
  $('stunned').hidden = !(p.stun > 0);
}
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let toastT = 0;
function toast(msg, kind = '') {
  const el = $('toast');
  el.textContent = msg;
  el.className = 'show ' + kind;
  clearTimeout(toastT);
  toastT = setTimeout(() => { el.className = '' }, 2600);
}
function pop(x, z, txt, kind = '') {
  const [sx, sy, vis] = view.project(x, 2.4, z);
  if (!vis) return;
  const el = document.createElement('div');
  el.className = 'pop ' + kind;
  el.textContent = txt;
  el.style.left = sx + 'px'; el.style.top = sy + 'px';
  $('pops').appendChild(el);
  setTimeout(() => el.remove(), 1100);
}
function bigText(t, ms = 800) {
  const el = $('big');
  el.textContent = t; el.hidden = false;
  el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse');
  clearTimeout(bigText.t);
  bigText.t = setTimeout(() => { el.hidden = true }, ms);
}
function countdown(sec) {
  let n = Math.ceil(sec);
  const step = () => {
    if (S.phase !== 'count') return;
    if (n <= 0) return;
    bigText(String(n), 900); sfx.beep(false);
    n--;
    setTimeout(step, 1000);
  };
  setTimeout(step, (sec - Math.floor(sec)) * 1000);
  toast(TOUCH ? '화면을 끌어서 움직이고, 박치기 버튼으로 들이받아요.' : 'WASD로 움직이고 Space로 박치기, E로 관물대 잠금.');
}

// ---------- 입력 틱 (화면 그리기와 따로: 화면 갱신이 멈춰도 조작은 이어진다) ----------
let lastPump = performance.now();
function pump() {
  const now = performance.now();
  let dt = (now - lastPump) / 1000;
  lastPump = now;
  if (document.hidden || !G || S.phase !== 'play' || !G.playing) return;
  G.acc += Math.min(dt, 0.5);
  let n = 0;
  while (G.acc >= DT && n < 8) { clientTick(); G.acc -= DT; n++ }
  if (G.acc > 0.4) G.acc = 0;                // 오래 멈췄다 돌아오면 밀린 입력은 버린다
}
setInterval(pump, 1000 / TICK);

// ---------- 매 프레임 ----------
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.5) dt = 0.5;
  pump();
  const st = frameState(dt);
  view.frame(dt, now / 1000, st);
  if (G && (S.phase === 'play' || S.phase === 'count')) {
    G.hud -= dt;
    if (G.hud <= 0) { G.hud = 0.1; updateHud() }
  }
}
requestAnimationFrame(frame);

// 새로고침해도 진행 중이던 방으로
const saved = sess.get();
if (saved && SERVER && (!invite || invite === saved.code)) {
  S.room = saved; S.wantRoom = true; S.lastMode = saved.priv ? 'join' : 'quick';
  setPhase('connecting');
  $('connMsg').textContent = '하던 판으로 돌아가는 중…';
  net.connect(wsUrl('rejoin', saved.code)).then(() => net.send({ t: 'rejoin', code: saved.code, slot: saved.slot, key: saved.key }))
    .catch(() => { sess.set(null); S.wantRoom = false; S.room = null; setPhase('menu') });
} else setPhase('menu');

// 디버그·시험용
window.__matdasi = { S, get G() { return G }, view, input, net };

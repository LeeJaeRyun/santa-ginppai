// 산타 몰래 긴빠이 소리: 파일 없이 Web Audio로 직접 연주한다
// - 오프닝: 기상나팔 (미군 'Reveille', 1800년대 전래 나팔 신호 · 저작권 없음. 국군 기상나팔도 이 곡)
// - 게임 중: 'Jingle Bells'(J. Pierpont, 1857 · 저작권 만료) 8비트 폴카 편곡
// - 산타가 돌아보면 음악이 먹먹해지고, 걸리면 더 작아진다
// - 음악·효과음 크기는 따로 조절하고 기기에 기억한다
const SND = (() => {
  let ac = null, out, sfx, mus, musV, lp, verb, noise, muted = false, duckK = -1;
  const vol = { mus: 80, sfx: 80 };
  try {
    muted = localStorage.getItem('ginppai-sound') === 'off';
    const v = JSON.parse(localStorage.getItem('ginppai-vol') || '{}');
    for (const k in vol) if (Number.isFinite(v[k])) vol[k] = Math.max(0, Math.min(100, Math.round(v[k])));
  } catch (e) { }
  const VOL = .9, gainOf = v => Math.pow(v / 80, 2); // 80이 원래 크기, 100이면 조금 더 크게
  const NI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const hz = s => { const m = /^([A-G])(b|#)?(\d)$/.exec(s); return 440 * Math.pow(2, (NI[m[1]] + (m[2] === 'b' ? -1 : m[2] === '#' ? 1 : 0) + 12 * (+m[3] + 1) - 69) / 12) };

  function init() {
    if (ac) { if (ac.state === 'suspended' && !document.hidden) ac.resume().catch(() => { }); return ac }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    try { ac = new C() } catch (e) { return null }
    out = ac.createGain(); out.gain.value = muted ? 0 : VOL;
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 4;
    out.connect(comp).connect(ac.destination);
    sfx = ac.createGain(); sfx.gain.value = gainOf(vol.sfx); sfx.connect(out);
    musV = ac.createGain(); musV.gain.value = gainOf(vol.mus); musV.connect(out);
    lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 16000; lp.Q.value = .8;
    mus = ac.createGain(); mus.gain.value = .55; mus.connect(lp).connect(musV);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // 연병장에 울려 퍼지는 잔향 (나팔용)
    try {
      const n = Math.floor(ac.sampleRate * 1.8), ir = ac.createBuffer(2, n, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) }
      verb = ac.createConvolver(); verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = .3; verb.connect(vg).connect(musV);
    } catch (e) { verb = null }
    // 다른 앱·탭으로 가면 소리를 멈춘다
    document.addEventListener('visibilitychange', () => { if (document.hidden) ac.suspend().catch(() => { }); else ac.resume().catch(() => { }) });
    if (ac.state === 'suspended') ac.resume().catch(() => { });
    return ac;
  }

  // ---------- 악기 ----------
  function env(g, t, a, v, dur, rel) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, dur - rel)); g.gain.linearRampToValueAtTime(0, t + dur) }
  function tone(dst, type, f, t, dur, v, a = .008, rel = .05) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f;
    env(g, t, a, v, dur, rel); o.connect(g).connect(dst); o.start(t); o.stop(t + dur + .02);
  }
  function hiss(dst, t, dur, v, type, f, q = 1) {
    const s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; s.playbackRate.value = .9 + Math.random() * .2; fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
    s.connect(fl).connect(g).connect(dst); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
  }
  const snare = (dst, t, v) => { hiss(dst, t, .15, v, 'highpass', 1500); tone(dst, 'triangle', 185, t, .06, v * .45, .002, .04) };
  const kick = (dst, t, v) => {
    const o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(125, t); o.frequency.exponentialRampToValueAtTime(40, t + .2);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .4);
    o.connect(g).connect(dst); o.start(t); o.stop(t + .45);
  };
  const crash = (dst, t, v) => hiss(dst, t, 2, v, 'highpass', 5200, .5);
  function brass(dst, f, t, dur, v) { // 금관: 살짝 어긋난 톱니파 둘 + 확 열렸다 닫히는 필터
    const fl = ac.createBiquadFilter(), g = ac.createGain(); fl.type = 'lowpass'; fl.Q.value = 1.5;
    fl.frequency.setValueAtTime(f * 1.2, t); fl.frequency.linearRampToValueAtTime(f * 7, t + .045);
    fl.frequency.exponentialRampToValueAtTime(f * 2.8, t + Math.min(dur, .35));
    env(g, t, .025, v, dur, .09); fl.connect(g).connect(dst);
    for (const c of [-8, 8]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = c; o.connect(fl); o.start(t); o.stop(t + dur + .05) }
  }

  // 나팔: 살짝 어긋난 톱니파 둘 + 입술로 밀어 올리는 첫소리 + 숨소리 + 긴 음엔 떨림
  function bugle(dst, f, t, dur, v) {
    const fl = ac.createBiquadFilter(), g = ac.createGain(); fl.type = 'lowpass'; fl.Q.value = 1.8;
    fl.frequency.setValueAtTime(f * 1.6, t); fl.frequency.linearRampToValueAtTime(f * 6, t + .03);
    fl.frequency.exponentialRampToValueAtTime(f * 3.4, t + .2);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 1.2, t + .016); g.gain.exponentialRampToValueAtTime(v, t + .08);
    g.gain.setValueAtTime(v, t + Math.max(.08, dur - .05)); g.gain.linearRampToValueAtTime(0, t + dur);
    fl.connect(g).connect(dst);
    const lfo = ac.createOscillator(), dep = ac.createGain(); lfo.frequency.value = 5.3;
    dep.gain.setValueAtTime(0, t); if (dur > .5) { dep.gain.setValueAtTime(0, t + .3); dep.gain.linearRampToValueAtTime(f * .006, t + .7) }
    lfo.connect(dep); lfo.start(t); lfo.stop(t + dur + .05);
    for (const c of [-5, 5]) {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.detune.value = c;
      o.frequency.setValueAtTime(f * .972, t); o.frequency.exponentialRampToValueAtTime(f, t + .035);
      dep.connect(o.frequency); o.connect(fl); o.start(t); o.stop(t + dur + .05);
    }
    hiss(dst, t, .06, v * .22, 'bandpass', f * 2.5, 1.2);
  }

  // ---------- 오프닝 기상나팔 ----------
  // 미군 Reveille 앞 8마디. 나팔 악보(C)대로 적고, B♭ 나팔이라 실제 소리는 한 음(2반음) 낮다
  const BUGLE = { G4: 'F4', C5: 'Bb4', E5: 'D5', G5: 'F5' };
  const R1 = 'C5 1,E5 .5,C5 .5,G4 1,E5 1,';
  const REV = ('G4 1,' + R1 + R1 + 'C5 1,E5 .5,C5 .5,G4 1,C5 1,E5 2~,C5 1,G4 1,' + R1 + R1 + 'C5 1,E5 .5,C5 .5,G4 1,G4 1,C5 4!').split(',');
  let horn = null;
  // 돌려주는 값: 화면 연출 시점(초). 제목은 첫 박, 도장은 3마디, 줄글은 5·7마디, 끝은 마지막 음이 울린 뒤
  function reveille() {
    if (!init()) return null;
    hush();
    const now = ac.currentTime, e = .23, t0 = now + .08, d = ac.createGain(); // e: 8분음표(초)
    d.gain.value = 1; d.connect(musV); if (verb) d.connect(verb); horn = d;
    let b = 0;
    for (const s of REV) {
      const [n, l] = s.split(' '), len = parseFloat(l), f = hz(BUGLE[n]);
      const dur = l.endsWith('!') ? len * e + .35 : l.endsWith('~') ? len * e : len * e * (len < 1 ? .8 : .66);
      bugle(d, f, t0 + b * e, dur, .2); b += len;
    }
    setTimeout(() => { if (horn === d) horn = null; d.disconnect() }, (t0 + b * e + 2.5 - now) * 1000);
    const D = t0 + e - now, bar = 4 * e;
    return { hit: D, stamp: D + 2 * bar, l2: D + 4 * bar, l3: D + 6 * bar, end: D + 8 * bar + .25 };
  }
  // 건너뛰면 나팔을 바로 줄인다
  function hush() {
    if (!horn || !ac) return; const d = horn, n = ac.currentTime; horn = null;
    d.gain.cancelScheduledValues(n); d.gain.setValueAtTime(d.gain.value, n); d.gain.linearRampToValueAtTime(0, n + .25);
    setTimeout(() => d.disconnect(), 400);
  }

  // ---------- 게임 중 캐럴: Jingle Bells (1857, 저작권 만료) ----------
  const Q = .34; // 4분음표 길이(초)
  const VERSE = 'G4 1,E5 1,D5 1,C5 1,G4 3,G4 .5,G4 .5,G4 1,E5 1,D5 1,C5 1,A4 4,A4 1,F5 1,E5 1,D5 1,B4 4,G5 1,G5 1,F5 1,D5 1,E5 4,' +
    'G4 1,E5 1,D5 1,C5 1,G4 4,G4 1,E5 1,D5 1,C5 1,A4 3,A4 1,A4 1,F5 1,E5 1,D5 1,G5 1,G5 1,G5 1,G5 1,A5 1,G5 1,F5 1,D5 1,C5 2,G5 2';
  const CHORUS = 'E5 1,E5 1,E5 2,E5 1,E5 1,E5 2,E5 1,G5 1,C5 1.5,D5 .5,E5 4,F5 1,F5 1,F5 1.5,F5 .5,F5 1,E5 1,E5 1,E5 .5,E5 .5,E5 1,D5 1,D5 1,E5 1,D5 2,G5 2,' +
    'E5 1,E5 1,E5 2,E5 1,E5 1,E5 2,E5 1,G5 1,C5 1.5,D5 .5,E5 4,F5 1,F5 1,F5 1.5,F5 .5,F5 1,E5 1,E5 1,E5 .5,E5 .5,G5 1,G5 1,F5 1,D5 1,C5 4';
  // 마디마다 화음 (근음, 5음, 화음 구성음)
  const CH = { C: ['C3', 'G2', ['C4', 'E4', 'G4']], F: ['F2', 'C3', ['C4', 'F4', 'A4']], G: ['G2', 'D3', ['B3', 'D4', 'G4']], D: ['D3', 'A2', ['D4', 'F#4', 'A4']], Dm: ['D3', 'A2', ['D4', 'F4', 'A4']] };
  const BARS = 'C C C F Dm G G C C C C F Dm G G C C C C C F C D G C C C C F C G C'.split(' ');
  let EV = null;
  function carol() {
    const ev = [];
    let b = 0;
    for (const s of (VERSE + ',' + CHORUS).split(',')) {
      const [n, l] = s.split(' '), len = +l, at = b;
      ev.push([at, (t, d) => { tone(d, 'square', hz(n), t, len * Q * .86, .075, .006, .04); tone(d, 'sine', hz(n) * 2, t, Math.min(.5, len * Q), .03, .004, .3) }]);
      b += len;
    }
    BARS.forEach((c, i) => {
      const [r, f, tri] = CH[c], at = i * 4;
      ev.push([at, (t, d) => tone(d, 'triangle', hz(r), t, Q * .9, .3, .005, .06)]);
      ev.push([at + 2, (t, d) => tone(d, 'triangle', hz(f), t, Q * .9, .26, .005, .06)]);
      for (const k of [1, 3]) ev.push([at + k, (t, d) => { for (const n of tri) tone(d, 'square', hz(n), t, Q * .4, .018, .004, .05) }]);
    });
    for (let k = 0; k < b * 2; k++) ev.push([k / 2, (t, d) => hiss(d, t, .07, k % 4 === 2 ? .07 : .035, 'highpass', 7800)]); // 썰매 방울
    return { ev: ev.sort((x, y) => x[0] - y[0]), len: b };
  }
  let on = false, bus = null, timer = 0, t0 = 0, idx = 0, lap = 0;
  function tick() {
    if (!on || !bus) return;
    const end = ac.currentTime + 1.2, S = EV;
    for (; ;) {
      const e = S.ev[idx], t = t0 + (lap * S.len + e[0]) * Q;
      if (t > end) break;
      if (t >= ac.currentTime - .02) e[1](t, bus);
      if (++idx >= S.ev.length) { idx = 0; lap++ }
    }
  }
  function bgm(want) {
    if (want === on) return;
    if (want && !init()) return;
    on = want;
    if (want) {
      EV = EV || carol(); duck(0);
      bus = ac.createGain(); const n = ac.currentTime; bus.gain.setValueAtTime(0, n); bus.gain.linearRampToValueAtTime(1, n + .5); bus.connect(mus);
      t0 = n + .08; idx = 0; lap = 0; tick(); timer = setInterval(tick, 250);
    } else {
      clearInterval(timer); const b = bus; bus = null;
      if (b && ac) { const n = ac.currentTime; b.gain.cancelScheduledValues(n); b.gain.setValueAtTime(b.gain.value, n); b.gain.linearRampToValueAtTime(0, n + .45); setTimeout(() => b.disconnect(), 1600) }
    }
  }
  // 0: 보통, 1: 산타가 보는 중(먹먹하게), 2: 걸림
  function duck(k) {
    if (!ac || k === duckK) return; duckK = k; const n = ac.currentTime;
    lp.frequency.setTargetAtTime([16000, 750, 380][k], n, .07); mus.gain.setTargetAtTime([.55, .32, .2][k], n, .08);
  }

  // ---------- 효과음 (예전 beep 그대로) ----------
  function beep(f, d, type = 'square', v = .06, slide = 0) {
    if (!ac || ac.state !== 'running') return;
    try {
      const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime;
      o.type = type; o.frequency.setValueAtTime(f, n); if (slide) o.frequency.exponentialRampToValueAtTime(slide, n + d);
      g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.0001, n + d);
      o.connect(g).connect(sfx); o.start(n); o.stop(n + d);
    } catch (e) { }
  }
  function mute(m) {
    muted = m; try { localStorage.setItem('ginppai-sound', m ? 'off' : 'on') } catch (e) { }
    if (ac) out.gain.setTargetAtTime(m ? 0 : VOL, ac.currentTime, .05);
  }
  // k: 'mus'(음악·나팔) | 'sfx'(효과음), v: 0~100
  function setVol(k, v) {
    if (!(k in vol)) return; vol[k] = Math.max(0, Math.min(100, Math.round(v)));
    try { localStorage.setItem('ginppai-vol', JSON.stringify(vol)) } catch (e) { }
    if (ac) (k === 'mus' ? musV : sfx).gain.setTargetAtTime(gainOf(vol[k]), ac.currentTime, .03);
  }
  // 음악 크기를 움직일 때 캐럴이 안 나오고 있으면 나팔 한 음으로 들려준다
  let pv = 0;
  function preview(k) {
    if (!ac || ac.state !== 'running' || performance.now() - pv < 220) return; pv = performance.now();
    if (k === 'sfx') beep(660, .09, 'square', .06);
    else if (!on) bugle(musV, hz('Bb4'), ac.currentTime + .01, .28, .18);
  }
  return { unlock: init, reveille, hush, bgm, duck, beep, mute, setVol, preview, vol: k => vol[k], get muted() { return muted } };
})();

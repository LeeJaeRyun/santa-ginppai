// 효과음: 파일 없이 소리를 합성한다. 첫 터치 뒤에 켜진다.
let ctx = null, master = null, muted = false;
try { muted = localStorage.getItem('matdasi-mute') === '1' } catch { }

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
}
export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem('matdasi-mute', muted ? '1' : '0') } catch { }
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(f0, f1, dur, type = 'square', vol = 0.2, delay = 0) {
  if (!ctx || muted) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master);
  o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.3, f = 800) {
  if (!ctx || muted) return;
  const n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = buf; flt.type = 'lowpass'; flt.frequency.value = f; g.gain.value = vol;
  s.connect(flt); flt.connect(g); g.connect(master); s.start();
}

export const sfx = {
  pick: (tier) => tone(520 + tier * 180, 900 + tier * 300, 0.09, 'square', 0.12),
  dep: (pts) => { tone(660, 660, 0.08, 'triangle', 0.2); tone(990, 990, 0.12, 'triangle', 0.2, 0.07); if (pts >= 10) tone(1320, 1320, 0.2, 'triangle', 0.2, 0.15) },
  hit: () => { noise(0.18, 0.5, 600); tone(180, 60, 0.18, 'sawtooth', 0.18) },
  dash: () => noise(0.12, 0.15, 2500),
  steal: () => tone(300, 500, 0.1, 'square', 0.1),
  robbed: () => { tone(220, 180, 0.14, 'sawtooth', 0.18); tone(220, 180, 0.14, 'sawtooth', 0.18, 0.18) },
  lock: () => { tone(140, 140, 0.06, 'square', 0.25); tone(90, 90, 0.1, 'square', 0.25, 0.06) },
  buy: () => { tone(500, 1000, 0.12, 'triangle', 0.2); tone(1000, 1500, 0.12, 'triangle', 0.15, 0.1) },
  legend: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.16, 'triangle', 0.18, i * 0.09)),
  beep: (hi) => tone(hi ? 1046 : 523, hi ? 1046 : 523, hi ? 0.35 : 0.15, 'square', 0.15),
  win: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.18, 'triangle', 0.2, i * 0.12)),
  lose: () => [392, 349, 311, 262].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.16, i * 0.16)),
};

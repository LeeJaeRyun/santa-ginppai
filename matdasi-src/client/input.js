// 조작: PC는 WASD/방향키 + Space(박치기) · E(잠금) · 1/2/3(업그레이드), 폰은 화면 끌기 + 버튼
export class Input {
  constructor(stageEl, joyEl, onBuy) {
    this.keys = new Set();
    this.dashLatch = false;
    this.lockLatch = false;
    this.touch = null;       // {id, x0, y0, x, y}
    this.joyEl = joyEl;
    this.enabled = false;
    this.onBuy = onBuy;
    this.R = 56;

    addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!this.enabled) return;
      if (e.repeat) { this.keys.add(k); return }
      this.keys.add(k);
      if (k === ' ' || k === 'shift' || k === 'j') this.dashLatch = true;
      if (k === 'e' || k === 'k') this.lockLatch = true;
      if (k === '1' || k === '2' || k === '3') this.onBuy(['spd', 'bag', 'lck'][+k - 1]);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => { this.keys.clear(); this.touch = null; this.showJoy(false) });

    // 화면 끌기: 누른 자리가 조이스틱 중심
    stageEl.addEventListener('pointerdown', (e) => {
      if (!this.enabled || this.touch) return;
      e.preventDefault();
      this.touch = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY };
      try { stageEl.setPointerCapture(e.pointerId) } catch { }
      this.showJoy(true);
    });
    stageEl.addEventListener('pointermove', (e) => {
      const t = this.touch;
      if (!t || t.id !== e.pointerId) return;
      t.x = e.clientX; t.y = e.clientY;
      // 너무 멀리 끌면 중심이 따라온다
      const dx = t.x - t.x0, dy = t.y - t.y0, d = Math.hypot(dx, dy), max = this.R * 1.4;
      if (d > max) { t.x0 = t.x - dx / d * max; t.y0 = t.y - dy / d * max }
      this.showJoy(true);
    });
    const end = (e) => { if (this.touch && this.touch.id === e.pointerId) { this.touch = null; this.showJoy(false) } };
    stageEl.addEventListener('pointerup', end);
    stageEl.addEventListener('pointercancel', end);
  }

  bindButton(el, fn) {
    el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (this.enabled) fn() });
  }

  showJoy(on) {
    const j = this.joyEl, t = this.touch;
    if (!on || !t) { j.style.display = 'none'; return }
    j.style.display = 'block';
    j.style.transform = `translate(${t.x0}px,${t.y0}px)`;
    const dx = t.x - t.x0, dy = t.y - t.y0, d = Math.hypot(dx, dy), k = d > this.R ? this.R / d : 1;
    j.firstElementChild.style.transform = `translate(${dx * k}px,${dy * k}px)`;
  }

  // 한 틱 입력: [mx, mz, b]  (화면 위 = 세계 -z)
  sample() {
    let mx = 0, mz = 0;
    const K = this.keys;
    if (K.has('a') || K.has('arrowleft')) mx -= 1;
    if (K.has('d') || K.has('arrowright')) mx += 1;
    if (K.has('w') || K.has('arrowup')) mz -= 1;
    if (K.has('s') || K.has('arrowdown')) mz += 1;
    if (this.touch) {
      const t = this.touch, dx = t.x - t.x0, dy = t.y - t.y0, d = Math.hypot(dx, dy);
      if (d > 8) { const k = Math.min(1, d / this.R) / d; mx = dx * k; mz = dy * k }
    }
    const l = Math.hypot(mx, mz);
    if (l > 1) { mx /= l; mz /= l }
    let b = 0;
    if (this.dashLatch) { b |= 1; this.dashLatch = false }
    if (this.lockLatch) { b |= 2; this.lockLatch = false }
    return [Math.round(mx * 100) / 100, Math.round(mz * 100) / 100, b];
  }

  reset() { this.keys.clear(); this.dashLatch = this.lockLatch = false; this.touch = null; this.showJoy(false) }
}

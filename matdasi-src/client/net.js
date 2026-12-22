// 서버 연결. 서버에 못 붙으면 브라우저 안에서 같은 서버 코드를 돌려 AI와 연습 판을 한다.
export class Net {
  constructor(onMsg, onClose) {
    this.onMsg = onMsg;
    this.onClose = onClose;
    this.ws = null;
  }

  connect(url, timeout = 6000) {
    this.close();
    return new Promise((resolve, reject) => {
      let done = false, ws;
      try { ws = new WebSocket(url) } catch (e) { return reject(e) }
      this.ws = ws;
      const fail = (why) => { if (done) return; done = true; try { ws.close() } catch { } this.ws = null; reject(new Error(why)) };
      const timer = setTimeout(() => fail('timeout'), timeout);
      ws.addEventListener('open', () => { if (done) return; done = true; clearTimeout(timer); resolve() });
      ws.addEventListener('error', () => fail('error'));
      ws.addEventListener('close', () => {
        clearTimeout(timer);
        if (!done) return fail('closed');
        if (this.ws === ws) { this.ws = null; this.onClose() }
      });
      ws.addEventListener('message', (e) => { if (this.ws === ws) this.onMsg(e.data) });
    });
  }

  local(hub) {
    this.close();
    const ws = localPair(hub);
    this.ws = ws;
    ws.addEventListener('message', (e) => { if (this.ws === ws) this.onMsg(e.data) });
    ws.addEventListener('close', () => { if (this.ws === ws) { this.ws = null; this.onClose() } });
    return new Promise((res) => ws.addEventListener('open', res));
  }

  get open() { return !!this.ws && this.ws.readyState === 1 }
  raw(s) { if (this.open) this.ws.send(s) }
  send(o) { this.raw(JSON.stringify(o)) }
  close() {
    const ws = this.ws;
    this.ws = null;
    if (ws) try { ws.close() } catch { }
  }
}

// 브라우저 안 가짜 소켓 한 쌍 (표준 WebSocket과 같은 모양)
class FakeWS {
  constructor() { this.readyState = 0; this.l = { open: [], message: [], close: [], error: [] }; this.peer = null }
  addEventListener(t, f) { (this.l[t] || (this.l[t] = [])).push(f) }
  emit(t, e = {}) { for (const f of this.l[t] || []) f(e) }
  send(data) {
    if (this.readyState !== 1) return;
    const p = this.peer;
    queueMicrotask(() => { if (p.readyState === 1) p.emit('message', { data }) });
  }
  close() {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.emit('close');
    const p = this.peer;
    if (p.readyState !== 3) { p.readyState = 3; setTimeout(() => p.emit('close'), 0) }
  }
}
function localPair(hub) {
  const a = new FakeWS(), b = new FakeWS();
  a.peer = b; b.peer = a;
  hub.attach(b, {});
  setTimeout(() => { a.readyState = b.readyState = 1; b.emit('open'); a.emit('open') }, 0);
  return a;
}

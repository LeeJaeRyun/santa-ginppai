// Neon Functions 진입점: 웹소켓 하나 = 해병 하나. 방은 이 프로세스 메모리에 있다.
import { upgradeWebSocket } from '@neon/functions';
import { Hub } from './hub.js';

const hub = new Hub({ log: (...a) => console.log('[matdasi]', ...a) });

// 우리 사이트(배포·미리보기)와 로컬 개발에서만 붙게 한다
const ALLOW = /^https:\/\/santa-ginppai[a-z0-9-]*\.vercel\.app$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'no-store' };

function clientIp(req) {
  const f = req.headers.get('x-forwarded-for');
  return (f ? f.split(',')[0].trim() : '') || req.headers.get('x-real-ip') || '';
}

export default {
  fetch(req) {
    const url = new URL(req.url);
    if (req.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
      if (url.pathname === '/health') return Response.json({ ok: true, ...hub.stats() }, { headers: CORS });
      return new Response('맛다시 긴빠이 게임 서버', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    }
    const origin = req.headers.get('origin');
    if (origin && !ALLOW.test(origin)) return new Response('forbidden', { status: 403 });
    const ip = clientIp(req);
    if (!hub.canAccept(ip)) return new Response('too many connections', { status: 429 });
    const { socket, response } = upgradeWebSocket(req);
    hub.attach(socket, { ip });
    return response;
  },
};

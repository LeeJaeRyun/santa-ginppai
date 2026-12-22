// 로컬 개발 서버: 사이트 정적 파일 + 같은 주소의 /ws 게임 서버
//   node server/dev.js            → http://localhost:8790/matdasi
//   PORT=9000 MATDASI_DUR=40 ...   → 포트·판 길이(초) 바꾸기 (테스트용)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Hub } from './hub.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const PORT = +process.env.PORT || 8790;
const hub = new Hub({
  dur: +process.env.MATDASI_DUR || undefined,
  quickWait: process.env.MATDASI_WAIT ? +process.env.MATDASI_WAIT : undefined,
  maxPerIp: 1000,
  log: (...a) => console.log(new Date().toISOString().slice(11, 19), ...a),
});

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/health') {
    res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
    return res.end(JSON.stringify({ ok: true, ...hub.stats() }));
  }
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  let file = path.join(ROOT, p);
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end() }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('not found') }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(buf);
  });
});

const wss = new WebSocketServer({ noServer: true });
server.on('upgrade', (req, socket, head) => {
  if (new URL(req.url, 'http://x').pathname !== '/ws') return socket.destroy();
  const ip = req.socket.remoteAddress || '';
  if (!hub.canAccept(ip)) return socket.destroy();
  wss.handleUpgrade(req, socket, head, (ws) => hub.attach(ws, { ip }));
});

server.listen(PORT, () => console.log(`맛다시 긴빠이 개발 서버: http://localhost:${PORT}/matdasi`));

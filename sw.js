// 산타 몰래 긴빠이 서비스 워커: 오프라인에서도 게임이 열리게 한다 (랭킹은 항상 네트워크)
const V='ginppai-v9';
const SHELL=['/','/index.html','/sound.js','/sprites.js','/stage3d.js','/manifest.webmanifest','/icons/icon-192.png','/icons/icon-512.png','/icons/apple-touch-icon.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.pathname.startsWith('/api/'))return;
  // 맛다시(/matdasi)는 실시간 서버 게임이라 손대지 않는다. 산타 페이지 이동은 첫 화면(/)만 저장한다
  // (예전엔 /matdasi로 이동해도 '/index.html'로 저장해서 오프라인 산타 화면이 맛다시로 덮였다)
  if(u.origin===location.origin&&(u.pathname==='/matdasi'||u.pathname.startsWith('/matdasi/')))return;
  if(r.mode==='navigate'&&u.pathname!=='/'&&u.pathname!=='/index.html')return;
  const font=/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if(u.origin!==location.origin&&!font)return;
  if(r.mode==='navigate'||u.pathname.endsWith('.js')||u.pathname.endsWith('.html')){
    // 새 버전을 먼저, 안 되면 저장본
    e.respondWith(fetch(r).then(res=>{if(res.ok){const cp=res.clone();caches.open(V).then(c=>c.put(r.mode==='navigate'?'/index.html':r,cp))}return res})
      .catch(()=>caches.match(r.mode==='navigate'?'/index.html':r,{ignoreSearch:true})));
    return;
  }
  e.respondWith(caches.match(r,{ignoreSearch:!font}).then(hit=>hit||fetch(r).then(res=>{if(res.ok||res.type==='opaque'){const cp=res.clone();caches.open(V).then(c=>c.put(r,cp))}return res})));
});

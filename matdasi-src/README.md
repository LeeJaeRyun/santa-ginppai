# 맛다시 긴빠이 소스

화면은 `/matdasi`(빌드 결과 `../matdasi/game.js`를 커밋해 둔다. Vercel에는 빌드 단계가 없다).
이 폴더는 `.vercelignore`로 배포에서 빠진다.

```
shared/   규칙·판 진행(sim.js)·AI(bot.js). 서버와 클라이언트 예측이 같이 쓴다
server/   hub.js(방·접속·틱), neon.js(Neon Functions 진입점), dev.js(로컬 서버)
client/   main.js(화면 흐름·예측·보간), view.js(three.js 장면), rig.js(해병·깡통)
test/     bots.mjs(웹소켓 통합 검사), balance.mjs(AI 넷 판 돌려 보기)
```

## 로컬

```
npm install
npm run build          # ../matdasi/game.js 와 dist/neon/index.mjs
node server/dev.js     # http://localhost:8790/matdasi  (웹소켓은 같은 주소 /ws)
node test/bots.mjs ws://localhost:8790/ws   # MATDASI_DUR=15 MATDASI_WAIT=2 로 띄우면 빨리 끝난다
```

`?server=wss://…`로 다른 서버에 붙고, `?offline=1`이면 브라우저 안 AI 연습판이 열린다.

## 서버 배포

**Neon Functions는 이 구조에 안 맞는다 (2026-12-22 확인).** `server/neon.js`를 기존 Neon 프로젝트에
`matdasi` 함수로 올려 보니, 웹소켓 연결마다 다른 isolate(프로세스)로 가서 방 메모리를 같이 못 쓴다.
연결 8개 → isolate 8개. 초대 코드로 들어가면 "방 없음", 빠른 입장도 각자 혼자 방이 된다.
Neon 문서도 isolate 사이 공유는 Postgres로 하라고 하는데, 1초에 20번 주고받는 판에는 맞지 않는다.

방 하나를 한 프로세스에 모아 주는 곳(예: Cloudflare Durable Objects, 상시 켜진 작은 서버)이 필요하다.
`server/hub.js`는 웹소켓 종류를 가리지 않으므로 진입점만 새로 쓰면 된다.

어디에 올리든 받은 주소를 `../matdasi/index.html`의 `<meta name="matdasi-server" content="wss://…">`에 넣고
Vercel에 다시 배포한다. 접속 허용 출처는 진입점의 `ALLOW`(santa-ginppai*.vercel.app, localhost)를 따라 쓴다.
`/health`가 방·접속 수를 JSON으로 돌려준다.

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

## 서버 배포 (Neon Functions)

1. `npm run build`로 `dist/neon/index.mjs`(의존성 포함 한 파일)를 만든다.
2. 그 파일을 `index.mjs` 하나만 든 zip으로 묶어 Neon 함수로 올린다(슬러그 예: `matdasi`).
   웹소켓 하나가 호출 하나라서 방이 한 프로세스에 모이도록 인스턴스당 동시 연결(concurrency)을 넉넉히 준다.
3. 받은 주소를 `../matdasi/index.html`의 `<meta name="matdasi-server" content="wss://…">`에 넣고 다시 Vercel 배포.
4. 접속 허용 출처는 `server/neon.js`의 `ALLOW`(santa-ginppai*.vercel.app, localhost). 도메인을 붙이면 거기에 추가.

`/health`가 방·접속 수를 JSON으로 돌려준다.

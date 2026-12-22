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
npm run build          # ../matdasi/game.js
node server/dev.js     # http://localhost:8790/matdasi  (웹소켓은 같은 주소 /ws)
node test/bots.mjs ws://localhost:8790/ws   # MATDASI_DUR=15 MATDASI_WAIT=2 로 띄우면 빨리 끝난다
```

`?server=wss://…`로 다른 서버에 붙고, `?offline=1`이면 브라우저 안 AI 연습판이 열린다.

## 서버 배포 (Cloudflare Workers + Durable Objects)

방 하나 = Durable Object 하나(`RoomDO`). 같은 방 코드로 붙은 해병은 늘 같은 곳에서 만난다.
빠른 입장·방 만들기 때 어느 방으로 갈지는 매칭 하나(`MatchDO`, SQLite)가 고른다. 진입점은 `server/cf.js`.
접속 주소에 할 일과 코드를 붙인다: `/ws?a=create|quick`, `/ws?a=join|rejoin&code=XXXX`.

```
npx wrangler dev --var DUR:15 --var QUICK_WAIT:2 --port 8797   # 로컬 (계정 없이 됨)
node test/bots.mjs ws://127.0.0.1:8797/ws
npx wrangler login      # 처음 한 번 (브라우저에서 허락)
npx wrangler deploy     # → wss://matdasi.<계정>.workers.dev/ws
```

받은 주소를 `../matdasi/index.html`의 `<meta name="matdasi-server" content="wss://…/ws">`에 넣고 Vercel에 다시 배포한다.
접속 허용 출처는 `server/cf.js`의 `ALLOW`(santa-ginppai*.vercel.app, localhost). `/health`가 방·사람 수를 돌려준다.

무료 플랜(2026-12 기준): Durable Object 요청 하루 10만 건, 시간 하루 13,000 GB-s. 들어오는 웹소켓 메시지는 20개가 1건,
나가는 메시지는 무료. 넘으면 그날(UTC 0시까지)은 접속이 실패하고 요금은 안 나간다.
어림잡아 사람 4명이 꽉 찬 판은 한 판에 약 750건이라 하루 130판쯤, 혼자+AI 판은 방이 떠 있는 시간(한 판 4~5분)이 먼저 차서
하루 350판쯤이 무료 범위다. 그 이상은 유료 플랜이 필요하다.

Neon Functions는 안 맞았다(2026-12-22): 웹소켓 연결마다 다른 isolate로 가서 방 메모리를 같이 못 쓴다.

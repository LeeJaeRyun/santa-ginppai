# 산타 몰래 긴빠이

크리스마스 이브, 소등 후 해병대 생활관. 산타가 등을 돌린 사이 트리 밑 선물을 관물대로 긴빠이하는 "무궁화 꽃이 피었습니다" 식 브라우저 게임.

- 플레이: https://santa-ginppai.vercel.app
- 누르고 있으면 살금살금, 떼면 얼음. 산타 머리 위에 `?`가 뜨면 손을 떼라.
- 목표 점수를 채우면 즉시 진급 (이병 → 대장, 18계급 · 5단계 군복)
- 닉네임 랭킹(명예의 전당), 인스타 스토리용 계급 카드
- 이스터에그: 닉네임에 `황근출`이 들어가면 황근출 해병 스킨
- 홈 화면에 설치하는 웹앱(PWA), 폰에서는 앱 전용 화면

## 맛다시 긴빠이 (3D 실시간 멀티)

같은 생활관 해병 최대 넷이 보급창고의 맛다시를 서로 긴빠이하는 3분짜리 3D 실시간 대전.

- 플레이: https://santa-ginppai.vercel.app/matdasi
- 보급창고에서 나오는 맛다시를 내 관물대로 옮기면 점수 (일반 1 · 특제 3 · 전설 10). 3분 뒤 1등이 이긴다.
- 남의 관물대에 잠깐 서 있으면 하나 훔친다. 박치기로 상대를 기절시키면 들고 있던 걸 떨어뜨린다. 관물대는 안에서 몇 초 잠글 수 있다.
- 모아 둔 맛다시가 돈을 벌어 주고, 그 돈으로 속도·가방·자물쇠를 업그레이드한다.
- 멀티: [방 만들기 → 초대 링크] 또는 [빠른 입장]. 빈자리는 AI 해병이 채운다. 끊기면 AI가 대신 뛰고, 다시 들어오면 같은 자리로 돌아온다.
- 조작: 폰은 화면 드래그 + 버튼, PC는 WASD/방향키 + Space(박치기) + E(잠금) + 1·2·3(업그레이드).
- 기기 성능에 맞춰 그래픽을 자동으로 낮춘다. `?offline=1`을 붙이면 서버 없이 AI 연습판.

## 구조

| 파일 | 내용 |
|---|---|
| `index.html` | 게임 전체 (캔버스, UI, 랭킹, 계급 카드, 앱 화면) |
| `sprites.js` | 캐릭터·산타·배경을 그리는 SVG 스프라이트 |
| `api/scores.js` | 랭킹 API (Vercel 서버리스 함수, Neon Postgres의 `scores`·`runs` 표, 점수 검증) |
| `api/og.js` | 링크 미리보기 이미지 (Neon의 `assets` 표에서 꺼내 줌) |
| `sw.js`, `manifest.webmanifest`, `icons/` | 웹앱 설치·오프라인 |
| `matdasi/` | 맛다시 긴빠이 화면 (`index.html` + 빌드된 `game.js`) |
| `matdasi-src/` | 맛다시 소스: 화면, 공용 게임 규칙, 실시간 서버(Cloudflare Durable Objects), 통합 시험. Vercel에는 안 올라간다 |

## 실행

빌드 없음. 아무 정적 서버로 열면 된다 (랭킹은 Vercel에서만 동작).

```
python -m http.server 8765
```

배포는 Vercel 프로젝트 `santa-ginppai`. 랭킹과 미리보기 이미지는 Neon Postgres(프로젝트 `santa-ginppai`)에 있고,
Vercel 환경 변수 `DATABASE_URL`이 필요하다.

맛다시 화면도 같은 Vercel 배포에 `/matdasi`로 함께 올라간다. 실시간 서버만 Cloudflare Workers
(`wss://matdasi.xmas-village-server.workers.dev/ws`)에 따로 있다. 빌드·로컬 실행·서버 배포 순서는 [`matdasi-src/README.md`](matdasi-src/README.md).

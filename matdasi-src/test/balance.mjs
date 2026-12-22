// AI 넷이 한 판을 돌려 점수·돈·업그레이드 균형을 본다: node test/balance.mjs [판 수]
import { Game } from '../shared/sim.js';
import { BOT_NAMES } from '../shared/bot.js';

const runs = +process.argv[2] || 5;
for (let r = 0; r < runs; r++) {
  const g = new Game([0, 1, 2, 3].map(s => ({ slot: s, nick: BOT_NAMES[s], human: false })));
  const ev = {};
  const t0 = performance.now();
  while (!g.over) {
    g.step();
    for (const e of g.events) ev[e[0]] = (ev[e[0]] || 0) + 1;
    g.events.length = 0;
  }
  const ms = performance.now() - t0;
  console.log(
    g.ranking().map(x => `${x.nick}:${x.score}($${x.money})`).join('  '),
    '| ups', g.players.map(p => p.up.join('')).join(' '),
    '| ev', JSON.stringify(ev), '|', ms.toFixed(0) + 'ms', 'items', g.items.size,
  );
}

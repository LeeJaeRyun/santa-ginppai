// 랭킹 API: Neon Postgres의 scores 표에 플레이어마다 한 줄 (최고 점수·최고 계급)
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL);
const MAX_SCORE = 50000;
const ID = /^[a-z0-9]{8,32}$/;

function cleanNick(s) {
  if (typeof s !== 'string') return null;
  const n = s.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 10);
  return n.length ? n : null;
}

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const me = typeof req.query.id === 'string' && ID.test(req.query.id) ? req.query.id : '';
      // 내 순위가 없는 요청은 잠깐 CDN에 캐시해서 몰려도 DB를 덜 친다
      res.setHeader('Cache-Control', me ? 'no-store' : 'public, s-maxage=15, stale-while-revalidate=60');
      const [top, [{ total }], mineRows] = await Promise.all([
        sql`SELECT id, nick, score, lv FROM scores WHERE score > 0 ORDER BY score DESC, updated_at ASC LIMIT 50`,
        sql`SELECT count(*)::int AS total FROM scores WHERE score > 0`,
        me ? sql`SELECT s.nick, s.score, s.lv,
                   (SELECT count(*)::int + 1 FROM scores o
                     WHERE o.score > s.score OR (o.score = s.score AND o.updated_at < s.updated_at)) AS rank
                 FROM scores s WHERE s.id = ${me}` : Promise.resolve([]),
      ]);
      const m = mineRows[0];
      return res.status(200).json({
        total,
        top: top.map((r, i) => ({ rank: i + 1, nick: r.nick, score: r.score, lv: r.lv, me: r.id === me })),
        mine: m ? { rank: m.score > 0 ? m.rank : null, nick: m.nick, score: m.score, lv: m.lv } : null,
      });
    }

    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const id = typeof b.id === 'string' && ID.test(b.id) ? b.id : null;
      const nick = cleanNick(b.nick);
      const score = Number.isInteger(b.score) && b.score >= 0 && b.score <= MAX_SCORE ? b.score : null;
      const lv = Number.isInteger(b.lv) && b.lv >= 0 && b.lv <= 99 ? b.lv : 0;
      if (!id || !nick || score === null) return res.status(400).json({ error: '잘못된 요청' });
      // 최고 점수·최고 계급만 남긴다 (동시에 와도 한 줄 안에서 처리)
      const [row] = await sql`
        INSERT INTO scores (id, nick, score, lv) VALUES (${id}, ${nick}, ${score}, ${lv})
        ON CONFLICT (id) DO UPDATE SET
          nick = EXCLUDED.nick,
          lv = GREATEST(scores.lv, EXCLUDED.lv),
          updated_at = CASE WHEN EXCLUDED.score > scores.score THEN now() ELSE scores.updated_at END,
          score = GREATEST(scores.score, EXCLUDED.score)
        RETURNING score, lv`;
      return res.status(200).json({ ok: true, best: row.score, lv: row.lv });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'GET 또는 POST만 가능' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: '서버 오류' });
  }
}

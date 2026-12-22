// 랭킹 API: Neon Postgres의 scores 표에 플레이어마다 한 줄 (최고 점수·최고 계급)
import { neon } from '@neondatabase/serverless';
import crypto from 'node:crypto';

const sql = neon(process.env.DATABASE_URL);
const MAX_SCORE = 50000;
const ID = /^[a-z0-9]{8,32}$/;

// 게임 규칙상 가능한 점수인지: 계급 n이면 지난 n번의 밤 목표를 모두 채웠고,
// 한 밤에는 목표 + 마지막 선물(최대 100점) 넘게 못 모으며, 선물 나르기는 초당 15점을 넘기 어렵다.
// 2026-12-22 난이도 조정: 밤 목표가 계급마다 20점씩 → 12점씩 오른다.
// 조정 전 화면을 아직 띄워 둔 사람도 막히지 않게 위쪽 한계는 예전 목표로 잡는다.
const target = k => 70 + 12 * k;
const oldTarget = k => 70 + 20 * k;
function plausible(score, lv, sec) {
  let min = 0, top = 0;
  for (let k = 0; k < lv; k++) { min += target(k); top += oldTarget(k) }
  const max = top + 99 * lv + oldTarget(lv) - 1;
  return score >= min && score <= max && score <= 15 * sec + 200;
}

function ipHash(req) {
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  return crypto.createHash('sha256').update('ginppai:' + ip).digest('hex').slice(0, 16);
}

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
      if (!id) return res.status(400).json({ error: '잘못된 요청' });
      const ip = ipHash(req);

      // 1) 판 시작: 서버가 시작 시각을 기록해 둔다
      if (b.action === 'start') {
        const [{ byId, byIp }] = await sql`
          SELECT count(*) FILTER (WHERE id = ${id} AND started_at > now() - interval '10 seconds')::int AS "byId",
                 count(*) FILTER (WHERE ip = ${ip} AND started_at > now() - interval '1 minute')::int AS "byIp"
          FROM runs WHERE started_at > now() - interval '1 minute'`;
        if (byId >= 3 || byIp >= 30) return res.status(429).json({ error: '너무 잦다' });
        const run = crypto.randomBytes(16).toString('hex');
        await sql`INSERT INTO runs (run, id, ip) VALUES (${run}, ${id}, ${ip})`;
        if (Math.random() < 0.02) await sql`DELETE FROM runs WHERE started_at < now() - interval '2 days'`;
        return res.status(200).json({ run });
      }

      const nick = cleanNick(b.nick);
      const score = Number.isInteger(b.score) && b.score >= 0 && b.score <= MAX_SCORE ? b.score : null;
      const lv = Number.isInteger(b.lv) && b.lv >= 0 && b.lv <= 99 ? b.lv : null;
      if (!nick || score === null || lv === null) return res.status(400).json({ error: '잘못된 요청' });

      // 2) 판 기록 없이 온 요청: 닉네임 변경, 또는 예전 랭킹 기록 되찾기만 허용
      if (typeof b.run !== 'string') {
        const [old] = await sql`
          UPDATE legacy SET claimed_by = ${id}
          WHERE nick = ${nick} AND claimed_by IS NULL AND ${score} >= score AND ${lv} >= lv
          RETURNING score, lv`;
        const [row] = old
          ? await sql`INSERT INTO scores (id, nick, score, lv) VALUES (${id}, ${nick}, ${old.score}, ${old.lv})
              ON CONFLICT (id) DO UPDATE SET nick = EXCLUDED.nick, lv = GREATEST(scores.lv, EXCLUDED.lv),
                updated_at = CASE WHEN EXCLUDED.score > scores.score THEN now() ELSE scores.updated_at END,
                score = GREATEST(scores.score, EXCLUDED.score)
              RETURNING score, lv`
          : await sql`UPDATE scores SET nick = ${nick} WHERE id = ${id} RETURNING score, lv`;
        return res.status(200).json({ ok: true, best: row ? row.score : 0, lv: row ? row.lv : 0 });
      }

      // 3) 판 기록과 함께 온 점수: 걸린 시간·계급과 맞는지 검사
      const [r] = await sql`SELECT extract(epoch FROM now() - started_at)::float AS sec FROM runs WHERE run = ${b.run} AND id = ${id}`;
      if (!r) return res.status(422).json({ error: '판 기록이 없다' });
      if (!plausible(score, lv, r.sec)) {
        console.warn('reject', { id, score, lv, sec: Math.round(r.sec) });
        return res.status(422).json({ error: '기록 검증 실패' });
      }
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

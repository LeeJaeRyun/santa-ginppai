// 랭킹 API: 플레이어마다 Blob 하나, 경로에 점수·계급·닉네임을 담는다
// lb/<id>/<score>_<lv>_g<기수>_<닉네임 base64url>.txt  (예전 기록은 g<기수> 없이)
import { put, list, del } from '@vercel/blob';

const MAX_SCORE = 50000;

function parse(pathname, uploadedAt) {
  const m = /^lb\/([a-z0-9]{8,32})\/(\d+)_(\d+)_(?:g(\d+)_)?([A-Za-z0-9_-]+)\.txt$/.exec(pathname);
  if (!m) return null;
  let nick;
  try { nick = Buffer.from(m[5], 'base64url').toString('utf8'); } catch { return null; }
  return { id: m[1], score: +m[2], lv: +m[3], gisu: m[4] ? +m[4] : 0, nick, at: uploadedAt };
}

async function listAll(prefix) {
  const out = [];
  let cursor;
  do {
    const r = await list({ prefix, limit: 1000, cursor });
    out.push(...r.blobs);
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor && out.length < 5000);
  return out;
}

function cleanNick(s) {
  if (typeof s !== 'string') return null;
  const n = s.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 10);
  return n.length ? n : null;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const blobs = await listAll('lb/');
      const rows = blobs.map(b => parse(b.pathname, b.uploadedAt)).filter(Boolean);
      // 같은 id가 여러 개면 최고 점수만
      const best = new Map();
      for (const r of rows) { const o = best.get(r.id); if (!o || r.score > o.score) best.set(r.id, r); }
      const all = [...best.values()].filter(r => r.score > 0).sort((a, b) => b.score - a.score || new Date(a.at) - new Date(b.at));
      const me = typeof req.query.id === 'string' ? req.query.id : '';
      const myRank = me ? all.findIndex(r => r.id === me) + 1 : 0;
      const meRow = me ? best.get(me) : null;
      return res.status(200).json({
        total: all.length,
        top: all.slice(0, 50).map((r, i) => ({ rank: i + 1, ...pick(r), me: r.id === me })),
        mine: meRow ? { rank: myRank || null, ...pick(meRow) } : null,
      });
    }

    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const id = typeof b.id === 'string' && /^[a-z0-9]{8,32}$/.test(b.id) ? b.id : null;
      if (id && b.remove === true) {
        const mineAll = await listAll(`lb/${id}/`);
        if (mineAll.length) await del(mineAll.map(x => x.url));
        return res.status(200).json({ ok: true, removed: mineAll.length });
      }
      const nick = cleanNick(b.nick);
      const score = Number.isInteger(b.score) && b.score >= 0 && b.score <= MAX_SCORE ? b.score : null;
      const lv = Number.isInteger(b.lv) && b.lv >= 0 && b.lv <= 99 ? b.lv : 0;
      if (!id || !nick || score === null) return res.status(400).json({ error: '잘못된 요청' });

      const blobs = await listAll(`lb/${id}/`);
      const mine = blobs.map(x => ({ ...parse(x.pathname, x.uploadedAt), url: x.url, pathname: x.pathname })).filter(x => x.id);
      const prev = mine.reduce((a, x) => (!a || x.score > a.score ? x : a), null);
      let keepScore = score, keepLv = lv;
      if (prev && prev.score >= score) { keepScore = prev.score; keepLv = Math.max(prev.lv, lv); }
      else if (prev) keepLv = Math.max(prev.lv, lv);
      // 기수: 처음 온 해병에게 지금까지 가장 큰 기수 + 1
      let gisu = prev && prev.gisu ? prev.gisu : 0;
      if (!gisu) {
        const every = (await listAll('lb/')).map(b => parse(b.pathname, b.uploadedAt)).filter(Boolean);
        gisu = every.reduce((m, r) => Math.max(m, r.gisu), 0) + 1;
      }
      const path = `lb/${id}/${keepScore}_${keepLv}_g${gisu}_${Buffer.from(nick, 'utf8').toString('base64url')}.txt`;
      if (!(mine.length === 1 && mine[0].pathname === path)) {
        await put(path, String(keepScore), { access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'text/plain' });
        const old = blobs.filter(x => x.pathname !== path).map(x => x.url);
        if (old.length) await del(old);
      }
      return res.status(200).json({ ok: true, best: keepScore, lv: keepLv, gisu, improved: !prev || score > prev.score });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'GET 또는 POST만 가능' });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: '서버 오류' });
  }
}

function pick(r) { return { nick: r.nick, score: r.score, lv: r.lv, gisu: r.gisu }; }

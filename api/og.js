// 링크 미리보기 이미지 (og:image). 원본은 Neon의 assets 표에 있고, CDN이 오래 캐시한다.
import { neon } from '@neondatabase/serverless';

const sql = neon(process.env.DATABASE_URL);

export default async function handler(req, res) {
  try {
    const [row] = await sql`SELECT type, body FROM assets WHERE name = 'og.jpg'`;
    if (!row) return res.status(404).end();
    res.setHeader('Content-Type', row.type);
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000, immutable');
    return res.status(200).send(Buffer.from(row.body, 'base64'));
  } catch (e) {
    console.error(e);
    return res.status(500).end();
  }
}

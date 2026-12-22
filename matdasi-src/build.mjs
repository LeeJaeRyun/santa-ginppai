// 빌드: 클라이언트 → ../matdasi/game.js (Vercel이 그대로 서빙), 서버 → dist/neon/index.mjs (Neon 함수)
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const dev = process.argv.includes('--dev');

await build({
  entryPoints: [path.join(here, 'client/main.js')],
  bundle: true, format: 'esm', target: 'es2020', minify: !dev, sourcemap: dev ? 'inline' : false,
  legalComments: 'none', outfile: path.join(here, '../matdasi/game.js'),
  logLevel: 'info',
});
await build({
  entryPoints: [path.join(here, 'server/neon.js')],
  bundle: true, format: 'esm', platform: 'node', target: 'node22', minify: false,
  outfile: path.join(here, 'dist/neon/index.mjs'), logLevel: 'info',
});

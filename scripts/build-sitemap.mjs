/**
 * sitemap.xml を作る。
 *
 * このサイトのURLは yogai.net/?entry=◯◯ の形なので、載せるURLも同じ形にする。
 * 載せる画面は pageMeta.ts の indexable で決める。画面を足したらそちらを直せば、
 * ここは直さなくてよい。
 */
import { writeFileSync, readFileSync } from 'node:fs';

const SITE = 'https://yogai.net';
const src = readFileSync(new URL('../src/lib/pageMeta.ts', import.meta.url), 'utf8');

// entry と indexable の対を、定義の順に拾う。
const entries = [];
const re = /entry:\s*'([^']+)',[\s\S]*?indexable:\s*(true|false),/g;
let m;
while ((m = re.exec(src)) !== null) {
  if (m[2] === 'true') entries.push(m[1]);
}
if (entries.length === 0) throw new Error('載せる画面が見つかりません。pageMeta.ts を確認してください。');

const today = new Date().toISOString().slice(0, 10);
const urls = [
  { loc: `${SITE}/`, priority: '1.0' },
  ...entries.map((e) => ({ loc: `${SITE}/?entry=${e}`, priority: '0.8' })),
];

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${today}</lastmod>
    <priority>${u.priority}</priority>
  </url>`).join('\n')}
</urlset>
`;

writeFileSync(new URL('../public/sitemap.xml', import.meta.url), xml);
console.log(`sitemap.xml: ${urls.length}件`);

/**
 * ビルドのあとに、画面ごとのHTMLとサイトマップを dist/ へ書き出す。
 * 2026-12-18: 配っているHTMLがどの画面でも同じで、検索結果もSNSの共有も
 * すべて「Yoga Organization of Japan | Yoga AI」になっていたため。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HOME_META, PAGE_META } from '../src/lib/pageMeta';
import { buildEntryHtml, buildSitemap, entryPath } from '../src/lib/entryHtml';

const dist = 'dist';
const base = readFileSync(join(dist, 'index.html'), 'utf8');
const lastmod = new Date().toISOString().slice(0, 10);

// ホームは index.html をその場で書き換える。
writeFileSync(join(dist, 'index.html'), buildEntryHtml(base, HOME_META));

const metas = [HOME_META, ...Object.values(PAGE_META)];
let written = 0;
for (const meta of Object.values(PAGE_META)) {
  if (!meta.entry || !meta.indexable) continue;
  const dir = join(dist, meta.entry);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), buildEntryHtml(base, meta));
  written++;
}

writeFileSync(join(dist, 'sitemap.xml'), buildSitemap(metas, lastmod));
console.log(`prerender: ${written}ページ + ホーム、サイトマップ${metas.filter(m => m.sitemap ?? m.indexable).length}件`);
console.log(`  例: ${Object.values(PAGE_META).filter(m => m.entry && m.indexable).slice(0, 3).map(entryPath).join(' ')}`);

/**
 * 画面ごとのHTMLを、ビルドのあとに書き出すための文字列処理。
 *
 * 2026-12-18: 検索エンジンやSNSが受け取るHTMLは、どの画面でも同じだった
 * （題名は全部「Yoga Organization of Japan | Yoga AI」、本文36文字）。
 * pageMeta に題名と説明文はそろっているのに、ブラウザでJavaScriptが
 * 動いてからでないと入らないため。配るHTMLに先に入れておく。
 */
import type { PageMeta } from './pageMeta';

export const SITE_ORIGIN = 'https://yogai.net';

/** その画面のURL。ホームは "/"、ほかは "/<entry>"。 */
export function entryPath(meta: Pick<PageMeta, 'entry'>): string {
  return meta.entry ? `/${meta.entry}` : '/';
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** 題名・説明文・正規URL・OGを、その画面のものに差し替える。 */
export function buildEntryHtml(baseHtml: string, meta: PageMeta): string {
  const url = SITE_ORIGIN + entryPath(meta);
  const title = esc(meta.title);
  const desc = esc(meta.description);
  let html = baseHtml
    .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
    .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/s, `<meta name="description" content="${desc}" />`)
    .replace(/<meta\s*\n?\s*name="description"\s*\n?\s*content="[^"]*"\s*\n?\s*\/>/s, `<meta name="description" content="${desc}" />`)
    .replace(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${url}" />`)
    .replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${title}" />`)
    .replace(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${desc}" />`)
    .replace(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${title}" />`)
    .replace(/<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${desc}" />`);

  if (meta.image) {
    const image = `${SITE_ORIGIN}/${meta.image}`;
    html = html
      .replace(/<meta property="og:image" content="[^"]*" \/>/, `<meta property="og:image" content="${image}" />`)
      .replace(/<meta property="og:image:alt" content="[^"]*" \/>/, `<meta property="og:image:alt" content="${esc(meta.imageAlt ?? meta.title)}" />`)
      .replace(/<meta name="twitter:image" content="[^"]*" \/>/, `<meta name="twitter:image" content="${image}" />`);
  }

  // 正規URL。?entry= の形で来ても、同じ中身が1つのURLに集まるようにする。
  html = html.replace('</head>', `    <link rel="canonical" href="${url}" />\n</head>`);

  // JavaScriptが動かない相手に、何のページかを伝える。隠し文字は置かない。
  const noscript = `    <noscript>\n      <h1>${title}</h1>\n      <p>${desc}</p>\n      <p>この画面はJavaScriptで動きます。ご利用には有効にしてください。</p>\n    </noscript>\n`;
  html = html.replace('<div id="root"></div>', `<div id="root"></div>\n${noscript}`);
  return html;
}

/** サイトマップ。載せるのは indexable の画面だけ。 */
export function buildSitemap(metas: readonly PageMeta[], lastmod: string): string {
  const urls = metas.filter((m) => m.sitemap ?? m.indexable).map((m) => {
    const loc = SITE_ORIGIN + entryPath(m);
    const priority = m.entry ? '0.8' : '1.0';
    return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <priority>${priority}</priority>\n  </url>`;
  });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

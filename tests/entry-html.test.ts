import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildEntryHtml, buildSitemap, entryPath, SITE_ORIGIN } from '../src/lib/entryHtml';
import { HOME_META, PAGE_META } from '../src/lib/pageMeta';
import { readFileSync } from 'node:fs';

const base = readFileSync('index.html', 'utf8');
const mudra = PAGE_META.mudra;

// 2026-12-18: 配っているHTMLがどの画面でも同じで、題名は全部
// 「Yoga Organization of Japan | Yoga AI」、本文36文字だった。
test('画面ごとに題名と説明文が入る', () => {
  const html = buildEntryHtml(base, mudra);
  assert.match(html, /<title>ムドラ22種｜手の形と使い方｜Yoga AI<\/title>/);
  assert.ok(html.includes(mudra.description), '説明文が入る');
  assert.ok(!html.includes('<title>Yoga Organization of Japan'), '元の題名が残らない');
});

test('共有したときのカードも、その画面のものになる', () => {
  const html = buildEntryHtml(base, mudra);
  assert.match(html, /og:title" content="ムドラ22種/);
  assert.match(html, /og:url" content="https:\/\/yogai\.net\/mudra"/);
  assert.match(html, /twitter:title" content="ムドラ22種/);
});

test('正規URLを入れる（?entry= で来ても1つに集まる）', () => {
  assert.match(buildEntryHtml(base, mudra), /<link rel="canonical" href="https:\/\/yogai\.net\/mudra" \/>/);
  assert.match(buildEntryHtml(base, HOME_META), /<link rel="canonical" href="https:\/\/yogai\.net\/" \/>/);
});

test('JavaScriptが動かない相手にも、何の画面か伝える', () => {
  const html = buildEntryHtml(base, mudra);
  assert.match(html, /<noscript>[\s\S]*ムドラ22種[\s\S]*<\/noscript>/);
  // 隠し文字は置かない（表示しない本文を仕込まない）。
  assert.ok(!/display:\s*none/.test(html));
});

test('ホームは / 、ほかは /entry', () => {
  assert.equal(entryPath(HOME_META), '/');
  assert.equal(entryPath(mudra), '/mudra');
});

test('サイトマップは indexable の画面だけ、パス型のURLで', () => {
  const xml = buildSitemap([HOME_META, ...Object.values(PAGE_META)], '2026-12-18');
  assert.ok(xml.includes(`<loc>${SITE_ORIGIN}/</loc>`));
  assert.ok(xml.includes(`<loc>${SITE_ORIGIN}/mudra</loc>`));
  assert.ok(!xml.includes('?entry='), '古い形のURLは載せない');
  for (const m of Object.values(PAGE_META)) {
    if (!m.indexable && m.entry) assert.ok(!xml.includes(`/${m.entry}<`), `${m.entry} は載せない`);
  }
});

test('パス型のURLでも、その画面に入れるようにしてある', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /PAGE_META\[fromPath\]/);
  assert.match(app, /params\.get\('entry'\) \?\?/, '?entry= を先に見る（LINEのメニューが使っている）');
});

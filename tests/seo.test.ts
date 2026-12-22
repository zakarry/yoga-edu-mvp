import { test } from 'node:test';
import { buildSitemap } from '../src/lib/entryHtml';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { HOME_META, PAGE_META, metaForEntry, indexableEntries } from '../src/lib/pageMeta.ts';

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const robots = readFileSync(new URL('../public/robots.txt', import.meta.url), 'utf8');

test('画面ごとに違う題名と説明文を持つ', () => {
  const titles = new Set([HOME_META.title, ...Object.values(PAGE_META).map((m) => m.title)]);
  const descs = new Set([HOME_META.description, ...Object.values(PAGE_META).map((m) => m.description)]);
  assert.equal(titles.size, Object.keys(PAGE_META).length + 1, '題名が重複している');
  assert.equal(descs.size, Object.keys(PAGE_META).length + 1, '説明文が重複している');
});

test('検索結果で切れない長さに収める', () => {
  for (const [key, m] of Object.entries(PAGE_META)) {
    assert.ok(m.title.length <= 40, `${key} の題名が長い（${m.title.length}字）`);
    assert.ok(m.description.length <= 130, `${key} の説明文が長い（${m.description.length}字）`);
    // 短さが問題になるのは検索結果に出る画面だけ。
    if (m.indexable) {
      assert.ok(m.description.length >= 30, `${key} の説明文が短すぎる`);
    }
  }
});

test('効能や治療をうたわない', () => {
  const banned = ['治る', '治療', '改善します', '効果があります', '病気'];
  for (const [key, m] of Object.entries({ home: HOME_META, ...PAGE_META })) {
    for (const w of banned) {
      assert.ok(!m.title.includes(w) && !m.description.includes(w), `${key} に「${w}」がある`);
    }
  }
});

// 2026-12-22: indexable は「その画面のHTMLを書き出し、パス型URLで直接開けるようにするか」。
// 検索結果に出すかどうかは sitemap（省略時は indexable と同じ）。掲載の登録は、共有と
// 再読み込みのためにURLは要るが、検索結果には出さない。
const inSearchResults = (key: string) => PAGE_META[key].sitemap ?? PAGE_META[key].indexable;

test('個人の記録や手続きの画面は、検索結果に出さない', () => {
  for (const key of ['karte', 'listing', 'moderation']) {
    assert.equal(inSearchResults(key), false, `${key} を検索結果に出す設定になっている`);
    assert.ok(robots.includes(`Disallow: /?entry=${key}`), `robots.txt が ${key} を除いていない`);
  }
  assert.ok(!indexableEntries().includes('karte'));
  // 掲載の登録フォームも、検索結果には出さない（ログインが要る）。
  for (const key of ['listing/teacher', 'listing/school', 'listing/event', 'listing/club']) {
    assert.equal(inSearchResults(key), false, `${key} を検索結果に出す設定になっている`);
  }
});

test('サイトマップは画面の一覧と一致する', () => {
  // 2026-12-18: サイトマップはビルド時に dist/ へ作る（public に置かない）。
  // URLはパス型（/mudra）。?entry= も動くが、集めるのは1つのURLにする。
  const xml = buildSitemap([HOME_META, ...Object.values(PAGE_META)], '2026-12-18');
  for (const e of indexableEntries()) {
    if (!inSearchResults(e)) continue;
    assert.ok(xml.includes(`/${e}</loc>`), `サイトマップに ${e} が無い`);
  }
  for (const e of ['karte', 'listing', 'moderation']) {
    assert.ok(!xml.includes(`/${e}</loc>`), `サイトマップに ${e} が入っている`);
    assert.ok(robots.includes(`Disallow: /${e}`), `robots.txt がパス型の ${e} を除いていない`);
  }
  assert.ok(!xml.includes('?entry='), '古い形のURLを載せている');
  assert.ok(robots.includes('Sitemap: https://yogai.net/sitemap.xml'), 'robots.txt がサイトマップを指していない');
});

test('URLが変わったら、題名と説明文も変える', () => {
  assert.ok(app.includes('metaForEntry(key)'), '画面に合わせて題名を切り替えていない');
  assert.ok(app.includes('document.title = meta.title'), '題名を設定していない');
  for (const sel of ['meta[name="description"]', 'meta[property="og:title"]', 'link[rel="canonical"]']) {
    assert.ok(app.includes(sel), `${sel} を更新していない`);
  }
});

test('知らない entry でもホームの文言に落ちる', () => {
  assert.equal(metaForEntry('zzz-unknown').title, HOME_META.title);
  assert.equal(metaForEntry(null).title, HOME_META.title);
});

/**
 * 画面ごとの独立したURL（共有・再読み込み・検索のため）。
 *
 * 2026-12-22: 規約・プライバシー・プロYoga検定・ドリル・先生AI診断・掲載の登録・
 * 単独実践3種には自分のURLが無く、共有も再読み込みもできなかった。
 * あわせて、どのURLで開いても最初にホームの中身が一瞬出ていた
 * （聖地の記事で見つかった件）。URLを読んでから最初の描画をする。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAGE_META } from '../src/lib/pageMeta';

const app = readFileSync('src/App.tsx', 'utf8');
const wrangler = readFileSync('wrangler.jsonc', 'utf8');

/** このPRで追加したURL。entry → 着く画面。 */
const NEW_URLS: Record<string, string> = {
  terms: 'terms',
  privacy: 'privacy',
  'pro-yoga': 'pro-yoga',
  'pro-yoga/drill': 'pro-drill',
  'teacher-diagnosis': 'teacher-diagnosis',
  listing: 'listing-select',
  'listing/teacher': 'teacher-register',
  'listing/school': 'school-register',
  'listing/event': 'event-register',
  'listing/club': 'club-register',
  asana: 'practice-pick-asana',
  breath: 'practice-pick-breath',
  meditation: 'meditation',
};

test('追加したURLには、題名と説明文がある', () => {
  for (const entry of Object.keys(NEW_URLS)) {
    const meta = PAGE_META[entry];
    assert.ok(meta, `${entry} の設定が無い`);
    assert.equal(meta.entry, entry, `${entry} の entry が違う`);
    assert.ok(meta.title.length > 0 && meta.title.length <= 40, `${entry} の題名が長すぎる`);
    assert.ok(
      meta.description.length >= 30 && meta.description.length <= 130,
      `${entry} の説明文の長さが範囲外（${meta.description.length}字）`,
    );
  }
});

test('追加したURLは、それぞれの画面に着く', () => {
  for (const [entry, page] of Object.entries(NEW_URLS)) {
    // キーは、記号を含むときだけ引用符が付く（terms: / 'pro-yoga': ）。
    const key = entry.replace(/[./-]/g, '\\$&');
    assert.match(app, new RegExp(`'?${key}'?: '${page}'`), `${entry} が ${page} に着かない`);
  }
});

test('最初の描画でURLを読む（ホームの中身を一瞬出さない）', () => {
  // 画面の対応表は App の外に置く。中にあると、最初の描画で読めない。
  const atModuleScope = app.indexOf('const ENTRY_PAGE_MAP') < app.indexOf('function App(');
  assert.ok(atModuleScope, 'ENTRY_PAGE_MAP が App の中にある');
  assert.match(app, /useState<PageKey>\(initialPageFromUrl\)/, '最初の描画がホーム固定になっている');
  assert.match(app, /function readEntryFromUrl\(\)/);
  // 運営用の画面は、URLを打たれても最初の描画では出さない。
  assert.match(app, /NOT_ON_FIRST_PAINT[\s\S]{0,200}'listing-moderation'[\s\S]{0,80}'admin'/);
});

test('掲載の登録フォームは、検索結果に出さない（URLはある）', () => {
  for (const entry of ['listing', 'listing/teacher', 'listing/school', 'listing/event', 'listing/club']) {
    assert.equal(PAGE_META[entry].indexable, true, `${entry} のHTMLが書き出されない`);
    assert.equal(PAGE_META[entry].sitemap, false, `${entry} が検索結果に出る設定`);
  }
});

test('知らないURLには、日本語の案内を返す', () => {
  const html = readFileSync('public/404.html', 'utf8');
  assert.match(html, /<html lang="ja">/);
  assert.match(html, /ページが見つかりません/);
  assert.match(html, /name="robots" content="noindex"/);
  assert.match(html, /href="\/"/);
  // 404のまま返す（200で返すと、打ち間違えたURLまで検索に出る）。
  assert.match(wrangler, /"not_found_handling":\s*"404-page"/);
  assert.ok(
    !/"not_found_handling":\s*"single-page-application"/.test(wrangler),
    'SPA用の書き換えが入っている',
  );
});

test('先生AI診断の選択肢に、開発者向けの言い回しを残さない', () => {
  const page = readFileSync('src/components/TeacherDiagnosisPage.tsx', 'utf8');
  assert.ok(!page.includes('導線'), '「導線」が残っている');
});

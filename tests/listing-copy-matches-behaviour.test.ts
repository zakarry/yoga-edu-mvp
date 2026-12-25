/**
 * 画面の言葉を、実際の動きに合わせる（2026-12-22）。
 * 掲載は登録と同時に公開される。資格は本人の申告。問い合わせ先は連盟の一般フォーム。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync('src/App.tsx', 'utf8');
const form = readFileSync('src/components/RegisterForm.tsx', 'utf8');
const card = readFileSync('src/components/CardList.tsx', 'utf8');
const moderation = readFileSync('src/components/ListingModerationPage.tsx', 'utf8');
const admin = readFileSync('src/components/AdminDashboardPage.tsx', 'utf8');
const guardFiles = readFileSync('supabase/migrations/20261221073000_publish_listings_on_submit.sql', 'utf8');

test('実装は即時公開。画面に「申請」と書かない', () => {
  assert.match(guardFiles, /new\.is_published := true/, '即時公開ではなくなっている。画面の言葉も見直すこと');
  assert.ok(!form.includes('登録を申請する'));
  assert.ok(form.includes('この内容で公開する'));
  assert.ok(!app.includes('掲載を申請できます'));
  assert.ok(!moderation.includes('掲載の申請') && !moderation.includes('公開を待っている申請'));
  assert.ok(!admin.includes('掲載の申請'));
});

test('プライバシーポリシーに作業メモを残さない。問い合わせ先へ進める', () => {
  for (const memo of ['設定が必要', 'TODO', '仮文']) assert.ok(!app.includes(memo), `「${memo}」が残っている`);
  assert.match(app, /link: \{ label: '全日本ヨガ連盟への一般お問い合わせ', href: FEDERATION_CONTACT_FORM_URL \}/);
  // 専用窓口とは書かない（まだ決まっていない）。
  assert.ok(!/個人情報(専用|保護)窓口/.test(app));
});

test('フッターの3つのリンクは、それぞれ別の行き先', () => {
  const urls = ['FEDERATION_ABOUT_URL', 'FEDERATION_NEWS_URL', 'FEDERATION_CONTACT_FORM_URL'].map((name) => {
    // 2026-12-26: お問い合わせの行き先は、学び・検定でも使うので membershipOffers.ts に移した。
    const m = (app + readFileSync('src/lib/membershipOffers.ts', 'utf8')).match(new RegExp(`const ${name} = '([^']+)'`));
    assert.ok(m, `${name} が無い`);
    return m![1];
  });
  assert.equal(new Set(urls).size, 3);
  for (const u of urls) assert.ok(u.startsWith('https://'));
  assert.ok(!app.includes("window.open('https://yogaorg.jp/'"), 'トップへ飛ぶリンクが残っている');
});

test('プロYoga検定の表示は、本人申告と分かる', () => {
  assert.ok(card.includes('プロYoga検定取得（本人申告）'));
  assert.ok(!card.includes("'Professional Yoga取得'"));
  // 確認の仕組みが無いので、確認済みの印は出さない。
  for (const word of ['資格確認済み', '連盟確認済み', '認証済み']) assert.ok(!card.includes(word), `「${word}」を出している`);
});

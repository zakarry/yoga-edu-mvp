import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const fn = readFileSync(new URL('../supabase/functions/delete-account/index.ts', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const withdraw = readFileSync(new URL('../src/components/WithdrawPage.tsx', import.meta.url), 'utf8');
const migration = readFileSync(new URL('../supabase/migrations/20261221010000_analytics_default_on_for_new_members.sql', import.meta.url), 'utf8');

// 2026-12-21: 退会処理が本人の設定を見ずに全員のデータを匿名で残していた。
// プライバシーポリシーは「ONにした場合のみ」と約束しているので、約束違反だった。

test('退会で匿名データを残すのは、設定をONにしている人だけ', () => {
  assert.ok(fn.includes('.from("privacy_settings").select("allow_analytics")'));
  assert.ok(fn.includes('const keepForAnalytics = privacy?.allow_analytics === true'));
  assert.ok(fn.includes('if (keepForAnalytics && diagnoses'), '診断');
  assert.ok(fn.includes('if (keepForAnalytics && logs'), '実践記録');
});

test('検定と退会の記録は、設定に関係なく残す', () => {
  // ここは本人の同意ではなく、団体の記録として残すもの。
  const certPart = fn.slice(fn.indexOf('pro_yoga_certifications'), fn.indexOf('listingsRemoved = 0'));
  assert.ok(!certPart.includes('keepForAnalytics'));
  const logPart = fn.slice(fn.indexOf('account_deletions'), fn.indexOf('deleteUser'));
  assert.ok(!logPart.includes('keepForAnalytics'));
});

test('初期ONは、これから登録する人だけ', () => {
  assert.ok(migration.includes('alter column allow_analytics set default true'));
  // 既存の行を書き換えない
  assert.ok(!/update\s+public\.privacy_settings/i.test(migration), '既存の会員の設定は変えない');
  assert.ok(!/alter column allow_model_training/i.test(migration), 'モデル学習は触らない');
});

test('規約に、消えるものと残るものを書く', () => {
  const terms = app.slice(app.indexOf('第11条（退会・アカウント削除）'), app.indexOf('第11条（退会・アカウント削除）') + 1200);
  assert.ok(terms.includes('元に戻せず'));
  assert.ok(terms.includes('プロフェッショナルYoga検定の合格・認定の記録'));
  assert.ok(terms.includes('氏名・メールアドレスは含みません'));
  assert.ok(terms.includes('許可されていた場合に限り'), '匿名データは同意した人だけと書く');
});

test('プライバシーポリシーの初期値の説明を、実態に合わせる', () => {
  assert.ok(app.includes('2026年12月21日以降に新規登録された方について初期状態でONです'));
  assert.ok(app.includes('同日より前に登録された方は初期状態でOFFのまま'));
  // モデル学習はOFFのまま
  assert.ok(app.includes('「AIモデルの学習への利用」は、初期状態でOFF'));
});

test('退会画面で、全員のデータを残すとは書かない', () => {
  assert.ok(withdraw.includes('ONにしている場合に限り'));
  assert.ok(withdraw.includes('OFFの場合は残しません'));
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// 2026-12-17: 実践のあとに一言だけ聞き、記録に残す。
// 会話エンジンと同じく Supabase を引くため、ここはソース検査で見張る。
const service = readFileSync('src/services/practiceLogService.ts', 'utf8');
const page = readFileSync('src/components/MyAITeacherPage.tsx', 'utf8');
const migration = readFileSync('supabase/migrations/20261217120000_practice_log_fit.sql', 'utf8');

test('答えは3つだけで、DBの制約と画面が一致している', () => {
  for (const v of ['just_right', 'too_hard', 'too_easy']) {
    assert.ok(migration.includes(`'${v}'`), `${v} が制約にある`);
    assert.ok(page.includes(`'${v}'`), `${v} が画面にある`);
    assert.ok(service.includes(`'${v}'`), `${v} が型にある`);
  }
});

test('任意回答なので、既存の記録を壊さない', () => {
  assert.match(migration, /add column if not exists fit text;/, '既定値なしで足す');
  assert.match(migration, /fit is null or fit in/, 'null を許す');
  assert.doesNotMatch(migration, /not null/i);
  assert.doesNotMatch(migration, /\bupdate\s+public\.practice_logs\b/i, '既存の行は書き換えない');
});

test('保存の前に聞いて、1回のINSERTに含める（UPDATEの権限を足さない）', () => {
  assert.match(service, /fit: params\.fit \?\? null,/, 'INSERTに入る');
  assert.doesNotMatch(service, /\.update\(\{[^}]*fit/, 'あとから書き換えない');
  assert.match(page, /fit: practiceFit,/, '画面の答えが記録に渡る');
  // 質問は保存ボタンより前に置く。
  assert.ok(page.indexOf('practice-fit-ask') < page.indexOf('practice-save-btn'));
});

test('気分や体調としては扱わない（sensitiveの伏せ方の対象にしない）', () => {
  // mood_before / mood_after は allow_sensitive_data_storage で伏せられる。
  assert.match(service, /moodAfterToSave = allowSensitive/);
  assert.doesNotMatch(service, /fit.*allowSensitive|allowSensitive.*\bfit\b/);
});

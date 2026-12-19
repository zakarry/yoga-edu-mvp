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

// 2026-12-19: 本番のDBを見たら fit が一件も入っていなかった。聞いていたのは
// AI先生から入ったときだけで、ホームの呼吸ガイドから入ると自動保存されて
// 聞く場所が無かった。同じ実践なのに入口で記録の中身が変わっていた。
test('呼吸ガイドのページでも、実践後の一言を聞く', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /<PracticeFitAsk logId=\{breathworkFitLogId\} \/>/, '聞く場所がない');
  assert.match(app, /recordPractice\(auth, \{ type: 'pranayama'[\s\S]{0,160}then\(\(\{ logId \}\) => setBreathworkFitLogId\(logId\)\)/,
    '先に保存してから聞く形になっていない');
});

test('答えなくても、実践の記録は残る', () => {
  const ask = readFileSync('src/components/PracticeFitAsk.tsx', 'utf8');
  assert.match(ask, /if \(targets\.length === 0\) return null;/, '記録が無いときに聞いてはいけない');
  assert.ok(!/savePracticeLog|recordPractice/.test(ask), 'この部品は記録を作らない。書き足すだけ');
});

test('書き足せるのは fit だけ。本人の行だけ', () => {
  const sql = readFileSync('supabase/migrations/20261219130000_practice_log_set_fit.sql', 'utf8');
  assert.match(sql, /set fit = p_fit/);
  assert.match(sql, /and user_id = auth\.uid\(\)/, '他人の記録を書き換えられてはいけない');
  assert.match(sql, /not in \('just_right', 'too_hard', 'too_easy'\)/);
  assert.ok(!/for update/i.test(sql), 'practice_logs に UPDATE ポリシーを置かない');
  assert.match(sql, /grant execute on function public\.set_practice_log_fit\(uuid, text\) to authenticated;/);
  assert.match(sql, /revoke execute on function public\.set_practice_log_fit\(uuid, text\) from anon;/, 'anon に既定でEXECUTEが付く');
});

// 2026-12-19: 呼吸ガイドで形が固まったので、残りの経路にも同じ部品を置いた。
test('太陽礼拝・瞑想・今日の実践・単体アーサナにも、実践後の一言を置く', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /<PracticeFitAsk logId=\{meditationFitLogId\} \/>/, '瞑想');
  assert.match(app, /<PracticeFitAsk logId=\{suryaFitLogId\} \/>/, '太陽礼拝');
  const today = readFileSync('src/components/TodayPracticePage.tsx', 'utf8');
  assert.match(today, /<PracticeFitAsk logIds=\{fitLogIds\}/, '今日の実践・電車yoga');
  assert.match(today, /<PracticeFitAsk logId=\{fitLogId\} \/>/, '単体アーサナ');
});

// 2026-12-19: このページから太陽礼拝をやっても、記録が一件も残っていなかった。
// onComplete を渡しておらず、どこにも保存していなかった。
test('太陽礼拝のページでも、実践を記録する', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.match(app, /<SuryaNamaskarExperience\s+sequenceId="surya-namaskar-ayush"\s+onComplete=/, '記録されないまま');
  assert.match(app, /type: 'sequence',\s*\n\s*name: seq\?\.shortNameJa \?\? '太陽礼拝'/);
});

test('押し間違えたら、もう一度押して取り消せる', () => {
  const ask = readFileSync('src/components/PracticeFitAsk.tsx', 'utf8');
  assert.match(ask, /apply\(picked === value \? null : value\)/, '取り消せない');
});

test('今日の実践は、最後に一度だけ聞いて、その回の記録すべてに書く', () => {
  const today = readFileSync('src/components/TodayPracticePage.tsx', 'utf8');
  assert.match(today, /setFitLogIds\(\(prev\) => \[\.\.\.prev, logId\]\)/);
  const ask = readFileSync('src/components/PracticeFitAsk.tsx', 'utf8');
  assert.match(ask, /Promise\.all\(targets\.map\(\(id\) => setPracticeLogFit\(id, next\)\)\)/);
});

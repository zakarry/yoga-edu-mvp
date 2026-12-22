import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/components/MyPage.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');

// 2026-12-19 (オーナーの指示): カルテはまず「自分がここまで何をやったか」。
// ホームやAI先生から実践に入れるので、ヨガの活動を一番上にした。
test('カルテは「ヨガの活動 → いまの自分 → 次の一歩 → 先生が覚えていること」の順で、見出しは1つ', () => {
  const main = src.slice(src.lastIndexOf('data-testid="karte"'));
  const order = ['<PracticeActivityCard />', 'id="diagnosis-history"', 'id="next-step"', '<TeacherRemembersCard'].map((m) => main.indexOf(m));
  assert.ok(order.every((i) => i >= 0), String(order));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.equal(src.match(/<h1 className="karte-title">myYOGAカルテ<\/h1>/g)?.length, 1);
  assert.doesNotMatch(src, /ローカル保存|この端末に診断履歴を保存しています/);
});

// 2026-12-22 (オーナーの指示「カルテにあったほうがいいよね」): My Teacher をこの一覧から外した。
// 登録しても「カルテのどこにも出てこない」と指摘を受けたため。置き場所は tests/my-teacher-on-karte.test.ts が見る。
test('設定・保存・削除は「設定とデータ」にまとまり、カルテ本体には並ばない', () => {
  const settings = src.slice(src.indexOf("if (view === 'settings')"), src.indexOf('const head = ('));
  for (const part of ['<ProfileSection />', '<PrivacySection />', '{cloudDiagnosisSection}', '{cloudPracticeSection}', '{aiTeacherMemorySection}', '{teachingJourneySection}']) {
    assert.ok(settings.includes(part), part);
    assert.equal(src.split(part).length - 1, 1, `${part} appears once`);
  }
});

test('おすすめスクールは掲載があるときだけ出す。次の一歩はホームと同じ今日の実践', () => {
  assert.match(src, /schools\.length > 0 && \(/);
  assert.match(src, /onClick=\{onOpenTodayPractice\}>今日の実践へ/);
  assert.match(app, /onOpenTodayPractice=\{openTodayPractice\}/);
  assert.doesNotMatch(src, /recommendedYogaPose/);
});

test('空いた日は「未記録」と呼び、不足とは言わない。保存先を言葉で示す', () => {
  assert.match(src, /印のない日は「未記録」です/);
  assert.match(src, /記録はアカウントに保存しています。/);
  assert.match(src, /このスマホだけに記録しています/);
  assert.doesNotMatch(src, /3つがそろいます|足りません|サボ/);
});

test('カルテから始める診断は、ホームと同じ無料AI診断', () => {
  assert.doesNotMatch(app, /CloudDiagnosisSection onStartDiagnosis=\{\(\) => moveTo\('diagnosis-v2'\)\}/);
});

test('新しい会員の既定値は、自分の記録に関わる3つだけがオン。いまの会員は書き換えない', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261213010000_records_on_by_default_for_new_members.sql', import.meta.url), 'utf8');
  const on = [...sql.matchAll(/alter column (\w+) set default true/g)].map((m) => m[1]).sort();
  assert.deepEqual(on, ['allow_ai_memory', 'save_diagnosis', 'save_practice_history']);
  // 要配慮個人情報・第三者提供・統計・学習は既定オフのまま
  for (const k of ['allow_sensitive_data_storage', 'allow_teacher_sharing', 'allow_analytics', 'allow_model_training']) {
    assert.doesNotMatch(sql, new RegExp(`${k}[^\\n]*set default true`), k);
  }
  const statements = sql.split('\n').filter((line) => !line.trim().startsWith('--')).join('\n');
  assert.doesNotMatch(statements, /\bupdate\b/i, '既存会員の設定は書き換えない');
});

test('プライバシーポリシーに、どれが初めからオンかと、いつでもオフにできることを書く', () => {
  assert.match(app, /初期状態でONです/);
  assert.match(app, /設定画面でいつでもOFFにできます/);
  assert.match(app, /既に会員登録済みの方の設定は、この変更によって変わりません/);
  for (const k of ['リアル先生との共有', '身体状態等のセンシティブ情報', 'AIモデルの学習']) {
    assert.ok(app.includes(k), k);
  }
  assert.doesNotMatch(app, /各設定はデフォルトでOFFとなっており/);
});

test('オフの会員へのお誘いは、本人が押したときだけ設定を変え、答えた人には二度出さない', () => {
  const offer = src.slice(src.indexOf('function SaveToAccountOffer'), src.indexOf('/** ヨガの活動'));
  assert.match(offer, /hasConsentDecision\(auth\.user\.id, 'store_practice'\)/);
  assert.match(offer, /if \(granted\) await auth\.updatePrivacy\(\{ save_practice_history: true \}\)/);
  assert.match(offer, /recordConsentEvent\(auth\.user\.id, 'store_practice', granted/);
  // 「このままにする」も記録して、二度は聞かない
  assert.match(offer, /onClick=\{\(\) => void answer\(false\)\}/);
});

test('会話には、本人の記憶（またやりたい／好みではない）が渡る。設定がオフなら何も渡さない', () => {
  const engine = readFileSync(new URL('../src/services/conversationEngine.ts', import.meta.url), 'utf8');
  assert.match(engine, /dislikedPractices: context\.memorySummary\.dislikedPractices/);
  const ctx = readFileSync(new URL('../src/services/teacherContextService.ts', import.meta.url), 'utf8');
  assert.match(ctx, /\(await memoryAllowed\(userId\)\) \? await getMemory\(userId\) : \[\]/);
  // ログインしていない人は、このスマホの記憶が本人の記憶
  assert.match(ctx, /if \(!userId \|\| !supabase\) return true;/);
  // プログラムを作る前の会話でも、アカウントの記憶を使う
  const page = readFileSync(new URL('../src/components/MyAITeacherPage.tsx', import.meta.url), 'utf8');
  assert.match(page, /memorySummary: memorySummaryOverride \?\? summarizeMemory\(loadLocalMemory\(\)\)/);
  assert.match(page, /const allowed = await memoryAllowed\(auth\.user\?\.id \?\? null\);/);
  assert.match(page, /setMemorySummary\(allowed \? summary : null\)/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/components/MyPage.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');

test('カルテは「いまの自分 → 次の一歩 → ヨガの活動 → 先生が覚えていること」の順で、見出しは1つ', () => {
  const main = src.slice(src.lastIndexOf('data-testid="karte"'));
  const order = ['id="diagnosis-history"', 'id="next-step"', '<PracticeActivityCard />', '<TeacherRemembersCard'].map((m) => main.indexOf(m));
  assert.ok(order.every((i) => i >= 0), String(order));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  assert.equal(src.match(/<h1 className="karte-title">myYOGAカルテ<\/h1>/g)?.length, 1);
  assert.doesNotMatch(src, /ローカル保存|この端末に診断履歴を保存しています/);
});

test('設定・保存・削除・先生とのつながりは「設定とデータ」にまとまり、カルテ本体には並ばない', () => {
  const settings = src.slice(src.indexOf("if (view === 'settings')"), src.indexOf('const head = ('));
  for (const part of ['<ProfileSection />', '<PrivacySection />', '{cloudDiagnosisSection}', '{cloudPracticeSection}', '{aiTeacherMemorySection}', '{myTeacherSection}', '{teachingJourneySection}']) {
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

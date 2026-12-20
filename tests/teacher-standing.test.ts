import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const card = readFileSync(new URL('../src/components/TeacherStandingCard.tsx', import.meta.url), 'utf8');
const page = readFileSync(new URL('../src/components/MyPage.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');

// 2026-12-20: 診断・検定・掲載が別々のカードに出ていて、先生から見ると
// 自分の立ち位置が一目で分からなかった。要約と次の一歩を一枚にまとめる。

test('診断・検定・掲載の三つを、同じカードに出す', () => {
  assert.ok(card.includes('data-testid="standing-listing"'));
  assert.ok(card.includes('data-testid="standing-pro"'));
  assert.ok(card.includes('data-testid="standing-diagnosis"'));
});

test('掲載は、公開中と確認待ちを分けて数える', () => {
  assert.ok(card.includes('listings.filter((l) => l.isPublished)'));
  assert.ok(card.includes('listings.filter((l) => !l.isPublished)'));
  assert.ok(card.includes("'未登録'"));
});

test('次の一歩は一つだけ出す', () => {
  // 足りていないものを上から順に一つ選ぶ。全部並べない。
  const next = card.slice(card.indexOf('const nextStep ='), card.indexOf('<section className="karte-card teacher-standing"'));
  assert.ok(next.includes('listings.length === 0'), '掲載が先');
  assert.ok(next.includes('!latest'), '次に診断');
  assert.ok(next.includes("=== 'not_started'"), '次に検定');
  assert.equal((card.match(/teacher-standing-next/g) ?? []).length, 1);
});

test('掲載や診断があれば、役割の欄が生徒でも出す', () => {
  // 2026-12-20: role は登録時のまま更新されないので、掲載を持つ先生にも出なかった。
  assert.ok(card.includes('const actsAsTeacher'));
  assert.ok(card.includes("auth.profile?.role !== 'student'"));
  assert.ok(card.includes('listings.length > 0'), '掲載があれば出す');
  assert.ok(card.includes('latest !== null'), '先生診断があれば出す');
  assert.ok(card.includes('proYoga !== null'), '検定の記録があれば出す');
  assert.ok(card.includes('if (!userId) return null;'), 'ログインしていなければ出さない');
});

test('何もしていない生徒には出さない', () => {
  assert.ok(card.includes('if (!actsAsTeacher) return null;'));
});

test('同じ判定を、下の詳しい欄にもそろえる', () => {
  const journey = readFileSync(new URL('../src/components/MyTeachingJourney.tsx', import.meta.url), 'utf8');
  assert.match(journey, /role === 'student' && !proYoga && \(diagnoses\?\.length \?\? 0\) === 0/);
});

test('カルテへの入口を二つ並べない', () => {
  const panel = readFileSync(new URL('../src/components/AuthPanel.tsx', import.meta.url), 'utf8');
  // 「カルテ」と「退出」は、すぐ隣のメニューの「myYOGAカルテ」「ログアウト」と重なっていた。
  assert.ok(!panel.includes('>カルテ</button>'));
  assert.ok(!panel.includes('>退出</button>'));
});

test('検定の取得状況を、確認済みと書かない', () => {
  assert.ok(card.includes('ご本人の申告'));
  assert.ok(!card.includes('連盟確認済み'));
  assert.ok(!card.includes('認定済みの先生'));
});

test('カルテの先生欄の先頭に置く', () => {
  assert.ok(page.includes('{teacherStandingSection}'));
  const standing = page.indexOf('{teacherStandingSection}');
  const journey = page.indexOf('{teachingJourneySection}');
  assert.ok(standing < journey, '詳しい欄より前に出す');
  assert.ok(app.includes('<TeacherStandingCard'));
});

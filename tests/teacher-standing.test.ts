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

test('生徒だけの人には出さない', () => {
  assert.ok(card.includes("auth.profile?.role === 'student'"));
  assert.ok(card.includes('if (!userId) return null;'), 'ログインしていなければ出さない');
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

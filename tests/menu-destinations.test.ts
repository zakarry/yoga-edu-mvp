/**
 * メニュー（Yoga AIでできること）の行き先。
 *
 * 2026-12-22: Asana・Pranayama・Dhyana が3つともAI先生に着き、
 * 診断履歴・My Practice・My Teacher・My Teaching Journey が4つともカルテの先頭に着いていた。
 * 押した言葉と、着く場所を合わせる。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const map = readFileSync('src/components/SiteMapPage.tsx', 'utf8');
const app = readFileSync('src/App.tsx', 'utf8');
const myPage = readFileSync('src/components/MyPage.tsx', 'utf8');

test('実践の3つは、それぞれの選択画面へ', () => {
  assert.match(map, /'アーサナだけ（Asana）', page: 'practice-pick-asana'/);
  assert.match(map, /'呼吸だけ（Pranayama）', page: 'practice-pick-breath'/);
  assert.match(map, /'瞑想だけ（Dhyana）', page: 'meditation'/);
  // AI先生の入口は残す。
  assert.match(map, /'My AI Teacher', page: 'ai-teacher'/);
  // ホームと同じ行き先であること。
  for (const page of ['practice-pick-asana', 'practice-pick-breath', 'meditation']) {
    assert.ok(app.includes(`moveTo('${page}')`), `ホームに ${page} が無い`);
  }
});

test('記録の項目は、カルテのその場所へ', () => {
  const pairs: Array<[string, string | null]> = [
    ['myYOGAカルテ', null],
    ['診断の履歴', 'diagnosis-history'],
    ['ヨガの活動（実践の記録）', 'activity'],
    ['通っている先生（My Teacher）', 'my-teacher'],
    ['先生としての記録', 'teaching-journey'],
  ];
  for (const [label, section] of pairs) {
    const call = section ? `onOpenKarte('${section}')` : 'onOpenKarte()';
    assert.ok(map.includes(`{ label: '${label}', action: () => ${call} }`), `${label} の行き先が違う`);
    // 行き先の目印が、カルテの中に実在すること。
    if (section) assert.ok(myPage.includes(`id="${section}"`), `カルテに ${section} の目印が無い`);
  }
  assert.match(app, /onOpenKarte=\{\(section\) => \{ setKarteSection\(section \?\? null\); moveTo\('my-page'\); \}\}/);
});

test('「設定とデータ」の中の項目は、その画面を開いてから運ぶ', () => {
  assert.match(myPage, /const SETTINGS_SECTIONS = \[/);
  assert.ok(myPage.includes("'teaching-journey'"), '先生としての記録が設定側の一覧に無い');
  assert.match(myPage, /initialSection && SETTINGS_SECTIONS\.includes\(initialSection\) \? 'settings' : 'karte'/);
});

test('準備中の書き方を、サイト全体でそろえる', () => {
  assert.ok(!map.includes('Coming Later'), '英語の準備中が残っている');
  assert.ok(map.includes('<small>準備中</small>'));
});

test('利用者向けの画面に、作る側の言葉を残さない', () => {
  const learn = readFileSync('src/components/LearnHubPage.tsx', 'utf8');
  const listing = app.slice(app.indexOf('掲載する種類を選んでください'), app.indexOf('掲載する種類を選んでください') + 2000);
  for (const [file, text] of [['SiteMapPage', map], ['LearnHubPage', learn], ['App(掲載)', listing]] as const) {
    for (const word of ['導線', '関連Knowledge']) {
      assert.ok(!text.includes(word), `${file} に「${word}」が残っている`);
    }
  }
});

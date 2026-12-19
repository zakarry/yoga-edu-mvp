import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const cards = readFileSync(new URL('../src/components/CardList.tsx', import.meta.url), 'utf8');

// 2026-12-19 (オーナーの指示): 認定バッジより、プロYogaの先生を特別扱いする。
test('探す一覧で、プロYogaの先生を先に出す。ほかの並びは変えない', () => {
  assert.match(app, /function isProYogaTeacher\(item: SearchItem\) \{\s*\n\s*return item\.type === 'teacher' && item\.proYogaStatus\.includes\('取得'\);/);
  assert.match(app, /const pro = Number\(isProYogaTeacher\(b\.item\)\) - Number\(isProYogaTeacher\(a\.item\)\);\s*\n\s*return pro !== 0 \? pro : a\.index - b\.index;/);
});

test('診断のおすすめでも、同点ならプロYogaの先生を上に', () => {
  assert.match(app, /const proDiff = Number\(isProYogaTeacher\(b\.item\)\) - Number\(isProYogaTeacher\(a\.item\)\);/);
  // 点数が先。プロYogaは同点のときだけ効く。
  const block = app.slice(app.indexOf('const recommendedTeachers'), app.indexOf('const recommendedTeachers') + 700);
  assert.ok(block.indexOf('scoreDiff') < block.indexOf('proDiff'), '点数よりプロYogaが先に効いている');
});

test('探すページに、プロYogaの先生から探す入口がある', () => {
  assert.match(app, /data-testid="search-pro-entry"/);
  assert.match(app, /setSearchType\('teacher'\); setSearchFeatures\(\['プロYoga対応'\]\)/);
});

test('取得は本人の申告。確認済みとは書かない', () => {
  assert.match(app, /取得状況は先生ご本人の申告です。/);
  for (const wrong of ['連盟確認済み', '運営確認済み', '認証済み']) {
    assert.ok(!app.includes(wrong), wrong);
    assert.ok(!cards.includes(wrong), wrong);
  }
});

test('先生のバッジだけ太くする。スクールやイベントは変えない', () => {
  assert.match(cards, /strong: item\.type === 'teacher'/);
  assert.match(cards, /badge\.strong \? ' card-badge-pro' : ''/);
});

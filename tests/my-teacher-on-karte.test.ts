/**
 * My Teacher の置き場所。
 *
 * 2026-12-22: 登録しても「カルテのどこにも出てこない」と指摘を受けた。
 * 実際は保存されていて、「設定とデータ」の中の「教える方・先生とのつながり」に
 * だけ出していた。退会ボタン（#187）と同じ箱で、同じ見つからなさだった。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const myPage = readFileSync('src/components/MyPage.tsx', 'utf8');
const section = readFileSync('src/components/MyTeacherSection.tsx', 'utf8');

const settingsView = myPage.slice(myPage.indexOf("if (view === 'settings')"), myPage.indexOf('const head = ('));
const karteViews = myPage.slice(myPage.indexOf('const head = ('));

test('My Teacher はカルテ本体に出す', () => {
  assert.ok(karteViews.includes('{myTeacherSection}'), 'カルテ本体に出していない');
  // 診断前のカルテにも出す（先生だけ登録した人が見失わないように）。
  const first = myPage.slice(myPage.indexOf("data-testid=\"karte-first\""), myPage.indexOf('const groups ='));
  assert.ok(first.includes('{myTeacherSection}'), '診断前のカルテに出していない');
});

test('「設定とデータ」には置かない（二重に出さない）', () => {
  assert.ok(!settingsView.includes('{myTeacherSection}'), '設定側に残っている');
  // 掲載のほうは設定側のまま。
  assert.ok(settingsView.includes('{myListingsSection}'), 'あなたの掲載まで動かしている');
});

test('先生に通知しないことを、その場で書いておく', () => {
  assert.ok(section.includes('先生への通知は行われません'), '通知しないと書いていない');
});

test('DBの値をそのまま画面に出さない', () => {
  for (const raw of ["{item.relationshipType}"]) {
    assert.ok(!section.includes(raw), `${raw} をそのまま出している`);
  }
  assert.ok(section.includes('relationshipLabel(item.relationshipType)'), '日本語に直していない');
  assert.ok(section.includes('通っている先生'), 'regular の日本語が無い');
});

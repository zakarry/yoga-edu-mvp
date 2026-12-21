import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../src/components/MyPage.tsx', import.meta.url), 'utf8');

/*
  私のコメントに見出しの語を書くと、このテスト自身がそれに当たる。見出しはJSXの
  形で探すこと。

  2026-12-22: 退会の入口が「教える方・先生とのつながり」の中にあり、退会しようと
  した人が見つけられなかった。退会はアカウントの操作で、先生の話ではない。
  データを消す節の直後に、見出しを付けた独立の節として置く。
*/

test('退会は、見出しの付いた独立した節にある', () => {
  assert.ok(page.includes('id="withdraw"'), '退会の節が無い');
  const block = page.slice(page.indexOf('id="withdraw"'), page.indexOf('id="withdraw"') + 900);
  assert.ok(block.includes('<h2 className="karte-group-title">退会</h2>'), '見出しが無い');
  assert.ok(block.includes('>退会する<'), 'ボタンが節の中に無い');
  assert.ok(block.includes('元に戻せません'), '取り消せないことを書いていない');
});

test('退会は、先生向けの節の中に入れない', () => {
  const withdraw = page.indexOf('id="withdraw"');
  const teacherGroup = page.indexOf('karte-group-title">教える方・先生とのつながり<');
  assert.ok(withdraw > 0 && teacherGroup > 0);
  assert.ok(withdraw < teacherGroup, '退会が先生の節より後ろにある');
  // 退会は先生の節より前にあるので、先生の節から先に退会ボタンが無いことを見る。
  assert.ok(!page.slice(teacherGroup).includes('>退会する<'), '先生の節より後ろに退会が残っている');
  assert.equal(page.split('>退会する<').length - 1, 1, '退会ボタンが複数ある');
});

test('退会は、データを消す節のすぐ後に置く', () => {
  const records = page.indexOf('id="records"');
  const withdraw = page.indexOf('id="withdraw"');
  assert.ok(records > 0 && withdraw > records, 'データを消す節より前にある');
  const between = page.slice(records, withdraw);
  assert.ok(!between.includes('karte-group-title">教える方'), '間に別の節が挟まっている');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// 2026-12-14 外部レビュー：制作途中の言い回しや、音声エンジンの内部状態が利用者に見えていた。
// 管理者向けの画面（Admin*, BM5Admin*）は調査に使うので対象外。

const PAGES = readdirSync('src/components')
  .filter((f) => f.endsWith('.tsx') && !/^(Admin|BM5Admin)/.test(f))
  .map((f) => `src/components/${f}`)
  .concat('src/App.tsx');

test('利用者に見える画面に、制作途中の言い回しを残さない', () => {
  // 「公式感のある」は作り手の目標であって、利用者への説明ではない。
  // 「Bolt」「ダミー」は作るときの言葉で、利用者には意味が伝わらない。
  for (const path of PAGES) {
    const source = readFileSync(path, 'utf8');
    for (const word of ['公式感', 'Bolt版', 'ダミー', 'フロント内']) {
      assert.ok(!source.includes(word), `${path}: 「${word}」`);
    }
  }
});

test('音声エンジンの内部状態は、管理者にだけ表示する', () => {
  const source = readFileSync('src/components/MyAITeacherPage.tsx', 'utf8');
  // 内部状態を出す箇所は、すべて is_admin の中にある。
  for (const marker of ['ai-teacher-voice-diag', 'ai-teacher-voice-status-name']) {
    const index = source.indexOf(marker);
    assert.ok(index > 0, marker);
    const before = source.slice(Math.max(0, index - 400), index);
    assert.match(before, /auth\.profile\?\.is_admin/, marker);
  }
});

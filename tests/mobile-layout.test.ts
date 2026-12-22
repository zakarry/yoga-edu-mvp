/**
 * 狭い画面で、文字や押すところが箱からはみ出さない（2026-12-22）。
 * 実際の見え方は tests/browser と手元の巡回で確かめる。ここは原因になった指定を見張る。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync('src/styles/global.css', 'utf8');

test('見出しの箱は、中身の最小幅より縮める', () => {
  // 1fr は min-content より縮まない。掲載カテゴリ選択がスマホで右に切れていた。
  const block = css.slice(css.indexOf('/* Fix: compact-hero for box-breathing page */'));
  assert.match(block.slice(0, 220), /\.compact-hero \{[^}]*grid-template-columns: minmax\(0, 1fr\)/);
});

test('AI先生の入力欄は、既定の幅で行を広げない', () => {
  assert.match(css, /\.ai-teacher-chat-input-row input \{[^}]*min-width: 0/);
  assert.match(css, /\.ai-teacher-chat-input-row \{[^}]*flex-wrap: wrap/);
});

test('ムドラの絞り込みボタンに、見た目が付いている', () => {
  assert.match(css, /\.mudra-use-filter \.chip \{/);
  assert.match(css, /\.mudra-use-filter \.chip\.is-active \{/);
  // 押している状態が、色で分かる。
  const active = css.slice(css.indexOf('.mudra-use-filter .chip.is-active {'));
  assert.match(active.slice(0, 160), /background: var\(--green-strong\)/);
});

/**
 * 先生AI診断は、答える前に点数を出さない。
 *
 * 2026-12-22: 開いた時点で12項目が選択済みで、そこから計算した5軸スコアが
 * 「あなたの現在地」として出ていた。本人は何も答えていない。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync('src/components/TeacherDiagnosisPage.tsx', 'utf8');
const initial = page.slice(page.indexOf('const initialInput'), page.indexOf('function toggleItem'));

test('初期値は空', () => {
  assert.match(initial, /teachingYears: '',/);
  // 配列の項目は、どれも空で始まる。
  const filled = [...initial.matchAll(/(\w+): \[([^\]]*)\]/g)].filter((m) => m[2].trim() !== '');
  assert.deepEqual(filled.map((m) => m[1]), [], '初めから選ばれている項目がある');
});

test('答える前は点数を出さず、答えた分だけ出す', () => {
  assert.match(page, /selectedCount === 0 \? \(/);
  assert.match(page, /data-testid="teacher-score-preview-empty"/);
  assert.match(page, /下の質問に答えると、ここに5軸の点数が出ます。/);
  // 点数そのものは、答えがあるときだけ描く。
  const previewBlock = page.slice(page.indexOf('selectedCount === 0 ?'), page.indexOf('</section>', page.indexOf('selectedCount === 0 ?')));
  assert.ok(previewBlock.includes('scorePreview[axis.key]'));
  assert.ok(previewBlock.indexOf('teacher-score-preview-empty') < previewBlock.indexOf('scorePreview[axis.key]'));
});

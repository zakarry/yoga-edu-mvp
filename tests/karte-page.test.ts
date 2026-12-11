import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/components/MyPage.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');

test('カルテは「いまの自分 → 変化 → 次の一歩 → 記録 → 設定」の順で、同じ枠を二度出さない', () => {
  assert.equal(src.match(/title="最新のおすすめスクール"/g)?.length, 1);
  assert.doesNotMatch(src, /ローカル保存|この端末に診断履歴を保存しています/);
  const main = src.slice(src.lastIndexOf('<div className="page-shell mypage-shell">'));
  const at = (id: string) => main.indexOf(`id="${id}"`) >= 0 ? main.indexOf(`id="${id}"`) : main.indexOf(`{${id}}`);
  const order = ['diagnosis-history', 'change', 'next-step', 'recordsSection', 'settingsSection'].map(at);
  assert.ok(order.every(i => i >= 0), String(order));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
});

test('カルテから始める診断は、ホームと同じ無料AI診断', () => {
  assert.doesNotMatch(app, /CloudDiagnosisSection onStartDiagnosis=\{\(\) => moveTo\('diagnosis-v2'\)\}/);
});

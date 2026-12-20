import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

/*
  2026-12-21: tests/ に置いただけでCIで走っていないテストが4本あった。
  書いた本人（私）が package.json に足し忘れていた。走らないテストは、
  通っていると錯覚させるぶん、無いより悪い。足し忘れをここで落とす。
*/

const root = new URL('../', import.meta.url);
const pkg = readFileSync(new URL('package.json', root), 'utf8');
const workflows = readdirSync(new URL('.github/workflows/', root))
  .map((f) => readFileSync(new URL('.github/workflows/' + f, root), 'utf8'))
  .join('\n');
const wired = pkg + '\n' + workflows;

test('tests/ 直下のテストは、すべてCIのどこかで走る', () => {
  const files = readdirSync(new URL('tests/', root)).filter((f) => /\.test\.tsx?$/.test(f));
  const orphans = files.filter((f) => !wired.includes('tests/' + f));
  assert.deepEqual(orphans, [], `CIで走っていないテスト: ${orphans.join(', ')}`);
});

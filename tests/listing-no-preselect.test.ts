import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const form = readFileSync(new URL('../src/components/RegisterForm.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');

// 2026-12-20: 選択式の欄が先頭の選択肢を初期値にしていた。活動地域「北海道」、
// オンライン対応「可能」、個人活動の有無「あり」が、答えていないのに保存されていた。

test('選択式の欄に、初期値を置かない', () => {
  const fn = form.slice(form.indexOf('function getDefaultValue'), form.indexOf('export function RegisterForm'));
  assert.ok(!fn.includes('field.options[0]'), '先頭の選択肢を初期値にしない');
  assert.ok(fn.includes("if (field.type === 'multiselect') return [] as string[];"), '複数選択は空の配列のまま');
});

test('選んでいないことが、画面で分かる', () => {
  assert.match(form, /<option value="">選んでください<\/option>/);
});

test('活動地域は、空のままでは送れない', () => {
  assert.match(app, /name: 'activityRegion'[^}]*required: true/);
  assert.match(form, /required=\{field\.required\}/);
});

test('答えていない欄が、勝手に「できる」側にならない', () => {
  const build = app.slice(app.indexOf('function buildTeacherFromForm'), app.indexOf('function contactFromForm'));
  // オンライン対応は、はっきり「可能」と答えたときだけ掲載に出す
  assert.ok(build.includes("asString(values.onlineSupport) === '可能' ? ['オンライン'] : []"));
  // 外国人対応・プロYogaは、未回答なら控えめな側
  assert.ok(build.includes("|| '対応不可'"));
  assert.ok(build.includes("|| '未取得'"));
});

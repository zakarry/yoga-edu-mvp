import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const svc = readFileSync(new URL('../src/services/directoryService.ts', import.meta.url), 'utf8');
const form = readFileSync(new URL('../src/components/RegisterForm.tsx', import.meta.url), 'utf8');
const edit = readFileSync(new URL('../src/components/ListingEditPage.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');

// 2026-12-20: 登録したあとに直す手段が無かった（DBの権限はあるのに画面が無い）。
// 掲載の列は表示用に加工されていて元の回答に戻せないので、回答そのものを残す。

// 2026-12-22: 「そのまま」残していたため、非公開のメール・電話まで公開の行に入っていた。
// 残すのは公開してよい値だけ。非公開の値は listing_contacts に置く（tests/listing-private-fields.test.ts）。
test('登録のときに、公開してよい入力値を残す', () => {
  assert.match(svc, /formValues\?: Record<string, string \| string\[\]>/);
  assert.ok(svc.includes('payload: { formValues: publicFormValues(item.type, formValues) }'), '回答を payload に入れる');
  // 4種類とも渡していること
  for (const build of ['buildTeacherFromForm', 'buildSchoolFromForm', 'buildEventFromForm', 'buildClubFromForm']) {
    const call = app.slice(app.indexOf(`submitListingFromForm(${build}(values)`));
    assert.ok(call.slice(0, 120).includes('values)'), `${build} の回答を渡す`);
  }
});

test('編集画面は、保存された回答を入れて開く', () => {
  assert.match(form, /initialValues\?: Record<string, string \| string\[\]>/);
  assert.ok(form.includes('saved === undefined ? getDefaultValue(field) : saved'), '保存された値を優先する');
  assert.ok(edit.includes('initialValues={values ?? undefined}'));
});

test('回答が残っていない古い掲載は、直せないと伝える', () => {
  assert.ok(edit.includes("state === 'no-values'"));
  assert.ok(edit.includes('この画面では直せません'));
  assert.ok(!edit.includes('getDefaultValue'), '空のフォームで上書きさせない');
});

test('編集では公開状態を触らない', () => {
  const fn = svc.slice(svc.indexOf('export async function updateListing'));
  assert.ok(!fn.slice(0, 600).includes('is_published'), '公開フラグを書かない');
  assert.ok(fn.includes('delete row.legacy_id'), '登録時のIDは変えない');
});

test('本人と管理者の両方から入れる', () => {
  assert.ok(app.includes('onEdit={openListingEdit}'), '管理画面から');
  assert.ok(app.includes('<MyListingsSection'), 'カルテから');
  assert.ok(app.includes("page === 'listing-edit'"));
});

test('ログインしていない人には編集画面を出さない', () => {
  const block = app.slice(app.indexOf("page === 'listing-edit'"));
  assert.ok(block.slice(0, 300).includes('!auth.user'), 'ログインの確認が先にある');
});

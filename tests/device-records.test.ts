import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const mod = readFileSync(new URL('src/lib/deviceRecords.ts', root), 'utf8');
const auth = readFileSync(new URL('src/lib/auth.ts', root), 'utf8');
const app = readFileSync(new URL('src/App.tsx', root), 'utf8');

/*
  2026-12-22: localStorage の鍵が利用者ごとに分かれておらず、ログアウトでも
  消えなかった。そのため新しく登録した人が、診断していないのに前の人の診断
  結果を見ていた。AI先生の記憶・実践記録・週の目標も同じ状態だった。
  規約 第11条の「退会すると…削除します」も、端末側で守れていなかった。
*/

test('端末に残る記録は、まとめて消せる', () => {
  for (const key of [
    'yoga-japan-diagnosis-history-v1',
    'yoga-ai-teacher-memory-v1',
    'yoga-ai-practice-local-v1',
    'yogaTeacher',
    'yogaGrowth',
    'yogai-weekly-goal-v1',
  ]) {
    assert.ok(mod.includes(`'${key}'`), `${key} が消す対象に入っていない`);
  }
});

test('アプリが読む鍵は、すべて消す対象に入っている', () => {
  // 鍵を増やしたのに消し忘れると、同じ漏れが戻る。
  const files = ['src/App.tsx', 'src/lib/aiTeacherStorage.ts', 'src/lib/practiceActivity.ts',
    'src/services/aiTeacherMemoryService.ts', 'src/ProDrillPage.tsx'];
  const used = new Set<string>();
  for (const f of files) {
    const text = readFileSync(new URL(f, root), 'utf8');
    for (const m of text.matchAll(/=\s*'(yoga[A-Za-z]*|yogai?[-_][A-Za-z0-9-]*|todayYoga)'/g)) used.add(m[1]);
  }
  const missing = [...used].filter((k) => !mod.includes(`'${k}'`));
  assert.deepEqual(missing, [], `消す対象から漏れている鍵: ${missing.join(', ')}`);
});

test('ログアウトで、端末の記録を消す', () => {
  const i = auth.indexOf('const signOut');
  const fn = auth.slice(i, auth.indexOf('\n};', i));
  assert.ok(fn.includes('releaseDeviceRecords()'), 'ログアウトで消していない');
});

test('持ち主が一致しない記録は、消してから始める', () => {
  assert.ok(auth.includes('claimDeviceRecords(session.user.id)'), 'ログイン時に持ち主を確かめていない');
  const claim = mod.slice(mod.indexOf('export function claimDeviceRecords'));
  assert.ok(claim.includes('if (owner === userId) return false;'), '同じ人なら消さない、になっていない');
  assert.ok(claim.includes('if (!keep) clearDeviceRecords();'), '引き継がない場合に消していない');
  assert.ok(claim.includes('setItem(OWNER_KEY, userId)'), '持ち主を覚えていない');
});

/*
  2026-12-22: 最初は「持ち主の印が無ければ引き継ぐ」にしていた。それでは共有端末で
  前の人が未ログインのまま残した記録を、次にログインした人が引き継いでしまう。
  実際、修正前からあった記録を新しい利用者が引き継いだ。引き継ぐのは、本人が
  「ログインして保存」を押したと分かる印があるときだけ。
*/
test('持ち主の印が無いだけでは、引き継がない', () => {
  const claim = mod.slice(mod.indexOf('export function claimDeviceRecords'));
  assert.ok(claim.includes('hasFreshHandoff(store)'), '押した印を見ていない');
  assert.ok(!/owner !== null\) clearDeviceRecords/.test(claim), '印が無いだけで引き継ぐ古い規則が残っている');
});

test('引き継ぎの印は、本人が押したもので、24時間以内に限る', () => {
  const fn = mod.slice(mod.indexOf('function hasFreshHandoff'), mod.indexOf('export function clearDeviceRecords'));
  assert.ok(fn.includes("'yogai-pending-diagnosis-save-v1'") || mod.includes("HANDOFF_KEY = 'yogai-pending-diagnosis-save-v1'"),
    '「ログインして保存」の印を見ていない');
  assert.ok(fn.includes('24 * 60 * 60 * 1000'), '古い印を認めてしまう');
  assert.ok(fn.includes("typeof pending.at !== 'number'"), '壊れた印を弾いていない');
});

test('人が変わったら、画面も読み直す', () => {
  // 読み直さないと、前の人の記録が画面に残り、クラウドの記録と混ざって保存される。
  const i = app.indexOf('setDiagnosisHistory(loadDiagnosisHistory());');
  assert.ok(i > 0, '読み直していない');
  const blk = app.slice(i, i + 200);
  assert.ok(blk.includes('setCloudHistoryLoaded(false)'), 'クラウド読み込みをやり直していない');
  assert.ok(app.indexOf('setDiagnosisHistory(loadDiagnosisHistory());') < app.indexOf('getDiagnosisHistory(userId)'),
    '読み直しがクラウド読み込みより後ろにある');
});

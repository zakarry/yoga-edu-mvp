import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const page = readFileSync(new URL('../src/components/ProYogaPage.tsx', import.meta.url), 'utf8');
const migrationsDir = new URL('../supabase/migrations/', import.meta.url);
const migrations = readdirSync(migrationsDir).sort();
const latestRpc = migrations
  .filter((f) => readFileSync(new URL(f, migrationsDir), 'utf8').includes('function public.start_pro_yoga_learning'))
  .pop();

/*
  2026-12-21: profiles.role は登録のときの値のまま誰も更新しない。掲載を登録して
  先生として活動していても 'student' のことがある。role で学習の開始を閉じると、
  その人の検定の進み方がずっと「未開始」のままになる。画面とRPCの両方で閉じて
  いたので、両方を見る。
*/

test('学習の開始は、役割の欄で閉じない（画面）', () => {
  const fn = page.slice(page.indexOf('const handleStartLearning'), page.indexOf('return (', page.indexOf('const handleStartLearning')));
  assert.ok(!fn.includes("role === 'teacher'"), '画面が role で閉じている');
  assert.ok(!fn.includes("role === 'both'"), '画面が role で閉じている');
  assert.ok(fn.includes('if (auth.user) void startProYogaLearning(auth.user.id);'));
});

test('学習の開始は、役割の欄で閉じない（RPC）', () => {
  assert.ok(latestRpc, 'start_pro_yoga_learning のマイグレーションが見つからない');
  const sql = readFileSync(new URL(latestRpc!, migrationsDir), 'utf8');
  assert.ok(!sql.includes('teacher_role_required'), 'RPCが role で閉じている');
  assert.ok(!sql.includes("not in ('teacher', 'both')"), 'RPCが role で閉じている');
  assert.ok(sql.includes("return jsonb_build_object('error', 'not_authenticated')"), 'ログイン確認は残す');
});

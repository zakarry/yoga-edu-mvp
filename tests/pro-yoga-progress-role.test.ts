import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

/*
  2026-12-24（第5段階）: 検定の進捗が誰も記録できていなかった。

  12/21に start_pro_yoga_learning() の role 判定は外したが、進捗を書く
  update_pro_yoga_learning_progress() に判定が残っていた。profiles.role は登録時の
  値のまま更新されないので、本番の会員76人のうち74人が 'student' のままで、
  ドリルを進めても 0% から動かなかった。

  外すのは role の判定だけ。ほかの守りが落ちていないことを、ここで押さえる。
*/

const dir = new URL('../supabase/migrations/', import.meta.url);
const migration = readFileSync(new URL('20261224060000_pro_yoga_progress_without_role.sql', dir), 'utf8');

test('進捗の記録から、先生かどうかの判定を外す', () => {
  assert.ok(
    /create or replace function public\.update_pro_yoga_learning_progress/i.test(migration),
    '進捗の関数を置き換えている',
  );
  assert.ok(!migration.includes("'teacher_role_required'"), '先生判定を返さない');
  assert.ok(!/from public\.profiles/i.test(migration), 'role を読みに行かない');
});

test('ほかの守りは残す', () => {
  assert.ok(migration.includes("'not_authenticated'"), 'ログインしていない人は書けない');
  assert.ok(migration.includes("'invalid_progress'"), '進捗の範囲を見る');
  assert.ok(/p_progress < 0 or p_progress > 100/i.test(migration), '0〜100だけ');
  assert.ok(/in \('passed', 'certified'\)/i.test(migration), '合格・認定は上書きしない');
  assert.ok(/security definer/i.test(migration));
  assert.ok(/set search_path to 'public'/i.test(migration), 'search_path を固定する');
  assert.ok(!/applied_at/i.test(migration), '受験申込はこの関数では設定できない');
});

test('実行できるのはログイン済みの人だけ', () => {
  assert.ok(/grant execute on function public\.update_pro_yoga_learning_progress\(integer\) to authenticated/i.test(migration));
  assert.ok(/revoke execute on function public\.update_pro_yoga_learning_progress\(integer\) from anon/i.test(migration));
  assert.ok(!/to anon/i.test(migration), 'ログイン前の人には渡さない');
});

test('あとから先生判定を足し直したmigrationが無い', () => {
  // 12/21・12/24で外したものが、より新しいファイルで戻っていないことを見る。
  const 戻している = readdirSync(dir)
    .filter((f) => f.endsWith('.sql') && f > '20261224060000')
    .filter((f) => readFileSync(new URL(f, dir), 'utf8').includes('teacher_role_required'));
  assert.deepEqual(戻している, []);
});

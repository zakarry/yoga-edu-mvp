/**
 * 掲載を消せない不具合（2026-12-22）。
 *
 * My Teacher の記録が ON DELETE RESTRICT で掲載を掴んでいたため、
 * 1人でも登録していると、退会も、本人による掲載の削除も、運営による削除も失敗した。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync('supabase/migrations/20261222060000_teacher_relationship_cascade.sql', 'utf8');
const deleteAccount = readFileSync('supabase/functions/delete-account/index.ts', 'utf8');

test('My Teacher の記録は、掲載の削除を止めない', () => {
  assert.match(migration, /drop constraint if exists teacher_relationships_teacher_id_fkey/);
  assert.match(
    migration,
    /foreign key \(teacher_id\) references public\.teachers\(id\) on delete cascade/,
    '掲載の削除に追従させていない',
  );
  // 注記（--で始まる行）には RESTRICT の語が出るので、実行される部分だけを見る。
  const statements = migration.split('\n').filter((line) => !line.trim().startsWith('--')).join('\n');
  assert.ok(!/on delete restrict/i.test(statements), 'RESTRICT が残っている');
});

test('退会は、掲載を消してから本体を消す順のまま', () => {
  const listings = deleteAccount.indexOf('for (const table of ["teachers"');
  const deleteUser = deleteAccount.indexOf('admin.auth.admin.deleteUser');
  assert.ok(listings > 0 && deleteUser > listings, '順番が変わっている');
});

test('退会の記録には、氏名もメールも入れない', () => {
  const block = deleteAccount.slice(deleteAccount.indexOf('from("account_deletions").insert'), deleteAccount.indexOf('6) 最後に本体を消す'));
  for (const field of ['display_name', 'email']) {
    assert.ok(!block.includes(field), `退会の記録に ${field} を入れている`);
  }
});

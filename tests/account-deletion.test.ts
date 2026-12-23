import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const fn = readFileSync(new URL('../supabase/functions/delete-account/index.ts', import.meta.url), 'utf8');
const page = readFileSync(new URL('../src/components/WithdrawPage.tsx', import.meta.url), 'utf8');
const svc = readFileSync(new URL('../src/services/accountDeletionService.ts', import.meta.url), 'utf8');

// 2026-12-20: 退会。戻せない処理なので、歯止めと順番をテストで固定する。
// 方針：人は消す、データは匿名で残す、検定だけ実名で残す。

test('本体を消すのは最後。残すものを先に移す', () => {
  const order = ['diagnoses_anon', 'practice_logs_anon', 'pro_yoga_certifications', 'account_deletions', 'deleteUser'];
  let at = -1;
  for (const marker of order) {
    const next = fn.indexOf(marker, at + 1);
    assert.ok(next > at, `${marker} の順番が違う`);
    at = next;
  }
});

test('スーパー管理者は、この入口からは消せない', () => {
  assert.ok(fn.includes('SUPER_ADMIN_PROTECTED'));
  const guard = fn.indexOf('is_super_admin === true');
  assert.ok(guard > 0 && guard < fn.indexOf('deleteUser'), '削除より前に止める');
});

test('管理者が他人を消すときは、追加認証が要る', () => {
  assert.ok(fn.includes('MFA_REQUIRED'));
  assert.ok(fn.includes('aal !== "aal2"'));
});

test('本人の退会は、言葉を打ってもらう', () => {
  assert.ok(fn.includes('const SELF_CONFIRM = "退会します"'));
  assert.ok(fn.includes('CONFIRM_REQUIRED'));
  assert.ok(page.includes('SELF_DELETE_CONFIRM'), '画面も同じ言葉を使う');
  assert.match(page, /disabled=\{confirm\.trim\(\) !== SELF_DELETE_CONFIRM/);
});

test('匿名で残すとき、自由記述と健康情報は持ってこない', () => {
  // 実践記録の note を選んでいない
  const logSelect = fn.slice(fn.indexOf('.from("practice_logs")'), fn.indexOf('.from("practice_logs")') + 300);
  assert.ok(!logSelect.includes('note'), '自由記述は移さない');
  // 健康情報を含む診断は、回答を落とす
  assert.ok(fn.includes('d.contains_health_data === true ? null : d.answers_json'));
});

test('退会の記録に、氏名とメールを入れない', () => {
  const insert = fn.slice(fn.indexOf('.from("account_deletions").insert'), fn.indexOf('.from("account_deletions").insert') + 400);
  assert.ok(!insert.includes('display_name') && !insert.includes('email'), '個人が分かるものを入れない');
  assert.ok(insert.includes('deleted_user_id') && insert.includes('source'));
});

test('検定には、誰に出したか分かる写しを残す', () => {
  const upd = fn.slice(fn.indexOf('.from("pro_yoga_certifications")'), fn.indexOf('.from("pro_yoga_certifications")') + 300);
  assert.ok(upd.includes('holder_name') && upd.includes('holder_email'));
});

test('掲載と連絡先は、退会で片付ける', () => {
  assert.ok(fn.includes('for (const table of ["teachers", "schools", "events", "clubs"])'));
  assert.ok(fn.includes('.from("listing_contacts").delete()'));
});

test('画面に、消えるものと残るものを書く', () => {
  assert.ok(page.includes('消えるもの') && page.includes('残るもの'));
  assert.ok(page.includes('元に戻せません'));
  assert.ok(page.includes('検定'), '残るものに検定を挙げる');
});

test('失敗したときは、消さずに理由を返す', () => {
  assert.ok(svc.includes('SUPER_ADMIN_PROTECTED') && svc.includes('MFA_REQUIRED') && svc.includes('CONFIRM_REQUIRED'));
});

// 2026-12-20（続き）: 管理画面の「退会させる」。

const adminUi = readFileSync(new URL('../src/components/AdminMemberActions.tsx', import.meta.url), 'utf8');
const adminPage = readFileSync(new URL('../src/components/AdminDashboardPage.tsx', import.meta.url), 'utf8');

test('退会させるには、対象の名前を打つ必要がある', () => {
  const block = adminUi.slice(adminUi.indexOf('export function AdminMemberWithdraw'));
  assert.ok(block.includes("const phrase = member.displayName?.trim() || '退会させます'"), '表示名で確認する');
  assert.ok(block.includes('const ready = typed.trim() === phrase'), '一致するまで押せない');
  assert.match(block, /disabled=\{!ready\}/);
});

test('消えるものと残るものを、管理者にも出す', () => {
  const block = adminUi.slice(adminUi.indexOf('export function AdminMemberWithdraw'));
  assert.ok(block.includes('元に戻せません'));
  assert.ok(block.includes('検定の合格・認定の記録は残ります'));
});

test('一覧の各行から呼べる', () => {
  assert.ok(adminPage.includes('<AdminMemberWithdraw member={m}'));
  assert.ok(adminPage.includes('onMfaRequired={requireMfa}'));
});

test('理由は運営の記録にだけ残す（個人情報は入れない）', () => {
  const block = adminUi.slice(adminUi.indexOf('export function AdminMemberWithdraw'));
  assert.ok(block.includes('reason: reason.trim() || undefined'));
  assert.ok(!block.includes('display_name:'), '氏名を記録へ渡さない');
});

/*
  2026-12-24（第5段階）: LINEでのAI先生とのやりとりが、退会しても消えていなかった。
  line_ai_messages.user_id の外部キーは「利用者が消えたら NULL にする」設定なので、
  会話の中身はそのまま残り、持ち主だけが分からなくなっていた（本番で22件）。
  規約 第11条は「AI先生の記憶を削除します」と書いている。
*/
test('退会で、LINEでのやりとりも消す', () => {
  const fn = readFileSync('supabase/functions/delete-account/index.ts', 'utf8');
  assert.match(fn, /from\("line_ai_messages"\)\s*\.delete\(\)\s*\.eq\("user_id", targetId\)/);
  // 利用者を消す前に消すこと（あとだと user_id が NULL になって消せない）。
  assert.ok(
    fn.indexOf('line_ai_messages') < fn.indexOf('auth.admin.deleteUser'),
    'LINEのやりとりを消すのが、利用者を消したあとになっている',
  );
  // 失敗したら黙って進めない。
  assert.match(fn, /LINEのやりとりを消せませんでした/);
});

/*
  2026-12-24: 検定の記録には氏名とメールアドレスが残る（退会処理が holder_name と
  holder_email を書き込む）。規約にはそれが書かれていなかった。
  退会の記録については「氏名・メールアドレスは含みません」と明記しているので、
  読んだ人は検定も同じだと受け取りかねない。
*/
test('規約は、検定の記録に氏名とメールが残ることを書いている', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  const deleteFn = readFileSync('supabase/functions/delete-account/index.ts', 'utf8');
  // 実際に書き込んでいること（書いてあることと、やっていることを合わせる）
  assert.match(deleteFn, /holder_name:/);
  assert.match(deleteFn, /holder_email:/);
  // 規約がそれを書いていること
  assert.match(app, /検定の合格・認定の記録[^']*氏名とメールアドレスを含みます/);
  // 退会の記録のほうは、含まないと書いたまま
  assert.match(app, /退会した事実の記録（氏名・メールアドレスは含みません）/);
});

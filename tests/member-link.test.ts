import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { FEATURES, RULES, applyReading, badges, can, endOfDay, issueCode, joinOffer, linkFrom, memberState, readReply, tryCode, type ApiReply, type Facts, type Link, type Request } from '../supabase/functions/_shared/memberLink';

/* 架空の会員だけを使う。会員システムにも、本番にもつながない。 */
const DAY = 86_400_000;
const T0 = Date.parse('2027-04-05T12:00:00+09:00');
const h = (s: string) => createHash('sha256').update(s).digest('hex');
const code = (c: string) => (e: unknown) => (e as { code?: string }).code === c;
const ask = (over: Partial<Request> = {}): Request => ({ id: 'r1', userId: 'me', source: 'donmeru', memberKey: h('ZY-001'), askedAt: T0, codeHash: null, codeUntil: null, tries: 0, ...over });
const link = (over: Partial<Link> = {}): Link => ({ id: 'l1', userId: 'me', source: 'donmeru', memberKey: h('ZY-001'), linkedAt: T0, state: 'valid', until: endOfDay('2027-05-01'), checkedAt: T0, feePaidAt: null, feePaidBy: null, ...over });
const facts = (over: Partial<Facts> = {}): Facts => ({ signedIn: true, links: [], passed: [], active: [], admin: false, mfa: false, ...over });
const all = FEATURES.map((f) => ({ ...f, ready: true }));

/** 公式ページの説明どおりに動く、会員システムの代わり。最初に届いた認証キーを、確かめずに登録する。 */
function fakeSystem(members: Record<string, { statusId: string; until: string; left?: boolean }>, today: () => string) {
  const keys = new Map<string, string>();
  return (loginId: string, key: string): ApiReply => {
    const m = members[loginId];
    if (!m) return { errorId: 100 };
    if (!keys.has(loginId)) keys.set(loginId, key);
    if (keys.get(loginId) !== key) return { errorId: 101 };
    if (m.left) return { errorId: 103 };
    return m.until < today() ? { errorId: 104 } : { errorId: 999, statusId: m.statusId, until: m.until };
  };
}

test('APIだけに頼ると、他人のログインIDでも有効と返る。だから、先にコードで本人を確かめる', () => {
  const api = fakeSystem({ hanako: { statusId: '2', until: '2027-05-01' } }, () => '2027-04-05');
  assert.equal(readReply(api('hanako', '他人が作った鍵')).kind, 'valid', '弱点の再現');
  assert.equal(readReply(api('hanako', '本人の鍵')).kind, 'broken', '先に取られると、本人がつなげない');
  // この仕組みでは、コードが合うまで結び付かない。
  assert.throws(() => tryCode(ask(), h('x'), T0), code('no_code'));
  const sent = issueCode(ask(), h('AB12-CD34'), T0);
  const wrong = tryCode(sent, h('当てずっぽう'), T0);
  assert.deepEqual([wrong.ok, wrong.request.tries], [false, 1]);
  assert.equal(tryCode(wrong.request, h('AB12-CD34'), T0 + DAY).ok, true);
  assert.throws(() => tryCode({ ...sent, tries: 5 }, h('AB12-CD34'), T0), code('locked'));
  assert.throws(() => tryCode(sent, h('AB12-CD34'), T0 + 7 * DAY), code('code_expired'));
});

test('1つの会員資格は、1つの登録にだけ。同じ人のつなぎ直しはできる', () => {
  const first = { until: T0 + 20 * DAY, feePaid: false };
  assert.throws(() => linkFrom(ask({ userId: 'other' }), [link()], first, T0, 'x'), code('taken'));
  assert.equal(linkFrom(ask(), [link()], first, T0, 'x').userId, 'me');
});

test('答えの読み方：退会・期限切れ・鍵の不一致・通信の失敗を分ける。備考は受け取らない', () => {
  assert.deepEqual([103, 104, 100, 101, 102, 500].map((errorId) => readReply({ errorId }).kind), ['left', 'expired', 'broken', 'broken', 'broken', 'unknown']);
  assert.equal(readReply(null).kind, 'unknown');
  for (const until of ['', '2027/05/01', '2027-02-30', undefined]) assert.equal(readReply({ errorId: 999, statusId: '2', until }).kind, 'unknown');
  assert.equal(new Date(endOfDay('2027-05-01')!).toISOString(), '2027-05-01T15:00:00.000Z', '日本時間のその日の終わり');
  assert.deepEqual(Object.keys(readReply({ errorId: 999, statusId: '2', until: '2027-05-01', note: '個人のメモ' } as ApiReply)).sort(), ['kind', 'statusId', 'until']);
});

test('無料の月の人は正会員だが、割引は使えない。連盟が会費を確かめると使える', () => {
  const free = facts({ links: [link()] });
  assert.deepEqual([can('drill.full', free, T0, RULES, all), can('price.exam', free, T0, RULES, all)], [true, false]);
  assert.equal(can('price.exam', facts({ links: [link({ feePaidAt: T0, feePaidBy: 'office' })] }), T0, RULES, all), true);
  // 期限が延びたら記録はするが、確認がとれるまでは割引の証拠にしない。
  const renewed = applyReading(link(), { kind: 'valid', until: endOfDay('2027-06-01')!, statusId: '2' }, T0 + 26 * DAY);
  assert.equal(renewed.feePaidBy, 'renewal');
  assert.deepEqual([memberState([renewed], T0 + 26 * DAY).feePaid, memberState([renewed], T0 + 26 * DAY, { ...RULES, trustRenewal: true }).feePaid], [false, true]);
});

test('引き落としの失敗：やり直しの10日間は学習を続けられる。割引は使えない。過ぎたら止まる', () => {
  const end = endOfDay('2027-05-01')!;
  const l = applyReading(link({ feePaidAt: T0, feePaidBy: 'office' }), { kind: 'expired' }, end + 1000);
  const during = memberState([{ ...l, checkedAt: end + 9 * DAY }], end + 9 * DAY);
  assert.deepEqual([during.member, during.grace, during.feePaid], [true, true, false]);
  assert.equal(memberState([{ ...l, checkedAt: end + 10 * DAY }], end + 10 * DAY).member, false);
});

test('退会したら、その日の照合で止まる。通信の失敗だけでは止めないが、いつまでも続けない', () => {
  assert.equal(memberState([applyReading(link(), { kind: 'left' }, T0)], T0).member, false);
  assert.deepEqual(applyReading(link(), { kind: 'unknown' }, T0 + DAY), link());
  const far = link({ until: T0 + 300 * DAY });
  assert.deepEqual([3, 12, 14].map((d) => { const m = memberState([far], T0 + d * DAY); return [m.member, m.feePaid || m.grace]; }), [[true, false], [true, true], [false, false]]);
});

test('再入会：退会のあとに有効へ戻れば、また使える。前の合格は、ずっと残る', () => {
  const back = applyReading(applyReading(link(), { kind: 'left' }, T0), { kind: 'valid', until: endOfDay('2027-07-01')!, statusId: '2' }, T0 + 60 * DAY);
  assert.deepEqual([memberState([back], T0 + 60 * DAY).member, back.feePaidAt], [true, null], '再入会の無料の月を、会費の支払いと数えない');
  const left = facts({ links: [link({ state: 'left' })], passed: [{ track: 'kentei', at: T0 }], active: [{ track: 'manager', until: T0 + DAY }] });
  assert.deepEqual(badges(left, T0), ['YOGA AI無料会員', '資格取得者', '活動認定']);
  assert.deepEqual(badges(left, T0 + 2 * DAY), ['YOGA AI無料会員', '資格取得者']);
});

test('STORESの旧会員：連盟が期限つきで認める。期限が来たら自然に外れる。両方で払っている恐れを知らせる', () => {
  const stores = link({ id: 'l2', source: 'stores', memberKey: h('S-1'), until: T0 + 31 * DAY });
  assert.equal(memberState([stores], T0 + 20 * DAY).member, true, '手の確認は、毎日の照合が無くてもよい');
  assert.equal(memberState([stores], T0 + 45 * DAY).member, false);
  assert.equal(memberState([link(), stores], T0).double, true);
  assert.equal(memberState([link(), link({ id: 'l3', source: 'office' })], T0).double, false);
});

test('入会の案内：会員・確認中・前に会員だった人には、申込ボタンを出さない', () => {
  assert.equal(joinOffer(facts(), false, T0), 'show');
  assert.equal(joinOffer(facts({ links: [link()] }), false, T0), 'already');
  assert.equal(joinOffer(facts(), true, T0), 'checking');
  for (const state of ['left', 'broken'] as const) assert.equal(joinOffer(facts({ links: [link({ state })] }), false, T0), 'ask_first');
});

test('権限：同じ人にいくつも付く。未登録・追加の認証が無い管理者には出さない。準備中のものは使えると言わない', () => {
  const me = facts({ links: [link()], passed: [{ track: 'kentei', at: T0 }], active: [{ track: 'manager', until: T0 + DAY }], admin: true });
  assert.equal(badges(me, T0).length, 5);
  assert.deepEqual([can('admin', me, T0), can('admin', { ...me, mfa: true }, T0)], [false, true]);
  assert.deepEqual([can('teacher.tools', me, T0, RULES, all), can('teacher.tools', { ...me, active: [] }, T0, RULES, all)], [true, false], '合格だけでは、指導者向けは開かない');
  for (const f of FEATURES) assert.equal(can(f.id, { ...me, signedIn: false, mfa: true }, T0, RULES, all), false, f.id);
  assert.deepEqual(FEATURES.filter((f) => f.id !== 'admin' && can(f.id, me, T0)), []);
  assert.equal(can('知らない機能', me, T0), false);
});

test('DBの下書き：画面からは読めない。会員番号はコードを出したら消える。手の確認には期限が要る', async () => {
  const db = new PGlite();
  await db.exec(`create schema auth; create table auth.users (id uuid primary key); create role anon; create role authenticated; create role service_role bypassrls;
    grant usage on schema public to anon, authenticated, service_role; alter default privileges in schema public grant all on tables to anon, authenticated;`);
  await db.exec(readFileSync('docs/drafts/member-link.sql', 'utf8'));
  const [A, B] = [1, 2].map((n) => `00000000-0000-4000-8000-00000000000${n}`);
  await db.exec(`insert into auth.users values ('${A}'), ('${B}'); insert into member_programs (id, name) values ('yoj', '架空の会員制度');`);
  const ask = (cols: string, vals: string) => db.query(`insert into member_link_requests (user_id, program_id, source, member_key, ${cols}) values ('${A}', 'yoj', 'donmeru', '${h('1')}', ${vals})`);
  await assert.rejects(ask('member_no, code_hash, code_until', `'ZY-1', '${h('c')}', now()`), /check constraint/);
  await ask('member_no', "'ZY-1'");
  await db.exec(`update member_link_requests set member_no = null, code_hash = '${h('c')}', code_until = now()`);
  const add = (u: string, source: string, until: string) => db.query(`insert into member_links (user_id, program_id, source, member_key, linked_by, state, until) values ('${u}', 'yoj', '${source}', '${h('1')}', '${A}', 'valid', ${until})`);
  await assert.rejects(add(A, 'stores', 'null'), /check constraint/);
  await add(A, 'donmeru', 'now()');
  await assert.rejects(add(B, 'donmeru', 'now()'), /unique/);
  await db.exec(`insert into member_link_log (link_id, after) select id, 'valid' from member_links`);
  await assert.rejects(db.exec('delete from member_link_log'), /書き換えも削除もできません/);
  await db.exec(`delete from auth.users where id = '${A}'`);
  assert.equal((await db.query('select * from member_links')).rows.length, 0, 'YOGA AIの登録を消すと、結び付けも消える');
  for (const role of ['anon', 'authenticated']) for (const t of ['member_programs', 'member_link_requests', 'member_links', 'member_link_log']) {
    await db.exec(`set role ${role}`); await assert.rejects(db.query(`select * from ${t}`), /permission denied/); await db.exec('reset role');
  }
  await db.close();
});

test('試作は、どこからも呼ばれていない。通信も、支払いの操作もしない', () => {
  const src = readFileSync('supabase/functions/_shared/memberLink.ts', 'utf8');
  assert.doesNotMatch(src, /fetch\(|Deno\.|https?:\/\//);
  assert.equal(readdirSync('supabase/migrations').some((f) => readFileSync(`supabase/migrations/${f}`, 'utf8').includes('member_links')), false);
});

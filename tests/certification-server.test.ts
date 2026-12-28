import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { handleRequest, handleWebhook, type Caller, type Deps } from '../supabase/functions/_shared/certificationApi';
import { certificationStore, deskStore, freeStore, orderStore, reconcileStore, standInLedger, type Query, type Row } from '../supabase/functions/_shared/certificationSql';
import { FREE_START } from '../supabase/functions/_shared/certificationFree';
import { LEGAL, START, expiryOf } from '../supabase/functions/_shared/saleLegal';
import { readSetup, secretName, usable } from '../supabase/functions/_shared/certificationSetup';
import { fits, stripeLedger, stripeProvider, toPaymentEvent, verifySignature } from '../supabase/functions/_shared/stripe';
import { reconcileAll, type Ledger } from '../supabase/functions/_shared/reconcile';
import type { PaymentEvent } from '../supabase/functions/_shared/orders';

/* 本物の PostgreSQL（手元で動く PGlite）に、下書きの表を作って試す。通信はしない。 */

const DAY = 86_400_000;
const T0 = Date.UTC(2027, 3, 1);
const uuid = (kind: number, n: number) => `${String(kind).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ME = uuid(1, 1); const OTHER = uuid(1, 2); const STAFF = uuid(1, 9);
const ACC1 = uuid(6, 1); const ACC2 = uuid(6, 2);
const me: Caller = { id: ME, admin: false, mfa: false };
const other: Caller = { id: OTHER, admin: false, mfa: false };
const staff: Caller = { id: STAFF, admin: true, mfa: true };

async function setup() {
  const db = new PGlite();
  await db.exec(`create schema auth; create table auth.users (id uuid primary key); create role anon; create role authenticated; create role service_role bypassrls;
    grant usage on schema public to anon, authenticated, service_role; alter default privileges in schema public grant all on tables to anon, authenticated;`);
  for (const f of ['certification.sql', 'certification-orders.sql', 'certification-practical.sql', 'certification-sale.sql', 'certification-review.sql', 'certification-parties.sql', 'certification-apart.sql', 'certification-contract.sql', 'certification-free.sql', 'certification-accounts.sql', 'certification-desk.sql', 'certification-reconcile.sql', 'certification-terms.sql']) await db.exec(readFileSync(`docs/drafts/${f}`, 'utf8'));
  await db.exec(`
    insert into auth.users values ('${ME}'), ('${OTHER}'), ('${STAFF}');
    insert into cert_qualifications (track, name, prefix, certifier, examiner, requires, study) values
      ('kentei', '呼吸検定', 'BK', '連盟', '連盟', '{}', '{"安全":[{"label":"図版6-13","href":"#6-13"}]}'), ('manager', '呼吸マネージャー', 'BM', '連盟', '連盟', '{kentei}', '{}');
    insert into cert_policies (track, version, status, minutes, blueprint, pass_rate, safety_field, safety_min, critical_count, needs_review, retake_after_hours, approved_by, approved_at) values
      ('kentei', 'v1', 'approved', 45, '{"しくみ":5,"安全":3}', 0.8, '安全', 2, 1, false, 24, '${STAFF}', now());
    insert into payment_accounts (id, provider, mode, ref, holder, label, key_slot) values ('${ACC1}', 'stand_in', 'test', 'acct_FEDERATION', '契約', '1つ目の口座', ''), ('${ACC2}', 'stand_in', 'test', 'acct_COMPANY', '見本の会社', '2つ目の口座', 'B');
    insert into cert_parties (id, operator, seller, payee, certifier, examiner, content_owner, data_controller, starts_at, payment_contractor, account_id) values ('${uuid(2, 1)}', '運営', '販売', '受領', '認定', '実施', '教材', '個人情報', now(), '契約', '${ACC1}');
    insert into cert_products (id, kind, track, name, attempts, window_days, parties_id) values ('kentei', 'exam', 'kentei', '呼吸検定 受験料', 3, 90, '${uuid(2, 1)}'), ('kentei-retake', 'retake', 'kentei', '追加の再受験', 1, 30, '${uuid(2, 1)}'), ('manager', 'exam', 'manager', '呼吸マネージャー 受験料', 3, 180, '${uuid(2, 1)}');
    insert into cert_prices (id, product_id, audience, kind, amount, starts_at, status, approved_by, approved_at) values
      ('${uuid(3, 1)}', 'kentei', 'general', 'base', 5500, '2020-01-01', 'approved', '${STAFF}', now()), ('${uuid(3, 2)}', 'kentei', 'member', 'base', 3300, '2020-01-01', 'approved', '${STAFF}', now()),
      ('${uuid(3, 3)}', 'kentei-retake', 'general', 'base', 1100, '2020-01-01', 'approved', '${STAFF}', now()), ('${uuid(3, 4)}', 'manager', 'general', 'base', 33000, '2020-01-01', 'approved', '${STAFF}', now());
    insert into cert_settings default values;
    insert into cert_member_rules (track, starts_at, min_paid_months) values ('kentei', '2020-01-01', 1);`);
  for (let n = 0; n < 24; n += 1) {
    await db.query(`insert into cert_questions (id, version, track, field, body, choices, answer, critical, evidence, materials_ready, approved_by, approved_at) values ($1, 1, 'kentei', $2, $3, '{正しい,ちがう1,ちがう2,ちがう3}', 0, $4, '{見本}', true, $5, now())`,
      [uuid(4, n), n < 15 ? 'しくみ' : '安全', `見本${n}`, n >= 15 ? ['stop', 'emergency', 'hold'][n % 3] : null, STAFF]);
  }
  const clock = { t: T0 };
  let n = 0; let seed = 11;
  /** 知らせは、その注文の支払いを受けた口座から届く。 */
  const paidAt = new Map<string, string>();
  const checkouts: string[] = []; const refunds: string[] = []; const refs: (string | null)[] = []; const from: string[] = [];
  /** 決済会社の側の記録。入れなければ、届いた知らせをそのまま使う。 */
  const book: { down: boolean; of: Record<string, Ledger> } = { down: false, of: {} };
  const deps: Deps = {
    live: false,
    locked: (who, work) => db.transaction(async (tx) => {
      await tx.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [who]);
      const q: Query = async (text, params) => (await tx.query<Row>(text, params)).rows;
      return work({ store: certificationStore(q), orders: orderStore(q), desk: deskStore(q), free: freeStore(q), guests: certificationStore(q, 'guest_id'), reconcile: reconcileStore(q) });
    }) as never,
    ledger: async (a) => { if (book.down) throw new Error('down'); return book.of[a.id] ?? standInLedger(async (text, params) => (await db.query<Row>(text, params)).rows, a.id); },
    pay: { checkout: async (o) => { checkouts.push(o.id); paidAt.set(o.id, o.account.id); return { url: `https://checkout.stripe.com/${o.id}` }; }, refund: async (o) => { refunds.push(o.id); refs.push(o.providerRef); from.push(o.account.ref); } },
    hash: async (kind, text) => createHash('sha256').update(`${kind} ${text}`).digest('hex'),
    now: () => clock.t, newId: () => uuid(9, ++n),
    random: () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; },
  };
  const call = async (action: string, body: Record<string, unknown> = {}, who: Caller | null = me) => {
    // 画面と同じように、今の規約に同意した印と、開始前の説明を見た印を付ける。
    const terms = action === 'start' ? START.version : action === 'order' && !('terms' in body) && who ? ((await handleRequest(deps, who, { action: 'quote', product: body.product })).body as { terms?: string }).terms : undefined;
    return handleRequest(deps, who, { action, ...(terms ? { terms } : {}), ...body });
  };
  const ok = async (action: string, body: Record<string, unknown> = {}, who: Caller | null = me) => { const r = await call(action, body, who); assert.equal(r.status, 200, `${action} ${JSON.stringify(r.body)}`); return r.body as Record<string, never>; };
  let ev = 0;
  const event = (orderId: string, type: PaymentEvent['type'] = 'paid', over: Partial<PaymentEvent> = {}): PaymentEvent => ({ id: `evt_${++ev}`, accountId: paidAt.get(orderId) ?? ACC1, type, orderId, ref: `pi_${orderId}`, amount: 5500, at: clock.t, ...over });
  const buy = async (who = me, amount = 5500) => { const { order } = await ok('order', { product: 'kentei', shownAmount: amount }, who); await handleWebhook(deps, event(order, 'paid', { amount })); return order as string; };
  const count = async (table: string) => (await db.query<{ n: number }>(`select count(*)::int n from ${table}`)).rows[0].n;
  /** 正解の番号は、試験の側だけがDBから調べる。 */
  const answerAll = async (attempt: string, right = true) => {
    const items = (await db.query<{ items: { order: number[] }[] }>('select items from cert_attempts where id = $1', [attempt])).rows[0].items;
    for (const [i, x] of items.entries()) await ok('answer', { attempt, index: i, choice: x.order.indexOf(right ? 0 : 1) });
  };
  return { db, deps, clock, call, ok, event, buy, count, answerAll, checkouts, refunds, refs, from, book };
}

test('申込から合格証まで、DBを通して一通り動く', async () => {
  const x = await setup();
  const { final, terms, start, ...q } = await x.ok('quote', { product: 'kentei' }) as unknown as { final: [string, string][]; terms: string; start: object };
  assert.deepEqual(q, { closed: false, memberReason: 'not_member', memberMonths: 1, product: 'kentei', name: '呼吸検定 受験料', amount: 5500, general: 5500, member: false, memberAmount: 3300, attempts: 3, days: 90 });
  assert.deepEqual([final.slice(0, 2), final[4], terms.length, start], [[['販売者', '販売'], ['認定主体', '認定']], ['お支払い総額', '5,500円（税込）'], 64, { version: START.version, text: START.text(45) }]);
  assert.equal((await x.call('start', { track: 'kentei' })).status, 400, '支払いの前');
  await x.buy();
  assert.deepEqual(await x.ok('status', { track: 'kentei' }), { left: 3, until: expiryOf(T0, 90, 'day_end'), reason: null, open: false, passed: null, again: null, checking: null, supplement: 0, name: null });
  const a = await x.ok('start', { track: 'kentei' });
  assert.deepEqual([a.total, a.endsAt, a.answered], [8, T0 + 45 * 60_000, []]);
  await x.answerAll(a.attempt);
  assert.equal((await x.ok('start', { track: 'kentei' })).attempt, a.attempt, '開き直すと続き');
  const r = await x.ok('submit', { attempt: a.attempt });
  assert.deepEqual([r.passed, r.correct, r.total], [true, 8, 8]);
  assert.equal((await x.call('certificate', { attempt: a.attempt })).status, 400, '氏名の登録が先');
  await x.ok('name', { name: '見本　花子' });
  const c = await x.ok('certificate', { attempt: a.attempt });
  assert.deepEqual([c.holder, c.qualification, c.certifier], ['見本 花子', '呼吸検定', '連盟']);
  assert.equal((await x.ok('certificate', { attempt: a.attempt })).number, c.number);
  const v = await x.ok('verify', { number: c.number }, null);
  assert.deepEqual(v, { status: 'valid', number: c.number, track: 'kentei', issuedOn: '2027-04-01', expiresOn: null, name: '呼吸検定', certifier: '連盟' });
  assert.equal((await x.ok('status', { track: 'kentei' })).passed, a.attempt);
  await x.db.close();
});

test('画面へ返す内容に、正答・問題の番号・分野・必須の印・会員の番号が無い', async () => {
  const x = await setup();
  await x.buy();
  const a = await x.ok('start', { track: 'kentei' });
  const sent = [a];
  for (let i = 0; i < 8; i += 1) sent.push(await x.ok('question', { attempt: a.attempt, index: i }), await x.ok('answer', { attempt: a.attempt, index: i, choice: 0 }));
  sent.push(await x.ok('submit', { attempt: a.attempt }));
  const text = JSON.stringify(sent);
  for (const w of ['questionId', '"must"', 'critical"', '"answer"', '"order"', 'version', uuid(4, 1).slice(0, 8), ME]) assert.ok(!text.includes(w), w);
  assert.deepEqual(Object.keys(sent[1]).sort(), ['choices', 'number', 'picked', 'text', 'total']);
  await x.db.close();
});

test('他人の受験には触れない。画面から会員の番号を送っても無視する', async () => {
  const x = await setup();
  await x.buy();
  const a = await x.ok('start', { track: 'kentei' });
  for (const [action, b] of [['question', { index: 0 }], ['answer', { index: 0, choice: 0 }], ['submit', {}], ['certificate', {}]] as const) {
    const r = await x.call(action, { attempt: a.attempt, ...b, candidateId: ME, userId: ME }, other);
    assert.deepEqual([r.status, (r.body as { code: string }).code], [400, 'not_found'], action);
  }
  assert.equal((await x.call('start', { track: 'kentei', candidateId: ME }, other)).status, 400);
  await x.db.close();
});

test('ログインしていない人、運営でない人、追加の認証が済んでいない人を断る', async () => {
  const x = await setup();
  for (const action of ['quote', 'order', 'status', 'start', 'question', 'answer', 'submit', 'certificate', 'staff.refund', 'cancel', 'name', 'orders', 'member.ask', 'supplement', 'certificate.hide', 'staff.questions']) assert.equal((await x.call(action, {}, null)).status, 401, action);
  for (const action of ['staff.attention', 'staff.refund', 'staff.void', 'staff.regrade', 'staff.questions', 'staff.review', 'staff.addQuestion', 'staff.members', 'staff.member', 'staff.refundDuplicate', 'staff.settle', 'staff.rename', 'staff.attempts', 'staff.extend']) {
    assert.equal((await x.call(action, {}, me)).status, 403, action);
    assert.equal((await x.call(action, {}, { ...staff, mfa: false })).status, 403, action);
  }
  for (const action of ['', 'constructor', '__proto__', 'toString', 'delete']) assert.equal((await x.call(action)).status, 400, action);
  await x.db.close();
});

test('おかしな内容は、DBに届く前に断る', async () => {
  const x = await setup();
  for (const b of [{ action: 'start', track: "kentei'; drop table cert_orders;--" }, { action: 'question', attempt: 'x', index: 0 }, { action: 'question', attempt: uuid(9, 1), index: -1 }, { action: 'answer', attempt: uuid(9, 1), index: 0, choice: 1.5 }, { action: 'verify', number: 'B'.repeat(99) }, { action: 'name', name: '<b>x</b>' }, { action: 'name', name: '\n' }, { action: 'name', name: '12' }, { action: 'member.ask', memberNo: "1' or" }, null, [], 'x']) {
    const r = await handleRequest(x.deps, me, b);
    assert.equal(r.status, 400, JSON.stringify(b));
  }
  assert.equal(await x.count('cert_orders'), 0);
  await x.db.close();
});

test('画面が見せた金額と違えば、申し込まない。会員の割引は、連盟が確かめた期限の中だけ', async () => {
  const x = await setup();
  assert.deepEqual(await x.ok('order', { product: 'kentei', shownAmount: 1 }), { changed: true, amount: 5500 });
  assert.equal(await x.count('cert_orders'), 0);
  await x.db.query(`insert into cert_member_checks (candidate_id, paid_months, paid_through, checked_by) values ($1, 0, to_timestamp($2::float8 / 1000), $3)`, [ME, T0 + 20 * DAY, STAFF]);
  assert.equal((await x.ok('quote', { product: 'kentei' })).amount, 5500, '無料の月だけでは、まだ');
  await x.db.query('update cert_member_checks set paid_months = 1');
  assert.equal((await x.ok('quote', { product: 'kentei' })).amount, 3300);
  x.clock.t += 20 * DAY;
  assert.equal((await x.ok('quote', { product: 'kentei' })).amount, 5500, '期限のあと');
  await x.db.close();
});

test('同時に何度押しても、注文・受験権・受験は1つ', async () => {
  const x = await setup();
  const many = await Promise.all(Array.from({ length: 6 }, () => x.ok('order', { product: 'kentei', shownAmount: 5500 })));
  assert.equal(new Set(many.map((o) => o.order)).size, 1);
  const order = many[0].order as string;
  const e = x.event(order);
  await Promise.all([handleWebhook(x.deps, e), handleWebhook(x.deps, e), handleWebhook(x.deps, x.event(order))]);
  assert.equal(await x.count('cert_entitlements'), 1);
  const starts = await Promise.all(Array.from({ length: 5 }, () => x.ok('start', { track: 'kentei' })));
  assert.equal(new Set(starts.map((s) => s.attempt)).size, 1);
  assert.equal(await x.count('cert_attempts'), 1);
  const [r, s] = await Promise.all([x.ok('submit', { attempt: starts[0].attempt }), x.ok('submit', { attempt: starts[0].attempt })]);
  assert.deepEqual(r, s);
  await x.db.close();
});

test('知らせの処理が途中で失敗したら、全部を元に戻す。もう一度届けば進む', async () => {
  const x = await setup();
  const { order } = await x.ok('order', { product: 'kentei', shownAmount: 5500 });
  const e = x.event(order);
  const broken: Deps = { ...x.deps, locked: (who, work) => x.deps.locked(who, (s) => work({ ...s, orders: { ...s.orders, markEvent: async () => { throw new Error('落ちた'); } } })) };
  await assert.rejects(handleWebhook(broken, e));
  assert.equal(await x.count('cert_entitlements'), 0, '受験権だけが残ることはない');
  await handleWebhook(x.deps, e);
  assert.equal(await x.count('cert_entitlements'), 1);
  await x.db.close();
});

test('返金・障害の取り消し・採点のし直しは、運営の窓口から。再受験は24時間後', async () => {
  const x = await setup();
  const order = await x.buy();
  const a = await x.ok('start', { track: 'kentei' });
  await x.answerAll(a.attempt, false);
  await x.ok('submit', { attempt: a.attempt });
  const soon = await x.call('start', { track: 'kentei' });
  assert.deepEqual([soon.status, (soon.body as { code: string }).code], [409, 'too_soon']);
  assert.equal((await x.call('staff.void', { attempt: a.attempt, reason: '' }, staff)).status, 400);
  await x.ok('staff.void', { attempt: a.attempt, reason: 'サーバーの障害' }, staff);
  const b = await x.ok('start', { track: 'kentei' });
  assert.equal((await x.ok('status', { track: 'kentei' })).left, 2);
  await x.answerAll(b.attempt, false);
  await x.ok('submit', { attempt: b.attempt });
  const q = (await x.db.query<{ items: { questionId: string }[] }>('select items from cert_attempts where id = $1', [b.attempt])).rows[0].items[0].questionId;
  assert.deepEqual(await x.ok('staff.regrade', { question: q, version: 1, reason: '正答の誤り' }, staff), { changed: 1, nowPassed: 0 });
  assert.equal((await x.ok('submit', { attempt: b.attempt })).correct, 1);
  x.clock.t += DAY;
  const c = await x.ok('start', { track: 'kentei' });
  const items = (await x.db.query<{ items: { questionId: string }[] }>('select items from cert_attempts where id = $1', [c.attempt])).rows[0].items;
  assert.ok(!items.some((i) => i.questionId === q), '誤りの見つかった問題は、次から出さない');
  assert.equal((await x.call('staff.refund', { order, reason: '確認' }, staff)).status, 400, '受験のあとは確かめてから');
  await x.ok('staff.refund', { order, force: true, reason: '障害で提供できない' }, staff);
  assert.deepEqual(x.refunds, [order]);
  await handleWebhook(x.deps, x.event(order, 'refunded'));
  assert.equal((await x.ok('staff.attention', {}, staff)).orders.length, 1);
  await x.db.close();
});

test('試験を始める前は、本人が取り消せて全額が戻る。始めたあとは取り消せない', async () => {
  const x = await setup();
  assert.equal((await x.call('order', { product: 'kentei', shownAmount: 5500, terms: 'old' })).status, 409, '条件を見ていない');
  const order = await x.buy();
  assert.equal((await x.call('start', { track: 'kentei', terms: undefined })).status, 409, '始める前の確認が無い');
  assert.equal(await x.count('cert_attempts'), 0, '説明を見ただけでは、始まらない');
  assert.equal((await x.call('cancel', { order }, other)).status, 400, '他人の注文');
  assert.equal((await x.ok('orders')).orders[0].canCancel, true);
  assert.deepEqual(await x.ok('cancel', { order }), { amount: 5500 });
  await x.ok('cancel', { order });
  assert.deepEqual(x.refunds, [order], '2回押しても、頼むのは1回');
  assert.equal((await x.call('start', { track: 'kentei' })).status, 400, '返金の手続き中は始められない');
  await handleWebhook(x.deps, x.event(order, 'refunded'));
  assert.deepEqual([(await x.ok('orders')).orders[0].status, (await x.ok('staff.attention', {}, staff)).orders], ['refunded', []]);
  const again = await x.buy();
  await x.ok('start', { track: 'kentei' });
  const late = await x.call('cancel', { order: again });
  assert.deepEqual([late.status, (late.body as { code: string }).code], [400, 'already_started']);
  await x.db.close();
});

test('正会員の割引を「1人1回」に設定したとき：同じ検定では1回。登録し直しても使えない', async () => {
  const x = await setup();
  await x.db.exec("insert into cert_member_rules (track, starts_at, min_paid_months, once_per_person) values ('kentei', '2021-01-01', 1, true)");
  await x.ok('member.ask', { memberNo: 'zy-001' });
  const { requests } = await x.ok('staff.members', {}, staff) as unknown as { requests: { candidate: string; memberNo: string }[] };
  assert.deepEqual([requests[0].candidate, requests[0].memberNo], [ME, 'ZY-001']);
  assert.equal((await x.call('staff.member', { candidate: ME, ok: true, paidMonths: 1, days: 400 }, staff)).status, 400, '長すぎる期限');
  await x.ok('staff.member', { candidate: ME, ok: true, paidMonths: 1, days: 31 }, staff);
  assert.equal(await x.count('cert_member_requests'), 0, '会員番号の行は消える');
  assert.ok(!JSON.stringify((await x.db.query('select * from cert_member_checks')).rows).includes('ZY-001'));
  const order = await x.buy(me, 3300);
  assert.deepEqual([(await x.ok('quote', { product: 'kentei' })).memberReason, (await x.ok('quote', { product: 'kentei' })).amount], ['used', 5500]);
  await x.ok('cancel', { order });
  await handleWebhook(x.deps, x.event(order, 'refunded', { amount: 3300 }));
  assert.equal((await x.ok('quote', { product: 'kentei' })).amount, 3300, '受験せずに返金したら、もう一度使える');
  await x.buy(me, 3300);
  // 別の登録で、同じ会員番号を使う。
  await x.ok('member.ask', { memberNo: 'ZY-001' }, other);
  assert.equal((await x.call('staff.member', { candidate: OTHER, ok: true, paidMonths: 5, days: 31 }, staff)).status, 400, '同じ番号が、別の登録にある');
  // 登録を消して入り直しても、割引を使った記録は残る。
  await x.db.query('delete from auth.users where id = $1', [ME]);
  await x.ok('staff.member', { candidate: OTHER, ok: true, paidMonths: 5, days: 31 }, staff);
  assert.deepEqual([(await x.ok('quote', { product: 'kentei' }, other)).memberReason, (await x.ok('quote', { product: 'kentei' }, other)).amount], ['used', 5500]);
  await x.db.close();
});

test('割引に必要な月数は、資格ごとに、あとから変えられる。注文には、そのときの条件が残る', async () => {
  const x = await setup();
  await x.db.query(`insert into cert_member_checks (candidate_id, paid_months, paid_through, member_key, checked_by) values ($1, 2, to_timestamp($2::float8 / 1000), $3, $4)`, [ME, T0 + 20 * DAY, 'a'.repeat(64), STAFF]);
  await openManager(x);
  assert.equal((await x.ok('quote', { product: 'kentei' })).memberMonths, 1);
  assert.equal((await x.ok('quote', { product: 'manager' })).memberMonths, null, '決めていない資格では、割引を出さない');
  await x.db.exec("insert into cert_member_rules (track, starts_at, min_paid_months) values ('kentei', now() - interval '1 minute', 3)");
  assert.deepEqual([(await x.ok('quote', { product: 'kentei' })).amount, (await x.ok('quote', { product: 'kentei' })).memberMonths], [5500, 3]);
  await x.db.exec("insert into cert_member_rules (track, starts_at, min_paid_months) values ('kentei', now(), 2)");
  await x.buy(me, 3300);
  assert.deepEqual((await x.db.query('select member_rule, terms_version, audience from cert_orders')).rows, [{ member_rule: 2, terms_version: LEGAL.version, audience: 'member' }]);
  await x.db.close();
});

test('二重の支払いは、重なった分だけを返す。もとの受験権は残る', async () => {
  const x = await setup();
  const order = await x.buy();
  await handleWebhook(x.deps, x.event(order, 'paid', { ref: 'pi_second' }));
  assert.equal((await x.ok('staff.attention', {}, staff)).orders[0].attention, 'duplicate_payment');
  assert.equal((await x.call('staff.settle', { order, reason: '確認' }, staff)).status, 400, '返金の前に、一覧から外せない');
  await x.ok('staff.refundDuplicate', { order }, staff);
  assert.deepEqual(x.refs, ['pi_second']);
  await handleWebhook(x.deps, x.event(order, 'refunded', { ref: 'pi_second' }));
  assert.deepEqual([(await x.ok('staff.attention', {}, staff)).orders, (await x.ok('status', { track: 'kentei' })).left], [[], 3]);
  await x.db.close();
});

test('障害の取り消しで回数が戻り、期限が近くても14日は受けられる', async () => {
  const x = await setup();
  const order = await x.buy();
  x.clock.t += 89 * DAY;
  const a = await x.ok('start', { track: 'kentei' });
  const { attempts } = await x.ok('staff.attempts', { order }, staff) as unknown as { attempts: Record<string, unknown>[] };
  assert.deepEqual([attempts.length, attempts[0].id, Object.keys(attempts[0]).includes('items')], [1, a.attempt, false]);
  await x.ok('staff.void', { attempt: a.attempt, reason: 'サーバーの障害' }, staff);
  const s = await x.ok('status', { track: 'kentei' });
  assert.deepEqual([s.left, s.until], [3, expiryOf(x.clock.t, 14, 'day_end')]);
  assert.equal((await x.ok('orders')).orders[0].canCancel, true, '障害で無効にした受験は、開始に数えない');
  await x.db.close();
});

test('必須の問題に誤りが見つかったら、点は付けるが、別の問題で確かめるまで合格証を出さない', async () => {
  const x = await setup();
  for (let n = 30; n < 42; n += 1) await x.db.query(`insert into cert_questions (id, version, track, field, body, choices, answer, critical, evidence, materials_ready, approved_by, approved_at) values ($1, 1, 'kentei', '安全', 'x', '{正しい,ちがう1,ちがう2,ちがう3}', 0, $2, '{見本}', true, $3, now())`, [uuid(4, n), ['stop', 'emergency', 'hold'][n % 3], STAFF]);
  await x.buy(); await x.ok('name', { name: '見本 花子' });
  const a = await x.ok('start', { track: 'kentei' });
  await x.answerAll(a.attempt);
  assert.equal((await x.ok('submit', { attempt: a.attempt })).passed, true);
  const items = (await x.db.query<{ items: { questionId: string; must: boolean }[] }>('select items from cert_attempts')).rows[0].items;
  const bad = items.find((i) => i.must)!.questionId;
  await x.ok('staff.regrade', { question: bad, version: 1, reason: '正答の誤り' }, staff);
  assert.deepEqual([(await x.ok('submit', { attempt: a.attempt })).passed, (await x.ok('status', { track: 'kentei' })).supplement], [true, 1]);
  assert.equal(((await x.call('certificate', { attempt: a.attempt })).body as { code: string }).code, 'needs_supplement');
  const topic = (await x.db.query<{ critical: string }>('select critical from cert_questions where id = $1', [bad])).rows[0].critical;
  const pick = async (right: boolean) => {
    const s = await x.ok('supplement', { attempt: a.attempt }) as unknown as { left: number; question: { choices: string[] } };
    const row = (await x.db.query<{ supplement: { questionId: string }[] }>('select supplement from cert_attempts')).rows[0].supplement.at(-1)!;
    assert.equal((await x.db.query<{ critical: string }>('select critical from cert_questions where id = $1', [row.questionId])).rows[0].critical, topic, '同じ領域');
    assert.ok(!items.some((i) => i.questionId === row.questionId), '前に出た問題は使わない');
    return x.ok('supplement.answer', { attempt: a.attempt, choice: s.question.choices.findIndex((c) => (c === '正しい') === right) });
  };
  assert.deepEqual(await pick(false), { right: false, left: 1 });
  assert.equal((await x.call('certificate', { attempt: a.attempt })).status, 400);
  assert.deepEqual(await pick(true), { right: true, left: 0 });
  assert.ok((await x.ok('certificate', { attempt: a.attempt })).number);
  await x.db.close();
});

test('合格証を出したあとで問題の誤りが見つかっても、合格と合格証はそのまま', async () => {
  const x = await setup();
  await x.buy(); await x.ok('name', { name: '見本 花子' });
  const a = await x.ok('start', { track: 'kentei' });
  await x.answerAll(a.attempt); await x.ok('submit', { attempt: a.attempt });
  const c = await x.ok('certificate', { attempt: a.attempt });
  const bad = (await x.db.query<{ items: { questionId: string; must: boolean }[] }>('select items from cert_attempts')).rows[0].items.find((i) => i.must)!.questionId;
  await x.ok('staff.regrade', { question: bad, version: 1, reason: '正答の誤り' }, staff);
  assert.equal((await x.ok('certificate', { attempt: a.attempt })).number, c.number);
  assert.equal((await x.ok('verify', { number: c.number }, null)).status, 'valid');
  await x.db.close();
});

test('登録を消しても合格の記録は残り、番号とコードで出し直せる。照会を止めること、氏名を消すこともできる', async () => {
  const x = await setup();
  await x.buy(); await x.ok('name', { name: '見本 花子' });
  const a = await x.ok('start', { track: 'kentei' });
  await x.answerAll(a.attempt); await x.ok('submit', { attempt: a.attempt });
  const c = await x.ok('certificate', { attempt: a.attempt });
  assert.match(c.code, /^([2-9A-HJ-NP-Z]{4}-){3}[2-9A-HJ-NP-Z]{4}$/);
  assert.equal((await x.ok('certificate', { attempt: a.attempt })).code, undefined, 'コードは1回だけ見せる');
  assert.ok(!JSON.stringify((await x.db.query('select * from cert_credential_holders')).rows).includes(c.code), 'コードそのものは残さない');
  assert.equal((await x.call('name', { name: '別の 名前' })).status, 400, '出したあとは、自分では変えられない');
  assert.equal((await x.call('certificate.hide', { number: c.number, on: true }, other)).status, 400);
  await x.db.query('delete from auth.users where id = $1', [ME]);
  assert.equal(await x.count('cert_attempts'), 0, '受験の答えと点数は消える');
  assert.deepEqual((await x.db.query('select candidate_id, attempt_id from cert_credentials')).rows, [{ candidate_id: null, attempt_id: null }]);
  const v = await x.ok('verify', { number: c.number }, null);
  assert.equal(v.status, 'valid');
  assert.ok(!JSON.stringify(v).includes('花子'), '照会に氏名は出さない');
  assert.equal((await x.ok('recover', { number: c.number, code: c.code }, null)).holder, '見本 花子');
  assert.equal((await x.ok('recover', { number: c.number, code: c.code, hide: true }, null)).hidden, true);
  assert.deepEqual(await x.ok('verify', { number: c.number }, null), { status: 'not_found' }, '止めた番号は、無い番号と同じ答え');
  assert.equal((await x.ok('recover', { number: c.number, code: c.code, hide: false, forgetName: true }, null)).holder, null);
  assert.equal((await x.ok('verify', { number: c.number }, null)).status, 'valid');
  for (let i = 0; i < 5; i += 1) assert.equal((await x.call('recover', { number: c.number, code: '2222-2222-2222-2222' }, null)).status, 400);
  assert.equal((await x.call('recover', { number: c.number, code: c.code }, null)).status, 400, '5回違うと、正しくても1日待つ');
  x.clock.t += DAY;
  assert.equal((await x.call('recover', { number: c.number, code: c.code }, null)).status, 200);
  await x.db.close();
});

test('登録を消して入り直しても、24時間の待ち時間は残る。終わった記録は消える', async () => {
  const x = await setup();
  const key = 'b'.repeat(64);
  const first: Caller = { ...me, keys: [key] };
  await x.buy(first);
  const a = await x.ok('start', { track: 'kentei' }, first);
  await x.ok('submit', { attempt: a.attempt }, first);
  // 登録がどの方法で消されても引き継ぐ（消す側の処理に頼らない）。
  await x.db.query('delete from auth.users where id = $1', [ME]);
  const again: Caller = { ...other, keys: [key] };
  await x.buy(again);
  const soon = await x.call('start', { track: 'kentei' }, again);
  assert.deepEqual([soon.status, (soon.body as { code: string }).code], [409, 'too_soon']);
  x.clock.t += DAY;
  await x.ok('start', { track: 'kentei' }, again);
  assert.deepEqual((await x.db.query<{ n: number }>("select count(*)::int as n from cert_cooldowns where until <= to_timestamp($1::float8 / 1000)", [x.clock.t])).rows, [{ n: 0 }]);
  await x.db.close();
});

type Bank = { questions: { id: string; version: number; hash: string; reviews: { version: number; decision: string; by: string; at: number; hash: string }[] }[] };
const bankOf = async (x: Awaited<ReturnType<typeof setup>>) => (await x.ok('staff.questions', { track: 'kentei' }, staff) as unknown as Bank).questions;
/** 画面と同じように、見ている中身の印と、承認する人の名前を付ける。 */
const sign = async (x: Awaited<ReturnType<typeof setup>>, b: { question: string } & Record<string, unknown>) => ({ hash: (await bankOf(x)).find((q) => q.id === b.question)!.hash, approver: '見本 承認者', ...b });

test('問題の登録と承認：登録しただけでは出ない。直したら、もう一度承認がいる。承認ずみの文は書き換えられない', async () => {
  const x = await setup();
  const item = { id: uuid(4, 90), track: 'kentei', field: 'しくみ', text: '見本の新しい問題', choices: ['あ', 'い', 'う', 'え'], answer: 0, critical: null, group: null, evidence: ['見本の資料'], materialsReady: true, details: { note: 'x' } };
  assert.deepEqual(await x.ok('staff.addQuestion', { item }, staff), { version: 1 });
  const pool = async () => (await certificationStore(async (t, p) => (await x.db.query<Row>(t, p)).rows).questions('kentei')).filter((q) => q.id === item.id).map((q) => q.version);
  assert.deepEqual(await pool(), []);
  assert.equal((await x.call('staff.review', await sign(x, { question: item.id, version: 1, decision: 'revise' }), staff)).status, 400, '直してほしいことが無い');
  await x.ok('staff.review', await sign(x, { question: item.id, version: 1, decision: 'revise', comment: '「い」がまぎらわしい' }), staff);
  assert.deepEqual(await x.ok('staff.addQuestion', { item: { ...item, choices: ['あ', '別の選択肢', 'う', 'え'] } }, staff), { version: 2 });
  assert.equal((await x.call('staff.review', await sign(x, { question: item.id, version: 1, decision: 'approve' }), staff)).status, 400 + 9, '古い版は承認できない');
  await x.ok('staff.review', await sign(x, { question: item.id, version: 2, decision: 'approve' }), staff);
  assert.deepEqual(await pool(), [2]);
  await assert.rejects(x.db.query("update cert_questions set body = '書き換え' where id = $1 and version = 2", [item.id]), /書き換えられません/);
  const q = (await x.ok('staff.questions', { track: 'kentei' }, staff) as unknown as { questions: { id: string; version: number; reviews: { decision: string }[] }[] }).questions.find((y) => y.id === item.id)!;
  assert.deepEqual([q.version, q.reviews.map((r) => r.decision)], [2, ['revise', 'approve']]);
  await x.ok('staff.review', await sign(x, { question: item.id, version: 2, decision: 'hold' }), staff);
  assert.deepEqual(await pool(), [], '承認のあとで止められる');
  await x.ok('staff.addQuestion', { item: { ...item, id: uuid(4, 91), evidence: [] } }, staff);
  assert.equal((await x.call('staff.review', await sign(x, { question: uuid(4, 91), version: 1, decision: 'approve' }), staff)).status, 409, '根拠が無い');
  await x.ok('staff.addQuestion', { item: { ...item, id: uuid(4, 92), materialsReady: false } }, staff);
  await x.ok('staff.review', await sign(x, { question: uuid(4, 92), version: 1, decision: 'approve' }), staff);
  assert.equal((await certificationStore(async (t, p) => (await x.db.query<Row>(t, p)).rows).questions('kentei')).some((y) => y.id === uuid(4, 92)), false, '教材が公開されるまで出さない');
  await x.db.close();
});

test('承認の記録：だれが・いつ・どの版の・どんな中身を承認したかが残り、書き換えも削除もできない', async () => {
  const x = await setup();
  const item = { id: uuid(4, 95), track: 'kentei', field: 'しくみ', text: '見本', choices: ['あ', 'い'], answer: 0, critical: null, group: null, evidence: ['資料'], materialsReady: true, details: { reasons: ['合う', '違う'] } };
  await x.ok('staff.addQuestion', { item }, staff);
  const v1 = await sign(x, { question: item.id, version: 1, decision: 'approve' });
  for (const bad of [{ ...v1, hash: '0'.repeat(64) }, { ...v1, hash: undefined }, { ...v1, approver: '' }, { ...v1, source: 'file' }, { ...v1, source: 'file', decidedAt: T0 + DAY }]) assert.ok((await x.call('staff.review', bad, staff)).status >= 400);
  assert.equal(await x.count('cert_question_reviews'), 0, '断ったものは、1件も残らない');
  await x.ok('staff.review', { ...v1, source: 'file', decidedAt: T0 - DAY }, staff);
  const row = (await x.db.query<Row>('select version, decision, reviewer_id, approver_name, source, snapshot, (extract(epoch from decided_at) * 1000)::float8 as at from cert_question_reviews')).rows[0];
  assert.deepEqual([row.version, row.decision, row.reviewer_id, row.approver_name, row.source, row.at], [1, 'approve', STAFF, '見本 承認者', 'file', T0 - DAY]);
  assert.deepEqual((row.snapshot as Row).reasons, ['合う', '違う']);
  // 理由だけを直した新しい版には、前の承認が引き継がれない。前の画面から送っても断る。
  await x.ok('staff.addQuestion', { item: { ...item, details: { reasons: ['合う', 'ここを直した'] } } }, staff);
  assert.equal((await x.call('staff.review', { ...v1, version: 2 }, staff)).status, 409);
  const q = (await bankOf(x)).find((y) => y.id === item.id)!;
  assert.equal(q.reviews.some((r) => r.version === q.version), false);
  for (const sql of ["update cert_question_reviews set decision = 'reject'", 'delete from cert_question_reviews', 'truncate cert_question_reviews']) await assert.rejects(x.db.query(sql), /書き換えも削除もできません/);
  await x.db.close();
});

/** 試験の決まりが承認されていない商品は、値段があっても売らない。 */
const openManager = (x: Awaited<ReturnType<typeof setup>>) => x.db.exec(`insert into cert_policies (track, version, status, minutes, blueprint, pass_rate, safety_field, safety_min, critical_count, needs_review, retake_after_hours, approved_by, approved_at) values
  ('manager', 'v1', 'approved', 60, '{"しくみ":5,"安全":3}', 0.8, '安全', 2, 1, true, 24, '${STAFF}', now())`);
test('呼吸マネージャーは、呼吸検定の合格の前には申し込めない', async () => {
  const x = await setup();
  assert.equal(((await x.call('order', { product: 'manager', shownAmount: 33000 })).body as { code: string }).code, 'no_product', '試験がまだ無い');
  await openManager(x);
  const r = await x.call('order', { product: 'manager', shownAmount: 33000 });
  assert.equal((r.body as { code: string }).code, 'needs_prerequisite');
  await x.db.close();
});

test('会員やログインしていない人の権限では、どの表も読めない', async () => {
  const x = await setup();
  const tables = (await x.db.query<{ t: string }>("select tablename t from pg_tables where schemaname = 'public' and tablename like 'cert\\_%'")).rows.map((r) => r.t);
  assert.ok(tables.length >= 30);
  for (const role of ['anon', 'authenticated']) for (const t of tables) {
    await x.db.exec(`set role ${role}`);
    for (const sql of [`select * from ${t}`, `delete from ${t}`]) await assert.rejects(x.db.query(sql), /permission denied/, `${role} ${sql}`);
    await x.db.exec('reset role');
  }
  await x.db.close();
});

test('Stripe：署名が違う・古い・無い知らせを断る', async () => {
  const body = '{"id":"evt_1"}'; const secret = 'whsec_demo'; const now = 1_800_000_000_000;
  const sign = (t: number, b = body, s = secret) => `t=${t},v1=${createHmac('sha256', s).update(`${t}.${b}`).digest('hex')}`;
  const t = now / 1000;
  assert.equal(await verifySignature(body, sign(t), secret, now), true);
  assert.equal(await verifySignature(body, `t=${t},v1=${'0'.repeat(64)},${sign(t).split(',')[1]}`, secret, now), true, '鍵の入れ替え中は2つ届く');
  assert.equal(await verifySignature(`${body} `, sign(t), secret, now), false);
  assert.equal(await verifySignature(body, sign(t, body, 'other'), secret, now), false);
  assert.equal(await verifySignature(body, sign(t - 301), secret, now), false);
  for (const h of [null, '', 't=1', 'v1=abc', `t=x,v1=y`]) assert.equal(await verifySignature(body, h, secret, now), false);
  assert.equal(await verifySignature(body, sign(t, body, ''), '', now), false, '鍵が無いとき');
});

test('Stripe：支払い済みの知らせだけを支払いとして扱う。本番の知らせ・別の通貨・関係のない知らせは使わない', () => {
  const id = uuid(9, 1);
  const make = (type: string, o: Record<string, unknown> = {}, over = {}) => ({ id: 'evt', type, created: 100, livemode: false, data: { object: { metadata: { order_id: id }, payment_intent: 'pi', currency: 'jpy', payment_status: 'paid', amount_total: 5500, amount_refunded: 5500, ...o } }, ...over });
  assert.deepEqual(toPaymentEvent(make('checkout.session.completed'), ACC1), { id: 'evt', accountId: ACC1, type: 'paid', orderId: id, ref: 'pi', amount: 5500, at: 100_000 });
  assert.equal(toPaymentEvent(make('checkout.session.completed', { payment_status: 'unpaid' }), ACC1), null);
  assert.equal(toPaymentEvent(make('checkout.session.async_payment_succeeded'), ACC1)!.type, 'paid');
  assert.equal(toPaymentEvent(make('checkout.session.expired'), ACC1)!.type, 'expired');
  assert.equal(toPaymentEvent(make('charge.refunded'), ACC1)!.type, 'refunded');
  assert.equal(toPaymentEvent(make('checkout.session.completed', { currency: 'usd' }), ACC1)!.amount, 0, '金額違いとして、人が確かめる');
  assert.equal(toPaymentEvent(make('checkout.session.completed', {}, { livemode: true }), ACC1), null);
  for (const v of [null, {}, make('customer.created'), make('checkout.session.completed', { metadata: {} }), make('checkout.session.completed', { metadata: { order_id: "' or 1=1" } })]) assert.equal(toPaymentEvent(v, ACC1), null);
});

test('Stripe：試験用の鍵でしか動かず、注文ごとに同じ支払い画面を頼む', async () => {
  for (const k of ['', 'sk_live_abc', 'rk_live_abc', 'sk_test_', 'x sk_test_a']) assert.equal(fits(k, false), false, k);
  assert.throws(() => stripeProvider('sk_live_abc', 'https://x', 60));
  const seen: { url: string; init: RequestInit }[] = [];
  const pay = stripeProvider('sk_test_abc', 'https://example.test', 60, async (url, init) => { seen.push({ url, init }); return Response.json({ url: 'https://checkout.stripe.com/c/1' }); });
  const order = { id: uuid(9, 1), amount: 5500, currency: 'jpy', createdAt: 1_000_000, providerRef: 'pi_1' } as never;
  assert.equal((await pay.checkout(order, { name: '呼吸検定 受験料' } as never)).url, 'https://checkout.stripe.com/c/1');
  await pay.refund(order);
  const form = new URLSearchParams(seen[0].init.body as string);
  assert.deepEqual([form.get('line_items[0][price_data][unit_amount]'), form.get('line_items[0][price_data][currency]'), form.get('expires_at'), form.get('metadata[order_id]')], ['5500', 'jpy', '4600', uuid(9, 1)]);
  assert.equal((seen[0].init.headers as Record<string, string>)['Idempotency-Key'], `checkout-${uuid(9, 1)}`);
  assert.ok(seen.every((s) => s.url.startsWith('https://api.stripe.com/v1/')));
  const odd = stripeProvider('sk_test_abc', 'https://example.test', 60, async () => Response.json({ url: 'https://evil.example/' }));
  await assert.rejects(odd.checkout(order, { name: 'x' } as never));
});

test('本番の移行には入れていない。設定の行が無ければ動かず、試験中は登録した人だけが使える', () => {
  assert.equal(readdirSync('supabase/migrations').some((f) => readFileSync(`supabase/migrations/${f}`, 'utf8').includes('cert_')), false);
  assert.doesNotMatch(readFileSync('supabase/config.toml', 'utf8'), /certification/);
  assert.match(readFileSync('supabase/functions/certification-webhook/index.ts', 'utf8'), /const env = await setup\(\);\s+if \(!env\) return/);
  // 受付を始める前でも読めるのは、規約と特商法表示だけ。
  const main = readFileSync('supabase/functions/certification/index.ts', 'utf8');
  const [set, legal, off] = ['const env = await setup();', "?.action === 'legal')", "if (!env) return json({ error: '準備中です。' }, 503);"].map((w) => main.indexOf(w));
  assert.ok(set > 0 && set < legal && legal < off && off < main.indexOf('await caller(req)'));
  assert.equal(main.split('runtime(env ??').length, 2);
  const runtime = readFileSync('supabase/functions/_shared/certificationRuntime.ts', 'utf8');
  assert.match(runtime, /return readSetup\(/);
  const entry = readFileSync('supabase/functions/certification/index.ts', 'utf8');
  assert.ok(entry.indexOf('await tester(who.id)') > 0 && entry.indexOf('await tester(who.id)') < entry.indexOf('handleRequest(runtime(env), who'));
});

const FULL = { account_id: ACC2, seller: '見本の会社', payment_contractor: '見本の会社', payee: '見本の会社', seller_rep: '見本 太郎', seller_postal: '000-0000', seller_address: '見本市1-2-3', seller_phone: '00-0000-0000', seller_hours: '平日 10時〜17時', seller_email: 'kentei@example.test' };
const swap = (x: Awaited<ReturnType<typeof setup>>, c: object, only: string[] | null = null) => x.db.query('select public.cert_switch_parties($1::text::jsonb, $2::text[])', [JSON.stringify(c), only]);

test('販売者の差し替え：1回の操作で画面と新しい注文が替わる。前の注文の契約内容は変わらない', async () => {
  const x = await setup();
  const before = await x.buy();
  for (const [c, m] of [[{ seller: ' ' }, /空の値/], [{ selller: 'x' }, /知らない項目/], [[], /変える項目/], [{ seller: 1 }, /空の値/]] as const) await assert.rejects(swap(x, c), m);
  await assert.rejects(swap(x, FULL, ['nothing']), /商品が見つかりません/);
  await swap(x, FULL);
  const q = await x.ok('quote', { product: 'kentei' }) as unknown as { final: [string, string][] };
  assert.deepEqual(q.final.slice(0, 2), [['販売者', '見本の会社'], ['認定主体', '認定']], '認定主体は引き継ぐ');
  const { docs } = await x.ok('legal', { product: 'kentei' }, null) as unknown as { docs: { id: string }[] };
  assert.ok(docs.every((d) => !JSON.stringify(d).includes('「販売」')) && JSON.stringify(docs).includes('見本 太郎') && JSON.stringify(docs).includes('00-0000-0000'));
  const after = await x.buy(other);
  const rows = (await x.db.query<{ id: string; seller: string; contract: { parties: { seller: string; contact: { email: string | null } }; amount: number; refund: { sections: unknown[] } } }>('select o.id, p.seller, o.contract from cert_orders o join cert_parties p on p.id = o.parties_id')).rows;
  const of = (id: string) => { const r = rows.find((y) => y.id === id)!; return [r.seller, r.contract.parties.seller, r.contract.parties.contact.email, r.contract.amount, r.contract.refund.sections.length]; };
  assert.deepEqual([of(before), of(after)], [['販売', '販売', null, 5500, 4], ['見本の会社', '見本の会社', 'kentei@example.test', 5500, 4]]);
  // 申し込んだ人には、申し込んだときの規約が見える。他人には見えない。
  const old = JSON.stringify((await x.ok('order.legal', { order: before })).docs);
  assert.ok(old.includes('販売者は販売、') && !old.includes('見本の会社'));
  assert.equal((await x.call('order.legal', { order: before }, other)).status, 400);
  assert.equal(((await x.ok('orders')).orders[0] as { receipt: { seller: string } }).receipt.seller, '販売');
  for (const sql of ["update cert_parties set seller = '別の名前'", 'delete from cert_parties', "update cert_legal_texts set version = 'x'", 'delete from cert_legal_texts', 'truncate cert_legal_texts cascade']) await assert.rejects(x.db.query(sql), /書き換えも削除もできません/, sql);
  for (const set of ["contract = '{}'", 'amount = 1', "terms_version = 'x'", `parties_id = (select parties_id from cert_products limit 1)`, 'legal_hash = null']) await assert.rejects(x.db.query(`update cert_orders set ${set} where id = $1`, [before]), /契約内容は、書き換えられません/, set);
  for (const role of ['anon', 'authenticated']) {
    await x.db.exec(`set role ${role}`);
    await assert.rejects(swap(x, FULL), /permission denied/);
    await x.db.exec('reset role');
  }
  // 1つの商品だけ、別の主体にもできる。そのあとは、商品を指定しないと替えられない。
  await swap(x, { seller: '別の会社', content_owner: '別の権利者' }, ['manager']);
  assert.equal((await x.ok('quote', { product: 'kentei' }) as unknown as { final: [string, string][] }).final[0][1], '見本の会社');
  await assert.rejects(swap(x, FULL), /商品を指定してください/);
  // 販売者、金額、期間、点数は、画面のコードに書かない。
  for (const f of ['ExamJourney', 'Landing', 'Kentei', 'NumberCheck', 'CertificateSheet', 'LegalPage']) assert.doesNotMatch(readFileSync(`src/certification/${f}.tsx`, 'utf8'), /全日本ヨガ連盟|5[,_]?500|3[,_]?300|90日|40問|50問|45分/, f);
  await x.db.close();
});

test('申込の途中で販売者や規約が替わったら、見直してもらい、前の内容の注文は使い回さない', async () => {
  const x = await setup();
  const { terms } = await x.ok('quote', { product: 'kentei' });
  const first = await x.ok('order', { product: 'kentei', shownAmount: 5500, terms });
  await swap(x, FULL);
  assert.equal((await x.call('order', { product: 'kentei', shownAmount: 5500, terms })).status, 409, '前の規約に同意しただけ');
  const second = await x.ok('order', { product: 'kentei', shownAmount: 5500 });
  assert.notEqual(second.order, first.order);
  assert.equal((await x.ok('order', { product: 'kentei', shownAmount: 5500 })).order, second.order, '同じ内容なら1つ');
  assert.equal(await x.count('cert_legal_texts'), 2);
  // 支払いまでの間に、回数や日数の設定が変わっても、申し込んだときの約束で受けられる。
  await x.db.exec("update cert_products set attempts = 1, window_days = 10 where id = 'kentei'");
  await handleWebhook(x.deps, x.event(second.order));
  assert.deepEqual([(await x.ok('status', { track: 'kentei' })).left, (await x.ok('status', { track: 'kentei' })).until], [3, expiryOf(T0, 90, 'day_end')]);
  await x.db.close();
});

test('本番では、販売者・表示・規約・最終確認の1つでも足りなければ、支払いを始めない', async () => {
  const x = await setup();
  const live: Deps = { ...x.deps, live: true };
  const order = async () => handleRequest(live, me, { action: 'order', product: 'kentei', shownAmount: 5500, terms: (await x.ok('quote', { product: 'kentei' })).terms });
  const closed = async () => ((await handleRequest(live, me, { action: 'quote', product: 'kentei' })).body as { closed: boolean }).closed;
  assert.deepEqual([(await order()).status, await closed()], [400, true]);
  await swap(x, FULL);
  await x.db.query("update cert_products set sale_approved_by = $1, sale_approved_at = now() where id = 'kentei'", [STAFF]);
  assert.equal((await order()).status, 400, '規約が案のまま');
  assert.equal((await handleRequest(live, null, { action: 'legal', product: 'kentei' })).status, 200, '規約は、受付の前でも読める');
  assert.deepEqual([x.checkouts.length, await x.count('cert_orders')], [0, 0], '支払いの画面も注文も作らない');
  // 販売者を替えたら、最終確認は消える。
  await swap(x, { seller_phone: '00-1111-2222' });
  assert.deepEqual((await x.db.query("select sale_approved_at from cert_products where id = 'kentei'")).rows, [{ sale_approved_at: null }]);
  await x.db.close();
});

test('運営の対応：期限を延ばす。返金を頼んだ時点で受験を止める。理由が残り、直せない', async () => {
  const x = await setup();
  const order = await x.buy();
  for (const b of [{ days: 5 }, { days: 0, reason: 'x' }, { days: 91, reason: 'x' }]) assert.equal((await x.call('staff.extend', { order, ...b }, staff)).status, 400);
  assert.equal((await x.call('staff.extend', { order, days: 5, reason: 'x' }, me)).status, 403);
  assert.equal((await x.ok('staff.extend', { order, days: 5, reason: '受験権が付くのが遅れた' }, staff)).until, expiryOf(T0, 95, 'day_end'));
  assert.equal((await x.call('staff.refund', { order }, staff)).status, 400, '理由が無い');
  await x.ok('staff.refund', { order, reason: 'メールでの取消し' }, staff);
  assert.equal((await x.call('start', { track: 'kentei' })).status, 400, '返金の知らせが届く前でも、もう始められない');
  assert.equal((await x.call('staff.extend', { order, days: 5, reason: 'x' }, staff)).status, 400);
  assert.deepEqual((await x.db.query('select action, reason, by_id, order_id from cert_staff_log order by id')).rows, [
    { action: 'extend', reason: '5日：受験権が付くのが遅れた', by_id: STAFF, order_id: order }, { action: 'refund', reason: 'メールでの取消し', by_id: STAFF, order_id: order }]);
  await assert.rejects(x.db.query('delete from cert_staff_log'), /書き換えも削除もできません/);
  await x.db.close();
});

test('登録を消した人の注文も、契約内容が残り、返金を最後まで記録できる。支払いの途中で消した人は、返金の対象に挙がる', async () => {
  const x = await setup();
  const order = await x.buy();
  const { order: half } = await x.ok('order', { product: 'kentei', shownAmount: 5500 }, other);
  await x.db.query('delete from auth.users where id = any($1::uuid[])', [[ME, OTHER]]);
  await handleWebhook(x.deps, x.event(half));
  assert.deepEqual([(await x.ok('staff.attention', {}, staff)).orders[0].attention, await x.count('cert_entitlements')], ['no_account', 0]);
  for (const o of [order, half]) { await x.ok('staff.refund', { order: o, reason: '登録を消したあとの相談' }, staff); await handleWebhook(x.deps, x.event(o, 'refunded')); }
  assert.deepEqual((await x.db.query("select distinct candidate_id, status, attention, contract->>'amount' as amount from cert_orders")).rows, [{ candidate_id: null, status: 'refunded', attention: null, amount: '5500' }]);
  assert.equal((await handleWebhook(x.deps, x.event(uuid(9, 999)))).body && ((await handleWebhook(x.deps, x.event(uuid(9, 998)))).body as { outcome: string }).outcome, 'unknown_order');
  await x.db.close();
});

test('試験の開始と取消しが同時に届いても、どちらか1つだけが通る', async () => {
  for (let i = 0; i < 6; i += 1) {
    const x = await setup();
    const order = await x.buy();
    const both = i % 2 ? [x.call('cancel', { order }), x.call('start', { track: 'kentei' })] : [x.call('start', { track: 'kentei' }), x.call('cancel', { order })];
    const r = await Promise.all(both);
    assert.deepEqual(r.map((y) => y.status).sort(), [200, 400]);
    assert.equal((await x.count('cert_attempts')) + x.refunds.length, 1, '試験が始まったなら返金なし、返金したなら試験なし');
    await x.db.close();
  }
});

test('過去事例：2つの検定を買った人。片方の返金で、もう片方の受験権・合格・合格証は変わらない', async () => {
  const x = await setup(); await openManager(x);
  const one = await x.buy();
  const a = await x.ok('start', { track: 'kentei' });
  await x.answerAll(a.attempt); await x.ok('submit', { attempt: a.attempt }); await x.ok('name', { name: '架空 花子' });
  const cert = await x.ok('certificate', { attempt: a.attempt });
  const { order: two } = await x.ok('order', { product: 'manager', shownAmount: 33000 });
  await handleWebhook(x.deps, x.event(two, 'paid', { amount: 33000 }));
  const right = async (track: string) => (await x.db.query<{ n: number }>('select count(*)::int n from cert_entitlements where track = $1 and candidate_id = $2 and revoked_at is null', [track, ME])).rows[0].n;
  assert.deepEqual([await right('kentei'), await right('manager')], [1, 1]);
  // 呼吸マネージャーだけを取り消す。
  await x.ok('cancel', { order: two }); await handleWebhook(x.deps, x.event(two, 'refunded', { amount: 33000 }));
  assert.deepEqual([await right('kentei'), await right('manager')], [1, 0]);
  assert.equal((await x.ok('status', { track: 'kentei' })).passed, a.attempt);
  assert.equal((await x.ok('certificate', { attempt: a.attempt })).number, cert.number);
  assert.equal((await x.ok('verify', { number: cert.number }, null)).status, 'valid');
  // もう一度申し込んでから、今度は呼吸検定を運営が返金する。マネージャーの受験権は残る。
  const { order: three } = await x.ok('order', { product: 'manager', shownAmount: 33000 });
  await handleWebhook(x.deps, x.event(three, 'paid', { amount: 33000 }));
  await x.ok('staff.refund', { order: one, force: true, reason: '架空の事例' }, staff); await handleWebhook(x.deps, x.event(one, 'refunded'));
  assert.deepEqual([await right('kentei'), await right('manager')], [0, 1]);
  assert.equal((await x.ok('verify', { number: cert.number }, null)).status, 'valid', '返金だけでは、合格の記録は消えない');
  await x.db.close();
});

test('過去事例：検定の申込みは1回払いだけ。会費も、自動の入会も作らない', async () => {
  let form = new URLSearchParams();
  const pay = stripeProvider('sk_test_abc', 'https://example.test', 60, async (_u, i) => { form = new URLSearchParams(i.body as string); return Response.json({ url: 'https://checkout.stripe.com/c/1' }); });
  await pay.checkout({ id: 'o', amount: 5500, createdAt: T0 } as never, { name: '見本' } as never);
  assert.equal(form.get('mode'), 'payment');
  assert.ok(![...form.keys()].some((k) => /recurring|subscription|setup_future_usage|trial/.test(k)));
  const x = await setup(); await x.buy();
  const { rows } = await x.db.query<{ table_name: string }>("select table_name from information_schema.tables where table_schema = 'public' and table_name ~ '(subscription|dues|member_links)'");
  assert.deepEqual([rows, await x.count('cert_member_checks'), await x.count('cert_discount_uses')], [[], 0, 0]);
  await x.db.close();
});

test('過去事例：返金のあとで別の支払いが入ったら、受験権は戻さず、確認の一覧に出す。あとから入った分だけを返せる', async () => {
  const x = await setup();
  const order = await x.buy();
  await x.ok('cancel', { order }); await handleWebhook(x.deps, x.event(order, 'refunded'));
  await handleWebhook(x.deps, x.event(order, 'paid', { ref: 'pi_again' }));
  assert.equal((await x.call('start', { track: 'kentei' })).status, 400);
  const list = async () => (await x.ok('staff.attention', {}, staff)).orders as unknown as { id: string; attention: string }[];
  assert.deepEqual((await list()).map((o) => [o.id, o.attention]), [[order, 'duplicate_payment']]);
  await x.ok('staff.refundDuplicate', { order }, staff);
  assert.equal(x.refs.at(-1), 'pi_again', 'あとから入った分だけを返す');
  await handleWebhook(x.deps, x.event(order, 'refunded', { ref: 'pi_again' }));
  assert.deepEqual(await list(), []);
  // 同じ支払いの知らせが遅れて届いただけなら、知らせない。
  await handleWebhook(x.deps, x.event(order, 'paid'));
  assert.deepEqual(await list(), []);
  await x.db.close();
});

async function withFree() {
  const x = await setup();
  await x.db.exec(`insert into cert_qualifications (track, name, prefix, certifier, examiner, requires, study, award) values ('mihon', '見本の無料検定', 'YF', '連盟', '連盟', '{}', '{}', 'badge');
    insert into cert_policies (track, version, status, minutes, blueprint, pass_rate, safety_field, safety_min, critical_count, needs_review, retake_after_hours, approved_by, approved_at) values ('mihon', 'v1', 'approved', 60, '{"一":3,"二":2}', 0.8, '一', 0, 0, false, 0, '${STAFF}', now());
    insert into cert_products (id, kind, track, name, attempts, window_days, parties_id, free) values ('mihon', 'exam', 'mihon', '見本の無料検定', 3, 365, '${uuid(2, 1)}', true);`);
  for (let n = 0; n < 15; n += 1) await x.db.query("insert into cert_questions (id, version, track, field, body, choices, answer, evidence, materials_ready, approved_by, approved_at) values ($1, 1, 'mihon', $2, $3, '{正,誤1,誤2}', 0, '{見本}', true, $4, now())", [uuid(7, n), n < 9 ? '一' : '二', `無料の見本${n}`, STAFF]);
  const V = 'a'.repeat(64);
  const guest = (action: string, body: Record<string, unknown> = {}, visitor = V) => handleRequest(x.deps, null, { action, ...body }, visitor);
  const take = async (right = true) => {
    const s = (await guest('guest.start', { track: 'mihon', terms: FREE_START.version })).body as { token: string; attempt: string; total: number };
    const items = (await x.db.query<{ items: { order: number[] }[] }>('select items from cert_attempts where id = $1', [s.attempt])).rows[0].items;
    for (const [index, i] of items.entries()) assert.equal((await guest('guest.answer', { token: s.token, attempt: s.attempt, index, choice: i.order.indexOf(right ? 0 : 1) })).status, 200);
    return { ...s, result: (await guest('guest.submit', { token: s.token, attempt: s.attempt })).body as Record<string, unknown> };
  };
  return { ...x, guest, take };
}

test('無料の検定：未登録で受け、その場で合否が分かる。登録すると、直前の結果を1回だけ引き継げる', async () => {
  const x = await withFree();
  const g = await x.take();
  assert.deepEqual([g.total, g.result.passed, g.result.correct], [5, true, 5]);
  assert.equal((await x.call('badge', { track: 'mihon' })).body && ((await x.ok('badge', { track: 'mihon' })) as unknown as { passed: boolean }).passed, false, '引き継ぐ前');
  const b = await x.ok('guest.claim', { token: g.token }) as unknown as { passed: boolean; badge: { title: string; note: string } };
  assert.deepEqual([b.passed, b.badge.title], [true, '見本の無料検定 合格']);
  assert.match(b.badge.note, /正式な合格証ではありません/);
  assert.deepEqual(await x.ok('guest.claim', { token: g.token }), b, '同じ人がもう一度送っても、同じ答え');
  assert.equal((await x.call('guest.claim', { token: g.token }, other)).status, 400, '別の人には渡さない');
  assert.equal((await x.guest('guest.question', { token: g.token, attempt: g.attempt, index: 0 })).status, 400, '引き継いだあとは、合い言葉では見られない');
  assert.equal(await x.count('cert_attempts'), 1); assert.equal(await x.count('cert_orders'), 0);
  // 番号つきの合格証は出さない。
  await x.ok('name', { name: '架空 花子' });
  const c = await x.call('certificate', { attempt: g.attempt });
  assert.equal(c.status, 400); assert.match((c.body as { error: string }).error, /連盟へお問い合わせください/);
  assert.equal(await x.count('cert_credentials'), 0);
  await x.db.close();
});

test('無料の検定：引き継げない場合。途中、期限切れ、でたらめな合い言葉、点数を付けて送ったとき', async () => {
  const x = await withFree();
  const s = (await x.guest('guest.start', { track: 'mihon', terms: FREE_START.version })).body as { token: string };
  assert.equal((await x.call('guest.claim', { token: s.token })).status, 409, '答え終わる前');
  assert.equal((await x.call('guest.claim', { token: 'f'.repeat(64) })).status, 400);
  assert.equal((await x.call('guest.claim', { token: 'x' })).status, 400);
  const bad = await x.take(false);
  const b = await x.ok('guest.claim', { token: bad.token, passed: true, correct: 5 }) as unknown as { passed: boolean; badge: unknown };
  assert.deepEqual([b.passed, b.badge], [false, null], '画面が送った点数は使わない');
  const late = await x.take();
  x.clock.t += 24 * 3_600_000;
  assert.equal((await x.call('guest.claim', { token: late.token })).status, 400, '24時間を過ぎた');
  await x.guest('guest.start', { track: 'mihon', terms: FREE_START.version });
  assert.equal((await x.db.query<{ n: number }>("select count(*)::int n from cert_attempts where guest_id is not null")).rows[0].n, 1, '期限の過ぎた未登録の受験は、答えごと消える');
  await x.db.close();
});

test('無料の窓口から、有料の検定の問題・正答・受験権は取れない', async () => {
  const x = await withFree();
  for (const track of ['kentei', 'manager']) assert.equal((await x.guest('guest.start', { track, terms: FREE_START.version })).status, 400, track);
  const g = await x.take();
  const seen = [await x.guest('guest.start', { track: 'mihon', terms: FREE_START.version })];
  const s = seen[0].body as { token: string; attempt: string };
  for (let i = 0; i < 5; i += 1) seen.push(await x.guest('guest.question', { token: s.token, attempt: s.attempt, index: i }));
  const text = JSON.stringify([seen, g.result]);
  for (const w of ['"answer"', 'questionId', '"order"', '"見本']) assert.ok(!text.includes(w), w);
  // 有料の受験を、無料の合い言葉で見ることもできない。逆も同じ。
  await x.buy(); const paid = await x.ok('start', { track: 'kentei' });
  for (const a of ['guest.question', 'guest.submit']) assert.equal((await x.guest(a, { token: s.token, attempt: paid.attempt, index: 0 })).status, 400, a);
  assert.equal((await x.call('question', { attempt: s.attempt, index: 0 })).status, 400);
  // 無料で受けても、有料の受験権は付かない。
  await x.ok('start', { track: 'mihon', terms: FREE_START.version }, other);
  assert.equal((await x.call('start', { track: 'kentei' }, other)).status, 400);
  await x.db.close();
});

test('無料と有料の設定を混ぜられない。同じ文の問題を両方に入れられない', async () => {
  const x = await withFree();
  const no = (sql: string, re: RegExp) => assert.rejects(x.db.exec(sql), re);
  await no(`insert into cert_prices (product_id, audience, kind, amount, starts_at) values ('mihon', 'general', 'base', 100, now())`, /価格は付けられません/);
  await no("update cert_products set free = true where id = 'kentei'", /無料にできません/);
  await no(`insert into cert_products (id, kind, track, name, attempts, window_days, parties_id, free) values ('kentei-free', 'exam', 'kentei', 'x', 1, 1, '${uuid(2, 1)}', true)`, /混ぜられません/);
  await no(`insert into cert_questions (id, version, track, field, body, choices, answer) values ('${uuid(7, 90)}', 1, 'mihon', '一', ' 見本 3', '{a,b}', 0)`, /両方に入ります/);
  await no(`insert into cert_questions (id, version, track, field, body, choices, answer) values ('${uuid(7, 91)}', 1, 'kentei', '安全', '無料の見本3', '{a,b}', 0)`, /両方に入ります/);
  assert.equal((await x.call('quote', { product: 'mihon' })).status, 400, '無料の検定は、申込の画面に出ない');
  await x.db.close();
});

test('無料の検定：登録した人は、支払いなしで何度でも受けられる。説明を見ていなければ始めない。作りすぎは止める', async () => {
  const x = await withFree();
  assert.equal((await x.call('start', { track: 'mihon' })).status, 409, '有料の説明の印では始めない');
  for (let i = 0; i < 5; i += 1) { const a = await x.ok('start', { track: 'mihon', terms: FREE_START.version }); await x.answerAll(a.attempt, i === 4); await x.ok('submit', { attempt: a.attempt }); }
  assert.equal((await x.ok('badge', { track: 'mihon' }) as unknown as { passed: boolean }).passed, true);
  assert.match(FREE_START.text(60), /費用はかかりません/); assert.doesNotMatch(FREE_START.text(60), /返金/);
  assert.equal((await x.guest('guest.start', { track: 'mihon', terms: FREE_START.version }, '')).status, 400, 'つなぎ元が分からない');
  await x.db.query("insert into cert_guests (id, token_hash, track, visitor, created_at, expires_at) select gen_random_uuid(), md5(n::text) || md5('a' || n), 'mihon', $1, to_timestamp($2::float8 / 1000), to_timestamp($2::float8 / 1000) + interval '1 day' from generate_series(1, 200) n", ['a'.repeat(64), x.clock.t]);
  assert.equal((await x.guest('guest.start', { track: 'mihon', terms: FREE_START.version })).status, 409);
  assert.equal((await x.guest('guest.start', { track: 'mihon', terms: FREE_START.version }, 'b'.repeat(64))).status, 200, '別のつなぎ元は始められる');
  await x.db.close();
});

test('元に戻すSQLを当てると、検定の表も関数も残らず、ほかの表はそのまま', async () => {
  const x = await setup();
  await x.db.exec("create schema vault; create table vault.secrets (name text); insert into vault.secrets values ('cert_hash_key'), ('other'); create table public.profiles (id int); insert into public.profiles values (1)");
  await x.db.exec(readFileSync('docs/drafts/certification-rollback.sql', 'utf8'));
  assert.deepEqual((await x.db.query("select proname as n from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and proname like 'cert%' union all select tablename from pg_tables where schemaname = 'public' and (tablename like 'cert%' or tablename in ('customers', 'payment_accounts', 'payment_customers'))")).rows, []);
  assert.deepEqual([await x.count('profiles'), (await x.db.query('select name from vault.secrets')).rows], [1, [{ name: 'other' }]]);
  await x.db.close();
});

test('元に戻すSQLは、cert_ で始まるものと、注文のために足した3つの表だけを消す', () => {
  const sql = readFileSync('docs/drafts/certification-rollback.sql', 'utf8').replace(/--.*$/gm, '');
  for (const line of sql.split('\n').filter((l) => /\b(drop|delete)\b/.test(l))) assert.match(line, /cert_|jobname = 'cert-daily'|r\.tablename|exists public\.(payment_customers|payment_accounts|customers|customers_keep\(\)|payment_accounts_keep\(\));/, line);
  assert.match(sql, /tablename like 'cert\\_%'/);
});

test('JSONの値は、文字のまま渡してDBの側で直す（二重に変換されるのを防ぐ）', () => {
  const sql = readFileSync('supabase/functions/_shared/certificationSql.ts', 'utf8').split('*/').slice(1).join('');
  assert.doesNotMatch(sql, /\$\d+::jsonb/);
});

test('試験と本番：設定・鍵・知らせの3つがそろわなければ動かない', () => {
  const site = 'https://example.test';
  assert.deepEqual(readSetup({ mode: 'live', payments: 'stripe_live', site }), { payments: 'stripe_live', site, live: true });
  assert.equal(readSetup({ mode: 'test', payments: 'stripe_test', site })!.live, false);
  for (const r of [undefined, { mode: 'off', payments: 'stripe_live', site }, { mode: 'live', payments: 'stripe_test', site }, { mode: 'live', payments: 'stand_in', site }, { mode: 'test', payments: 'stripe_live', site }, { mode: 'x', payments: 'stand_in', site }]) assert.equal(readSetup(r), null, JSON.stringify(r));
  assert.throws(() => stripeProvider('sk_test_abc', site, 60, fetch, true));
  assert.doesNotThrow(() => stripeProvider('rk_live_abc', site, 60, fetch, true));
  const e = (livemode: boolean) => ({ id: 'evt', type: 'checkout.session.completed', created: 100, livemode, data: { object: { metadata: { order_id: uuid(9, 1) }, payment_intent: 'pi', currency: 'jpy', payment_status: 'paid', amount_total: 5500 } } });
  assert.equal(toPaymentEvent(e(false), ACC1, true), null);
  assert.equal(toPaymentEvent(e(true), ACC1, true)!.type, 'paid');
});

/* ───────── 注文ごとの決済口座と、YOGA AI の顧客番号（2026-12-28） ───────── */
type X = Awaited<ReturnType<typeof setup>>;
type Found = { id: string; customer: string; seller: string; payee: string; certifier: string; amount: number; listPrice: number; currency: string; account: { label: string; ref: string; holder: string }; paymentRef: string; status: string; paidAt: number; canceledAt: number | null; refundedAt: number | null; events: { type: string; outcome: string }[] };
const find = async (x: X, text: string) => (await x.ok('staff.find', { text }, staff)).orders as unknown as Found[];
/** 試験だけの設定：呼吸検定に合格していなくても、2つ目の商品を買えるようにする。 */
const openSecond = (x: X) => x.db.exec(`insert into cert_policies (track, version, status, minutes, blueprint, pass_rate, safety_field, safety_min, critical_count, needs_review, retake_after_hours, approved_by, approved_at)
  select 'manager', 'm1', status, minutes, blueprint, pass_rate, safety_field, safety_min, critical_count, false, 24, approved_by, approved_at from cert_policies where track = 'kentei'; update cert_qualifications set requires = '{}' where track = 'manager'`);
const buyManager = async (x: X, who = me) => { const { order } = await x.ok('order', { product: 'manager', shownAmount: 33000 }, who); await handleWebhook(x.deps, x.event(order, 'paid', { amount: 33000 })); return order as string; };

test('同じ顧客が、別の販売者から、別の口座で買える。顧客番号は1つのまま。決済会社の顧客番号は口座ごと', async () => {
  const x = await setup(); await openSecond(x);
  await swap(x, FULL, ['manager']);
  const { order: a } = await x.ok('order', { product: 'kentei', shownAmount: 5500 });
  await handleWebhook(x.deps, x.event(a, 'paid', { customerRef: 'cus_AAA' }));
  const { order: b } = await x.ok('order', { product: 'manager', shownAmount: 33000 });
  await handleWebhook(x.deps, x.event(b, 'paid', { amount: 33000, customerRef: 'cus_BBB' }));
  const [[p], [q]] = [await find(x, a), await find(x, b)];
  assert.equal(p.customer, q.customer);
  assert.deepEqual([p, q].map((o) => [o.seller, o.payee, o.certifier, o.account.ref, o.account.holder, o.amount, o.listPrice, o.currency]), [['販売', '受領', '認定', 'acct_FEDERATION', '契約', 5500, 5500, 'jpy'], ['見本の会社', '見本の会社', '認定', 'acct_COMPANY', '見本の会社', 33000, 33000, 'jpy']]);
  assert.deepEqual((await x.db.query('select account_id, ref, customer_id from payment_customers order by ref')).rows, [{ account_id: ACC1, ref: 'cus_AAA', customer_id: p.customer }, { account_id: ACC2, ref: 'cus_BBB', customer_id: p.customer }]);
  assert.ok(![ME, 'cus_AAA'].includes(p.customer), 'ログインや決済会社の番号は使わない');
  await x.db.close();
});

test('販売者と口座を替えても、前の注文は当時のまま。前の注文は前の口座から返金し、販売を止めた口座でも最後まで記録する', async () => {
  const x = await setup(); await openSecond(x);
  const old = await x.buy();
  await swap(x, FULL);
  await x.db.query('update payment_accounts set stopped_at = now() where id = $1', [ACC1]);
  const fresh = await buyManager(x);
  assert.deepEqual([(await find(x, old))[0].account.label, (await find(x, fresh))[0].account.label], ['1つ目の口座', '2つ目の口座']);
  await x.ok('staff.refund', { order: fresh, reason: '試験' }, staff);
  await x.ok('cancel', { order: old });
  assert.deepEqual([x.refunds, x.refs, x.from], [[fresh, old], [`pi_${fresh}`, `pi_${old}`], ['acct_COMPANY', 'acct_FEDERATION']]);
  x.clock.t += DAY;
  await handleWebhook(x.deps, x.event(old, 'refunded'));
  const [o] = await find(x, `pi_${old}`);
  assert.deepEqual([o.id, o.status, o.seller, o.paidAt, o.canceledAt, o.refundedAt, o.events.map((e) => [e.type, e.outcome])], [old, 'refunded', '販売', T0, T0, T0 + DAY, [['paid', 'granted'], ['refunded', 'updated']]]);
  // 記録そのものを書き換えることも、できない。
  for (const set of [`account_id = '${ACC2}'`, "provider = 'stripe'", "currency = 'usd'", 'customer_id = gen_random_uuid()']) await assert.rejects(x.db.query(`update cert_orders set ${set} where id = $1`, [old]), /契約内容は、書き換えられません/, set);
  for (const sql of ["update payment_accounts set ref = 'acct_X'", "update payment_accounts set key_slot = 'Z'", 'delete from payment_accounts', 'update cert_payment_events set amount = 1', 'delete from cert_payment_events']) await assert.rejects(x.db.query(sql), /書き換えも削除もできません/, sql);
  await x.db.close();
});

test('口座だけを替えても、新しい注文から替わる。支払い待ちの前の注文は使い回さない。両方を払っても受験権は1つで、余分は受け取った口座から返す', async () => {
  const x = await setup();
  await x.db.query("insert into payment_accounts (id, provider, mode, ref, holder, label, key_slot) values ($1, 'stand_in', 'test', 'acct_THIRD', '契約', '3つ目の口座', 'C')", [uuid(6, 3)]);
  const { order: a } = await x.ok('order', { product: 'kentei', shownAmount: 5500 });
  await swap(x, { account_id: uuid(6, 3) });
  const { order: b } = await x.ok('order', { product: 'kentei', shownAmount: 5500 });
  assert.notEqual(a, b);
  await handleWebhook(x.deps, x.event(b));
  await handleWebhook(x.deps, x.event(a));
  assert.equal(await x.count('cert_entitlements'), 1);
  await x.ok('staff.refundDuplicate', { order: a }, staff);
  assert.deepEqual([x.refunds, x.from], [[a], ['acct_FEDERATION']]);
  await x.db.close();
});

test('別の口座からの知らせでは、注文も受験権も動かない。知らせの番号は口座と組で見分ける。分からない入金も一覧に出る', async () => {
  const x = await setup();
  const { order } = await x.ok('order', { product: 'kentei', shownAmount: 5500 });
  const wrong = x.event(order, 'paid', { id: 'evt_same', accountId: ACC2, customerRef: 'cus_X' });
  assert.deepEqual((await handleWebhook(x.deps, wrong)).body, { outcome: 'wrong_account' });
  assert.deepEqual((await handleWebhook(x.deps, wrong)).body, { outcome: 'ignored' });
  assert.deepEqual([(await find(x, order))[0].status, await x.count('cert_entitlements'), await x.count('payment_customers')], ['pending', 0, 0]);
  // 同じ番号の知らせが、正しい口座から届いたら、別の知らせとして扱う。2回届いても受験権は1つ。
  const right = x.event(order, 'paid', { id: 'evt_same' });
  const seen = await Promise.all([1, 2, 3].map(() => handleWebhook(x.deps, right)));
  assert.deepEqual(seen.map((r) => (r.body as { outcome: string }).outcome).sort(), ['granted', 'ignored', 'ignored']);
  assert.equal(await x.count('cert_entitlements'), 1);
  // 別の口座の「返金」でも、受験権は止まらない。
  await handleWebhook(x.deps, x.event(order, 'refunded', { accountId: ACC2 }));
  assert.equal((await x.ok('status', { track: 'kentei' })).left, 3);
  assert.deepEqual((await handleWebhook(x.deps, x.event(uuid(9, 999), 'paid'))).body, { outcome: 'unknown_order' });
  const { events } = await x.ok('staff.attention', {}, staff) as unknown as { events: { outcome: string; account: string }[] };
  assert.deepEqual(events.map((e) => [e.outcome, e.account]).sort(), [['unknown_order', '1つ目の口座'], ['wrong_account', '2つ目の口座'], ['wrong_account', '2つ目の口座']]);
  await x.db.close();
});

test('顧客番号：登録を消しても注文とのつながりが残る。登録し直した人を、自動では元の番号に戻さない。置くのは番号と日時だけ', async () => {
  const x = await setup();
  const order = await x.buy();
  const { customer } = (await find(x, order))[0];
  assert.deepEqual((await x.db.query("select column_name as c from information_schema.columns where table_name = 'customers' order by 1")).rows.map((r) => (r as { c: string }).c), ['created_at', 'id', 'user_id'], '氏名・メール・会員番号・健康情報の欄は無い');
  await assert.rejects(x.db.query('update customers set user_id = $1', [OTHER]), /付け替えることはできません/);
  await x.db.query('delete from auth.users where id = $1', [ME]);
  assert.deepEqual((await x.db.query('select user_id from customers where id = $1', [customer])).rows, [{ user_id: null }]);
  const [o] = await find(x, order);
  assert.deepEqual([o.customer, o.account.ref, o.status], [customer, 'acct_FEDERATION', 'paid'], '返金先も分かる');
  await x.ok('staff.refund', { order, reason: '登録を消した人' }, staff);
  await handleWebhook(x.deps, x.event(order, 'refunded'));
  assert.equal((await find(x, order))[0].status, 'refunded');
  const again = await x.buy({ id: STAFF, admin: false, mfa: false });
  assert.notEqual((await find(x, again))[0].customer, customer);
  await assert.rejects(x.db.query('update customers set user_id = $1 where id = $2', [OTHER, customer]), /付け替えることはできません/);
  await x.db.close();
});

test('ほかの人の注文と顧客の情報は見えない。画面の権限では表を読めず、画面へ口座や顧客番号を返さない', async () => {
  const x = await setup();
  const order = await x.buy();
  const { customer } = (await find(x, order))[0];
  assert.deepEqual((await x.ok('orders', {}, other)).orders, []);
  for (const [action, b] of [['cancel', { order }], ['order.legal', { order }]] as const) assert.equal((await x.call(action, b, other)).status, 400, action);
  for (const who of [me, other, { ...staff, mfa: false }]) assert.equal((await x.call('staff.find', { text: order }, who)).status, 403);
  assert.equal((await x.call('staff.find', { text: order }, null)).status, 401);
  for (const text of ["' or 1=1 --", 'abc', '%%%%%%', 5]) assert.equal((await x.call('staff.find', { text }, staff)).status, 400);
  assert.deepEqual(await find(x, 'pi_unknown'), []);
  const mine = JSON.stringify([await x.ok('orders'), await x.ok('quote', { product: 'kentei-retake' }), await x.ok('legal', { product: 'kentei' }, null)]);
  for (const w of [customer, 'acct_', ACC1, '1つ目の口座']) assert.ok(!mine.includes(w), w);
  for (const role of ['anon', 'authenticated']) {
    await x.db.exec(`set role ${role}`);
    for (const t of ['customers', 'payment_accounts', 'payment_customers', 'cert_orders', 'cert_payment_events']) await assert.rejects(x.db.query(`select * from ${t}`), /permission denied/, `${role} ${t}`);
    await x.db.exec('reset role');
  }
  await x.db.close();
});

test('口座の登録：秘密鍵は入れられない。名義が違う口座・販売を止めた口座・決まっていない口座では売らない', async () => {
  const x = await setup();
  const add = (ref: string, provider = 'stripe', slot = 'Z') => x.db.query("insert into payment_accounts (provider, mode, ref, holder, label, key_slot) values ($1, 'test', $2, '契約', 'x', $3)", [provider, ref, slot]);
  for (const ref of ['sk_test_abcdef', 'rk_live_abcdef', 'whsec_abcdef']) { await assert.rejects(add(ref)); await assert.rejects(add(ref, 'stand_in')); }
  await assert.rejects(add('not-an-account'));
  await assert.rejects(add('acct_FEDERATION', 'stand_in'), /duplicate|unique/, '同じ口座は1行だけ');
  await assert.rejects(add('acct_NEW', 'stand_in', ''), /duplicate|unique/, '同じ鍵の置き場所を、2つの口座で使わない');
  await assert.rejects(swap(x, { account_id: ACC2 }), /名義が違います/);
  await assert.rejects(swap(x, { payment_contractor: '新しい会社' }), /名義が違います/, '契約者だけを替えて、口座を替え忘れたとき');
  await x.db.query('update payment_accounts set stopped_at = now() where id = $1', [ACC1]);
  const r = await x.call('order', { product: 'kentei', shownAmount: 5500 });
  assert.deepEqual([r.status, (r.body as { code: string }).code], [400, 'not_open']);
  assert.equal((await x.ok('quote', { product: 'kentei' }) as unknown as { closed: boolean }).closed, true);
  await assert.rejects(swap(x, { seller_phone: '1' }), /販売を止めた決済口座/);
  await swap(x, { account_id: null });
  assert.equal((await x.call('order', { product: 'kentei', shownAmount: 5500 })).status, 400);
  assert.equal(await x.count('cert_orders'), 0);
  await x.db.close();
});

test('鍵は口座ごとに選ぶ。鍵と口座の組が違えば、支払いも返金も始めない', async () => {
  const a = { provider: 'stripe', mode: 'live', slot: '' } as const;
  assert.deepEqual([secretName(a, 'KEY'), secretName({ ...a, slot: 'B' }, 'KEY'), secretName({ ...a, mode: 'test', slot: 'B' }, 'WEBHOOK_SECRET')], ['STRIPE_LIVE_KEY', 'STRIPE_LIVE_KEY_B', 'STRIPE_TEST_WEBHOOK_SECRET_B']);
  const [live, test_, stand] = [readSetup({ mode: 'live', payments: 'stripe_live', site: 'x' })!, readSetup({ mode: 'test', payments: 'stripe_test', site: 'x' })!, readSetup({ mode: 'test', payments: 'stand_in', site: 'x' })!];
  assert.deepEqual([usable(live, a), usable(test_, a), usable(stand, a), usable(test_, { ...a, mode: 'test' }), usable(stand, { ...a, mode: 'test', provider: 'stand_in' })], [true, false, false, true, true]);
  const calls: string[] = [];
  const pay = (own: string) => stripeProvider('sk_test_abc', 'https://example.test', 60, async (url) => { calls.push(url); return url.endsWith('/account') ? Response.json({ id: own }) : Response.json({}); }, false, 'acct_1');
  await assert.rejects(pay('acct_2').refund({ id: 'o', providerRef: 'pi_1' } as never), /組が違います/);
  assert.ok(calls.every((u) => !u.includes('refunds')), '返金は頼んでいない');
  await pay('acct_1').refund({ id: 'o', providerRef: 'pi_1' } as never);
  assert.ok(calls.at(-1)!.endsWith('/refunds'));
  // 知らせがどの口座のものかは、署名で決める。
  const runtime = readFileSync('supabase/functions/_shared/certificationRuntime.ts', 'utf8');
  assert.match(runtime, /hit\.length === 1 \? hit\[0\] : null/);
  assert.doesNotMatch(readFileSync('supabase/functions/certification-webhook/index.ts', 'utf8'), /searchParams|new URL/);
});

/* ───────── 運営の画面：口座の3つの状態、保留と取消し、操作の記録（2026-12-29） ───────── */
const passOnce = async (x: X, who = me) => {
  const order = await x.buy(who);
  const { attempt } = await x.ok('start', { track: 'kentei' }, who);
  const items = (await x.db.query<{ items: { order: number[] }[] }>('select items from cert_attempts where id = $1', [attempt])).rows[0].items;
  for (const [index, i] of items.entries()) await x.ok('answer', { attempt, index, choice: i.order.indexOf(0) }, who);
  await x.ok('submit', { attempt }, who); await x.ok('name', { name: '見本 花子' }, who);
  return { order, attempt: attempt as string, cert: await x.ok('certificate', { attempt }, who) as unknown as { number: string; code: string } };
};
const logs = async (x: X) => (await x.db.query<{ action: string; reason: string; by_id: string; before: Record<string, Record<string, unknown>>; after: Record<string, Record<string, unknown>> }>('select * from cert_staff_log order by id')).rows;

test('口座の3つの状態：販売を止めた口座は返金できる。解約した口座は、注文は特定できるが返金は頼まない。返金が残る間は解約ずみにできない', async () => {
  const x = await setup();
  const [a, b] = [await x.buy(), await x.buy(other)];
  const end = () => x.db.query('update payment_accounts set ended_at = now() where id = $1', [ACC1]);
  await assert.rejects(end(), /payment_accounts_ended|解約しないでください/, '販売中のまま解約ずみにはできない');
  await x.db.query('update payment_accounts set stopped_at = now() where id = $1', [ACC1]);
  await assert.rejects(end(), /解約しないでください/, 'まだ受験できる注文がある');
  await x.ok('staff.refund', { order: a, reason: '販売を止めたあとの返金' }, staff);
  assert.deepEqual([x.refunds, x.from], [[a], ['acct_FEDERATION']], '② 販売を止めただけなら、前の口座から返せる');
  await assert.rejects(end(), /解約しないでください/, '返金の知らせを待っている');
  await handleWebhook(x.deps, x.event(a, 'refunded'));
  await x.db.query("update cert_entitlements set expires_at = now() - interval '1 day'");
  await end();
  const [found] = await find(x, b) as unknown as { account: { ref: string; stopped: boolean; ended: boolean } }[];
  assert.deepEqual([found.account.ref, found.account.stopped, found.account.ended], ['acct_FEDERATION', true, true], '③ どの口座の注文かは分かる');
  const r = await x.call('staff.refund', { order: b, reason: '解約のあと' }, staff);
  assert.deepEqual([r.status, (r.body as { code: string }).code, x.refunds.length], [400, 'account_ended', 1]);
  assert.equal((await x.call('cancel', { order: b }, other)).status, 400);
  assert.deepEqual([(await x.db.query<{ n: number }>('select count(*)::int n from cert_entitlements where order_id = $1 and revoked_at is null', [b])).rows[0].n, (await logs(x)).length], [1, 1], '断ったときは、受験も記録も変えない');
  await assert.rejects(x.db.query('update payment_accounts set ended_at = null'), /元に戻せません/);
  await x.db.close();
});

test('結果の保留：合否・合格証・番号の照会・申込みを止め、やめると元どおり。得点は変えない。だれが・いつ・なぜ・前と後が残る', async () => {
  const x = await setup();
  const { order, attempt, cert } = await passOnce(x);
  const result = async () => (await x.db.query<{ result: unknown }>('select result from cert_attempts where id = $1', [attempt])).rows[0].result;
  const was = await result();
  for (const who of [me, { ...staff, mfa: false }]) for (const action of ['staff.hold', 'staff.cancelPass']) assert.equal((await x.call(action, { attempt, on: true, reason: 'x' }, who)).status, 403);
  assert.equal((await x.call('staff.hold', { attempt, on: true, reason: ' ' }, staff)).status, 400, '理由が無い');
  assert.equal((await x.call('staff.cancelPass', { attempt, on: true, reason: 'x' }, staff)).status, 400, '保留にせずに、いきなり取り消せない');
  await x.ok('staff.hold', { attempt, on: true, reason: '架空の確認' }, staff);
  await x.ok('staff.hold', { attempt, on: true, reason: '2回押した' }, staff);
  for (const [action, b] of [['submit', { attempt }], ['certificate', { attempt }], ['start', { track: 'kentei' }], ['order', { product: 'kentei', shownAmount: 5500 }], ['recover', { number: cert.number, code: cert.code }]] as const) {
    const r = await x.call(action, b); assert.deepEqual([r.status, (r.body as { code: string }).code], [400, 'checking'], action);
  }
  const s = await x.ok('status', { track: 'kentei' });
  assert.deepEqual([s.passed, s.checking], [null, 'held']);
  assert.equal((await x.ok('verify', { number: cert.number }, null)).status, 'held');
  x.clock.t += 5000;
  await x.ok('staff.hold', { attempt, on: false, reason: '問題なし' }, staff);
  assert.equal((await x.ok('verify', { number: cert.number }, null)).status, 'valid');
  assert.equal((await x.ok('certificate', { attempt })).number, cert.number);
  assert.deepEqual(await result(), was);
  const l = await logs(x);
  assert.deepEqual(l.map((r) => [r.action, r.reason, r.by_id, r.before.attempt.heldAt, r.after.attempt.heldAt, r.after.credential.heldAt]), [['hold', '架空の確認', STAFF, null, T0, T0], ['release', '問題なし', STAFF, T0, null, null]]);
  assert.equal(((await x.ok('staff.attempts', { order }, staff)).logs as unknown[]).length, 2);
  assert.ok(!JSON.stringify(l).includes('花子'), '氏名は記録に入れない');
  await assert.rejects(x.db.query("update cert_staff_log set reason = 'x'"), /書き換えも削除もできません/);
  await x.db.close();
});

test('合格の取消し：保留のあとだけ。照会は取消しになり、次の資格にも進めない。戻すと保留に戻る。登録を消した人は、番号で扱える', async () => {
  const x = await setup(); await openManager(x);
  const { attempt, cert } = await passOnce(x);
  await x.ok('staff.hold', { attempt, on: true, reason: '確認' }, staff);
  assert.equal((await x.call('order', { product: 'manager', shownAmount: 33000 })).status, 400, '保留中は、合格を条件にした申込みもできない');
  await x.ok('staff.cancelPass', { attempt, on: true, reason: '本人の説明のあと' }, staff);
  assert.equal((await x.ok('verify', { number: cert.number }, null)).status, 'revoked');
  assert.equal((await x.call('staff.hold', { attempt, on: false, reason: 'x' }, staff)).status, 400);
  assert.equal((await x.call('start', { track: 'kentei' })).status, 400, '取り消したあとの受け直しは、決まるまで止めておく');
  assert.equal(x.refunds.length, 0, '取消しと返金は別');
  await x.ok('staff.cancelPass', { attempt, on: false, reason: '取り違え' }, staff);
  assert.equal((await x.ok('verify', { number: cert.number }, null)).status, 'held');
  // 保留のまま登録を消しても、有効には戻らない。
  await x.db.query('delete from auth.users where id = $1', [ME]);
  assert.equal((await x.ok('verify', { number: cert.number }, null)).status, 'held');
  await x.ok('staff.cancelPass', { number: cert.number, on: true, reason: '番号で取消し' }, staff);
  assert.equal((await x.ok('verify', { number: cert.number }, null)).status, 'revoked');
  assert.deepEqual((await logs(x)).map((r) => r.action), ['hold', 'cancelPass', 'restorePass', 'cancelPass']);
  assert.equal((await x.call('staff.hold', { number: 'BK-ZZZZZ-ZZZZZ', on: true, reason: 'x' }, staff)).status, 400);
  await x.db.close();
});

test('不合格の受験は保留にできるが、合格の取消しはできない。途中と無効の受験は保留にできない', async () => {
  const x = await setup(); await x.buy();
  const a = await x.ok('start', { track: 'kentei' });
  assert.equal((await x.call('staff.hold', { attempt: a.attempt, on: true, reason: 'x' }, staff)).status, 400);
  await x.answerAll(a.attempt, false); await x.ok('submit', { attempt: a.attempt });
  await x.ok('staff.hold', { attempt: a.attempt, on: true, reason: 'x' }, staff);
  assert.equal((await x.call('staff.cancelPass', { attempt: a.attempt, on: true, reason: 'x' }, staff)).status, 400);
  await x.ok('staff.hold', { attempt: a.attempt, on: false, reason: 'x' }, staff);
  await x.ok('staff.void', { attempt: a.attempt, reason: '障害' }, staff);
  assert.equal((await x.call('staff.hold', { attempt: a.attempt, on: true, reason: 'x' }, staff)).status, 400);
  const v = (await logs(x)).at(-1)!;
  assert.deepEqual([v.before.attempt.voided, v.after.attempt.voided, v.after.right.until], [false, true, expiryOf(T0, 90, 'day_end')]);
  await x.db.close();
});

test('合格証の発行と保留が同時に届いても、有効な合格証が保留をすり抜けない', async () => {
  for (let i = 0; i < 4; i += 1) {
    const x = await setup(); await x.buy(); await x.ok('name', { name: '見本 花子' });
    const { attempt } = await x.ok('start', { track: 'kentei' }); await x.answerAll(attempt); await x.ok('submit', { attempt });
    const both = [() => x.call('certificate', { attempt }), () => x.call('staff.hold', { attempt, on: true, reason: '確認' }, staff)];
    await Promise.all((i % 2 ? both.reverse() : both).map((f) => f()));
    assert.deepEqual((await x.db.query('select number from cert_credentials where held_at is null')).rows, []);
    await x.db.close();
  }
});

test('返金の操作：前と後が残る。返金中の一覧に出て、済むと消える。返金の失敗は、要確認に出る', async () => {
  const x = await setup();
  const order = await x.buy();
  const list = async () => await x.ok('staff.attention', {}, staff) as unknown as { orders: { attention: string }[]; refunding: { id: string }[] };
  await x.ok('staff.refund', { order, reason: '本人の申し出' }, staff);
  assert.deepEqual((await list()).refunding.map((o) => o.id), [order]);
  const [l] = await logs(x);
  assert.deepEqual([l.before.order.refundAskedAt, l.after.order.refundAskedAt, l.before.right.stoppedAt, l.after.right.stoppedAt], [null, T0, null, T0]);
  await handleWebhook(x.deps, x.event(order, 'refunded'));
  assert.deepEqual([(await list()).refunding, (await list()).orders], [[], []]);
  await handleWebhook(x.deps, x.event(order, 'refund_failed'));
  assert.deepEqual((await list()).orders.map((o) => o.attention), ['refund_failed']);
  const e = { id: 'evt', type: 'refund.failed', created: 100, livemode: false, data: { object: { metadata: { order_id: order }, payment_intent: 'pi_1', currency: 'jpy', amount: 5500 } } };
  assert.equal(toPaymentEvent(e, ACC1)!.type, 'refund_failed');
  await x.db.close();
});

test('二重の分を返したあとでも、本人は残った申込みを取り消せる。返金中のまま残らない', async () => {
  const x = await setup();
  const order = await x.buy();
  await handleWebhook(x.deps, x.event(order, 'paid', { ref: 'pi_second' }));
  await x.ok('staff.refundDuplicate', { order }, staff);
  await handleWebhook(x.deps, x.event(order, 'refunded', { ref: 'pi_second' }));
  const [o] = (await x.ok('orders')).orders as unknown as { refunding: boolean; canCancel: boolean }[];
  assert.deepEqual([o.refunding, o.canCancel], [false, true]);
  await x.ok('cancel', { order });
  assert.deepEqual(x.refs, ['pi_second', `pi_${order}`], 'もとの支払いも、きちんと返る');
  await x.db.close();
});

test('会員の確認：割引の条件の月数に届かなければ一般価格。確認の記録に、会員番号も本人の番号も残さない', async () => {
  const x = await setup();
  await x.db.query("insert into cert_member_rules (track, starts_at, min_paid_months) values ('kentei', '2021-01-01', 3)");
  await x.ok('member.ask', { memberNo: 'ZY-777' });
  assert.equal((await x.ok('staff.members', {}, staff)).months, 3);
  await x.ok('staff.member', { candidate: ME, ok: true, paidMonths: 2, days: 31 }, staff);
  assert.equal((await x.ok('quote', { product: 'kentei' })).amount, 5500);
  await x.ok('member.ask', { memberNo: 'ZY-777' });
  await x.ok('staff.member', { candidate: ME, ok: true, paidMonths: 3, days: 31, reason: '名簿と本人の返事で確認' }, staff);
  assert.equal((await x.ok('quote', { product: 'kentei' })).amount, 3300);
  const l = await logs(x);
  assert.deepEqual(l.map((r) => [r.action, r.before.paidMonths, r.after.paidMonths]), [['member', 0, 2], ['member', 2, 3]] as never);
  assert.ok(!/ZY-777/.test(JSON.stringify(l)) && !JSON.stringify(l).includes(ME));
  await x.db.close();
});

/* ───────── 決済会社の記録との照合（2026-12-29） ───────── */
type Item = { kind: string; ref: string; order: string | null; detail: Record<string, unknown>; account: string };
const check = async (x: X) => { x.clock.t += 60_000; await x.ok('staff.reconcile', {}, staff); return (await x.ok('staff.findings', {}, staff)).findings as unknown as Item[]; };
const paid = (order: string, over: object = {}) => ({ ref: `pi_${order}`, orderId: order, amount: 5500, refunded: 0, currency: 'jpy', at: T0, ...over });
const HOUR2 = 2 * 3_600_000;

test('照合：食い違いが無ければ何も出ない。届かなかった入金と返金の知らせを見つけ、届き直すと消える。注文もお金も動かさない', async () => {
  const x = await setup();
  const a = await x.buy();
  const { order: lost } = await x.ok('order', { product: 'kentei', shownAmount: 5500 }, other);
  x.clock.t += HOUR2;
  x.book.of[ACC1] = { payments: [paid(a)], disputes: [] };
  assert.deepEqual(await check(x), []);
  // 支払われたのに、知らせが届いていない。
  x.book.of[ACC1].payments.push(paid(lost));
  const [f] = await check(x);
  assert.deepEqual([f.kind, f.ref, f.order, f.detail], ['payment_not_recorded', `pi_${lost}`, lost, { theirs: 5500 }]);
  assert.deepEqual([(await find(x, lost))[0].status, await x.count('cert_entitlements'), x.refunds.length], ['pending', 1, 0], '見つけるだけ');
  assert.equal((await check(x)).length, 1, '毎日見つけても1行');
  await handleWebhook(x.deps, x.event(lost));
  assert.deepEqual(await check(x), []);
  // 決済会社の画面で返金したのに、記録が無い。
  x.book.of[ACC1].payments[0].refunded = 5500;
  assert.deepEqual((await check(x)).map((y) => [y.kind, y.detail]), [['refund_not_recorded', { theirs: 5500, ours: 0 }]]);
  await handleWebhook(x.deps, x.event(a, 'refunded'));
  assert.deepEqual(await check(x), []);
  await x.db.close();
});

test('照合：金額違い、二重の入金、別の口座の入金、分からない入金、消えた入金、進まない返金、受験権の付け忘れ、不審請求を見つける', async () => {
  const x = await setup();
  const [a, b] = [await x.buy(), await x.buy(other)];
  const { order: c } = await x.ok('order', { product: 'kentei', shownAmount: 5500 }, { id: STAFF, admin: false, mfa: false });
  await x.ok('staff.refund', { order: b, reason: '返金' }, staff);
  x.clock.t += DAY + HOUR2;
  const kinds = async (one: Ledger, two: Ledger = { payments: [], disputes: [] }) => { x.book.of = { [ACC1]: one, [ACC2]: two }; return (await check(x)).map((f) => `${f.kind} ${f.ref}`).sort(); };
  assert.deepEqual(await kinds({ payments: [paid(a), paid(b)], disputes: [] }), [`refund_stuck pi_${b}`]);
  await handleWebhook(x.deps, x.event(b, 'refunded'));
  assert.deepEqual(await kinds({ payments: [paid(a, { amount: 3300 }), paid(b)], disputes: [] }), [`amount_differs pi_${a}`, `refund_missing pi_${b}`]);
  const good = [paid(a), paid(b, { refunded: 5500 })];
  assert.deepEqual(await kinds({ payments: [...good, paid(a, { ref: 'pi_two' }), paid(uuid(9, 999), { ref: 'pi_lost' }), { ...paid('x', { ref: 'pi_goods' }), orderId: null }], disputes: [] }, { payments: [paid(c, { ref: 'pi_wrong' })], disputes: [] }), ['second_payment pi_two', 'unknown_payment pi_lost', 'wrong_account pi_wrong']);
  assert.deepEqual((await x.db.query('select others from cert_reconcile_runs order by id desc limit 2')).rows.map((r) => (r as { others: number }).others).sort(), [0, 1], '印の無い入金は、ほかの商品として数だけ残す');
  assert.deepEqual(await kinds({ payments: good.slice(1), disputes: [] }), [`payment_missing pi_${a}`]);
  await x.db.query('update cert_entitlements set order_id = null where order_id = $1', [a]);
  assert.deepEqual(await kinds({ payments: good, disputes: [{ ref: `pi_${a}`, status: 'needs_response' }] }), [`disputed pi_${a}`, `no_right ${a}`]);
  // 不審請求は、期間から外れても、人が確認を終えるまで残る。
  assert.deepEqual(await kinds({ payments: good, disputes: [] }), [`disputed pi_${a}`, `no_right ${a}`]);
  assert.equal((await x.call('staff.finding', { account: ACC1, kind: 'disputed', ref: `pi_${a}` }, staff)).status, 400, '理由が無い');
  await x.ok('staff.finding', { account: ACC1, kind: 'disputed', ref: `pi_${a}`, reason: 'Stripeの画面で回答した' }, staff);
  assert.deepEqual(await kinds({ payments: good, disputes: [{ ref: `pi_${a}`, status: 'needs_response' }] }), [`no_right ${a}`], '同じ中身なら、もう出さない');
  assert.deepEqual(await kinds({ payments: good, disputes: [{ ref: `pi_${a}`, status: 'lost' }] }), [`disputed pi_${a}`, `no_right ${a}`], '状態が変わったら、もう一度出す');
  const l = (await logs(x)).at(-1)!;
  assert.deepEqual([l.action, l.reason, l.by_id, l.before.finding.resolved, l.after.finding.resolved], ['finding', 'Stripeの画面で回答した', STAFF, false, true]);
  await x.db.query('update payment_accounts set stopped_at = now() where id = $1', [ACC1]);
  await x.db.query("update cert_entitlements set revoked_at = now() where revoked_at is null");
  await assert.rejects(x.db.query('update payment_accounts set ended_at = now() where id = $1', [ACC1]), /確認の終わっていない食い違い/);
  await x.db.close();
});

test('照合：決済会社に届かない日は「失敗」と残し、前の指摘を消さない。期間より前の未解決も見続ける。登録を消した人を間違いと数えない', async () => {
  const x = await setup();
  const a = await x.buy();
  x.clock.t += HOUR2;
  x.book.of[ACC1] = { payments: [paid(a, { amount: 1 })], disputes: [] };
  assert.equal((await check(x)).length, 1);
  x.book.down = true;
  assert.equal((await check(x)).length, 1);
  const { runs } = await x.ok('staff.findings', {}, staff) as unknown as { runs: { account: string; ok: boolean; at: number; okAt: number }[] };
  assert.deepEqual([runs[0].ok, runs[0].okAt], [false, T0 + HOUR2 + 60_000]);
  x.book.down = false;
  x.clock.t += 60 * DAY;
  const asked: string[][] = [];
  const deps: Deps = { ...x.deps, ledger: async (acc, q) => { asked.push(q.refs); return acc.id === ACC1 ? { payments: q.refs.includes(`pi_${a}`) ? [paid(a, { amount: 1 })] : [], disputes: [] } : { payments: [], disputes: [] }; } };
  await reconcileAll(deps, null);
  assert.deepEqual(asked[0], [`pi_${a}`]);
  assert.equal(((await x.ok('staff.findings', {}, staff)).findings as unknown[]).length, 1);
  assert.deepEqual((await x.db.query('select by_id from cert_reconcile_runs order by id desc limit 1')).rows, [{ by_id: null }]);
  await x.db.query('delete from auth.users where id = $1', [ME]);
  x.book.of[ACC1] = { payments: [paid(a)], disputes: [] };
  assert.deepEqual(await check(x), []);
  for (const who of [me, { ...staff, mfa: false }]) for (const action of ['staff.reconcile', 'staff.findings', 'staff.finding']) assert.equal((await x.call(action, {}, who)).status, 403);
  await assert.rejects(x.db.query('delete from cert_reconcile_runs'), /書き換えも削除もできません/);
  await x.db.close();
});

test('照合：Stripeの記録の読み方。続きのページまで読み、失敗した支払い・本番と試験の混ざり・別の口座の鍵を除く。読むだけで、何も送らない', async () => {
  const id = uuid(9, 1);
  const charge = (n: number, over: object = {}) => ({ id: `ch_${n}`, payment_intent: `pi_${n}`, amount: 5500, amount_refunded: 0, currency: 'jpy', status: 'succeeded', captured: true, created: 1000 + n, livemode: false, metadata: { order_id: id }, billing_details: { email: 'x@example.test' }, ...over });
  const urls: URL[] = [];
  const fake = (over: Record<string, unknown> = {}) => async (u: string, init: RequestInit) => {
    assert.equal(init.method, 'GET');
    const url = new URL(u); urls.push(url);
    if (url.pathname.endsWith('/account')) return Response.json({ id: 'acct_1', ...over });
    if (url.pathname.endsWith('/disputes')) return Response.json({ data: [{ id: 'dp_1', payment_intent: 'pi_9', status: 'needs_response' }], has_more: false });
    const pi = url.searchParams.get('payment_intent');
    if (pi) return Response.json({ data: [charge(Number(pi.slice(3)))], has_more: false });
    return url.searchParams.get('starting_after') === 'ch_2' ? Response.json({ data: [charge(3, { status: 'failed' }), charge(4, { livemode: true }), charge(5, { metadata: {} })], has_more: false }) : Response.json({ data: [charge(1), charge(2, { amount_refunded: 5500 })], has_more: true });
  };
  const q = { from: 5_000_000, to: 9_000_000, refs: ['pi_8', 'pi_1'] };
  const l = await stripeLedger('sk_test_abc', false, 'acct_1', q, fake());
  assert.deepEqual(l.payments.map((p) => [p.ref, p.orderId, p.refunded]), [['pi_1', id, 0], ['pi_2', id, 5500], ['pi_5', null, 0], ['pi_8', id, 0], ['pi_9', id, 0]]);
  assert.ok(!JSON.stringify(l).includes('example.test'), 'メールは持ち帰らない');
  assert.deepEqual([urls[1].searchParams.get('created[gte]'), urls[1].searchParams.get('created[lt]')], ['5000', '9000']);
  await assert.rejects(stripeLedger('sk_test_abc', false, 'acct_2', q, fake()), /組が違います/);
  await assert.rejects(stripeLedger('sk_live_abc', false, 'acct_1', q, fake()));
  await assert.rejects(stripeLedger('sk_test_abc', false, 'acct_1', q, async () => new Response('', { status: 500 })));
  // 毎日の予定は、合い言葉を付けて呼ぶ。合い言葉そのものは、SQLにも記録にも書かない。
  assert.match(readFileSync('docs/drafts/certification-daily.sql', 'utf8'), /decrypted_secret from vault\.decrypted_secrets where name = 'cert_daily_key'/);
});

/* ───────── 料金・期限・割引・返金の、試験用の仮設定（2026-12-29） ───────── */
const right = async (x: X, order: string) => (await x.db.query<{ until: number; stopped: boolean }>('select (extract(epoch from expires_at) * 1000)::float8 as until, revoked_at is not null as stopped from cert_entitlements where order_id = $1', [order])).rows[0];
const code = async (x: X, action: string, b: Record<string, unknown> = {}, who: Caller | null = me) => { const r = await x.call(action, b, who); return [r.status, (r.body as { code?: string }).code]; };
const fail3 = async (x: X, who = me, times = 3) => { for (let i = 0; i < times; i += 1) { const { attempt } = await x.ok('start', { track: 'kentei' }, who); await x.answerAll(attempt, false); await x.ok('submit', { attempt }, who); x.clock.t += DAY; } };
const JST = (s: string) => Date.parse(`${s}+09:00`);

test('期限：支払った日の翌日を1日目として、90日目の23時59分まで。支払った日の時刻によらない。画面・確認画面・規約・サーバーが同じ', async () => {
  for (const paid of ['2027-01-26T00:00:00', '2027-01-26T12:00:00', '2027-01-26T23:59:59']) assert.equal(expiryOf(JST(paid), 90, 'day_end'), JST('2027-04-27T00:00:00'), paid);
  const x = await setup();
  x.clock.t = JST('2027-01-26T23:30:00');
  const q = await x.ok('quote', { product: 'kentei' }) as unknown as { final: [string, string][] };
  const order = await x.buy();
  assert.equal((await right(x, order)).until, JST('2027-04-27T00:00:00'));
  assert.match(q.final.find(([k]) => k === '受験期限')![1], /翌日を1日目として90日目の23時59分.*2027年4月26日 23時59分.*最大3回を使い切れないことがあります/);
  const { docs, facts } = await x.ok('legal', { product: 'kentei' }, null) as unknown as { docs: { id: string }[]; facts: { days: number; dayEnd: boolean; memberOnce: boolean } };
  assert.deepEqual([facts.days, facts.dayEnd, facts.memberOnce], [90, true, false]);
  const text = JSON.stringify(docs);
  assert.equal(text.split('決済が完了した日の翌日を1日目として90日目の23時59分（日本時間）まで').length - 1, 2, '規約と特商法表示');
  assert.match(text, /前回の試験の開始から24時間が過ぎ、不合格が確定した後/);
  for (const old of ['受験権付与の', '不合格確定から24時間', '1人1回に限り', 'いつでも手続き']) assert.ok(!text.includes(old) && !JSON.stringify(q.final).includes(old), old);
  // 期限の1分前に始めた試験は、期限を過ぎても制限時間まで受けられる。
  x.clock.t = JST('2027-04-26T23:59:00');
  const { attempt } = await x.ok('start', { track: 'kentei' });
  x.clock.t += 30 * 60_000;
  await x.ok('answer', { attempt, index: 0, choice: 0 });
  assert.equal((await x.ok('submit', { attempt })).passed, false);
  assert.deepEqual(await code(x, 'start', { track: 'kentei' }), [400, 'no_entitlement']);
  await x.db.close();
});

test('再受験：前の試験の開始から24時間。早く提出しても、開始から数える。次に受けられる時刻を画面へ返す', async () => {
  const x = await setup(); await x.buy();
  const { attempt } = await x.ok('start', { track: 'kentei' });
  x.clock.t += 600_000; await x.answerAll(attempt, false); await x.ok('submit', { attempt });
  assert.equal((await x.ok('status', { track: 'kentei' })).again, T0 + DAY);
  x.clock.t = T0 + DAY - 1; assert.deepEqual(await code(x, 'start', { track: 'kentei' }), [409, 'too_soon']);
  x.clock.t = T0 + DAY; assert.equal((await x.ok('status', { track: 'kentei' })).again, null);
  await x.ok('start', { track: 'kentei' });
  await x.db.close();
});

test('正会員価格：3回落ちて買い直すときも使える。別の検定の優待を減らさない。別の人は同じ番号を使えない。資格が切れたら一般価格', async () => {
  const x = await setup(); await openManager(x);
  await x.db.exec("insert into cert_member_rules (track, starts_at, min_paid_months) values ('kentei', '2021-01-01', 3), ('manager', '2021-01-01', 3); insert into cert_prices (id, product_id, audience, kind, amount, starts_at, status, approved_by, approved_at) values ('" + uuid(3, 9) + "', 'manager', 'member', 'base', 27500, '2020-01-01', 'approved', '" + STAFF + "', now())");
  const confirm = async (who: Caller, no = 'ZY-9') => { await x.ok('member.ask', { memberNo: no }, who); return x.call('staff.member', { candidate: who.id, ok: true, paidMonths: 6, days: 31 }, staff); };
  await confirm(me);
  const first = await x.buy(me, 3300);
  assert.deepEqual(await code(x, 'order', { product: 'kentei', shownAmount: 3300 }), [400, 'has_attempts'], '受けられる回数が残る間は、重ねて買えない');
  await fail3(x);
  assert.equal((await x.ok('quote', { product: 'kentei' })).amount, 3300, '買い直しでも正会員価格');
  const second = await x.buy(me, 3300);
  assert.notEqual(first, second);
  assert.deepEqual((await x.db.query('select amount, audience, attention from cert_orders order by created_at')).rows, [{ amount: 3300, audience: 'member', attention: null }, { amount: 3300, audience: 'member', attention: null }]);
  assert.equal((await x.ok('quote', { product: 'manager' })).amount, 27500, '別の検定の優待は別');
  assert.equal((await confirm(other)).status, 400, 'ほかの人は、同じ会員番号を使えない');
  assert.equal((await x.ok('quote', { product: 'kentei' }, other)).amount, 5500);
  x.clock.t += 40 * DAY;
  assert.deepEqual([(await x.ok('quote', { product: 'kentei' })).amount, (await x.ok('quote', { product: 'kentei' })).memberReason], [5500, 'expired'], '確認の期限が切れたら、もう一度確かめる');
  await x.db.close();
});

test('期限が過ぎたあとは、本人が画面から取り消せない。運営は、理由を付けて確かめたときだけ返せる', async () => {
  const x = await setup();
  const order = await x.buy();
  x.clock.t = expiryOf(T0, 90, 'day_end') - 1;
  assert.equal(((await x.ok('orders')).orders as unknown as { canCancel: boolean }[])[0].canCancel, true);
  x.clock.t += 1;
  assert.equal(((await x.ok('orders')).orders as unknown as { canCancel: boolean }[])[0].canCancel, false);
  assert.deepEqual(await code(x, 'cancel', { order }), [400, 'past_deadline']);
  assert.deepEqual(await code(x, 'staff.refund', { order, reason: '確認' }, staff), [400, 'not_refundable']);
  assert.equal(x.refunds.length, 0);
  await x.ok('staff.refund', { order, reason: '運営側の障害で受けられなかった', force: true }, staff);
  assert.equal(x.refunds.length, 1);
  await x.db.close();
});

test('返金の失敗：お金も受験も無いまま放置しない。本人に知らせ、もう一度返すか、受験できる状態に戻せる', async () => {
  const x = await setup();
  const order = await x.buy();
  await x.ok('cancel', { order });
  const t1 = x.clock.t; const done = x.event(order, 'refunded', { at: t1 });
  await handleWebhook(x.deps, done);
  x.clock.t += 10 * DAY;
  await handleWebhook(x.deps, x.event(order, 'refund_failed', { at: x.clock.t }));
  const list = async () => (await x.ok('staff.attention', {}, staff)).orders as unknown as { id: string; attention: string }[];
  assert.deepEqual((await list()).map((o) => [o.id, o.attention]), [[order, 'refund_failed']]);
  const [mine] = (await x.ok('orders')).orders as unknown as { status: string; refundFailed: boolean; canCancel: boolean; refunding: boolean }[];
  assert.deepEqual([mine.status, mine.refundFailed, mine.canCancel, mine.refunding], ['paid', true, false, false], '「返金済み」と見せない');
  assert.deepEqual(await code(x, 'cancel', { order }), [400, 'not_refundable']);
  assert.ok((await x.ok('staff.reconcile', {}, staff) as unknown as { runs: { ok: boolean; found: number }[] }).runs.every((r) => r.ok && r.found === 0), '失敗した返金を、照合が「返金の記録なし」と数えない');
  // もう一度返す。決済会社へは、別の依頼として送る。
  await x.ok('staff.refundAgain', { order, reason: '残高を確かめた' }, staff);
  assert.deepEqual([(await list()).length, (await x.db.query('select refund_tries from cert_orders')).rows], [0, [{ refund_tries: 1 }]]);
  assert.deepEqual(await code(x, 'staff.restoreRight', { order, reason: '返金中' }, staff), [400, 'not_refundable'], '返金の途中では、受験を戻さない');
  await handleWebhook(x.deps, x.event(order, 'refund_failed', { at: x.clock.t + 1000 }));
  // 受験できる状態に戻す。止まっていた10日分を足す。
  const { until } = await x.ok('staff.restoreRight', { order, reason: '本人が受験を希望した' }, staff);
  assert.equal(until, expiryOf(T0, 100, 'day_end'));
  assert.deepEqual([(await list()).length, (await x.ok('status', { track: 'kentei' })).left, (await right(x, order)).stopped], [0, 3, false]);
  await x.ok('start', { track: 'kentei' });
  assert.deepEqual((await logs(x)).map((l) => l.action), ['refundAgain', 'restoreRight']);
  await x.db.close();
});

test('返金の失敗：期限が過ぎていても14日を確保して戻す。やり直しが成功すれば終わり。知らせの順番が入れ替わっても、返金済みと間違えない', async () => {
  const x = await setup();
  const [a, b] = [await x.buy(), await x.buy(other)];
  for (const [o, who] of [[a, me], [b, other]] as const) await x.ok('cancel', { order: o }, who);
  // 失敗の知らせが先に、その前の「返金した」があとに届く。
  await handleWebhook(x.deps, x.event(a, 'refund_failed', { at: T0 + 2000 }));
  await handleWebhook(x.deps, x.event(a, 'refunded', { at: T0 + 1000 }));
  assert.equal((await find(x, a))[0].status, 'paid');
  x.clock.t = T0 + 95 * DAY;
  assert.equal((await x.ok('staff.restoreRight', { order: a, reason: '戻す' }, staff)).until, expiryOf(T0, 185, 'day_end'));
  await handleWebhook(x.deps, x.event(b, 'refund_failed', { at: T0 + 2000 }));
  await x.ok('staff.refundAgain', { order: b, reason: 'もう一度' }, staff);
  await handleWebhook(x.deps, x.event(b, 'refunded', { at: x.clock.t }));
  await handleWebhook(x.deps, x.event(b, 'refund_failed', { at: T0 + 2000 }));
  assert.deepEqual([(await find(x, b))[0].status, ((await x.ok('staff.attention', {}, staff)).orders as unknown[]).length], ['refunded', 0], '前の失敗が遅れて届いても、戻らない');
  await x.db.close();
});

test('決済会社に返金を頼めなかったときは、受験も止めない', async () => {
  const x = await setup();
  const order = await x.buy();
  const deps: Deps = { ...x.deps, pay: { ...x.deps.pay, refund: async () => { throw new Error('down'); } } };
  await assert.rejects(async () => { const r = await handleRequest(deps, me, { action: 'cancel', order }); if (r.status !== 200) throw new Error(String(r.status)); });
  assert.deepEqual([(await right(x, order)).stopped, (await x.ok('status', { track: 'kentei' })).left], [false, 3]);
  await x.db.close();
});

test('二重払いの返金：受験の途中でも合格のあとでも、正しい受験権・合格・合格番号は残る。その返金が失敗しても、やり直せる', async () => {
  const x = await setup();
  const { order, cert } = await passOnce(x);
  await handleWebhook(x.deps, x.event(order, 'paid', { ref: 'pi_twice' }));
  await x.ok('staff.refundDuplicate', { order }, staff);
  await handleWebhook(x.deps, x.event(order, 'refunded', { ref: 'pi_twice' }));
  await handleWebhook(x.deps, x.event(order, 'refund_failed', { ref: 'pi_twice', at: T0 + 5000 }));
  assert.equal((await find(x, order))[0].attention, 'refund_failed');
  await x.ok('staff.refundAgain', { order, reason: '重なった分をもう一度' }, staff);
  assert.deepEqual(x.refs, ['pi_twice', 'pi_twice'], '正しい支払いは返さない');
  await handleWebhook(x.deps, x.event(order, 'refunded', { ref: 'pi_twice', at: T0 + 9000 }));
  const [o] = await find(x, order);
  assert.deepEqual([o.status, o.attention, (await right(x, order)).stopped, (await x.ok('verify', { number: cert.number }, null)).status], ['paid', null, false, 'valid']);
  await x.db.close();
});

test('保留の解除：本人に責任がなければ、保留していた分を延ばし、解除のあと14日を確保する。選ばなければ延ばさない', async () => {
  const x = await setup();
  const order = await x.buy();
  await fail3(x, me, 1);
  const { attempts } = await x.ok('staff.attempts', { order }, staff) as unknown as { attempts: { id: string }[] };
  const hold = (on: boolean, more = {}) => x.ok('staff.hold', { attempt: attempts[0].id, on, reason: '確認', ...more }, staff);
  await hold(true); x.clock.t += 20 * DAY; await hold(false);
  assert.equal((await right(x, order)).until, expiryOf(T0, 90, 'day_end'));
  await hold(true); x.clock.t += 20 * DAY; await hold(false, { blameless: true });
  assert.equal((await right(x, order)).until, expiryOf(T0, 110, 'day_end'));
  await hold(true); x.clock.t += 100 * DAY; await hold(false, { blameless: true });
  assert.equal((await right(x, order)).until, expiryOf(T0, 210, 'day_end'), '期限が過ぎていても、延びる');
  assert.equal((await x.ok('status', { track: 'kentei' })).left, 2);
  await x.db.close();
});

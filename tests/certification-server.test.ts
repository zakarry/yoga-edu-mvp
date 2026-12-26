import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { handleRequest, handleWebhook, type Caller, type Deps } from '../supabase/functions/_shared/certificationApi';
import { certificationStore, orderStore, type Query, type Row } from '../supabase/functions/_shared/certificationSql';
import { isTestKey, stripeProvider, toPaymentEvent, verifySignature } from '../supabase/functions/_shared/stripe';
import type { PaymentEvent } from '../supabase/functions/_shared/orders';

/* 本物の PostgreSQL（手元で動く PGlite）に、下書きの表を作って試す。通信はしない。 */

const DAY = 86_400_000;
const T0 = Date.UTC(2027, 3, 1);
const uuid = (kind: number, n: number) => `${String(kind).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ME = uuid(1, 1); const OTHER = uuid(1, 2); const STAFF = uuid(1, 9);
const me: Caller = { id: ME, admin: false, mfa: false };
const other: Caller = { id: OTHER, admin: false, mfa: false };
const staff: Caller = { id: STAFF, admin: true, mfa: true };

async function setup() {
  const db = new PGlite();
  await db.exec(`create schema auth; create table auth.users (id uuid primary key); create role anon; create role authenticated; create role service_role bypassrls;
    grant usage on schema public to anon, authenticated, service_role; alter default privileges in schema public grant all on tables to anon, authenticated;`);
  for (const f of ['certification.sql', 'certification-orders.sql', 'certification-practical.sql']) await db.exec(readFileSync(`docs/drafts/${f}`, 'utf8'));
  await db.exec(`
    insert into auth.users values ('${ME}'), ('${OTHER}'), ('${STAFF}');
    insert into cert_qualifications (track, name, prefix, certifier, examiner, requires, study) values
      ('kentei', '呼吸検定', 'BK', '連盟', '連盟', '{}', '{"安全":[{"label":"図版6-13","href":"#6-13"}]}'), ('manager', '呼吸マネージャー', 'BM', '連盟', '連盟', '{kentei}', '{}');
    insert into cert_policies (track, version, status, minutes, blueprint, pass_rate, safety_field, safety_min, critical_count, needs_review, retake_after_hours, approved_by, approved_at) values
      ('kentei', 'v1', 'approved', 45, '{"しくみ":5,"安全":3}', 0.8, '安全', 2, 1, false, 24, '${STAFF}', now());
    insert into cert_parties values ('${uuid(2, 1)}', '運営', '販売', '受領', '認定', '実施', '教材', '個人情報', now());
    insert into cert_products values ('kentei', 'exam', 'kentei', '呼吸検定 受験料', 3, 90, '${uuid(2, 1)}'), ('kentei-retake', 'retake', 'kentei', '追加の再受験', 1, 30, '${uuid(2, 1)}'), ('manager', 'exam', 'manager', '呼吸マネージャー 受験料', 3, 180, '${uuid(2, 1)}');
    insert into cert_prices (id, product_id, audience, kind, amount, starts_at, status, approved_by, approved_at) values
      ('${uuid(3, 1)}', 'kentei', 'general', 'base', 5500, '2020-01-01', 'approved', '${STAFF}', now()), ('${uuid(3, 2)}', 'kentei', 'member', 'base', 3300, '2020-01-01', 'approved', '${STAFF}', now()),
      ('${uuid(3, 3)}', 'kentei-retake', 'general', 'base', 1100, '2020-01-01', 'approved', '${STAFF}', now()), ('${uuid(3, 4)}', 'manager', 'general', 'base', 33000, '2020-01-01', 'approved', '${STAFF}', now());
    insert into cert_settings default values;`);
  for (let n = 0; n < 24; n += 1) {
    await db.query(`insert into cert_questions (id, version, track, field, body, choices, answer, critical, evidence, approved_by, approved_at) values ($1, 1, 'kentei', $2, $3, '{正しい,ちがう1,ちがう2,ちがう3}', 0, $4, '{見本}', $5, now())`,
      [uuid(4, n), n < 15 ? 'しくみ' : '安全', `見本${n}`, n >= 15 ? ['stop', 'emergency', 'hold'][n % 3] : null, STAFF]);
  }
  const clock = { t: T0 };
  let n = 0; let seed = 11;
  const checkouts: string[] = []; const refunds: string[] = [];
  const deps: Deps = {
    locked: (who, work) => db.transaction(async (tx) => {
      await tx.query('select pg_advisory_xact_lock(hashtextextended($1, 0))', [who]);
      const q: Query = async (text, params) => (await tx.query<Row>(text, params)).rows;
      return work({ store: certificationStore(q), orders: orderStore(q), attention: () => q('select id, attention from cert_orders where attention is not null') });
    }) as never,
    pay: { checkout: async (o) => { checkouts.push(o.id); return { url: `https://checkout.stripe.com/${o.id}` }; }, refund: async (o) => { refunds.push(o.id); } },
    now: () => clock.t, newId: () => uuid(9, ++n),
    random: () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; },
  };
  const call = async (action: string, body: Record<string, unknown> = {}, who: Caller | null = me) => handleRequest(deps, who, { action, ...body });
  const ok = async (action: string, body: Record<string, unknown> = {}, who: Caller | null = me) => { const r = await call(action, body, who); assert.equal(r.status, 200, `${action} ${JSON.stringify(r.body)}`); return r.body as Record<string, never>; };
  let ev = 0;
  const event = (orderId: string, type: PaymentEvent['type'] = 'paid', over: Partial<PaymentEvent> = {}): PaymentEvent => ({ id: `evt_${++ev}`, type, orderId, ref: `pi_${orderId}`, amount: 5500, at: clock.t, ...over });
  const buy = async (who = me, amount = 5500) => { const { order } = await ok('order', { product: 'kentei', shownAmount: amount }, who); await handleWebhook(deps, event(order, 'paid', { amount })); return order as string; };
  const count = async (table: string) => (await db.query<{ n: number }>(`select count(*)::int n from ${table}`)).rows[0].n;
  /** 正解の番号は、試験の側だけがDBから調べる。 */
  const answerAll = async (attempt: string, right = true) => {
    const items = (await db.query<{ items: { order: number[] }[] }>('select items from cert_attempts where id = $1', [attempt])).rows[0].items;
    for (const [i, x] of items.entries()) await ok('answer', { attempt, index: i, choice: x.order.indexOf(right ? 0 : 1) });
  };
  return { db, deps, clock, call, ok, event, buy, count, answerAll, checkouts, refunds };
}

test('申込から合格証まで、DBを通して一通り動く', async () => {
  const x = await setup();
  assert.deepEqual(await x.ok('quote', { product: 'kentei' }), { product: 'kentei', name: '呼吸検定 受験料', amount: 5500, general: 5500, member: false, memberAmount: 3300, attempts: 3, days: 90 });
  assert.equal((await x.call('start', { track: 'kentei' })).status, 400, '支払いの前');
  await x.buy();
  assert.deepEqual(await x.ok('status', { track: 'kentei' }), { left: 3, until: T0 + 90 * DAY, reason: null, open: false, passed: null });
  const a = await x.ok('start', { track: 'kentei' });
  assert.deepEqual([a.total, a.endsAt, a.answered], [8, T0 + 45 * 60_000, []]);
  await x.answerAll(a.attempt);
  assert.equal((await x.ok('start', { track: 'kentei' })).attempt, a.attempt, '開き直すと続き');
  const r = await x.ok('submit', { attempt: a.attempt });
  assert.deepEqual([r.passed, r.correct, r.total], [true, 8, 8]);
  const c = await x.ok('certificate', { attempt: a.attempt });
  assert.equal((await x.ok('certificate', { attempt: a.attempt })).number, c.number);
  const v = await x.ok('verify', { number: c.number }, null);
  assert.deepEqual(v, { status: 'valid', track: 'kentei', issuedOn: '2027-04-01', expiresOn: null, name: '呼吸検定' });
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
  for (const action of ['quote', 'order', 'status', 'start', 'question', 'answer', 'submit', 'certificate', 'staff.refund']) assert.equal((await x.call(action, {}, null)).status, 401, action);
  for (const action of ['staff.attention', 'staff.refund', 'staff.void', 'staff.regrade']) {
    assert.equal((await x.call(action, {}, me)).status, 403, action);
    assert.equal((await x.call(action, {}, { ...staff, mfa: false })).status, 403, action);
  }
  for (const action of ['', 'constructor', '__proto__', 'toString', 'delete']) assert.equal((await x.call(action)).status, 400, action);
  await x.db.close();
});

test('おかしな内容は、DBに届く前に断る', async () => {
  const x = await setup();
  for (const b of [{ action: 'start', track: "kentei'; drop table cert_orders;--" }, { action: 'question', attempt: 'x', index: 0 }, { action: 'question', attempt: uuid(9, 1), index: -1 }, { action: 'answer', attempt: uuid(9, 1), index: 0, choice: 1.5 }, { action: 'verify', number: 'B'.repeat(99) }, null, [], 'x']) {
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
  await x.db.query(`insert into cert_member_checks (candidate_id, paid_months, paid_through, checked_by) values ($1, 2, to_timestamp($2::float8 / 1000), $3)`, [ME, T0 + 20 * DAY, STAFF]);
  assert.equal((await x.ok('quote', { product: 'kentei' })).amount, 5500, '2か月では、まだ');
  await x.db.query('update cert_member_checks set paid_months = 3');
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
  assert.equal((await x.call('staff.refund', { order }, staff)).status, 400, '受験のあとは確かめてから');
  await x.ok('staff.refund', { order, force: true }, staff);
  assert.deepEqual(x.refunds, [order]);
  await handleWebhook(x.deps, x.event(order, 'refunded'));
  assert.equal((await x.ok('staff.attention', {}, staff)).orders.length, 1);
  await x.db.close();
});

test('呼吸マネージャーは、呼吸検定の合格の前には申し込めない', async () => {
  const x = await setup();
  const r = await x.call('order', { product: 'manager', shownAmount: 33000 });
  assert.equal((r.body as { code: string }).code, 'needs_prerequisite');
  await x.db.close();
});

test('会員やログインしていない人の権限では、どの表も読めない', async () => {
  const x = await setup();
  const tables = (await x.db.query<{ t: string }>("select tablename t from pg_tables where schemaname = 'public' and tablename like 'cert\\_%'")).rows.map((r) => r.t);
  assert.ok(tables.length >= 22);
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
  assert.deepEqual(toPaymentEvent(make('checkout.session.completed')), { id: 'evt', type: 'paid', orderId: id, ref: 'pi', amount: 5500, at: 100_000 });
  assert.equal(toPaymentEvent(make('checkout.session.completed', { payment_status: 'unpaid' })), null);
  assert.equal(toPaymentEvent(make('checkout.session.async_payment_succeeded'))!.type, 'paid');
  assert.equal(toPaymentEvent(make('checkout.session.expired'))!.type, 'expired');
  assert.equal(toPaymentEvent(make('charge.refunded'))!.type, 'refunded');
  assert.equal(toPaymentEvent(make('checkout.session.completed', { currency: 'usd' }))!.amount, 0, '金額違いとして、人が確かめる');
  assert.equal(toPaymentEvent(make('checkout.session.completed', {}, { livemode: true })), null);
  for (const v of [null, {}, make('customer.created'), make('checkout.session.completed', { metadata: {} }), make('checkout.session.completed', { metadata: { order_id: "' or 1=1" } })]) assert.equal(toPaymentEvent(v), null);
});

test('Stripe：試験用の鍵でしか動かず、注文ごとに同じ支払い画面を頼む', async () => {
  for (const k of ['', 'sk_live_abc', 'rk_live_abc', 'sk_test_', 'x sk_test_a']) assert.equal(isTestKey(k), false, k);
  assert.throws(() => stripeProvider('sk_live_abc', 'https://x', 60));
  const seen: { url: string; init: RequestInit }[] = [];
  const pay = stripeProvider('sk_test_abc', 'https://example.test', 60, async (url, init) => { seen.push({ url, init }); return Response.json({ url: 'https://checkout.stripe.com/c/1' }); });
  const order = { id: uuid(9, 1), amount: 5500, createdAt: 1_000_000, providerRef: 'pi_1' } as never;
  assert.equal((await pay.checkout(order, { name: '呼吸検定 受験料' } as never)).url, 'https://checkout.stripe.com/c/1');
  await pay.refund(order);
  const form = new URLSearchParams(seen[0].init.body as string);
  assert.deepEqual([form.get('line_items[0][price_data][unit_amount]'), form.get('line_items[0][price_data][currency]'), form.get('expires_at'), form.get('metadata[order_id]')], ['5500', 'jpy', '4600', uuid(9, 1)]);
  assert.equal((seen[0].init.headers as Record<string, string>)['Idempotency-Key'], `checkout-${uuid(9, 1)}`);
  assert.ok(seen.every((s) => s.url.startsWith('https://api.stripe.com/v1/')));
  const odd = stripeProvider('sk_test_abc', 'https://example.test', 60, async () => Response.json({ url: 'https://evil.example/' }));
  await assert.rejects(odd.checkout(order, { name: 'x' } as never));
});

test('まだ配備もDBの変更もしていない。設定が無ければ動かない', () => {
  assert.equal(readdirSync('supabase/migrations').some((f) => readFileSync(`supabase/migrations/${f}`, 'utf8').includes('cert_')), false);
  assert.doesNotMatch(readFileSync('supabase/config.toml', 'utf8'), /certification/);
  for (const f of ['certification', 'certification-webhook']) assert.match(readFileSync(`supabase/functions/${f}/index.ts`, 'utf8'), /if \(!enabled\(\)\) return/);
  assert.match(readFileSync('supabase/functions/_shared/certificationRuntime.ts', 'utf8'), /=== 'test'/);
});

test('JSONの値は、文字のまま渡してDBの側で直す（二重に変換されるのを防ぐ）', () => {
  const sql = readFileSync('supabase/functions/_shared/certificationSql.ts', 'utf8').split('*/').slice(1).join('');
  assert.doesNotMatch(sql, /\$\d+::jsonb/);
});

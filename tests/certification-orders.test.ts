import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { startAttempt, submitAttempt } from '../supabase/functions/_shared/certification';
import { handlePaymentEvent, placeOrder, quote, requestRefund, type Membership, type OrderEnv } from '../supabase/functions/_shared/orders';
import { managementReport, type ReportInput } from '../supabase/functions/_shared/managementReport';
import { demoStore } from '../src/certification/demoServer';
import { DEMO_PRODUCTS, demoEvent, demoOrderEnv, demoOrders } from '../src/certification/demoOrders';

const DAY = 86_400_000;
const code = (c: string) => (e: unknown) => (e as { code?: string }).code === c;
function setup() {
  const certs = demoStore();
  const orders = demoOrders(certs);
  const clock = { t: Date.UTC(2027, 3, 1) };
  let n = 0;
  const env: OrderEnv = { ...demoOrderEnv(certs, orders), now: () => clock.t, newId: () => `id${++n}` };
  const member = (over: Partial<Membership> = {}) => orders.members.set('me', { state: 'active', paidMonths: 3, paidThrough: clock.t + 10 * DAY, ...over });
  const buy = async (product = 'kentei', who = 'me') => {
    const { order } = await placeOrder(env, who, product);
    await handlePaymentEvent(env, demoEvent(order, 'paid', clock.t));
    return order;
  };
  return { env, certs, orders, clock, member, buy };
}
/** 全部に正解する。miss なら全部まちがえる。 */
async function sit(x: ReturnType<typeof setup>, track = 'kentei', miss = false, who = 'me') {
  const a = await startAttempt(x.env, who, track);
  const items = a.items.map((i) => { const right = i.order.indexOf(x.certs.bank.find((q) => q.id === i.questionId)!.answer); return { ...i, picked: miss ? (right + 1) % 4 : right }; });
  await x.env.store.saveAttempt({ ...a, revision: a.revision + 1, items }, a.revision);
  return submitAttempt(x.env, a.id, who);
}

test('仮設定の価格どおり。会員価格は、会費を実際に払った正会員だけ', async () => {
  const x = setup();
  assert.equal((await quote(x.env, 'me', 'kentei')).price.amount, 5500);
  assert.equal((await quote(x.env, 'me', 'manager')).price.amount, 33000);
  x.member({ paidMonths: 1 });
  assert.equal((await quote(x.env, 'me', 'kentei')).price.amount, 3300);
  assert.equal((await quote(x.env, 'me', 'manager')).price.amount, 33000, '呼吸マネージャーの条件は別');
  x.member({ paidMonths: 3 });
  assert.equal((await quote(x.env, 'me', 'manager')).price.amount, 27500);
  // 無料の月だけ・払った月が足りない・退会した・支払いが切れた人は、一般価格。
  for (const m of [{ state: 'trial', paidMonths: 0, paidThrough: null }, { paidMonths: 0 }, { state: 'ended' }, { paidThrough: x.clock.t }] as Partial<Membership>[]) {
    x.member(m);
    const q = await quote(x.env, 'me', 'kentei');
    assert.deepEqual([q.price.amount, q.memberAllowed], [5500, false], JSON.stringify(m));
  }
});

test('割引は、会費1か月分の支払いが確かめられた正会員から。割引を使えない理由も返す', async () => {
  const x = setup();
  assert.equal((await quote(x.env, 'me', 'kentei')).memberReason, 'not_member');
  x.member({ state: 'trial', paidMonths: 0, paidThrough: null });
  assert.deepEqual([(await quote(x.env, 'me', 'kentei')).memberReason, (await quote(x.env, 'me', 'kentei')).monthsToGo], ['not_paid_yet', 1], '無料の月だけ');
  x.member({ paidMonths: 1 });
  assert.equal((await quote(x.env, 'me', 'kentei')).memberReason, 'ok');
  x.member({ state: 'ended', paidMonths: 9 });
  assert.equal((await quote(x.env, 'me', 'kentei')).memberReason, 'expired');
});

test('条件ごとの比較：継続率は、その月数が過ぎた人だけで計算する。分からない値は空のまま', async () => {
  const { compareRules } = await import('../supabase/functions/_shared/membershipReport');
  const T = Date.UTC(2027, 0, 31);
  const row = (o: object) => ({ audience: 'member', rule: 1, listPrice: 5500, examPaid: 3300, examFee: 119, joinedAt: T, joinedForExam: true, firstDuesAt: T, endedAt: null, duesPaid: 3300, duesFee: 120, acquisitionCost: 0, aiCost: 10, ...o }) as never;
  const now = Date.UTC(2027, 4, 1);
  const [one, three] = compareRules([row({}), row({ endedAt: Date.UTC(2027, 2, 1), duesPaid: 1100 }), row({ joinedAt: Date.UTC(2027, 3, 15), firstDuesAt: null, joinedForExam: null }),
    row({ rule: 3, audience: 'general', examPaid: 5500, joinedAt: null, joinedForExam: null, firstDuesAt: null, duesPaid: null, duesFee: null })], now);
  assert.deepEqual(one.kept, { 1: { of: 2, rate: 1 }, 3: { of: 2, rate: 0.5 }, 6: { of: 0, rate: null }, 12: { of: 0, rate: null } });
  assert.deepEqual([one.people, one.small, one.firstDuesRate, one.joinedForExam, one.discount, one.examSales, one.duesSales], [3, true, 2 / 3, 2, 6600, 9900, 7700]);
  assert.equal(one.profitPerPerson, Math.round((17600 - 717 - 30) / 3));
  assert.deepEqual([three.duesSales, three.totalSales, three.firstDuesRate, three.discount], [0, 5500, null, 0]);
  assert.equal(compareRules([row({ aiCost: null })], now)[0].profitPerPerson, null);
});

test('期間限定の価格は期間中だけ。承認前の価格では売らない。前の注文の金額は変わらない', async () => {
  const x = setup();
  const { order } = await placeOrder(x.env, 'me', 'kentei');
  x.orders.prices_.push({ id: 'c', productId: 'kentei', audience: 'general', kind: 'campaign', amount: 2200, startsAt: x.clock.t, endsAt: x.clock.t + DAY, status: 'draft' });
  assert.equal((await quote(x.env, 'me', 'kentei')).price.amount, 5500);
  x.orders.prices_.at(-1)!.status = 'approved';
  assert.equal((await quote(x.env, 'me', 'kentei')).price.amount, 2200);
  x.member();
  assert.equal((await quote(x.env, 'me', 'kentei')).price.amount, 2200, '会員にも安い方');
  x.clock.t += DAY;
  assert.equal((await quote(x.env, 'me', 'kentei')).price.amount, 3300);
  assert.equal(x.orders.all.get(order.id)!.amount, 5500);
});

test('支払いが済むまで受験できない。失敗・中断のあと、同じ注文でやり直せる', async () => {
  const x = setup();
  const { order } = await placeOrder(x.env, 'me', 'kentei');
  await assert.rejects(startAttempt(x.env, 'me', 'kentei'), code('no_entitlement'));
  await handlePaymentEvent(x.env, demoEvent(order, 'failed', x.clock.t));
  await assert.rejects(startAttempt(x.env, 'me', 'kentei'), code('no_entitlement'));
  const again = await placeOrder(x.env, 'me', 'kentei');
  assert.equal(again.order.id, order.id);
  assert.equal(await handlePaymentEvent(x.env, demoEvent(order, 'paid', x.clock.t)), 'granted');
  assert.ok(await startAttempt(x.env, 'me', 'kentei'));
});

test('二度押しでも注文は1つ。同じ知らせ、別番号の同じ知らせ、遅れた「失敗」でも、受験権は1つ', async () => {
  const x = setup();
  const { order } = await placeOrder(x.env, 'me', 'kentei');
  assert.equal((await placeOrder(x.env, 'me', 'kentei')).order.id, order.id);
  const e = demoEvent(order, 'paid', x.clock.t);
  await handlePaymentEvent(x.env, e);
  assert.equal(await handlePaymentEvent(x.env, e), 'ignored');
  await handlePaymentEvent(x.env, demoEvent(order, 'paid', x.clock.t));
  assert.equal(await handlePaymentEvent(x.env, demoEvent(order, 'failed', x.clock.t)), 'ignored');
  assert.equal(x.certs.rights.size, 1);
  assert.equal(x.orders.all.get(order.id)!.status, 'paid');
  await assert.rejects(placeOrder(x.env, 'me', 'kentei'), code('has_attempts'));
});

test('知らせの処理が途中で落ちても、もう一度届けば最後まで進む', async () => {
  const x = setup();
  const { order } = await placeOrder(x.env, 'me', 'kentei');
  const e = demoEvent(order, 'paid', x.clock.t);
  const save = x.orders.saveOrder;
  x.orders.saveOrder = async () => { throw new Error('落ちた'); };
  await assert.rejects(handlePaymentEvent(x.env, e));
  x.orders.saveOrder = save;
  await handlePaymentEvent(x.env, e);
  assert.equal(x.certs.rights.size, 1);
  assert.equal(x.orders.all.get(order.id)!.status, 'paid');
});

test('金額が違えば受験権を作らず、人に知らせる', async () => {
  const x = setup();
  const { order } = await placeOrder(x.env, 'me', 'kentei');
  assert.equal(await handlePaymentEvent(x.env, { ...demoEvent(order, 'paid', x.clock.t), amount: 1 }), 'attention');
  assert.equal(x.certs.rights.size, 0);
  assert.equal(x.orders.all.get(order.id)!.attention, 'amount_mismatch');
});

test('2つの注文を両方払ってしまったら、受験権は1つにして、もう1つを返金の対象に挙げる', async () => {
  const x = setup();
  const a = (await placeOrder(x.env, 'me', 'kentei')).order;
  x.clock.t += 61 * 60_000;
  const b = (await placeOrder(x.env, 'me', 'kentei')).order;
  assert.notEqual(a.id, b.id);
  await handlePaymentEvent(x.env, demoEvent(b, 'paid', x.clock.t));
  assert.equal(await handlePaymentEvent(x.env, demoEvent(a, 'paid', x.clock.t)), 'attention');
  assert.equal(x.certs.rights.size, 1);
  assert.equal(x.orders.all.get(a.id)!.attention, 'duplicate_payment');
});

test('他人の受験権では受けられない', async () => {
  const x = setup();
  await x.buy('kentei', 'other');
  await assert.rejects(startAttempt(x.env, 'me', 'kentei'), code('no_entitlement'));
});

test('返金したら受験権を止める。返金のあとに遅れて届いた「支払い済み」でも戻らない', async () => {
  const x = setup();
  const order = await x.buy();
  await requestRefund(x.env, order.id);
  assert.deepEqual(x.orders.refunds, [order.id]);
  assert.equal(await handlePaymentEvent(x.env, demoEvent(order, 'refunded', x.clock.t)), 'updated');
  await assert.rejects(startAttempt(x.env, 'me', 'kentei'), code('no_entitlement'));
  assert.equal(await handlePaymentEvent(x.env, demoEvent(order, 'paid', x.clock.t)), 'ignored');
  await assert.rejects(startAttempt(x.env, 'me', 'kentei'), code('no_entitlement'));
});

test('受験を始めたあとの返金は、人が確かめてからだけ。一部の返金では受験権を残す', async () => {
  const x = setup();
  const order = await x.buy();
  assert.equal(await handlePaymentEvent(x.env, { ...demoEvent(order, 'refunded', x.clock.t), amount: 1000 }), 'attention');
  await startAttempt(x.env, 'me', 'kentei');
  await assert.rejects(requestRefund(x.env, order.id), code('not_refundable'));
  await requestRefund(x.env, order.id, true);
  assert.equal(await handlePaymentEvent(x.env, demoEvent(order, 'refunded', x.clock.t)), 'attention');
  assert.equal(x.orders.all.get(order.id)!.attention, 'refund_after_use');
});

test('初回と無料の再受験2回のあと、4回目だけ1,100円。24時間は空ける', async () => {
  const x = setup();
  await x.buy();
  await assert.rejects(placeOrder(x.env, 'me', 'kentei-retake'), code('has_attempts'));
  for (let i = 0; i < 3; i += 1) {
    assert.equal((await sit(x, 'kentei', true)).passed, false);
    if (i < 2) await assert.rejects(startAttempt(x.env, 'me', 'kentei'), code('too_soon'));
    x.clock.t += DAY;
  }
  await assert.rejects(startAttempt(x.env, 'me', 'kentei'), code('no_attempts_left'));
  const order = await x.buy('kentei-retake');
  assert.equal(order.amount, 1100);
  assert.equal((await sit(x)).passed, true);
  await assert.rejects(placeOrder(x.env, 'me', 'kentei'), code('already_passed'));
});

test('90日を過ぎたら受けられず、再受験ではなく申込からになる', async () => {
  const x = setup();
  await x.buy();
  x.clock.t += 91 * DAY;
  await assert.rejects(startAttempt(x.env, 'me', 'kentei'), code('no_entitlement'));
  await assert.rejects(placeOrder(x.env, 'me', 'kentei-retake'), code('retake_not_needed'));
  assert.ok(await placeOrder(x.env, 'me', 'kentei'));
});

test('呼吸マネージャーは、呼吸検定の合格の前には申し込めない（お金を受け取らない）', async () => {
  const x = setup();
  await assert.rejects(placeOrder(x.env, 'me', 'manager'), code('needs_prerequisite'));
  await x.buy();
  await sit(x);
  assert.equal((await placeOrder(x.env, 'me', 'manager')).order.amount, 33000);
});

test('申込のあとで会員でなくなっても、申し込んだときの金額のまま', async () => {
  const x = setup();
  x.member();
  const { order } = await placeOrder(x.env, 'me', 'kentei');
  x.member({ state: 'ended' });
  assert.equal(await handlePaymentEvent(x.env, demoEvent(order, 'paid', x.clock.t)), 'granted');
  assert.equal(x.orders.all.get(order.id)!.amount, 3300);
});

test('運営・販売・受領・認定の主体を、注文ごとに写して残す', async () => {
  const x = setup();
  const { order } = await placeOrder(x.env, 'me', 'kentei');
  assert.deepEqual(Object.keys(order.parties).sort(), ['certifier', 'contact', 'contentOwner', 'dataController', 'examiner', 'operator', 'payee', 'paymentContractor', 'seller']);
});

const NOTHING: ReportInput['other'] = { freeMembers: null, paidMembers: null, joined: null, left: null, membersAtStart: null, textbookUsers: null, drillUsers: null, mockExamUsers: null, membershipSales: null, membershipFees: null, aiCost: null, videoCost: null, reviewCost: null, joinedAfterExam: null, adSignups: null };

test('経営の数字：売上は決済の記録から。分からないものは0にせず空にする', async () => {
  const x = setup();
  const start = x.clock.t;
  x.member();
  await x.buy();
  const refunded = await x.buy('kentei', 'b');
  await handlePaymentEvent(x.env, demoEvent(refunded, 'refunded', x.clock.t));
  await sit(x, 'kentei', true); x.clock.t += DAY; await sit(x);
  await x.buy('manager');
  await placeOrder(x.env, 'c', 'kentei');
  const input: ReportInput = { from: start, to: start + 30 * DAY, products: DEMO_PRODUCTS, orders: [...x.orders.all.values()], attempts: await x.env.store.attempts('me', 'kentei'), other: { ...NOTHING, membersAtStart: 200, left: 6 } };
  const r = managementReport(input);
  const v = (k: string) => r.lines.find((l) => l.key === k)!.value;
  assert.deepEqual([v('placed'), v('paid'), v('passed'), v('retook'), v('examSales'), v('toManager'), v('kept')], [4, 3, 1, 1, 3300 + 27500, 100, 97]);
  assert.equal(v('freeMembers'), null);
  assert.equal(v('fees'), null, '会費の手数料が分からない間は、合計を出さない');
  assert.equal(r.products.find((p) => p.productId === 'kentei')!.gross, 3300 + 5500 - 5500 - 119 - 198);
  // 月の外のものは数えない。
  assert.equal(managementReport({ ...input, from: start + 40 * DAY, to: start + 70 * DAY }).lines.find((l) => l.key === 'paid')!.value, 0);
});

test('GA4に、成績・健康・会話・注文を送るコードが無い', () => {
  for (const f of ['supabase/functions/_shared/orders.ts', 'supabase/functions/_shared/managementReport.ts', 'supabase/functions/_shared/certification.ts', 'src/certification/demoOrders.ts']) {
    assert.doesNotMatch(readFileSync(f, 'utf8'), /gtag|dataLayer|measurement|cardNumber|card_number/i, f);
  }
});

test('1つの注文に2回支払われたら、受験権は1つのまま知らせる。片方を返金しても受験できる', async () => {
  const x = setup();
  const order = await x.buy();
  assert.equal(await handlePaymentEvent(x.env, { ...demoEvent(order, 'paid', x.clock.t), ref: 'other' }), 'attention');
  assert.equal(x.orders.all.get(order.id)!.attention, 'duplicate_payment');
  assert.equal(x.certs.rights.size, 1);
  assert.equal(await handlePaymentEvent(x.env, { ...demoEvent(order, 'refunded', x.clock.t), ref: 'other' }), 'updated');
  assert.ok(await startAttempt(x.env, 'me', 'kentei'));
});

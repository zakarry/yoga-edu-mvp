import test from 'node:test';
import assert from 'node:assert/strict';
import { LEGAL, checkoutText, contractOf, examOf, expiryOf, finalCheck, gaps, lastStart, legalDocs, legalHash, type Sale } from '../supabase/functions/_shared/saleLegal';
import type { Order } from '../supabase/functions/_shared/orders';
import { stripeProvider } from '../supabase/functions/_shared/stripe';
import { DEMO_PARTIES, DEMO_PRODUCTS, DEMO_SELLER } from '../src/certification/demoOrders';
import { DEMO_POLICIES } from '../src/certification/demoServer';

const DAY = 86_400_000;
const sale = (over: Partial<Sale> = {}): Sale => ({ product: DEMO_PRODUCTS[0], title: '呼吸検定', exam: examOf(DEMO_POLICIES.kentei), parties: DEMO_SELLER, general: 5500, member: 3300, memberMonths: 3, memberFee: 1100, account: true, ...over });
const all = (s: Sale) => JSON.stringify([legalDocs(s), finalCheck(s, 'general', s.general ?? 0, 0)]);

test('受験期限：day_end は翌日を1日目として最終日の23時59分まで。exact は同じ時刻まで', () => {
  // 2027-01-26 00:30 と 23:30（日本時間）の支払い。どちらも同じ日の終わりまで。
  for (const at of ['2027-01-25T15:30:00Z', '2027-01-26T14:30:00Z'].map((x) => Date.parse(x))) {
    const until = expiryOf(at, 90, 'day_end');
    assert.equal(new Date(until).toISOString(), '2027-04-26T15:00:00.000Z');
    assert.equal(lastStart(until), '2027年4月26日 23時59分');
    assert.ok(until > expiryOf(at, 90, 'exact'));
    assert.equal(expiryOf(at, 90), at + 90 * DAY);
  }
});

test('規約の数字は、試験と商品の設定から入る。設定を変えると、文も変わる', () => {
  const a = all(sale());
  for (const w of ['5,500円（税込）', '3,300円（税込）', '月額1,100円', '1回50問、四肢択一、制限時間45分', '全50問中40問以上', '安全分野10問中8問以上', '指定必須3問すべて正解', '合計最大3回', '24時間', '90日目の23時59分', '会費を3か月分以上']) assert.ok(a.includes(w), w);
  const b = all(sale({ product: { ...DEMO_PRODUCTS[0], attempts: 2, windowDays: 60, expiryRule: 'exact' }, general: 6600, exam: { ...sale().exam, minutes: 50 } }));
  for (const w of ['6,600円（税込）', '制限時間50分', '合計最大2回', '60日後の同じ時刻']) assert.ok(b.includes(w), w);
  for (const w of ['5,500円', '90日', '45分', '最大3回']) assert.ok(!b.includes(w), w);
});

test('割引を始めないときは、割引の文をどこにも出さない', () => {
  const t = all(sale({ member: null, memberMonths: null }));
  for (const w of ['3,300', '割引', '正会員で、', '月額1,100円']) assert.ok(!t.includes(w), w);
  assert.equal(gaps(sale({ member: null, memberMonths: null }), true).includes('会費'), false);
});

test('足りないもの：決まっていない項目を1つずつ挙げる。そろえば空になる', () => {
  const none = gaps(sale({ parties: DEMO_PARTIES }), false);
  for (const w of ['販売者名', '氏名', '郵便番号', '連絡可能な電話番号', '問い合わせ先', 'Stripeの契約者', '代金の受領者', '施行日', '回数・日数・販売者の最終確認', '規約の正式な版']) assert.ok(none.includes(w), w);
  assert.ok(gaps(sale({ account: false }), true).includes('代金を受け取る決済口座'));
  const legalOnly = ['施行日', '更新日', '削除後の保存期間・起算日', '動作確認済みの環境', '規約の正式な版'];
  assert.deepEqual(gaps(sale(), true).sort(), [...legalOnly].sort(), '販売者が決まれば、残りは規約の側だけ');
  assert.ok(gaps(sale({ parties: { ...DEMO_SELLER, paymentContractor: '別の会社' } }), true).includes('販売者とStripeの契約者・受領者の一致'));
  assert.ok(gaps(sale({ general: null }), true).includes('一般受験料'));
  for (const k of ['rep', 'postal', 'address', 'phone', 'hours', 'email'] as const) assert.equal(gaps(sale({ parties: { ...DEMO_SELLER, contact: { ...DEMO_SELLER.contact, [k]: ' ' } } }), true).length, legalOnly.length + 1, k);
});

test('同意の印は、販売者・価格・条件のどれが変わっても変わる', async () => {
  const h = async (s: Sale) => legalHash(legalDocs(s));
  const base = await h(sale());
  assert.equal(await h(sale()), base);
  for (const s of [sale({ parties: DEMO_PARTIES }), sale({ general: 5000 }), sale({ member: 3000 }), sale({ product: { ...DEMO_PRODUCTS[0], windowDays: 91 } })]) assert.notEqual(await h(s), base);
});

test('書いてはいけない表現が無い。資格の限界と、法令の権利を書いてある', () => {
  const t = all(sale());
  assert.doesNotMatch(t, /治[るり]|治療効果|必ず合格|監修|政府公認|いかなる場合も|一切(の責任|返金)/);
  for (const w of ['医療行為や指導を行う資格、国家資格、外国政府の認定、呼吸マネージャーの資格は付与されません', '法令上負う責任を免除するものではありません', '法令に基づく取消し、解除、返金、損害賠償等の権利は制限しません', '連盟の正会員を退会しても合格の事実は失われません']) assert.ok(t.includes(w), w);
});

test('Stripeの画面：総額・回数・期限・取消し・連絡先・規約を、支払いのボタンの上に出す。1200字まで', async () => {
  const s = sale(); const docs = legalDocs(s); const at = Date.parse('2027-01-26T03:00:00Z');
  const order = { id: 'o', amount: 5500, createdAt: at, contract: contractOf(s, docs, 'h', 'general', 5500, at) } as unknown as Order;
  let form = new URLSearchParams();
  const pay = stripeProvider('sk_test_abc', 'https://example.test', 60, async (_u, i) => { form = new URLSearchParams(i.body as string); return Response.json({ url: 'https://checkout.stripe.com/c/1' }); });
  await pay.checkout(order, s.product);
  const note = form.get('custom_text[submit][message]')!;
  assert.ok(note.length <= 1200, `${note.length}`);
  for (const w of ['株式会社みほん', '今回1回だけ', '2027年4月26日 23時59分', '全額を返金', 'kentei@example.test', 'page=terms', 'page=refund', 'page=tokusho']) assert.ok(note.includes(w), w);
  assert.match(form.get('line_items[0][price_data][product_data][description]')!, /最大3回.*税込/);
  assert.equal(form.get('submit_type'), 'pay');
  assert.deepEqual(checkoutText(order), checkoutText(structuredClone(order)), '同じ注文からは、いつも同じ文');
  assert.equal(checkoutText({ ...order, contract: null }), null);
  assert.equal(LEGAL.site, 'https://yogai.net');
});

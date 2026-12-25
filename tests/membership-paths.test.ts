import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MEMBERSHIP_OFFERS, feeStartDate, firstYearTotal, isPreviewHost, offerDisplay, type OfferId } from '../src/lib/membershipOffers';
import { reportFunnel, setFunnelListener } from '../src/lib/membershipFunnel';
import { monthlyReport, type PaymentRow } from '../scripts/membership-report';

const offer = (id: OfferId) => MEMBERSHIP_OFFERS.find((o) => o.id === id)!;
const start = (id: OfferId, iso: string) => { const d = feeStartDate(offer(id), new Date(iso)); return `${d.year}-${d.month}`; };

test('会費が始まる日：2026年12月と2027年4月の申込', () => {
  assert.equal(start('membership', '2026-12-26T12:00:00+09:00'), '2027-1');
  assert.equal(start('exam3', '2026-12-26T12:00:00+09:00'), '2027-3');
  assert.equal(start('manager', '2026-12-26T12:00:00+09:00'), '2027-3');
  assert.equal(start('membership', '2027-04-10T12:00:00+09:00'), '2027-5');
  assert.equal(start('exam3', '2027-04-10T12:00:00+09:00'), '2027-7');
  // 公式の申込画面の例：6月→9月1日、7月→10月1日
  assert.equal(start('exam3', '2027-06-15T12:00:00+09:00'), '2027-9');
  assert.equal(start('exam3', '2027-07-15T12:00:00+09:00'), '2027-10');
});

test('月の変わり目は日本時間で決まる', () => {
  assert.equal(start('exam3', '2027-04-30T23:59:59+09:00'), '2027-7');
  assert.equal(start('exam3', '2027-05-01T00:00:00+09:00'), '2027-8');
  assert.equal(start('membership', '2026-12-31T23:59:59+09:00'), '2027-1');
  assert.equal(start('membership', '2027-01-01T00:00:00+09:00'), '2027-2');
});

test('申込月を含む12か月の合計', () => {
  assert.equal(firstYearTotal(offer('membership')), 12100);
  assert.equal(firstYearTotal(offer('exam3')), 25740);
  assert.equal(firstYearTotal(offer('manager')), 37400);
});

test('期限を過ぎたら隠す。境目は日本時間の終わり', () => {
  const o = offer('exam3');
  assert.equal(offerDisplay(o, new Date(`${o.showUntil}T23:59:59+09:00`)), 'open');
  assert.equal(offerDisplay(o, new Date(new Date(`${o.showUntil}T23:59:59+09:00`).getTime() + 1000)), 'expired');
  assert.equal(offerDisplay({ ...o, showUntil: '' }, new Date('2026-12-26T00:00:00Z')), 'expired');
  assert.equal(offerDisplay({ ...o, officialUrl: '' }, new Date('2026-12-26T00:00:00Z')), 'no-source');
  assert.equal(offerDisplay({ ...o, amountConfirmed: false }, new Date('2026-12-26T00:00:00Z')), 'unconfirmed');
});

test('申込画面を見ていない商品に、申込のリンクも金額の確認済みも付けない', () => {
  for (const o of MEMBERSHIP_OFFERS) if (!o.applyUrl) assert.equal(o.amountConfirmed, false, o.id);
});

test('申込画面へのリンクは、価格と条件を出す部品の外に置かない', () => {
  for (const f of ['src/App.tsx', 'src/components/LearnHubPage.tsx', 'src/components/SiteMapPage.tsx']) {
    assert.ok(!readFileSync(f, 'utf8').includes('mem.yogaorg.jp/ent/'), f);
  }
});

test('既存の案内を減らしていない', () => {
  const learn = readFileSync('src/components/LearnHubPage.tsx', 'utf8');
  for (const s of ['ヨガ検定3級', 'ヨガ検定3級 申込', '呼吸マネージャー検定 教科書', 'ビジュアル教科書・呼吸トレーナー', 'ヨガ検定2級（準備中）',
    'ヨガマネージャー認定講座', 'プロフェッショナルYoga検定', 'ヨガAIドリル（検定対策）', 'ヨガ図鑑', '呼吸図鑑', 'Box Breathing', 'ヨガの聖地と文化を見る']) {
    assert.ok(learn.includes(s), s);
  }
});

test('プレビューだけの表示は、本番のアドレスと知らないアドレスで出さない', () => {
  for (const h of ['yogai.net', 'www.yogai.net', 'main--stupendous-capybara-4ddef2.netlify.app', 'stupendous-capybara-4ddef2.netlify.app', 'example.com', 'yogai.net.workers.dev.example.com']) assert.equal(isPreviewHost(h), false, h);
  for (const h of ['127.0.0.1', 'localhost', 'x-yogai.kaz.workers.dev', 'deploy-preview-219--stupendous-capybara-4ddef2.netlify.app']) assert.equal(isPreviewHost(h), true, h);
});

test('計測の差し込み口：決めた3つ以外は渡さない。受け手が無ければ何も起きない', () => {
  reportFunnel({ step: 'offer_view', offer: 'exam3', entry: 'learn' });
  const got: unknown[] = [];
  setFunnelListener((e) => got.push(e));
  reportFunnel({ step: 'offer_outbound', offer: 'exam3', entry: 'surya', email: 'dummy@example.com', member: true } as never);
  reportFunnel({ step: 'purchase', offer: 'exam3', entry: 'learn' } as never);
  reportFunnel({ step: 'offer_view', offer: 'other', entry: 'learn' } as never);
  setFunnelListener(null);
  assert.deepEqual(got, [{ step: 'offer_outbound', offer: 'exam3', entry: 'surya' }]);
});

// すべて架空の記録
const rows: PaymentRow[] = [
  { id: 't1', person: 'A', kind: 'initial', product: 'exam3', amount: 15840, status: 'paid', at: '2027-04-10T10:00:00+09:00', route: 'learn' },
  { id: 't1', person: 'A', kind: 'initial', product: 'exam3', amount: 15840, status: 'paid', at: '2027-04-10T10:00:00+09:00', route: 'learn' }, // 同じ通知が2回
  { id: 't2', person: 'A', kind: 'initial', product: 'manager', amount: 27500, status: 'paid', at: '2027-04-20T10:00:00+09:00' },
  { id: 't3', person: 'B', kind: 'initial', product: 'membership', amount: 0, status: 'paid', at: '2027-04-30T23:59:00+09:00' },
  { id: 't4', person: 'C', kind: 'initial', product: 'exam3', amount: 15840, status: 'failed', at: '2027-04-15T10:00:00+09:00' },
  { id: 't5', person: 'D', kind: 'initial', product: 'membership', amount: 0, status: 'paid', at: '2027-05-01T00:00:00+09:00' },
  { id: 't6', person: 'B', kind: 'fee', amount: 1100, status: 'paid', at: '2027-05-01T05:00:00+09:00', coversMonth: '2027-05' },
  { id: 't7', person: 'B', kind: 'fee', amount: 1100, status: 'paid', at: '2027-06-01T05:00:00+09:00', coversMonth: '2027-06' },
  { id: 't8', person: 'D', kind: 'fee', amount: 1100, status: 'paid', at: '2027-06-01T05:00:00+09:00', coversMonth: '2027-06' },
  { id: 't9', person: 'D', kind: 'refund', amount: 1100, status: 'paid', at: '2027-06-10T05:00:00+09:00', coversMonth: '2027-06' },
  { id: 'u1', person: 'D', kind: 'cancel', amount: 0, status: 'paid', at: '2027-06-10T05:00:00+09:00' },
  { id: 'u2', person: 'A', kind: 'fee', amount: 1100, status: 'paid', at: '2027-07-01T05:00:00+09:00', coversMonth: '2027-07' },
  { id: 'u3', person: 'B', kind: 'fee', amount: 1100, status: 'failed', at: '2027-07-01T05:00:00+09:00', coversMonth: '2027-07' },
];

test('集計：4月。2商品を買った人は会員1人。重複の通知と失敗は売上に入れない', () => {
  assert.deepEqual(monthlyReport(rows, '2027-04'), {
    month: '2027-04', initialSales: { exam3: 15840, manager: 27500, total: 43340 }, newMembers: 2, inFreePeriod: 2, firstFeePaid: 0,
    activePaid: 0, feeIncome: 0, refunds: { count: 0, amount: 0 }, cancelled: 0, failedPayments: 1, unattributed: 2,
  });
});

test('集計：6月。4月に検定を申し込んだ人は、まだ会費の入金に入らない。返金と失効を除く', () => {
  const june = monthlyReport(rows, '2027-06');
  assert.equal(june.firstFeePaid, 1); // D だけ。A（4月に検定）は7月から
  assert.equal(june.activePaid, 1); // B だけ
  assert.equal(june.inFreePeriod, 1); // A
  assert.deepEqual(june.refunds, { count: 1, amount: 1100 });
  assert.equal(june.cancelled, 1);
});

test('集計：7月。支払いに失敗した人は、有効な支払済みに入れない', () => {
  const july = monthlyReport(rows, '2027-07');
  assert.equal(july.firstFeePaid, 1);
  assert.equal(july.activePaid, 1); // A だけ
  assert.equal(july.failedPayments, 1);
});

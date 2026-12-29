import type { FreeStore } from '../../supabase/functions/_shared/certificationFree';
import { handleRequest, handleWebhook, type Caller, type Deps } from '../../supabase/functions/_shared/certificationApi';
import type { NewQuestion } from '../../supabase/functions/_shared/certificationSql';
import { demoDesk, demoHash } from './demoDesk';
import { DEMO_MEMBERS, demoEvent, demoOrderEnv, demoOrders } from './demoOrders';
import { demoStore } from './demoServer';

/* 見本の世界。受験者の画面と運営の画面が、同じ記録を見る。画面を閉じると消える。 */
export const DEMO_STAFF: Caller = { id: '00000000-0000-4000-8000-0000000000ff', admin: true, mfa: true };
const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
/** 見本の会員。窓口は会員の番号の形を確かめるので、本番と同じ形にする。 */
export const DEMO_PEOPLE = Object.entries(DEMO_MEMBERS).map(([, m], i) => ({ id: uid(i + 1), label: m.label, membership: m.membership }));

/** 見本には、無料の検定を置いていない。 */
const none = () => Promise.reject(new Error('見本には、無料の検定がありません。'));
const NO_FREE: FreeStore = { product: async () => null, award: async () => 'certificate', guest: async () => null, guestsSince: async () => 0, purge: async () => {}, grant: none, addGuest: none, hand: none };

export function demoWorld() {
  const certs = demoStore();
  const orders = demoOrders(certs);
  for (const p of DEMO_PEOPLE) orders.members.set(p.id, p.membership(Date.now()));
  const desk = demoDesk(certs, orders);
  const env = demoOrderEnv(certs, orders);
  // 1つの操作が終わるまで、次の操作を待たせる（本番ではDBの鍵が同じ働きをする）。
  let last: Promise<unknown> = Promise.resolve();
  const deps: Deps = {
    ...env, live: false, hash: demoHash,
    locked: (_who, work) => { const next = last.catch(() => {}).then(() => work({ store: env.store, orders: env.orders, desk, free: NO_FREE, guests: env.store, reconcile: desk.reconcile })); last = next; return next; },
    // 見本の決済会社の記録。注文と同じ内容なので、食い違いは出ない。
    ledger: async () => ({ payments: [...orders.all.values()].flatMap((o) => (o.providerRef ? [{ ref: o.providerRef, orderId: o.id, amount: o.amount, refunded: o.refundedAmount, currency: 'jpy', at: o.paidAt ?? 0 }] : [])), disputes: [] }),
    pay: {
      checkout: env.pay.checkout,
      // 見本では、返金の知らせがすぐ届いたことにする。
      refund: async (o) => { window.setTimeout(() => void handleWebhook(deps, { ...demoEvent(o, 'refunded'), ref: o.providerRef ?? '' }), 50); },
    },
  };
  DEMO_REVIEW.forEach((q) => void desk.addQuestion(q));
  return { certs, orders, desk, deps, call: (who: Caller | null) => (action: string, body?: Record<string, unknown>) => handleRequest(deps, who, { action, ...body }) };
}
export type World = ReturnType<typeof demoWorld>;

const sample = (n: number, a: number, b: number, over: Partial<NewQuestion> = {}, details: Record<string, unknown> = {}): NewQuestion => ({
  id: uid(900 + n), track: 'kentei', field: '見本の分野', text: `見本の問題：${a} ＋ ${b} は、いくつですか。`, choices: [a + b + 1, a + b, a + b - 1, a + b + 10].map(String), answer: 1, critical: null, group: null, materialsReady: true, evidence: ['見本の資料'],
  details: { level: '易', lane: 'easy', tags: ['science'], mine: null, kind: '公的な資料と照合', reasons: ['1つ多い。', '足し算の答え。', '1つ少ない。', '10多い。'], refs: [{ title: '見本のページ', text: `${a}に${b}を足すと、${a + b}になります。`, page: null, approved: true }], sources: [{ title: '見本の資料', url: null }], ...details }, ...over,
});
/** 承認の画面の見本。足し算だけで、本物の問題は入れない。 */
const DEMO_REVIEW: NewQuestion[] = [
  sample(1, 3, 4), sample(2, 12, 9, { field: '安全', critical: 'stop' }),
  sample(3, 7, 8, {}, { lane: 'decide', kind: '連盟の教育方針', note: '「1つ多い」の答えがまぎらわしかったので直した。', before: { text: '見本の問題：7 ＋ 8 は。', choices: ['15', '16', '14', '78'], answer: 0 } }),
  sample(4, 20, 5, { materialsReady: false }, { lane: 'wait', refs: [{ title: '承認前の見本ページ', text: '20に5を足すと、25になります。', page: null, approved: false }] }),
];

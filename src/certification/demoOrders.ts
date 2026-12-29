import type { Entitlement } from '../../supabase/functions/_shared/certification';
import {
  handlePaymentEvent,
  type Account, type Membership, type Order, type OrderEnv, type OrderStore, type Parties, type PaymentEvent, type Price, type Product, type Settings,
} from '../../supabase/functions/_shared/orders';
import type { LegalDoc } from '../../supabase/functions/_shared/saleLegal';
import { demoEnv, type DemoStore } from './demoServer';

/*
  見本の申込と、見本の決済。お金は動かない。決済会社にもつながない。
  価格は 2026-12-26 の設計用の仮設定。正式な決定ではない。
*/

export const DEMO_PRODUCTS: Product[] = [
  { id: 'kentei', kind: 'exam', track: 'kentei', name: '呼吸検定 受験料', attempts: 3, windowDays: 90, expiryRule: 'day_end' },
  { id: 'kentei-retake', kind: 'retake', track: 'kentei', name: '呼吸検定 追加の再受験', attempts: 1, windowDays: 30 },
  { id: 'manager', kind: 'exam', track: 'manager', name: '呼吸マネージャー 受験料', attempts: 3, windowDays: 180 },
  { id: 'manager-retake', kind: 'retake', track: 'manager', name: '呼吸マネージャー 追加の再受験', attempts: 1, windowDays: 30 },
  { id: 'manager-practical', kind: 'practical_retake', track: 'manager', name: '実技の再提出', attempts: 0, windowDays: 90 },
];
const base = (productId: string, general: number, member?: number): Price[] => [
  { id: `${productId}-general-1`, productId, audience: 'general', kind: 'base', amount: general, startsAt: 0, endsAt: null, status: 'approved' },
  ...(member === undefined ? [] : [{ id: `${productId}-member-1`, productId, audience: 'member', kind: 'base', amount: member, startsAt: 0, endsAt: null, status: 'approved' } as const]),
];
export const DEMO_PRICES: Price[] = [
  ...base('kentei', 5500, 3300), ...base('kentei-retake', 1100), ...base('manager', 33000, 27500), ...base('manager-retake', 3300), ...base('manager-practical', 5500),
];
export const DEMO_SETTINGS: Settings = { memberMinPaidMonths: 3, memberOnce: false, pendingMinutes: 60, memberFee: 1100 };
/** 割引に必要な会費の月数は、資格ごとに決める。3か月は、2026-12-29 の仮設定。正式な決定ではない。 */
export const DEMO_RULES: Record<string, Settings> = { kentei: DEMO_SETTINGS, manager: { ...DEMO_SETTINGS, memberMinPaidMonths: 3 } };
const FED = '一般社団法人全日本ヨガ連盟';
/** 販売者は、まだ決まっていない。決まった場合の見本は DEMO_SELLER（架空の会社）。 */
export const DEMO_PARTIES: Parties = { contact: { rep: null, postal: null, address: null, phone: null, hours: null, email: null }, operator: FED, seller: null, paymentContractor: null, payee: null, certifier: FED, examiner: FED, contentOwner: FED, dataController: FED };
const SHOP = '株式会社みほん（架空）';
export const DEMO_SELLER: Parties = { ...DEMO_PARTIES, seller: SHOP, paymentContractor: SHOP, payee: SHOP, contact: { rep: '見本 太郎', postal: '000-0000', address: '東京都見本区見本1-2-3 見本ビル4階', phone: '00-0000-0000', hours: '平日 10時〜17時（日本時間）', email: 'kentei@example.test' } };
/** 見本の決済口座。どこにもつながらない。 */
export const DEMO_ACCOUNT: Account = { id: '00000000-0000-4000-8000-00000000acc1', provider: 'stand_in', mode: 'test', ref: 'demo-account', slot: '', holder: SHOP, label: '見本の口座', stopped: false, ended: false };
/** 見本の決済手数料。国内カードの公開料金 3.6% で計算する。 */
export const DEMO_FEE_RATE = 0.036;

const DAY = 86_400_000;
export const DEMO_MEMBERS: Record<string, { label: string; membership: (now: number) => Membership }> = {
  'demo-free': { label: '無料会員', membership: () => ({ state: 'none', paidMonths: 0, paidThrough: null }) },
  'demo-trial': { label: '正会員（まだ無料の月）', membership: () => ({ state: 'trial', paidMonths: 0, paidThrough: null }) },
  'demo-member': { label: '正会員（会費を3か月分払った）', membership: (now) => ({ state: 'active', paidMonths: 3, paidThrough: now + 20 * DAY, key: 'demo-key-1' }) },
};

export interface DemoOrders extends OrderStore { seller: { now: Parties; id: string; account: Account | null }; customers: Map<string, string>; providerCustomers: Map<string, string>; all: Map<string, Order>; members: Map<string, Membership>; prices_: Price[]; events: Set<string>; refunds: string[] }

export function demoOrders(certs: DemoStore, settings?: Settings): DemoOrders {
  const uses = new Map<string, string>();
  const all = new Map<string, Order>();
  const members = new Map<string, Membership>();
  const events = new Set<string>();
  const prices_ = structuredClone(DEMO_PRICES);
  const texts = new Map<string, LegalDoc[]>();
  const seller: DemoOrders['seller'] = { now: DEMO_PARTIES, id: 'demo-parties', account: DEMO_ACCOUNT };
  const customers = new Map<string, string>();
  const providerCustomers = new Map<string, string>();
  const byOrder = (id: string): Entitlement | undefined => [...certs.rights.values()].find((r) => r.orderId === id);
  return {
    seller, customers, providerCustomers, all, members, prices_, events, refunds: [],
    product: async (id) => DEMO_PRODUCTS.find((p) => p.id === id) ?? null,
    prices: async (id) => prices_.filter((p) => p.productId === id),
    parties: async () => structuredClone(seller.now),
    terms: async () => ({ partiesId: seller.id, account: seller.account }),
    customer: async (c) => { if (!customers.has(c)) customers.set(c, `customer-${customers.size + 1}`); return customers.get(c)!; },
    linkCustomer: async (customer, account, ref) => { const k = `${account} ${ref}`; if (!providerCustomers.has(k)) providerCustomers.set(k, customer); },
    saveLegal: async (hash, _v, docs) => { if (!texts.has(hash)) texts.set(hash, structuredClone(docs)); },
    legal: async (hash) => structuredClone(texts.get(hash) ?? null),
    settings: async (track) => settings ?? DEMO_RULES[track],
    membership: async (c) => members.get(c) ?? { state: 'none', paidMonths: 0, paidThrough: null },
    orders: async (c) => structuredClone([...all.values()].filter((o) => o.candidateId === c)),
    order: async (id) => structuredClone(all.get(id) ?? null),
    saveOrder: async (o) => { all.set(o.id, structuredClone(o)); },
    eventDone: async (e) => events.has(`${e.accountId} ${e.id}`),
    markEvent: async (e) => { events.add(`${e.accountId} ${e.id}`); },
    addEntitlement: async (e) => { if (byOrder(e.orderId!)) return false; certs.rights.set(e.id, { ...e }); return true; },
    entitlementByOrder: async (id) => structuredClone(byOrder(id) ?? null),
    revokeEntitlement: async (id, at) => { certs.rights.get(id)!.revokedAt = at; },
    restoreEntitlement: async (id, until) => { const r = certs.rights.get(id)!; r.revokedAt = null; r.expiresAt = Math.max(r.expiresAt, until); },
    discountUsed: async (track, key) => uses.has(`${track} ${key}`),
    useDiscount: async (track, key, orderId) => { const k = `${track} ${key}`; if (uses.has(k) && uses.get(k) !== orderId) return false; uses.set(k, orderId); return true; },
    releaseDiscount: async (orderId) => { for (const [k, v] of uses) if (v === orderId) uses.delete(k); },
  };
}

export function demoOrderEnv(certs: DemoStore, orders: DemoOrders): OrderEnv {
  return {
    ...demoEnv(certs), orders,
    pay: {
      checkout: async (o) => ({ url: `#demo-checkout-${o.id}` }),
      refund: async (o) => { orders.refunds.push(o.id); },
    },
  };
}

let count = 0;
/** 決済会社からの知らせのかわり。 */
export const demoEvent = (order: Order, type: PaymentEvent['type'], at = Date.now()): PaymentEvent =>
  ({ id: `evt_demo_${++count}`, accountId: order.account.id, type, orderId: order.id, ref: `pay_demo_${order.id.slice(0, 8)}`, amount: order.amount, fee: Math.round(order.amount * DEMO_FEE_RATE), at });
export const demoPay = (env: OrderEnv, order: Order, type: PaymentEvent['type']) => handlePaymentEvent(env, demoEvent(order, type, env.now()));

import { hasPassed, refuseChecking, usableEntitlement, type Entitlement, type Env as CertEnv, type Track } from './certification.ts';
import { expiryOf, extended, type Contract, type LegalDoc } from './saleLegal.ts';

/*
  2026-12-26: 申込・価格・決済の共通のしくみ（試作）。まだどこからも呼んでいない（配備していない）。

  守ること
  - 金額は、いつもサーバーが価格表から決める。画面から送られた金額は受け取らない。
  - カード番号は受け取らない。決済会社の画面で払ってもらい、ここには取引番号だけを残す。
  - 受験権は「支払いが済んだ」という決済会社からの知らせでだけ作る。画面の「完了」では作らない。
  - 同じ知らせが何度届いても、順番が入れ替わっても、受験権は1つの注文に1つだけ。
  - 初回・会員・再受験・期間限定の価格は、別々の行で持つ。使った価格は書き換えず、新しい行を足す。
*/

export type Audience = 'general' | 'member';
/** 受験期限の数え方。exact は支払いの時刻から日数ちょうど、day_end は翌日を1日目として最終日の終わりまで。 */
export type ExpiryRule = 'exact' | 'day_end';
export interface Product {
  id: string;
  kind: 'exam' | 'retake' | 'practical_retake';
  track: Track;
  name: string;
  /** 受験できる回数と日数。 */
  attempts: number;
  windowDays: number;
  expiryRule?: ExpiryRule;
  /** 回数・日数・販売者を確かめて「この内容で売る」と決めてあるか。 */
  approved?: boolean;
}
export interface Price {
  id: string; productId: string; audience: Audience; kind: 'base' | 'campaign';
  /** 税込の円。 */
  amount: number;
  startsAt: number; endsAt: number | null;
  /** approved でない価格では売らない。 */
  status: 'draft' | 'approved';
}
/** 役割ごとの主体。新会社ができても、注文のときの主体は注文に写して残す。 */
export interface Parties {
  operator: string;
  /** null は、まだ決まっていない。 */
  seller: string | null; /** 決済会社と契約する主体 */ paymentContractor: string | null; payee: string | null;
  certifier: string; examiner: string; contentOwner: string; dataController: string;
  /** 販売者の連絡先。特定商取引法の表示に使う。 */
  contact: { rep: string | null; postal: string | null; address: string | null; phone: string | null; hours: string | null; email: string | null };
}
export interface Membership {
  state: 'none' | 'trial' | 'active' | 'ended';
  /** これまでに会費を実際に払った月数。無料の月は数えない。 */
  paidMonths: number;
  paidThrough: number | null;
  /** 会員番号から作った、鍵つきの照合用の値。割引の重複を防ぐためだけに使う。 */
  key?: string | null;
}
/** 割引の条件は資格ごと。once は、同じ資格の割引を1人1回にするか。 */
export interface Settings { memberMinPaidMonths: number; memberOnce?: boolean; pendingMinutes: number; /** 正会員の会費（月額・税込）。 */ memberFee?: number | null }

/** 代金を受け取る決済口座。ref は決済会社が付けた口座の番号で、秘密鍵ではない。slot は、鍵の置き場所を見分ける印。 */
export interface Account { id: string; provider: 'stripe' | 'stand_in'; mode: 'test' | 'live'; ref: string; slot: string; holder: string; label: string;
  /** stopped は、YOGA AI で新しい注文を止めただけ。返金はできる。ended は、決済会社のアカウントを解約した状態。返金はできない。 */
  stopped: boolean; ended: boolean }
/** その商品の、今の販売者の行と、新しい注文を受ける口座。口座が決まっていなければ null。 */
export interface Terms { partiesId: string; account: Account | null }

export interface Order {
  /** candidateId はログインの番号。登録を消した人の注文では、DBから null が返る。customerId は、消したあとも残る YOGA AI の顧客番号。 */
  id: string; customerId: string; candidateId: string; productId: string; track: Track;
  priceId: string; audience: Audience; amount: number;
  status: 'pending' | 'paid' | 'failed' | 'expired' | 'refunded';
  createdAt: number; paidAt: number | null;
  /** 決済会社の取引番号と手数料。手数料は知らせに入っていたときだけ。推測で入れない。 */
  providerRef: string | null; fee: number | null; refundedAmount: number;
  parties: Parties;
  /** 申し込んだときの販売者の行と、代金を受け取る口座。返金も知らせも、この口座で扱う。あとで変わらない。 */
  partiesId: string; account: Account; currency: string;
  /** 支払いの失敗か期限切れ、本人の取消し、全額の返金の日時。 */
  closedAt?: number | null; canceledAt?: number | null; refundedAt?: number | null;
  /** 人が見て決める必要があるもの。 */
  attention: 'amount_mismatch' | 'duplicate_payment' | 'partial_refund' | 'refund_after_use' | 'discount_reused' | 'no_account' | 'refund_failed' | null;
  /** 二重に払われたときの、2つ目の取引。返金はこちらに対して行う。 */
  duplicateRef?: string | null; duplicateAmount?: number | null;
  /** 返金を決済会社に頼んだ時刻。 */
  refundAskedAt?: number | null;
  /** 返金をやり直した回数と、最後に失敗した時刻・決済の番号。 */
  refundTries?: number; refundFailedAt?: number | null; refundFailedRef?: string | null;
  termsVersion?: string | null;
  /** 申し込んだときの割引の条件（会費の月数）。あとで条件ごとに比べる。 */
  memberRule?: number | null;
  /** 申込のときの、販売者・価格・回数・期限・返金の条件・確認画面の内容。あとで販売者や規約が替わっても、変わらない。 */
  contract?: Contract | null;
}
export interface PaymentEvent {
  id: string;
  /** 知らせを出した口座。署名を確かめた鍵から決める。知らせの中身の自己申告は使わない。 */
  accountId: string;
  /** その口座での、決済会社の顧客の番号。知らせに入っていたときだけ。 */
  customerRef?: string | null;
  type: 'paid' | 'failed' | 'expired' | 'refunded' | 'refund_failed'; orderId: string; ref: string; amount: number; fee?: number; at: number;
}

export interface OrderStore {
  product(id: string): Promise<Product | null>;
  prices(productId: string): Promise<Price[]>;
  parties(productId: string): Promise<Parties>;
  /** 今の販売者の行と口座。申込が終わるまで、差し替えを待たせる。 */
  terms(productId: string): Promise<Terms>;
  /** YOGA AI の顧客番号。まだ無ければ作る。ログインの番号だけで決め、メールでは探さない。 */
  customer(candidateId: string): Promise<string>;
  /** 決済会社の顧客の番号を、口座と組で残す。 */
  linkCustomer(customerId: string, accountId: string, ref: string): Promise<void>;
  /** 申込のときに見せた規約の全文を残す。同じ中身なら1つだけ。 */
  saveLegal(hash: string, version: string, docs: LegalDoc[]): Promise<void>;
  legal(hash: string): Promise<LegalDoc[] | null>;
  settings(track: Track): Promise<Settings>;
  membership(candidateId: string): Promise<Membership>;
  orders(candidateId: string): Promise<Order[]>;
  order(id: string): Promise<Order | null>;
  saveOrder(o: Order): Promise<void>;
  eventDone(e: PaymentEvent): Promise<boolean>;
  /** 知らせと、どう扱ったかを残す。orderId が無い注文のときは null。 */
  markEvent(e: PaymentEvent, outcome: EventOutcome | 'unknown_order', orderId: string | null): Promise<void>;
  /** 同じ注文の受験権がすでにあれば、作らずに false。 */
  addEntitlement(e: Entitlement): Promise<boolean>;
  entitlementByOrder(orderId: string): Promise<Entitlement | null>;
  revokeEntitlement(id: string, at: number): Promise<void>;
  /** 止めた受験権を、期限を決めて戻す。 */
  restoreEntitlement(id: string, until: number): Promise<void>;
  /** その資格の割引を、この会員番号でもう使ったか。 */
  discountUsed(track: Track, key: string): Promise<boolean>;
  /** 割引を使った記録を残す。別の注文がすでに使っていたら false。 */
  useDiscount(track: Track, key: string, orderId: string): Promise<boolean>;
  releaseDiscount(orderId: string): Promise<void>;
}
/** 決済会社とのつなぎ目。Stripe でも、見本でも、同じ形で扱う。どの口座を使うかは、いつも order.account で決める。 */
export interface PaymentProvider {
  checkout(order: Order, product: Product): Promise<{ url: string }>;
  refund(order: Order): Promise<void>;
}
export interface OrderEnv extends CertEnv { orders: OrderStore; pay: PaymentProvider }

export class OrderError extends Error {
  constructor(readonly code: 'no_product' | 'no_price' | 'already_passed' | 'has_attempts' | 'retake_not_needed' | 'needs_prerequisite' | 'not_found' | 'not_refundable' | 'already_started' | 'past_deadline' | 'no_account' | 'account_ended', message: string) { super(message); }
}
const fail = (code: OrderError['code'], message: string): never => { throw new OrderError(code, message); };

/**
 * 会員価格を使えるか。登録しただけの人や、無料の月だけの人は使えない。
 * 必要な支払い月数は設定で変えられる。
 */
export function memberPriceAllowed(m: Membership, s: Settings, now: number): boolean {
  return m.state === 'active' && m.paidMonths >= s.memberMinPaidMonths && m.paidThrough !== null && now < m.paidThrough;
}

export type MemberReason = 'ok' | 'not_member' | 'not_paid_yet' | 'expired' | 'used' | 'no_member_price';
export interface Quote { product: Product; price: Price; general: number; memberAllowed: boolean; memberAmount: number | null; monthsToGo: number; memberReason: MemberReason; rule: number }
/** その人の今の値段。会員価格に届いていない人には、あと何か月かも返す。 */
export async function quote(env: Pick<OrderEnv, 'orders' | 'now'>, candidateId: string, productId: string): Promise<Quote> {
  const product = (await env.orders.product(productId)) ?? fail('no_product', 'この商品は、まだ販売していません。');
  const now = env.now();
  const [settings, membership] = [await env.orders.settings(product.track), await env.orders.membership(candidateId)];
  const live = (await env.orders.prices(productId)).filter((p) => p.status === 'approved' && p.startsAt <= now && (p.endsAt === null || now < p.endsAt));
  const cheapest = (a: Audience) => live.filter((p) => p.audience === a).sort((x, y) => x.amount - y.amount)[0];
  const general = cheapest('general') ?? fail('no_price', 'この商品は、まだ販売していません。');
  const member = cheapest('member');
  const used = settings.memberOnce !== false && !!membership.key && (await env.orders.discountUsed(product.track, membership.key));
  const memberAllowed = member !== undefined && !used && memberPriceAllowed(membership, settings, now);
  const memberReason: MemberReason = member === undefined ? 'no_member_price' : used ? 'used' : memberAllowed ? 'ok'
    : membership.state === 'none' ? 'not_member' : membership.state === 'ended' || (membership.paidThrough !== null && now >= membership.paidThrough) ? 'expired' : 'not_paid_yet';
  // 期間限定の一般価格の方が安いときは、会員にもそちらを使う。
  const price = memberAllowed && member.amount < general.amount ? member : general;
  return { product, price, general: general.amount, memberAllowed, memberAmount: member?.amount ?? null, monthsToGo: memberAllowed ? 0 : Math.max(0, settings.memberMinPaidMonths - membership.paidMonths), memberReason, rule: settings.memberMinPaidMonths };
}

/** 申し込む。支払い待ちの同じ注文があれば、新しく作らずにそれを返す（二重の支払いを防ぐ）。 */
export async function placeOrder(env: OrderEnv, candidateId: string, productId: string, termsVersion: string | null = null, contract: Contract | null = null): Promise<{ order: Order; url: string }> {
  const q = await quote(env, candidateId, productId);
  const { product } = q;
  const qualification = await env.store.qualification(product.track);
  if (product.kind !== 'practical_retake') {
    refuseChecking(await env.store.attempts(candidateId, product.track));
    if (await hasPassed(env.store, candidateId, product.track)) fail('already_passed', 'すでに合格しています。');
    for (const need of qualification?.requires ?? []) if (!(await hasPassed(env.store, candidateId, need))) fail('needs_prerequisite', `先に「${(await env.store.qualification(need))?.name ?? need}」の合格が必要です。`);
    const now = await usableEntitlement(env, candidateId, product.track);
    if (now.right) fail('has_attempts', `受けられる回数が、あと${now.left}回あります。`);
    // 追加の再受験は、期限内の回数を使い切った人だけ。期限が切れた人は、もう一度申し込む。
    if (product.kind === 'retake' && now.reason !== 'used') fail('retake_not_needed', '再受験の申込は、受けられる回数を使い切ったあとにできます。');
  }
  const settings = await env.orders.settings(product.track);
  const { partiesId, account } = await env.orders.terms(productId);
  if (!account || account.stopped) return fail('no_account', '申込は、まだ受け付けていません。');
  const open = (await env.orders.orders(candidateId)).find((o) => o.productId === productId && (o.status === 'pending' || o.status === 'failed') && env.now() < o.createdAt + settings.pendingMinutes * 60_000 && o.priceId === q.price.id
    // 販売者・口座・規約が替わったあとは、前の内容の注文を使い回さない。
    && o.partiesId === partiesId && o.account.id === account.id
    && (o.contract?.legal ?? null) === (contract?.legal ?? null) && (o.termsVersion ?? null) === termsVersion);
  const order: Order = open ? { ...open, status: 'pending', closedAt: null } : {
    id: env.newId(), customerId: await env.orders.customer(candidateId), candidateId, productId, track: product.track, priceId: q.price.id, audience: q.price.audience, amount: q.price.amount,
    status: 'pending', createdAt: env.now(), paidAt: null, providerRef: null, fee: null, refundedAmount: 0, parties: await env.orders.parties(productId), partiesId, account, currency: 'jpy', attention: null, termsVersion, memberRule: q.price.audience === 'member' ? q.rule : null, contract,
  };
  await env.orders.saveOrder(order);
  return { order, url: (await env.pay.checkout(order, product)).url };
}

export type EventOutcome = 'granted' | 'ignored' | 'updated' | 'attention' | 'wrong_account';
/** 決済会社からの知らせを1つ処理する。署名の確認は、呼び出す側で先に済ませておく。 */
export async function handlePaymentEvent(env: OrderEnv, event: PaymentEvent): Promise<EventOutcome> {
  if (await env.orders.eventDone(event)) return 'ignored';
  const order = (await env.orders.order(event.orderId)) ?? fail('not_found', '注文が見つかりません。');
  // 別の口座からの知らせでは、注文も受験権も動かさない。記録だけを残し、運営の一覧に出す。
  const outcome = event.accountId === order.account.id ? await apply(env, order, event) : 'wrong_account';
  // 途中で落ちても、もう一度届けば最後まで進む。処理の印は最後に付ける。
  await env.orders.markEvent(event, outcome, order.id);
  return outcome;
}

async function apply(env: OrderEnv, order: Order, event: PaymentEvent): Promise<EventOutcome> {
  const save = (over: Partial<Order>) => env.orders.saveOrder({ ...order, ...over });
  if (event.type === 'failed' || event.type === 'expired') {
    // 支払い済みのあとから届いた「失敗」では戻さない。
    if (order.status !== 'pending') return 'ignored';
    await save({ status: event.type, closedAt: event.at });
    return 'updated';
  }
  // 返金は、受け付けられたあとで失敗することがある。お金は戻っていないので、別の方法で返すために人へ知らせる。
  if (event.type === 'refund_failed') {
    // やり直した返金が済んだあとに、前の失敗の知らせが遅れて届いた。
    if (order.refundedAt && event.at < order.refundedAt) return 'ignored';
    const failed = { attention: 'refund_failed' as const, refundFailedAt: event.at, refundFailedRef: event.ref };
    // もとの支払いの返金なら、「返金済み」を取り消して「支払い済み」に戻す。受験権は止めたままにし、どうするかを人が決める。
    const main = order.providerRef === null || order.providerRef === event.ref;
    await save(main && order.status === 'refunded' ? { ...failed, status: 'paid', refundedAmount: Math.max(0, order.refundedAmount - event.amount), refundedAt: null, refundAskedAt: null } : { ...failed, ...(order.status === 'paid' ? { refundAskedAt: null } : {}) });
    return 'attention';
  }
  if (event.type === 'refunded') {
    // 知らせの順番が入れ替わり、失敗のあとに、その前の「返金した」が届いた。
    if (order.refundFailedAt && order.refundFailedRef === event.ref && event.at <= order.refundFailedAt) return 'ignored';
    // 二重に払われた分だけを返したとき。もとの支払いと受験権はそのまま残す。
    if (order.providerRef !== null && order.providerRef !== event.ref) { await save({ attention: null, ...(order.status === 'paid' ? { refundAskedAt: null } : {}) }); return 'updated'; }
    const refundedAmount = Math.max(order.refundedAmount, event.amount);
    if (refundedAmount < order.amount) { await save({ refundedAmount, attention: 'partial_refund' }); return 'attention'; }
    const right = await env.orders.entitlementByOrder(order.id);
    const used = right !== null && (await env.store.attempts(order.candidateId, order.track)).some((a) => a.entitlementId === right.id && a.voided === null);
    if (right && right.revokedAt === null) await env.orders.revokeEntitlement(right.id, env.now());
    // 受験していなければ、割引をもう一度使えるようにする。
    if (!used) await env.orders.releaseDiscount(order.id);
    await save({ status: 'refunded', refundedAmount, refundedAt: order.refundedAt ?? event.at, attention: used ? 'refund_after_use' : null });
    return used ? 'attention' : 'updated';
  }
  if (event.customerRef) await env.orders.linkCustomer(order.customerId, event.accountId, event.customerRef);
  // 返金のあとから「支払い済み」が届いても、受験権は作らない。別の取引なら、返金したあとの新しい入金なので、返金の対象として人に知らせる。
  if (order.status === 'refunded') {
    if (order.providerRef === null || order.providerRef === event.ref) return 'ignored';
    await save({ attention: 'duplicate_payment', duplicateRef: event.ref, duplicateAmount: event.amount });
    return 'attention';
  }
  // 1つの注文に、別の取引で2回支払われた。受験権は増やさず、返金の対象として人に知らせる。
  if (order.status === 'paid' && order.providerRef !== null && order.providerRef !== event.ref) { await save({ attention: 'duplicate_payment', duplicateRef: event.ref, duplicateAmount: event.amount }); return 'attention'; }
  const paid: Partial<Order> = { status: 'paid', closedAt: null, paidAt: order.paidAt ?? event.at, providerRef: event.ref, fee: event.fee ?? order.fee };
  if (event.amount !== order.amount) { await save({ ...paid, attention: 'amount_mismatch' }); return 'attention'; }
  // 支払いの途中で登録を消していた。受験権を渡す相手がいないので、返金の対象として人に知らせる。
  if (!order.candidateId) { await save({ ...paid, attention: 'no_account' }); return 'attention'; }
  const product = (await env.orders.product(order.productId)) ?? fail('no_product', '商品の記録がありません。');
  if (product.kind === 'practical_retake') { await save(paid); return 'granted'; }
  // 回数と期限は、申し込んだときの内容で渡す。支払いまでの間に商品の設定が変わっても、約束は変えない。
  const sold = order.contract?.product ?? product;
  const already = await env.orders.entitlementByOrder(order.id);
  if (!already && (await usableEntitlement(env, order.candidateId, order.track)).right) {
    await save({ ...paid, attention: 'duplicate_payment' });
    return 'attention';
  }
  await env.orders.addEntitlement({ id: env.newId(), candidateId: order.candidateId, track: order.track, maxAttempts: sold.attempts, expiresAt: expiryOf(event.at, sold.windowDays, sold.expiryRule), revokedAt: null, orderId: order.id });
  // 1人1回に限る設定のときだけ、使った記録を残す。限らないときは、申込みのたびに会員資格を見る。
  if (order.audience === 'member' && (await env.orders.settings(order.track)).memberOnce !== false) {
    const { key } = await env.orders.membership(order.candidateId);
    // 同じ会員番号で、ほかの注文がもう割引を使っていた。受験は止めず、人に知らせる。
    if (key && !(await env.orders.useDiscount(order.track, key, order.id))) { await save({ ...paid, attention: 'discount_reused' }); return 'attention'; }
  }
  await save(paid);
  return 'granted';
}

/** 決済会社のアカウントを解約したあとは、返金を頼めない。受験を止める前に断り、人が別の方法を決める。 */
const refundable = (o: Order) => { if (o.account.ended) fail('account_ended', 'この注文を受け取った決済口座は、解約されています。決済会社からは返金できないため、別の方法で返金します。連盟へ連絡してください。'); };

/** 返金を決済会社に頼む。受験したあとの返金は、理由を確かめた人が force を付けたときだけ。 */
export async function requestRefund(env: OrderEnv, orderId: string, force = false): Promise<void> {
  const order = (await env.orders.order(orderId)) ?? fail('not_found', '注文が見つかりません。');
  if (order.status !== 'paid') return fail('not_refundable', '支払いの済んだ注文だけ、返金できます。');
  refundable(order);
  const right = await env.orders.entitlementByOrder(orderId);
  const used = right !== null && (await env.store.attempts(order.candidateId, order.track)).some((a) => a.entitlementId === right.id && a.voided === null);
  if (used && !force) fail('not_refundable', '受験を始めたあとの注文です。返金してよいか、確かめてください。');
  if (right && right.revokedAt === null && env.now() >= right.expiresAt && !force) fail('not_refundable', '受験期限が過ぎた注文です。返金してよいか、確かめてください。');
  // 返金の手続きの間に始められないよう、受験権を先に止める。
  if (right && right.revokedAt === null) await env.orders.revokeEntitlement(right.id, env.now());
  // 失敗したあとのやり直しは、決済会社へ別の依頼として送る。同じ依頼のままだと、前の失敗がそのまま返ってくる。
  const next = again(order);
  await env.pay.refund(next);
  await env.orders.saveOrder({ ...next, refundAskedAt: env.now() });
}
const again = (o: Order): Order => (o.attention === 'refund_failed' ? { ...o, attention: null, refundTries: (o.refundTries ?? 0) + 1 } : o);

/** 失敗した返金を、もう一度頼む。二重に払われた分の返金だったときは、その分だけを頼む。 */
export async function retryRefund(env: OrderEnv, orderId: string): Promise<void> {
  const order = (await env.orders.order(orderId)) ?? fail('not_found', '注文が見つかりません。');
  if (order.attention !== 'refund_failed') return fail('not_refundable', '返金が失敗した注文ではありません。');
  if (!order.duplicateRef || order.refundFailedRef !== order.duplicateRef) return requestRefund(env, orderId, true);
  refundable(order);
  const next = again(order);
  await env.pay.refund({ ...next, providerRef: order.duplicateRef, amount: order.duplicateAmount ?? order.amount });
  await env.orders.saveOrder({ ...next, refundAskedAt: env.now() });
}

/** 返金が失敗した人を、受験できる状態に戻す。止まっていた間の分を延ばし、少なくとも14日を確保する。 */
export async function restoreRight(env: OrderEnv, orderId: string): Promise<{ until: number }> {
  const order = (await env.orders.order(orderId)) ?? fail('not_found', '注文が見つかりません。');
  const right = (await env.orders.entitlementByOrder(orderId)) ?? fail('not_found', '受験権がありません。');
  if (order.status !== 'paid' || order.refundAskedAt || right.revokedAt === null) return fail('not_refundable', '受験を止めてあり、返金の手続き中でない注文だけ、戻せます。');
  const until = extended(right.expiresAt, right.revokedAt, env.now());
  await env.orders.restoreEntitlement(right.id, until);
  await env.orders.saveOrder({ ...order, canceledAt: null, attention: order.attention === 'refund_failed' && order.refundFailedRef !== order.duplicateRef ? null : order.attention });
  return { until };
}

/** 二重に払われた分だけを返す。もとの支払いと受験権は、そのまま残す。 */
export async function refundDuplicate(env: OrderEnv, orderId: string): Promise<void> {
  const order = (await env.orders.order(orderId)) ?? fail('not_found', '注文が見つかりません。');
  if (order.attention !== 'duplicate_payment') return fail('not_refundable', '二重の支払いではありません。');
  // 別の注文どうしで重なったときは、この注文そのものが余分な支払い。
  if (!order.duplicateRef) return requestRefund(env, orderId);
  refundable(order);
  await env.pay.refund({ ...order, providerRef: order.duplicateRef, amount: order.duplicateAmount ?? order.amount });
  await env.orders.saveOrder({ ...order, refundAskedAt: env.now() });
}

/**
 * 本人が、試験を始める前に取り消す。理由は聞かない。
 * 返金の手続きの間に始められないよう、受験権を先に止める。
 */
export async function cancelOrder(env: OrderEnv, candidateId: string, orderId: string): Promise<{ amount: number }> {
  const order = await env.orders.order(orderId);
  if (!order || order.candidateId !== candidateId) return fail('not_found', '注文が見つかりません。');
  // 返金が失敗した注文は、人が対応している。本人がもう一度押しても、二重には頼まない。
  if (order.attention === 'refund_failed') return fail('not_refundable', '返金の手続きを、連盟が確認しています。連盟へ連絡してください。');
  if (order.refundAskedAt) return { amount: order.amount };
  if (order.status !== 'paid') return fail('not_refundable', '支払いの済んだ注文だけ、取り消せます。');
  refundable(order);
  const right = await env.orders.entitlementByOrder(orderId);
  if (right && (await env.store.attempts(candidateId, order.track)).some((a) => a.entitlementId === right.id && a.voided === null)) return fail('already_started', '試験を始めたあとは、取り消せません。困ったことがあるときは、連盟へ連絡してください。');
  if (right && right.revokedAt === null && env.now() >= right.expiresAt) return fail('past_deadline', '受験期限が過ぎたため、画面からは取り消せません。障害などで受けられなかったときは、連盟へ連絡してください。');
  if (right && right.revokedAt === null) await env.orders.revokeEntitlement(right.id, env.now());
  await env.pay.refund(order);
  await env.orders.saveOrder({ ...order, refundAskedAt: env.now(), canceledAt: env.now() });
  return { amount: order.amount };
}

import {
  CRITICAL_TOPICS, CertificationError, answerSupplement, issueCredential, readSupplement, supplementLeft, publicResult, readQuestion, regradeQuestion, saveAnswer, standingOf, startAttempt, submitAttempt, usableEntitlement, verifyCredential, voidAttempt,
  type Credential, type Env,
} from './certification.ts';
import { OrderError, cancelOrder, handlePaymentEvent, placeOrder, quote, refundDuplicate, requestRefund, restoreRight, retryRefund, type OrderEnv, type OrderStore, type PaymentEvent, type PaymentProvider, type Account } from './orders.ts';
import { FREE_START, badgeOf, claimGuest, guestAnswer, guestQuestion, guestStart, guestSubmit, readyFree, type FreeEnv, type FreeStore } from './certificationFree.ts';
import type { Decision, DeskStore, Holder, NewQuestion, Target } from './certificationSql.ts';
import { reconcileAll, type Ledger, type LedgerQuery, type ReconcileStore } from './reconcile.ts';
import { LEGAL, START, contractOf, endOfDay, examOf, expiryOf, extended, finalCheck, gaps, legalDocs, legalHash, saleTitle, type Contract, type Sale } from './saleLegal.ts';

/*
  2026-12-26: 検定の受付の窓口（試作）。画面は、ここにだけ頼む。DBには触れない。
  - だれの操作かは、ログインの記録（JWT）だけで決める。画面から送られた会員の番号は使わない。
  - 金額・点数・合否・時刻は、画面から受け取らない。
  - 正答・問題の番号・分野・必須かどうかは、画面へ返さない。
*/

export interface Caller {
  id: string; admin: boolean; mfa: boolean;
  /** ログインに使ったメールやLINEから作った、鍵つきの照合用の値。もとのメールなどは渡さない。 */
  keys?: string[];
}
export interface Scope { store: Env['store']; orders: OrderStore; desk: DeskStore; free: FreeStore; reconcile: ReconcileStore; /** 未登録の人の受験。 */ guests: Env['store'] }
export interface Deps {
  /** 本番か。本番では、販売者や規約がそろうまで申込を受け付けない。 */
  live: boolean;
  /** 1人の操作を1つずつ順に行い、途中で失敗したら全部を元に戻す。 */
  locked<T>(who: string, work: (s: Scope) => Promise<T>): Promise<T>;
  pay: PaymentProvider;
  /** 照合のために、決済会社の側の記録を取りに行く。 */
  ledger: (a: Account, q: LedgerQuery) => Promise<Ledger>;
  now: () => number;
  random: () => number;
  newId: () => string;
  /** 鍵つきの照合用の値を作る（64けた）。同じ文からは、いつも同じ値になる。元の文には戻せない。 */
  hash: (kind: 'member' | 'code' | 'login' | 'guest', text: string) => Promise<string>;
}
export interface Reply { status: number; body: unknown }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
class Bad extends Error {}
const id = (v: unknown): string => { if (typeof v !== 'string' || !UUID.test(v)) throw new Bad(); return v; };
const name = (v: unknown): string => { if (typeof v !== 'string' || !/^[a-z][a-z0-9_-]{1,39}$/.test(v)) throw new Bad(); return v; };
const int = (v: unknown): number => { if (!Number.isInteger(v) || (v as number) < 0 || (v as number) > 1000) throw new Bad(); return v as number; };
const words = (v: unknown): string => { if (typeof v !== 'string' || !v.trim() || v.length > 500) throw new Bad(); return v.trim(); };

/** 合格証に入れる氏名。改行や制御文字、記号だけの名前は受け取らない。 */
const person = (v: unknown): string => {
  if (typeof v !== 'string') throw new Bad();
  const t = v.normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!/^[\p{L}\p{M}\p{N}ー々〆・.'’ -]{1,40}$/u.test(t) || !/\p{L}/u.test(t)) throw new Bad();
  return t;
};
const DECISIONS: readonly Decision[] = ['approve', 'revise', 'hold', 'reject'];
const DAY = 86_400_000;
const CODE = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

const token = (v: unknown): string => { if (typeof v !== 'string' || !/^[0-9a-f]{64}$/.test(v)) throw new Bad(); return v; };
const freeEnv = (d: Deps, s: Scope): FreeEnv => {
  const base = { now: d.now, random: d.random, newId: d.newId };
  return { free: s.free, members: { store: s.store, ...base }, guests: { store: s.guests, ...base }, hash: (t) => d.hash('guest', t) };
};
type Handler = (env: OrderEnv, b: Record<string, unknown>, who: Caller, s: Scope, d: Deps) => Promise<unknown>;

/** 自分の合格の記録か。登録を消したあとは、番号と再発行コードで確かめる。 */
async function ownHolder(who: Caller, s: Scope, number: unknown): Promise<Holder> {
  const n = typeof number === 'string' ? number : '';
  if (!(await s.desk.credentials(who.id)).some((c) => c.number === n)) throw new CertificationError('not_found', '合格の記録が見つかりません。');
  return (await s.desk.holder(n)) ?? fail404();
}
const fail404 = (): never => { throw new CertificationError('not_found', '合格の記録が見つかりません。'); };
async function certificateOf(s: Pick<Scope, 'store'>, c: Credential, holder: Holder | null) {
  const q = await s.store.qualification(c.track);
  return { number: c.number, qualification: q?.name, certifier: q?.certifier, holder: holder?.name ?? null, issuedAt: c.issuedAt, expiresAt: c.expiresAt, hidden: holder?.hidden ?? false };
}

/** 売る内容を1か所に集める。規約・表示・確認画面・注文の写しは、全部ここから作る。 */
async function saleOf(env: Pick<OrderEnv, 'store' | 'orders' | 'now'>, productId: string, live: boolean): Promise<{ sale: Sale; approved: boolean }> {
  const product = await env.orders.product(productId);
  const [policy, qualification] = product ? [await env.store.policy(product.track), await env.store.qualification(product.track)] : [null, null];
  if (!product || !policy || !qualification) throw new OrderError('no_product', 'この商品は、まだ販売していません。');
  // 販売者と口座の組を先に押さえる。申込が終わるまで差し替えを待たせ、契約の写しと注文の口座を食い違わせない。
  const { account } = await env.orders.terms(productId);
  const [settings, prices, parties] = [await env.orders.settings(product.track), await env.orders.prices(productId), await env.orders.parties(productId)];
  const now = env.now();
  const cheapest = (a: 'general' | 'member') => prices.filter((p) => p.audience === a && p.status === 'approved' && p.startsAt <= now && (p.endsAt === null || now < p.endsAt)).map((p) => p.amount).sort((x, y) => x - y)[0] ?? null;
  // 割引の条件が決まっていない資格では、割引の説明も出さない。
  const ruled = settings.memberMinPaidMonths <= 24;
  return { approved: product.approved === true, sale: { product, title: saleTitle(qualification), exam: examOf(policy), parties, general: cheapest('general'), member: ruled ? cheapest('member') : null, memberMonths: ruled ? settings.memberMinPaidMonths : null, memberOnce: settings.memberOnce !== false, memberFee: settings.memberFee ?? null, account: account !== null && !account.stopped && account.mode === (live ? 'live' : 'test') } };
}
/** 申込のときの内容。本人が、あとから見られる。 */
const receipt = (c: Contract | null | undefined) => (c ? { seller: c.parties.seller, version: c.version, final: c.final } : null);

const MEMBER: Record<string, Handler> = {
  quote: async (env, b, who, _s, d) => {
    const q = await quote(env, who.id, name(b.product));
    const { sale, approved } = await saleOf(env, q.product.id, d.live);
    const docs = legalDocs(sale);
    return { final: finalCheck(sale, q.price.audience, q.price.amount, env.now()), terms: await legalHash(docs), start: { version: START.version, text: START.text(sale.exam.minutes) }, closed: !sale.account || (d.live && gaps(sale, approved).length > 0), product: q.product.id, name: q.product.name, amount: q.price.amount, general: q.general, member: q.memberAllowed, memberAmount: q.memberAmount, memberReason: q.memberReason, memberMonths: q.rule > 24 ? null : q.rule, attempts: q.product.attempts, days: q.product.windowDays };
  },
  order: async (env, b, who, _s, d) => {
    // 最後の確認画面を見て「申し込む」を押した人だけ。見せた金額と違えば、申し込まずに知らせる。
    const product = name(b.product);
    const q = await quote(env, who.id, product);
    const { sale, approved } = await saleOf(env, product, d.live);
    // 販売者が未定、必要な表示が空、規約が案のまま。どれか1つでもあれば、本番では支払いを始めない。
    if (!sale.account || (d.live && gaps(sale, approved).length)) throw new CertificationError('not_open', '申込は、まだ受け付けていません。');
    const docs = legalDocs(sale);
    const legal = await legalHash(docs);
    // 今の規約と返金規定を見た人だけ。販売者・価格・条件のどれかが変わっていたら、見直してもらう。
    if (b.terms !== legal) throw new CertificationError('conflict', '申込みの内容か規約が変わりました。もう一度確かめてください。');
    if (b.shownAmount !== q.price.amount) return { changed: true, amount: q.price.amount };
    await env.orders.saveLegal(legal, LEGAL.version, docs);
    const { order, url } = await placeOrder(env, who.id, product, LEGAL.version, contractOf(sale, docs, legal, q.price.audience, q.price.amount, env.now()));
    return { order: order.id, url };
  },
  status: async (env, b, who, s) => {
    const track = name(b.track);
    const r = await usableEntitlement(env, who.id, track);
    const attempts = await env.store.attempts(who.id, track);
    const last = Math.max(0, ...attempts.filter((a) => a.voided === null).map((a) => a.startedAt));
    const next = last + ((await env.store.policy(track))?.retakeAfterHours ?? 0) * 3_600_000;
    return {
      /** 次に受けられる時刻。もう過ぎていれば null。 */
      again: last && r.left > 0 && env.now() < next ? next : null,
      left: r.left, until: r.right?.expiresAt ?? null, reason: r.reason,
      open: attempts.some((a) => a.submittedAt === null && env.now() < a.endsAt),
      passed: standingOf(attempts) ? null : attempts.find((a) => a.voided === null && a.result?.passed)?.id ?? null,
      /** 結果を連盟が確認している（held）か、合格が取り消されている（canceled）。 */
      checking: standingOf(attempts),
      // 安全の確認の問題が残っているか。
      supplement: standingOf(attempts) ? 0 : Math.max(0, ...attempts.filter((a) => a.voided === null && a.result?.passed).map(supplementLeft)),
      name: await s.desk.name(who.id),
    };
  },
  start: async (env, b, who, s, d) => {
    const track = name(b.track);
    // 無料の検定は、申込も支払いもなく始められる。
    const free = await readyFree(freeEnv(d, s), who.id, track);
    const open = (await env.store.attempts(who.id, track)).some((a) => a.submittedAt === null && env.now() < a.endsAt);
    // 新しく始めるときだけ、開始後の返金の条件を見たことを確かめる。続きから受けるときは聞かない。
    if (!open) {
      if (b.terms !== (free ? FREE_START : START).version) throw new CertificationError('conflict', free ? '始める前の説明を確かめてください。' : '始める前に、返金の条件を確かめてください。');
      // 登録を消して入り直した人の待ち時間。今の登録で受けたことがある人は、startAttempt がいつもどおり確かめる。
      const again = (await env.store.attempts(who.id, track)).length === 0;
      const wait = again && who.keys?.length ? await s.desk.cooldown(who.keys, track) : null;
      if (wait !== null && env.now() < wait) throw new CertificationError('too_soon', 'もう一度受けられる時刻が、まだ来ていません。');
    }
    const a = await startAttempt(env, who.id, track);
    if (!open) {
      // 登録の消し方によらず待ち時間を引き継げるように、始めたときに照合用の値だけを置く。時間が過ぎたものは、ここで消す。
      await s.desk.clearCooldowns(env.now());
      const hours = (await env.store.policy(track, a.policyVersion))?.retakeAfterHours ?? 0;
      if (hours) for (const k of who.keys ?? []) await s.desk.setCooldown(k, track, a.startedAt + hours * 3_600_000);
    }
    return { attempt: a.id, total: a.items.length, endsAt: a.endsAt, now: env.now(), answered: a.items.flatMap((x, i) => (x.picked === null ? [] : [i])) };
  },
  question: (env, b, who) => readQuestion(env, id(b.attempt), who.id, int(b.index)),
  answer: async (env, b, who) => { await saveAnswer(env, id(b.attempt), who.id, int(b.index), int(b.choice)); return { saved: true }; },
  submit: async (env, b, who) => {
    const r = await submitAttempt(env, id(b.attempt), who.id);
    const a = (await env.store.attempt(id(b.attempt)))!;
    const [q, p] = [await env.store.qualification(a.track), await env.store.policy(a.track, a.policyVersion)];
    return publicResult(r, q?.study, p?.passRate, p?.safety.field);
  },
  /** 必須の問題に誤りが見つかった人の、追加の確認。費用はかからない。 */
  supplement: (env, b, who) => readSupplement(env, id(b.attempt), who.id),
  'supplement.answer': (env, b, who) => answerSupplement(env, id(b.attempt), who.id, int(b.choice)),
  name: async (_env, b, who, s) => {
    // 合格証を出したあとの名前の変更は、本人確認がいるので運営が行う。
    if ((await s.desk.credentials(who.id)).length) throw new CertificationError('closed', '合格証を出したあとの変更は、連盟へ連絡してください。');
    const n = person(b.name);
    await s.desk.setName(who.id, n);
    return { name: n };
  },
  /** 直前に未登録で受けた結果を、自分のものにする。 */
  'guest.claim': (_env, b, who, s, d) => claimGuest(freeEnv(d, s), who.id, token(b.token)),
  /** 合格の記録とデジタルバッジ。 */
  badge: (_env, b, who, s, d) => badgeOf(freeEnv(d, s), who.id, name(b.track)),
  certificate: async (env, b, who, s, d) => {
    const mine = await env.store.attempt(id(b.attempt));
    if (mine?.candidateId === who.id && await s.free.award(mine.track) === 'badge') throw new CertificationError('closed', 'この検定の正式な合格証は、連盟へお問い合わせください。YOGA AIでは、合格の記録とデジタルバッジを見られます。');
    const holderName = await s.desk.name(who.id);
    const c = await issueCredential(env, id(b.attempt), who.id);
    const already = await s.desk.holder(c.number);
    if (already) return certificateOf(s, c, already);
    if (!holderName) throw new CertificationError('bad_choice', '合格証に入れる氏名を、先に登録してください。');
    // 再発行コードは、この1回だけ見せる。こちらには照合用の値だけを残す。
    const code = Array.from({ length: 16 }, () => CODE[Math.floor(env.random() * CODE.length)]).join('').replace(/(.{4})(?=.)/g, '$1-');
    const holder: Holder = { number: c.number, name: holderName, recoveryHash: await d.hash('code', `${c.number}:${code}`), failed: 0, failedAt: null, hidden: false };
    await s.desk.saveHolder(holder);
    return { ...await certificateOf(s, c, holder), code };
  },
  /** 番号の照会を止める・再開する。 */
  'certificate.hide': async (_env, b, who, s) => { const h = await ownHolder(who, s, b.number); await s.desk.saveHolder({ ...h, hidden: b.on === true }); return { hidden: b.on === true }; },
  /** 合格証の氏名を消す。番号・資格・発行日は残る。 */
  'certificate.forgetName': async (_env, b, who, s) => { const h = await ownHolder(who, s, b.number); await s.desk.saveHolder({ ...h, name: null }); return { name: null }; },
  orders: async (env, _b, who) => ({
    orders: await Promise.all((await env.orders.orders(who.id)).filter((o) => o.status === 'paid' || o.status === 'refunded').map(async (o) => {
      const right = await env.orders.entitlementByOrder(o.id);
      const started = right !== null && (await env.store.attempts(who.id, o.track)).some((a) => a.entitlementId === right.id && a.voided === null);
      return { id: o.id, name: (await env.orders.product(o.productId))?.name, amount: o.amount, status: o.status, paidAt: o.paidAt, until: right?.expiresAt ?? null, receipt: receipt(o.contract), refunding: !!o.refundAskedAt && o.status !== 'refunded', refundFailed: o.attention === 'refund_failed', canCancel: o.status === 'paid' && !started && !o.refundAskedAt && o.attention !== 'refund_failed' && (right === null || env.now() < right.expiresAt) };
    })),
  }),
  cancel: (env, b, who) => cancelOrder(env, who.id, id(b.order)),
  /** 申し込んだときの規約・返金規定・特商法表示の全文。今の規約ではなく、そのときの文を返す。 */
  'order.legal': async (env, b, who) => {
    const o = await env.orders.order(id(b.order));
    const docs = o && o.candidateId === who.id && o.contract ? await env.orders.legal(o.contract.legal) : null;
    if (!docs) throw new OrderError('not_found', '注文が見つかりません。');
    return { docs };
  },
  /** 正会員の確認を頼む。会員番号は、連盟が確かめ終わるまでだけ置く。 */
  'member.ask': async (env, b, who, s) => {
    if (typeof b.memberNo !== 'string' || !/^[A-Za-z0-9-]{1,40}$/.test(b.memberNo.trim())) throw new Bad();
    await s.desk.askMember(who.id, b.memberNo.trim().toUpperCase(), env.now());
    return { asked: true };
  },
};

/** 運営の操作を行い、だれが・いつ・なぜ・前と後の状態を、同じ1回の処理の中で残す。記録できなければ、操作も元に戻る。 */
async function logged<T>(env: OrderEnv, s: Scope, who: Caller, action: string, reason: string, t: Target, work: () => Promise<T>): Promise<T> {
  const before = await s.desk.snapshot(t);
  const done = await work();
  await s.desk.log({ ...t, at: env.now(), by: who.id, action, reason, before, after: await s.desk.snapshot(t) });
  return done;
}
/** 保留・取消しの相手。受験の記録か、（登録を消した人なら）合格番号で指す。 */
async function standingTarget(env: OrderEnv, b: Record<string, unknown>) {
  const c = typeof b.number === 'string' ? await env.store.credentialByNumber(b.number) : null;
  const a = c ? (c.attemptId ? await env.store.attempt(c.attemptId) : null) : await env.store.attempt(id(b.attempt));
  const credential = c ?? (a ? await env.store.credentialByAttempt(a.id) : null);
  if (!a && !credential) throw new CertificationError('not_found', '受験の記録が見つかりません。');
  if (a && (a.submittedAt === null || a.voided)) throw new CertificationError('closed', '終わった受験だけ、保留にできます。');
  return { target: { attempt: a?.id ?? null, credential: credential?.number ?? null }, passed: a ? !!a.result?.passed : true, heldAt: a?.heldAt ?? credential?.heldAt ?? null, held: !!(a?.heldAt ?? credential?.heldAt), canceled: !!(a?.canceledAt ?? credential?.revokedAt) };
}

/** 運営の操作。管理者で、追加の認証も済んだ人だけ。 */
const STAFF: Record<string, Handler> = {
  'staff.attention': async (_env, _b, _who, s) => ({ orders: await s.desk.attention(), events: await s.desk.strayEvents(), refunding: await s.desk.refunding() }),
  /** 注文番号か、決済会社の決済の番号で探す。空なら、新しい注文から並べる。 */
  'staff.find': async (_env, b, _who, s) => { if (b.text === '') return { orders: await s.desk.findOrder('') }; if (typeof b.text !== 'string' || !/^[A-Za-z0-9_-]{6,80}$/.test(b.text.trim())) throw new Bad(); return { orders: await s.desk.findOrder(b.text.trim()) }; },
  /** 1つの注文の、受験の記録と、これまでの運営の操作。答えや点数は出さない。 */
  'staff.attempts': async (_env, b, _who, s) => ({ attempts: await s.desk.attempts(id(b.order)), logs: await s.desk.logs(id(b.order)), /** 受験期限と、止めた時刻。 */ right: (await s.desk.snapshot({ order: id(b.order) })).right ?? null }),
  'staff.refundDuplicate': async (env, b, who, s) => { await logged(env, s, who, 'refundDuplicate', '二重の支払い', { order: id(b.order) }, () => refundDuplicate(env, id(b.order))); return { asked: true }; },
  /** 確かめて、返金などがいらないと決めた注文を、一覧から外す。 */
  'staff.settle': async (env, b, who, s) => {
    const reason = words(b.reason);
    const o = await env.orders.order(id(b.order));
    if (!o) throw new OrderError('not_found', '注文が見つかりません。');
    if (o.attention === 'duplicate_payment' && !o.refundAskedAt) throw new OrderError('not_refundable', '二重の支払いは、重なった分を返金してから外します。');
    await logged(env, s, who, 'settle', reason, { order: o.id }, () => env.orders.saveOrder({ ...o, attention: null }));
    return { settled: true };
  },
  /** 照合の結果。動かすのは staff.reconcile（下の handleRequest）。 */
  'staff.findings': async (_env, _b, _who, s) => s.desk.findings(),
  /** 食い違いを確かめて、対応を終えたとき。注文やお金は動かさない。 */
  'staff.finding': async (env, b, who, s) => {
    const [reason, kind] = [words(b.reason), name(b.kind)];
    if (typeof b.ref !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(b.ref)) throw new Bad();
    const done = await s.desk.settleFinding(id(b.account), kind, b.ref, who.id, env.now());
    if (!done) throw new OrderError('not_found', '食い違いの記録が見つかりません。');
    const what = { kind, ref: b.ref, ...done.detail };
    await s.desk.log({ at: env.now(), by: who.id, action: 'finding', reason, order: done.order, before: { finding: { ...what, resolved: false } }, after: { finding: { ...what, resolved: true } } });
    return { settled: true };
  },
  'staff.members': async (env, _b, _who, s) => {
    const months = (await env.orders.settings('kentei')).memberMinPaidMonths;
    return { requests: await s.desk.memberRequests(), months: months > 24 ? null : months };
  },
  /** 会員サイトと照らした結果を、期限つきで登録する。会員番号の行は、ここで消す。 */
  'staff.member': async (env, b, who, s, d) => {
    const candidateId = id(b.candidate);
    const asked = (await s.desk.memberRequests()).find((r) => r.candidate === candidateId);
    if (!asked) throw new CertificationError('not_found', '確認の依頼が見つかりません。');
    const reason = typeof b.reason === 'string' && b.reason.trim() ? words(b.reason) : '会員の記録と照らした';
    // 会員番号は記録に入れない。前と後の、月数と期限だけを残す。
    const now = async () => { const m = await env.orders.membership(candidateId); return { paidMonths: m.paidMonths, paidThrough: m.paidThrough }; };
    const [before, customer] = [await now(), await env.orders.customer(candidateId)];
    const keep = async (action: string) => s.desk.log({ at: env.now(), by: who.id, action, reason, customer, before, after: await now() });
    if (b.ok !== true) { await s.desk.closeMemberRequest(candidateId); await keep('member.refuse'); return { granted: false }; }
    const paidThrough = int(b.days) * DAY + env.now();
    // 長すぎる期限は入れさせない。会費は毎月なので、長くても40日で見直す。
    if (int(b.days) < 1 || int(b.days) > 40) throw new Bad();
    const done = await s.desk.grantMember({ candidateId, paidMonths: int(b.paidMonths), paidThrough, key: await d.hash('member', asked.memberNo), by: who.id, at: env.now() });
    if (!done) throw new CertificationError('closed', 'この会員番号は、別の登録で使われています。');
    await s.desk.closeMemberRequest(candidateId);
    await keep('member');
    return { granted: true };
  },
  'staff.questions': async (_env, b, _who, s) => ({ questions: await s.desk.bank(name(b.track)) }),
  'staff.review': async (_env, b, who, s) => {
    const decision = DECISIONS.find((x) => x === b.decision);
    if (!decision) throw new Bad();
    const comment = typeof b.comment === 'string' ? b.comment.trim().slice(0, 1000) : '';
    if (decision === 'revise' && !comment) throw new CertificationError('bad_choice', '直してほしいことを書いてください。');
    const hash = words(b.hash);
    // 書き出した記録から戻すときだけ、押した時刻を送る。未来の時刻は受け取らない。
    const file = b.source === 'file';
    const decidedAt = file && typeof b.decidedAt === 'number' && b.decidedAt > 0 && b.decidedAt <= _env.now() ? Math.floor(b.decidedAt) : _env.now();
    if (file && decidedAt !== Math.floor(b.decidedAt as number)) throw new Bad();
    if (!(await s.desk.reviewQuestion({ id: id(b.question), version: int(b.version), hash, decision, comment, by: who.id, approver: person(b.approver), decidedAt, source: file ? 'file' : 'screen' }))) throw new CertificationError('conflict', '問題の版か中身が変わったか、根拠が登録されていません。画面を読み直してください。');
    return { saved: true };
  },
  /** 新しい問題、または直した版を登録する。登録しただけでは試験に出ない。 */
  'staff.addQuestion': async (_env, b, _who, s) => ({ version: await s.desk.addQuestion(newQuestion(b.item)) }),
  'staff.rename': async (env, b, who, s) => {
    const h = (await s.desk.holder(typeof b.number === 'string' ? b.number : '')) ?? fail404();
    await s.desk.saveHolder({ ...h, name: person(b.name) });
    // 氏名そのものは、消せない記録に入れない。
    await s.desk.log({ at: env.now(), by: who.id, action: 'rename', reason: words(b.reason), credential: h.number, before: { named: h.name !== null }, after: { named: true } });
    return { saved: true };
  },
  'staff.refund': async (env, b, who, s) => {
    const reason = words(b.reason);
    await logged(env, s, who, b.force === true ? 'refund.force' : 'refund', reason, { order: id(b.order) }, () => requestRefund(env, id(b.order), b.force === true));
    return { asked: true };
  },
  /** 失敗した返金を、もう一度頼む。 */
  'staff.refundAgain': async (env, b, who, s) => { await logged(env, s, who, 'refundAgain', words(b.reason), { order: id(b.order) }, () => retryRefund(env, id(b.order))); return { asked: true }; },
  /** 返金が失敗した人を、受験できる状態に戻す。 */
  'staff.restoreRight': (env, b, who, s) => logged(env, s, who, 'restoreRight', words(b.reason), { order: id(b.order) }, () => restoreRight(env, id(b.order))),
  /** 受験権が付くのが遅れた、長い障害があったなど。使えなかった分だけ、期限を延ばす。 */
  'staff.extend': async (env, b, who, s) => {
    const [reason, days] = [words(b.reason), int(b.days)];
    if (days < 1 || days > 90) throw new Bad();
    const right = await env.orders.entitlementByOrder(id(b.order));
    if (!right || right.revokedAt !== null) throw new OrderError('not_found', '延ばせる受験権がありません。');
    const until = endOfDay(Math.max(right.expiresAt - 1, env.now()) + days * DAY);
    await logged(env, s, who, 'extend', `${days}日：${reason}`, { order: id(b.order) }, () => s.desk.extendRight(right.id, until));
    return { until };
  },
  /** 障害で受けられなかった受験を無効にし、回数を戻す。期限が近ければ、14日は受けられるように延ばす。 */
  'staff.void': async (env, b, who, s) => {
    const [attempt, reason] = [id(b.attempt), words(b.reason)];
    await logged(env, s, who, 'void', reason, { attempt }, async () => {
      await voidAttempt(env, attempt, who.id, reason);
      await s.desk.extendRight((await env.store.attempt(attempt))!.entitlementId, expiryOf(env.now(), 14, 'day_end'));
    });
    return { voided: true };
  },
  /** 結果を保留にする、保留をやめる。保留の間は、合否も合格証も出さず、番号の照会は「確認中」になる。得点は変えない。 */
  'staff.hold': async (env, b, who, s) => {
    const [reason, on, x] = [words(b.reason), b.on === true, await standingTarget(env, b)];
    if (x.canceled) throw new CertificationError('closed', '合格を取り消したあとです。先に、取消しを戻してください。');
    if (x.held === on) return { held: on };
    await logged(env, s, who, on ? 'hold' : 'release', reason, x.target, async () => {
      await s.desk.setStanding(x.target, on ? env.now() : null, null);
      // 本人に責任がなかったときは、保留していた分の期限を延ばし、解除のあと少なくとも14日を確保する。合格した人は、もう受けないので要らない。
      const a = !on && b.blameless === true && x.target.attempt ? await env.store.attempt(x.target.attempt) : null;
      const right = a && !x.passed ? (await env.store.entitlements(a.candidateId, a.track)).find((e) => e.id === a.entitlementId && e.revokedAt === null) : null;
      if (right) await s.desk.extendRight(right.id, extended(right.expiresAt, x.heldAt ?? env.now(), env.now()));
    });
    return { held: on };
  },
  /** 合格を取り消す、取消しを戻す。いきなりは取り消せない。先に保留にして、本人の説明を受けてから決める。戻したときは、保留に戻る。 */
  'staff.cancelPass': async (env, b, who, s) => {
    const [reason, on, x] = [words(b.reason), b.on === true, await standingTarget(env, b)];
    if (x.canceled === on) return { canceled: on };
    if (on && !x.held) throw new CertificationError('closed', '先に、結果を保留にしてください。');
    if (on && !x.passed) throw new CertificationError('not_passed', '合格の記録がありません。');
    await logged(env, s, who, on ? 'cancelPass' : 'restorePass', reason, x.target, () => s.desk.setStanding(x.target, x.heldAt ?? env.now(), on ? env.now() : null));
    return { canceled: on };
  },
  'staff.regrade': async (env, b, who, s) => {
    const changed = await regradeQuestion(env, id(b.question), int(b.version), who.id, words(b.reason));
    const done = { changed: changed.length, nowPassed: changed.filter((x) => x.nowPassed).length };
    // 1人ずつの前の結果は、受験の記録（history）に残る。
    await s.desk.log({ at: env.now(), by: who.id, action: 'regrade', reason: words(b.reason), before: { question: b.question, version: b.version }, after: done });
    return done;
  },
};

function newQuestion(v: unknown): NewQuestion {
  const q = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const text = (x: unknown, max: number): string => { if (typeof x !== 'string' || !x.trim() || x.length > max) throw new Bad(); return x.trim(); };
  const list = (x: unknown, max: number): string[] => { if (!Array.isArray(x) || x.length > max) throw new Bad(); return x.map((y) => text(y, 400)); };
  const choices = list(q.choices, 6);
  const answer = int(q.answer);
  if (choices.length < 2 || new Set(choices).size !== choices.length || answer >= choices.length) throw new Bad();
  const critical = q.critical === null || q.critical === undefined ? null : text(q.critical, 20);
  if (critical !== null && !Object.prototype.hasOwnProperty.call(CRITICAL_TOPICS, critical)) throw new Bad();
  const details = (q.details && typeof q.details === 'object' && !Array.isArray(q.details) ? q.details : {}) as Record<string, unknown>;
  return { id: id(q.id), track: name(q.track), field: text(q.field, 40), text: text(q.text, 600), choices, answer, critical, group: q.group ? text(q.group, 40) : null, materialsReady: q.materialsReady === true, evidence: list(q.evidence, 12), details };
}

/** 運営の操作を、本人の操作（試験の開始、合格証の発行など）と順番に行うための鍵。だれの記録か分からなければ、運営の人の番号を使う。 */
async function ownerOf(s: Scope, b: Record<string, unknown>): Promise<string | null> {
  const known = (v: unknown): v is string => typeof v === 'string' && UUID.test(v);
  if (known(b.order)) return (await s.orders.order(b.order))?.candidateId ?? `order-${b.order}`;
  if (known(b.attempt)) return (await s.store.attempt(b.attempt))?.candidateId ?? null;
  if (typeof b.number === 'string') return (await s.store.credentialByNumber(b.number))?.candidateId ?? null;
  return known(b.candidate) ? b.candidate : null;
}
const envOf = (d: Deps, s: Scope): OrderEnv => ({ store: s.store, orders: s.orders, pay: d.pay, now: d.now, random: d.random, newId: d.newId });
/** あとでやり直せるものは409、できないものは400。 */
const LATER = new Set(['conflict', 'too_soon']);
/** 登録しなくても使える、無料の検定の操作。 */
const GUEST: Record<string, (e: FreeEnv, b: Record<string, unknown>, visitor: string) => Promise<unknown>> = {
  'guest.start': (e, b, visitor) => guestStart(e, name(b.track), visitor, b.terms),
  'guest.question': (e, b) => guestQuestion(e, token(b.token), id(b.attempt), int(b.index)),
  'guest.answer': (e, b) => guestAnswer(e, token(b.token), id(b.attempt), int(b.index), int(b.choice)),
  'guest.submit': (e, b) => guestSubmit(e, token(b.token), id(b.attempt)),
};

export async function handleRequest(d: Deps, who: Caller | null, body: unknown, /** つなぎ元の照合用の値。元のアドレスは渡さない。 */ visitor = ''): Promise<Reply> {
  const b = (body && typeof body === 'object' && !Array.isArray(body) ? body : {}) as Record<string, unknown>;
  const action = typeof b.action === 'string' ? b.action : '';
  try {
    // 番号の確認だけは、だれでもできる。
    if (action === 'verify') {
      if (typeof b.number !== 'string' || b.number.length > 40) throw new Bad();
      const found = await d.locked('verify', async (s) => {
        const v = await verifyCredential({ store: s.store, now: d.now }, b.number as string);
        // 本人の求めで照会を止めた番号は、無い番号と同じ答えにする。
        if (v.status === 'not_found' || (await s.desk.holder(v.number))?.hidden) return { status: 'not_found' };
        const q = await s.store.qualification(v.track);
        return { ...v, name: q?.name, certifier: q?.certifier };
      });
      return { status: 200, body: found };
    }
    // 規約・返金規定・特商法表示と、募集ページの数字。登録しなくても読める。
    if (action === 'legal') {
      const product = name(b.product);
      const found = await d.locked(`legal-${d.newId()}`, async (s) => {
        const { sale, approved } = await saleOf({ store: s.store, orders: s.orders, now: d.now }, product, d.live);
        const { product: p, exam, general, member, memberMonths, memberOnce, memberFee, title } = sale;
        return { docs: legalDocs(sale), open: sale.account === true && !(d.live && gaps(sale, approved).length), facts: { title, certifier: sale.parties.certifier, exam, attempts: p.attempts, days: p.windowDays, general, member, memberMonths, memberOnce, memberFee, dayEnd: p.expiryRule === 'day_end' } };
      });
      return { status: 200, body: found };
    }
    // 登録を消したあとでも、合格番号と再発行コードがあれば、合格証を出し直せる。
    if (action === 'recover') return { status: 200, body: await recover(d, b) };
    if (Object.prototype.hasOwnProperty.call(GUEST, action)) {
      // つなぎ元が分からないときは始めない（作りすぎを止められないため）。
      if (!/^[0-9a-f]{64}$/.test(visitor)) throw new Bad();
      return { status: 200, body: await d.locked(`guest-${visitor}`, (s) => GUEST[action](freeEnv(d, s), b, visitor)) };
    }
    if (!who) return { status: 401, body: { error: 'ログインしてください。' } };
    // 照合は、決済会社への問い合わせの間にDBを止めないよう、自分で区切りながら進める。
    if (action === 'staff.reconcile' && who.admin && who.mfa) return { status: 200, body: { runs: await reconcileAll(d, who.id) } };
    const staff = Object.prototype.hasOwnProperty.call(STAFF, action) ? STAFF[action] : null;
    if ((staff || action.startsWith('staff.')) && !(who.admin && who.mfa)) return { status: 403, body: { error: 'この操作はできません。' } };
    const run = staff ?? (Object.prototype.hasOwnProperty.call(MEMBER, action) ? MEMBER[action] : null);
    if (!run) throw new Bad();
    const owner = staff ? await d.locked(`staff-${who.id}`, (s) => ownerOf(s, b)) : null;
    return { status: 200, body: await d.locked(owner ?? who.id, (s) => run(envOf(d, s), b, who, s, d)) };
  } catch (e) {
    if (e instanceof Bad) return { status: 400, body: { error: '送られた内容が正しくありません。' } };
    if (e instanceof CertificationError || e instanceof OrderError) return { status: LATER.has(e.code) ? 409 : 400, body: { error: e.message, code: e.code } };
    throw e;
  }
}

async function recover(d: Deps, b: Record<string, unknown>) {
  if (typeof b.number !== 'string' || typeof b.code !== 'string' || b.number.length > 40 || b.code.length > 40) throw new Bad();
  const number = b.number.trim().toUpperCase();
  const code = b.code.trim().toUpperCase();
  const done = await d.locked(`recover-${number}`, async (s) => {
    const [c, h] = [await s.store.credentialByNumber(number), await s.desk.holder(number)];
    if (!c || !h) return null;
    // 5回続けて違ったら、1日待ってもらう。
    const now = d.now();
    const failed = h.failedAt !== null && now - h.failedAt < DAY ? h.failed : 0;
    if (failed >= 5) return null;
    if ((await d.hash('code', `${number}:${code}`)) !== h.recoveryHash) { await s.desk.saveHolder({ ...h, failed: failed + 1, failedAt: now }); return null; }
    if (c.heldAt || c.revokedAt) throw new CertificationError('checking', c.revokedAt ? 'この合格は、取り消されています。くわしくは、連盟へ連絡してください。' : 'この合格の記録を、連盟が確認しています。確認が終わるまでお待ちください。');
    const next = { ...h, failed: 0, failedAt: null, ...(b.hide === true || b.hide === false ? { hidden: b.hide } : {}), ...(b.forgetName === true ? { name: null } : {}) };
    await s.desk.saveHolder(next);
    return certificateOf(s, c, next);
  });
  // 番号が無いのか、コードが違うのか、待ち時間なのかは区別して教えない。
  if (!done) throw new CertificationError('not_found', '番号か再発行コードが違います。続けて間違えると、1日待っていただきます。');
  return done;
}

/** 署名を確かめたあとの、決済会社からの知らせ。 */
export async function handleWebhook(d: Deps, event: PaymentEvent): Promise<Reply> {
  // だれの注文かを先に調べ、その人の操作と順番に行う。
  const order = await d.locked(`order-${event.orderId}`, (s) => s.orders.order(event.orderId));
  if (!order) {
    // この口座に、注文の分からない入金や返金があった。運営の一覧に出す。
    await d.locked(`order-${event.orderId}`, (s) => s.orders.markEvent(event, 'unknown_order', null));
    return { status: 200, body: { outcome: 'unknown_order' } };
  }
  // 登録を消した人の注文は、人の番号が無い。注文の番号で順番を守り、返金の記録は最後まで残す。
  return { status: 200, body: { outcome: await d.locked(order.candidateId ?? `order-${order.id}`, (s) => handlePaymentEvent(envOf(d, s), event)) } };
}

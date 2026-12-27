/*
  2026-12-27: 正会員の会費と、教材・受験の権限を、別々に持つための試作。どこからも呼ばない。通信も、決済の操作もしない。
  もとは、前の仕組みで実際に起きた問題（会費の二重徴収、退会後の課金、別の教材の権限が消える、など）。

  守ること
  - 検定の申込みは、会費の契約を作らない。会費の契約は、本人が入会を申し込んだときだけ。
  - 会費の契約は1人1つ。検定をいくつ買っても増えない。
  - 権限は「何によって付いたか」と組で持つ。返金や退会では、その注文・その契約で付いた権限だけを止める。
  - 退会、返金、継続課金の停止は別の処理。決済会社の側で確かめられるまで「完了」と言わない。
  - 支払いの失敗だけで、退会にしない。
*/
const DAY = 86_400_000;

export type Provider = 'stripe' | 'paypal' | 'stores';
/** 決済会社の側の状態。unknown は、まだ確かめられていない。 */
export type Remote = 'trialing' | 'incomplete' | 'active' | 'past_due' | 'unpaid' | 'paused' | 'canceled' | 'unknown';
export interface Contract {
  id: string; customer: string; provider: Provider;
  remote: Remote; checkedAt: number;
  /** 会費を払ってある期間の終わり。無料の間は null。 */
  paidUntil: number | null;
  failedAt: number | null; nextTryAt: number | null;
  /** 本人が退会を申し込んだ時刻。終わりの日は endsAt。 */
  leaveAskedAt: number | null; endsAt: number | null;
  endedAt: number | null;
  /** 連盟が決めた休会と資格停止。支払いの状態とは別。 */
  onLeave: boolean; suspended: boolean;
  /** 前の契約。再入会のときに入れる。 */
  previous: string | null;
}
export interface Charge {
  id: string; customer: string; contract: string | null; order: string | null;
  /** 会費の対象の月（例 2027-05）。 */
  month: string | null;
  at: number; amount: number;
  state: 'paid' | 'failed' | 'refund_asked' | 'refunded' | 'refund_failed';
}
export type From = { order: string } | { contract: string } | { office: string };
export interface Grant { id: string; customer: string; item: string; from: From; until: number | null; stoppedAt: number | null }

// ───────── 状態 ─────────
export type Phase = '無料期間中' | '有料会員' | '支払処理中' | '決済失敗' | '再請求中' | '解約予約' | '契約終了' | '休会' | '資格停止' | '未払い' | '確認が必要';
export const GRACE_DAYS = 10;
export function phase(c: Contract, now: number): Phase {
  if (c.suspended) return '資格停止';
  if (c.endedAt !== null) return c.remote === 'canceled' ? '契約終了' : '確認が必要';
  if (c.remote === 'canceled' || c.remote === 'unknown') return '確認が必要';
  if (c.onLeave) return '休会';
  if (c.remote === 'incomplete') return '支払処理中';
  if (c.failedAt !== null) return now >= c.failedAt + GRACE_DAYS * DAY || c.remote === 'unpaid' ? '未払い' : c.nextTryAt !== null ? '再請求中' : '決済失敗';
  if (c.leaveAskedAt !== null) return '解約予約';
  return c.remote === 'trialing' ? '無料期間中' : '有料会員';
}
/** 正会員の特典を使えるか。払ってある期間は、解約予約のあとも使える。 */
export const entitled = (c: Contract, now: number) => ['無料期間中', '有料会員', '再請求中', '決済失敗', '解約予約'].includes(phase(c, now));

// ───────── 入会 ─────────
/** 決済会社の側で終わったと確かめられるまでは、生きている契約として扱う。 */
export const live = (c: Contract) => c.remote !== 'canceled';
export type Join = 'ok' | 'has_contract' | 'ask_office';
export function canJoin(contracts: Contract[], customer: string, answer: 'no' | 'yes' | 'not_sure'): Join {
  if (contracts.some((c) => c.customer === customer && live(c))) return 'has_contract';
  return answer === 'no' ? 'ok' : 'ask_office';
}

// ───────── 権限 ─────────
const key = (f: From) => JSON.stringify(f);
export const has = (grants: Grant[], customer: string, item: string, now: number) => grants.some((g) => g.customer === customer && g.item === item && g.stoppedAt === null && (g.until === null || now < g.until));
/** この注文、この契約で付いた権限だけを止める。同じ教材でも、別の注文で付いた分は残る。 */
export const stopFrom = (grants: Grant[], from: From, now: number): Grant[] => grants.map((g) => (g.stoppedAt === null && key(g.from) === key(from) ? { ...g, stoppedAt: now } : g));

// ───────── 退会と返金の完了 ─────────
export interface Closing { contract: string | null; refund: string[] }
export interface Step { step: string; done: boolean }
/** 全部が done になるまで、画面で「完了」と言わない。 */
export function closingSteps(x: Closing, contracts: Contract[], charges: Charge[]): { steps: Step[]; done: boolean } {
  const c = x.contract === null ? null : contracts.find((y) => y.id === x.contract);
  const steps: Step[] = [
    ...(x.contract === null ? [] : [
      { step: '決済会社の継続課金が止まったことを確かめた', done: c?.remote === 'canceled' },
      { step: 'YOGA AIの会費の契約を終えた', done: !!c && c.endedAt !== null },
    ]),
    ...x.refund.map((id) => ({ step: `返金が終わったことを確かめた（${id}）`, done: charges.find((y) => y.id === id)?.state === 'refunded' })),
  ];
  return { steps, done: steps.length > 0 && steps.every((s) => s.done) };
}

// ───────── 支払いの失敗への対応 ─────────
export type Notice = 'カードの更新をお願いする' | 'もう一度お願いする' | '特典が止まることを知らせる' | '特典を止め、連盟へ知らせる';
/** その日にすること。退会にはしない。もう払ってあれば何もしない。 */
export function dunning(c: Contract, now: number): Notice | null {
  if (c.failedAt === null || c.endedAt !== null || c.leaveAskedAt !== null) return null;
  const day = Math.floor((now - c.failedAt) / DAY);
  return ({ 0: 'カードの更新をお願いする', 5: 'もう一度お願いする', 8: '特典が止まることを知らせる', [GRACE_DAYS]: '特典を止め、連盟へ知らせる' } as Record<number, Notice>)[day] ?? null;
}
/** 支払いが戻った。同じ契約のまま続ける。新しい契約は作らない。 */
export const recovered = (c: Contract, paidUntil: number, now: number): Contract => ({ ...c, remote: 'active', failedAt: null, nextTryAt: null, paidUntil, checkedAt: now });

// ───────── 運営が毎日見る確認の一覧 ─────────
export interface OrderView { id: string; customer: string | null; status: 'pending' | 'paid' | 'refunded'; paidAt: number | null; hasRight: boolean; attention: string | null; refundAskedAt: number | null }
export interface Snapshot {
  contracts: Contract[]; charges: Charge[]; orders: OrderView[]; grants: Grant[];
  /** 会員なら使えるはずの教材。 */
  memberItems: string[];
  passed: { customer: string; track: string; at: number; certificate: string | null; named: boolean }[];
  /** 同じ人かもしれない登録の組。まとめるのは人が確かめてから。 */
  maybeSame: [string, string][];
}
export type Check = '決済エラー' | '未回収金' | '二重決済の可能性' | '退会後も有効な決済契約' | '決済済みだが受験できない注文' | '支払済みだが教材を閲覧できない会員' | '返金処理中' | '返金後に課金が発生' | '合格済みだが合格証が発行されていない人' | '複数アカウントの確認が必要';
export function checks(s: Snapshot, now: number): Record<Check, string[]> {
  const uniq = (x: string[]) => [...new Set(x)].sort();
  const paid = s.charges.filter((c) => c.state !== 'failed');
  const months = new Map<string, string[]>();
  for (const c of paid) if (c.month && c.state === 'paid') months.set(`${c.customer} ${c.month}`, [...(months.get(`${c.customer} ${c.month}`) ?? []), c.id]);
  const lives = new Map<string, string[]>();
  for (const c of s.contracts) if (live(c)) lives.set(c.customer, [...(lives.get(c.customer) ?? []), c.id]);
  const recoveredBy = (f: Charge) => paid.some((c) => c.customer === f.customer && c.month === f.month && c.month !== null);
  return {
    '決済エラー': uniq(s.contracts.filter((c) => c.failedAt !== null && c.endedAt === null).map((c) => c.id)),
    '未回収金': uniq(s.charges.filter((c) => c.state === 'failed' && c.month !== null && !recoveredBy(c)).map((c) => `${c.customer} ${c.month} ${c.amount}円`)),
    '二重決済の可能性': uniq([...[...months.values()].filter((x) => x.length > 1).flat(), ...[...lives.values()].filter((x) => x.length > 1).flat(), ...s.orders.filter((o) => o.attention === 'duplicate_payment').map((o) => o.id)]),
    // 休会なのに課金が続く契約と、決済会社の側だけが終わった契約（反対向きの不一致）も、同じところで知らせる。
    '退会後も有効な決済契約': uniq([
      ...s.contracts.filter((c) => c.endedAt !== null && c.remote !== 'canceled').map((c) => c.id),
      ...s.contracts.filter((c) => c.endedAt === null && c.onLeave && c.remote !== 'paused' && c.remote !== 'canceled').map((c) => `${c.id}（休会中なのに課金が続く）`),
      ...s.contracts.filter((c) => c.endedAt === null && c.remote === 'canceled').map((c) => `${c.id}（決済会社の側だけ終わっている）`),
    ]),
    '決済済みだが受験できない注文': uniq(s.orders.filter((o) => o.status === 'paid' && !o.hasRight && o.refundAskedAt === null).map((o) => o.id)),
    '支払済みだが教材を閲覧できない会員': uniq(s.contracts.filter((c) => entitled(c, now) && s.memberItems.some((i) => !has(s.grants, c.customer, i, now))).map((c) => c.customer)),
    '返金処理中': uniq([...s.charges.filter((c) => c.state === 'refund_asked' || c.state === 'refund_failed').map((c) => c.id), ...s.orders.filter((o) => o.refundAskedAt !== null && o.status !== 'refunded').map((o) => o.id)]),
    // 会費を返したあと、同じ契約からまた課金された。
    '返金後に課金が発生': uniq(paid.filter((c) => c.contract !== null && c.state === 'paid' && s.charges.some((r) => r.contract === c.contract && (r.state === 'refunded' || r.state === 'refund_asked') && r.at < c.at)).map((c) => c.id)),
    '合格済みだが合格証が発行されていない人': uniq(s.passed.filter((p) => p.certificate === null).map((p) => `${p.customer} ${p.track}${p.named ? '' : '（氏名の登録待ち）'}`)),
    '複数アカウントの確認が必要': uniq(s.maybeSame.map((x) => x.join(' と '))),
  };
}

// ───────── 過去の合格の記録 ─────────
/** 記録の出どころ。自己入力の点数は、システムの採点と同じには扱わない。 */
export type Origin = 'システムの採点' | '連盟が原本で確認' | '連盟の一覧だけ' | '本人の自己入力';
export const trusted = (o: Origin) => o === 'システムの採点' || o === '連盟が原本で確認';

// ───────── 退会の理由 ─────────
export const LEAVE_REASONS = ['資格取得という目的を達成した', '会員特典のメリットを感じなかった', '料金が負担になった', '資格を活用できなかった', '練習を続けられなかった', '次の資格や学習に進みたかった', '他のサービスを利用する', '決済上の問題', 'その他'] as const;
/** 任意。知らない答えは捨てるだけで、退会は止めない。 */
export const leaveReasons = (x: unknown): string[] => (Array.isArray(x) ? LEAVE_REASONS.filter((r) => x.includes(r)) : []);

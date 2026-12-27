/*
  2026-12-27: 連盟の正会員と、YOGA AIの登録を結び付ける仕組みと、権限の判断（試作）。
  まだどこからも呼んでいない。通信もしない。架空の会員だけで試している。

  守ること
  - 今の会費の支払い（PayPal・STORES）には触れない。ここから支払いを始めたり止めたりしない。
  - 会員番号やログインIDを知っているだけでは、本人と認めない。連盟に登録ずみの連絡先へ届いた1回だけのコードを、本人がYOGA AIに入れて初めて結び付ける。
    （会員システムのAPIは、パスワードを確かめない。最初に送った認証キーがそのまま登録されるため、これだけに頼ると他人が先に結び付けられる。）
  - 「今、正会員か」「会費を払ったことがあるか」「合格したか」「今、活動を認められているか」は、別々の事実として持つ。1つの段階（無料・有料）にまとめない。
  - 分からないときは、特典を新しく始めない。通信の失敗だけで、今ある特典を急に止めることもしない。
*/

export type Source = 'donmeru' | 'stores' | 'office';
const DAY = 86_400_000;

// ───────── 会員システムの答えを読む ─────────
/** APIの答えのうち、使うものだけ。備考と秘密のページは、個人のメモが入りうるので受け取らない。 */
export interface ApiReply { errorId: number; statusId?: string; until?: string }
export type Reading =
  | { kind: 'valid'; until: number; statusId: string }
  | { kind: 'expired' | 'left' }
  /** 結び付けが壊れている。本人か連盟がもう一度つなぐ。 */
  | { kind: 'broken' }
  /** 通信の失敗、知らない番号。会員の状態は分からない。 */
  | { kind: 'unknown' };

/** 有効期限は日付だけで届く。その日の終わり（日本時間）までを有効とする。 */
export function endOfDay(date: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const t = Date.parse(`${date}T00:00:00+09:00`);
  return Number.isNaN(t) || new Date(t + 9 * 3_600_000).toISOString().slice(0, 10) !== date ? null : t + DAY;
}
export function readReply(r: ApiReply | null): Reading {
  if (!r) return { kind: 'unknown' };
  if (r.errorId === 103) return { kind: 'left' };
  if (r.errorId === 104) return { kind: 'expired' };
  if (r.errorId === 100 || r.errorId === 101 || r.errorId === 102) return { kind: 'broken' };
  const until = r.errorId === 999 && r.until ? endOfDay(r.until) : null;
  return until === null || !r.statusId ? { kind: 'unknown' } : { kind: 'valid', until, statusId: r.statusId };
}

// ───────── 結び付け ─────────
export interface Request {
  id: string; userId: string; source: Source;
  /** 会員番号から作った、元に戻せない照合用の値。番号そのものは、連盟の人が確かめ終わったら消す。 */
  memberKey: string;
  askedAt: number;
  codeHash: string | null; codeUntil: number | null; tries: number;
}
export interface Link {
  id: string; userId: string; source: Source; memberKey: string; linkedAt: number;
  state: 'valid' | 'expired' | 'left' | 'broken';
  until: number | null;
  /** 最後に状態を確かめられた時刻。通信の失敗では進めない。 */
  checkedAt: number;
  /** 会費の支払いを確かめた時刻。無料の月だけの人は null。 */
  feePaidAt: number | null;
  feePaidBy: 'office' | 'renewal' | null;
}
export class LinkError extends Error {
  constructor(readonly code: 'taken' | 'no_code' | 'code_expired' | 'wrong_code' | 'locked', message: string) { super(message); }
}
const fail = (code: LinkError['code'], message: string): never => { throw new LinkError(code, message); };

export const CODE_DAYS = 7;
export const CODE_TRIES = 5;
/** 連盟が会員名簿で番号を見つけたあと、登録ずみの連絡先へ送るコードを作る。送るのは連盟の人。YOGA AIの画面には出さない。 */
export function issueCode(r: Request, codeHash: string, now: number): Request {
  return { ...r, codeHash, codeUntil: now + CODE_DAYS * DAY, tries: 0 };
}
/** 本人がコードを入れる。合わなければ、回数を1つ進めたものを返す（呼び出す側が必ず保存する）。 */
export function tryCode(r: Request, hash: string, now: number): { ok: boolean; request: Request } {
  if (!r.codeHash || r.codeUntil === null) return fail('no_code', '連盟からのコードを待ってください。');
  if (r.tries >= CODE_TRIES) return fail('locked', 'コードを続けて間違えました。もう一度、確認を申し込んでください。');
  if (now >= r.codeUntil) return fail('code_expired', 'コードの期限が切れました。もう一度、確認を申し込んでください。');
  const ok = r.codeHash === hash;
  return { ok, request: { ...r, tries: ok ? r.tries : r.tries + 1 } };
}
/** 1つの会員資格は、1つの登録にだけ結び付ける。 */
export function linkFrom(r: Request, others: Link[], first: { until: number; feePaid: boolean }, now: number, id: string): Link {
  if (others.some((l) => l.source === r.source && l.memberKey === r.memberKey && l.userId !== r.userId)) return fail('taken', 'この会員資格は、別の登録に結び付いています。連盟へ連絡してください。');
  return { id, userId: r.userId, source: r.source, memberKey: r.memberKey, linkedAt: now, state: first.until > now ? 'valid' : 'expired', until: first.until, checkedAt: now, feePaidAt: first.feePaid ? now : null, feePaidBy: first.feePaid ? 'office' : null };
}

/** 毎日の照合の結果を反映する。 */
export function applyReading(l: Link, r: Reading, now: number): Link {
  if (r.kind === 'unknown') return l;
  if (r.kind !== 'valid') return { ...l, state: r.kind, checkedAt: now };
  // 有効期限は次回の支払日。結び付けたあとに先へ延びたら、会費の引き落としが成功したとみなす。
  // 連盟の人が手で延ばした場合と区別できるかは、システム会社に確認中。確認がとれるまで auto は使わない。
  const renewed = l.until !== null && l.state !== 'left' && r.until - l.until >= 20 * DAY;
  return { ...l, state: 'valid', until: r.until, checkedAt: now, ...(l.feePaidAt === null && renewed ? { feePaidAt: now, feePaidBy: 'renewal' as const } : {}) };
}

// ───────── 今の状態 ─────────
export interface Rules {
  /** 引き落としの失敗のあと、PayPalが自動でやり直す間は特典を続ける日数。 */
  graceDays: number;
  /** 照合できない日が続いても、特典を続ける日数。 */
  staleDays: number;
  /** 期限の自動延長を、会費の支払いの証拠として使うか。システム会社の確認がとれるまで false。 */
  trustRenewal: boolean;
}
export const RULES: Rules = { graceDays: 10, staleDays: 3, trustRenewal: false };
export interface MemberState { member: boolean; grace: boolean; feePaid: boolean; until: number | null; /** 2つの窓口で会費を払っている恐れ。連盟が確かめる。 */ double: boolean }

export function memberState(links: Link[], now: number, rules: Rules = RULES): MemberState {
  const strict = links.filter((l) => l.state === 'valid' && l.until !== null && now < l.until && (l.source !== 'donmeru' || now - l.checkedAt <= rules.staleDays * DAY));
  const soft = links.filter((l) => (l.state === 'valid' || l.state === 'expired') && l.until !== null && now < l.until + rules.graceDays * DAY && now - l.checkedAt <= (rules.graceDays + rules.staleDays) * DAY);
  const paid = (l: Link) => l.feePaidAt !== null && (l.feePaidBy === 'office' || rules.trustRenewal);
  return {
    member: strict.length > 0 || soft.length > 0,
    grace: strict.length === 0 && soft.length > 0,
    // 割引は、期限の中で、会費の支払いを確かめた人だけ。猶予の間は使えない。
    feePaid: strict.some(paid),
    until: soft.length ? Math.max(...soft.map((l) => l.until!)) : null,
    double: new Set(strict.filter((l) => l.source !== 'office').map((l) => l.source)).size > 1,
  };
}

// ───────── 権限 ─────────
/** その人について分かっている事実。どれも別々に増えたり減ったりする。 */
export interface Facts {
  signedIn: boolean;
  links: Link[];
  /** 合格した事実。正会員をやめても消えない。 */
  passed: { track: string; at: number }[];
  /** 今の活動認定。 */
  active: { track: string; until: number }[];
  /** 管理者の印と、追加の認証（MFA）が済んだか。 */
  admin: boolean; mfa: boolean;
}
export type Need = 'anyone' | 'account' | 'member' | 'member_fee_paid' | 'staff' | { passed: string } | { active: string };
export interface Feature { id: string; label: string; /** どれか1つを満たせば使える。 */ any: Need[]; /** まだ提供していないものは false。画面で「使えます」と言わない。 */ ready: boolean }

/** 正会員向けサービスの表。新しいサービスは、ここに1行足す。ready は、実際に使えるようになってから true にする。 */
export const FEATURES: Feature[] = [
  { id: 'ai.more', label: 'AI先生の利用回数の拡大', any: ['member'], ready: false },
  { id: 'drill.full', label: '完全版ドリル', any: ['member'], ready: false },
  { id: 'exam.mock', label: '模擬試験', any: ['member'], ready: false },
  { id: 'plan.personal', label: '個別学習プログラム', any: ['member'], ready: false },
  { id: 'library.pro', label: '専門教材と専門図鑑', any: ['member'], ready: false },
  { id: 'price.exam', label: '検定受験料の割引', any: ['member_fee_paid'], ready: false },
  { id: 'education', label: '継続教育', any: ['member', { active: 'manager' }], ready: false },
  { id: 'teacher.tools', label: '指導者向けサービス', any: [{ active: 'manager' }], ready: false },
  { id: 'admin', label: '管理画面', any: ['staff'], ready: true },
];
const meets = (n: Need, f: Facts, m: MemberState, now: number): boolean => {
  if (n === 'anyone') return true;
  if (!f.signedIn) return false;
  if (n === 'account') return true;
  if (n === 'member') return m.member;
  if (n === 'member_fee_paid') return m.feePaid;
  if (n === 'staff') return f.admin && f.mfa;
  return 'passed' in n ? f.passed.some((p) => p.track === n.passed) : f.active.some((a) => a.track === n.active && now < a.until);
};
/** 使えるか。判断はいつもサーバーで行い、画面には結果だけを渡す。 */
export function can(id: string, f: Facts, now: number, rules: Rules = RULES, features: Feature[] = FEATURES): boolean {
  const x = features.find((y) => y.id === id);
  return !!x && x.ready && x.any.some((n) => meets(n, f, memberState(f.links, now, rules), now));
}

export type Badge = '未登録' | 'YOGA AI無料会員' | '全日本ヨガ連盟正会員' | '資格取得者' | '活動認定' | '管理者';
/** 画面に出す区分。同じ人に、いくつも付く。 */
export function badges(f: Facts, now: number, rules: Rules = RULES): Badge[] {
  if (!f.signedIn) return ['未登録'];
  const m = memberState(f.links, now, rules);
  return ['YOGA AI無料会員', ...(m.member ? ['全日本ヨガ連盟正会員' as const] : []), ...(f.passed.length ? ['資格取得者' as const] : []), ...(f.active.some((a) => now < a.until) ? ['活動認定' as const] : []), ...(f.admin ? ['管理者' as const] : [])];
}

/** 入会の案内を出してよいか。すでに会員の人と、確認の途中の人には出さない（二重の会費を防ぐ）。 */
export function joinOffer(f: Facts, pending: boolean, now: number, rules: Rules = RULES): 'show' | 'already' | 'checking' | 'ask_first' {
  if (memberState(f.links, now, rules).member) return 'already';
  if (pending) return 'checking';
  // 前に会員だった人、結び付けの壊れた人は、支払いが続いている恐れがある。先に連盟が確かめる。
  return f.links.length ? 'ask_first' : 'show';
}

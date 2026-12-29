import { CertificationError, publicResult, readQuestion, saveAnswer, standingOf, startAttempt, submitAttempt, usableEntitlement, type Env, type Track } from './certification.ts';

/*
  2026-12-28: 無料の検定（試作）。試験・採点・問題は、有料の検定と同じ certification.ts を使う。

  守ること
  - 未登録で受けられるのは、無料の商品だけ。有料の検定の問題は、この窓口からは1問も出ない。
  - 正答は返さない。返すのは、合否・正解数・分野ごとの数だけ。
  - 未登録の結果は、受けた端末だけが持つ合い言葉で引き継ぐ。メールの一致や、画面が送る点数では引き継がない。
  - 合い言葉は1回だけ、24時間のうちだけ使える。DBには照合用の値だけを置く。
  - 無料のバッジと、正式な合格証を混ぜない。
*/
const DAY = 86_400_000;
export const GUEST_HOURS = 24;
/** 同じつなぎ元から1日に始められる数。会場や会社では、多くの人が同じつなぎ元になるので、少なくしすぎない。 */
export const GUEST_LIMIT = 200;
export const FREE_START = {
  version: 'free-start-2026-12-28',
  text: (minutes: number) => `この先で「始める」を押すと、${minutes}分の制限時間が始まります。画面を閉じても時間は進みます。費用はかかりません。合格しても、入会や会費が自動で始まることはありません。`,
};

export interface FreeProduct { id: string; attempts: number; windowDays: number }
export interface Guest { id: string; tokenHash: string; track: Track; visitor: string; createdAt: number; expiresAt: number; claimedBy: string | null }
export interface FreeStore {
  product(track: Track): Promise<FreeProduct | null>;
  award(track: Track): Promise<'certificate' | 'badge'>;
  grant(owner: { user: string } | { guest: string }, id: string, track: Track, attempts: number, until: number): Promise<void>;
  addGuest(g: Guest): Promise<void>;
  /** 引き継ぎと答えの保存が重ならないよう、行に鍵をかけて読む。 */
  guest(tokenHash: string): Promise<Guest | null>;
  guestsSince(visitor: string, since: number): Promise<number>;
  /** 受験と受験権を、登録した人のものに替える。 */
  hand(guestId: string, userId: string, at: number): Promise<void>;
  purge(now: number): Promise<void>;
}
export interface FreeEnv { free: FreeStore; members: Env; guests: Env; hash: (text: string) => Promise<string> }

const fail = (code: CertificationError['code'], message: string): never => { throw new CertificationError(code, message); };
const freeOnly = async (e: FreeEnv, track: Track) => (await e.free.product(track)) ?? fail('no_entitlement', '受験の申込が確認できません。');

/** 登録した人が無料の検定を始める前に、受験権を用意する。有料の検定では何もしない。 */
export async function readyFree(e: FreeEnv, userId: string, track: Track): Promise<boolean> {
  const p = await e.free.product(track);
  if (!p) return false;
  if (!(await usableEntitlement(e.members, userId, track)).right) await e.free.grant({ user: userId }, e.members.newId(), track, p.attempts, e.members.now() + p.windowDays * DAY);
  return true;
}

export async function guestStart(e: FreeEnv, track: Track, visitor: string, terms: unknown) {
  await freeOnly(e, track);
  const now = e.guests.now();
  if (terms !== FREE_START.version) fail('conflict', '始める前の説明を確かめてください。');
  await e.free.purge(now);
  if ((await e.free.guestsSince(visitor, now - DAY)) >= GUEST_LIMIT) fail('too_soon', '今は始められません。無料登録をすると受けられます。');
  const token = `${e.guests.newId()}${e.guests.newId()}`.replace(/-/g, '');
  const g: Guest = { id: e.guests.newId(), tokenHash: await e.hash(token), track, visitor, createdAt: now, expiresAt: now + GUEST_HOURS * 3_600_000, claimedBy: null };
  await e.free.addGuest(g);
  await e.free.grant({ guest: g.id }, e.guests.newId(), track, 1, g.expiresAt);
  const a = await startAttempt(e.guests, g.id, track);
  return { token, attempt: a.id, total: a.items.length, endsAt: a.endsAt, now };
}
async function guestOf(e: FreeEnv, token: string): Promise<Guest> {
  const g = await e.free.guest(await e.hash(token));
  return g && g.claimedBy === null && e.guests.now() < g.expiresAt ? g : fail('not_found', '受験の記録が見つかりません。');
}
export const guestQuestion = async (e: FreeEnv, token: string, attempt: string, index: number) => readQuestion(e.guests, attempt, (await guestOf(e, token)).id, index);
export const guestAnswer = async (e: FreeEnv, token: string, attempt: string, index: number, choice: number) => { await saveAnswer(e.guests, attempt, (await guestOf(e, token)).id, index, choice); return { saved: true }; };
export async function guestSubmit(e: FreeEnv, token: string, attempt: string) {
  const g = await guestOf(e, token);
  const r = await submitAttempt(e.guests, attempt, g.id);
  const [q, p] = [await e.guests.store.qualification(g.track), await e.guests.store.policy(g.track)];
  return { ...publicResult(r, q?.study, p?.passRate, p?.safety.field), keepUntil: g.expiresAt };
}

/** 登録したあと、直前の結果を自分のものにする。答え終わった受験だけ。 */
export async function claimGuest(e: FreeEnv, userId: string, token: string) {
  const g = await e.free.guest(await e.hash(token));
  // 通信が切れてもう一度送られただけなら、同じ人には同じ答えを返す。
  if (!g || (g.claimedBy !== null && g.claimedBy !== userId) || (g.claimedBy === null && e.guests.now() >= g.expiresAt)) return fail('not_found', '引き継げる結果が見つかりません。');
  if (g.claimedBy === null) {
    const [a] = await e.guests.store.attempts(g.id, g.track);
    if (!a?.result) return fail('conflict', '答え終わってから、引き継いでください。');
    await e.free.hand(g.id, userId, e.guests.now());
  }
  return badgeOf(e, userId, g.track);
}

/** 合格の記録。バッジは正式な合格証ではないので、番号も氏名も出さない。 */
export async function badgeOf(e: FreeEnv, userId: string, track: Track) {
  const q = (await e.members.store.qualification(track)) ?? fail('not_found', '検定が見つかりません。');
  const first = (await e.members.store.attempts(userId, track)).filter((a) => a.voided === null && a.result?.passed && !standingOf([a])).sort((a, b) => a.submittedAt! - b.submittedAt!)[0];
  return { track, name: q.name, passed: !!first, badge: first ? { title: `${q.name} 合格`, certifier: q.certifier, passedAt: first.submittedAt!, note: 'デジタルバッジです。正式な合格証ではありません。' } : null };
}

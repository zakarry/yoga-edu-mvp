/**
 * 会員登録の完了を、1回だけ数えるための判定。
 *
 * 2026-12-26: 前は「登録ボタンを押して受け付けられたとき」に数えていた。
 *   ・登録済みのアドレスでも、画面上は成功と同じに見せているため1件になった
 *   ・会員のほとんどを占めるLINEと、Googleでの登録が入らなかった
 * ログインが実際に成り立った後に、できたばかりの会員かどうかで見る形に変えた。
 *
 * 利用者の番号もメールも、送らず、残さない。残すのは登録の時刻だけ（この端末の中だけ）。
 */
export interface SignUpUser {
  created_at?: string;
  email_confirmed_at?: string | null;
  app_metadata?: { provider?: string } | null;
  user_metadata?: { provider?: unknown } | null;
}

export type SignUpMethod = 'email' | 'line' | 'google';

export const SIGN_UP_MARK_KEY = 'yogai.analytics.signUpAt';
/** 登録が成り立ってから、この時間のうちに初めて見たときだけ数える。 */
const FRESH_MS = 10 * 60 * 1000;

/** 数えるべき登録なら、その方法と目印を返す。そうでなければ null。 */
export function freshSignUp(user: SignUpUser | null | undefined, nowMs: number, lastMark: string | null): { method: SignUpMethod; mark: string } | null {
  if (!user?.created_at) return null;
  // メールの確認を必須にした場合は、確認が済んだ時刻が「登録の完了」になる。
  const at = Date.parse(user.email_confirmed_at ?? user.created_at);
  if (!Number.isFinite(at)) return null;
  const age = nowMs - at;
  // 端末の時計のずれを1分まで許す。
  if (age < -60_000 || age > FRESH_MS) return null;
  const mark = String(at);
  if (mark === lastMark) return null;
  const method: SignUpMethod = user.user_metadata?.provider === 'line' ? 'line' : user.app_metadata?.provider === 'google' ? 'google' : 'email';
  return { method, mark };
}

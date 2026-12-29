/*
  2026-12-29: 検定の申込の途中でログインした人を、申込の画面へ戻す。
  - 覚えるのは「検定へ戻る」という印と時刻だけ。アドレスは覚えないので、外のサイトへは移れない。
  - LINEやメールのリンクは別のタブで戻ることがあるので、タブをまたいで残る場所に置く。30分で無効。1回使ったら消す。
*/
const KEY = 'yogaai.kentei.account-return';
const MAX_AGE = 30 * 60 * 1000;
/** パスワードの再設定で戻ってきたか。通信の部品がアドレスを片づける前に読む。 */
const recovering = typeof window !== 'undefined' && !!window.location && /[#&?]type=recovery(&|$)/.test(window.location.hash + window.location.search);

export function rememberKentei(): void { try { localStorage.setItem(KEY, String(Date.now())); } catch { /* 保存できない端末では、自分で開き直してもらう。 */ } }
export function forgetKentei(): void { try { localStorage.removeItem(KEY); } catch { /* 同上 */ } }
/** 戻る印があるか。古い・壊れた・未来の時刻の印は使わない。 */
export function kenteiWaiting(now = Date.now()): boolean {
  try {
    const at = Number(localStorage.getItem(KEY));
    return at > 0 && at <= now && now - at < MAX_AGE;
  } catch { return false; }
}
/** 新しいパスワードを決め終わるまでは、画面を移さない。 */
export const mayLeave = (event: string | null, fromMail = recovering): boolean => event !== 'PASSWORD_RECOVERY' && (!fromMail || event === 'USER_UPDATED');

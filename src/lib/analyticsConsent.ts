/**
 * アクセス解析（GA4）のON/OFF。
 *
 * 2026-12-25: 「ポリシーに明示する」だけでなく、利用者が自分で止められるようにする。
 *
 * 決めごと
 *   ・会員登録は要らない。未ログインの人も変えられる
 *   ・選んだ状態はこの端末のブラウザに残す（サーバーには送らない）
 *   ・OFFにすれば、Cookieを使う計測もCookieを使わない計測も止める
 *   ・OFFにしても、サイトの機能は何ひとつ使えなくならない
 *   ・既存の同意設定（privacy_settings）とは別物。こちらを触っても向こうは変わらない
 *
 * 初期値について
 *   既定でOFF（事前同意方式）。「協力する」を選ぶまで、Googleのスクリプトを
 *   読み込まず、Cookieを使わない計測も含めて何も送らない。
 *   選ぶ場所は、画面下の小さな案内（AnalyticsConsentBar）とフッターの設定の2つ。
 *   適用法令・対象地域・Googleの利用条件の整理が済むまで、true に戻さない。
 */

/** 既定でアクセス解析を有効にするか。false は事前同意方式。 */
export const DEFAULT_ENABLED: boolean = false;

export const STORAGE_KEY = 'yogai.analytics.choice';

export type AnalyticsChoice = 'on' | 'off' | 'unset';

/** この端末の選択を読む。保存されていなければ 'unset'。 */
export function readAnalyticsChoice(): AnalyticsChoice {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    return v === 'on' || v === 'off' ? v : 'unset';
  } catch {
    // プライベートモード等で localStorage が使えないことがある。
    return 'unset';
  }
}

/** いま計測してよいか。未選択のときは DEFAULT_ENABLED に従う。 */
export function isAnalyticsAllowed(): boolean {
  const choice = readAnalyticsChoice();
  if (choice === 'on') return true;
  if (choice === 'off') return false;
  return DEFAULT_ENABLED;
}

/**
 * Googleの公式の停止スイッチ。
 * window['ga-disable-<測定ID>'] = true にすると、gtag は送信しなくなる。
 * 読み込み前に立てれば最初から送らず、読み込み後に立てればそれ以降が止まる。
 */
export function applyGaDisableFlag(measurementId: string, allowed: boolean): void {
  if (!measurementId) return;
  (window as unknown as Record<string, boolean>)[`ga-disable-${measurementId}`] = !allowed;
}

/** GA4が置いたCookieを消す。OFFにしたときに呼ぶ。 */
export function clearGaCookies(): void {
  if (typeof document === 'undefined') return;
  const names = document.cookie
    .split(';')
    .map((c) => c.split('=')[0]?.trim() ?? '')
    .filter((n) => n === '_ga' || n.startsWith('_ga_') || n === '_gid' || n.startsWith('_gat'));
  // 同じ名前でも、設定されたドメインが違うと消えない。考えられる範囲を順に試す。
  const host = window.location.hostname;
  const domains = ['', host, `.${host}`, host.replace(/^www\./, ''), `.${host.replace(/^www\./, '')}`];
  for (const name of names) {
    for (const d of domains) {
      document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d ? `; domain=${d}` : ''}`;
    }
  }
}

/**
 * 選択を保存して、すぐ効かせる。
 * OFFにしたときは、以降の送信を止めたうえで、残っているCookieも消す。
 */
export function setAnalyticsChoice(choice: 'on' | 'off', measurementId: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // 保存できなくても、この場の動作（下の2行）は効かせる。
  }
  applyGaDisableFlag(measurementId, choice === 'on');
  if (choice === 'off') clearGaCookies();
}

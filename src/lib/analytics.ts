/**
 * 利用状況の計測（Google Analytics 4）。
 *
 * 2026-12-25: 広告を始めるにあたって入れた。それまで計測は一切入っておらず、
 * 「何人が来て、何人が診断を終えたか」を誰も知ることができなかった。
 * ゲストの診断は端末の中にしか残らないので、DBを見ても分からない。
 *
 * 決めごと
 *
 * 1. 測定IDが無い・形が違うときは、スクリプトを読み込まない。外部へ1バイトも送らない。
 *    手元のビルドとGitHubのCIは常にこの状態になる。
 *
 * 2. 送ってよい値の名前は analyticsEvents.ts の ALLOWED_PARAMS だけ。
 *    氏名・メール・電話・健康情報・診断の回答・AI先生との会話・自由記述・
 *    カルテの中身は、そこを通れない。
 *
 * 3. 利用者IDは送らない（GA4の user_id も設定しない）。
 *    GA4側のデータと、こちらのDBの個人を結びつけない。
 *
 * 4. 画面の切り替えは自分で送る。gtag の自動送信（send_page_view）は切る。
 *    切らないと、最初の1画面がGA4の自動送信とこちらの送信で二重に数えられる。
 */

import { isValidMeasurementId, sanitizeParams, type GaEventName } from './analyticsEvents';

export { GA_EVENTS, DB_METRICS, sanitizeParams } from './analyticsEvents';
export type { GaEventName } from './analyticsEvents';

const RAW_ID = (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined) ?? '';
const MEASUREMENT_ID = isValidMeasurementId(RAW_ID) ? RAW_ID.trim() : '';

/** 計測が有効か。測定IDが無ければ常に false。 */
export const isAnalyticsEnabled = MEASUREMENT_ID !== '';

type GtagFn = (...args: unknown[]) => void;

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: GtagFn;
  }
}

let started = false;

/**
 * gtag.js を1回だけ読み込む。測定IDが無ければ何もしない。
 * 二重に呼ばれても2回読み込まない（画面が変わるたびに呼ばれる）。
 */
export function initAnalytics(): void {
  if (!isAnalyticsEnabled || started) return;
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  started = true;

  window.dataLayer = window.dataLayer ?? [];
  const gtag: GtagFn = (...args: unknown[]) => {
    window.dataLayer!.push(args);
  };
  window.gtag = gtag;

  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(MEASUREMENT_ID)}`;
  document.head.appendChild(s);

  gtag('js', new Date());
  gtag('config', MEASUREMENT_ID, {
    // 画面の切り替えは trackPageView で自分で送る。二重に数えないため。
    send_page_view: false,
    // 広告用の追跡機能は既定で切る。入れるなら別途判断する。
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
}

/** 画面を1つ見たことを送る。初回も含め、画面の表示はすべてここを通す。 */
export function trackPageView(pageKey: string, pageTitle: string): void {
  if (!isAnalyticsEnabled || !window.gtag) return;
  window.gtag('event', 'page_view', {
    ...sanitizeParams({ page_key: pageKey, page_title: pageTitle }),
    // URLは画面名と utm だけ。利用者IDも先生IDも載らない（App.tsx のURL組み立てを参照）。
    page_location: window.location.href.slice(0, 300),
  });
}

/** 出来事を1つ送る。params は ALLOWED_PARAMS の名前だけが通る。 */
export function trackEvent(name: GaEventName, params?: Record<string, unknown>): void {
  if (!isAnalyticsEnabled || !window.gtag) return;
  window.gtag('event', name, sanitizeParams(params));
}

/** 試験用。モジュールの読み込み状態を戻す。 */
export function __resetAnalyticsForTest(): void {
  started = false;
}

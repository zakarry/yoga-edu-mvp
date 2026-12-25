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

import { applyGaDisableFlag, isAnalyticsAllowed } from './analyticsConsent';
import {
  isValidMeasurementId,
  safePageLocation,
  safeReferrer,
  sanitizeParams,
  type GaEventName,
} from './analyticsEvents';

export { GA_EVENTS, DB_METRICS, sanitizeParams, safePageLocation, safeReferrer } from './analyticsEvents';
export type { GaEventName } from './analyticsEvents';

const RAW_ID = (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined) ?? '';
const MEASUREMENT_ID = isValidMeasurementId(RAW_ID) ? RAW_ID.trim() : '';

/** この画面の測定ID。設定画面から参照する。 */
export const ANALYTICS_MEASUREMENT_ID = MEASUREMENT_ID;

/** 測定IDが入っているか。利用者のON/OFFとは別。 */
export const isAnalyticsConfigured = MEASUREMENT_ID !== '';

/** いま送ってよいか。測定IDがあり、かつ利用者がOFFにしていないこと。 */
function canSend(): boolean {
  return isAnalyticsConfigured && isAnalyticsAllowed();
}

/** 互換のための別名。 */
export const isAnalyticsEnabled = isAnalyticsConfigured;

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
  if (!isAnalyticsConfigured || started) return;
  if (typeof document === 'undefined' || typeof window === 'undefined') return;
  // 利用者がOFFにしているなら、スクリプトそのものを読み込まない。
  // （読み込んでから止めるのではなく、最初から読み込まない）
  if (!isAnalyticsAllowed()) {
    // 後からONに変えられたときのために、停止スイッチだけ立てておく。
    applyGaDisableFlag(MEASUREMENT_ID, false);
    return;
  }
  started = true;
  applyGaDisableFlag(MEASUREMENT_ID, true);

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
    //
    // 注意：これだけでは足りない。Googleの資料に「send_page_view: false を
    // 設定していても、ブラウザ履歴の変更に基づいて page_view が送信される」と
    // 明記されている。このサイトは画面移動のたびに history を書き換えるので、
    // GA4管理画面のウェブデータストリーム → 拡張計測機能で
    // 「ブラウザの履歴イベントに基づくページの変更」を必ずオフにすること。
    // 手順は docs/ANALYTICS_SETUP.md に書いた。
    send_page_view: false,
    // 広告用の追跡機能は既定で切る。入れるなら別途判断する。
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    // gtag が自動で付ける URL・題名・参照元を、こちらで安全な形に差し替える。
    // 差し替えないと、そのときのURLがまるごと送られる。
    ...safeContext(),
  });
}

/**
 * gtag が自動で付ける値のうち、URL・参照元を安全な形にして返す。
 * これを config と set に渡すことで、以降のすべてのイベントに効く。
 */
function safeContext(): Record<string, string> {
  const out: Record<string, string> = {
    page_location: safePageLocation(window.location.href),
  };
  const ref = safeReferrer(document.referrer);
  // 参照元が無い（直接来た）ときは空文字を送らない。項目ごと落とす。
  if (ref) out.page_referrer = ref;
  return out;
}

/**
 * 画面を1つ見たことを送る。初回も含め、画面の表示はすべてここを通す。
 *
 * set で URL と題名を差し替えてから送る。set はそれ以降のイベントにも効くので、
 * diagnosis_start などのイベントにも安全な値が付く。
 */
export function trackPageView(pageKey: string, pageTitle: string): void {
  if (!canSend() || !window.gtag) return;
  const safeTitle = sanitizeParams({ page_title: pageTitle }).page_title ?? '';
  window.gtag('set', { ...safeContext(), page_title: safeTitle });
  window.gtag('event', 'page_view', sanitizeParams({ page_key: pageKey, page_title: safeTitle }));
}

/** 出来事を1つ送る。params は ALLOWED_PARAMS の名前だけが通る。 */
export function trackEvent(name: GaEventName, params?: Record<string, unknown>): void {
  if (!canSend() || !window.gtag) return;
  window.gtag('event', name, sanitizeParams(params));
}

/** 試験用。モジュールの読み込み状態を戻す。 */
export function __resetAnalyticsForTest(): void {
  started = false;
}

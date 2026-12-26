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
 * 2. 送ってよい名前と値は analyticsEvents.ts の PARAM_RULES だけ。
 *    氏名・メール・電話・健康情報・診断の回答・AI先生との会話・自由記述・
 *    カルテの中身は、そこを通れない。
 *
 * 3. 利用者IDは送らない（GA4の user_id も設定しない）。
 *    GA4側のデータと、こちらのDBの個人を結びつけない。
 *
 * 4. 画面の切り替えは自分で送る。gtag の自動送信（send_page_view）は切る。
 *    切らないと、最初の1画面がGA4の自動送信とこちらの送信で二重に数えられる。
 *
 * 5. 利用者が「協力する」を選ぶまでは、読み込みも送信もしない（既定OFF）。
 */

import {
  STORAGE_KEY,
  applyGaDisableFlag,
  clearGaCookies,
  isAnalyticsAllowed,
  setAnalyticsChoice,
} from './analyticsConsent';
import {
  GA_EVENTS,
  isValidMeasurementId,
  safePageLocation,
  safeReferrer,
  sanitizeParams,
  type GaEventName,
} from './analyticsEvents';

import { UNLISTED_PAGES } from './analyticsCodes';
import { SIGN_UP_MARK_KEY, freshSignUp, type SignUpUser } from './signUpEvent';

export { GA_EVENTS, DB_METRICS, sanitizeParams, safePageLocation, safeReferrer } from './analyticsEvents';
export type { GaEventName } from './analyticsEvents';

const RAW_ID = (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined) ?? '';
const MEASUREMENT_ID = isValidMeasurementId(RAW_ID) ? RAW_ID.trim() : '';

/** この画面の測定ID。設定画面から参照する。 */
export const ANALYTICS_MEASUREMENT_ID = MEASUREMENT_ID;

/** 測定IDが入っているか。利用者のON/OFFとは別。 */
export const isAnalyticsConfigured = MEASUREMENT_ID !== '';

/** いま送ってよいか。測定IDがあり、かつ利用者が協力を選んでいること。 */
function canSend(): boolean {
  return isAnalyticsConfigured && isAnalyticsAllowed();
}

/**
 * 本番のアドレスか。それ以外（プレビュー・手元）からの送信には必ず debug_mode を付ける。
 * GA4の「デベロッパー トラフィック」のフィルタを有効にすると、試験の分が集計から外れる。
 * debug_mode は false を渡しても有効になるので、本番では項目そのものを付けない。
 */
export function isProductionHost(host: string): boolean {
  return host === 'yogai.net' || host === 'www.yogai.net';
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
let signUpMark: string | null = null;
/** いま開いている画面。あとから「協力する」を選んだときに、この画面から数え始める。 */
let current: { key: string; title: string; sent: boolean } | null = null;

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
  // Googleの公式の書き方どおり、arguments をそのまま積む。
  // 配列（...args）を積むと gtag.js が命令として読まず、何も記録されない。
  const gtag: GtagFn = function () {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag = gtag;

  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(MEASUREMENT_ID)}`;
  document.head.appendChild(s);

  // 別のタブでOFFにされたら、このタブもすぐ止める。
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY && e.key !== null) return;
    const allowed = isAnalyticsAllowed();
    applyGaDisableFlag(MEASUREMENT_ID, allowed);
    if (!allowed) clearGaCookies();
  });

  // 広告用の保存と利用は、Googleの「同意モード」でも明示して断る（Google広告とは連携しない）。
  // ここへ来るのは「協力する」を選んだ人だけなので、解析用だけを許可する。
  gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'granted',
  });
  /*
    2026-12-26: 本物のタグで確かめて直した。
    このIDでは config に渡した値がすべて無視され、画面表示の自動の1件が、
    書き換える前のアドレスのまま出ていた（Googleへ届く手前で止めて確認）。
    タグが動き出す前に set で渡すと効く。config が効く設定に変わっても困らないよう、
    同じ値を両方に渡す。順番（set → js → config）を変えないこと。
  */
  const settings = {
    // 画面の切り替えは trackPageView で自分で送る。二重に数えないため。
    // これだけでは足りない。GA4管理画面 → データストリーム → 拡張計測機能で
    // 「ブラウザの履歴イベントに基づくページの変更」も必ずオフにする（docs/ANALYTICS_SETUP.md）。
    send_page_view: false,
    // 広告用の追跡機能は切る。入れるなら別途判断する。
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    // gtag が自動で付ける URL・題名・参照元を、こちらで安全な形に差し替える。
    ...safeContext(),
  };
  gtag('set', settings);
  if (!isProductionHost(window.location.hostname)) stopUnmarkedEvents();
  gtag('js', new Date());
  gtag('config', MEASUREMENT_ID, { ...settings, ...debugMark() });
}

/**
 * 試験の印。本番のアドレスでは項目そのものを付けない（false でも有効になるため）。
 * config や set に入れても効かなかったので、イベント1件ずつに付ける。
 */
function debugMark(): { debug_mode?: true } {
  return isProductionHost(window.location.hostname) ? {} : { debug_mode: true };
}

/**
 * 画面を離れるときに gtag が自動で送るもの（user_engagement）には、印を付けられない。
 * 印の無い試験データが集計に混ざらないよう、本番以外では離れるときに送信を止める。
 * タグの読み込みより先に登録するので、gtag の処理より前に動く。
 */
function stopUnmarkedEvents(): void {
  document.addEventListener('visibilitychange', () => {
    applyGaDisableFlag(MEASUREMENT_ID, document.visibilityState !== 'hidden' && isAnalyticsAllowed());
  }, true);
  window.addEventListener('pagehide', () => applyGaDisableFlag(MEASUREMENT_ID, false), true);
}

/** 専用のURLを持たない画面は /other にする。検索の部分は残し、safePageLocation が絞る。 */
function currentHref(): string {
  if (!current || !(current.key in UNLISTED_PAGES)) return window.location.href;
  return `${window.location.origin}/other${window.location.search}`;
}

/**
 * gtag が自動で付ける値のうち、URL・参照元を安全な形にして返す。
 * これを config と set に渡すことで、以降のすべてのイベントに効く。
 */
function safeContext(): Record<string, string> {
  const out: Record<string, string> = {
    page_location: safePageLocation(currentHref()),
  };
  const title = sanitizeParams({ page_title: current?.title ?? document.title }).page_title;
  if (title) out.page_title = String(title);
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
  current = { key: pageKey, title: pageTitle, sent: false };
  sendCurrentPage();
}

function sendCurrentPage(): void {
  if (!current || current.sent || !canSend() || !window.gtag) return;
  current.sent = true;
  window.gtag('set', safeContext());
  window.gtag('event', 'page_view', { ...sanitizeParams({ page_key: current.key, page_title: current.title }), ...debugMark() });
  // 診断は「始めた人」と「終えた人」の差が一番見たいので、画面に入った時点で1件数える。
  // 診断の画面で「協力する」を選んだ人も、ここを通るので数えられる。
  if (current.key === 'diagnosis') trackEvent(GA_EVENTS.diagnosisStart, { page_key: current.key });
}

/**
 * 利用者の選択を保存し、その場で効かせる。
 * 「協力する」なら、いま開いている画面から数え始める（次の画面移動を待たない）。
 */
export function chooseAnalytics(choice: 'on' | 'off'): void {
  setAnalyticsChoice(choice, MEASUREMENT_ID);
  if (choice === 'on') {
    initAnalytics();
    sendCurrentPage();
  }
  for (const listener of choiceListeners) listener();
}

const choiceListeners = new Set<() => void>();
/** 選択が変わったことを知る（案内を消す・設定の表示を合わせる）。 */
export function onAnalyticsChoice(listener: () => void): () => void {
  choiceListeners.add(listener);
  return () => { choiceListeners.delete(listener); };
}

/** 出来事を1つ送る。params は PARAM_RULES に合うものだけが通る。送ったら true。 */
export function trackEvent(name: GaEventName, params?: Record<string, unknown>): boolean {
  if (!canSend() || !window.gtag) return false;
  window.gtag('event', name, { ...sanitizeParams(params), ...debugMark() });
  return true;
}

/** 会員登録が成り立ったことを1回だけ送る。判定は signUpEvent.ts。 */
export function trackSignUp(user: SignUpUser | null | undefined): void {
  let last: string | null = null;
  try { last = window.localStorage.getItem(SIGN_UP_MARK_KEY); } catch { /* 読めなければ、この画面の中だけで見る */ }
  const found = freshSignUp(user, Date.now(), last ?? signUpMark);
  if (!found || found.mark === signUpMark) return;
  if (!trackEvent(GA_EVENTS.signUp, { method: found.method })) return;
  signUpMark = found.mark;
  try { window.localStorage.setItem(SIGN_UP_MARK_KEY, found.mark); } catch { /* 残せなくても二重に送らない */ }
}

/** 試験用。モジュールの読み込み状態を戻す。 */
export function __resetAnalyticsForTest(): void {
  started = false;
  signUpMark = null;
  current = null;
}

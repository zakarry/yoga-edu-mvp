/**
 * アクセス解析へ送ってよい「値」の一覧。
 *
 * 2026-12-25: 「英数字50文字以内」という形だけの制限では、病名を表す英単語や
 * 電話番号も通ってしまう。そこで、ここに書いた値だけを通す形に変えた。
 *
 * 増やすとき
 *   ・新しい広告やイベントを始める前に、UTM_CAMPAIGNS に1行足してから公開する。
 *     足し忘れた値は 'unregistered' として届く（元の文字は送らない）。
 *   ・画面を足したら ENTRY_VALUES にも足す。足し忘れは試験で止まる。
 *   ・先生の名前、会員番号、病名や体の悩みを表す語は入れない。
 */
import { HOME_META, PAGE_META } from './pageMeta';

/** ?entry= と、画面のパス（/mudra など）に使う値。App.tsx の ENTRY_PAGE_MAP と同じ。 */
export const ENTRY_VALUES: ReadonlySet<string> = new Set([
  'today', 'teacher', 'event-demo', 'search', 'karte', 'learn', 'diagnosis',
  'sacred', 'sacred/nishinoomote', 'sacred/tokyo-skytree', 'sacred/kudaka-island',
  'surya-namaskar', 'sports', 'mudra', 'bandha', 'toe', 'train',
  'listing', 'listing/teacher', 'listing/school', 'listing/event', 'listing/club',
  'moderation', 'terms', 'privacy', 'pro-yoga', 'pro-yoga/drill', 'teacher-diagnosis',
  'asana', 'breath', 'meditation',
]);

/** ?section= に使う値。目的別ヨガの10種と、ムドラ22種のid。 */
export const SECTION_VALUES: ReadonlySet<string> = new Set([
  'surfing', 'golf', 'running', 'soccer', 'american-football', 'baseball',
  'tennis', 'swimming', 'sumo-budo', 'singers',
  'jnana', 'chin', 'dhyana', 'namaskara', 'nasagra', 'shanmukhi', 'chinmaya', 'adi',
  'brahma', 'vayu', 'surya', 'prithvi', 'prana', 'varuna', 'linga', 'hridaya',
  'shunya', 'apana', 'akasha', 'vyana', 'surabhi', 'padma',
]);

/** どこから来たか。 */
export const UTM_SOURCES: ReadonlySet<string> = new Set([
  'google', 'instagram', 'facebook', 'x', 'youtube', 'line',
  'yoga-org', 'teacher', 'event', 'event-qr', 'mailmag',
]);

/** どんな手段で来たか。 */
export const UTM_MEDIUMS: ReadonlySet<string> = new Set([
  'cpc', 'paid_social', 'social', 'video', 'messaging', 'referral', 'offline', 'email',
]);

/** 施策の管理コード。始める前にここへ足す。 */
export const UTM_CAMPAIGNS: ReadonlySet<string> = new Set([
  'always', // 期間を決めない常設の案内
  '2027newyear', // 2027年の年明け
  '2027spring', // 2027年春
  'iyd2027', // 2027年6月21日 国際ヨガの日
]);

/** 広告の版。a1〜d9 の36通り。 */
const UTM_CONTENT = /^[a-d][1-9]$/;

/** 一覧に無い utm の値の代わりに送る語。元の文字は送らない。 */
export const UNREGISTERED = 'unregistered';

/**
 * 専用のURLを持たない画面。アドレスはトップと同じ「/」になるので、そのままだと
 * トップを見た人に混ざる（診断の結果の画面が「ホーム」と数えられていた）。
 * URLは /other として送り、結果の画面だけ名前を分ける。結果の中身は送らない。
 */
export const UNLISTED_PAGES: Readonly<Record<'result' | 'other', string>> = {
  result: '診断の結果｜Yoga AI',
  other: 'その他の画面｜Yoga AI',
};

/** 画面の題名。pageMeta の固定文だけ。 */
export const PAGE_TITLES: ReadonlySet<string> = new Set([
  ...Object.values(UNLISTED_PAGES),
  HOME_META.title,
  ...Object.values(PAGE_META).map((m) => m.title),
]);

/**
 * URLのクエリのうち、送ってよい名前と、その値の扱い。
 *   戻り値が null のものは、名前ごと落とす。
 *
 * utm_term は載せない（検索語が入る欄なので、体の悩みがそのまま入りうる）。
 * gclid も載せない（Google広告と連携していない間は使い道が無い。連携するときは、
 * 途中で切らずに丸ごと通す専用の扱いを足す。切ると広告の成果と結びつかなくなる）。
 */
const registered = (list: ReadonlySet<string>) => (v: string) => (list.has(v) ? v : UNREGISTERED);
const definedOnly = (list: ReadonlySet<string>) => (v: string) => (list.has(v) ? v : null);

export const QUERY_RULES: Readonly<Record<string, (value: string) => string | null>> = {
  entry: definedOnly(ENTRY_VALUES),
  section: definedOnly(SECTION_VALUES),
  utm_source: registered(UTM_SOURCES),
  utm_medium: registered(UTM_MEDIUMS),
  utm_campaign: registered(UTM_CAMPAIGNS),
  utm_content: (v) => (UTM_CONTENT.test(v) ? v : UNREGISTERED),
};

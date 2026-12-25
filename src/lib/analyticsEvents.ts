/**
 * 計測の「何を送ってよいか」だけを決める部分。
 *
 * ここは環境変数にもブラウザにも依存しないので、そのまま試験できる。
 * 外部へ送る値の関所なので、仕組み（analytics.ts）とは分けてある。
 */

/**
 * GA4へ送ってよい値の名前。ここに無い名前は捨てる。
 *
 * 入っていないもの（＝送れないもの）：
 *   氏名、メール、電話、住所、利用者ID、
 *   健康情報、診断の回答、AI先生との会話、自由記述、カルテの中身。
 *
 * 「気をつけて送らない」ではなく「通れない」形にしてある。
 */
export const ALLOWED_PARAMS = new Set([
  'page_key', // 画面の識別子（固定の語。mudra など）
  'page_title', // 画面の題名（pageMeta の固定文。人の名前は入らない）
  'page_location', // URL（画面名とutmのみ。IDは載らない作り）
  'listing_type', // teacher / school / event / club
  'diagnosis_type', // 診断の種類（回答ではない）
  'practice_type', // 実践の種類
  'drill_id', // ドリルの識別子
  'result_type', // 診断結果の分類名（回答ではない）
  'duration_sec', // 所要時間（秒）
  'step', // 何問目まで進んだか
  'method', // ログインの方法（line / email など）
  'outcome', // completed / abandoned など
]);

/**
 * イベントの名前。
 *
 * 「GA4へ送る」と「自社DBで数える」を分けてある。
 * GA4：人数・流入元・画面の移り方。誰のものか分からなくてよいもの。
 * 自社DB：中身まで見たいもの、本人に紐づけて見たいもの。二重に持たない。
 */
export const GA_EVENTS = {
  // --- 最優先の4つ（広告の効果を見るのに要る。実装済み） ---
  diagnosisStart: 'diagnosis_start',
  diagnosisComplete: 'diagnosis_complete',
  signUp: 'sign_up',
  listingSubmit: 'listing_submit',

  // --- 次に足すもの（仕組みは同じ。呼ぶ場所を足すだけ） ---
  login: 'login',
  practiceStart: 'practice_start',
  practiceComplete: 'practice_complete',
  practiceAbandon: 'practice_abandon',
  aiTeacherStart: 'ai_teacher_start',
  karteView: 'karte_view',
  teacherSearch: 'teacher_search',
  teacherProfileView: 'teacher_profile_view',
  contactOutbound: 'contact_outbound', // 予約・問い合わせ先への移動
  myTeacherAdd: 'my_teacher_add',
  listingStart: 'listing_start',
  drillStart: 'drill_start',
  drillComplete: 'drill_complete',
  examOutbound: 'exam_outbound', // 検定申込先への移動
} as const;

export type GaEventName = (typeof GA_EVENTS)[keyof typeof GA_EVENTS];

/**
 * 自社DBで数えるもの（GA4には送らない）。
 * どれも既にテーブルに残っているので、SQLで集計すれば分かる。
 */
export const DB_METRICS = {
  diagnoses: '診断の回答と結果',
  practice_logs: '実践の記録と気分の変化',
  teacher_relationships: 'My Teacher の関係',
  pro_yoga_certifications: '検定の進み方',
  listings: '掲載の内容（teachers / schools / events / clubs）',
  ai_teacher: 'AI先生とのやりとり（ai_teacher_memory / line_ai_messages）',
} as const;

/**
 * ALLOWED_PARAMS にある名前だけを残す。
 * 値は文字列（100字まで）か有限の数値だけ。空文字は落とす。
 */
export function sanitizeParams(params?: Record<string, unknown>): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  if (!params) return out;
  for (const [key, value] of Object.entries(params)) {
    if (!ALLOWED_PARAMS.has(key)) continue;
    if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
    else if (typeof value === 'string' && value !== '') out[key] = value.slice(0, 100);
  }
  return out;
}

/** 測定IDとして受け付ける形。これ以外は「未設定」と同じ扱いにする。 */
export const MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]{6,}$/;

export function isValidMeasurementId(id: string | undefined | null): boolean {
  return MEASUREMENT_ID_PATTERN.test((id ?? '').trim());
}

/**
 * URLのうち、GA4へ送ってよいクエリの名前。
 *
 * 2026-12-25: gtag は page_location を自動で付ける。こちらが渡さなくても、
 * そのときのURLがまるごと送られる。URLに個人情報が混じれば、許可リストは効かない。
 * Googleも「URLパスとパラメータのいずれにも個人情報が含まれていないことを確認」と
 * 求めている。そこで、送るURLはこちらで組み立て直す。
 *
 * entry と section はこのサイトが作る画面名（固定の語）。
 * utm_* と gclid は広告の流入元。どれも個人にたどり着かない。
 */
export const SAFE_QUERY_KEYS = new Set([
  'entry',
  'section',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'gclid',
]);

/** クエリの値に許す文字。英数字と - _ . のみ。日本語や記号、@ は落とす。 */
const SAFE_VALUE = /[^A-Za-z0-9._-]/g;

/**
 * GA4へ送るURLを組み立て直す。
 * ・パスはそのまま（このサイトの画面名のみで、IDは載らない）
 * ・クエリは SAFE_QUERY_KEYS のものだけ。値も英数字等に限定し、50字で切る
 * ・フラグメント（#以降）は落とす
 */
export function safePageLocation(href: string): string {
  let u: URL;
  try {
    u = new URL(href);
  } catch {
    return '';
  }
  const out = new URL(u.origin + u.pathname);
  for (const [key, value] of u.searchParams) {
    if (!SAFE_QUERY_KEYS.has(key)) continue;
    const cleaned = value.replace(SAFE_VALUE, '').slice(0, 50);
    if (cleaned) out.searchParams.set(key, cleaned);
  }
  return out.toString();
}

/**
 * 参照元は、どこのサイトから来たかだけを送る（スキームとホストまで）。
 * パスとクエリは落とす。受信箱や検索結果のURLに個人情報が入りうるため。
 */
export function safeReferrer(referrer: string): string {
  if (!referrer) return '';
  try {
    const u = new URL(referrer);
    return `${u.protocol}//${u.host}`;
  } catch {
    return '';
  }
}

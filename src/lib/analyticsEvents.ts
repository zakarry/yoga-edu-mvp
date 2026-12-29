/**
 * 計測の「何を送ってよいか」だけを決める部分。
 *
 * ここは環境変数にもブラウザにも依存しないので、そのまま試験できる。
 * 許す値の一覧は analyticsCodes.ts にある。
 * 外部へ送る値の関所なので、仕組み（analytics.ts）とは分けてある。
 */
import { ENTRY_VALUES, PAGE_TITLES, QUERY_RULES, UNLISTED_PAGES } from './analyticsCodes';

/** 決めた語だけを通す。 */
const oneOf = (...values: string[]) => {
  const set = new Set(values);
  return (v: unknown): boolean => typeof v === 'string' && set.has(v);
};
/** 決めた範囲の整数だけを通す。 */
const intBetween = (min: number, max: number) => (v: unknown): boolean =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

/**
 * GA4へ送ってよい値の名前と、それぞれに許す値。
 * ここに無い名前は捨てる。名前が合っていても、値が合わなければ捨てる。
 *
 * 入っていないもの（＝送れないもの）：
 *   氏名、メール、電話、住所、利用者ID、
 *   健康情報、診断の回答と結果、AI先生との会話、自由記述、カルテの中身。
 *
 * 2026-12-25: 名前だけでなく値も限定した。result_type（診断結果の分類名）は、
 * プライバシーポリシーの「送信しない情報」と食い違うので外した。
 */
export const PARAM_RULES: Readonly<Record<string, (value: unknown) => boolean>> = {
  // 画面の識別子
  page_key: (v) => typeof v === 'string' && (v === 'home' || v in UNLISTED_PAGES || ENTRY_VALUES.has(v)),
  // 画面の題名（pageMeta の固定文）
  page_title: (v) => typeof v === 'string' && PAGE_TITLES.has(v),
  // URL。safePageLocation で組み立て直した形と一致するものだけ
  page_location: (v) => typeof v === 'string' && v !== '' && safePageLocation(v) === v,
  listing_type: oneOf('teacher', 'school', 'event', 'club'),
  diagnosis_type: oneOf('student', 'teacher'), // どの診断か（回答や結果ではない）
  practice_type: oneOf('asana', 'pranayama', 'dhyana', 'sequence', 'program'),
  drill_id: oneOf('pro-yoga'), // ドリルの種類
  duration_sec: intBetween(0, 7200),
  step: intBetween(0, 100), // 何問目まで進んだか
  method: oneOf('email', 'line', 'google'),
  outcome: oneOf('completed', 'abandoned'),
};

/** 送ってよい名前の一覧。 */
export const ALLOWED_PARAMS: ReadonlySet<string> = new Set(Object.keys(PARAM_RULES));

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

/** PARAM_RULES に合う名前と値だけを残す。 */
export function sanitizeParams(params?: Record<string, unknown>): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  if (!params) return out;
  for (const [key, value] of Object.entries(params)) {
    if (!ALLOWED_PARAMS.has(key) || !PARAM_RULES[key](value)) continue;
    out[key] = value as string | number;
  }
  return out;
}

/** 測定IDとして受け付ける形。これ以外は「未設定」と同じ扱いにする。 */
export const MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]{6,}$/;

export function isValidMeasurementId(id: string | undefined | null): boolean {
  return MEASUREMENT_ID_PATTERN.test((id ?? '').trim());
}

/**
 * GA4へ送るURLを組み立て直す。
 *
 * gtag は page_location を自動で付ける。こちらが渡さなければ、そのときのURLが
 * まるごと送られるので、必ずこの関数の結果で差し替える。
 *
 * ・パスは、このサイトにある画面だけ。知らないパスは /other にする
 * ・クエリは QUERY_RULES にある名前と値だけ
 * ・フラグメント（#以降）は落とす
 */
export function safePageLocation(href: string): string {
  let u: URL;
  try {
    u = new URL(href);
  } catch {
    return '';
  }
  const path = u.pathname.replace(/^\/+|\/+$/g, '');
  const known = path === '' || path === 'other' || ENTRY_VALUES.has(path);
  const out = new URL(`${u.origin}/${known ? path : 'other'}`);
  for (const [key, rule] of Object.entries(QUERY_RULES)) {
    const raw = u.searchParams.get(key);
    if (!raw) continue;
    const value = rule(raw);
    if (value) out.searchParams.set(key, value);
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

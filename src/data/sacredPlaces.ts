/**
 * 日本のヨガの聖地3か所（西之表市・東京スカイツリー・久高島）の掲載原稿。
 *
 * 本文・カード文・認定情報・スポット・年表・出典は、すべて sacred/*.json を正本とする。
 * 原稿をこのファイルへ書き写すと、JSONと食い違ったときにどちらが正しいか分からなくなるので、
 * 原稿はJSONのまま読み込み、ここでは型と取り出し方だけを決める。
 *
 * 画面に出さないもの（JSONには入っているが編集・確認用のため）：
 *   - 出典ID（S01のような記号）、supports、status、datePrecision、dateMeaning
 *   - EDITORIAL_REVIEW.md の編集メモ
 * 日付は dateLabel をそのまま出す。「2021-09」のような月までの日付に1日を足さない。
 */
import placesJson from './sacred/sacred_places_ja.json';
import sourcesJson from './sacred/sacred_sources.json';

export interface SacredSource {
  id: string;
  /** 画面表示用の見出し。元記事の正式題名の逐語転記ではない。 */
  label: string;
  publisher: string;
  url: string;
  /** 「自治体公式」「報道」「PR記事」「開催案内」など、資料の区分。 */
  kindLabel: string;
  /** 「公開：2021-03-15」「号年月：2026-03」「掲載日記載なし」。 */
  dateLabel: string;
  /** 「14ページ」など、資料の中の位置。無い資料もある。 */
  locator?: string;
}

export interface SacredParagraph {
  text: string;
  sourceIds: string[];
}

export interface SacredSection {
  id: string;
  heading: string;
  paragraphs: SacredParagraph[];
}

export interface SacredSpot {
  name: string;
  description: string;
  sourceIds: string[];
}

export interface SacredTimelineItem {
  /** 画面に出す日付。月までの資料は「2021年9月」のまま。 */
  dateLabel: string;
  title: string;
  description: string;
  sourceIds: string[];
}

export interface SacredRecognition {
  date: string;
  authority: string;
  scope: string;
  /** 久高島のみ。連盟の公式紹介に記載された運営主体。 */
  operator?: string;
  sourceIds: string[];
}

export interface SacredPlace {
  id: string;
  name: string;
  subtitle: string;
  summary: string;
  recognition: SacredRecognition;
  sections: SacredSection[];
  spots: SacredSpot[];
  timeline: SacredTimelineItem[];
  sourceIds: string[];
  card: { name: string; region: string; summary: string; badge: string; actionLabel: string };
  officialLink: { label: string; sourceId: string };
}

export interface SacredPageCopy {
  title: string;
  intro: string;
  japanHeading: string;
  japanIntro: string;
}

export const SACRED_PAGE_COPY: SacredPageCopy = placesJson.pageCopy;
export const SACRED_PLACES: SacredPlace[] = placesJson.places as SacredPlace[];
export const SACRED_SOURCES: SacredSource[] = sourcesJson.sources as SacredSource[];

/** 原稿の確認日。サイトの公開日・更新日ではない。 */
export const SACRED_CHECKED_AT: string = placesJson.checkedAt;

export function getSacredPlace(id: string | null | undefined): SacredPlace | undefined {
  if (!id) return undefined;
  return SACRED_PLACES.find((p) => p.id === id);
}

export function getSacredSource(id: string): SacredSource | undefined {
  return SACRED_SOURCES.find((s) => s.id === id);
}

/** 認定日などの「2020-06-01」を「2020年6月1日」にする。月までの日付は月までのまま。 */
export function formatSacredDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  if (!m) return `${Number(y)}年`;
  if (!d) return `${Number(y)}年${Number(m)}月`;
  return `${Number(y)}年${Number(m)}月${Number(d)}日`;
}

/**
 * 記事の中で使っている出典を、本文に出てくる順に並べる。
 * 本文の番号（1, 2, 3…）は、この並びの位置。
 */
export function sacredSourceOrder(place: SacredPlace): string[] {
  const seen: string[] = [];
  const add = (ids: string[] | undefined) => {
    for (const id of ids ?? []) if (!seen.includes(id)) seen.push(id);
  };
  add(place.recognition.sourceIds);
  for (const section of place.sections) for (const p of section.paragraphs) add(p.sourceIds);
  for (const spot of place.spots) add(spot.sourceIds);
  for (const item of place.timeline) add(item.sourceIds);
  add([place.officialLink.sourceId]);
  // 原稿が記事全体の出典として挙げているもののうち、ここまでに出ていないもの。
  add(place.sourceIds);
  return seen;
}

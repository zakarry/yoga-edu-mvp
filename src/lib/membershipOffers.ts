/**
 * 連盟の正会員・検定・講座の、価格・条件・期限・参照先。ここだけを直せば画面が変わる。
 *
 * ルール
 * ・金額を出すのは、公式の申込画面で実際に見た（amountConfirmed）ものだけ。
 * ・showUntil を過ぎたら、金額と申込ボタンを自動で隠し、公式の条件への案内だけにする。
 * ・「期間限定」の終わりの日が公表されていないので、確認から30日で見直す。
 * ・YOGA AI の無料登録・LINEの paid・連盟の正会員は別のもの。ここでは会員かどうかを判定しない。
 */
export type OfferId = 'membership' | 'exam3' | 'manager';

export interface MembershipOffer {
  id: OfferId;
  goal: string;
  name: string;
  summary: string;
  /** 申し込むときに払う額（税込）。 */
  payNow: number;
  /** 申込月から数えて、何か月後の1日から会費が始まるか。 */
  feeStartsAfterMonths: number;
  conditions: readonly string[];
  amountConfirmed: boolean;
  checkedOn: string;
  /** この日の終わり（日本時間）まで金額と申込を出す。 */
  showUntil: string;
  officialUrl: string;
  /** 申込画面。確かめられていないものは null（公式の条件ページから進んでもらう）。 */
  applyUrl: string | null;
  applyLabel: string;
}

export const MONTHLY_FEE = 1100;
export const FEDERATION_CONDITIONS_URL = 'https://yogaorg.jp/exam/index.html';
export const FEDERATION_MEMBER_LOGIN_URL = 'https://mem.yogaorg.jp/members/';
export const FEDERATION_CONTACT_FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLScXnI8ihhTGZ7scK4Vbe9NGScYdsmhGvcXJbU70GBbTvyi1Lw/viewform';

export const MEMBERSHIP_OFFERS: readonly MembershipOffer[] = [
  {
    id: 'exam3',
    goal: '基礎を学び、資格を取りたい',
    name: 'ヨガ検定3級',
    summary: '電子テキストと動画で学び、筆記と実技をどちらもオンラインで受けます。正会員の登録が一緒に行われます。',
    payNow: 15840,
    feeStartsAfterMonths: 3,
    conditions: [
      '合格の条件：筆記で70%以上の正解と、太陽礼拝の動画の提出',
      '合格・不合格にかかわらず、会費が始まります',
      '合格証を持ち続けるには、正会員であることが必要です',
    ],
    amountConfirmed: true,
    checkedOn: '2026-12-26',
    showUntil: '2027-01-25',
    officialUrl: FEDERATION_CONDITIONS_URL,
    applyUrl: 'https://mem.yogaorg.jp/ent/e/Sw8T5uAYnpjxcEdm/',
    applyLabel: '3級受験と正会員登録の申込画面へ',
  },
  {
    id: 'manager',
    goal: 'ヨガの催しを企画したい',
    name: 'ヨガマネージャー認定講座',
    summary: '動画とPDFのテキストで学ぶ、オンラインの講座です。正会員の登録が一緒に行われます。',
    payNow: 27500,
    feeStartsAfterMonths: 3,
    conditions: [
      '修了の条件：講座のあとに確認問題へ答え、修了証を申請',
      '認定証を持ち続けるには、正会員であることが必要です',
    ],
    // 2026-12-26: 公式ページの文面では27,500円だが、申込画面をまだ見ていない。見るまで金額を出さない。
    amountConfirmed: false,
    checkedOn: '2026-12-26',
    showUntil: '2027-01-25',
    officialUrl: `${FEDERATION_CONDITIONS_URL}#manager`,
    applyUrl: null,
    applyLabel: '講座の内容と申込方法を公式で見る',
  },
  {
    id: 'membership',
    goal: '連盟の活動に参加したい',
    name: '正会員のみ',
    summary: '検定や講座を受けずに、正会員として登録します。検定と講座は別料金です。',
    payNow: 0,
    feeStartsAfterMonths: 1,
    conditions: ['3級や講座も受ける予定なら、そちらから申し込むと正会員の登録も一緒に済みます'],
    amountConfirmed: true,
    checkedOn: '2026-12-26',
    showUntil: '2027-01-25',
    officialUrl: FEDERATION_CONDITIONS_URL,
    applyUrl: 'https://mem.yogaorg.jp/ent/e/874wPbUrncfcGxDB/',
    applyLabel: '正会員登録の申込画面へ',
  },
];

/** 日本時間の年・月・日。端末の時計の地域に左右されない。 */
export function jstParts(now: Date): { year: number; month: number; day: number } {
  const t = new Date(now.getTime() + 9 * 60 * 60 * 1000);
  return { year: t.getUTCFullYear(), month: t.getUTCMonth() + 1, day: t.getUTCDate() };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** 会費が始まる日（必ず1日）。 */
export function feeStartDate(offer: Pick<MembershipOffer, 'feeStartsAfterMonths'>, now: Date): { year: number; month: number } {
  const { year, month } = jstParts(now);
  const n = year * 12 + (month - 1) + offer.feeStartsAfterMonths;
  return { year: Math.floor(n / 12), month: (n % 12) + 1 };
}

/** 申込月を含む12か月の合計。途中で退会しない場合。 */
export function firstYearTotal(offer: Pick<MembershipOffer, 'payNow' | 'feeStartsAfterMonths'>): number {
  return offer.payNow + MONTHLY_FEE * (12 - offer.feeStartsAfterMonths);
}

export type OfferDisplay = 'open' | 'unconfirmed' | 'expired' | 'no-source';

/** 金額と申込を出してよいか。open 以外は、金額も申込も出さない。 */
export function offerDisplay(offer: MembershipOffer, now: Date): OfferDisplay {
  if (!/^https:\/\//.test(offer.officialUrl)) return 'no-source';
  if (!offer.amountConfirmed) return 'unconfirmed';
  const { year, month, day } = jstParts(now);
  const today = `${year}-${pad(month)}-${pad(day)}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(offer.showUntil) || today > offer.showUntil) return 'expired';
  return 'open';
}

/** 運営が確かめるためのプレビューか。本番のアドレスと、知らないアドレスは false。 */
export function isPreviewHost(host: string): boolean {
  return /^(localhost|127\.0\.0\.1)$/.test(host)
    || /\.(workers\.dev|vercel\.app)$/.test(host)
    || /^deploy-preview-\d+--[a-z0-9-]+\.netlify\.app$/.test(host);
}

export const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`;

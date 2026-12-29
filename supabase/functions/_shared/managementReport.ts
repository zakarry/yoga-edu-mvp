import type { Attempt, Track } from './certification.ts';
import type { Order, Product } from './orders.ts';

/*
  2026-12-26: 経営の数字（試作）。
  売上・支払い・合格は、自社の記録と決済の記録から数える。GA4の数字は「広告経由」にだけ使う。
  まだ数えられない項目は null にし、画面では「まだ計測していません」と出す。0とは書かない。推測で埋めない。
  個人の名前・会話・健康の情報・一人ひとりの成績は、受け取らないし、返さない。
*/

export interface ReportInput {
  from: number; to: number;
  products: Product[];
  orders: Order[];
  attempts: Attempt[];
  /** ほかの記録から持ってくる数。分からないものは null。 */
  other: {
    freeMembers: number | null; paidMembers: number | null; joined: number | null; left: number | null; membersAtStart: number | null;
    textbookUsers: number | null; drillUsers: number | null; mockExamUsers: number | null;
    membershipSales: number | null; membershipFees: number | null; aiCost: number | null; videoCost: number | null; reviewCost: number | null;
    joinedAfterExam: number | null; adSignups: number | null;
  };
}
export interface ReportLine { key: string; label: string; value: number | null; unit: '人' | '件' | '円' | '%'; note?: string }
export interface ProductLine { productId: string; name: string; count: number; sales: number; refunds: number; fees: number | null; gross: number | null }
export interface Report { lines: ReportLine[]; products: ProductLine[]; attention: number }

const rate = (a: number | null, b: number | null) => (a === null || !b ? null : Math.round((a / b) * 1000) / 10);
const people = <T,>(rows: T[], who: (r: T) => string) => new Set(rows.map(who)).size;

export function managementReport(x: ReportInput): Report {
  const within = (t: number | null) => t !== null && t >= x.from && t < x.to;
  const placed = x.orders.filter((o) => within(o.createdAt));
  const paid = x.orders.filter((o) => within(o.paidAt));
  const done = x.attempts.filter((a) => a.voided === null && a.result && within(a.submittedAt));
  const passed = (t: Track) => new Set(x.attempts.filter((a) => a.voided === null && a.track === t && a.result?.passed).map((a) => a.candidateId));
  const passedNow = new Set(done.filter((a) => a.result!.passed).map((a) => `${a.candidateId}/${a.track}`));
  // 再受験＝同じ資格で、これより前に受けた記録がある人。
  const again = done.filter((a) => x.attempts.some((b) => b.voided === null && b.candidateId === a.candidateId && b.track === a.track && b.startedAt < a.startedAt));
  const kentei = passed('kentei');
  const toManager = [...new Set(x.orders.filter((o) => o.track === 'manager' && o.paidAt !== null).map((o) => o.candidateId))].filter((c) => kentei.has(c)).length;

  const products = x.products.map((p): ProductLine => {
    const rows = paid.filter((o) => o.productId === p.id);
    const sales = rows.reduce((n, o) => n + o.amount, 0);
    const refunds = rows.reduce((n, o) => n + o.refundedAmount, 0);
    const fees = rows.some((o) => o.fee === null) ? null : rows.reduce((n, o) => n + o.fee!, 0);
    return { productId: p.id, name: p.name, count: rows.length, sales, refunds, fees, gross: fees === null ? null : sales - refunds - fees };
  });
  const sum = (k: 'sales' | 'refunds') => products.reduce((n, p) => n + p[k], 0);
  const examFees = products.some((p) => p.fees === null) ? null : products.reduce((n, p) => n + p.fees!, 0);
  const o = x.other;
  const allFees = examFees === null || o.membershipFees === null ? null : examFees + o.membershipFees;
  const lines: ReportLine[] = [
    { key: 'freeMembers', label: '無料会員', value: o.freeMembers, unit: '人' },
    { key: 'paidMembers', label: '正会員', value: o.paidMembers, unit: '人' },
    { key: 'joined', label: '新しい正会員', value: o.joined, unit: '人' },
    { key: 'left', label: '正会員の退会', value: o.left, unit: '人' },
    { key: 'kept', label: '正会員の継続率', value: o.membersAtStart === null || o.left === null ? null : rate(o.membersAtStart - o.left, o.membersAtStart), unit: '%', note: '月のはじめにいた正会員のうち、続けている割合' },
    { key: 'textbookUsers', label: '教科書を使った人', value: o.textbookUsers, unit: '人' },
    { key: 'drillUsers', label: 'ドリルを使った人', value: o.drillUsers, unit: '人' },
    { key: 'mockExamUsers', label: '模擬試験を使った人', value: o.mockExamUsers, unit: '人' },
    { key: 'placed', label: '受験の申込', value: placed.length, unit: '件' },
    { key: 'paid', label: '支払いの完了', value: paid.length, unit: '件' },
    { key: 'passed', label: '合格した人', value: passedNow.size, unit: '人' },
    { key: 'retook', label: '再受験した人', value: people(again, (a) => `${a.candidateId}/${a.track}`), unit: '人' },
    { key: 'toManager', label: '呼吸検定から呼吸マネージャーへ進んだ割合', value: rate(toManager, kentei.size), unit: '%', note: 'これまでの合格者のうち、申し込んで支払った人' },
    { key: 'toMember', label: '受験から正会員になった割合', value: rate(o.joinedAfterExam, people(done, (a) => a.candidateId)), unit: '%' },
    { key: 'examSales', label: '検定の売上（返金を引いた額）', value: sum('sales') - sum('refunds'), unit: '円' },
    { key: 'membershipSales', label: '月額会費の売上', value: o.membershipSales, unit: '円' },
    { key: 'fees', label: '決済の手数料', value: allFees, unit: '円' },
    { key: 'aiCost', label: 'AIの費用', value: o.aiCost, unit: '円' },
    { key: 'videoCost', label: '動画の保存費用', value: o.videoCost, unit: '円' },
    { key: 'reviewCost', label: '審査の費用', value: o.reviewCost, unit: '円' },
    { key: 'adSignups', label: '広告から登録した人', value: o.adSignups, unit: '人', note: 'GA4の数字。協力した人の分だけなので、実際より少なく出る' },
  ];
  return { lines, products, attention: x.orders.filter((r) => r.attention !== null).length };
}

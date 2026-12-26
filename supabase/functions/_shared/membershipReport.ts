/*
  2026-12-26: 正会員の割引が、会員の獲得と継続につながったかを比べる（試作）。
  割引に必要な会費の月数（1・2・3か月）を変えたとき、その条件で申し込んだ人どうしを分けて比べる。
  - 受験・会費・決済の数は、自社の記録と決済の記録から渡す。GA4の数は使わない。
  - 分からない値は null のまま返す。0 とは書かない。
  - 継続率は、入会からその月数が過ぎた人だけで計算する。過ぎた人がいなければ null。
  - 1人ずつの行は受け取るが、返すのは合計だけ。10人より少ない組には印を付ける。
*/
export interface MemberRow {
  audience: 'general' | 'member';
  /** 申し込んだときの割引の条件（会費の月数）。一般価格で申し込んだ人は、そのとき案内していた条件。 */
  rule: number;
  /** 割引前の受験料と、実際に受け取った受験料（返金を引いたあと）。 */
  listPrice: number; examPaid: number; examFee: number | null;
  joinedAt: number | null;
  /** 呼吸検定の申込をきっかけに入会したか。本人に聞いたときだけ入れる。 */
  joinedForExam: boolean | null;
  firstDuesAt: number | null; endedAt: number | null;
  duesPaid: number | null; duesFee: number | null;
  acquisitionCost: number | null; aiCost: number | null;
}
export interface RuleLine {
  rule: number; people: number; small: boolean; general: number; members: number;
  joinedForExam: number | null;
  /** 入会した人のうち、最初の会費を払った割合。 */
  firstDuesRate: number | null;
  kept: Record<1 | 3 | 6 | 12, { rate: number | null; of: number }>;
  examSales: number; duesSales: number | null; totalSales: number | null;
  discount: number; acquisitionCost: number | null; fees: number | null; aiCost: number | null;
  /** 売上から、手数料・獲得費用・AI費用を引いた、1人あたりの額。1つでも分からなければ null。 */
  profitPerPerson: number | null;
}
const MARKS = [1, 3, 6, 12] as const;
/** 1人でも分からなければ、合計も分からない。 */
const sum = (v: (number | null)[]): number | null => (v.some((x) => x === null) ? null : (v as number[]).reduce((a, b) => a + b, 0));
function monthsLater(ms: number, n: number): number {
  const d = new Date(ms); const day = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.getTime();
}

export function compareRules(rows: readonly MemberRow[], now: number): RuleLine[] {
  return [...new Set(rows.map((r) => r.rule))].sort((a, b) => a - b).map((rule) => {
    const g = rows.filter((r) => r.rule === rule);
    const joined = g.filter((r) => r.joinedAt !== null);
    const examSales = g.reduce((n, r) => n + r.examPaid, 0);
    // 会員でない人の会費は、分からないのではなく0。
    const duesSales = sum(g.map((r) => (r.joinedAt === null ? 0 : r.duesPaid)));
    const fees = sum(g.flatMap((r) => [r.examPaid ? r.examFee : 0, r.joinedAt === null ? 0 : r.duesFee]));
    const [acquisitionCost, aiCost] = [sum(g.map((r) => r.acquisitionCost)), sum(g.map((r) => r.aiCost))];
    const totalSales = duesSales === null ? null : examSales + duesSales;
    const cost = sum([fees, acquisitionCost, aiCost]);
    const asked = joined.filter((r) => r.joinedForExam !== null);
    const kept = Object.fromEntries(MARKS.map((m) => {
      const old = joined.filter((r) => monthsLater(r.joinedAt!, m) <= now);
      return [m, { of: old.length, rate: old.length ? old.filter((r) => r.endedAt === null || r.endedAt >= monthsLater(r.joinedAt!, m)).length / old.length : null }];
    })) as RuleLine['kept'];
    return {
      rule, people: g.length, small: g.length < 10, general: g.filter((r) => r.audience === 'general').length, members: g.filter((r) => r.audience === 'member').length,
      joinedForExam: asked.length ? asked.filter((r) => r.joinedForExam).length : null,
      firstDuesRate: joined.length ? joined.filter((r) => r.firstDuesAt !== null).length / joined.length : null,
      kept, examSales, duesSales, totalSales,
      discount: g.filter((r) => r.audience === 'member' && r.examPaid > 0).reduce((n, r) => n + r.listPrice - r.examPaid, 0),
      acquisitionCost, fees, aiCost,
      profitPerPerson: totalSales === null || cost === null ? null : Math.round((totalSales - cost) / g.length),
    };
  });
}

/**
 * 検定・講座・会費の、月ごとの数え方。
 * 入力は、決済側から出した記録を、氏名やメールを含まない番号に置き換えたもの。
 * このファイルは数え方の見本で、本番の会員データには触れない。サイトにも含まれない。
 *
 * リンクを押した数は売上ではないので、ここには入れない。
 */
import { jstParts } from '../src/lib/membershipOffers';

export interface PaymentRow {
  /** 決済の番号。同じ番号が2回届いても1件と数える。 */
  id: string;
  /** 個人を表さない番号。同じ人は同じ番号。 */
  person: string;
  kind: 'initial' | 'fee' | 'refund' | 'cancel';
  product?: 'exam3' | 'manager' | 'membership';
  amount: number;
  status: 'paid' | 'failed';
  at: string;
  /** 会費と返金が対象にしている月（YYYY-MM）。返金は、どの会費を返したか。 */
  coversMonth?: string;
  /** どの入口から来たか。決済側で分からなければ空。 */
  route?: string;
}

export interface MonthReport {
  month: string;
  /** 初回の検定・講座の入金（会費は含まない）。 */
  initialSales: { exam3: number; manager: number; total: number };
  /** この月に初めて登録した実人数。 */
  newMembers: number;
  /** 月末の時点で、登録済みだが会費をまだ1度も払っていない実人数（失効を除く）。 */
  inFreePeriod: number;
  /** この月に、初めて会費を払った実人数。 */
  firstFeePaid: number;
  /** この月の会費が支払済みで、返金も失効もしていない実人数。 */
  activePaid: number;
  feeIncome: number;
  refunds: { count: number; amount: number };
  /** この月に失効・退会した実人数。 */
  cancelled: number;
  failedPayments: number;
  /** 入口が分からない初回入金の件数。推測で割り振らない。 */
  unattributed: number;
}

const monthOf = (iso: string) => {
  const p = jstParts(new Date(iso));
  return `${p.year}-${String(p.month).padStart(2, '0')}`;
};

export function monthlyReport(rows: readonly PaymentRow[], month: string): MonthReport {
  const unique = [...new Map(rows.map((r) => [r.id, r])).values()];
  const upTo = unique.filter((r) => monthOf(r.at) <= month);
  const inMonth = upTo.filter((r) => monthOf(r.at) === month);
  const paid = (rs: PaymentRow[], kind: PaymentRow['kind']) => rs.filter((r) => r.kind === kind && r.status === 'paid');
  const firstMonth = (kind: 'initial' | 'fee') => {
    const m = new Map<string, string>();
    for (const r of paid(upTo, kind)) {
      const v = monthOf(r.at);
      if (!m.has(r.person) || v < m.get(r.person)!) m.set(r.person, v);
    }
    return m;
  };
  const registered = firstMonth('initial');
  const firstFee = firstMonth('fee');
  const cancelled = new Set(upTo.filter((r) => r.kind === 'cancel').map((r) => r.person));
  const refundedThisMonthFee = new Set(paid(upTo, 'refund').filter((r) => r.coversMonth === month).map((r) => r.person));
  const paidThisMonthFee = new Set(paid(upTo, 'fee').filter((r) => r.coversMonth === month).map((r) => r.person));
  const sum = (rs: PaymentRow[]) => rs.reduce((n, r) => n + r.amount, 0);
  const initial = paid(inMonth, 'initial');
  const exam3 = sum(initial.filter((r) => r.product === 'exam3'));
  const manager = sum(initial.filter((r) => r.product === 'manager'));
  const refunds = paid(inMonth, 'refund');
  return {
    month,
    initialSales: { exam3, manager, total: exam3 + manager },
    newMembers: [...registered.values()].filter((m) => m === month).length,
    inFreePeriod: [...registered.keys()].filter((p) => !firstFee.has(p) && !cancelled.has(p)).length,
    firstFeePaid: [...firstFee.values()].filter((m) => m === month).length,
    activePaid: [...paidThisMonthFee].filter((p) => !refundedThisMonthFee.has(p) && !cancelled.has(p)).length,
    feeIncome: sum(paid(inMonth, 'fee')),
    refunds: { count: refunds.length, amount: sum(refunds) },
    cancelled: new Set(inMonth.filter((r) => r.kind === 'cancel').map((r) => r.person)).size,
    failedPayments: inMonth.filter((r) => r.status === 'failed').length,
    unattributed: initial.filter((r) => !r.route).length,
  };
}

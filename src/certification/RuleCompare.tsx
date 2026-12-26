import { compareRules, type MemberRow } from '../../supabase/functions/_shared/membershipReport';

/* 見本：割引に必要な会費の月数を変えたとき、何を比べられるか。人数も金額も架空。 */
const NOW = Date.UTC(2028, 3, 1);
const T = Date.UTC(2027, 1, 1);
const MONTH = 30.5 * 86_400_000;
const ROWS: MemberRow[] = [1, 2, 3].flatMap((rule) => Array.from({ length: 12 }, (_, i): MemberRow => {
  const joined = i < 14 - rule * 3;
  const months = joined ? [14, 8, 4, 2, 1][(i + rule) % 5] : 0;
  const paid = joined ? 3300 : 5500;
  return { audience: joined ? 'member' : 'general', rule, listPrice: 5500, examPaid: paid, examFee: Math.round(paid * 0.036), joinedAt: joined ? T : null, joinedForExam: joined ? i % 3 !== 0 : null, firstDuesAt: joined ? T + MONTH : null, endedAt: joined && months < 14 ? T + months * MONTH : null, duesPaid: joined ? months * 1100 : null, duesFee: joined ? Math.round(months * 1100 * 0.036) : null, acquisitionCost: 0, aiCost: null };
}));
const yen = (n: number | null) => (n === null ? 'まだ分からない' : `${n.toLocaleString('ja-JP')}円`);
const pct = (n: number | null) => (n === null ? 'まだ分からない' : `${Math.round(n * 100)}%`);

export function RuleCompare() {
  const lines = compareRules(ROWS, NOW);
  const row = (name: string, f: (l: (typeof lines)[number]) => string) => <tr key={name}><th scope="row">{name}</th>{lines.map((l) => <td key={l.rule}>{f(l)}</td>)}</tr>;
  return (
    <section className="ct-card">
      <h2>割引の条件を変えたときの比較</h2>
      <p>人数も金額も架空の見本です。申し込んだときの条件ごとに分けて比べます。受験・会費・決済は自社の記録から数え、GA4は使いません。</p>
      <div className="ct-scroll"><table className="ct-table">
        <thead><tr><td />{lines.map((l) => <th key={l.rule} scope="col">会費{l.rule}か月</th>)}</tr></thead>
        <tbody>
          {row('一般で受験', (l) => `${l.general}人`)}{row('正会員で受験', (l) => `${l.members}人`)}{row('検定がきっかけの入会', (l) => (l.joinedForExam === null ? 'まだ分からない' : `${l.joinedForExam}人`))}
          {row('最初の会費を払った', (l) => pct(l.firstDuesRate))}{([1, 3, 6, 12] as const).map((m) => row(`${m}か月後も会員`, (l) => pct(l.kept[m].rate)))}
          {row('受験料と会費の合計', (l) => yen(l.totalSales))}{row('割引した額', (l) => yen(l.discount))}{row('決済の手数料', (l) => yen(l.fees))}{row('会員の獲得にかかった額', (l) => yen(l.acquisitionCost))}{row('AIの費用', (l) => yen(l.aiCost))}{row('1人あたりの利益', (l) => yen(l.profitPerPerson))}
        </tbody>
      </table></div>
      <p className="ct-note">1つでも分からない費用があると、利益は計算しません。10人より少ない組どうしの差は、偶然のことが多いので、判断に使いません。</p>
    </section>
  );
}

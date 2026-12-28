import { useEffect, useMemo, useState } from 'react';
import { usableEntitlement } from '../../supabase/functions/_shared/certification';
import { managementReport, type Report } from '../../supabase/functions/_shared/managementReport';
import { placeOrder, quote, requestRefund, type Order, type Quote } from '../../supabase/functions/_shared/orders';
import { demoStore } from './demoServer';
import { DEMO_MEMBERS, DEMO_PRODUCTS, DEMO_SETTINGS, demoOrderEnv, demoOrders, demoPay } from './demoOrders';

const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`;
const STATUS: Record<Order['status'], string> = { pending: '支払い待ち', paid: '支払い済み', failed: '支払いができなかった', expired: '時間切れ', refunded: '返金済み' };
const ATTENTION: Record<NonNullable<Order['attention']>, string> = { no_account: '登録を消した人の支払い', amount_mismatch: '金額が違う', duplicate_payment: '二重の支払い', partial_refund: '一部だけ返金', discount_reused: '同じ会員番号で、割引が2回使われた', refund_after_use: '受験のあとの返金', refund_failed: '返金の失敗' };

export function OrdersPreview({ view }: { view: 'orders' | 'report' }) {
  const { env, orders } = useMemo(() => {
    const certs = demoStore();
    const o = demoOrders(certs);
    for (const [id, m] of Object.entries(DEMO_MEMBERS)) o.members.set(id, m.membership(Date.now()));
    return { env: demoOrderEnv(certs, o), orders: o };
  }, []);
  const [who, setWho] = useState('demo-free');
  const [quotes, setQuotes] = useState<Quote[] | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [left, setLeft] = useState<string>('');
  const [error, setError] = useState('');
  const [report, setReport] = useState<Report | null>(null);

  const load = async (id: string) => {
    setQuotes(await Promise.all(['kentei', 'manager'].map((p) => quote(env, id, p))));
    const r = await usableEntitlement(env, id, 'kentei');
    setLeft(r.right ? `呼吸検定を、あと${r.left}回受けられます。期限は${new Date(r.right.expiresAt).toLocaleDateString('ja-JP')}です。` : '今、受けられる試験はありません。');
    setOrder(orders.all.size ? [...orders.all.values()].filter((o) => o.candidateId === id).slice(-1)[0] ?? null : null);
  };
  // 最初に1回だけ読む。人を切り替えたときは、ボタンの側で読む。
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void load(who); }, []);
  const run = async (work: () => Promise<unknown>) => {
    setError('');
    try { await work(); } catch (e) { setError(e instanceof Error ? e.message : 'うまくいきませんでした。'); }
    await load(who);
  };
  const makeReport = () => setReport(managementReport({
    from: Date.now() - 30 * 86_400_000, to: Date.now() + 1000, products: DEMO_PRODUCTS, orders: [...orders.all.values()], attempts: [],
    // 見本の数。実際の会員数や費用ではない。
    other: { freeMembers: 1200, paidMembers: 180, joined: 14, left: 5, membersAtStart: 171, textbookUsers: null, drillUsers: null, mockExamUsers: null, membershipSales: 198_000, membershipFees: null, aiCost: 4200, videoCost: 0, reviewCost: null, joinedAfterExam: null, adSignups: null },
  }));

  if (view === 'report') return (
    <section className="ct-card">
      <h2>経営の数字</h2>
      <p>会員数、会費、AIの費用は、見本の数です。申込と売上は、「申込と支払い」で試した分だけを数えます。</p>
      <button type="button" className="ct-main" onClick={makeReport}>今の数字を出す</button>
      {report && (
        <>
          <table className="ct-table"><tbody>
            {report.lines.map((l) => <tr key={l.key}><th scope="row">{l.label}{l.note && <small>{l.note}</small>}</th><td>{l.value === null ? <em>まだ計測していません</em> : l.unit === '円' ? yen(l.value) : `${l.value.toLocaleString('ja-JP')}${l.unit}`}</td></tr>)}
          </tbody></table>
          <h3>商品ごとの売上</h3>
          <table className="ct-table"><tbody>
            {report.products.filter((p) => p.count > 0).map((p) => <tr key={p.productId}><th scope="row">{p.name}<small>{p.count}件／返金 {yen(p.refunds)}／決済手数料 {p.fees === null ? '不明' : yen(p.fees)}</small></th><td>{yen(p.sales)}<small>手数料を引くと {p.gross === null ? '不明' : yen(p.gross)}</small></td></tr>)}
            {report.products.every((p) => p.count === 0) && <tr><td>まだ支払いがありません。</td></tr>}
          </tbody></table>
        </>
      )}
    </section>
  );

  return (
    <>
      <section className="ct-card">
        <h2>だれとして申し込みますか</h2>
        <div className="ct-choices">
          {Object.entries(DEMO_MEMBERS).map(([id, m]) => <button key={id} type="button" aria-pressed={who === id} onClick={() => { setWho(id); setError(''); void load(id); }}>{m.label}</button>)}
        </div>
      </section>
      {error && <p className="ct-error" role="alert">{error}</p>}
      {quotes?.map((q) => (
        <section className="ct-card" key={q.product.id}>
          <h2>{q.product.name}</h2>
          <p className="ct-price"><b>{yen(q.price.amount)}</b>（税込）{q.memberAllowed && <span>正会員の価格。一般は{yen(q.general)}</span>}</p>
          {!q.memberAllowed && q.memberAmount !== null && <p className="ct-note">会費を{DEMO_SETTINGS.memberMinPaidMonths}か月以上払った正会員は、{yen(q.memberAmount)}です。{who === 'demo-trial' && 'まだ無料の月なので、一般の価格になります。'}</p>}
          <p>{q.product.windowDays}日のあいだに{q.product.attempts}回まで受けられます。追加の支払いはありません。</p>
          <button type="button" className="ct-main" onClick={() => run(() => placeOrder(env, who, q.product.id))}>申し込む</button>
        </section>
      ))}
      {order && (
        <section className="ct-card">
          <h2>申込の状況</h2>
          <dl className="ct-facts">
            <div><dt>商品</dt><dd>{DEMO_PRODUCTS.find((p) => p.id === order.productId)!.name}</dd></div>
            <div><dt>金額</dt><dd>{yen(order.amount)}</dd></div>
            <div><dt>状況</dt><dd>{STATUS[order.status]}</dd></div>
          </dl>
          {order.attention && <p className="ct-error">確認が必要：{ATTENTION[order.attention]}</p>}
          <p role="status">{left}</p>
          <div className="ct-demo">
            <b>見本の決済（お金は動きません）</b>
            {order.status === 'pending' && <>
              <button type="button" onClick={() => run(() => demoPay(env, order, 'paid'))}>支払いが成功</button>
              <button type="button" onClick={() => run(() => demoPay(env, order, 'failed'))}>支払いが失敗</button>
            </>}
            {order.status === 'paid' && <button type="button" onClick={() => run(async () => { await requestRefund(env, order.id); await demoPay(env, order, 'refunded'); })}>返金する</button>}
            {order.status === 'failed' && <span>もう一度「申し込む」を押すと、同じ申込の続きから支払えます。</span>}
          </div>
        </section>
      )}
    </>
  );
}

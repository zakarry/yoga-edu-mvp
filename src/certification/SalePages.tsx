import { useEffect, useState } from 'react';
import { checkoutText, lastStart, expiryOf } from '../../supabase/functions/_shared/saleLegal';
import type { Order } from '../../supabase/functions/_shared/orders';
import { DEMO_PARTIES, DEMO_SELLER } from './demoOrders';
import { LEGAL_LINKS, LegalPage, rich, type LegalDoc, type LegalPageId } from './LegalPage';
import type { World } from './demoWorld';

/* 見本：規約と表示の3ページと、Stripeの画面に出す文。販売者を入れると、どこが変わるかも見られる。 */
export function SalePages({ world, page, docs, onPage, onChange, onNumber }: { world: World; page: LegalPageId; docs: LegalDoc[]; onPage: (p: LegalPageId) => void; onChange: () => Promise<void>; onNumber: () => void }) {
  const decided = world.orders.seller.now !== DEMO_PARTIES;
  const [order, setOrder] = useState<Order | null>(null);
  useEffect(() => { setOrder([...world.orders.all.values()].slice(-1)[0] ?? null); }, [world]);
  const text = order && checkoutText(order);
  const open = (id: LegalPageId | 'number') => { if (id === 'number') onNumber(); else { onPage(id); window.scrollTo(0, 0); } };
  return (
    <>
      <div className="ct-demo ct-demo-top">
        <b>見本の販売者（黄色は、まだ決まっていないところ）</b>
        <button type="button" aria-pressed={!decided} onClick={() => { world.orders.seller.now = DEMO_PARTIES; void onChange(); }}>未定</button>
        <button type="button" aria-pressed={decided} onClick={() => { world.orders.seller.now = DEMO_SELLER; void onChange(); }}>架空の会社を入れる</button>
      </div>
      <div className="ct-tabs ct-tabs3" role="group" aria-label="ページ">{LEGAL_LINKS.map(([id, label]) => <button key={id} type="button" aria-pressed={page === id} onClick={() => open(id)}>{label}</button>)}</div>
      <LegalPage doc={docs.find((d) => d.id === page)!} onOpen={open} />
      <section className="ct-card">
        <h2>Stripeの支払い画面に出す文</h2>
        {order && text ? (
          <>
            <p><b>{order.contract!.product.name}</b><br />{text.description}</p>
            {text.note.split('\n\n').map((p) => <p key={p}>{p.split('**').map((t, i) => (i % 2 ? <b key={t}>{t}</b> : <span key={t}>{rich(t, open)}</span>))}</p>)}
            <p className="ct-note">支払いのボタンのすぐ上に出ます。最後に始められるのは {lastStart(expiryOf(order.createdAt, order.contract!.product.windowDays, order.contract!.product.expiryRule))} です。</p>
          </>
        ) : <p>「受験者の画面」で申し込むと、その注文の内容で、ここに出ます。</p>}
      </section>
    </>
  );
}

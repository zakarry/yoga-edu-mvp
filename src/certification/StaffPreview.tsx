import { useCallback, useEffect, useMemo, useState } from 'react';
import type { BankQuestion } from '../../supabase/functions/_shared/certificationSql';
import { QuestionReview, type ReviewItem } from './QuestionReview';
import { Approver, ReviewKeep } from './ReviewKeep';
import { DEMO_PEOPLE, DEMO_STAFF, type World } from './demoWorld';

/* 運営の画面。窓口（staff.*）にだけ頼む。管理者で、追加の認証が済んだ人だけが使える。 */
const WHY: Record<string, string> = { no_account: '登録を消した人の支払い', amount_mismatch: '金額が、注文と違います', duplicate_payment: '二重に支払われています', partial_refund: '一部だけ返金されています', refund_after_use: '受験のあとに返金されました', discount_reused: '同じ会員番号で、割引が2回使われました' };
type Order = { id: string; product: string; amount: number; attention: string; duplicateAmount: number | null; refundAskedAt: number | null; createdAt: number };
type Ask = { candidate: string; memberNo: string; askedAt: number };
type Try = { id: string; startedAt: number; submittedAt: number | null; voided: boolean; passed: boolean };
const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`;
const at = (t: number) => new Date(t).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' });

/** サーバーの記録を、承認の画面の形に直す。 */
export function toReviewItem(q: BankQuestion): ReviewItem {
  const d = q.details as Partial<ReviewItem>;
  return {
    id: q.id, version: q.version, field: q.field, level: d.level ?? '', text: q.text, choices: q.choices, answer: q.answer, reasons: d.reasons ?? [],
    safety: q.field === '安全', critical: q.critical, group: q.group, refs: d.refs ?? [], figures: d.figures ?? [], sources: d.sources ?? [],
    lane: d.lane ?? 'decide', tags: d.tags ?? [], mine: d.mine ?? null, kind: d.kind ?? '', note: d.note ?? '', before: d.before ?? null, history: q.reviews, hash: q.hash, checked: d.checked ?? null,
  };
}

export function StaffPreview({ world }: { world: World }) {
  const [tab, setTab] = useState<'orders' | 'members' | 'questions'>('orders');
  const call = useMemo(() => world.call(DEMO_STAFF), [world]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [asks, setAsks] = useState<Ask[]>([]);
  const [items, setItems] = useState<ReviewItem[]>([]);
  const [approver, setApprover] = useState('');
  const [tries, setTries] = useState<{ order: string; list: Try[] } | null>(null);
  const [orderId, setOrderId] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const ask = useCallback(async <T,>(action: string, body?: Record<string, unknown>) => {
    const r = await call(action, body);
    if (r.status !== 200) throw new Error((r.body as { error: string }).error);
    return r.body as T;
  }, [call]);
  const load = useCallback(async () => {
    const [o, m, q] = await Promise.all([ask<{ orders: Order[] }>('staff.attention'), ask<{ requests: Ask[] }>('staff.members'), ask<{ questions: BankQuestion[] }>('staff.questions', { track: 'kentei' })]);
    setOrders(o.orders); setAsks(m.requests); setItems(q.questions.map(toReviewItem));
  }, [ask]);
  useEffect(() => { void load(); }, [load]);
  const run = async (work: () => Promise<unknown>) => { setError(''); try { await work(); await load(); } catch (e) { setError(e instanceof Error ? e.message : 'うまくいきませんでした。'); } };
  const recent = [...world.orders.all.values()].filter((o) => o.status === 'paid');
  return (
    <>
      <h1>運営の画面</h1>
      <div className="ct-tabs ct-tabs3" role="group" aria-label="運営の仕事">
        <button type="button" aria-pressed={tab === 'orders'} onClick={() => setTab('orders')}>注文{orders.length > 0 && `（${orders.length}）`}</button>
        <button type="button" aria-pressed={tab === 'members'} onClick={() => setTab('members')}>会員の確認{asks.length > 0 && `（${asks.length}）`}</button>
        <button type="button" aria-pressed={tab === 'questions'} onClick={() => setTab('questions')}>問題の承認</button>
      </div>
      {error && <p className="ct-error" role="alert">{error}</p>}
      {tab === 'orders' && (
        <>
          <section className="ct-card">
            <h2>確認が必要な注文</h2>
            {!orders.length && <p>いまはありません。「受験者の画面」で「2回払ってしまったことにする」を押すと、ここに出ます。</p>}
            {orders.map((o) => (
              <div key={o.id} className="ct-task">
                <b>{WHY[o.attention]}</b>
                <p>注文 {o.id.slice(0, 8)}　{yen(o.amount)}　{at(o.createdAt)}</p>
                {o.attention === 'duplicate_payment' && !o.refundAskedAt && <button type="button" className="ct-main" onClick={() => void run(async () => { await ask('staff.refundDuplicate', { order: o.id }); await new Promise((r) => { window.setTimeout(r, 200); }); })}>重なった{yen(o.duplicateAmount ?? o.amount)}を返金する</button>}
                {o.refundAskedAt && <p>返金を頼みました。決済会社からの知らせを待っています。</p>}
                {o.attention !== 'duplicate_payment' && <button type="button" onClick={() => void run(() => ask('staff.settle', { order: o.id, reason: '確認した' }))}>確認を終える</button>}
              </div>
            ))}
          </section>
          <section className="ct-card">
            <h2>障害があったとき</h2>
            <p>受験を無効にすると、回数が戻ります。期限が近いときは、14日は受けられるように延びます。合格した受験は無効にできません。</p>
            <label className="ct-improve">注文<select className="ct-select" value={orderId} onChange={(e) => { setOrderId(e.target.value); void run(async () => { if (e.target.value) setTries({ order: e.target.value, list: (await ask<{ attempts: Try[] }>('staff.attempts', { order: e.target.value })).attempts }); else setTries(null); }); }}><option value="">選んでください</option>{recent.map((o) => <option key={o.id} value={o.id}>{o.id.slice(0, 8)}　{yen(o.amount)}</option>)}</select></label>
            {tries && !tries.list.length && <p>この注文では、まだ受験が始まっていません。</p>}
            {tries && tries.list.length > 0 && <label className="ct-improve">理由<textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></label>}
            {tries?.list.map((t) => (
              <div key={t.id} className="ct-task"><p>{at(t.startedAt)} に開始　{t.voided ? '無効にしました' : t.passed ? '合格' : t.submittedAt ? '提出ずみ' : '途中'}</p>
                {!t.voided && !t.passed && <button type="button" onClick={() => void run(async () => { await ask('staff.void', { attempt: t.id, reason }); setReason(''); setTries({ order: tries.order, list: (await ask<{ attempts: Try[] }>('staff.attempts', { order: tries.order })).attempts }); })}>無効にして、回数を戻す</button>}
              </div>
            ))}
          </section>
        </>
      )}
      {tab === 'members' && (
        <section className="ct-card">
          <h2>正会員の確認の依頼</h2>
          <p>会員サイトの記録と照らして、有効な正会員で、会費を1か月分以上払っていることを確かめます。メールアドレスが同じというだけでは、確かめたことにしません。</p>
          {!asks.length && <p>いまはありません。「受験者の画面」の「正会員の割引について」から依頼すると、ここに出ます。</p>}
          {asks.map((a) => (
            <div key={a.candidate} className="ct-task">
              <b>会員番号 {a.memberNo}</b><p>{at(a.askedAt)}　{DEMO_PEOPLE.find((p) => p.id === a.candidate)?.label}</p>
              <div className="ct-row">
                <button type="button" className="ct-main" onClick={() => void run(() => ask('staff.member', { candidate: a.candidate, ok: true, paidMonths: 1, days: 31 }))}>会費1か月分を確認した（31日有効）</button>
                <button type="button" onClick={() => void run(() => ask('staff.member', { candidate: a.candidate, ok: false }))}>確認できなかった</button>
              </div>
            </div>
          ))}
        </section>
      )}
      {tab === 'questions' && (
        <>
          <p>見本の足し算の問題です。本物の問題は、ここには入れていません。</p>
          <Approver value={approver} onChange={setApprover} />
          <QuestionReview items={items} onDecide={async (q, decision, comment) => { if (!approver.trim()) throw new Error('先に、承認する人の名前を入れてください。'); await ask('staff.review', { question: q.id, version: q.version, hash: q.hash, decision, comment, approver }); await load(); }} />
          <ReviewKeep items={items} onRestore={async (records) => { for (const r of records) await ask('staff.review', { question: r.id, version: r.version, hash: r.hash, decision: r.decision, comment: r.comment, approver: r.by, decidedAt: r.at, source: 'file' }); await load(); }} />
        </>
      )}
    </>
  );
}

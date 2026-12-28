import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { Call } from './ExamJourney';

/*
  2026-12-29: 運営の画面。窓口（staff.*）にだけ頼む。管理者で、追加の認証が済んだ人だけが使える（決めるのはサーバー）。
  氏名・メール・試験の答え・点数は出さない。どの操作も、だれが・いつ・なぜ・前と後の状態を、サーバーが残す。
*/
export const WHY: Record<string, string> = {
  no_account: '登録を消した人の支払い', amount_mismatch: '金額が、注文と違います', duplicate_payment: '二重に支払われています', partial_refund: '一部だけ返金されています',
  refund_after_use: '受験のあとに返金されました', discount_reused: '同じ会員番号で、割引が2回使われました', refund_failed: '返金が失敗しました。お金は戻っていません',
};
const STATUS: Record<string, string> = { pending: '支払い待ち', paid: '支払い済み', failed: '支払い失敗', expired: '期限切れ', refunded: '返金済み' };
const ACTION: Record<string, string> = {
  refund: '返金を頼んだ', refundAgain: 'もう一度、返金を頼んだ', restoreRight: '受験できる状態に戻した', 'refund.force': '受験のあとの返金を頼んだ', refundDuplicate: '二重の分の返金を頼んだ', settle: '確認を終えた', extend: '期限を延ばした', void: '受験を無効にした',
  hold: '結果を保留にした', release: '保留をやめた', cancelPass: '合格を取り消した', restorePass: '取消しを戻した', finding: '照合の確認を終えた',
};
const DIFF: Record<string, [string, string]> = {
  payment_not_recorded: ['支払われているのに、注文は支払い待ちです', '決済会社の画面で、この支払いの知らせ（checkout.session.completed）を送り直してください。届くと、受験できるようになります。'],
  unknown_payment: ['注文が見つからない入金です', '決済会社の画面で内容を確かめてください。'],
  wrong_account: ['別の口座の注文への入金です', '入金した口座の画面で内容を確かめ、返金するかを決めてください。'],
  amount_differs: ['入金の額が、注文と違います', '差が出た理由を確かめてください。'],
  second_payment: ['同じ注文に、もう1つ入金があります', '決済会社の画面で確かめ、重なっていれば、その分を返してください。'],
  refund_not_recorded: ['決済会社では返金済みですが、注文に記録がありません', '決済会社の画面で、返金の知らせ（charge.refunded）を送り直してください。'],
  refund_missing: ['注文は返金済みですが、決済会社の返金額が足りません', '返金が失敗していないか、決済会社の画面で確かめてください。'],
  refund_stuck: ['返金を頼んで1日たちましたが、返金されていません', '決済会社の画面で、残高と返金の状態を確かめてください。'],
  payment_missing: ['注文は支払い済みですが、決済会社に入金がありません', '決済の番号を、決済会社の画面で探してください。'],
  no_right: ['支払い済みなのに、受験できるようになっていません', '開発の担当へ知らせてください。'],
  disputed: ['不審請求（カード会社への異議申立て）です', '回答の期限があります。決済会社の画面で、すぐに確かめてください。'],
};
const EVENT: Record<string, string> = { wrong_account: '注文とは別の口座からの知らせ', unknown_order: '注文が見つからない知らせ' };
type Alert = { id: string; amount: number; attention: string; duplicateAmount: number | null; refundAskedAt: number | null; createdAt: number };
type Stray = { id: string; account: string; ref: string; amount: number; outcome: string; at: number };
type Found = {
  id: string; status: string; amount: number; seller: string | null; attention: string | null; paymentRef: string | null; createdAt: number; paidAt: number | null; refundAskedAt: number | null; refundedAt: number | null;
  account: { label: string; holder: string; ref: string; stopped: boolean; ended: boolean };
};
type Try = { id: string; startedAt: number; submittedAt: number | null; voided: boolean; passed: boolean; heldAt: number | null; canceledAt: number | null; credential: string | null };
type Log = { at: number; by: string; action: string; reason: string; before: Record<string, unknown>; after: Record<string, unknown> };
type Finding = { account: string; label: string; kind: string; ref: string; order: string | null; detail: { theirs?: number | null; ours?: number | null; status?: string }; firstSeen: number };
type RunRow = { account: string; label: string; ended: boolean; at: number | null; ok: boolean | null; payments: number; others: number; auto: boolean; okAt: number | null };
type Ask = { candidate: string; memberNo: string; askedAt: number };

const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`;
const at = (t: number) => new Date(t).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo' });
export const accountState = (a: { stopped: boolean; ended: boolean }) => (a.ended ? '解約ずみ。ここからは返金できません' : a.stopped ? '新しい販売は停止。返金はできます' : '販売中');

const WORD: Record<string, string> = { ...STATUS, true: 'はい', false: 'いいえ', null: 'なし' };
const NAME: Record<string, string> = { status: '状態', attention: '要確認', refundAskedAt: '返金の依頼', refundedAmount: '返金額', until: '受験期限', stoppedAt: '受験の停止', passed: '合格', voided: '無効', heldAt: '保留', canceledAt: '取消し', revokedAt: '合格番号の取消し' };
/** 前と後で変わったところだけを、文にする。 */
export function changes(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  const show = (k: string, v: unknown) => (v === undefined || v === null ? 'なし' : k === 'attention' ? WHY[String(v)] ?? String(v) : k === 'refundedAmount' ? yen(Number(v)) : typeof v === 'number' ? at(v) : WORD[String(v)] ?? String(v));
  return Object.keys({ ...before, ...after }).flatMap((group) => {
    const [a, b] = [before[group], after[group]].map((x) => (x && typeof x === 'object' ? x : {}) as Record<string, unknown>);
    return Object.keys({ ...a, ...b }).filter((k) => a[k] !== b[k]).map((k) => `${NAME[k] ?? k}：${show(k, a[k])} → ${show(k, b[k])}`);
  });
}

/** 理由を書いてから押すボタン。取り消せない操作は、もう1度確かめる。 */
function Act({ label, sure, disabled, onDo }: { label: string; sure?: string; disabled: boolean; onDo: () => void }) {
  const [ask, setAsk] = useState(false);
  if (ask && !disabled) return <div className="ct-review"><p>{sure}</p><div className="ct-row"><button type="button" onClick={() => setAsk(false)}>やめる</button><button type="button" className="ct-main" onClick={() => { setAsk(false); onDo(); }}>{label}</button></div></div>;
  return <button type="button" disabled={disabled} onClick={() => (sure ? setAsk(true) : onDo())}>{label}</button>;
}

function OrderDetail({ order: o, ask, run, busy, onDone }: { order: Found; ask: <T>(a: string, b?: Record<string, unknown>) => Promise<T>; run: (w: () => Promise<unknown>) => Promise<void>; busy: boolean; onDone: () => Promise<void> }) {
  const [info, setInfo] = useState<{ attempts: Try[]; logs: Log[]; right: { until: number; stoppedAt: number | null } | null } | null>(null);
  const [reason, setReason] = useState('');
  const [days, setDays] = useState('14');
  const [force, setForce] = useState(false);
  const [blameless, setBlameless] = useState(true);
  const load = useCallback(async () => setInfo(await ask('staff.attempts', { order: o.id })), [ask, o.id]);
  useEffect(() => { void run(load); }, [load]); // eslint-disable-line react-hooks/exhaustive-deps
  const act = (action: string, body: Record<string, unknown>) => void run(async () => { await ask(action, { reason, ...body }); setReason(''); await onDone(); await load(); });
  const no = busy || !reason.trim();
  const started = !!info?.attempts.some((t) => !t.voided);
  const late = !!info?.right && !info.right.stoppedAt && Date.now() >= info.right.until;
  const failed = o.attention === 'refund_failed';
  return (
    <section className="ct-card">
      <h2>注文の内容</h2>
      <dl className="lg-final">
        <div><dt>注文番号</dt><dd>{o.id}</dd></div>
        <div><dt>状態</dt><dd>{STATUS[o.status]}{o.refundAskedAt && o.status === 'paid' ? '（返金の知らせ待ち）' : ''}{o.attention && <><br />{WHY[o.attention]}</>}</dd></div>
        <div><dt>金額</dt><dd>{yen(o.amount)}</dd></div>
        <div><dt>販売者</dt><dd>{o.seller ?? '未設定'}</dd></div>
        <div><dt>決済口座</dt><dd>{o.account.label}（{o.account.holder}、{o.account.ref}）<br />{accountState(o.account)}</dd></div>
        {info?.right && <div><dt>受験期限</dt><dd>{at(info.right.until - 60_000)}{info.right.stoppedAt && <><br />受験は {at(info.right.stoppedAt)} に止めています</>}</dd></div>}
        <div><dt>決済の番号</dt><dd>{o.paymentRef ?? 'なし'}</dd></div>
        <div><dt>日時</dt><dd>申込 {at(o.createdAt)}{o.paidAt && <><br />入金 {at(o.paidAt)}</>}{o.refundedAt && <><br />返金 {at(o.refundedAt)}</>}</dd></div>
      </dl>
      <label className="ct-improve">操作の理由（記録に残ります。氏名やメールは書かないでください）<textarea rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
      {failed && (
        <>
          <h3>返金が失敗しました</h3>
          <p>お金は戻っていません。決済会社の画面で理由を確かめ、次のどれかを選んでください。別の方法で返したときは、一覧の「確認を終える」に、返した日と方法を書いてください。</p>
          {!o.account.ended && <Act label="もう一度、返金する" sure="決済会社へ、もう一度返金を頼みます。" disabled={no} onDo={() => act('staff.refundAgain', { order: o.id })} />}
        </>
      )}
      {o.status === 'paid' && !o.refundAskedAt && info?.right?.stoppedAt && <Act label="受験できる状態に戻す" sure="受験を戻します。止まっていた分の期限を延ばし、少なくとも14日を確保します。返金はしません。" disabled={no} onDo={() => act('staff.restoreRight', { order: o.id })} />}
      {o.status === 'paid' && !o.refundAskedAt && !failed && (
        <>
          <h3>返金</h3>
          {o.account.ended ? <p className="ct-error">この口座は解約ずみのため、決済会社からは返金できません。</p> : (
            <>
              {(started || late) && <label className="ct-agree"><input type="checkbox" checked={force} onChange={(e) => setForce(e.target.checked)} />{started ? '受験を始めたあとですが、返金します' : '受験期限が過ぎたあとですが、返金します'}</label>}
              <Act label={`${yen(o.amount)}を返金する`} sure={`${yen(o.amount)}を全額返金します。受験できなくなり、元には戻せません。`} disabled={no || ((started || late) && !force)} onDo={() => act('staff.refund', { order: o.id, force })} />
            </>
          )}
          <h3>受験期限を延ばす</h3>
          <div className="ct-verify"><label>日数（1〜90）<input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, '').slice(0, 2))} /></label><button type="button" disabled={no || !Number(days) || Number(days) > 90} onClick={() => act('staff.extend', { order: o.id, days: Number(days) })}>延ばす</button></div>
        </>
      )}
      <h3>受験の記録</h3>
      {!info ? <p role="status">読み込んでいます。</p> : !info.attempts.length && <p>まだ始まっていません。</p>}
      {info?.attempts.map((t) => (
        <div key={t.id} className="ct-task">
          <b>{t.canceledAt ? '合格を取り消しました' : t.heldAt ? '結果を保留にしています' : t.voided ? '無効にしました' : t.passed ? '合格' : t.submittedAt ? '提出ずみ' : '途中'}</b>
          <p>{at(t.startedAt)} に開始{t.credential && <><br />合格番号 {t.credential}</>}</p>
          {t.heldAt && !t.canceledAt && <p className="ct-note">{at(t.heldAt)} に保留。原則として、理由を本人へ知らせ、14日間の説明・異議申立ての機会を設けたうえで、連盟の認定責任者が決めます。知らせた日と決めた人は、理由の欄に残してください。</p>}
          {t.heldAt && !t.canceledAt && !t.passed && <label className="ct-agree"><input type="checkbox" checked={blameless} onChange={(e) => setBlameless(e.target.checked)} />本人に責任がなかったので、保留していた分の期限を延ばす（解除のあと少なくとも14日）</label>}
          <div className="ct-row">
            {!t.voided && !t.passed && !t.heldAt && <Act label="無効にして、回数を戻す" sure="障害で受けられなかったときの操作です。元には戻せません。" disabled={no} onDo={() => act('staff.void', { attempt: t.id })} />}
            {t.submittedAt && !t.voided && !t.canceledAt && <button type="button" disabled={no} onClick={() => act('staff.hold', { attempt: t.id, on: !t.heldAt, ...(t.heldAt ? { blameless } : {}) })}>{t.heldAt ? '保留をやめる' : '結果を保留にする'}</button>}
            {t.heldAt && !t.canceledAt && t.passed && <Act label="合格を取り消す" sure="本人に理由を伝え、説明を聞いたあとの操作です。合格番号の照会は「取り消されています」になります。" disabled={no} onDo={() => act('staff.cancelPass', { attempt: t.id, on: true })} />}
            {t.canceledAt && <button type="button" disabled={no} onClick={() => act('staff.cancelPass', { attempt: t.id, on: false })}>取消しを戻す（保留に戻ります）</button>}
          </div>
        </div>
      ))}
      <h3>これまでの操作</h3>
      {info && !info.logs.length && <p>まだありません。</p>}
      {info?.logs.map((l, i) => (
        <div key={i} className="ct-task"><b>{ACTION[l.action] ?? l.action}</b><p>{at(l.at)}　管理者 {l.by.slice(0, 8)}<br />理由：{l.reason}{changes(l.before, l.after).map((c) => <span key={c}><br />{c}</span>)}</p></div>
      ))}
    </section>
  );
}

/** 登録を消した人の合格番号。受験の記録が無いので、番号で指す。 */
function ByNumber({ act, busy }: { act: (action: string, body: Record<string, unknown>) => Promise<void>; busy: boolean }) {
  const [number, setNumber] = useState('');
  const [reason, setReason] = useState('');
  const no = busy || !number.trim() || !reason.trim();
  const go = (action: string, on: boolean) => void act(action, { number: number.trim().toUpperCase(), reason, on });
  return (
    <details className="ct-more">
      <summary>合格番号で、保留や取消しをする</summary>
      <p>YOGA AIの登録を消した人のためのものです。登録がある人は、注文から操作してください。</p>
      <div className="ct-verify"><label>合格番号<input value={number} maxLength={40} autoComplete="off" onChange={(e) => setNumber(e.target.value)} /></label></div>
      <label className="ct-improve">操作の理由<textarea rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
      <div className="ct-row">
        <button type="button" disabled={no} onClick={() => go('staff.hold', true)}>保留にする</button><button type="button" disabled={no} onClick={() => go('staff.hold', false)}>保留をやめる</button>
        <Act label="合格を取り消す" sure="先に保留にした番号だけ、取り消せます。" disabled={no} onDo={() => go('staff.cancelPass', true)} /><button type="button" disabled={no} onClick={() => go('staff.cancelPass', false)}>取消しを戻す</button>
      </div>
    </details>
  );
}

function MemberAsk({ ask: a, need, busy, onSend }: { ask: Ask; need: number | null; busy: boolean; onSend: (body: Record<string, unknown>) => void }) {
  const [months, setMonths] = useState('');
  const [days, setDays] = useState('31');
  const short = need !== null && months !== '' && Number(months) < need;
  return (
    <div className="ct-task">
      <b>会員番号 {a.memberNo}</b><p>{at(a.askedAt)} に依頼</p>
      <div className="ct-verify">
        <label>会費を払った月数<input inputMode="numeric" value={months} onChange={(e) => setMonths(e.target.value.replace(/\D/g, '').slice(0, 3))} /></label>
        <label>有効な日数（40日まで）<input inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value.replace(/\D/g, '').slice(0, 2))} /></label>
      </div>
      {short && <p className="ct-note">割引の条件（{need}か月以上）には届きません。登録はできますが、価格は一般のままです。</p>}
      <div className="ct-row">
        <button type="button" className="ct-main" disabled={busy || months === '' || !Number(days) || Number(days) > 40} onClick={() => onSend({ candidate: a.candidate, ok: true, paidMonths: Number(months), days: Number(days) })}>確認できた</button>
        <button type="button" disabled={busy} onClick={() => onSend({ candidate: a.candidate, ok: false })}>確認できなかった</button>
      </div>
    </div>
  );
}

function Reconcile({ ask, run, busy }: { ask: <T>(a: string, b?: Record<string, unknown>) => Promise<T>; run: (w: () => Promise<unknown>) => Promise<void>; busy: boolean }) {
  const [data, setData] = useState<{ runs: RunRow[]; findings: Finding[] } | null>(null);
  const load = useCallback(async () => setData(await ask('staff.findings')), [ask]);
  useEffect(() => { void run(load); }, [run, load]);
  if (!data) return <p role="status">読み込んでいます。</p>;
  const late = (r: RunRow) => !r.ended && (r.okAt === null || Date.now() - r.okAt > 36 * 3_600_000);
  return (
    <>
      <section className="ct-card">
        <h2>決済会社の記録との照合</h2>
        <p>毎日1回、入金・返金・不審請求を、注文と見比べます。見つけるだけで、注文もお金も動かしません。</p>
        {data.runs.map((r) => (
          <div key={r.account} className="ct-task"><b>{r.label}</b>
            <p>{r.ended ? '解約ずみの口座なので、照合しません。' : r.at === null ? 'まだ一度も照合していません。' : `${at(r.at)}　${r.ok ? `入金${r.payments}件を確かめました` : '決済会社の記録を取れませんでした'}${r.auto ? '（自動）' : '（手動）'}${r.others ? `。ほかの商品の入金 ${r.others}件` : ''}`}</p>
            {r.at !== null && late(r) && <p className="ct-error">1日半以上、照合が済んでいません。{r.okAt ? `最後に済んだのは ${at(r.okAt)} です。` : ''}</p>}
          </div>
        ))}
        <button type="button" disabled={busy} onClick={() => void run(async () => { await ask('staff.reconcile'); await load(); })}>今すぐ照合する</button>
      </section>
      <section className="ct-card">
        <h2>食い違い</h2>
        {!data.findings.length && <p>いまはありません。</p>}
        {data.findings.map((f) => (
          <div key={`${f.account}${f.kind}${f.ref}`} className="ct-task">
            <b>{DIFF[f.kind]?.[0] ?? f.kind}</b>
            <p>{DIFF[f.kind]?.[1]}</p>
            <p>{f.label}　{f.kind === 'no_right' ? '' : `決済の番号 ${f.ref}`}{f.order && <><br />注文 {f.order}</>}
              {typeof f.detail.theirs === 'number' && <><br />決済会社 {yen(f.detail.theirs)}</>}{typeof f.detail.ours === 'number' && <><br />注文の記録 {yen(f.detail.ours)}</>}{f.detail.status && <><br />状態 {f.detail.status}</>}<br />{at(f.firstSeen)} に見つかりました</p>
            <Settle busy={busy} onDo={(reason) => void run(async () => { await ask('staff.finding', { account: f.account, kind: f.kind, ref: f.ref, reason }); await load(); })} />
          </div>
        ))}
      </section>
    </>
  );
}

export type Extra = { id: string; label: string; body: ReactNode };
export function StaffDesk({ call, extra = [] }: { call: Call; extra?: Extra[] }) {
  const [tab, setTab] = useState('orders');
  const [data, setData] = useState<{ orders: Alert[]; events: Stray[]; refunding: { id: string; amount: number; refundAskedAt: number }[]; requests: Ask[]; months: number | null } | null>(null);
  const [text, setText] = useState('');
  const [list, setList] = useState<Found[] | null>(null);
  const [open, setOpen] = useState<Found | null>(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const ask = useCallback(async <T,>(action: string, body?: Record<string, unknown>) => {
    const r = await call(action, body);
    if (r.status !== 200) throw new Error((r.body as { error?: string }).error ?? 'うまくいきませんでした。');
    return r.body as T;
  }, [call]);
  const load = useCallback(async () => {
    const [o, m] = await Promise.all([ask<Omit<NonNullable<typeof data>, 'requests' | 'months'>>('staff.attention'), ask<{ requests: Ask[]; months: number | null }>('staff.members')]);
    setData({ ...o, ...m });
  }, [ask]);
  const run = useCallback(async (work: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await work(); } catch (e) { setError(e instanceof Error ? e.message : 'うまくいきませんでした。'); }
    setBusy(false);
  }, []);
  useEffect(() => { void run(load); }, [run, load]);
  const find = (t: string) => run(async () => { setOpen(null); setList((await ask<{ orders: Found[] }>('staff.find', { text: t })).orders); });
  const show = (id: string) => run(async () => { setOpen((await ask<{ orders: Found[] }>('staff.find', { text: id })).orders[0] ?? null); });
  // 返金の知らせは、少しあとに届く。
  const again = async (id?: string) => { await load(); if (id) setOpen((await ask<{ orders: Found[] }>('staff.find', { text: id })).orders[0] ?? null); };
  const tabs = [{ id: 'orders', label: `注文${data?.orders.length ? `（${data.orders.length}）` : ''}` }, { id: 'members', label: `会員の確認${data?.requests.length ? `（${data.requests.length}）` : ''}` }, { id: 'reconcile', label: '照合' }, ...extra];
  return (
    <>
      <h1>運営の画面</h1>
      <div className={`ct-tabs${tabs.length === 3 ? ' ct-tabs3' : ''}`} role="group" aria-label="運営の仕事">{tabs.map((t) => <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>)}</div>
      {error && <p className="ct-error" role="alert">{error}</p>}
      {note && <p className="ct-ok" role="status">{note}</p>}
      {tab === 'orders' && data && (
        <>
          <section className="ct-card">
            <h2>確認が必要な注文</h2>
            {!data.orders.length && !data.events.length && <p>いまはありません。</p>}
            {data.orders.map((o) => (
              <div key={o.id} className="ct-task">
                <b>{WHY[o.attention] ?? o.attention}</b>
                <p>注文 {o.id.slice(0, 8)}　{yen(o.amount)}　{at(o.createdAt)}</p>
                {o.attention === 'refund_failed' && <p>お金は戻っていません。注文の内容を開き、もう一度返金するか、受験できる状態に戻してください。別の方法で返したときだけ、確認を終えます。</p>}
                {o.attention === 'duplicate_payment' && !o.refundAskedAt && <Act label={`重なった${yen(o.duplicateAmount ?? o.amount)}を返金する`} sure="重なった分だけを返します。もとの受験はそのまま残ります。" disabled={busy} onDo={() => void run(async () => { await ask('staff.refundDuplicate', { order: o.id }); await load(); })} />}
                {o.refundAskedAt && o.attention === 'duplicate_payment' && <p>返金を頼みました。決済会社からの知らせを待っています。</p>}
                {o.attention !== 'duplicate_payment' && <Settle busy={busy} onDo={(reason) => void run(async () => { await ask('staff.settle', { order: o.id, reason }); await load(); })} />}
                <button type="button" className="ct-link" onClick={() => void show(o.id)}>注文の内容を見る</button>
              </div>
            ))}
            {data.events.map((e) => <div key={`${e.account}${e.id}`} className="ct-task"><b>{EVENT[e.outcome] ?? e.outcome}</b><p>{e.account}　決済の番号 {e.ref || 'なし'}　{yen(e.amount)}　{at(e.at)}</p></div>)}
          </section>
          {data.refunding.length > 0 && <section className="ct-card"><h2>返金の手続き中</h2>{data.refunding.map((o) => <div key={o.id} className="ct-task"><p>注文 {o.id.slice(0, 8)}　{yen(o.amount)}　{at(o.refundAskedAt)} に依頼</p><button type="button" className="ct-link" onClick={() => void show(o.id)}>注文の内容を見る</button></div>)}</section>}
          <section className="ct-card">
            <h2>注文を探す</h2>
            <form className="ct-verify" onSubmit={(e) => { e.preventDefault(); void find(text.trim()); }}>
              <label>注文番号か、決済の番号<input value={text} maxLength={80} autoComplete="off" onChange={(e) => setText(e.target.value)} /></label>
              <button type="submit" className="ct-main" disabled={busy}>{text.trim() ? '探す' : '新しい注文を見る'}</button>
            </form>
            {list && !list.length && <p>見つかりません。</p>}
            {list?.map((o) => <div key={o.id} className="ct-task"><p>{at(o.createdAt)}　{yen(o.amount)}　{STATUS[o.status]}</p><button type="button" className="ct-link" onClick={() => void show(o.id)}>注文 {o.id.slice(0, 8)} の内容を見る</button></div>)}
            <ByNumber busy={busy} act={(action, body) => run(async () => { setNote(''); await ask(action, body); setNote('記録しました。'); })} />
          </section>
          {open && <OrderDetail key={open.id} order={open} ask={ask} run={run} busy={busy} onDone={() => again(open.id)} />}
        </>
      )}
      {tab === 'members' && data && (
        <section className="ct-card">
          <h2>正会員の確認の依頼</h2>
          <p>会員の名簿と照らして、今も有効な正会員か、会費を何か月分払ったかを確かめます。無料の月は数えません。会員番号やメールが合うだけでは、本人とは決められません。名簿にある連絡先で、本人に確かめてください。</p>
          {data.months !== null && <p>割引の条件：会費{data.months}か月分以上</p>}
          {!data.requests.length && <p>いまはありません。</p>}
          {data.requests.map((a) => <MemberAsk key={a.candidate} ask={a} need={data.months} busy={busy} onSend={(body) => void run(async () => { await ask('staff.member', body); await load(); })} />)}
        </section>
      )}
      {tab === 'reconcile' && <Reconcile ask={ask} run={run} busy={busy} />}
      {extra.find((t) => t.id === tab)?.body}
    </>
  );
}

function Settle({ busy, onDo }: { busy: boolean; onDo: (reason: string) => void }) {
  const [reason, setReason] = useState('');
  return <div className="ct-verify"><label>確かめたこと<input value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} /></label><button type="button" disabled={busy || !reason.trim()} onClick={() => onDo(reason)}>確認を終える</button></div>;
}

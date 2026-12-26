import { useMemo, useState } from 'react';

/*
  問題を1問ずつ確かめて、承認する画面。
  問題と正答は、この部品にもリポジトリにも無い。運営の窓口か、大橋さんの手元のファイルから渡す。
*/
export type Decision = 'approve' | 'revise' | 'hold' | 'reject';
export interface ReviewItem {
  id: string; version: number; field: string; level: string; text: string; choices: string[]; answer: number; reasons: string[];
  safety: boolean; critical: string | null; group: string | null;
  refs: { title: string; text: string; page: string | null; approved: boolean }[];
  figures: string[];
  sources: { title: string; url: string | null }[];
  /** easy：内容と根拠の確認が済んだ。decide：連盟の考え方なので、大橋さんが決める。wait：教材の承認が先。 */
  lane: 'easy' | 'decide' | 'wait';
  kind: string; note: string;
  before: { text: string; choices: string[]; answer: number } | null;
  /** これまでの判断。新しいものが最後。 */
  history: { version: number; decision: Decision; comment: string; at: number }[];
}
const LABEL: Record<Decision, string> = { approve: '承認', revise: '修正を依頼', hold: '保留', reject: '不採用' };
const LANE = { easy: '確認が済んだ問題', decide: '大橋さんが決める問題', wait: '教科書の追加ページの承認待ち' } as const;
const TOPIC: Record<string, string> = { stop: '練習をやめる', emergency: '救急に連絡する', hold: '息止めを続けない', scope: '医療との区別', refer: '範囲を超えたときの対応' };
const FILTERS = { todo: 'まだ見ていない', safety: '安全の問題', fix: '修正が必要', source: '根拠が未確認', again: '直したので再承認', all: '全部' } as const;
const ABC = ['A', 'B', 'C', 'D', 'E', 'F'];

/** 今の版についての、最後の判断。版が変わったら、判断はやり直し。 */
const current = (q: ReviewItem) : ReviewItem['history'][number] | null => q.history.filter((h) => h.version === q.version).slice(-1)[0] ?? null;

export function QuestionReview({ items, start, onDecide, onMove }: {
  items: ReviewItem[]; start?: string | null;
  onDecide: (q: ReviewItem, decision: Decision, comment: string) => void | Promise<void>;
  onMove?: (id: string) => void;
}) {
  const [filter, setFilter] = useState<keyof typeof FILTERS>('todo');
  const [lane, setLane] = useState<'' | ReviewItem['lane']>('');
  const [field, setField] = useState('');
  const [at, setAt] = useState<string | null>(start ?? null);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const count = useMemo(() => {
    const n = { approve: 0, revise: 0, hold: 0, reject: 0, todo: 0 };
    for (const q of items) n[current(q)?.decision ?? 'todo'] += 1;
    return n;
  }, [items]);
  const list = items.filter((q) => (!field || q.field === field) && (!lane || q.lane === lane) && (
    filter === 'all' ? true : filter === 'todo' ? !current(q) : filter === 'safety' ? q.safety : filter === 'fix' ? current(q)?.decision === 'revise'
      : filter === 'source' ? !q.sources.length : q.history.length > 0 && !current(q)));
  // いま開いている問題は、判断して一覧から外れても、次へ進むまで残す。
  const q = items.find((x) => x.id === at) ?? list[0] ?? null;
  const move = (to: ReviewItem | undefined) => { setAt(to?.id ?? null); setComment(''); setError(''); if (to) onMove?.(to.id); window.scrollTo({ top: 0 }); };
  const place = q ? list.findIndex((x) => x.id === q.id) : -1;
  const decide = async (d: Decision) => {
    if (!q) return;
    if (d === 'revise' && !comment.trim()) { setError('直してほしいことを、下の欄に書いてください。'); return; }
    // 次の問題を、判断で一覧が変わる前に決めておく。
    const next = list[place + 1] ?? list.find((x) => x.id !== q.id);
    try { await onDecide(q, d, comment.trim()); move(next); } catch (e) { setError(e instanceof Error ? e.message : '保存できませんでした。'); }
  };
  return (
    <div className="qr">
      <div className="qr-count" role="status"><span>まだ <b>{count.todo}</b></span><span>承認 <b>{count.approve}</b></span><span>修正 <b>{count.revise}</b></span><span>保留 <b>{count.hold}</b></span><span>不採用 <b>{count.reject}</b></span></div>
      <progress max={items.length} value={items.length - count.todo} aria-label="確認の進み具合" />
      <div className="qr-filters">
        <label>表示<select value={filter} onChange={(e) => { setFilter(e.target.value as keyof typeof FILTERS); setAt(null); }}>{Object.entries(FILTERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>分け方<select value={lane} onChange={(e) => { setLane(e.target.value as typeof lane); setAt(null); }}><option value="">すべて</option>{Object.entries(LANE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>分野<select value={field} onChange={(e) => { setField(e.target.value); setAt(null); }}><option value="">すべて</option>{[...new Set(items.map((x) => x.field))].map((x) => <option key={x}>{x}</option>)}</select></label>
      </div>
      {!q ? <p className="ct-card">この条件に合う問題はありません。</p> : (
        <article className="ct-card">
          <p className="qr-meta"><b>{q.id.length > 12 ? q.id.slice(-4) : q.id}</b> 第{q.version}版　{q.field}　難易度 {q.level}{q.safety && <span className="qr-tag">安全</span>}{q.critical && <span className="qr-tag" data-must>必須：{TOPIC[q.critical]}</span>}</p>
          <p className="qr-lane" data-lane={q.lane}>{LANE[q.lane]}</p>
          <h2>{q.text}</h2>
          <ol className="qr-choices">{q.choices.map((c, i) => <li key={i} data-right={i === q.answer || undefined}><b>{ABC[i]}</b><div>{c}<small>{i === q.answer ? '正答。' : ''}{q.reasons[i]}</small></div></li>)}</ol>
          {q.note && <div className="qr-note"><b>{q.before ? '直した理由' : '気づいたこと'}</b><p>{q.note}</p></div>}
          {q.before && <details className="ct-more"><summary>直す前の問題と比べる</summary><p>{q.before.text}</p><ol className="qr-choices">{q.before.choices.map((c, i) => <li key={i} data-right={i === q.before!.answer || undefined}><b>{ABC[i]}</b><div>{c}</div></li>)}</ol></details>}
          <h3>教科書の、答えが書いてある所</h3>
          {q.refs.map((r) => <blockquote key={r.title}><b>{r.page ? `${r.page} ` : ''}{r.title}</b>{!r.approved && <span className="qr-tag" data-wait>承認前のページ</span>}<p>{r.text}</p></blockquote>)}
          {q.figures.length > 0 && <p className="ct-note">関係する今の図版：{q.figures.join('、')}</p>}
          <h3>根拠</h3>
          <p className="ct-note">{q.kind}</p>
          <ul className="ct-list">{q.sources.map((x) => <li key={x.title}>{x.url ? <a href={x.url} target="_blank" rel="noreferrer">{x.title}</a> : x.title}</li>)}</ul>
          {q.history.length > 0 && <details className="ct-more"><summary>これまでの判断（{q.history.length}）</summary><ul className="ct-list">{q.history.map((h, i) => <li key={i}>{new Date(h.at).toLocaleString('ja-JP')}　第{h.version}版　{LABEL[h.decision]}{h.comment && `：${h.comment}`}</li>)}</ul></details>}
          <label className="ct-improve">メモ・直してほしいこと<textarea rows={2} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} /></label>
          {error && <p className="ct-error" role="alert">{error}</p>}
          <div className="qr-actions">
            {(Object.keys(LABEL) as Decision[]).map((d) => <button key={d} type="button" className={d === 'approve' ? 'ct-main' : undefined} aria-pressed={current(q)?.decision === d} onClick={() => void decide(d)}>{LABEL[d]}</button>)}
          </div>
          <div className="qr-nav"><button type="button" disabled={place <= 0} onClick={() => move(list[place - 1])}>前へ</button><span>{place < 0 ? '' : `${place + 1} / ${list.length}`}</span><button type="button" disabled={place < 0 || place >= list.length - 1} onClick={() => move(list[place + 1])}>次へ</button></div>
        </article>
      )}
    </div>
  );
}

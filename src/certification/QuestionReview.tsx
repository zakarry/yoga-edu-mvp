import { useMemo, useState } from 'react';
import type { Decision } from '../../supabase/functions/_shared/certificationReviews';

/*
  問題を1問ずつ確かめて、承認する画面。
  問題と正答は、この部品にもリポジトリにも無い。運営の窓口か、大橋さんの手元のファイルから渡す。
*/
export type { Decision };
export type Tag = 'changed' | 'science' | 'tradition' | 'policy' | 'must' | 'open';
export interface ReviewItem {
  id: string; version: number; field: string; level: string; text: string; choices: string[]; answer: number; reasons: string[];
  safety: boolean; critical: string | null; group: string | null;
  refs: { title: string; text: string; page: string | null; approved: boolean }[];
  figures: string[];
  sources: { title: string; url: string | null }[];
  /** easy：内容と根拠の確認が済んだ。decide：連盟の考え方なので、大橋さんが決める。wait：教材の承認が先。 */
  lane: 'easy' | 'decide' | 'wait';
  /** 区分。1問に、いくつ付いてもよい。 */
  tags: Tag[];
  /** 大橋さんが1問ずつ確かめる理由。null なら、まとめて承認できる。 */
  mine: string | null;
  kind: string; note: string;
  before: { text: string; choices: string[]; answer: number } | null;
  /** これまでの判断。新しいものが最後。 */
  history: { version: number; decision: Decision; comment: string; at: number; by: string; hash: string }[];
  /** 今の中身の印。この印と違う中身への承認は、使わない。 */
  hash: string;
  /** 大橋さんの承認の前に、だれがいつ中身を確かめたか。承認ではない。 */
  checked: string | null;
}
const LABEL: Record<Decision, string> = { approve: '承認', revise: '修正を依頼', hold: '保留', reject: '不採用' };
const LANE = { wait: '教科書の追加ページの承認待ち' } as const;
const TOPIC: Record<string, string> = { stop: '練習をやめる', emergency: '救急に連絡する', hold: '息止めを続けない', scope: '医療との区別', refer: '範囲を超えたときの対応' };
const FILTERS = { todo: 'まだ見ていない', safety: '安全の問題', fix: '修正が必要', source: '根拠が未確認', again: '直したので再承認', all: '全部' } as const;
const TAGS: Record<Tag, string> = { changed: '今回変更した問題', science: '科学的知識（確認済み）', tradition: 'ヨガの伝統・原典', policy: '連盟の教育方針', must: '救急・中止などの必須問題', open: '未確認の事項がある' };
const ABC = ['A', 'B', 'C', 'D', 'E', 'F'];

/** 承認の取り消し。記録は「保留」で残し（サーバーでも承認が外れる）、画面では「まだ」に戻す。 */
const UNDO = '承認を取り消した';
/** 今の版についての、最後の判断。版が変わったら、判断はやり直し。 */
export const current = (q: ReviewItem): ReviewItem['history'][number] | null => {
  const last = q.history.filter((h) => h.version === q.version && h.hash === q.hash).slice(-1)[0];
  return last && !(last.decision === 'hold' && last.comment === UNDO) ? last : null;
};

/** まとめて承認してよいか。今回変更・未確認の問題は、どのデータが来ても1問ずつ。必須の問題は、中身の確認が済んだものだけ。 */
export const canBulk = (q: ReviewItem): boolean => !q.mine && (!q.critical || !!q.checked) && !q.tags.some((t) => t === 'changed' || t === 'open') && q.tags.length > 0 && q.sources.length > 0;

export function QuestionReview({ items, start, onDecide, onMove }: {
  items: ReviewItem[]; start?: string | null;
  onDecide: (q: ReviewItem, decision: Decision, comment: string) => void | Promise<void>;
  onMove?: (id: string) => void;
}) {
  const [filter, setFilter] = useState<keyof typeof FILTERS>('todo');
  const [way, setWay] = useState<'one' | 'many' | 'all'>('one');
  const [tag, setTag] = useState<'' | Tag>('');
  const [field, setField] = useState('');
  const [at, setAt] = useState<string | null>(start ?? null);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const count = useMemo(() => {
    const n = { approve: 0, revise: 0, hold: 0, reject: 0, todo: 0 };
    for (const q of items) n[current(q)?.decision ?? 'todo'] += 1;
    return n;
  }, [items]);
  const mineCount = items.filter((x) => !canBulk(x)).length;
  const list = items.filter((q) => (way === 'all' || canBulk(q) === (way === 'many')) && (!field || q.field === field) && (!tag || q.tags.includes(tag)) && (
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
  const undo = async (x: ReviewItem) => {
    try { await onDecide(x, 'hold', UNDO); setAt(x.id); setError(''); } catch (e) { setError(e instanceof Error ? e.message : '保存できませんでした。'); }
  };
  const reset = () => { setAt(null); setComment(''); setError(''); };
  const WAY = { one: `1問ずつ確かめる（${mineCount}）`, many: `まとめて承認できる（${items.length - mineCount}）`, all: `すべて（${items.length}）` } as const;
  return (
    <div className="qr">
      <div className="qr-count" role="status"><span>まだ <b>{count.todo}</b></span><span>承認 <b>{count.approve}</b></span><span>修正 <b>{count.revise}</b></span><span>保留 <b>{count.hold}</b></span><span>不採用 <b>{count.reject}</b></span></div>
      <progress max={items.length} value={items.length - count.todo} aria-label="確認の進み具合" />
      <div className="qr-ways" role="group" aria-label="確かめ方">
        {(Object.keys(WAY) as (keyof typeof WAY)[]).map((w) => <button key={w} type="button" aria-pressed={way === w} onClick={() => { setWay(w); reset(); }}>{WAY[w]}</button>)}
      </div>
      <div className="qr-filters">
        <label>区分<select value={tag} onChange={(e) => { setTag(e.target.value as typeof tag); reset(); }}><option value="">すべて</option>{(Object.keys(TAGS) as Tag[]).map((k) => <option key={k} value={k}>{TAGS[k]}（{items.filter((x) => (way === 'all' || canBulk(x) === (way === 'many')) && x.tags.includes(k)).length}）</option>)}</select></label>
        <label>表示<select value={filter} onChange={(e) => { setFilter(e.target.value as keyof typeof FILTERS); reset(); }}>{Object.entries(FILTERS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label>分野<select value={field} onChange={(e) => { setField(e.target.value); reset(); }}><option value="">すべて</option>{[...new Set(items.map((x) => x.field))].map((x) => <option key={x}>{x}</option>)}</select></label>
      </div>
      {way === 'many' && !at ? <Bulk key={`${tag}/${field}/${filter}`} list={list} onDecide={onDecide} onOpen={(id) => move(items.find((x) => x.id === id))} /> : <>
      {way === 'many' && <p><button type="button" onClick={reset}>一覧に戻る</button></p>}
      {!q ? <p className="ct-card">この条件に合う問題はありません。</p> : (
        <article className="ct-card">
          <p className="qr-meta"><b>{q.id.length > 12 ? q.id.slice(-4) : q.id}</b> 第{q.version}版　{q.field}　難易度 {q.level}{q.safety && <span className="qr-tag">安全</span>}{q.critical && <span className="qr-tag" data-must>必須：{TOPIC[q.critical]}</span>}</p>
          <p>{q.tags.map((t) => <span key={t} className="qr-kind" data-tag={t}>{TAGS[t]}</span>)}</p>
          {q.checked && <p className="ct-note">{q.checked}</p>}
          <p className="qr-lane" data-lane={canBulk(q) ? 'easy' : 'decide'}>{canBulk(q) ? 'まとめて承認できる問題' : `1問ずつ確かめる理由：${q.mine ?? '必須・変更・未確認のどれかに当たる'}`}{q.lane === 'wait' && `（${LANE.wait}）`}</p>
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
          {q.history.length > 0 && <details className="ct-more"><summary>これまでの判断（{q.history.length}）</summary><ul className="ct-list">{q.history.map((h, i) => <li key={i}>{new Date(h.at).toLocaleString('ja-JP')}　{h.by || '名前の記録なし'}　第{h.version}版　{LABEL[h.decision]}{h.comment && `：${h.comment}`}</li>)}</ul></details>}
          <label className="ct-improve">メモ・直してほしいこと<textarea rows={2} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} /></label>
          {error && <p className="ct-error" role="alert">{error}</p>}
          <div className="qr-actions">
            {(Object.keys(LABEL) as Decision[]).map((d) => <button key={d} type="button" className={d === 'approve' ? 'ct-main' : undefined} aria-pressed={current(q)?.decision === d} onClick={() => void decide(d)}>{LABEL[d]}</button>)}
          </div>
          {current(q)?.decision === 'approve' && <p><button type="button" onClick={() => void undo(q)}>この問題の承認を取り消す</button></p>}
          <div className="qr-nav"><button type="button" disabled={place <= 0} onClick={() => move(list[place - 1])}>前へ</button><span>{place < 0 ? '' : `${place + 1} / ${list.length}`}</span><button type="button" disabled={place < 0 || place >= list.length - 1} onClick={() => move(list[place + 1])}>次へ</button></div>
        </article>
      )}
      </>}
    </div>
  );
}

/** まとめて承認。選ぶ → 選んだ問題の正答と解説を読む → 承認、の順。1つでも失敗したら、そこで止めて知らせる。 */
function Bulk({ list, onDecide, onOpen }: { list: ReviewItem[]; onDecide: (q: ReviewItem, d: Decision, comment: string) => void | Promise<void>; onOpen: (id: string) => void }) {
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [reading, setReading] = useState<ReviewItem[] | null>(null);
  const [read, setRead] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<ReviewItem[]>([]);
  const [error, setError] = useState('');
  const waiting = list.filter((q) => canBulk(q) && !current(q));
  const toggle = (id: string) => setPicked((p) => { const n = new Set(p); if (!n.delete(id)) n.add(id); return n; });
  const run = async (targets: ReviewItem[], d: Decision, comment: string) => {
    setBusy(true); setError('');
    const ok: ReviewItem[] = [];
    try { for (const q of targets) { await onDecide(q, d, comment); ok.push(q); } } catch (e) { setError(`${ok.length}問で止まりました。${e instanceof Error ? e.message : ''}`); }
    setDone(d === 'approve' ? ok : []); setPicked(new Set()); setReading(null); setRead(false); setBusy(false); window.scrollTo({ top: 0 });
  };
  if (reading) return (
    <section className="ct-card">
      <h2>選んだ{reading.length}問の中身</h2>
      <p>正答と解説を読んで、気になる問題は「外す」を押してください。</p>
      <ol className="qr-read">{reading.map((q) => (
        <li key={q.id}>
          <p className="qr-meta"><b>{q.id.length > 12 ? q.id.slice(-4) : q.id}</b>　{q.field}　{q.tags.map((t) => TAGS[t]).join('・')}</p>
          <p><b>{q.text}</b></p>
          <ul className="qr-choices">{q.choices.map((c, i) => <li key={i} data-right={i === q.answer || undefined}><b>{ABC[i]}</b><div>{c}<small>{i === q.answer ? '正答。' : ''}{q.reasons[i]}</small></div></li>)}</ul>
          <p className="ct-note">根拠：{q.sources.map((x) => x.title).join('、')}</p>
          <button type="button" onClick={() => setReading(reading.length > 1 ? reading.filter((x) => x.id !== q.id) : null)}>外す</button>
        </li>
      ))}</ol>
      <label className="qr-agree"><input type="checkbox" checked={read} onChange={(e) => setRead(e.target.checked)} />{reading.length}問の問題・正答・解説を確認しました</label>
      <div className="ct-row"><button type="button" className="ct-main" disabled={!read || busy} onClick={() => void run(reading, 'approve', '一括承認')}>{busy ? '保存しています' : `${reading.length}問を承認する`}</button><button type="button" disabled={busy} onClick={() => { setReading(null); setRead(false); }}>選び直す</button></div>
    </section>
  );
  return (
    <section className="ct-card">
      {error && <p className="ct-error" role="alert">{error}</p>}
      {done.length > 0 && <div className="qr-note" role="status"><p>{done.length}問を承認しました。 <button type="button" disabled={busy} onClick={() => void run(done, 'hold', UNDO)}>この{done.length}問の承認を取り消す</button></p></div>}
      {!list.length ? <p>この条件に合う問題はありません。</p> : (
        <>
          <div className="qr-bar">
            <button type="button" disabled={!waiting.length} onClick={() => setPicked(picked.size === waiting.length ? new Set() : new Set(waiting.map((q) => q.id)))}>{waiting.length > 0 && picked.size === waiting.length ? 'すべて外す' : `この条件の${waiting.length}問をすべて選ぶ`}</button>
            <button type="button" className="ct-main" disabled={!picked.size} onClick={() => { setReading(waiting.filter((q) => picked.has(q.id))); setRead(false); window.scrollTo({ top: 0 }); }}>選んだ{picked.size}問の中身を確かめる</button>
          </div>
          <ul className="qr-pick">{list.map((q) => {
            const now = current(q);
            return <li key={q.id}><label><input type="checkbox" checked={picked.has(q.id)} disabled={!!now} onChange={() => toggle(q.id)} /><span>{q.text}<small>正答：{q.choices[q.answer]}{now && `（${LABEL[now.decision]}）`}</small></span></label><button type="button" onClick={() => onOpen(q.id)}>開く</button></li>;
          })}</ul>
        </>
      )}
    </section>
  );
}

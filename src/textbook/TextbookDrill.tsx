import { useState } from 'react';
import { CHECK_REFS, textbookDrill, type TextbookQuestion } from './drill';
import type { Lang } from './textbook';

const T = {
  ja: { title: '教科書のドリル', lead: '教科書の確認問題が、順番を変えて出ます。間違えた問題は、最後にもう一度出ます。', left: 'あと', unit: '問', right: '正解です。', wrong: '正解は', read: 'このページを読む', next: '次の問題へ', end: '結果を見る', done: 'おつかれさまでした', score: '1回目で正解した数', review: '読み返すページ', again: 'もう一度', local: '結果は保存しません。' },
  en: { title: 'Textbook drill', lead: 'Questions from the textbook in a new order. Any you miss come back at the end.', left: '', unit: ' left', right: 'Correct.', wrong: 'The answer is', read: 'Read this page', next: 'Next question', end: 'See result', done: 'Well done', score: 'Right the first time', review: 'Pages to read again', again: 'Try again', local: 'Your result is not saved.' },
} as const;

/** 確認用の画面なので、教科書の確認問題を全部出す。本番では承認した問題だけを渡す。 */
export function TextbookDrill({ lang, onOpenPage }: { lang: Lang; onOpenPage: (id: string) => void }) {
  const t = T[lang];
  const [queue, setQueue] = useState<TextbookQuestion[]>(() => textbookDrill(CHECK_REFS, lang));
  const [pick, setPick] = useState<number | null>(null);
  const [missed, setMissed] = useState<string[]>([]);
  const q = queue[0];
  const total = CHECK_REFS.size;

  const answer = (i: number) => {
    if (pick !== null) return;
    setPick(i);
    if (i !== q.correctIndex) setMissed((m) => (m.includes(q.pageId) ? m : [...m, q.pageId]));
  };
  const next = () => {
    setQueue(pick === q.correctIndex ? queue.slice(1) : [...queue.slice(1), q]);
    setPick(null);
  };

  return (
    <article>
      <header className="tb-hero"><h1>{t.title}</h1><p className="tb-lead">{t.lead}</p></header>
      <div className="tb-body">
        <section className="tb-block">
          {q ? (
            <>
              <p className="tb-hint">{t.left}{queue.length}{t.unit}</p>
              <h2>{q.questionText}</h2>
              <div className="tb-options">
                {q.choices.map((c, i) => (
                  <button key={`${q.entryId}-${i}`} type="button" aria-disabled={pick !== null} data-result={pick === null ? undefined : i === q.correctIndex ? 'right' : i === pick ? 'wrong' : undefined} onClick={() => answer(i)}>{c}</button>
                ))}
              </div>
              <div className="tb-answer" role="status">
                {pick !== null && (
                  <>
                    <p><b>{pick === q.correctIndex ? t.right : `${t.wrong}${lang === 'ja' ? '「' : ' “'}${q.choices[q.correctIndex]}${lang === 'ja' ? '」です。' : '”.'}`}</b> {q.reasons[pick]}</p>
                    <div className="tb-row">
                      <button type="button" onClick={() => onOpenPage(q.pageId)}>{q.pageId} {t.read}</button>
                      <button type="button" className="tb-main" onClick={next}>{queue.length === 1 && pick === q.correctIndex ? t.end : t.next}</button>
                    </div>
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <h2>{t.done}</h2>
              <dl className="tb-facts"><div><dt>{t.score}</dt><dd>{total - missed.length} / {total}</dd></div></dl>
              {missed.length > 0 && (
                <>
                  <p><b>{t.review}</b></p>
                  <div className="tb-row" data-start>{missed.map((id) => <button key={id} type="button" onClick={() => onOpenPage(id)}>{id}</button>)}</div>
                </>
              )}
              <p className="tb-hint">{t.local}</p>
              <button type="button" className="tb-main" onClick={() => { setQueue(textbookDrill(CHECK_REFS, lang)); setMissed([]); }}>{t.again}</button>
            </>
          )}
        </section>
      </div>
    </article>
  );
}

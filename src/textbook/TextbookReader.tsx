import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BOOK, PAGES, REVISION, say } from './textbook';
import { PageArticle, SafetyGuide } from './TextbookPreview';
import { toSale } from '../lib/saleEntry';
import { SALE_META } from '../lib/saleMeta';

/*
  2026-12-27: 受験者が読む教科書。もくじ → 25の教材。ログインはいらない。
  - 呼吸検定の範囲（一般向け）だけを出す。承認された日本語だけを出し、英語とドリルは出さない。
  - どのページもアドレス（#2-6）を持つ。「戻る」で前に読んでいたページへ戻れる。
*/
const fromHash = () => PAGES.find((p) => `#${p.id}` === window.location.hash) ?? null;
/** 共通の安全ガイド。どのページからも、上の帯の「安全ガイド」で開ける。 */
const onGuide = () => window.location.hash === '#safety';
const chapters = [...new Set(PAGES.map((p) => p.chapter.ja))];
const TITLE = say(BOOK, 'ja');

/** 呼吸検定への案内。もくじと、最後の教材にだけ置く。教科書の本文とPDFには入れない。 */
const ToKentei = () => (
  <aside className="tb-kentei" aria-label="呼吸検定の案内">
    <h2>どれくらい身についたか、確かめてみませんか</h2>
    <p>教科書で学んだことを、お試しの10問で確かめられます。登録はいりません。</p>
    <p><a className="tb-kentei-main" href={toSale('kentei', { page: 'trial' })}>無料で10問に挑戦する</a><a href={toSale('kentei')}>呼吸検定について見る</a></p>
  </aside>
);

export function TextbookReader({ kentei = false }: { kentei?: boolean }) {
  const [page, setPage] = useState(fromHash);
  const [guide, setGuide] = useState(onGuide);
  const here = useRef(window.location.hash);
  const left = useRef<{ hash: string; y: number } | null>(null);
  const back = useRef(0);
  useEffect(() => {
    const read = () => {
      // 安全ガイドを開く直前の場所を覚え、同じ教材へ戻ったら、読んでいた所から続ける。
      if (onGuide()) left.current = { hash: here.current, y: window.scrollY };
      back.current = here.current === '#safety' && left.current?.hash === window.location.hash ? left.current.y : 0;
      here.current = window.location.hash;
      setPage(fromHash()); setGuide(onGuide()); window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  useLayoutEffect(() => { if (back.current) window.scrollTo(0, back.current); back.current = 0; }, [guide]);
  const name = guide ? REVISION.guide.title.ja : page?.title.ja;
  useEffect(() => { document.title = name ? `${name}｜${TITLE}｜YOGA AI` : SALE_META.textbook.title; }, [name]);
  const at = page ? PAGES.indexOf(page) : -1;
  const [prev, next] = [PAGES[at - 1], page ? PAGES[at + 1] : undefined];
  const contents = <a href="#contents">もくじ</a>;
  return (
    <main className="tb tb-reader" data-theme={page?.theme ?? 'sky'} lang="ja">
      <nav className="tb-bar" aria-label="教科書の案内">
        <a href="/">YOGA AI</a>
        {(page || guide) && contents}
        {!guide && <a href="#safety">安全ガイド</a>}
        {page && <span className="tb-where">{at + 1} / {PAGES.length}</span>}
        {page && <button type="button" className="tb-print" onClick={() => window.print()}>印刷・PDF</button>}
      </nav>
      {guide ? (
        <>
          <SafetyGuide lang="ja" />
          <nav className="tb-pager" aria-label="読んでいたページへ">
            <button type="button" onClick={() => window.history.back()}>前の画面に戻る</button>{contents}
          </nav>
        </>
      ) : page ? (
        <>
          <PageArticle key={page.id} page={page} level={1} lang="ja" />
          {kentei && !next && <ToKentei />}
          <nav className="tb-pager" aria-label="前後のページ">
            {prev ? <a href={`#${prev.id}`}><small>前のページ</small>{prev.title.ja}</a> : <span />}
            {next ? <a href={`#${next.id}`} data-next><small>次のページ</small>{next.title.ja}</a> : contents}
          </nav>
        </>
      ) : (
        <div className="tb-contents">
          <h1>{TITLE}</h1>
          <p className="tb-lead">呼吸検定の公式教科書です。検定は、この25の教材から出題します。無料で、登録しなくても読めます。</p>
          <p>各教材は、アーサナで体を準備し、呼吸を整え、瞑想へ進む形でつながっています。</p>
          <ul><li><a href="#safety"><b>{REVISION.guide.title.ja}</b><span>始める前に、一度読んでください。</span></a></li></ul>
          {chapters.map((c) => (
            <section key={c}>
              <h2>{c}</h2>
              <ul>{PAGES.filter((p) => p.chapter.ja === c).map((p) => <li key={p.id}><a href={`#${p.id}`}><b>{p.title.ja}</b><span>{(REVISION.teasers[p.id] ?? p.lead).ja}</span></a></li>)}</ul>
            </section>
          ))}
          {kentei && <ToKentei />}
          <p className="tb-foot">一般社団法人 全日本ヨガ連盟　医療の診断や治療に代わるものではありません。</p>
        </div>
      )}
    </main>
  );
}

import { toSale } from '../lib/saleEntry';
import { Fragment, type ReactNode } from 'react';
import type { LegalDoc, LegalPageId } from '../../supabase/functions/_shared/saleLegal';

/* 受験規約、返金規定、特定商取引法に基づく表示。文はサーバーから受け取り、ここには持たない。 */
export type { LegalDoc, LegalPageId };
export const LEGAL_LINKS: [LegalPageId, string][] = [['terms', '受験規約'], ['refund', 'キャンセル・返金規定'], ['tokusho', '特定商取引法に基づく表示']];

/** [文字](アドレス) をリンクに、決まっていない【　】を目立つ印にする。自分のサイトのアドレスだけを開く。 */
export function rich(text: string, onOpen?: (id: LegalPageId | 'number') => void): ReactNode {
  return text.split(/(\[[^\]]+\]\(https:\/\/yogai\.net[^)]*\)|【[^】]+】)/).map((t, i) => {
    if (t.startsWith('【')) return <mark key={i} className="lg-open">{t}</mark>;
    const link = t.match(/^\[([^\]]+)\]\((https:\/\/yogai\.net([^)]*))\)$/);
    if (!link) return <Fragment key={i}>{t}</Fragment>;
    const id = link[3].match(/[?&]page=(terms|refund|tokusho|number)$/)?.[1] as LegalPageId | 'number' | undefined;
    return <a key={i} href={link[2]} onClick={onOpen && id ? (e) => { e.preventDefault(); onOpen(id); } : undefined}>{link[1]}</a>;
  });
}

export function LegalPage({ doc, onOpen }: { doc: LegalDoc; onOpen?: (id: LegalPageId | 'number') => void }) {
  const table = doc.id === 'tokusho';
  return (
    <article className={`ct-card lg${table ? ' lg-table' : ''}`}>
      <h1>{doc.title}</h1>
      <p className="lg-date">{rich(doc.date)}</p>
      {doc.sections.map((s) => <section key={s.h}><h2>{s.h}</h2><div>{s.p.map((p) => <p key={p}>{rich(p, onOpen)}</p>)}</div></section>)}
    </article>
  );
}

/** 画面の下に置く、規約などへのリンク。 */
export function LegalLinks({ onOpen }: { onOpen: (id: LegalPageId) => void }) {
  return (
    <nav className="lg-links ct-noprint" aria-label="規約と表示">
      {LEGAL_LINKS.map(([id, label]) => <a key={id} href={toSale('kentei', { page: id })} onClick={(e) => { e.preventDefault(); onOpen(id); }}>{label}</a>)}
      <a href="/privacy" target="_blank" rel="noopener">プライバシーポリシー</a>
    </nav>
  );
}

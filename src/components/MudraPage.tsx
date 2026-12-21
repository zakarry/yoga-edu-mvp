import { useEffect, useRef, useState } from 'react';
import { MUDRAS, getMudra, getMudraSource, type MudraUse } from '../data/mudras';

interface MudraPageProps {
  initialMudraId?: string | null;
  /** 呼吸だけ・瞑想だけの画面から開いたとき、その場面で絞った状態にする。 */
  initialUse?: MudraUse | null;
  /** 「大事な本番前に」「静かな場所で」から、その流れを始める。 */
  onStartProgram?: (program: 'stage' | 'quiet') => void;
  onBackHome: () => void;
  onOpenBreathPick: () => void;
  onOpenMeditation: () => void;
}

function SourceLinks({ ids, note }: { ids: string[]; note?: string }) {
  if (ids.length === 0) return null;
  return (
    <span className="mudra-ref">
      出典：
      {ids.map((id, i) => {
        const src = getMudraSource(id);
        return (
          <span key={id}>
            {i > 0 && '・'}
            {/* 2026-12-21: 印刷書籍だけで確認した出典にはURLが無い。リンクにせず記号のまま出す。 */}
            {src?.url ? <a href={src.url} target="_blank" rel="noopener noreferrer">{id}</a> : id}
          </span>
        );
      })}
      {note ? `（${ids.length === 1 ? note.replace(/^S\d\d[:：]\s*/, '') : note}）` : ''}
    </span>
  );
}

export function MudraPage({ initialMudraId, initialUse, onStartProgram, onBackHome, onOpenBreathPick, onOpenMeditation }: MudraPageProps) {
  const [mudraId, setMudraId] = useState<string | null>(getMudra(initialMudraId)?.id ?? null);
  const [use, setUse] = useState<MudraUse | null>(initialUse ?? null);
  const shown = use ? MUDRAS.filter((m) => m.uses.includes(use)) : MUDRAS;
  const detailRef = useRef<HTMLElement | null>(null);
  const mudra = getMudra(mudraId);

  useEffect(() => {
    if (!mudraId) return;
    const t = setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    return () => clearTimeout(t);
  }, [mudraId]);

  return (
    <div className="page-shell mudra-page" data-testid="mudra-page">
      <section className="hero-panel compact-hero">
        <div>
          <button className="ghost-button" onClick={onBackHome}>TOPへ戻る</button>
          <span className="eyebrow">手のムドラ</span>
          <h2>ムドラ 22種</h2>
          <p>呼吸や瞑想のときに使う、手の形です。座ったままできるので、電車の中や仕事の合間など、アーサナができない場面でも行えます。</p>
        </div>
      </section>

      <section className="panel mudra-reading">
        <h3>はじめに読んでください</h3>
        <ul>
          <li>「資料に記載された効用」は、教材や刊行物が述べる伝統的な説明です。手の形だけの効果を研究で確かめたものではありません。</li>
          <li>指・手首・顔に強い圧をかけないでください。痛み、しびれ、息苦しさがあれば、すぐに手をほどきます。</li>
          <li>病気の診断や治療の代わりにはなりません。体調に不安があるときは、医師に相談してください。</li>
        </ul>
      </section>

      <section className="panel">
        <h3>ムドラを選ぶ</h3>
        {/* 場面で絞る。分け方は各ムドラの手順・効用の記載による（下の出典欄を参照）。 */}
        <div className="mudra-use-filter" role="group" aria-label="場面で絞る">
          {USE_FILTERS.map((f) => (
            <button
              key={f.key ?? 'all'}
              type="button"
              className={`chip ${use === f.key ? 'is-active' : ''}`}
              aria-pressed={use === f.key}
              data-testid={`mudra-use-${f.key ?? 'all'}`}
              onClick={() => setUse(f.key)}
            >
              {f.label}（{f.key === null ? MUDRAS.length : MUDRAS.filter((m) => m.uses.includes(f.key!)).length}）
            </button>
          ))}
        </div>
        {use && <p className="mudra-use-note">{USE_FILTERS.find((f) => f.key === use)?.note}</p>}
        {onStartProgram && (use === 'stage' || use === 'quiet') && (
          <button
            type="button"
            className="secondary-button"
            data-testid={`mudra-start-${use}`}
            onClick={() => onStartProgram(use)}
          >
            {use === 'stage' ? '本番前の流れをやってみる（呼吸と瞑想、約10分）' : '静かな場所の流れをやってみる（音なし、約3分）'}
          </button>
        )}
        <div className="mudra-grid">
          {shown.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`mudra-card ${m.id === mudraId ? 'is-active' : ''}`}
              aria-pressed={m.id === mudraId}
              data-testid={`mudra-card-${m.id}`}
              onClick={() => setMudraId(m.id)}
            >
              <img src={m.image} alt="" loading="lazy" width={1200} height={800} />
              <span className="mudra-card-no">{String(m.no).padStart(2, '0')}</span>
              <strong>{m.nameJa}</strong>
              <span className="mudra-card-en" lang="en">{m.nameEn}</span>
            </button>
          ))}
        </div>
      </section>

      {mudra && (
        <section className="panel mudra-detail" ref={detailRef} data-testid="mudra-detail">
          <span className="eyebrow">{String(mudra.no).padStart(2, '0')}</span>
          <h3>{mudra.nameJa}</h3>
          <p className="mudra-en" lang="en">
            {mudra.nameEn}
            {mudra.aliases.length > 0 && `　別名 ${mudra.aliases.join(' / ')}`}
          </p>
          <img className="mudra-figure" src={mudra.image} alt={`${mudra.nameJa}の手の形`} width={1200} height={800} />
          {/*
            2026-12-20: 採用した型の断り書きは、図のすぐ下に出す。同じ名前でも資料によって
            手の型が違うことがあり、図を見てから手を組む人には、注意事項の中では届かない。
          */}
          {mudra.adoptedForm && (
            <p className="mudra-adopted-form" data-testid="mudra-adopted-form">{mudra.adoptedForm}</p>
          )}
          <p className="mudra-lead">{mudra.publicDescription}</p>

          <div className="mudra-block">
            <h4>手の形</h4>
            <p>{mudra.shape}</p>
          </div>
          <div className="mudra-block">
            <h4>やり方</h4>
            <p>{mudra.practice}</p>
          </div>

          <div className="mudra-block mudra-tradition">
            <h4>資料に記載された効用（伝統的な説明）</h4>
            <ul>
              {mudra.benefits.map((b) => (
                <li key={b.text}>
                  {b.text}
                  <span className="mudra-tag">{b.nature}</span>
                  <SourceLinks ids={b.sourceIds} note={b.ref} />
                </li>
              ))}
            </ul>
            <p className="mudra-research"><strong>研究の位置づけ</strong>　{mudra.research}</p>
          </div>

          <div className="mudra-block mudra-caution">
            <h4>注意点</h4>
            <ul>
              {mudra.cautions.map((c) => (
                <li key={c.text}>
                  {c.text}
                  <span className="mudra-tag">{c.nature}</span>
                  <SourceLinks ids={c.sourceIds} />
                </li>
              ))}
            </ul>
          </div>

          <div className="mudra-block">
            <h4>時間と回数</h4>
            <p>{mudra.time}</p>
          </div>

          <div className="mudra-block">
            <h4>この項目の出典</h4>
            <ul className="mudra-sources">
              {mudra.sourceIds.map((id) => {
                const src = getMudraSource(id);
                if (!src) return null;
                return (
                  <li key={id}>
                    {id}　
                    {src.url
                      ? <a href={src.url} target="_blank" rel="noopener noreferrer">{src.title}</a>
                      : src.title}
                    （{src.publisher}）
                    {src.isbn && <>　ISBN {src.isbn}</>}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mudra-btn-row">
            <button type="button" className="primary-button" onClick={onOpenBreathPick}>呼吸法を選ぶ</button>
            <button type="button" className="secondary-button" onClick={onOpenMeditation}>瞑想へ</button>
          </div>
        </section>
      )}

      <section className="panel">
        <h3>このページについて</h3>
        <p className="mudra-about">図は、出典を参考に作成したAIイラストです。手の接触位置を説明するための資料としてご覧ください。</p>
        <p className="mudra-about">AYUSH省とモラルジー・デサイ国立ヨガ研究所（MDNIY）の資料に加え、インドの公的機関や大学の教材・刊行物を参照しています。各項目に出典を示しており、全22種についてAYUSH省の個別承認を意味するものではありません。</p>
      </section>
    </div>
  );
}

/**
 * 場面の分け方。各ムドラの手順・効用に書いてあることだけで分けており、こちらで足した用途はない。
 * stage（大事な本番前）は「教材に記載された作用」として落ち着き・集中があるもの、
 * stage-traditional は「教育資料に記載された伝統的用途」どまりのものとして、欄を分けている。
 */
const USE_FILTERS: { key: MudraUse | null; label: string; note?: string }[] = [
  { key: null, label: 'すべて' },
  { key: 'breath', label: '呼吸と一緒に', note: 'ナーディー・ショーダナやブラーマリーなど、出典が特定の呼吸法と結び付けて書いているもの。' },
  { key: 'meditation', label: '瞑想のときに', note: '座って行う瞑想の手形として、出典が掲載しているもの。' },
  { key: 'asana', label: 'アーサナと一緒に', note: '太陽礼拝の姿勢として出典が示しているもの。' },
  { key: 'stage', label: '大事な本番前に', note: '「教材に記載された作用」として、落ち着きや集中が書かれているもの。病気の治療や不安の解消を約束するものではない。' },
  { key: 'quiet', label: '静かな場所で', note: '音を出さず、手も目立たない形のもの。プレゼン前や試験前など、人のいる場所向け。' },
  { key: 'stage-traditional', label: '本番前（伝統的用途）', note: '緊張や不安を和らげる用途が、教育資料に伝統的用途として書かれているもの。上の「大事な本番前に」より根拠の段が一つ弱い。' },
  { key: 'alone', label: 'それだけで行う', note: '特定の呼吸法や瞑想に結び付けた記述がなく、手形だけで行うもの。' },
];

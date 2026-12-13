import { useEffect, useRef, useState } from 'react';
import { MUDRAS, getMudra, getMudraSource } from '../data/mudras';

interface MudraPageProps {
  initialMudraId?: string | null;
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
            {src ? <a href={src.url} target="_blank" rel="noopener noreferrer">{id}</a> : id}
          </span>
        );
      })}
      {note ? `（${ids.length === 1 ? note.replace(/^S\d\d[:：]\s*/, '') : note}）` : ''}
    </span>
  );
}

export function MudraPage({ initialMudraId, onBackHome, onOpenBreathPick, onOpenMeditation }: MudraPageProps) {
  const [mudraId, setMudraId] = useState<string | null>(getMudra(initialMudraId)?.id ?? null);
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
        <div className="mudra-grid">
          {MUDRAS.map((m) => (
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
                    {id}　<a href={src.url} target="_blank" rel="noopener noreferrer">{src.title}</a>（{src.publisher}）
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

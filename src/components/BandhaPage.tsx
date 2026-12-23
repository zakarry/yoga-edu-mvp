import { BANDHAS, BANDHA_INTRO, BANDHA_SOURCES } from '../data/bandhas';

export function BandhaPage({ onBackHome, onOpenTrainYoga, onOpenMudra }: { onBackHome: () => void; onOpenTrainYoga: () => void; onOpenMudra: () => void }) {
  return (
    <div className="page-shell bandha-page" data-testid="bandha-page">
      <section className="hero-panel compact-hero">
        <div>
          <button className="ghost-button" onClick={onBackHome}>TOPへ戻る</button>
          <span className="eyebrow">バンダ（Bandha）</span>
          <h1>バンダ　3つの締めとマハー・バンダ</h1>
          <p>{BANDHA_INTRO.meaning}</p>
          <p>{BANDHA_INTRO.use}<span className="mudra-ref">出典：{BANDHA_INTRO.ref}</span></p>
        </div>
      </section>

      <section className="panel mudra-reading">
        <h3>はじめに読んでください</h3>
        <ul>
          <li>下の「行わない人」に当てはまる方は行わないでください。持病のある方、妊娠中の方は、医師に相談してください。</li>
          <li>強く締めません。息を無理に止めません。苦しさ、めまい、しびれが出たら、すぐにやめて普通の呼吸に戻します。</li>
          <li>ここにあるのは古典と資料の説明です。資料には体や病気への働きを挙げた記述もありますが、研究で確かめられた効果ではないため、このページには載せていません。</li>
        </ul>
      </section>

      {BANDHAS.map((b) => (
        <section className="panel mudra-detail" key={b.id} data-testid={`bandha-${b.id}`}>
          <span className="eyebrow">{b.place}</span>
          <h3>{b.nameJa}</h3>
          <p className="mudra-en" lang="en">{b.nameEn}</p>
          <div className="mudra-block">
            <h4>古典の記述</h4>
            <p>{b.classic}<span className="mudra-ref">出典：{b.classicRef}</span></p>
          </div>
          {b.tradition && (
            <div className="mudra-block mudra-tradition">
              <h4>伝統的な説明</h4>
              <p>{b.tradition}<span className="mudra-ref">出典：B1 p.137–138</span></p>
            </div>
          )}
          <div className="mudra-block mudra-caution">
            <h4>行わない人</h4>
            <ul>{b.avoid.map((a) => <li key={a}>{a}</li>)}</ul>
            <span className="mudra-ref">出典：B1 p.137–138</span>
          </div>
        </section>
      ))}

      <section className="panel" data-testid="bandha-train">
        <span className="eyebrow">🚃 電車yoga</span>
        <h3>電車yogaでも、座ったまま添えられます</h3>
        <p className="mudra-about">座っているときに、クンバカ（Box Breathing）の「止める」のあいだ、軽く添えることができます。立っているときは行いません。</p>
        <ul className="bandha-train-list">
          {BANDHAS.map((b) => <li key={b.id}><strong>{b.nameJa}</strong>　{b.trainNote}</li>)}
        </ul>
        <p className="mudra-about">この欄はYoga AIの編集上の補足で、出典の資料にある指示ではありません。添えなくてもかまいません。</p>
        <div className="mudra-btn-row">
          <button type="button" className="primary-button" onClick={onOpenTrainYoga}>電車yogaを開く</button>
          <button type="button" className="secondary-button" onClick={onOpenMudra}>ムドラを見る</button>
        </div>
      </section>

      <section className="panel">
        <h3>出典</h3>
        <ul className="mudra-sources">
          {BANDHA_SOURCES.map((s) => (
            <li key={s.id}>{s.id}　{s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a> : s.label}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}

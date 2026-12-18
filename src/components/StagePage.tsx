/**
 * 人前に立つ人へ。
 * 2026-12-18: 声・顔・呼吸はそれぞれ別の場所にあり、つながっていなかった。
 * 舞台や撮影、試験、面接の前に、一か所から辿れるようにする。
 */
interface StagePageProps {
  onBackHome: () => void;
  onOpenSingersYoga: () => void;
  onOpenMudra: () => void;
}

/** 外部サイト。運営用や管理画面のURLはここに置かない。 */
const HASSEI_NAVI = 'https://eclectic-beignet-ad0979.netlify.app/';
const FACE_BALANCE = 'https://golden-ratio-face-ba-0nxl.bolt.host/';

export function StagePage({ onBackHome, onOpenSingersYoga, onOpenMudra }: StagePageProps) {
  return (
    <div className="page-shell stage-page" data-testid="stage-page">
      <section className="hero-panel compact-hero">
        <div>
          <button className="ghost-button" onClick={onBackHome}>TOPへ戻る</button>
          <span className="eyebrow">声と顔と呼吸</span>
          <h2>人前に立つ人へ</h2>
          <p>舞台、撮影、試験、面接。人前に立つ日に向けて、声と顔と呼吸を整えます。</p>
        </div>
      </section>

      <section className="panel stage-cards">
        <article className="stage-card">
          <h3>発声ヨガ</h3>
          <p>
            声は、息の量・声帯・口の中の形・唇と鼻・舌の位置が重なってできています。
            完全なヨガ呼吸で息を支え、Box Breathingで保つ間をつくり、
            ブラーマリーで顔と頭に響きを通します。
          </p>
          <button type="button" className="primary-button" onClick={onOpenSingersYoga}>発声ヨガを見る</button>
        </article>

        <article className="stage-card">
          <h3>発声練習ナビ</h3>
          <p>
            実際に声を出して練習します。マイクで音程を見ながら進められます。
            呼吸を整えたあとに使うと、土台の上で声を乗せられます。
          </p>
          <a className="primary-button stage-external" href={HASSEI_NAVI} target="_blank" rel="noopener noreferrer">
            発声練習ナビを開く
          </a>
          <span className="stage-external-note">別のサイトが開きます</span>
        </article>

        <article className="stage-card">
          <h3>顔のバランスを見る</h3>
          <p>
            黄金比フェイスバランススタジオ。宣材写真やステージメイクの前に、
            顔の左右差やバランスを自分で確かめられます。
          </p>
          <a className="primary-button stage-external" href={FACE_BALANCE} target="_blank" rel="noopener noreferrer">
            フェイスバランススタジオを開く
          </a>
          <span className="stage-external-note">別のサイトが開きます</span>
        </article>
      </section>

      <section className="panel stage-before">
        <h3>本番の直前は</h3>
        <p>
          出番の前は、動くより静かに整えるほうが向いています。
          声を出さず、人目も気にならない範囲で、手の形と呼吸だけで落ち着けます。
        </p>
        <button type="button" className="secondary-button" onClick={onOpenMudra}>ムドラと呼吸だけで整える</button>
      </section>
    </div>
  );
}

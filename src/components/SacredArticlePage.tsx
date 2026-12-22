import { TopBackLink } from './TopBackLink';
import {
  formatSacredDate,
  getSacredPlace,
  getSacredSource,
  sacredSourceOrder,
} from '../data/sacredPlaces';
import { SACRED_IMAGES } from '../data/sacredImages';

interface SacredArticlePageProps {
  /** 原稿の id（nishinoomote / tokyo-skytree / kudaka-island）。 */
  placeId: string;
  onBackToList: () => void;
  onBackHome: () => void;
}

/** 資料一覧の目印。URLにも出るので、出典記号（S01等）ではなく番号を使う。 */
const sourceAnchor = (placeId: string, no: number) => `${placeId}-source-${no}`;

/**
 * 本文に添える出典番号。番号は記事の末尾の資料一覧の順番で、押すとそこへ移動する。
 * 記号そのもの（S01）は画面に出さない。
 */
function Cite({ placeId, ids, order }: { placeId: string; ids: string[]; order: string[] }) {
  const numbered = ids.map((id) => ({ id, no: order.indexOf(id) + 1 })).filter((x) => x.no > 0);
  if (numbered.length === 0) return null;
  return (
    <sup className="sacred-cite">
      {numbered.map(({ id, no }, i) => (
        <span key={id}>
          {i > 0 && <span aria-hidden="true">,</span>}
          <a href={`#${sourceAnchor(placeId, no)}`} aria-label={`出典${no}へ移動`}>
            {no}
          </a>
        </span>
      ))}
    </sup>
  );
}

export function SacredArticlePage({ placeId, onBackToList, onBackHome }: SacredArticlePageProps) {
  const place = getSacredPlace(placeId);
  const image = place ? SACRED_IMAGES[place.id] : undefined;
  if (!place || !image) return null;
  const order = sacredSourceOrder(place);
  const region = place.card.region;

  return (
    <div className="page-shell sacred-article-page" data-testid="sacred-article-page">
      <section className="hero-panel sacred-article-hero">
        <div>
          <TopBackLink onBackHome={onBackHome} />
          <button type="button" className="ghost-button sacred-article-back" onClick={onBackToList}>
            ← ヨガの聖地一覧へ戻る
          </button>
          <span className="eyebrow">{region}</span>
          <h2>{place.name}</h2>
          <p className="sacred-article-subtitle">{place.subtitle}</p>
          <p>{place.summary}</p>
        </div>
        <figure className="sacred-article-image">
          <img src={image.src} alt={image.alt} />
          <figcaption>
            <a href={image.creditUrl} target="_blank" rel="noopener noreferrer">
              {image.credit}
            </a>
          </figcaption>
        </figure>
      </section>

      <section className="panel sacred-article-recognition">
        <h3>認定情報</h3>
        <dl>
          <div>
            <dt>認定日</dt>
            <dd>{formatSacredDate(place.recognition.date)}</dd>
          </div>
          <div>
            <dt>認定主体</dt>
            <dd>{place.recognition.authority}</dd>
          </div>
          <div>
            <dt>認定対象</dt>
            <dd>{place.recognition.scope}</dd>
          </div>
          {place.recognition.operator && (
            <div>
              <dt>運営主体</dt>
              <dd>{place.recognition.operator}</dd>
            </div>
          )}
        </dl>
        <p className="sacred-article-recognition-note">
          出典
          <Cite placeId={place.id} ids={place.recognition.sourceIds} order={order} />
        </p>
      </section>

      {place.sections.map((section) => (
        <section key={section.id} className="panel sacred-article-section">
          <h3>{section.heading}</h3>
          {section.paragraphs.map((paragraph, i) => (
            <p key={i}>
              {paragraph.text}
              <Cite placeId={place.id} ids={paragraph.sourceIds} order={order} />
            </p>
          ))}
        </section>
      ))}

      {place.spots.length > 0 && (
        <section className="panel sacred-article-spots">
          <h3>認定スポット</h3>
          <ul>
            {place.spots.map((spot) => (
              <li key={spot.name}>
                <h4>{spot.name}</h4>
                <p>
                  {spot.description}
                  <Cite placeId={place.id} ids={spot.sourceIds} order={order} />
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {place.timeline.length > 0 && (
        <section className="panel sacred-article-timeline">
          <h3>歩み</h3>
          <ol>
            {place.timeline.map((item) => (
              <li key={`${item.dateLabel}-${item.title}`}>
                {/* 日付は原稿の表記のまま。開催案内は「開催分の案内」と書いてあるので、実績に読み替えない。 */}
                <p className="sacred-article-timeline-date">{item.dateLabel}</p>
                <h4>{item.title}</h4>
                <p>
                  {item.description}
                  <Cite placeId={place.id} ids={item.sourceIds} order={order} />
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="panel sacred-article-sources">
        <h3>公式案内</h3>
        {(() => {
          const official = getSacredSource(place.officialLink.sourceId);
          if (!official) return null;
          return (
            <p>
              <a
                className="secondary-button"
                href={official.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {place.officialLink.label}
              </a>
            </p>
          );
        })()}

        <h3>出典・参考資料</h3>
        <ol className="sacred-source-list">
          {order.map((id, i) => {
            const src = getSacredSource(id);
            if (!src) return null;
            return (
              <li key={id} id={sourceAnchor(place.id, i + 1)}>
                <a href={src.url} target="_blank" rel="noopener noreferrer">
                  {src.label}
                </a>
                <span className="sacred-source-meta">
                  {src.publisher}／{src.kindLabel}／{src.dateLabel}
                  {src.locator ? `／${src.locator}` : ''}
                </span>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="panel sacred-article-foot">
        <button type="button" className="secondary-button" onClick={onBackToList}>
          ヨガの聖地一覧へ戻る
        </button>
      </section>
    </div>
  );
}

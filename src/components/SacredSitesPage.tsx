import { TopBackLink } from './TopBackLink';
import { SACRED_PAGE_COPY, SACRED_PLACES, type SacredPlace } from '../data/sacredPlaces';
import { SACRED_IMAGES } from '../data/sacredImages';

type SiteData = {
  name: string;
  region: string;
  description: string;
  image: string;
  imageAlt: string;
  credit: string;
  creditUrl: string;
};

const worldSites: SiteData[] = [
  {
    name: 'Rishikesh',
    region: 'インド',
    description:
      'ガンジス川沿いに広がる代表的なヨガの聖地で、アシュラム文化や呼吸法・瞑想の伝統に触れやすい場所です。学びと内省を重ねたい実践者が世界中から集まります。',
    image:
      'https://images.pexels.com/photos/6157502/pexels-photo-6157502.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    imageAlt: 'リシケシのガンジス川沿いでヨガのポーズをとる人物',
    credit: 'Photo: Dvine Yoga / Pexels',
    creditUrl: 'https://www.pexels.com/photo/6157502/',
  },
  {
    name: 'Mysore',
    region: 'インド',
    description:
      '伝統的なアシュタンガヨガの拠点として知られ、毎日の積み重ねを大切にする実践文化が息づく街です。落ち着いた生活の中で深い練習に向き合えます。',
    image:
      'https://images.pexels.com/photos/34962788/pexels-photo-34962788.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    imageAlt: 'マイソール宮殿の精巧な建築と緑豊かな庭園',
    credit: 'Photo: Sachin Shettigar / Pexels',
    creditUrl: 'https://www.pexels.com/photo/34962788/',
  },
  {
    name: 'Bali',
    region: 'インドネシア',
    description:
      '自然、癒やし、国際交流が重なる人気のリトリートエリアです。初心者から指導者層まで幅広く受け入れる空気があり、滞在型でヨガ文化に親しめます。',
    image:
      'https://images.pexels.com/photos/35428411/pexels-photo-35428411.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    imageAlt: 'バリの熱帯林に囲まれた緑豊かな棚田の空撮',
    credit: 'Photo: Tom Fisk / Pexels',
    creditUrl: 'https://www.pexels.com/photo/35428411/',
  },
  {
    name: 'Sedona',
    region: 'アメリカ',
    description:
      '赤い岩山の景観と精神性の高い旅先として語られることが多く、瞑想や自己対話、心身を整える体験と相性の良い場所です。',
    image:
      'https://images.pexels.com/photos/26867471/pexels-photo-26867471.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
    imageAlt: 'セドナの赤い岩山が夕日に照らされる風景',
    credit: 'Photo: Allen Boguslavsky / Pexels',
    creditUrl: 'https://www.pexels.com/photo/26867471/',
  },
];

function SacredSiteFrame({
  image,
  imageAlt,
  credit,
  creditUrl,
  featured,
  children,
}: {
  image: string;
  imageAlt: string;
  credit: string;
  creditUrl: string;
  featured: boolean;
  children: React.ReactNode;
}) {
  return (
    <article className={featured ? 'sacred-site-card featured-japan-site' : 'sacred-site-card'}>
      <div className="sacred-site-image">
        <img src={image} alt={imageAlt} loading="lazy" />
        <a
          className="sacred-site-credit"
          href={creditUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          {credit}
        </a>
      </div>
      <div className="sacred-site-copy">{children}</div>
    </article>
  );
}

/** 日本3件。原稿のカード文を出し、「詳しく見る」で詳細記事へ進む。 */
function JapanSiteCard({ place, onOpen }: { place: SacredPlace; onOpen: () => void }) {
  const image = SACRED_IMAGES[place.id];
  return (
    <SacredSiteFrame
      image={image.src}
      imageAlt={image.alt}
      credit={image.credit}
      creditUrl={image.creditUrl}
      featured
    >
      <span className="sacred-site-badge">{place.card.badge}</span>
      <h3>{place.card.name}</h3>
      <p className="sacred-site-region">{place.card.region}</p>
      <p>{place.card.summary}</p>
      <div className="sacred-site-actions">
        <button type="button" className="secondary-button sacred-site-link" onClick={onOpen}>
          {place.card.actionLabel}
        </button>
      </div>
    </SacredSiteFrame>
  );
}

/** 海外4件。詳細記事はまだ用意していないので、これまでどおり準備中のまま。 */
function WorldSiteCard(site: SiteData) {
  return (
    <SacredSiteFrame
      image={site.image}
      imageAlt={site.imageAlt}
      credit={site.credit}
      creditUrl={site.creditUrl}
      featured={false}
    >
      <h3>{site.name}</h3>
      <p className="sacred-site-region">{site.region}</p>
      <p>{site.description}</p>
      <div className="sacred-site-actions">
        <button type="button" className="secondary-button sacred-site-link" disabled>
          詳しく見る
        </button>
        <span className="sacred-site-future-note">詳細ページ準備中</span>
      </div>
    </SacredSiteFrame>
  );
}

export function SacredSitesPage({
  onBackHome,
  onOpenPlace,
}: {
  onBackHome: () => void;
  onOpenPlace: (placeId: string) => void;
}) {
  return (
    <div className="page-shell sacred-sites-page">
      <section className="hero-panel sacred-sites-hero">
        <div>
          <TopBackLink onBackHome={onBackHome} />
          <span className="eyebrow">Yoga Culture</span>
          <h1>{SACRED_PAGE_COPY.title}</h1>
          <p>{SACRED_PAGE_COPY.intro}</p>
        </div>
      </section>

      <section className="panel sacred-section sacred-section-featured">
        <div className="section-inline-header tight sacred-section-header">
          <div>
            <span className="result-step-badge gold">SECTION 1</span>
            <h3>{SACRED_PAGE_COPY.japanHeading}</h3>
            <p className="result-section-copy">{SACRED_PAGE_COPY.japanIntro}</p>
          </div>
        </div>
        <div className="sacred-site-grid featured-grid">
          {SACRED_PLACES.map((place) => (
            <JapanSiteCard key={place.id} place={place} onOpen={() => onOpenPlace(place.id)} />
          ))}
        </div>
      </section>

      <section className="panel sacred-section">
        <div className="section-inline-header tight sacred-section-header">
          <div>
            <span className="result-step-badge">SECTION 2</span>
            <h3>世界のヨガの聖地</h3>
            <p className="result-section-copy">世界で広く知られるヨガ・瞑想・ウェルネス文化の拠点を、やわらかく比較しながら見られる一覧です。</p>
          </div>
        </div>
        <div className="sacred-site-grid">
          {worldSites.map((site) => (
            <WorldSiteCard key={site.name} {...site} />
          ))}
        </div>
      </section>
    </div>
  );
}

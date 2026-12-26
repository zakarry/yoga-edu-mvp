import { TEXTBOOK } from '../lib/breathingLineup';

interface SiteMapPageProps {
  onNavigate: (page: string) => void;
  onOpenSearchWithType: (type: 'all' | 'school' | 'teacher' | 'event' | 'club') => void;
  /** カルテの、その項目の場所を開く。section はカルテ内の目印。 */
  onOpenKarte: (section?: string) => void;
  onOpenTrainYoga: () => void;
}

interface SitemapGroup {
  title: string;
  items: Array<{
    label: string;
    page?: string;
    action?: () => void;
    href?: string;
    disabled?: boolean;
    comingSoon?: boolean;
  }>;
}

export function SiteMapPage({ onNavigate, onOpenSearchWithType, onOpenKarte, onOpenTrainYoga }: SiteMapPageProps) {
  const groups: SitemapGroup[] = [
    {
      title: '自分を知る',
      items: [
        { label: 'AI診断', page: 'diagnosis' },
        { label: '先生AI診断', page: 'teacher-diagnosis' },
      ],
    },
    {
      title: '実践する',
      items: [
        { label: 'My AI Teacher', page: 'ai-teacher' },
        // 2026-12-22: 3つともAI先生に飛んでいた。ホームと同じ、それぞれの選択画面へ。
        { label: 'アーサナだけ（Asana）', page: 'practice-pick-asana' },
        { label: '呼吸だけ（Pranayama）', page: 'practice-pick-breath' },
        { label: '瞑想だけ（Dhyana）', page: 'meditation' },
        { label: '電車yoga（座ったまま）', action: onOpenTrainYoga },
        { label: '太陽礼拝（スーリヤ・ナマスカーラ）', page: 'surya-namaskar' },
        { label: 'スポーツヨガ・発声ヨガ', page: 'sports-yoga' },
        { label: 'ムドラ（手の形）22種', page: 'mudra' },
        { label: 'バンダ（3つの締め）', page: 'bandha' },
        { label: '足指yoga（3つのコースと6つの動き）', page: 'toe-yoga' },
      ],
    },
    {
      title: '探す',
      items: [
        { label: '先生を探す', action: () => onOpenSearchWithType('teacher') },
        { label: 'スクールを探す', action: () => onOpenSearchWithType('school') },
        { label: 'イベントを探す', action: () => onOpenSearchWithType('event') },
        { label: 'ヨガクラブを探す', action: () => onOpenSearchWithType('club') },
        { label: '地図から探す', page: 'search' },
      ],
    },
    {
      title: '記録する',
      items: [
        // 2026-12-22: 5つともカルテの先頭に飛んでいた。それぞれの場所へ。
        { label: 'myYOGAカルテ', action: () => onOpenKarte() },
        { label: '診断の履歴', action: () => onOpenKarte('diagnosis-history') },
        { label: 'ヨガの活動（実践の記録）', action: () => onOpenKarte('activity') },
        { label: '通っている先生（My Teacher）', action: () => onOpenKarte('my-teacher') },
        { label: '先生としての記録', action: () => onOpenKarte('teaching-journey') },
      ],
    },
    {
      title: '学ぶ',
      items: [
        { label: 'ヨガ検定3級', href: 'https://yogaorg.jp/exam/index.html' },
        { label: 'ヨガ検定2級', comingSoon: true },
        { label: `${TEXTBOOK.title}（呼吸の教科書）`, href: TEXTBOOK.url },
        { label: '呼吸図鑑', page: 'breathwork-dictionary' },
        { label: '呼吸トレーナー', href: TEXTBOOK.trainerUrl },
        { label: '呼吸検定（一般向け）', comingSoon: true },
        { label: '呼吸マネージャー（専門資格）', comingSoon: true },
        { label: 'ヨガマネージャー認定講座', href: 'https://yogaorg.jp/exam/index.html#manager' },
        { label: 'Pro Yoga', page: 'pro-yoga' },
      ],
    },
    {
      title: 'ヨガを知る',
      items: [
        { label: 'ヨガの聖地と文化', page: 'sacred-sites' },
      ],
    },
    {
      title: 'その他',
      items: [
        { label: 'Yoga AIでできること', page: 'site-map' },
        { label: '利用規約', page: 'terms' },
        { label: 'プライバシーポリシー', page: 'privacy' },
        { label: 'AI Guru', comingSoon: true },
      ],
    },
  ];

  const handleClick = (item: SitemapGroup['items'][number]) => {
    if (item.disabled || item.comingSoon) return;
    if (item.href) { window.open(item.href, '_blank', 'noopener noreferrer'); return; }
    if (item.action) { item.action(); return; }
    if (item.page) onNavigate(item.page);
  };

  return (
    <div className="page-shell site-map-shell">
      <section className="hero-panel compact-hero">
        <div>
          <button className="ghost-button" onClick={() => onNavigate('home')}>TOPへ戻る</button>
          <span className="eyebrow">Site Map</span>
          <h1>Yoga AIでできること</h1>
          <p>このサイトでできることを、目的ごとに整理しています。</p>
        </div>
      </section>

      <div className="site-map-grid">
        {groups.map((group) => (
          <section key={group.title} className="panel site-map-group">
            <h3>{group.title}</h3>
            <ul className="site-map-list">
              {group.items.map((item) => (
                <li key={item.label}>
                  <button
                    type="button"
                    className={`site-map-link ${item.comingSoon ? 'is-coming-later' : ''}`}
                    disabled={item.disabled || item.comingSoon}
                    onClick={() => handleClick(item)}
                  >
                    <span>{item.label}</span>
                    {item.comingSoon && <small>準備中</small>}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

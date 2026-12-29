import { PageHeader, SectionToc } from './PageHeader';
import { SALE, toSale } from '../lib/saleEntry';

interface LearnHubPageProps {
  onBackHome: () => void;
  onOpenProYoga: () => void;
  onOpenDrill: () => void;
  onOpenBoxBreathing: () => void;
  onOpenBreathingMeditation: () => void;
  onOpenAITeacher: () => void;
  onOpenSacredSites: () => void;
  onOpenBreathworkKnowledge: (knowledgeQuery: string) => void;
  onOpenYogaZukan: () => void;
  onOpenBreathingZukan: () => void;
}

const PRACTICE_KNOWLEDGE_LINKS: { id: string; label: string; knowledgeQuery: string }[] = [
  { id: 'box-breathing', label: 'Box Breathing', knowledgeQuery: 'ボックス呼吸' },
  { id: 'abdominal-breathing', label: '腹式呼吸', knowledgeQuery: '腹式呼吸' },
  { id: 'thoracic-breathing', label: '胸式呼吸', knowledgeQuery: '胸郭' },
  { id: 'complete-breathing', label: '完全なヨガ呼吸', knowledgeQuery: 'お腹＋肋骨呼吸' },
  { id: 'bhramari', label: 'ブラーマリー', knowledgeQuery: 'ブラーマリー' },
  { id: 'alternate-nostril', label: 'ナディー・ショーダナ', knowledgeQuery: 'ナディショーダナ' },
];

export function LearnHubPage({
  onBackHome,
  onOpenDrill,
  onOpenBoxBreathing,
  onOpenBreathingMeditation,
  onOpenAITeacher,
  onOpenSacredSites,
  onOpenBreathworkKnowledge,
  onOpenYogaZukan,
  onOpenBreathingZukan,
}: LearnHubPageProps) {
  return (
    <div className="page-shell learn-hub-page">
      <PageHeader
        eyebrow="学び・検定"
        title="学び・検定"
        subtitle="学ぶ・資格を取る・実践する。実践から理解へつなぐ学びの総合入口です。"
        onBackHome={onBackHome}
      />
      <SectionToc items={[
        { id: 'learn-knowledge', label: 'Yoga Knowledge' },
        ...(SALE.textbook ? [{ id: 'learn-breath', label: '呼吸を学ぶ' }] : []),
        { id: 'learn-cert', label: '資格・検定' },
        { id: 'learn-practice', label: '今日から実践' },
        { id: 'learn-sacred', label: 'ヨガの聖地と文化' },
      ]} />

      {/* A. Yoga Knowledge + 呼吸図鑑 */}
      <section id="learn-knowledge" className="panel learn-hub-section">
        <div className="section-inline-header">
          <h3>Yoga Knowledge</h3>
        </div>
        <div className="top-knowledge-grid">
          <button className="top-knowledge-card" onClick={onOpenYogaZukan}>
            <span className="top-knowledge-icon">📖</span>
            <strong>ヨガ図鑑</strong>
            <p>ヨガの哲学、人体、指導、アーサナ、呼吸、瞑想まで。体系的に理解するための知識ライブラリ。</p>
            <span className="top-knowledge-cta">ヨガ図鑑を見る →</span>
          </button>
          {!SALE.textbook && <button className="top-knowledge-card" onClick={onOpenBreathingZukan}>
            <span className="top-knowledge-icon">🫁</span>
            <strong>呼吸図鑑</strong>
            <p>呼吸マネージャー検定 第5版をベースにした呼吸の知識ライブラリ。基礎から安全まで、体系的に学べます。</p>
            <span className="top-knowledge-cta">呼吸図鑑を見る →</span>
          </button>}
        </div>
      </section>

      {/* 2026-12-29: 呼吸を学ぶ。新しい教科書を公開する設定のときだけ出す。 */}
      {SALE.textbook && (
        <section id="learn-breath" className="panel learn-hub-section">
          <div className="section-inline-header"><h3>呼吸を学ぶ</h3></div>
          <p>毎日、何気なく繰り返している呼吸。あなたは、自分の呼吸について、どれくらい知っていますか？</p>
          <p>呼吸と体、心、睡眠、集中、運動との関わりを、科学とヨガの両面から学びます。ヨガの経験がない方でも、楽しく学べます。</p>
          <div className="learn-breath-grid">
            <article className="learn-breath-card">
              <small>体系的に学ぶ</small>
              <h4>呼吸の科学</h4>
              <p>全日本ヨガ連盟 呼吸検定 公式教科書<br />全25教材・登録不要・無料公開</p>
              <a className="primary-button" href={toSale('textbook')}>無料で教科書を読む</a>
            </article>
            <article className="learn-breath-card">
              <small>調べる</small>
              <h4>呼吸図鑑</h4>
              <p>気になる言葉やテーマから、呼吸の知識を調べられます。無料会員登録で使えます。</p>
              <button type="button" className="secondary-button" onClick={onOpenBreathingZukan}>呼吸図鑑を開く</button>
            </article>
            {SALE.kentei && (
              <article className="learn-breath-card">
                <small>知識の認定を受ける</small>
                <h4>呼吸検定</h4>
                <p>教科書で学んだことを確かめるオンライン検定です。お試し10問は、登録なしで解けます。</p>
                <a className="secondary-button" href={toSale('kentei', { page: 'trial' })}>無料で10問に挑戦する</a>
                <a className="learn-breath-more" href={toSale('kentei')}>呼吸検定について詳しく見る</a>
              </article>
            )}
          </div>
        </section>
      )}

      {/* B. 資格・検定 */}
      <section id="learn-cert" className="panel learn-hub-section">
        <div className="section-inline-header">
          <h3>資格・検定</h3>
        </div>
        <div className="top-learning-flow">
          <span className="top-learning-step">実践</span>
          <span className="top-learning-arrow">→</span>
          <span className="top-learning-step">関連する解説</span>
          <span className="top-learning-arrow">→</span>
          <span className="top-learning-step">理解</span>
          <span className="top-learning-arrow">→</span>
          <span className="top-learning-step">対応検定</span>
        </div>
        <div className="top-learning-grid">
          <div className="top-learning-group">
            <h4>一般向け</h4>
            <a className="top-learning-item" href="https://yogaorg.jp/exam/index.html" target="_blank" rel="noopener noreferrer">ヨガ検定3級</a>
            <a className="top-learning-item" href="https://mem.yogaorg.jp/ent/e/Sw8T5uAYnpjxcEdm/" target="_blank" rel="noopener noreferrer">ヨガ検定3級 申込</a>
            {!SALE.textbook && <>
            <a className="top-learning-item" href="https://yogaorg.jp/breathing/" target="_blank" rel="noopener noreferrer">呼吸マネージャー検定 教科書</a>
            <a className="top-learning-item" href="https://breathing-manager-ce-rktk.bolt.host/" target="_blank" rel="noopener noreferrer">呼吸マネージャー検定 ビジュアル教科書・呼吸トレーナー</a>
            </>}
            {SALE.kentei && <a className="top-learning-item" href={toSale('kentei')}>呼吸検定</a>}
          </div>
          <div className="top-learning-group">
            <h4>深く学ぶ</h4>
            <span className="top-learning-item top-learning-item-disabled">ヨガ検定2級（準備中）</span>
          </div>
          <div className="top-learning-group">
            <h4>指導者向け</h4>
            <a className="top-learning-item" href="https://yogaorg.jp/exam/index.html#manager" target="_blank" rel="noopener noreferrer">ヨガマネージャー認定講座</a>
            <a className="top-learning-item" href="https://proyogakentei.com/" target="_blank" rel="noopener noreferrer">プロフェッショナルYoga検定</a>
            <a className="top-learning-item" href="https://proyogakentei.com/what/" target="_blank" rel="noopener noreferrer">プロフェッショナルYoga検定とは</a>
            <button className="top-learning-item" onClick={onOpenDrill}>ヨガAIドリル（検定対策）</button>
          </div>
        </div>
        <p className="learn-hub-note">
          プロフェッショナルYoga検定は、全日本ヨガ連盟の組織系統にあるヨガ検定協会が実施する認定です。
          試験の実施主体は独立していますが、この「学び・検定」から進めます。
        </p>
      </section>

      {/* C. 今日から実践 */}
      <section id="learn-practice" className="panel learn-hub-section">
        <div className="section-inline-header">
          <h3>今日から実践</h3>
        </div>
        <div className="top-daily-grid">
          <button className="top-daily-card" onClick={onOpenBoxBreathing}>
            <span className="top-daily-time">2分</span>
            <strong>呼吸（Box Breathing）</strong>
            <span>4秒吸う・止める・吐く・止める</span>
          </button>
          <button className="top-daily-card" onClick={onOpenBreathingMeditation}>
            <span className="top-daily-time">5分</span>
            <strong>呼吸＋瞑想</strong>
            <span>呼吸3分＋短い瞑想2分</span>
          </button>
          <button className="top-daily-card" onClick={onOpenAITeacher}>
            <span className="top-daily-time">AI</span>
            <strong>My AI Teacher</strong>
            <span>AI先生と呼吸・ヨガを学ぶ</span>
          </button>
        </div>
        <div className="section-inline-header" style={{ marginTop: 20 }}>
          <h4>実践から呼吸図鑑へ</h4>
        </div>
        <div className="breathwork-practice-links">
          {PRACTICE_KNOWLEDGE_LINKS.map((link) => (
            <button
              key={link.id}
              className="breathwork-practice-link-card"
              onClick={() => onOpenBreathworkKnowledge(link.knowledgeQuery)}
            >
              <strong>{link.label}</strong>
              <span>関連する解説を読む →</span>
            </button>
          ))}
        </div>
      </section>

      {/* D. ヨガの聖地と文化 */}
      <section id="learn-sacred" className="panel learn-hub-section">
        <div className="section-inline-header">
          <h3>ヨガの聖地と文化</h3>
        </div>
        <button className="top-daily-card" onClick={onOpenSacredSites}>
          <strong>ヨガの聖地と文化を見る</strong>
          <span>聖地や文化を知ることで、実践がより深くなります</span>
        </button>
      </section>
    </div>
  );
}

import { BREATHING_CERTS, BREATHING_LEARN, TEXTBOOK, type BreathingItem } from '../lib/breathingLineup';

interface BreathingLineupProps {
  onOpenZukan: () => void;
  onOpenAITeacher: () => void;
}

/** 学び・検定の「呼吸を学ぶ」。教科書・図鑑・体験・記録・練習・資格を、役割で分けて見せる。 */
export function BreathingLineup({ onOpenZukan, onOpenAITeacher }: BreathingLineupProps) {
  const body = (item: BreathingItem) => (
    <>
      <span className="breath-lineup-role">{item.role}</span>
      <strong>{item.name}</strong>
      <span className="breath-lineup-text">{item.text}</span>
    </>
  );
  const card = (item: BreathingItem) => {
    if (!item.ready) {
      return (
        <div key={item.id} className="breath-lineup-card is-soon">
          {body(item)}
          <span className="breath-lineup-soon">準備中</span>
        </div>
      );
    }
    if (item.id === 'textbook' || item.id === 'trainer') {
      return (
        <a key={item.id} className="breath-lineup-card" href={item.id === 'textbook' ? TEXTBOOK.url : TEXTBOOK.trainerUrl} target="_blank" rel="noopener noreferrer">
          {body(item)}
          <span className="breath-lineup-go">別の画面で開く →</span>
        </a>
      );
    }
    return (
      <button key={item.id} type="button" className="breath-lineup-card" onClick={item.id === 'zukan' ? onOpenZukan : onOpenAITeacher}>
        {body(item)}
        <span className="breath-lineup-go">開く →</span>
      </button>
    );
  };

  return (
    <section id="learn-breath" className="panel learn-hub-section" data-testid="breathing-lineup">
      <div className="section-inline-header"><h3>呼吸を学ぶ</h3></div>
      <p className="breath-lineup-book">
        <strong>{TEXTBOOK.title}</strong>
        <span lang="en">{TEXTBOOK.titleEn}</span>
        <span>{TEXTBOOK.subtitle}</span>
        <span>{TEXTBOOK.publisher}</span>
      </p>
      <h4 className="breath-lineup-heading">学ぶ・体験する</h4>
      <div className="breath-lineup-grid">{BREATHING_LEARN.map(card)}</div>
      <h4 className="breath-lineup-heading">呼吸の資格</h4>
      <div className="breath-lineup-grid">{BREATHING_CERTS.map(card)}</div>
      {TEXTBOOK.oldName && (
        <p className="learn-hub-note">
          教科書と呼吸トレーナーの画面では、前の名前「{TEXTBOOK.oldName}」で表示されることがあります。
        </p>
      )}
    </section>
  );
}

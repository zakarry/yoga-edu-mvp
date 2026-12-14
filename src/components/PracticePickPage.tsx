import { getActivePoses } from '../lib/poseCatalog';
import { getActiveBreathwork } from '../lib/breathworkCatalog';
import { unlockAudioContext } from '../lib/voiceGuide';
import { asanaMinutesLabel } from '../lib/todayPractice';

/** ホーム「アーサナだけ」「呼吸だけ」：自分で一つ選んで、そのまま始める。 */
export function PracticePickPage({ kind, onPickAsana, onPickBreath, onBackHome, onOpenSurya, onOpenMudra }: {
  kind: 'asana' | 'breath';
  onPickAsana: (id: string) => void;
  onPickBreath: (id: string) => void;
  onBackHome: () => void;
  onOpenSurya?: () => void;
  onOpenMudra?: () => void;
}) {
  const asanas = getActivePoses().filter((p) => p.type === 'asana');
  const breaths = getActiveBreathwork();
  return (
    <div className="page-shell practice-pick-shell" data-testid={`practice-pick-${kind}`}>
      <section className="panel practice-pick-head">
        <span className="top-today-kicker">{kind === 'asana' ? 'アーサナだけ' : '呼吸だけ'}</span>
        <h1 className="top-today-title">{kind === 'asana' ? 'やりたいアーサナを選んでください' : 'やりたい呼吸法を選んでください'}</h1>
        <p className="today-practice-note">{kind === 'asana' ? '押すと、音声の案内ですぐに始まります。' : '押すと、その呼吸法の画面が開きます。'}痛みや違和感があるときは無理をしないでください。</p>
        {kind === 'asana' && onOpenSurya && (
          <button type="button" className="secondary-button" data-testid="practice-pick-surya" onClick={onOpenSurya}>太陽礼拝（AYUSH省公認の12の動き）を見る →</button>
        )}
        {kind === 'breath' && onOpenMudra && (
          <button type="button" className="secondary-button" data-testid="practice-pick-mudra-breath" onClick={onOpenMudra}>呼吸と一緒に使うムドラを見る</button>
        )}
        {kind === 'asana' && onOpenMudra && (
          <button type="button" className="secondary-button" data-testid="practice-pick-mudra" onClick={onOpenMudra}>座ったままできる手のムドラ（22種）を見る →</button>
        )}
      </section>
      <ul className="practice-pick-list">
        {kind === 'asana'
          ? asanas.map((p) => (
            <li key={p.id}>
              <button type="button" className="practice-pick-card" onClick={() => { unlockAudioContext(); onPickAsana(p.id); }}>
                {p.image && <img src={p.image} alt="" loading="lazy" />}
                <span className="practice-pick-name">{p.nameJa}</span>
                <span className="practice-pick-min">{asanaMinutesLabel(p.id)}</span>
              </button>
            </li>
          ))
          : breaths.map((b) => (
            <li key={b.id}>
              <button type="button" className="practice-pick-card practice-pick-card--text" onClick={() => { unlockAudioContext(); onPickBreath(b.id); }}>
                <span className="practice-pick-name">{b.nameJa}</span>
                <span className="practice-pick-min">約{b.defaultDurationMin}分</span>
              </button>
            </li>
          ))}
      </ul>
      <button type="button" className="text-link-button today-practice-back" onClick={onBackHome}>ホームに戻る</button>
    </div>
  );
}

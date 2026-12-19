/**
 * 実践のあとの一言。「今日のはどうでしたか？」
 *
 * 2026-12-19: AI先生から入ったときだけ聞いていて、ホームの呼吸ガイドから
 * 入ったときは聞く場所が無かった。同じ実践なのに入口で記録の中身が変わる。
 * 記録はもう保存されているので、ここは答えがあったときだけ書き足す。
 * 答えなくても記録は残る。
 *
 * 2026-12-19 追記: 太陽礼拝・瞑想・今日の実践（電車yoga）にも置いた。
 * 押し間違えたときに戻せるよう、同じものをもう一度押すと取り消せる
 * （AI先生側と同じ動き）。
 * 今日の実践は中に実践が5つ入るので、最後に一度だけ聞き、その回に
 * 残った記録すべてに同じ答えを書く。
 */
import { useState } from 'react';
import { setPracticeLogFit, type PracticeFit } from '../services/practiceLogService';

const OPTIONS: ReadonlyArray<readonly [PracticeFit, string]> = [
  ['just_right', 'ちょうどよかった'],
  ['too_hard', '少しきつかった'],
  ['too_easy', '物足りなかった'],
];

export function PracticeFitAsk({ logId, logIds, label }: { logId?: string | null; logIds?: ReadonlyArray<string>; label?: string }) {
  const [picked, setPicked] = useState<PracticeFit | null>(null);
  const [failed, setFailed] = useState(false);

  const targets = logIds && logIds.length > 0 ? logIds : logId ? [logId] : [];
  // 記録がクラウドに残っていないときは聞かない。書き足す先が無い。
  if (targets.length === 0) return null;

  const apply = (next: PracticeFit | null) => {
    setPicked(next);
    setFailed(false);
    void Promise.all(targets.map((id) => setPracticeLogFit(id, next))).then((results) => {
      if (results.some((r) => r.error)) setFailed(true);
    });
  };

  return (
    <div className="practice-fit-ask">
      <span className="practice-fit-label">{label ?? '今日のはどうでしたか？（任意）'}</span>
      <div className="practice-fit-options">
        {OPTIONS.map(([value, text]) => (
          <button
            key={value}
            type="button"
            className={`select-chip practice-fit-chip ${picked === value ? 'is-selected' : ''}`}
            aria-pressed={picked === value}
            onClick={() => apply(picked === value ? null : value)}
          >
            {text}
          </button>
        ))}
      </div>
      {picked && !failed && <p className="practice-fit-thanks">ありがとうございます。記録しました。</p>}
      {failed && <p className="practice-fit-thanks">うまく記録できませんでした。実践の記録そのものは残っています。</p>}
    </div>
  );
}

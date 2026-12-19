/**
 * 実践のあとの一言。「今日のはどうでしたか？」
 *
 * 2026-12-19: AI先生から入ったときだけ聞いていて、ホームの呼吸ガイドから
 * 入ったときは聞く場所が無かった。同じ実践なのに入口で記録の中身が変わる。
 * 記録はもう保存されているので、ここは答えがあったときだけ書き足す。
 * 答えなくても記録は残る。
 */
import { useState } from 'react';
import { setPracticeLogFit, type PracticeFit } from '../services/practiceLogService';

const OPTIONS: ReadonlyArray<readonly [PracticeFit, string]> = [
  ['just_right', 'ちょうどよかった'],
  ['too_hard', '少しきつかった'],
  ['too_easy', '物足りなかった'],
];

export function PracticeFitAsk({ logId }: { logId: string | null }) {
  const [picked, setPicked] = useState<PracticeFit | null>(null);
  const [failed, setFailed] = useState(false);

  // 記録がクラウドに残っていないときは聞かない。書き足す先が無い。
  if (!logId) return null;

  return (
    <div className="practice-fit-ask">
      <span className="practice-fit-label">今日のはどうでしたか？（任意）</span>
      <div className="practice-fit-options">
        {OPTIONS.map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={`select-chip practice-fit-chip ${picked === value ? 'is-selected' : ''}`}
            aria-pressed={picked === value}
            onClick={() => {
              setPicked(value);
              setFailed(false);
              void setPracticeLogFit(logId, value).then(({ error }) => {
                if (error) setFailed(true);
              });
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {picked && !failed && <p className="practice-fit-thanks">ありがとうございます。記録しました。</p>}
      {failed && <p className="practice-fit-thanks">うまく記録できませんでした。実践の記録そのものは残っています。</p>}
    </div>
  );
}

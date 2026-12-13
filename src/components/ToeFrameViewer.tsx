import { useEffect, useState } from 'react';
import type { ToeFrame } from '../data/toeYoga';

/** 文字を含まない工程図を1枚ずつ大きく出し、見出しと説明は画面側の文字として添える。 */
export function ToeFrameViewer({ frames, practiceId }: { frames: ToeFrame[]; practiceId: string }) {
  const [index, setIndex] = useState(0);
  useEffect(() => { setIndex(0); }, [practiceId]);
  if (frames.length === 0) return null;
  const frame = frames[Math.min(index, frames.length - 1)];
  return (
    <div className="toe-frame" data-testid="toe-frame">
      <img className="toe-frame-image" src={frame.image} alt={frame.alt} width={1000} height={800} />
      <div className="toe-frame-body">
        {frames.length > 1 && (
          <div className="toe-frame-nav">
            <button type="button" className="ghost-button" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0}>前へ</button>
            <span className="toe-frame-count" data-testid="toe-frame-count">{frame.no}／{frames.length}</span>
            <button type="button" className="ghost-button" onClick={() => setIndex((i) => Math.min(frames.length - 1, i + 1))} disabled={index === frames.length - 1}>次へ</button>
          </div>
        )}
        <strong className="toe-frame-heading">{frame.heading}</strong>
        <p className="toe-frame-text">{frame.description}</p>
        <p className="toe-frame-view">{frame.viewNote}</p>
        {frame.colorLegend.length > 0 && (
          <ul className="toe-frame-legend">
            {frame.colorLegend.map((item) => {
              const [color, label] = item.split('：');
              return <li key={item}><span className="toe-frame-swatch" style={{ background: color }} aria-hidden="true" />{label ?? item}</li>;
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

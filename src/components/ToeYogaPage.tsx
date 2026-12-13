import { useEffect, useRef, useState } from 'react';
import { TOE_COMMON, TOE_COURSES, TOE_PRACTICES, getToePractice, getToeSource, toeCourseTotalSec } from '../data/toeYoga';
import { ToeCourseRunner } from './ToeCourseRunner';

function minutesLabel(sec: number) {
  return sec % 60 === 0 ? `約${sec / 60}分` : `約${sec}秒`;
}

function SourceIds({ ids }: { ids: string[] }) {
  return (
    <span className="mudra-ref">
      出典：
      {ids.map((id, i) => {
        const src = getToeSource(id);
        return <span key={id}>{i > 0 && '・'}{src ? <a href={src.url} target="_blank" rel="noopener noreferrer">{id}</a> : id}</span>;
      })}
    </span>
  );
}

export function ToeYogaPage({ onBackHome, onOpenTrainYoga }: { onBackHome: () => void; onOpenTrainYoga: () => void }) {
  const [practiceId, setPracticeId] = useState<string | null>(null);
  const [running, setRunning] = useState<string | null>(null);
  const [finished, setFinished] = useState<string | null>(null);
  const detailRef = useRef<HTMLElement | null>(null);
  const practice = getToePractice(practiceId);

  useEffect(() => {
    if (!practiceId) return;
    const t = setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    return () => clearTimeout(t);
  }, [practiceId]);

  return (
    <div className="page-shell mudra-page" data-testid="toe-yoga-page">
      <section className="hero-panel compact-hero">
        <div>
          <button className="ghost-button" onClick={onBackHome}>TOPへ戻る</button>
          <span className="eyebrow">足指yoga</span>
          <h2>足指yoga　3つのコースと6つの動き</h2>
          <p>足の指を小さく動かし、足裏の感覚を確かめる練習です。椅子に座ったまま行えます。</p>
        </div>
      </section>

      <section className="panel mudra-reading">
        <h3>はじめに読んでください</h3>
        <ul>
          <li>{TOE_COMMON['共通の注意 1']}</li>
          <li>{TOE_COMMON['共通の注意 2']}</li>
          <li>{TOE_COMMON['共通の注意 3']}</li>
          <li>{TOE_COMMON['根拠の範囲']}</li>
        </ul>
      </section>

      {TOE_COURSES.map((course) => (
        <section className="panel toe-course" key={course.id} data-testid={`toe-course-${course.id}`}>
          <span className="eyebrow">{course.subtitle}</span>
          <h3>{course.title}</h3>
          <p className="mudra-lead">{course.purpose}</p>
          {running === course.id ? (
            <>
              <ToeCourseRunner course={course} testId={`toe-runner-${course.id}`} onComplete={() => { setRunning(null); setFinished(course.id); }} />
              <button type="button" className="ghost-button" onClick={() => setRunning(null)}>やめる</button>
            </>
          ) : (
            <>
              {finished === course.id && <p className="toe-course-closing" data-testid="toe-course-closing">{course.closing}</p>}
              <ol className="toe-course-parts">
                {course.parts.map((p) => <li key={p.title}><strong>{p.title}</strong>（{p.sec}秒）　{p.how}</li>)}
              </ol>
              <p className="mudra-about">{course.environment}</p>
              <ul className="toe-course-cautions">{course.cautions.map((c) => <li key={c}>{c}</li>)}</ul>
              <p className="mudra-about">{course.basis}</p>
              <div className="mudra-btn-row">
                <button type="button" className="primary-button" onClick={() => { setFinished(null); setRunning(course.id); }}>始める（{minutesLabel(toeCourseTotalSec(course))}・音声なし）</button>
                {course.id === 'train' && <button type="button" className="secondary-button" onClick={onOpenTrainYoga}>電車yogaで呼吸・瞑想まで続ける</button>}
              </div>
            </>
          )}
        </section>
      ))}

      <section className="panel">
        <h3>6つの動きを見る</h3>
        <div className="mudra-grid">
          {TOE_PRACTICES.map((p) => (
            <button key={p.id} type="button" className={`mudra-card ${p.id === practiceId ? 'is-active' : ''}`} aria-pressed={p.id === practiceId} data-testid={`toe-card-${p.id}`} onClick={() => setPracticeId(p.id)}>
              <img className="toe-card-image" src={p.image} alt="" loading="lazy" width={1200} height={700} />
              <span className="mudra-card-no">{String(p.no).padStart(2, '0')}</span>
              <strong>{p.nameJa}</strong>
              <span className="mudra-card-en" lang="en">{p.nameEn}</span>
            </button>
          ))}
        </div>
      </section>

      {practice && (
        <section className="panel mudra-detail" ref={detailRef} data-testid="toe-detail">
          <span className="eyebrow">{practice.category}</span>
          <h3>{practice.nameJa}</h3>
          <p className="mudra-en" lang="en">{practice.nameEn}</p>
          <img className="mudra-figure toe-figure" src={practice.image} alt={`${practice.nameJa}の図`} width={1200} height={700} />
          <p className="mudra-lead">{practice.publicDescription}</p>
          <div className="mudra-block">
            <h4>開始姿勢と手順</h4>
            <p className="toe-steps">{practice.steps}</p>
          </div>
          <div className="mudra-block mudra-tradition">
            <h4>資料に記載された効用</h4>
            <p>{practice.benefit}<span className="mudra-tag">{practice.benefitNature}</span><SourceIds ids={practice.benefitSourceIds} /></p>
            <p className="mudra-research"><strong>研究の位置づけ</strong>　{practice.research}</p>
          </div>
          <div className="mudra-block mudra-caution">
            <h4>注意点</h4>
            <ul>{practice.cautions.map((c) => <li key={c}>{c}</li>)}</ul>
          </div>
          <div className="mudra-block">
            <h4>原典の回数や時間</h4>
            <p>{practice.dose}</p>
          </div>
          <div className="mudra-block">
            <h4>初めて行う場合の導入案</h4>
            <p>{practice.intro}</p>
          </div>
          <div className="mudra-block">
            <h4>この項目の出典</h4>
            <ul className="mudra-sources">
              {practice.sourceIds.map((id) => {
                const src = getToeSource(id);
                return src ? <li key={id}>{id}　<a href={src.url} target="_blank" rel="noopener noreferrer">{src.title}</a>（{src.publisher}）</li> : null;
              })}
            </ul>
          </div>
        </section>
      )}

      <section className="panel">
        <h3>このページについて</h3>
        <p className="mudra-about">{TOE_COMMON['教材の位置づけ']}</p>
        <p className="mudra-about">図はYoga AI用に描いた模式図です。手順を理解するためのもので、実測した形や変化量、効果を示す図ではありません。</p>
      </section>
    </div>
  );
}

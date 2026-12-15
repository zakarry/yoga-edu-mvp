import { useEffect, useRef, useState } from 'react';
import { getCatalogEntry } from '../lib/poseCatalog';
import {
  SPORTS_BREATH_LINKS,
  SPORTS_YOGA_INTRO,
  SPORTS_YOGA_PAGES,
  SPORTS_YOGA_SOURCES,
  getSportsYogaPage,
  type SportsPracticeLink,
} from '../data/sportsYoga';

interface SportsYogaPageProps {
  initialSportId?: string | null;
  onBackHome: () => void;
  onOpenSurya: () => void;
  onOpenBreath: (practiceId: string) => void;
  onOpenMeditation: (practiceId: string) => void;
  onOpenTeacher: () => void;
}

export function SportsYogaPage({ initialSportId, onBackHome, onOpenSurya, onOpenBreath, onOpenMeditation, onOpenTeacher }: SportsYogaPageProps) {
  const [sportId, setSportId] = useState<string | null>(getSportsYogaPage(initialSportId)?.id ?? null);
  const detailRef = useRef<HTMLElement | null>(null);
  const sport = getSportsYogaPage(sportId);

  useEffect(() => {
    if (!sportId) return;
    const t = setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    return () => clearTimeout(t);
  }, [sportId]);

  const breathButton = (link: SportsPracticeLink) => (
    <button className="ghost-button sports-yoga-practice-btn" onClick={() => onOpenBreath(link.practiceId)}>{link.label} →</button>
  );

  return (
    <div className="page-shell sports-yoga">
      <section className="hero-panel compact-hero">
        <div>
          <button className="ghost-button" onClick={onBackHome}>TOPへ戻る</button>
          <span className="eyebrow">スポーツヨガ・発声ヨガ</span>
          <h2>スポーツ・武道・歌う人のためのヨガ</h2>
          <p>{SPORTS_YOGA_INTRO.lead}</p>
        </div>
      </section>

      <section className="panel">
        <h3>目的を選ぶ</h3>
        <div className="sports-yoga-chips">
          {SPORTS_YOGA_PAGES.map((p) => (
            <button
              key={p.id}
              className={`sports-yoga-chip ${p.id === sportId ? 'is-active' : ''}`}
              aria-pressed={p.id === sportId}
              onClick={() => setSportId(p.id)}
            >
              {p.name}
            </button>
          ))}
        </div>
        <ol className="sports-yoga-flow" aria-label="練習の順番">
          <li>微細な運動</li>
          <li>太陽礼拝・アーサナ</li>
          <li>完全呼吸</li>
          <li>クンバカ</li>
          <li>瞑想</li>
        </ol>
      </section>

      {sport && (
        <section className="panel sports-yoga-detail" ref={detailRef} aria-labelledby="sports-yoga-title">
          <h3 id="sports-yoga-title" tabIndex={-1}>{sport.name}のためのヨガ</h3>

          <div className="sports-yoga-block">
            <h4>ねらい</h4>
            {sport.aim.map((t) => <p key={t}>{t}</p>)}
            {sport.aimSteps && (
              <ol className="sports-yoga-steps">
                {sport.aimSteps.map((t) => <li key={t}>{t}</li>)}
              </ol>
            )}
            {sport.aimAfterSteps && <p>{sport.aimAfterSteps}</p>}
          </div>

          <div className="sports-yoga-block">
            <h4><span className="sports-yoga-num">1</span>微細な運動（スークシュマ・ヴィヤーヤーマ）</h4>
            <p>{sport.sukshma}</p>
          </div>

          <div className="sports-yoga-block">
            <h4><span className="sports-yoga-num">2</span>アーサナ</h4>
            <p>太陽礼拝で全身を目覚めさせてから、次の3つ。</p>
            <button className="ghost-button sports-yoga-practice-btn" onClick={onOpenSurya}>太陽礼拝（AYUSH省公認・12の動き）を見る →</button>
            <div className="sports-yoga-poses">
              {sport.poses.map((p, i) => {
                const pose = getCatalogEntry(p.poseId);
                return (
                  <article key={p.poseId} className="sports-yoga-pose">
                    {pose?.image && <img src={pose.image} alt={pose.nameJa} loading="lazy" />}
                    <div>
                      <strong>{i + 1}. {pose?.nameJa ?? p.poseId}</strong>
                      {pose?.nameSanskrit && <span className="sports-yoga-sanskrit">{pose.nameSanskrit}</span>}
                      <p>{p.cue}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          <div className="sports-yoga-block">
            <h4><span className="sports-yoga-num">3</span>完全呼吸</h4>
            <p>{sport.completeBreath}</p>
            {breathButton(SPORTS_BREATH_LINKS.complete)}
          </div>

          <div className="sports-yoga-block">
            <h4><span className="sports-yoga-num">4</span>クンバカ（保息）</h4>
            <p>{sport.kumbhaka}保つ間は、体の芯（バンダ）を軽く意識します。</p>
            <div className="sports-yoga-btn-row">
              {breathButton(SPORTS_BREATH_LINKS.box)}
              {breathButton(SPORTS_BREATH_LINKS.kumbhaka)}
            </div>
          </div>

          <div className="sports-yoga-block">
            <h4><span className="sports-yoga-num">5</span>瞑想 — 集める → 溶かす</h4>
            <p>{sport.meditation}</p>
            <button className="ghost-button sports-yoga-practice-btn" onClick={() => onOpenMeditation(sport.meditationLink.practiceId)}>{sport.meditationLink.label} →</button>
          </div>

          {sport.finishing && (
            <div className="sports-yoga-block">
              <h4>仕上げの呼吸</h4>
              <p>{sport.finishing.text}</p>
              {breathButton(sport.finishing.link)}
            </div>
          )}

          {sport.voice && (
            <aside className="sports-yoga-voice">
              <strong>{sport.voice.title}</strong>
              <p>{sport.voice.text}</p>
              <a href={sport.voice.sourceHref} target="_blank" rel="noopener noreferrer">出典：{sport.voice.sourceLabel}</a>
            </aside>
          )}

          {sport.field && (
            <aside className="sports-yoga-voice sports-yoga-field">
              <strong>{sport.field.title}</strong>
              <p>{sport.field.text}</p>
              {sport.field.sources.map((src) => (
                <a key={src.href} href={src.href} target="_blank" rel="noopener noreferrer">出典：{src.label}</a>
              ))}
            </aside>
          )}
          {sport.note && <p className="sports-yoga-note"><strong>このページの注意</strong>　{sport.note}</p>}

          <div className="sports-yoga-safety">
            <strong>クンバカ（保息）の安全</strong>
            <ul>{SPORTS_YOGA_INTRO.kumbhakaSafety.map((t) => <li key={t}>{t}</li>)}</ul>
          </div>

          <div className="sports-yoga-btn-row">
            <button className="primary-button" onClick={onOpenTeacher}>AI先生に相談する</button>
          </div>
        </section>
      )}

      <section className="panel">
        <h3>考え方（全ページ共通）</h3>
        {SPORTS_YOGA_INTRO.principles.map((p) => (
          <div key={p.title} className="sports-yoga-block">
            <h4>{p.title}</h4>
            <p>{p.body}</p>
          </div>
        ))}
        <blockquote className="sports-yoga-quote">{SPORTS_YOGA_INTRO.breathingNote}</blockquote>
        <p className="sports-yoga-disclaimer">ここで紹介する練習は、競技の記録や結果、けがや病気の改善を約束するものではありません。体調に不安があるときは、医師に相談してください。</p>
        <p className="sports-yoga-sources">
          出典：{SPORTS_YOGA_SOURCES.map((s, i) => (
            <span key={s.href}>{i > 0 && ' ／ '}<a href={s.href} target="_blank" rel="noopener noreferrer">{s.label}</a></span>
          ))}
        </p>
      </section>
    </div>
  );
}

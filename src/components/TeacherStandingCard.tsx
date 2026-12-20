import { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth';
import { getProYogaStatus, type ProYogaCertification } from '../services/proYogaService';
import { getTeacherDiagnosisHistory, type DiagnosisRecord } from '../services/diagnosisService';
import { fetchMyListings, type MyListing } from '../services/directoryService';

/**
 * 2026-12-20: 先生としての現在地を一枚にまとめる。
 *
 * 診断・検定・掲載は、それぞれ別のカードに出ていた。先生から見ると
 * 「自分が今どこにいて、次に何をすればいいか」が一目で分からない。
 * 詳しい内容は下の各カードに残し、ここは要約と次の一歩だけを出す。
 */

const PRO_STEPS: { key: ProYogaCertification['status']; label: string }[] = [
  { key: 'not_started', label: '未開始' },
  { key: 'learning', label: '学習中' },
  { key: 'applied', label: '受験申込' },
  { key: 'passed', label: '合格' },
  { key: 'certified', label: '認定' },
];

const SCORE_LABELS: Record<string, string> = {
  teaching: '指導力',
  reliability: '信頼性',
  system: '体系化力',
  activity: '集客・活動力',
  international: '国際対応力',
};

interface Props {
  onStartTeacherDiagnosis: () => void;
  onOpenProYoga: () => void;
  onRegisterListing: () => void;
}

export function TeacherStandingCard({ onStartTeacherDiagnosis, onOpenProYoga, onRegisterListing }: Props) {
  const auth = useAuth();
  const [proYoga, setProYoga] = useState<ProYogaCertification | null>(null);
  const [latest, setLatest] = useState<DiagnosisRecord | null>(null);
  const [listings, setListings] = useState<MyListing[]>([]);
  const [loading, setLoading] = useState(true);

  const userId = auth.user?.id ?? null;

  useEffect(() => {
    let alive = true;
    if (!userId) { setLoading(false); return; }
    setLoading(true);
    Promise.all([
      getProYogaStatus(userId),
      getTeacherDiagnosisHistory(userId),
      fetchMyListings(userId),
    ]).then(([pro, diag, mine]) => {
      if (!alive) return;
      setProYoga(pro.data);
      setLatest(diag.data?.[0] ?? null);
      setListings(mine.items);
      setLoading(false);
    });
    return () => { alive = false; };
  }, [userId]);

  if (!userId) return null;
  if (loading) return <section className="karte-card"><h3>先生としての現在地</h3><p>読み込んでいます…</p></section>;

  /*
    2026-12-20: 役割の欄（role）だけで判定すると、掲載を登録した人にも出なかった。
    role は登録のときの値のまま誰も更新しないので、先生として活動していても
    'student' のことがある。実際にやったこと（掲載・先生診断・検定）があれば出す。
  */
  const actsAsTeacher = auth.profile?.role !== 'student'
    || listings.length > 0 || latest !== null || proYoga !== null;
  if (!actsAsTeacher) return null;

  const published = listings.filter((l) => l.isPublished);
  const waiting = listings.filter((l) => !l.isPublished);
  const stepIndex = PRO_STEPS.findIndex((s) => s.key === (proYoga?.status ?? 'not_started'));
  const scores = (latest?.score_json ?? {}) as Record<string, unknown>;
  const scoreKeys = Object.keys(SCORE_LABELS).filter((k) => typeof scores[k] === 'number');

  // 次の一歩は一つだけ。足りていないものを上から順に。
  const nextStep = listings.length === 0
    ? { text: 'まず掲載を登録すると、生徒から見つけてもらえます。', label: '掲載を登録する', run: onRegisterListing }
    : !latest
      ? { text: '先生AI診断を受けると、5つの軸で今の強みが分かります。', label: '先生AI診断を受ける', run: onStartTeacherDiagnosis }
      : (proYoga?.status ?? 'not_started') === 'not_started'
        ? { text: 'プロフェッショナルYoga検定の学習を始められます。', label: 'Pro Yogaの学習を始める', run: onOpenProYoga }
        : (proYoga?.status === 'learning' || proYoga?.status === 'applied')
          ? { text: '検定の学習を続けましょう。', label: 'Pro Yogaの学習を続ける', run: onOpenProYoga }
          : null;

  return (
    <section className="karte-card teacher-standing" data-testid="teacher-standing">
      <h3>先生としての現在地</h3>

      <dl className="teacher-standing-grid">
        <div>
          <dt>掲載</dt>
          <dd data-testid="standing-listing">
            {published.length > 0 ? `公開中 ${published.length}件` : waiting.length > 0 ? `確認待ち ${waiting.length}件` : '未登録'}
          </dd>
        </div>
        <div>
          <dt>プロYoga検定</dt>
          <dd data-testid="standing-pro">{PRO_STEPS[stepIndex < 0 ? 0 : stepIndex].label}</dd>
        </div>
        <div>
          <dt>先生AI診断</dt>
          <dd data-testid="standing-diagnosis">{latest ? (latest.result_type ?? '受診済み') : '未受診'}</dd>
        </div>
      </dl>

      {/* 検定の段階。今どこかを一列で見せる。 */}
      <ol className="teacher-standing-steps" aria-label="プロYoga検定の進み方">
        {PRO_STEPS.map((step, i) => (
          <li key={step.key} className={i <= stepIndex ? 'done' : ''} aria-current={i === stepIndex ? 'step' : undefined}>
            {step.label}
          </li>
        ))}
      </ol>

      {scoreKeys.length > 0 && (
        <div className="teacher-standing-scores">
          {scoreKeys.map((k) => (
            <span key={k}><small>{SCORE_LABELS[k]}</small><strong>{scores[k] as number}</strong></span>
          ))}
        </div>
      )}

      {nextStep && (
        <div className="teacher-standing-next">
          <p>{nextStep.text}</p>
          <button type="button" className="secondary-button" onClick={nextStep.run}>{nextStep.label}</button>
        </div>
      )}

      <p className="today-practice-note">
        検定の取得状況は、掲載では「ご本人の申告」として扱われます。くわしくは下の各欄をご覧ください。
      </p>
    </section>
  );
}

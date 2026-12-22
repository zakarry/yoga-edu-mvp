import { useDirectoryDemo } from '../lib/DirectoryDemoContext';
import { visibleDirectoryItems } from '../lib/directoryVisibility';
import { useEffect, useState, type ReactNode } from 'react';
import type { SearchItem, StudentDiagnosisInput } from '../data';
import type { DiagnosisResult } from './ResultPage';
import { CardList } from './CardList';
import { ROW_LABEL_JA } from '../lib/practiceActivity';
import { buildPracticeTrendLine } from '../lib/karteTrend';
import { useAuth } from '../lib/auth';
import { isSupabaseConfigured } from '../lib/supabase';
import { ProfileSection, PrivacySection } from './ProfilePrivacy';
import { usePracticeActivity } from '../lib/usePracticeActivity';
import { loadWeeklyGoal, saveWeeklyGoal, weeklyGoalText, weeklyGoalLabel, WEEKLY_GOAL_CHOICES, type ActivityRow } from '../lib/practiceActivity';
import { recordPractice, type RecordedType } from '../lib/practiceRecord';
import { getMemory } from '../services/aiTeacherMemoryService';
import { hasConsentDecision, recordConsentEvent } from '../lib/consentService';
import { getCatalogEntryByName } from '../lib/poseCatalog';

export type WellnessScores = {
  flexibility: number;
  strengthStability: number;
  postureBalance: number;
  stressManagement: number;
  breathFocus: number;
  yogaUnderstanding: number;
  yogaActivity: number;
  lifestyle: number;
};

export interface DiagnosisHistoryRecord {
  id: string;
  createdAt: string;
  input: StudentDiagnosisInput;
  scores: WellnessScores;
  result: DiagnosisResult;
}

/** 「設定とデータ」の中にある目印。ここを指して来たときは、その画面を開く。 */
const SETTINGS_SECTIONS = ['settings', 'records', 'yoga-memory', 'practice-history', 'withdraw', 'my-listings', 'teaching-journey'];

interface MyPageProps {
  /** メニューなどから、カルテのどこを開くか。カルテ内の目印。 */
  initialSection?: string | null;
  history: DiagnosisHistoryRecord[];
  onRestart: () => void;
  onDetail: (item: SearchItem) => void;
  onBackHome: () => void;
  cloudDiagnosisSection?: ReactNode;
  cloudPracticeSection?: ReactNode;
  teachingJourneySection?: ReactNode;
  myTeacherSection?: ReactNode;
  /** 2026-12-20: 自分が登録した掲載と、その編集への入口。 */
  myListingsSection?: ReactNode;
  /** 2026-12-20: 先生としての現在地（診断・検定・掲載の要約）。 */
  teacherStandingSection?: ReactNode;
  /** 2026-12-20: 退会の入口。ログイン中だけ渡す。 */
  onWithdraw?: () => void;
  aiTeacherMemorySection?: ReactNode;
  /** 今日の実践（ホームと同じもの）を開く。 */
  onOpenTodayPractice?: () => void;
  /** 「私の定番」から、そのアーサナを始める。 */
  onStartAsana?: (poseId: string) => void;
}

const scoreDefinitions: Array<{
  key: keyof WellnessScores;
  label: string;
  description: string;
}> = [
  { key: 'flexibility', label: '柔軟性', description: '体の伸びやすさや、動きの広がりの目安です。' },
  { key: 'strengthStability', label: '筋力・安定', description: '支える力と、ぐらつきにくさの目安です。' },
  { key: 'postureBalance', label: '姿勢・バランス', description: '姿勢を保ちやすいか、体の軸を感じやすいかを見ています。' },
  { key: 'stressManagement', label: 'ストレスマネジメント', description: '気分の切り替えや、落ち着きを取り戻しやすい感覚の目安です。' },
  { key: 'breathFocus', label: '呼吸・集中', description: '呼吸に意識を向けやすいか、集中しやすいかを表します。' },
  { key: 'yogaUnderstanding', label: '考え方の理解', description: '無理をしない、整える、続けるといったヨガの基本的な考え方の理解度の目安です。' },
  { key: 'yogaActivity', label: '日常の中での実践', description: 'レッスン以外でも、日常や人との関わりの中で無理なく取り入れられているかの目安です。' },
  { key: 'lifestyle', label: 'ライフスタイル', description: '睡眠・運動・生活リズムと、今の取り組みのなじみやすさを見ています。' },
];

const simplifiedScoreGroups: Array<{
  key: string;
  label: string;
  summary: string;
  detailKeys: Array<keyof WellnessScores>;
}> = [
  {
    key: 'body',
    label: '身体',
    summary: '体の動かしやすさと安定感',
    detailKeys: ['flexibility', 'strengthStability', 'postureBalance'],
  },
  {
    key: 'mind',
    label: '心',
    summary: '気分の整え方と毎日のリズム',
    detailKeys: ['stressManagement', 'lifestyle'],
  },
  {
    key: 'breath',
    label: '呼吸',
    summary: '呼吸の深さと集中しやすさ',
    detailKeys: ['breathFocus'],
  },
  {
    key: 'understanding',
    label: '理解',
    summary: '自分に合う続け方の理解',
    detailKeys: ['yogaUnderstanding'],
  },
  {
    key: 'practice',
    label: '実践',
    summary: '日常の中での取り入れやすさ',
    detailKeys: ['yogaActivity'],
  },
];

function formatDate(dateText: string) {
  const date = new Date(dateText);
  if (Number.isNaN(date.getTime())) return '保存済み';
  return date.toLocaleString('ja-JP', {
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDelta(value: number) {
  if (value > 0) return `+${value}`;
  if (value < 0) return `${value}`;
  return '±0';
}

function deltaTone(value: number) {
  if (value > 0) return 'up';
  if (value < 0) return 'down';
  return 'flat';
}

function averageScore(scores: WellnessScores, keys: Array<keyof WellnessScores>) {
  const total = keys.reduce((sum, key) => sum + scores[key], 0);
  return Math.round(total / keys.length);
}

function buildChangeComment(latest: DiagnosisHistoryRecord, previous?: DiagnosisHistoryRecord) {
  if (!previous) {
    return '初回の記録です。身体だけでなく、心や呼吸、日常での続けやすさも含めて見返せるように記録しています。';
  }

  const deltas = scoreDefinitions.map(({ key, label }) => ({
    key,
    label,
    value: latest.scores[key] - previous.scores[key],
  }));

  const strongestUp = [...deltas].sort((a, b) => b.value - a.value)[0];
  const strongestDown = [...deltas].sort((a, b) => a.value - b.value)[0];
  const largestMove = [...deltas].sort((a, b) => Math.abs(b.value) - Math.abs(a.value))[0];

  if (!largestMove || Math.abs(largestMove.value) < 5) {
    return '前回と近い傾向です。ヨガを運動だけでなく、気分や生活リズムも含めて今のペースで続けていくのがおすすめです。';
  }

  if (strongestUp && strongestUp.value >= 5 && strongestDown && strongestDown.value <= -5) {
    return `${strongestUp.label}は前回より伸びています。一方で今回は${strongestDown.label}をやさしく整えたい傾向も見えるため、無理なく全体のバランスを見ながら続けると良さそうです。`;
  }

  if (strongestUp && strongestUp.value >= 5) {
    return `前回より${strongestUp.label}が高めです。今の自分に合う取り入れ方が見つかり始めているサインとして、その流れを続けながら比べてみましょう。`;
  }

  if (strongestDown && strongestDown.value <= -5) {
    return `今回は${strongestDown.label}をやさしく整えたい流れです。頑張りすぎず、呼吸や生活リズムを見直しながら無理のない形で続けるのがおすすめです。`;
  }

  return '少しずつ変化が見えています。数字は目安として受け取りながら、その時の体調や気分、毎日の過ごし方に合わせて使ってみてください。';
}

/** For members who registered before records were saved by default: ask once, here, where the records are shown.
 * Never changes a setting by itself — the member taps. A member who already answered (either way) is not asked again. */
function SaveToAccountOffer({ onChanged }: { onChanged: () => void }) {
  const auth = useAuth();
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const off = !!auth.user && !auth.privacy?.save_practice_history;
  useEffect(() => {
    let alive = true;
    if (!off || !auth.user) { setShow(false); return; }
    void hasConsentDecision(auth.user.id, 'store_practice').then((answered) => { if (alive) setShow(!answered); });
    return () => { alive = false; };
  }, [auth.user?.id, off]); // eslint-disable-line react-hooks/exhaustive-deps

  const answer = async (granted: boolean) => {
    if (!auth.user || busy) return;
    setBusy(true);
    if (granted) await auth.updatePrivacy({ save_practice_history: true });
    await recordConsentEvent(auth.user.id, 'store_practice', granted, ['save_practice_history'], 'privacy_settings');
    setShow(false);
    setBusy(false);
    if (granted) onChanged();
  };

  if (!show) return null;
  return (
    <div className="karte-offer" data-testid="karte-save-offer">
      <p className="karte-fact">記録は、いまこのスマホだけに残っています。アカウントに保存すると、別のスマホでも見られます。</p>
      <div className="karte-chip-row">
        <button type="button" className="primary-button karte-offer-yes" disabled={busy} onClick={() => void answer(true)}>アカウントに保存する</button>
        <button type="button" className="text-link-button" disabled={busy} onClick={() => void answer(false)}>このままにする</button>
      </div>
      <p className="karte-note">あとから「設定とデータ」で、いつでも変えられます。</p>
    </div>
  );
}

/** ヨガの活動: counted from the practice records (account when saving is on, otherwise this phone). */
function PracticeActivityCard() {
  const auth = useAuth();
  const { activity: a, inAccount, reload } = usePracticeActivity();
  const [goal, setGoal] = useState<number | null>(() => loadWeeklyGoal());
  const [goalOpen, setGoalOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [added, setAdded] = useState<string | null>(null);
  const rows: Array<[ActivityRow, string]> = [['asana', 'アーサナ'], ['pranayama', '呼吸'], ['dhyana', '瞑想']];
  const days = ['月', '火', '水', '木', '金', '土', '日'];
  const goalText = weeklyGoalText(goal, a.weekDays);

  const chooseGoal = (days: number | null) => {
    saveWeeklyGoal(days);
    setGoal(days);
    setGoalOpen(false);
  };
  // アプリ以外で行ったヨガ: recorded as today, in the member's own words of which kind it was.
  const addOutside = async (type: RecordedType, label: string) => {
    setAddOpen(false);
    await recordPractice(auth, { type, name: 'アプリ以外のヨガ', durationMin: 1 });
    setAdded(`${label}を、今日の記録に足しました。`);
    reload();
  };

  return (
    <section id="activity" className="panel karte-card" data-testid="karte-activity">
      <span className="karte-kicker">ヨガの活動</span>
      {a.totalDays === 0 ? (
        <p className="karte-note">まだ記録がありません。今日の実践や「アーサナだけ」「呼吸だけ」「瞑想だけ」を最後まで行うと、ここに残ります。</p>
      ) : (
        <>
          {/* 2026-12-19: 一番上は「今週どれだけやったか」と「前回いつ何をしたか」。
              連続日数は下の控えめな欄へ。一日休んだだけで積み重ねが消えたように見せない。 */}
          <div className="karte-stat-grid">
            <div className="karte-stat"><span>今週練習した日</span><strong>{a.weekDays}<small>日 / 7日</small></strong></div>
            {a.lastPractice && (
              <div className="karte-stat karte-stat-last" data-testid="karte-last-practice">
                <span>前回の実践</span>
                <strong>
                  {a.lastPractice.daysAgo === 0 ? '今日' : `${a.lastPractice.weekdayJa}曜`}
                  {a.lastPractice.kinds.length > 0 && <small>{a.lastPractice.kinds.map((k) => ROW_LABEL_JA[k]).join('と')}</small>}
                </strong>
              </div>
            )}
          </div>
          <div className="karte-week" role="table" aria-label="今週の記録">
            <div className="karte-week-row" role="row">
              <span role="columnheader" />
              {days.map((d, i) => <span key={d} role="columnheader" className={`karte-week-day ${i === a.todayIndex ? 'is-today' : ''}`}>{d}</span>)}
            </div>
            {rows.map(([key, label]) => (
              <div className="karte-week-row" role="row" key={key}>
                <span role="rowheader" className="karte-week-label">{label}</span>
                {a.week[key].map((on, i) => (
                  <span key={i} role="cell" className={`karte-dot ${on ? 'is-on' : ''}`} aria-label={`${days[i]}曜 ${on ? '記録あり' : '未記録'}`} />
                ))}
              </div>
            ))}
          </div>
          <p className="karte-fact">今週は アーサナ{a.weekCounts.asana}日・呼吸{a.weekCounts.pranayama}日・瞑想{a.weekCounts.dhyana}日。</p>
          <dl className="karte-total">
            <div><dt>これまでに練習した日</dt><dd>{a.totalDays}日</dd></div>
            <div><dt>続けて練習</dt><dd>{a.streak}日</dd></div>
            <div><dt>いちばん長い連続</dt><dd>{a.longestStreak}日</dd></div>
            {a.topAsana && <div><dt>よく行うアーサナ</dt><dd>{a.topAsana}</dd></div>}
          </dl>
        </>
      )}

      <div className="karte-goal" data-testid="karte-goal">
        {goalText && <p className="karte-fact">{goalText}</p>}
        {goalOpen ? (
          <div className="karte-chip-row">
            {WEEKLY_GOAL_CHOICES.map((d) => (
              <button type="button" key={d} className="select-chip" aria-pressed={goal === d} onClick={() => chooseGoal(d)}>{weeklyGoalLabel(d)}</button>
            ))}
            {goal !== null && <button type="button" className="select-chip" onClick={() => chooseGoal(null)}>決めない</button>}
          </div>
        ) : (
          <button type="button" className="text-link-button karte-link" onClick={() => setGoalOpen(true)}>
            {goal ? '週の目標を変える' : '週の目標を決める'}
          </button>
        )}
      </div>

      <div className="karte-outside">
        {addOpen ? (
          <div className="karte-chip-row" data-testid="karte-outside-choices">
            <span className="karte-note">今日、何をしましたか？</span>
            <button type="button" className="select-chip" onClick={() => void addOutside('asana', 'アーサナ')}>アーサナ</button>
            <button type="button" className="select-chip" onClick={() => void addOutside('pranayama', '呼吸')}>呼吸</button>
            <button type="button" className="select-chip" onClick={() => void addOutside('dhyana', '瞑想')}>瞑想</button>
            <button type="button" className="text-link-button" onClick={() => setAddOpen(false)}>やめる</button>
          </div>
        ) : (
          <button type="button" className="text-link-button karte-link" onClick={() => { setAdded(null); setAddOpen(true); }}>教室など、アプリ以外で行ったヨガを記録する</button>
        )}
        {added && <p className="karte-fact" aria-live="polite">{added}</p>}
      </div>

      <SaveToAccountOffer onChanged={reload} />

      <p className="karte-note">
        {inAccount ? '記録はアカウントに保存しています。' : auth.user ? 'いまは、このスマホだけに記録しています。' : 'いまは、このスマホだけに記録しています。ログインすると、アカウントに保存して別のスマホでも見られます。'}
        週の目標は、このスマホに覚えます。印のない日は「未記録」です。
      </p>
    </section>
  );
}

/** 私の定番: the asanas this member actually comes back to — 「またやりたい」 first, then the ones practiced most. */
/**
 * 2026-12-19: 記録から言える変化を一文で。推測はしない。
 * 記録が少ないうちは何も言わず、まだ無いときは空欄の理由と最初の一歩を出す。
 */
function PracticeTrendLine() {
  const { logs, activity } = usePracticeActivity();
  if (activity.totalDays === 0) {
    return (
      <p className="karte-note" data-testid="karte-trend-empty">
        実践の記録はまだありません。今日の実践や「アーサナだけ」「呼吸だけ」「瞑想だけ」を最後まで行うと、ここに変化が出ます。
      </p>
    );
  }
  const line = buildPracticeTrendLine(logs);
  if (!line) return null;
  return <p className="karte-fact" data-testid="karte-trend">{line}</p>;
}

function MyRegularsCard({ onStartAsana }: { onStartAsana: (poseId: string) => void }) {
  const auth = useAuth();
  const { activity } = usePracticeActivity();
  const [favorites, setFavorites] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    const off = !!auth.user && !auth.privacy?.allow_ai_memory;
    void (off ? Promise.resolve([]) : getMemory(auth.user?.id ?? null)).then((entries) => {
      if (alive) setFavorites(entries.filter((e) => e.active && e.type === 'favorite_practice').map((e) => e.label));
    });
    return () => { alive = false; };
  }, [auth.user?.id, auth.privacy?.allow_ai_memory]); // eslint-disable-line react-hooks/exhaustive-deps

  const items = [...new Set([...favorites, ...activity.topAsanas])]
    .map((name) => ({ name, entry: getCatalogEntryByName(name) }))
    .filter((x): x is { name: string; entry: NonNullable<ReturnType<typeof getCatalogEntryByName>> } => !!x.entry && x.entry.type === 'asana' && x.entry.status === 'active')
    .slice(0, 3);
  if (items.length === 0) return null;

  return (
    <section id="regulars" className="panel karte-card" data-testid="karte-regulars">
      <span className="karte-kicker">私の定番</span>
      <p className="karte-note">「またやりたい」と答えたものと、よく行っているアーサナです。押すと、すぐ始められます。</p>
      <div className="karte-regular-row">
        {items.map(({ entry }) => (
          <button type="button" key={entry.id} className="karte-regular" onClick={() => onStartAsana(entry.id)}>
            {entry.image && <img src={entry.image} alt="" loading="lazy" />}
            <span className="karte-regular-name">{entry.nameJa}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** 先生が覚えていること: what the member told the app, in plain words. Edited under 設定とデータ. */
function TeacherRemembersCard({ onOpenSettings }: { onOpenSettings: () => void }) {
  const auth = useAuth();
  const [lines, setLines] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    // The same memory the home's asana choice and the AI先生 conversation read. Off = nothing is kept.
    const off = !!auth.user && !auth.privacy?.allow_ai_memory;
    void (off ? Promise.resolve([]) : getMemory(auth.user?.id ?? null)).then((entries) => {
      if (!alive) return;
      const fromMemory = entries.filter((e) => e.active).map((e) => (
        e.type === 'favorite_practice' ? `「${e.label}」はまたやりたい`
          : e.type === 'disliked_practice' ? `「${e.label}」は好みではない`
          : e.type === 'preferred_duration' ? `${e.label}分くらいが取り組みやすい`
          : e.type === 'preferred_time' ? `${e.label}に行うことが多い`
          : e.type === 'goal' ? `目標：${e.label}`
          : ''
      )).filter(Boolean);
      setLines([...new Set(fromMemory)].slice(0, 5));
    });
    return () => { alive = false; };
  }, [auth.user?.id, auth.privacy?.allow_ai_memory]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section id="teacher-remembers" className="panel karte-card" data-testid="karte-remembers">
      <span className="karte-kicker">先生が覚えていること</span>
      {lines.length === 0 ? (
        auth.user && !auth.privacy?.allow_ai_memory ? (
          <div className="karte-offer" data-testid="karte-memory-offer">
            <p className="karte-note">「AI先生に好みと診断を使わせる」がオフのため、好みは覚えていません。</p>
            <button type="button" className="secondary-button" onClick={() => void auth.updatePrivacy({ allow_ai_memory: true }).then(() => auth.user && recordConsentEvent(auth.user.id, 'ai_personalization', true, ['allow_ai_memory'], 'privacy_settings'))}>オンにする</button>
          </div>
        ) : (
          <p className="karte-note">まだありません。アーサナのあとの質問に答えると、ここに残り、次のおすすめに生かされます。</p>
        )
      ) : (
        <ul className="karte-remember-list">{lines.map((l) => <li key={l}>{l}</li>)}</ul>
      )}
      <button type="button" className="text-link-button karte-link" onClick={onOpenSettings}>確認・変更する</button>
    </section>
  );
}

export function MyPage({ initialSection, history, onRestart, onDetail, onBackHome, cloudDiagnosisSection, cloudPracticeSection, teachingJourneySection, myTeacherSection, myListingsSection, teacherStandingSection, onWithdraw, aiTeacherMemorySection, onOpenTodayPractice, onStartAsana }: MyPageProps) {
  const includeDemo = useDirectoryDemo();
  const auth = useAuth();
  const latest = history[0];
  const previous = history[1];
  // The karte shows 「いま・次・活動」; everything to check, turn off or delete is one tap away under 設定とデータ.
  const [view, setView] = useState<'karte' | 'settings'>(
    initialSection && SETTINGS_SECTIONS.includes(initialSection) ? 'settings' : 'karte',
  );
  const openSettings = () => { setView('settings'); window.scrollTo({ top: 0 }); };

  /**
   * 2026-12-22: メニューの「診断の履歴」「ヨガの活動」などが、どれもカルテの先頭に着いていた。
   * 目印のある場所まで運ぶ。描画の前に呼ばれることがあるので、見つかるまで少しだけ待つ。
   */
  useEffect(() => {
    if (!initialSection) return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      const el = document.getElementById(initialSection);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        window.clearInterval(timer);
      } else if (attempts >= 30) {
        window.clearInterval(timer);
      }
    }, 100);
    return () => window.clearInterval(timer);
  }, [initialSection, view]);

  if (view === 'settings') {
    return (
      <div className="page-shell mypage-shell" data-testid="karte-settings">
        <div className="karte-head">
          <button type="button" className="ghost-button" onClick={() => { setView('karte'); window.scrollTo({ top: 0 }); }}>← カルテに戻る</button>
          <h1 className="karte-title">設定とデータ</h1>
        </div>
        <section className="panel karte-card">
          <span className="karte-kicker">ログイン</span>
          {auth.cloudUnavailable ? (
            <p className="auth-unavailable-text">現在クラウド保存を利用できません。診断・検索・ドリルは引き続きご利用いただけます。</p>
          ) : auth.user ? (
            <p>ログイン中: {auth.profile?.display_name || (auth.user.email && !auth.user.email.includes('@lineauth.local') ? auth.user.email : 'Yoga AIユーザー')}</p>
          ) : (
            <p>未ログイン — ログインすると、記録をアカウントに保存して、別のスマホでも見られます。</p>
          )}
        </section>
        <div id="settings" className="mypage-group">
          <ProfileSection />
          <PrivacySection />
        </div>
        <div id="records" className="mypage-group">
          <h2 className="karte-group-title">自分のデータを見る・消す</h2>
          <div id="yoga-memory">{cloudDiagnosisSection}</div>
          <div id="practice-history">{cloudPracticeSection}</div>
          {aiTeacherMemorySection}
        </div>
        {/*
          2026-12-22: 退会の入口。もとは「教える方・先生とのつながり」の中にあり、
          探した人が見つけられなかった。退会はアカウントの操作で、先生の話ではない。
          データを消す節の直後に、見出しを付けた独立の節として置く。
        */}
        {onWithdraw && (
          <div id="withdraw" className="mypage-group">
            <h2 className="karte-group-title">退会</h2>
            <section className="panel karte-card">
              <p className="karte-note">
                退会すると、ログイン・診断履歴・実践記録・AI先生の記憶・掲載と連絡先を削除します。
                元に戻せません。残るものは、次の画面で確かめられます。
              </p>
              <p className="my-page-withdraw">
                <button type="button" className="text-link-button" onClick={onWithdraw}>退会する</button>
              </p>
            </section>
          </div>
        )}
        {/*
          2026-12-22: My Teacher はカルテ本体へ移した。登録した先生の名前が
          カルテに出ないと、登録した意味が分からない。ここには置かない。
        */}
        <div className="mypage-group">
          <h2 className="karte-group-title">教える方・先生とのつながり</h2>
          <div id="my-listings">{myListingsSection}</div>
          {teacherStandingSection}
          <div id="teaching-journey">{teachingJourneySection}</div>
        </div>
      </div>
    );
  }

  const head = (
    <div className="karte-head">
      <h1 className="karte-title">myYOGAカルテ</h1>
      <button type="button" className="ghost-button" onClick={openSettings}>設定とデータ</button>
    </div>
  );

  if (!latest) {
    return (
      <div className="page-shell mypage-shell" data-testid="karte-first">
        {head}
        <section id="next-step" className="panel karte-card">
          <strong className="karte-type">まずAI診断で、いまの自分を知りましょう</strong>
          <p className="karte-note">身体・心・呼吸・理解・実践の5つで、いまの立ち位置と伸ばしどころが分かります。1〜2分です。</p>
          <button type="button" className="primary-button" onClick={onRestart}>無料診断を始める</button>
        </section>
        <PracticeActivityCard />
        <div id="my-teacher">{myTeacherSection}</div>
        <button type="button" className="text-link-button today-practice-back" onClick={onBackHome}>ホームに戻る</button>
      </div>
    );
  }

  const groups = simplifiedScoreGroups.map((group) => {
    const value = averageScore(latest.scores, group.detailKeys);
    return { ...group, value, diff: previous ? value - averageScore(previous.scores, group.detailKeys) : null };
  });
  const focus = groups.reduce((low, g) => (g.value < low.value ? g : low));
  const shortDate = (t: string) => new Date(t).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' });
  const schools = visibleDirectoryItems(latest.result.recommendedSchools, includeDemo).slice(0, 1);

  return (
    <div className="page-shell mypage-shell" data-testid="karte">
      {head}

      {/* 2026-12-19: ホームやAI先生から実践に入れるので、カルテはまず「何をやったか」。 */}
      <PracticeActivityCard />

      <section id="diagnosis-history" className="panel karte-card" data-testid="karte-now">
        <div className="karte-row">
          <span className="karte-kicker">いまの自分</span>
          <span className="karte-meta">{shortDate(latest.createdAt)}の診断{previous ? `・前回 ${shortDate(previous.createdAt)}` : '・初回'}</span>
        </div>
        <strong className="karte-type">{latest.result.typeName}</strong>
        <div className="karte-bars">
          {groups.map((g) => (
            <div className={`karte-bar-row ${g.key === focus.key ? 'is-focus' : ''}`} key={g.key}>
              <span className="karte-bar-label">{g.label}</span>
              <span className="karte-bar" aria-hidden="true"><span style={{ width: `${g.value}%` }} /></span>
              <strong>{g.value}</strong>
              <span className={`karte-delta ${g.diff === null ? 'flat' : deltaTone(g.diff)}`}>
                {g.diff === null ? '' : g.diff > 0 ? `↑${g.diff}` : g.diff < 0 ? `↓${Math.abs(g.diff)}` : '±0'}
              </span>
            </div>
          ))}
        </div>
        <p className="karte-focus">伸ばしどころは「{focus.label}」</p>
        <PracticeTrendLine />
        <p className="karte-note">運動・呼吸・日々の整え方を振り返るための目安です。医療的な判定ではありません。</p>
        <details id="change" className="mypage-details-panel">
          <summary>くわしく見る</summary>
          <p className="karte-note">{buildChangeComment(latest, previous)}</p>
          <div className="mypage-detail-grid">
            {scoreDefinitions.map(({ key, label, description }) => {
              const value = latest.scores[key];
              const diff = previous ? value - previous.scores[key] : null;
              return (
                <article className="mypage-score-card" key={key}>
                  <div className="mypage-score-topline">
                    <span>{label}</span>
                    {diff === null ? <small className="mypage-delta-badge flat">初回</small> : <small className={`mypage-delta-badge ${deltaTone(diff)}`}>{formatDelta(diff)}</small>}
                  </div>
                  <strong>{value}</strong>
                  <p className="mypage-score-description">{description}</p>
                  <div className="mypage-score-bar" aria-hidden="true"><span style={{ width: `${value}%` }} /></div>
                </article>
              );
            })}
          </div>
          <p className="karte-note">診断で答えた内容（ヨガ経験、運動習慣、目標など）から8つの項目を出し、5つにまとめています。</p>
        </details>
      </section>

      <section id="next-step" className="panel karte-card" data-testid="karte-next">
        <span className="karte-kicker">次の一歩</span>
        <strong className="karte-next-title">伸ばしどころ「{focus.label}」に合わせた今日の実践</strong>
        {onOpenTodayPractice && <button type="button" className="primary-button" onClick={onOpenTodayPractice}>今日の実践へ</button>}
      </section>

      {onStartAsana && <MyRegularsCard onStartAsana={onStartAsana} />}
      <div id="my-teacher">{myTeacherSection}</div>
      <TeacherRemembersCard onOpenSettings={openSettings} />

      {schools.length > 0 && (
        <div id="recommended-school">
          <CardList title="最新のおすすめスクール" items={schools} onDetail={onDetail} variant="prioritySchool" stepLabel="おすすめスクール" description="最新診断で相性が良かったスクールです。" />
        </div>
      )}

      <button type="button" className="secondary-button karte-rediagnose" onClick={onRestart}>もう一度診断して変化を見る</button>
    </div>
  );
}

import type { PracticeCue } from './practiceAudioRuntime';
import { getCatalogEntry } from './poseCatalog';
import { getBreathworkEntry } from './breathworkCatalog';

/**
 * 今日の実践: one continuous practice in the order of the Hatha Yoga Pradipika —
 * 微細な運動 → アーサナ → 呼吸 → クンバカ（Box Breathing）→ 瞑想（数息観）.
 * The order never changes. The asana follows the latest diagnosis and the member's
 * answers; the third step's breath can be swapped (2026-12-20).
 */
export type TodayStepKind = 'sukshma' | 'asana' | 'breath' | 'meditation' | 'toe' | 'quiet-box' | 'quiet-susokukan';

export interface TodayStep {
  kind: TodayStepKind;
  /** catalog id: pose id for asana, breathwork id for breath */
  id: string;
  label: string;
  minutesLabel: string;
  /** recorded "次は…" line played before this step (none for the first) */
  nextAudioKey?: string;
}

/** Asana for each 伸ばしどころ when the diagnosis did not recommend an asana itself; the next ones are used when the first was answered 「これは好みではない」. */
const ASANAS_BY_FOCUS: Record<string, string[]> = {
  body: ['trikonasana', 'virabhadrasana-2', 'utkatasana'],
  mind: ['balasana', 'jathara-parivartanasana', 'savasana'],
  breath: ['setu-bandhasana', 'bhujangasana', 'catcow'],
  understanding: ['tadasana', 'vajrasana', 'uttanasana'],
  practice: ['vrksasana', 'malasana', 'trikonasana'],
};

const isActiveAsana = (id: string | null | undefined): id is string => {
  const e = id ? getCatalogEntry(id) : undefined;
  return !!e && e.type === 'asana' && e.status === 'active';
};

export interface TodayAsanaPick {
  id: string;
  /** why this asana: 'again' = answered 「またやりたい」, 'changed' = the usual one was answered 「これは好みではない」, 'focus' = from the diagnosis */
  why: 'again' | 'changed' | 'focus';
}

/** Today's asana. The member's own answers come first: the latest 「またやりたい」, and never one answered 「これは好みではない」. */
export function pickTodayAsanaWithReason(
  recommended: { type?: string; poseId?: string | null } | null | undefined,
  focusKey: string | undefined,
  taste?: { liked: string[]; disliked: string[] },
): TodayAsanaPick {
  const disliked = new Set(taste?.disliked ?? []);
  const again = (taste?.liked ?? []).find((id) => isActiveAsana(id) && !disliked.has(id));
  if (again) return { id: again, why: 'again' };
  const candidates = [
    recommended?.type === 'asana' ? recommended.poseId : null,
    ...((focusKey && ASANAS_BY_FOCUS[focusKey]) || []),
    'tadasana',
    ...Object.values(ASANAS_BY_FOCUS).flat(),
  ].filter(isActiveAsana);
  const usual = candidates[0] ?? 'tadasana';
  const pick = candidates.find((id) => !disliked.has(id)) ?? usual;
  return { id: pick, why: pick === usual ? 'focus' : 'changed' };
}

export function pickTodayAsana(recommended: { type?: string; poseId?: string | null } | null | undefined, focusKey: string | undefined, taste?: { liked: string[]; disliked: string[] }): string {
  return pickTodayAsanaWithReason(recommended, focusKey, taste).id;
}

export interface AsanaTaste { liked: string[]; disliked: string[] }
/** 'again' = またやりたい, 'not_for_me' = これは好みではない */
export type AsanaAnswer = 'again' | 'not_for_me';

/** Newest answer first; one answer per asana (a new answer replaces the old one). */
export function applyAsanaAnswer(taste: AsanaTaste, poseId: string, answer: AsanaAnswer): AsanaTaste {
  const liked = taste.liked.filter((id) => id !== poseId);
  const disliked = taste.disliked.filter((id) => id !== poseId);
  if (answer === 'again') liked.unshift(poseId); else disliked.unshift(poseId);
  return { liked, disliked };
}

/** Asanas whose recorded guide runs longer than the catalog's minutes (voice lines plus holds, in seconds).
 * Checked against the recordings by tests/today-practice.test.ts. */
const ASANA_ACTUAL_SEC: Record<string, number> = { vrksasana: 146 };

/** How long the asana's guide really takes, in seconds. */
export function asanaActualSec(asanaId: string): number {
  return ASANA_ACTUAL_SEC[asanaId] ?? (getCatalogEntry(asanaId)?.defaultDurationMin ?? 1) * 60;
}

/** 「1分」「約2分半」 */
export function asanaMinutesLabel(asanaId: string): string {
  const sec = asanaActualSec(asanaId);
  if (sec % 60 === 0) return `${sec / 60}分`;
  const halves = Math.round(sec / 30);
  return halves % 2 === 0 ? `約${halves / 2}分` : `約${(halves - 1) / 2}分半`;
}

/** 3番目の呼吸の既定。押さなければこれまでどおりこれが始まる。 */
export const DEFAULT_TODAY_BREATH_ID = 'complete-yoga-breathing';

/**
 * 2026-12-20: 3番目の呼吸を選べるようにした。
 * ホームが「診断では◯◯をおすすめしました」と言うのに、今日の実践は誰でも
 * 完全呼吸で固定だった。アーサナ → 呼吸 → クンバカ → 瞑想の形は変えず、
 * 3番目の中身だけ入れ替える。毎回同じである必要はない、というオーナーの判断。
 */
export function buildTodaySteps(asanaId: string, breathId: string = DEFAULT_TODAY_BREATH_ID): TodayStep[] {
  const asana = getCatalogEntry(asanaId);
  const breath = getBreathworkEntry(breathId);
  // 録音した「次は、完全呼吸です」は完全呼吸のときだけ。ほかの呼吸では、
  // 違う名前を読み上げないよう、案内の音声を付けない（画面には名前が出る）。
  const breathStep: TodayStep = breathId === DEFAULT_TODAY_BREATH_ID || !breath || breath.status !== 'active'
    ? { kind: 'breath', id: DEFAULT_TODAY_BREATH_ID, label: '完全呼吸', minutesLabel: '約2分', nextAudioKey: 'voice-today-next-complete-breath' }
    : { kind: 'breath', id: breathId, label: breath.nameJa, minutesLabel: `約${breath.defaultDurationMin}分` };
  return [
    { kind: 'sukshma', id: 'sukshma', label: '微細な運動（手指・足指）', minutesLabel: '約1分' },
    { kind: 'asana', id: asanaId, label: `アーサナ　${asana?.nameJa ?? ''}`, minutesLabel: asanaMinutesLabel(asanaId), nextAudioKey: 'voice-today-next-asana' },
    breathStep,
    { kind: 'breath', id: 'box-breathing', label: 'クンバカ（Box Breathing）', minutesLabel: '約2分', nextAudioKey: 'voice-today-next-box' },
    { kind: 'meditation', id: 'susokukan-5min', label: '瞑想（数息観）', minutesLabel: '5分', nextAudioKey: 'voice-today-next-susokukan' },
  ];
}

const SUKSHMA_LINES: Array<[string, string]> = [
  ['voice-sukshma-1', '足の指を大きくひらいて、ゆっくり閉じます。床をつかむ感覚を確かめましょう。'],
  ['voice-sukshma-2', '足首をゆっくり回します。反対にも回しましょう。'],
  ['voice-sukshma-3', '手の指を大きくひらいて、やさしく握ります。指先まで、温かさが届くのを感じます。'],
  ['voice-sukshma-4', '手首をゆっくり回します。反対にも回しましょう。'],
  ['voice-sukshma-5', '息を吸いながら肩を持ち上げ、はきながら、ストンと下ろします。'],
];

/**
 * 微細な運動の図。SUKSHMA_LINES と同じ順で、1行につき1枚。
 * 図に文字は入っていない（説明文は画面側に出る）。すべて1200×800。
 */
export const SUKSHMA_IMAGES = [
  '/sukshma/1-toes.webp',
  '/sukshma/2-ankles.webp',
  '/sukshma/3-hands.webp',
  '/sukshma/4-wrists.webp',
  '/sukshma/5-shoulders.webp',
];

/** いま流れている案内（とそのあとの無音）に合う図。始まりの案内では、まだ出さない。 */
export function sukshmaImageForCue(cueId: string | null | undefined): string | null {
  if (!cueId) return null;
  if (cueId === 'sukshma-end') return SUKSHMA_IMAGES[SUKSHMA_IMAGES.length - 1];
  const m = /^sukshma-(?:gap-)?(\d+)$/.exec(cueId);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 1 && n <= SUKSHMA_IMAGES.length ? SUKSHMA_IMAGES[n - 1] : null;
}

/** 微細な運動: each line, then time to do it in silence. About one minute in all. */
export function buildSukshmaCues(): PracticeCue[] {
  const cues: PracticeCue[] = [
    { id: 'sukshma-start', type: 'voice', audioKey: 'voice-sukshma-start', displayText: '微細な運動を始めます。呼吸に合わせて、手と足の先から、小さく動かしていきます。', speechText: '微細な運動を始めます。呼吸に合わせて、手と足の先から、小さく動かしていきます。' },
    { id: 'sukshma-gap-0', type: 'silence', durationSec: 2 },
  ];
  SUKSHMA_LINES.forEach(([audioKey, text], i) => {
    cues.push({ id: `sukshma-${i + 1}`, type: 'voice', audioKey, displayText: text, speechText: text });
    cues.push({ id: `sukshma-gap-${i + 1}`, type: 'silence', durationSec: 8 });
  });
  cues.push({ id: 'sukshma-end', type: 'voice', audioKey: 'voice-sukshma-end', displayText: '手と足の先まで、目が覚めました。', speechText: '手と足の先まで、目が覚めました。' });
  cues.push({ id: 'sukshma-complete', type: 'complete' });
  return cues;
}

/** 電車yogaで選べる瞑想。どちらも録音済みの5分。 */
export const SEATED_MEDITATIONS = [
  { id: 'susokukan-5min', nameJa: '数息観' },
  { id: 'mindfulness-5min', nameJa: 'マインドフルネス瞑想' },
] as const;
export type SeatedMeditationId = typeof SEATED_MEDITATIONS[number]['id'];

/**
 * 電車yoga: 座ったまま行う。足指yoga（約1分・音声なし）→ 完全呼吸 → クンバカ → 瞑想（数息観かマインドフルネス瞑想を選ぶ）。
 * 微細な運動（手指・足指）から始めて呼吸、瞑想へ進む順番は、今日の実践と同じ。
 */
export function buildSeatedSteps(asanaId: string, meditationId: SeatedMeditationId = 'susokukan-5min'): TodayStep[] {
  const base = buildTodaySteps(asanaId);
  const breaths = base.filter((s) => s.kind === 'breath');
  const meditation: TodayStep = meditationId === 'susokukan-5min'
    ? base.find((s) => s.kind === 'meditation')!
    // 「最後は、数息観の瞑想です。」の録音は数息観用なので、マインドフルネス瞑想では流さない。
    : { kind: 'meditation', id: 'mindfulness-5min', label: '瞑想（マインドフルネス瞑想）', minutesLabel: '5分' };
  return [{ kind: 'toe', id: 'toe-train', label: '足指yoga', minutesLabel: '約1分' }, ...breaths, meditation];
}

/**
 * 手の形を添えたい人への紹介（任意）。呼吸はチン、瞑想はディヤーナ（2026-12-13 owner）。
 * 完全呼吸は、お腹・胸・鎖骨に手を添える案内が画面にあるので、ムドラは紹介しない。
 */
export function todayMudraId(step: Pick<TodayStep, 'kind' | 'id'>): string | null {
  if (step.kind === 'meditation') return 'dhyana';
  if (step.kind === 'breath' && step.id !== 'complete-yoga-breathing') return 'chin';
  return null;
}

export const TODAY_NEXT_TEXT: Record<string, string> = {
  'voice-today-next-asana': '次は、アーサナです。',
  'voice-today-next-complete-breath': '次は、完全呼吸です。',
  'voice-today-next-box': '次は、ボックス・ブリージングです。',
  'voice-today-next-susokukan': '最後は、数息観の瞑想です。',
};

/**
 * 場面から選ぶ短い流れ。大事な本番の前に、楽屋などで行うもの（stage）と、
 * プレゼン前・試験前など人のいる静かな場所で行うもの（quiet）。
 * どちらも呼吸から瞑想へ進む順番は、今日の実践と同じ。
 */
export type SituationProgramId = 'stage' | 'quiet';

export const SITUATION_PROGRAMS: { id: SituationProgramId; label: string; place: string; note: string }[] = [
  {
    id: 'stage',
    label: '大事な本番前',
    place: '楽屋など、声を出せる場所',
    note: 'ナディー・ショーダナで左右の鼻を切り替え、ブラーマリーのハミングで息を長く吐いてから、瞑想に入ります。ハミングの音が出ます。',
  },
  {
    id: 'quiet',
    label: '静かな場所',
    place: 'プレゼン前・試験前など、人のいる場所',
    note: '音声の案内は流れません。画面の表示だけで進みます。手は膝か太ももに置くだけなので、周りから目立ちません。',
  },
];

/** 楽屋など、声を出せる場所。ナディー・ショーダナ6巡 → ブラーマリー3巡 → 瞑想。 */
export function buildStageSteps(meditationId: SeatedMeditationId = 'susokukan-5min'): TodayStep[] {
  const meditation: TodayStep = meditationId === 'susokukan-5min'
    ? { kind: 'meditation', id: 'susokukan-5min', label: '瞑想（数息観）', minutesLabel: '5分', nextAudioKey: 'voice-today-next-susokukan' }
    : { kind: 'meditation', id: 'mindfulness-5min', label: '瞑想（マインドフルネス瞑想）', minutesLabel: '5分' };
  return [
    { kind: 'breath', id: 'anuloma-viloma', label: 'ナディー・ショーダナ', minutesLabel: '6巡' },
    { kind: 'breath', id: 'brahmari', label: 'ブラーマリー', minutesLabel: '3巡' },
    meditation,
  ];
}

/** 人のいる静かな場所。音を出さずに、クンバカ（Box Breathing）→ 数息観。 */
export function buildQuietSteps(): TodayStep[] {
  return [
    { kind: 'quiet-box', id: 'quiet-box', label: 'クンバカ（Box Breathing）', minutesLabel: '4巡・約1分' },
    { kind: 'quiet-susokukan', id: 'quiet-susokukan', label: '数息観', minutesLabel: '2分' },
  ];
}

export function buildSituationSteps(program: SituationProgramId, meditationId: SeatedMeditationId = 'susokukan-5min'): TodayStep[] {
  return program === 'stage' ? buildStageSteps(meditationId) : buildQuietSteps();
}

/** 場面から選ぶ流れで、各ステップに添える手の形。出典が結び付けている手形だけを出す。 */
export function situationMudraId(step: Pick<TodayStep, 'kind' | 'id'>): string | null {
  if (step.id === 'anuloma-viloma') return 'nasagra';
  if (step.id === 'brahmari') return 'shanmukhi';
  if (step.kind === 'quiet-box') return 'chin';
  if (step.kind === 'quiet-susokukan') return 'jnana';
  if (step.kind === 'meditation') return 'dhyana';
  return null;
}

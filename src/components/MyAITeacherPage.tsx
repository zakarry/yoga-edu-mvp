import { TEXTBOOK } from '../lib/breathingLineup';
import { CameraMirrorStatus, useCameraMirror } from './CameraMirrorStatus';
import { TreeHoldTimer } from './TreeHoldTimer';
import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useAuth } from '../lib/auth';
import { savePracticeLog, getPracticeLogs, syncPendingLog, type PracticeLog, type PracticeFit } from '../services/practiceLogService';
import {
  loadPersona, savePersona, clearPersona,
  loadTodayProgram, saveTodayProgram,
  loadGrowth, saveGrowth,
  saveLocalPracticeLog, loadLocalPracticeLogs,
  removeLocalPracticeLogBySessionId, getLocalPendingLogs,
  ensureStableSessionIds,
  loadNextSuggestion, saveNextSuggestion, clearNextSuggestion,
  saveTodayContextSession, loadTodayContextSession, clearTodayContextSession,
  saveSessionSafety, loadSessionSafety, clearSessionSafety,
  type AITeacherPersona, type TodayProgram,
  type AITeacherGrowth, type LocalPracticeLog,
  type AITeacherPrefs, type PrefExplanation, type PrefCue, type PrefPraise,
  type NextSuggestion,
  type SessionSafetyState,
} from '../lib/aiTeacherStorage';
import type { DiagnosisRecord, SafetyState } from '../services/diagnosisService';
import { buildTeacherContext, memoryAllowed, type TeacherContext } from '../services/teacherContextService';
import { generateTodayPlan, type TodayPlan } from '../services/todayPlannerService';
import { generateTeacherResponse, generateNextSuggestion, getLastBM5Debug, getLastRouterDebug, type ConversationContext, type TeacherResponseAction } from '../services/teacherResponseService';
import { buildConversationTurns } from '../services/conversationHistory';
import { attachKnowledgeToTodayPlan, fetchKnowledgeExplanation, type TodayPlanWithKnowledge } from '../services/todayPlanKnowledgeService';
import type { KnowledgeExplanation } from '../services/teacherKnowledgeService';
import { runLLMRequestDryRun, type DryRunResult } from '../services/llmRequestDryRun';
import type { LLMPersona, LLMSessionContext } from '../types/aiTeacherLLM';
import { resolveConcretePoses, getDefaultPlanPoses, getDefaultPosesByType, getEventDemoPoses, getPoseKnowledgeLink, getPoseById, type ConcretePose, type PoseStage } from '../lib/poseLibrary';
import { loadLocalMemory, summarizeMemory, getMemory, type MemorySummary } from '../services/aiTeacherMemoryService';
import { emptyTodayContext, type TodayContext, type RequestedMode } from '../types/aiTeacherLayers';
import { getPlanGate, gateVerdictAllowsGeneration, gateStateMessage, getPracticeEntryGate, practiceEntryAllows, computeTodayContextSignature, isPlanStale, type PlanGateVerdict, type PracticeEntryVerdict } from '../services/planGate';
import { isTTSAvailable, getVoiceStatus, getVoiceGuideEngine, getEngineType, preloadVoiceKeys, unlockAudioContext, getAudioDiagnostic, ALL_VOICE_KEYS, type VoiceStatus, type EngineType } from '../lib/voiceGuide';
import { createPracticeAudioRuntime, type RuntimeEvent } from '../lib/practiceAudioRuntime';
import { buildAsanaCues } from '../lib/asanaCueBuilder';
import { AsanaClockRuntime } from '../lib/asanaClockRuntime';
import { buildAsanaClockTimeline } from '../lib/asanaClockTimeline';
import { getCatalogEntry } from '../lib/poseCatalog';
import { getActiveMeditations, getMeditationEntry, type MeditationCatalogEntry } from '../lib/meditationCatalog';
import { getBreathworkEntry } from '../lib/breathworkCatalog';
import { getActiveSequences, getSequenceEntry } from '../lib/sequenceCatalog';
import { SuryaNamaskarExperience } from './SuryaNamaskarExperience';
import { MeditationExperience } from './MeditationExperience';
import { BreathworkExperience } from './ResultPage';
import { BreathworkVisual } from './BreathworkVisual';

interface MyAITeacherPageProps {
  onBackHome: () => void;
  onOpenDiagnosis: () => void;
  onOpenMyPage: () => void;
  onOpenProYoga: () => void;
  latestDiagnosis: DiagnosisRecord | null;
  initialMinutes?: number;
  initialPoseId?: string | null;
  initialKnowledgeContext?: { title: string; knowledgeId: string } | null;
  entryTarget?: string | null;
  /** Open directly on the chat step (home "AI先生と話す"). */
  openChat?: boolean;
  /** 今日の実践（HYPの順の一続きのプログラム）を開く。 */
  onOpenTodayPractice?: () => void;
  /** 電車yoga（座ったままの組み立て画面）を開く。 */
  onOpenTrainYoga?: () => void;
  /** 2026-12-20: 未ログインのまま教材の解説を求められたときに、ログインを開く。 */
  onOpenLogin?: () => void;
  /** Bumped each time the app asks for the conversation (bottom tab etc.), even when this page is already open. */
  chatRequest?: number;
}

type StepId = 'home' | 'step1' | 'step2' | 'step3' | 'step4' | 'step5' | 'step6' | 'step7' | 'step8';

type LangCode = 'ja' | 'en' | 'zh' | 'ko';

const AVATAR_OPTIONS = ['🧘‍♀️', '🧘‍♂️', '🧑‍🏫', '🧘', '🌸', '🌿', '🌅', '🪷', '⚡'];

const PERSONALITY_OPTIONS = [
  { v: 'gentle', label: '穏やかで寄り添う' },
  { v: 'encouraging', label: '明るく励ます' },
  { v: 'precise', label: '論理的で丁寧' },
  { v: 'philosophical', label: '静かで哲学的' },
  { v: 'strict', label: '少し厳しく導く' },
];

const SPECIALTY_OPTIONS = [
  { v: 'pranayama', label: '呼吸法' },
  { v: 'hatha', label: 'ハタヨガ' },
  { v: 'vinyasa', label: 'ヴィンヤサ' },
  { v: 'yin', label: '陰ヨガ' },
  { v: 'meditation', label: '瞑想' },
  { v: 'philosophy', label: 'ヨガ哲学' },
];

const SPECIALTY_LEGACY_MAP: Record<string, string> = {
  relax: '呼吸法',
  breathwork: '呼吸法',
  asana: 'ハタヨガ',
  breathing: '呼吸法',
};

function specialtyLabel(value: string): string {
  return SPECIALTY_OPTIONS.find((s) => s.v === value)?.label ?? SPECIALTY_LEGACY_MAP[value] ?? value;
}

const LANG_OPTIONS: { v: LangCode; label: string }[] = [
  { v: 'ja', label: '日本語' },
  { v: 'en', label: 'English' },
  { v: 'zh', label: '中文' },
  { v: 'ko', label: '한국어' },
];

const CAMERA_GUIDE: Record<LangCode, string> = {
  ja: '全身が入る位置にスマホを置いてください。',
  en: 'Place your phone so your whole body is visible.',
  zh: '请把手机放在能拍到全身的位置。',
  ko: '전신이 화면에 들어오도록 휴대폰을 놓아 주세요.',
};

const CAMERA_TOGGLE_LABEL: Record<LangCode, { on: string; off: string }> = {
  ja: { on: '自分の動きを画面で確認する', off: '画面を閉じる' },
  en: { on: 'Check your movement on screen', off: 'Close screen' },
  zh: { on: '在画面上确认自己的动作', off: '关闭画面' },
  ko: { on: '화면에서 자신의 움직임 확인하기', off: '화면 닫기' },
};

const CAMERA_DISCLAIMER: Record<LangCode, string> = {
  ja: '※AI先生はカメラ映像から姿勢の診断・採点は行いません。姿勢を自分で確認するための鏡のような機能です。',
  en: '※AI Teacher does not diagnose or score your posture from camera. It is like a mirror to check your own movement.',
  zh: '※AI老师不会通过摄像头诊断或评分您的姿势。它只是确认自己动作的镜子功能。',
  ko: '※AI 선생님은 카메라 영상에서 자세를 진단하거나 채점하지 않습니다. 자신의 움직임을 확인하기 위한 거울 같은 기능입니다.',
};

const PRACTICE_START_GUIDE: Record<LangCode, string> = {
  ja: 'それでは、ゆっくり始めましょう。',
  en: 'Let\'s begin slowly.',
  zh: '那么，慢慢开始吧。',
  ko: '그럼, 천천히 시작해 봅시다.',
};

const MOOD_BEFORE_OPTIONS = ['落ち着いている', '普通', '少し疲れている', '集中したい'];
const MOOD_AFTER_OPTIONS = ['とても良い', '良い', '普通', '少し疲れた'];

interface PracticeGuide {
  id: string;
  name: string;
  purpose: string;
  steps: string[];
  estimate: string;
  defaultDuration: number;
  hasTimer?: boolean;
  timerPhases?: { label: string; seconds: number; body: string }[];
  timerRounds?: number;
}

const PRACTICE_GUIDES: Record<'pranayama' | 'dhyana' | 'asana', PracticeGuide[]> = {
  pranayama: [
    {
      id: 'box-breathing',
      name: 'Box Breathing',
      purpose: '気持ちを落ち着け、呼吸に意識を戻すための短い実践',
      steps: [
        '楽な姿勢になる（椅子でも床でもOK）',
        '4秒かけて鼻からゆっくり吸う',
        '4秒、そのまま静かに止める',
        '4秒かけて鼻から細く長く吐く',
        '4秒、次の呼吸の前に静かに止める',
      ],
      estimate: '4〜6周（約1分30秒〜2分）',
      defaultDuration: 2,
      hasTimer: true,
      timerPhases: [
        { label: '吸う', seconds: 4, body: '鼻からゆっくり吸って、胸やお腹にやさしく空気を入れます。' },
        { label: '止める', seconds: 4, body: '苦しくない範囲で、そのまま静かにキープします。' },
        { label: '吐く', seconds: 4, body: '鼻から細く長く吐いて、肩の力も一緒にゆるめます。' },
        { label: '止める', seconds: 4, body: '次の呼吸の前に、落ち着いてひと呼吸ぶん間を取ります。' },
      ],
      timerRounds: 4,
    },
    {
      id: 'abdominal-breathing',
      name: '腹式呼吸',
      purpose: 'お腹の深い動きを感じながら、自律神経を整える実践',
      steps: [
        '仰向けまたは椅子に座り、楽な姿勢になる',
        '片手をお腹に置き、呼吸の動きを感じる',
        '鼻から自然に吸い、お腹が膨らむのを感じる',
        'ゆっくり鼻から吐き、お腹が戻るのを感じる',
        '無理に深く吸わず、自然な範囲で続ける',
      ],
      estimate: '2〜3分',
      defaultDuration: 3,
    },
    {
      id: 'alternate-nostril',
      name: '交替鼻呼吸',
      purpose: '左右の鼻孔を交互に使い、心身のバランスを整える実践',
      steps: [
        '楽な姿勢で座り、右手を鼻の前に持ってくる',
        '親指で右鼻を閉じ、左鼻からゆっくり吸う',
        '薬指で左鼻を閉じ、親指を離して右鼻からゆっくり吐く',
        '右鼻から吸い、親指で右鼻を閉じて左鼻から吐く',
        'これを交互に繰り返す',
      ],
      estimate: '2〜3分',
      defaultDuration: 3,
    },
  ],
  dhyana: getActiveMeditations().map((m) => ({
    id: m.id,
    name: m.nameJa,
    purpose: m.description,
    steps: m.timeline.filter((t) => t.type === 'voice' && t.text).map((t) => t.text!),
    estimate: `${Math.round(m.durationSec / 60)}分`,
    defaultDuration: Math.round(m.durationSec / 60),
  })),
  asana: [
    {
      id: 'today-plan-asana',
      name: '今日のアーサナ',
      purpose: '今日のプログラムで選ばれたポーズを順番に実践します',
      steps: [
        '下に表示されている今日のポーズを確認する',
        '各ポーズのお手本画像を見てから、ゆっくり動く',
        '無理のない範囲で行う',
        '呼吸と動きを合わせる',
        '全ポーズ終了後、記録画面へ進む',
      ],
      estimate: '5〜10分',
      defaultDuration: 10,
    },
  ],
};

function getGuidesForType(type: 'asana' | 'pranayama' | 'dhyana'): PracticeGuide[] {
  return PRACTICE_GUIDES[type];
}

function calcUnderstandingAxis(g: AITeacherGrowth, hasPersona: boolean): { practice: number; preference: number; continuity: number } {
  const practice = Math.min(100, Math.round((g.sessions / 50) * 100));
  const prefCount =
    (g.prefs.explanation !== 'standard' ? 1 : 0) +
    (g.prefs.cue !== 'as_needed' ? 1 : 0) +
    (g.prefs.praise !== 'normal' ? 1 : 0) +
    (hasPersona ? 1 : 0);
  const preference = Math.min(100, Math.round((prefCount / 4) * 100));
  const continuity = Math.min(100, Math.round((g.streakDays / 30) * 100));
  return { practice, preference, continuity };
}

const DEMO_FEEDBACK: Record<LangCode, string[]> = {
  ja: [
    'ゆっくり呼吸を続けましょう',
    '無理のない範囲で続けてください',
    '呼吸に意識を向けてみましょう',
    '急がず、自分のペースで',
    '現在はデモフィードバックです',
  ],
  en: [
    'Let\'s keep breathing slowly',
    'Continue within your comfortable range',
    'Bring awareness to your breath',
    'No rush, go at your own pace',
    'This is demo feedback for now',
  ],
  zh: [
    '请继续缓慢呼吸',
    '请在不要勉强的范围内继续',
    '把注意力放在呼吸上',
    '不要着急，按自己的节奏',
    '目前是演示反馈',
  ],
  ko: [
    '천천히 호흡을 계속해 봅시다',
    '무리하지 않는 범위에서 계속하세요',
    '호흡에 의식을 향해 보세요',
    '서두르지 말고 자신의 페이스로',
    '현재는 데모 피드백입니다',
  ],
};

const PREF_EXPLANATION_OPTIONS: { v: PrefExplanation; label: string }[] = [
  { v: 'short', label: '短め' },
  { v: 'standard', label: '標準' },
  { v: 'detailed', label: '詳しく' },
];
const PREF_CUE_OPTIONS: { v: PrefCue; label: string }[] = [
  { v: 'more', label: '多め' },
  { v: 'as_needed', label: '必要時' },
  { v: 'minimal', label: '最低限' },
];
const PREF_PRAISE_OPTIONS: { v: PrefPraise; label: string }[] = [
  { v: 'more', label: '多め' },
  { v: 'normal', label: '普通' },
  { v: 'less', label: '少なめ' },
];

function getRelationshipStage(sessions: number): { label: string; min: number; max: number } {
  if (sessions < 5) return { label: '出会ったばかり', min: 0, max: 5 };
  if (sessions < 20) return { label: 'Getting to know you', min: 5, max: 20 };
  if (sessions < 50) return { label: 'Personalized Teacher', min: 20, max: 50 };
  return { label: 'Deeply Personalized', min: 50, max: 100 };
}

function getAdaptMessages(prefs: AITeacherPrefs): string[] {
  const msgs: string[] = [];
  if (prefs.explanation === 'short') msgs.push('説明を短めにします');
  else if (prefs.explanation === 'detailed') msgs.push('説明を詳しくします');
  if (prefs.cue === 'minimal') msgs.push('声かけを必要最小限にします');
  else if (prefs.cue === 'more') msgs.push('声かけを多めにします');
  if (prefs.praise === 'more') msgs.push('励ましを少し多めにします');
  else if (prefs.praise === 'less') msgs.push('励ましを控えめにします');
  return msgs;
}

// ── Safety check ──

function isSafetyBlocked(safetyState: SafetyState | undefined | null): boolean {
  return safetyState === 'stop_and_refer';
}

function isSafetyCautioned(safetyState: SafetyState | undefined | null): boolean {
  return safetyState === 'caution';
}

// ── Rule-based chat (safety-modified) ──

interface ChatMessage {
  role: 'user' | 'teacher';
  text: string;
  isSafety?: boolean;
  knowledgeUsed?: boolean;
  knowledgeSource?: 'bm5' | 'yoga_knowledge' | 'mixed' | 'none';
  action?: TeacherResponseAction;
  /** 2026-12-19: 実践のボタンと「このまま会話で進める」を並べるため。 */
  actions?: TeacherResponseAction[];
}

function buildLocalContextFast(growth: AITeacherGrowth, sessionIntent?: ConversationContext, todayContext?: TodayContext, userId?: string, memorySummaryOverride?: MemorySummary): TeacherContext {
  const persona = loadPersona();
  const localLogs = loadLocalPracticeLogs();
  const records = localLogs.map((l) => ({
    practice_type: l.practice_type,
    duration_min: l.duration_min,
    created_at: l.created_at,
  }));
  const typeCounts: Record<string, number> = {};
  let totalDuration = 0;
  let durationCount = 0;
  let lastPracticeAt: string | undefined;
  for (const r of records) {
    typeCounts[r.practice_type] = (typeCounts[r.practice_type] ?? 0) + 1;
    if (r.duration_min) { totalDuration += r.duration_min; durationCount++; }
    if (!lastPracticeAt || r.created_at > lastPracticeAt) lastPracticeAt = r.created_at;
  }
  const favoriteTypes = Object.entries(typeCounts).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
  const averageDuration = durationCount > 0 ? Math.round(totalDuration / durationCount) : undefined;
  return {
    practiceSummary: {
      totalSessions: records.length,
      streakDays: growth.streakDays,
      recentTypes: records.slice(0, 10).map((r) => r.practice_type),
      favoriteTypes: favoriteTypes.length > 0 ? favoriteTypes : growth.favoriteTypes,
      averageDuration,
      lastPracticeAt,
    },
    preferences: {
      explanation: growth.prefs.explanation,
      cue: growth.prefs.cue,
      praise: growth.prefs.praise,
    },
    persona: persona ? {
      name: persona.name,
      personality: persona.personality,
      specialty: persona.specialty,
      teachingLanguage: persona.teachingLanguage,
    } : null,
    sessionIntent: sessionIntent ? {
      requestedMinutes: sessionIntent.requestedMinutes,
      requestedStyle: sessionIntent.requestedStyle,
      requestedType: sessionIntent.requestedType,
      userMessage: sessionIntent.lastUserMessage,
    } : undefined,
    memorySummary: memorySummaryOverride ?? summarizeMemory(loadLocalMemory()),
    todayContext: todayContext ?? emptyTodayContext(),
    userId,
  };
}

// ── Component ──

function resolvePosesFromProgram(prog: TodayProgram | null): ConcretePose[] {
  if (!prog || !prog.items || prog.items.length === 0) return [];
  const poses: ConcretePose[] = [];
  for (const item of prog.items) {
    if (item.practiceId) {
      const pose = getPoseById(item.practiceId);
      if (pose) {
        poses.push({ ...pose, defaultMinutes: item.durationMin });
        continue;
      }
    }
    const resolved = resolveConcretePoses(item.name);
    if (resolved.length > 0) {
      for (const p of resolved) {
        poses.push({ ...p, defaultMinutes: item.durationMin });
      }
    }
  }
  return poses;
}

export function MyAITeacherPage({ onBackHome, onOpenDiagnosis, onOpenMyPage, onOpenProYoga, latestDiagnosis, initialMinutes, initialPoseId, initialKnowledgeContext, entryTarget, openChat, onOpenTodayPractice, onOpenTrainYoga, onOpenLogin, chatRequest }: MyAITeacherPageProps) {
  const auth = useAuth();
  const [step, setStep] = useState<StepId>(openChat ? 'step5' : 'home');
  // Every step change (and the direct-chat entry) brings the opened step into view;
  // on a phone the step panel is far below the buttons that open it.
  const stepScrollArmed = useRef(Boolean(openChat));
  useEffect(() => {
    if (!stepScrollArmed.current) { stepScrollArmed.current = true; return; }
    if (step === 'home') return;
    // Right after the commit (no timer), so the page never moves while someone is already using the step.
    document.querySelector('.ai-teacher-step-panel')?.scrollIntoView({ block: 'start' });
  }, [step]);
  const [persona, setPersona] = useState<AITeacherPersona | null>(null);
  const [program, setProgram] = useState<TodayProgram | null>(null);
  const [growth, setGrowth] = useState<AITeacherGrowth>(loadGrowth());
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  // Opened from the AI先生 icon or 「AI先生と話す」: show only the conversation (greeting, a few starters, the input).
  // 「設定・記録」 brings back the full AI先生 page with its steps.
  const [chatFocus, setChatFocus] = useState(Boolean(openChat));
  // Tapping AI先生 again while this page shows the long view returns to the conversation (messages are kept).
  const lastChatRequest = useRef(chatRequest ?? 0);
  useEffect(() => {
    if (!chatRequest || chatRequest === lastChatRequest.current) return;
    lastChatRequest.current = chatRequest;
    setChatFocus(true);
    setStep('step5');
  }, [chatRequest]);
  const [practiceActive, setPracticeActive] = useState(false);
  // 2026-12-17: 実践のあとに一言だけ聞く。合っていたかどうかを記録に残し、
  // 次に出す長さや強さを寄せていく手がかりにする。任意。
  const [practiceFit, setPracticeFit] = useState<PracticeFit | null>(null);
  const [practiceType, setPracticeType] = useState<'asana' | 'pranayama' | 'dhyana' | 'sequence' | 'program' | null>(null);
  const [activePracticeName, setActivePracticeName] = useState<string | null>(null);
  const [selectedSequenceId, setSelectedSequenceId] = useState<string | null>(null);
  const [selectedMeditationId, setSelectedMeditationId] = useState<string | null>(null);
  const [selectedBreathworkId, setSelectedBreathworkId] = useState<string | null>(null);
  const [directPractice, setDirectPractice] = useState<{ id: string; type: 'asana' | 'pranayama' | 'dhyana' } | null>(null);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [moodBefore, setMoodBefore] = useState<string>('');
  const [moodAfter, setMoodAfter] = useState<string>('');
  const [practiceNote, setPracticeNote] = useState<string>('');
  const [cloudLogs, setCloudLogs] = useState<PracticeLog[]>([]);
  const [practiceDuration, setPracticeDuration] = useState<number>(10);
  const [localLogs, setLocalLogs] = useState<LocalPracticeLog[]>(loadLocalPracticeLogs());
  const [saveStatus, setSaveStatus] = useState<string>('');
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'cloud_saved' | 'local_pending' | 'error'>('idle');

  const practiceCount = auth.user ? cloudLogs.length : localLogs.length;
  const mergedLogs = useMemo(() => {
    const cloudSessionIds = new Set(cloudLogs.map((l) => l.practice_session_id).filter((id): id is string => !!id));
    const pendingLocal = localLogs.filter((l) => l.practice_session_id && !cloudSessionIds.has(l.practice_session_id));
    return [...cloudLogs, ...pendingLocal] as (PracticeLog | LocalPracticeLog)[];
  }, [cloudLogs, localLogs]);
  const [conversationContext, setConversationContext] = useState<ConversationContext>({});

  useEffect(() => {
    if (initialMinutes) {
      setConversationContext((prev) => ({ ...prev, requestedMinutes: initialMinutes }));
    }
  }, [initialMinutes]);
  const [todayPlan, setTodayPlan] = useState<TodayPlanWithKnowledge | null>(null);
  const [knowledgeExplanation, setKnowledgeExplanation] = useState<KnowledgeExplanation | null>(null);
  const [knowledgeLoading, setKnowledgeLoading] = useState(false);
  const [sessionSafetyBlocked, setSessionSafetyBlocked] = useState(() => {
    const saved = loadSessionSafety();
    return saved?.holdActive ?? false;
  });
  const testPlanParam = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('testPlan') : null;
  const testPlanMode = testPlanParam === 'knowledge-k6';
  const testPlanCompositeMode = testPlanParam === 'knowledge-k6-composite';
  const [teacherContext, setTeacherContext] = useState<TeacherContext | null>(null);
  const [todayContext, setTodayContext] = useState<TodayContext>(emptyTodayContext());
  const [showTodayCheck, setShowTodayCheck] = useState(false);
  const [todayCheckResult, setTodayCheckResult] = useState<'none' | 'mild' | 'pain' | 'unknown' | null>(null);
  const [memoryLoaded, setMemoryLoaded] = useState(false);
  const [memoryConcerns, setMemoryConcerns] = useState<string[]>([]);
  // The member's own memory (account when logged in), so the conversation knows it before a program is generated.
  const [memorySummary, setMemorySummary] = useState<MemorySummary | null>(null);
  const todayCheckRef = useRef<HTMLDivElement>(null);
  const [nextSuggestion, setNextSuggestion] = useState<NextSuggestion | null>(loadNextSuggestion());
  const [showContextSignals, setShowContextSignals] = useState(false);
  const [showExampleGuide, setShowExampleGuide] = useState(false);
  const [concretePosesOverride, setConcretePosesOverride] = useState<ConcretePose[] | null>(null);
  const concretePoses = useMemo(() => {
    if (concretePosesOverride) return concretePosesOverride;
    return resolvePosesFromProgram(program);
  }, [concretePosesOverride, program]);
  const [currentPoseIdx, setCurrentPoseIdx] = useState(0);
  const [practiceMode, setPracticeMode] = useState<'single' | 'program'>('program');
  const [posePhase, setPosePhase] = useState<'list' | 'guide' | 'active' | 'done'>('list');
  const [poseElapsedTotal, setPoseElapsedTotal] = useState(0);
  const poseGuideRef = useRef<HTMLDivElement>(null);
  const activePracticeRef = useRef<HTMLDivElement>(null);
  const [showMemorySummary, setShowMemorySummary] = useState(false);
  const [dryRunInput, setDryRunInput] = useState('');
  const [dryRunResult, setDryRunResult] = useState<DryRunResult | null>(null);
  const [dryRunLoading, setDryRunLoading] = useState(false);
  const dryRunMode = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('testPlan') === 'llm-dry-run';

  useEffect(() => {
    if (auth.user) {
      getPracticeLogs(auth.user.id).then(({ data }) => {
        if (data) setCloudLogs(data);
      });
    }
  }, [auth.user]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setMemoryLoaded(false);
      const allowed = await memoryAllowed(auth.user?.id ?? null);
      const entries = allowed ? await getMemory(auth.user?.id ?? null) : [];
      if (cancelled) return;
      const summary = summarizeMemory(entries);
      setMemoryConcerns(summary.activeConcerns);
      setMemorySummary(allowed ? summary : null);
      setMemoryLoaded(true);
    })();
    return () => { cancelled = true; };
  }, [auth.user]);

  // Persona form state
  const [editingPersona, setEditingPersona] = useState(false);
  const [formName, setFormName] = useState('');
  const [formAvatar, setFormAvatar] = useState('🧘');
  const [formPersonality, setFormPersonality] = useState('gentle');
  const [formSpecialty, setFormSpecialty] = useState('pranayama');
  const [formUiLang, setFormUiLang] = useState<LangCode>('ja');
  const [formTeachingLang, setFormTeachingLang] = useState<LangCode>('ja');
  const [demoMsgIdx, setDemoMsgIdx] = useState(0);
  const [chatTyping, setChatTyping] = useState(false);
  const [practiceEntrySource, setPracticeEntrySource] = useState<StepId | null>(null);
  const [selectedGuide, setSelectedGuide] = useState<PracticeGuide | null>(null);
  const [practicePhase, setPracticePhase] = useState<'guide' | 'active' | 'done'>('guide');
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerPhaseIdx, setTimerPhaseIdx] = useState(0);
  const [timerRemaining, setTimerRemaining] = useState(0);
  const [timerRound, setTimerRound] = useState(1);
  const [sessionStartedAt, setSessionStartedAt] = useState<number | null>(null);
  const [simpleTimerRemaining, setSimpleTimerRemaining] = useState(0);
  const [practiceAborted, setPracticeAborted] = useState(false);
  const [practiceSessionId, setPracticeSessionId] = useState<string | null>(null);
  const [isSavingPractice, setIsSavingPractice] = useState(false);
  const [isRetryingSync, setIsRetryingSync] = useState(false);
  const syncInProgressRef = useRef(false);
  const [voiceGuideOn, setVoiceGuideOn] = useState(true);
  const [practicePaused, setPracticePaused] = useState(false);
  const [practiceFinishing, setPracticeFinishing] = useState(false);
  const [asanaVisualStage, setAsanaVisualStage] = useState<string | null>(null);
  const [bilateralSide, setBilateralSide] = useState<'right' | 'left'>('right');
  const [currentSubtitle, setCurrentSubtitle] = useState('');
  const asanaRuntimeRef = useRef<ReturnType<typeof createPracticeAudioRuntime> | null>(null);
  const asanaClockRuntimeRef = useRef<AsanaClockRuntime | null>(null);
  const simpleTimerStartRef = useRef<number>(0);
  const simpleTimerTotalRef = useRef<number>(0);
  const ttsAvailable = isTTSAvailable();
  const voiceEngine = getVoiceGuideEngine();
  useEffect(() => () => {
    asanaRuntimeRef.current?.dispose();
    asanaClockRuntimeRef.current?.dispose();
    voiceEngine.stop();
  }, [voiceEngine]);
  const [engineType, setEngineType] = useState<EngineType>(voiceEngine.type);
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>('stopped');
  const [voiceName, setVoiceName] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceDiag, setVoiceDiag] = useState<{ voicesCount: number; jaCount: number; lastEvent: string | null; errorCode: string | null; speaking: boolean; pending: boolean; paused: boolean }>({ voicesCount: 0, jaCount: 0, lastEvent: null, errorCode: null, speaking: false, pending: false, paused: false });

  const refreshVoiceDiag = useCallback(() => {
    const synth = isTTSAvailable() ? window.speechSynthesis : null;
    if (synth) {
      const voices = synth.getVoices();
      const jaCount = voices.filter((v) => v.lang === 'ja-JP' || v.lang.startsWith('ja')).length;
      setVoiceDiag((prev) => ({
        voicesCount: voices.length,
        jaCount,
        lastEvent: prev.lastEvent,
        errorCode: prev.errorCode,
        speaking: synth.speaking,
        pending: synth.pending,
        paused: synth.paused,
      }));
    }
    setEngineType(voiceEngine.type);
    const s = voiceEngine.getStatus();
    setVoiceStatus(s.status);
    setVoiceName(s.voiceName);
    setVoiceError(s.error);
  }, [voiceEngine]);

  const handleTestVoice = useCallback(() => {
    unlockAudioContext();
    voiceEngine.speak('AI先生の音声ガイドです。');
    setVoiceDiag((prev) => ({ ...prev, lastEvent: 'speak', errorCode: null }));
    refreshVoiceDiag();
  }, [voiceEngine, refreshVoiceDiag]);

  useEffect(() => {
    refreshVoiceDiag();
    if (!isTTSAvailable()) return;
    const handler = () => refreshVoiceDiag();
    window.speechSynthesis.addEventListener('voiceschanged', handler);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', handler);
  }, [refreshVoiceDiag]);

  useEffect(() => {
    preloadVoiceKeys(ALL_VOICE_KEYS);
  }, []);

  useEffect(() => {
    const p = loadPersona();
    setPersona(p);
    if (p) {
      setFormName(p.name);
      setFormAvatar(p.avatar);
      setFormPersonality(p.personality);
      setFormSpecialty(p.specialty);
      setFormUiLang(p.uiLanguage);
      setFormTeachingLang(p.teachingLanguage);
    }
    const savedSession = loadTodayContextSession<TodayContext>();
    const savedTodayCtx = savedSession?.todayContext ?? null;
    const restoredCheckResult = savedSession?.todayCheckResult ?? null;
    if (savedTodayCtx) {
      setTodayContext(savedTodayCtx);
      if (restoredCheckResult === 'none' || restoredCheckResult === 'mild' || restoredCheckResult === 'pain' || restoredCheckResult === 'unknown') {
        setTodayCheckResult(restoredCheckResult);
      }
    }
    const saved = loadTodayProgram();
    if (saved) {
      const restoredSig = computeTodayContextSignature({
        todayCheckResult: restoredCheckResult as 'none' | 'pain' | 'unknown' | null,
        requestedMode: savedTodayCtx?.requestedMode ?? null,
        selectionResolved: savedTodayCtx?.selectionResolved ?? false,
        availableMinutes: savedTodayCtx?.availableMinutes ?? null,
        intensityPreference: savedTodayCtx?.intensityPreference ?? null,
        mood: savedTodayCtx?.mood ?? null,
      });
      if (saved.todayContextSignature && saved.todayContextSignature === restoredSig) {
        setProgram(saved);
      } else {
        try { localStorage.removeItem('todayYoga'); } catch { /* ignore */ }
      }
    }
  }, []);

  useEffect(() => {
    saveTodayContextSession(todayContext, todayCheckResult);
  }, [todayContext, todayCheckResult]);

  const safetyBlocked = isSafetyBlocked(latestDiagnosis?.safety_state) || sessionSafetyBlocked;
  const safetyCautioned = isSafetyCautioned(latestDiagnosis?.safety_state);

  const planGateVerdict: PlanGateVerdict = getPlanGate({
    memoryLoaded,
    hasMemoryConcerns: memoryConcerns.length > 0,
    todayCheckResult,
    requestedMode: todayContext.requestedMode,
    safetyBlocked,
    selectionResolved: todayContext.selectionResolved,
  });

  const planGenerationBlocked = !gateVerdictAllowsGeneration(planGateVerdict);

  const practiceEntryVerdict: PracticeEntryVerdict = getPracticeEntryGate({
    memoryLoaded,
    hasMemoryConcerns: memoryConcerns.length > 0,
    todayCheckResult,
    selectionResolved: todayContext.selectionResolved,
    safetyBlocked,
  });

  const practiceEntryBlocked = !practiceEntryAllows(practiceEntryVerdict);

  const cameraAvailable = step === 'step6' && !safetyBlocked && !practiceEntryBlocked && (
    (posePhase === 'guide' && practicePhase === 'guide' && !!concretePoses[currentPoseIdx]) ||
    (practicePhase === 'active' && posePhase !== 'done' &&
      !(practiceType === 'dhyana' && selectedMeditationId) &&
      !(practiceType === 'pranayama' && selectedBreathworkId))
  );
  const camera = useCameraMirror(cameraAvailable);
  const cameraOn = camera.on;
  const cameraFacingMode = camera.state.facing;

  // Demo feedback rotation during active practice (adapted by prefs)
  useEffect(() => {
    if (!cameraOn || !practiceActive) return;
    const lang = persona?.teachingLanguage ?? 'ja';
    let msgs = [...(DEMO_FEEDBACK[lang] ?? DEMO_FEEDBACK.ja)];
    if (growth.prefs.cue === 'minimal') {
      msgs = msgs.filter((_, i) => i % 2 === 0);
    }
    if (growth.prefs.cue === 'more') {
      msgs = [...msgs, 'その調子です', 'ゆっくり深く'];
    }
    if (msgs.length === 0) msgs = [DEMO_FEEDBACK.ja[0]];
    const intervalMs = growth.prefs.cue === 'minimal' ? 8000 : growth.prefs.cue === 'more' ? 3500 : 5000;
    const interval = setInterval(() => {
      setDemoMsgIdx((prev) => (prev + 1) % msgs.length);
    }, intervalMs);
    return () => clearInterval(interval);
  }, [cameraOn, practiceActive, persona, growth.prefs.cue]);


  const todayContextSignature = computeTodayContextSignature({
    todayCheckResult,
    requestedMode: todayContext.requestedMode,
    selectionResolved: todayContext.selectionResolved,
    availableMinutes: todayContext.availableMinutes,
    intensityPreference: todayContext.intensityPreference,
    mood: todayContext.mood,
  });

  const planIsStale = isPlanStale(program?.todayContextSignature, todayContextSignature);

  const invalidatePlan = useCallback(() => {
    setProgram(null);
    setConcretePosesOverride(null);
    setCurrentPoseIdx(0);
    setPosePhase('list');
    setPracticePhase('guide');
    try { localStorage.removeItem('todayYoga'); } catch { /* ignore */ }
  }, []);

  const canEnterPracticeStep = useCallback(() => {
    if (safetyBlocked || practiceEntryBlocked) return false;
    if (planIsStale) return false;
    if (!program) return false;
    return true;
  }, [safetyBlocked, practiceEntryBlocked, planIsStale, program]);

  const canStartDirectPractice = useCallback(() => {
    if (safetyBlocked || practiceEntryBlocked) return false;
    return true;
  }, [safetyBlocked, practiceEntryBlocked]);

  const handleShowTodayCheck = useCallback(() => {
    setShowTodayCheck(true);
    setTimeout(() => {
      todayCheckRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  }, []);

  const handleGenerateProgram = useCallback(async (overrideToday?: TodayContext) => {
    if (safetyBlocked) return;
    const effectiveToday = overrideToday ?? todayContext;
    const verdict = getPlanGate({
      memoryLoaded,
      hasMemoryConcerns: memoryConcerns.length > 0,
      todayCheckResult: effectiveToday.todayPain ? 'pain' : todayCheckResult,
      requestedMode: effectiveToday.requestedMode,
      safetyBlocked,
      selectionResolved: effectiveToday.selectionResolved,
    });
    if (!gateVerdictAllowsGeneration(verdict)) return;
    const ctx = await buildTeacherContext(auth.user?.id ?? null, growth, conversationContext, effectiveToday);
    setTeacherContext(ctx);
    let plan;
    if (testPlanMode) {
      plan = {
        title: 'K6受入テストプラン',
        summary: 'Knowledge連携確認用テストプラン',
        totalMinutes: 7,
        items: [
          { type: 'pranayama' as const, name: '腹式呼吸', minutes: 3 },
          { type: 'asana' as const, name: 'ブジャンガーサナ', minutes: 3 },
          { type: 'dhyana' as const, name: '瞑想', minutes: 1 },
        ],
        adaptationNotes: [],
        sourceSignals: ['testPlan=knowledge-k6'],
      };
    } else if (testPlanCompositeMode) {
      plan = {
        title: 'K6.3.1複合practiceテストプラン',
        summary: '複合practice 2リンク確認用テストプラン',
        totalMinutes: 7,
        items: [
          { type: 'asana' as const, name: '山のポーズから立ち木のポーズ', minutes: 3 },
          { type: 'pranayama' as const, name: '腹式呼吸', minutes: 3 },
          { type: 'dhyana' as const, name: '瞑想', minutes: 1 },
        ],
        adaptationNotes: [],
        sourceSignals: ['testPlan=knowledge-k6-composite'],
      };
    } else {
      plan = generateTodayPlan(ctx);
    }
    const planWithKnowledge = await attachKnowledgeToTodayPlan(plan);
    setTodayPlan(planWithKnowledge);
    const contextSnapshot = effectiveToday;
    const snapshotSignature = computeTodayContextSignature({
      todayCheckResult: contextSnapshot.todayPain ? 'pain' : todayCheckResult,
      requestedMode: contextSnapshot.requestedMode,
      selectionResolved: contextSnapshot.selectionResolved,
      availableMinutes: contextSnapshot.availableMinutes,
      intensityPreference: contextSnapshot.intensityPreference,
      mood: contextSnapshot.mood,
    });
    const newProgram: TodayProgram = {
      items: plan.items.map((i) => ({ name: i.name, type: i.type, durationMin: i.minutes, practiceId: i.practiceId, sequenceId: i.sequenceId })),
      generatedAt: new Date().toISOString(),
      basedOn: (testPlanMode || testPlanCompositeMode) ? 'default' : (ctx.practiceSummary.totalSessions > 0 ? 'history' : 'default'),
      todayContextSignature: snapshotSignature,
    };
    setProgram(newProgram);
    saveTodayProgram(newProgram);
    setConcretePosesOverride(null);
    setCurrentPoseIdx(0);
    setPosePhase('list');
    setStep('step2');
  }, [safetyBlocked, memoryLoaded, memoryConcerns, auth.user, growth, conversationContext, testPlanMode, testPlanCompositeMode, todayContext, todayCheckResult]);

  const handleSavePersona = useCallback(() => {
    const newPersona: AITeacherPersona = {
      name: formName || 'MAYA',
      avatar: formAvatar,
      personality: formPersonality,
      specialty: formSpecialty,
      uiLanguage: formUiLang,
      teachingLanguage: formTeachingLang,
      createdAt: persona?.createdAt ?? new Date().toISOString(),
    };
    savePersona(newPersona);
    setPersona(newPersona);
    setEditingPersona(false);
  }, [formName, formAvatar, formPersonality, formSpecialty, formUiLang, formTeachingLang, persona]);

  const handleDryRun = useCallback(async () => {
    if (!dryRunInput.trim()) return;
    setDryRunLoading(true);
    setDryRunResult(null);
    const dryRunPersona: LLMPersona | null = persona ? {
      name: persona.name,
      personality: persona.personality,
      specialty: persona.specialty,
      teachingLanguage: persona.teachingLanguage,
    } : null;
    const dryRunSessionContext: LLMSessionContext = {
      requestedMinutes: conversationContext.requestedMinutes ?? null,
      requestedType: conversationContext.requestedType ?? null,
      requestedStyle: conversationContext.requestedStyle ?? null,
      explanationPreference: growth.prefs.explanation,
      cuePreference: growth.prefs.cue,
      praisePreference: growth.prefs.praise,
      practiceSummary: {
        totalSessions: growth.sessions,
        favoriteTypes: growth.favoriteTypes,
        preferredStyle: growth.preferredStyle,
      },
    };
    const result = await runLLMRequestDryRun({
      userMessage: dryRunInput.trim(),
      isLoggedIn: !!auth.user,
      persona: dryRunPersona,
      sessionContext: dryRunSessionContext,
    });
    setDryRunResult(result);
    setDryRunLoading(false);
  }, [dryRunInput, auth.user, persona, growth, conversationContext]);

  const handleSendChat = useCallback((override?: unknown) => {
    const sendText = typeof override === 'string' ? override : chatInput;
    if (!sendText.trim() || chatTyping) return;
    const userMsg: ChatMessage = { role: 'user', text: sendText };
    // Build conversation turns from existing chat history (before adding new message)
    const turns = buildConversationTurns(chatMessages);
    setChatMessages((prev) => [...prev, userMsg]);
    setChatInput('');
    setChatTyping(true);
    const delay = 150 + Math.random() * 150;
    setTimeout(async () => {
      // Never reuse a context made before login or for a previous account.
      const ctx = teacherContext?.userId === auth.user?.id
        ? (teacherContext ?? buildLocalContextFast(growth, conversationContext, todayContext, auth.user?.id, memorySummary ?? undefined))
        : buildLocalContextFast(growth, conversationContext, todayContext, auth.user?.id, memorySummary ?? undefined);
      try {
        const contextWithSafety: ConversationContext = {
          ...conversationContext,
          safetyHoldActive: sessionSafetyBlocked || conversationContext.safetyHoldActive,
          safetyActiveSignals: sessionSafetyBlocked ? (loadSessionSafety()?.activeSignals ?? conversationContext.safetyActiveSignals ?? ['pain']) : conversationContext.safetyActiveSignals,
        };
        const response = await generateTeacherResponse(ctx, userMsg.text, contextWithSafety, turns);
        const dbg = getLastBM5Debug();
        const routerDbg = getLastRouterDebug();
        if (auth.profile?.is_admin && dbg) {
          const trace = `[BM5 trace] raw="${dbg.rawInput}" norm="${dbg.normalizedQuery}" domain=${dbg.domain} matchedIds=[${dbg.matchedIds.join(',')}] source=${dbg.knowledgeSource} count=${dbg.resultCount}`;
          console.log(trace);
        }
        if (auth.profile?.is_admin && routerDbg) {
          console.log('[Router]', `raw="${routerDbg.rawInput}" norm="${routerDbg.normalizedInput}" safety=${routerDbg.safetyResult} intent=${routerDbg.intent} source=${routerDbg.responseSource}`);
        }
        if (response.updatedContext) {
          setConversationContext(response.updatedContext);
        }
        const reply: ChatMessage = {
          role: 'teacher',
          text: response.text,
          isSafety: response.isSafety,
          knowledgeUsed: response.knowledgeUsed,
          knowledgeSource: response.knowledgeSource,
          action: response.action,
          actions: response.actions,
        };
        setChatMessages((prev) => [...prev, reply]);
        setChatTyping(false);
        if (response.isSafety) {
          setSessionSafetyBlocked(true);
          const activeSignals = response.safetyActiveSignals ?? response.updatedContext?.safetyActiveSignals ?? ['pain'];
          saveSessionSafety({ version: 2, holdActive: true, activeSignals: activeSignals as SessionSafetyState['activeSignals'], status: 'caution', updatedAt: Date.now() });
        }
        if (response.safetyReleased) {
          setSessionSafetyBlocked(false);
          clearSessionSafety();
        }
      } catch {
        const name = persona?.name ?? 'AI先生';
        const reply: ChatMessage = {
          role: 'teacher',
          text: `${name}です。うまく応答を作れませんでした。もう一度送ってください。`,
        };
        setChatMessages((prev) => [...prev, reply]);
        setChatTyping(false);
      }
    }, delay);
  }, [chatInput, chatTyping, chatMessages, persona, teacherContext, growth, conversationContext, todayContext, sessionSafetyBlocked, auth.user, auth.profile?.is_admin]);

  const handlePracticeAction = useCallback((action: TeacherResponseAction) => {
    if (action.type === 'open_train_yoga') { onOpenTrainYoga?.(); return; }
    // 2026-12-20: 未ログインで教材の解説を求められたとき、ログインへ進めるようにした。
    if (action.type === 'open_login') { onOpenLogin?.(); return; }
    // 2026-12-19: 録音ガイドに入らず、会話のまま一段ずつ進めたい人のための行き先。
    if (action.type === 'continue_in_chat') { handleSendChat('このまま会話で進めたい'); return; }
    // targetId を持たないので、下の targetId 必須の分岐より前に処理する。
    if (action.type === 'open_today_plan') { setPracticeEntrySource('step5'); setStep('step2'); return; }
    if (!action.targetId) return;
    setPracticeEntrySource('step5');
    // handlePracticeAction body continues below
    if (action.type === 'start_pose') {
      const pose = getPoseById(action.targetId);
      if (pose) {
        setConcretePosesOverride([{ ...pose, defaultMinutes: pose.defaultMinutes }]);
        setPracticeType('asana');
        setActivePracticeName(pose.name);
        setSelectedGuide(null);
        setPracticePhase('guide');
        setPosePhase('list');
        setPracticeMode('single');
        setPoseElapsedTotal(0);
        setStep('step6');
      }
    } else if (action.type === 'start_breathwork') {
      unlockAudioContext();
      setSelectedBreathworkId(action.targetId);
      setDirectPractice({ id: action.targetId, type: 'pranayama' });
      setPracticeType('pranayama');
      setActivePracticeName(getBreathworkEntry(action.targetId)?.nameJa ?? '呼吸法');
      setPracticePhase('active');
      setPracticeActive(true);
      setPracticeAborted(false);
      setPracticeSessionId(crypto.randomUUID());
      setStep('step6');
    } else if (action.type === 'start_meditation') {
      setSelectedMeditationId(action.targetId);
      setPracticeType('dhyana');
      setActivePracticeName(getMeditationEntry(action.targetId)?.nameJa ?? '瞑想');
      setPracticePhase('active');
      setPracticeActive(true);
      setPracticeAborted(false);
      setPracticeSessionId(crypto.randomUUID());
      setStep('step6');
    } else if (action.type === 'start_sequence') {
      setPracticeType('sequence');
      setSelectedSequenceId('surya-namaskar-ayush');
      setActivePracticeName(getSequenceEntry('surya-namaskar-ayush')?.shortNameJa ?? '太陽礼拝');
      setSelectedMeditationId(null);
      setSelectedBreathworkId(null);
      setDirectPractice(null);
      setPracticePhase('guide');
      setPosePhase('list');
      setStep('step6');
    }
  }, [onOpenTrainYoga, onOpenLogin, handleSendChat]);

  useEffect(() => {
    if (!timerRunning || practicePaused || simpleTimerTotalRef.current === 0) return;
    const tick = window.setInterval(() => {
      const elapsed = (Date.now() - simpleTimerStartRef.current) / 1000;
      const remaining = Math.max(0, simpleTimerTotalRef.current - elapsed);
      setSimpleTimerRemaining(Math.ceil(remaining));
      const currentPose = concretePoses[currentPoseIdx];
      if (currentPose?.id === 'vrksasana' && asanaRuntimeRef.current) {
        setSimpleTimerRemaining(asanaRuntimeRef.current.holdRemainingSeconds);
        return;
      }
      if (currentPose?.bilateral) {
        setBilateralSide(remaining <= currentPose.bilateral.switchAtRemainingSec ? 'left' : 'right');
      }
    }, 100);
    return () => window.clearInterval(tick);
  }, [timerRunning, practicePaused, concretePoses, currentPoseIdx]);

  const getPracticeReturnStep = useCallback((): StepId => {
    if (practiceEntrySource && practiceEntrySource !== 'step6') return practiceEntrySource;
    return 'home';
  }, [practiceEntrySource]);



  useEffect(() => {
    if (practicePhase !== 'active') return;
    const raf = requestAnimationFrame(() => {
      activePracticeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return () => cancelAnimationFrame(raf);
  }, [practicePhase]);





  const selectAsanaForPractice = useCallback((idx: number) => {
    asanaClockRuntimeRef.current?.dispose();
    asanaClockRuntimeRef.current = null;
    asanaRuntimeRef.current?.dispose();
    asanaRuntimeRef.current = null;
    voiceEngine.stop();
    setTimerRunning(false);
    setPracticePaused(false);
    setPracticeFinishing(false);
    setPracticeActive(false);
    setPracticePhase('guide');
    setPosePhase('guide');
    setCurrentSubtitle('');
    setAsanaVisualStage(null);
    setBilateralSide('right');
    setPracticeAborted(false);
    setSessionStartedAt(null);
    setSelectedBreathworkId(null);
    setSelectedMeditationId(null);
    setDirectPractice(null);
    setSelectedGuide(null);
    setSaveStatus('');
    setSaveState('idle');
    setCurrentPoseIdx(idx);
    const pose = concretePoses[idx];
    if (pose) {
      setActivePracticeName(pose.name);
      setSimpleTimerRemaining(pose.defaultMinutes * 60);
      simpleTimerTotalRef.current = pose.defaultMinutes * 60;
      simpleTimerStartRef.current = 0;
    }
    setTimeout(() => {
      poseGuideRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  }, [voiceEngine, concretePoses]);

  const handleAbortPractice = useCallback(() => {
    asanaRuntimeRef.current?.dispose();
    asanaRuntimeRef.current = null;
    asanaClockRuntimeRef.current?.dispose();
    asanaClockRuntimeRef.current = null;
    setTimerRunning(false);
    setTimerPhaseIdx(0);
    setTimerRound(1);
    setSimpleTimerRemaining(0);
    setPracticeAborted(true);
    setPracticeActive(false);
    setPracticePhase('guide');
    setPosePhase('guide');
    setPoseElapsedTotal(0);
    setPracticeMode('program');
    setSelectedGuide(null);
    setPracticeType(null);
    setActivePracticeName(null);
    setMoodBefore('');
    setMoodAfter('');
    setPracticeNote('');
    setSessionStartedAt(null);
    setPracticeSessionId(null);
    setPracticePaused(false);
    setPracticeFinishing(false);
    setAsanaVisualStage(null);
    voiceEngine.stop();
    setCurrentSubtitle('');
    const ret = getPracticeReturnStep();
    setStep(ret);
    setPracticeEntrySource(null);
  }, [voiceEngine, getPracticeReturnStep]);

  const handlePracticeBack = useCallback(() => {
    if (practiceActive && practicePhase === 'active') {
      setShowExitConfirm(true);
    } else {
      confirmPracticeExit();
    }
  }, [practiceActive, practicePhase]);

  const confirmPracticeExit = useCallback(() => {
    asanaRuntimeRef.current?.dispose();
    asanaRuntimeRef.current = null;
    asanaClockRuntimeRef.current?.dispose();
    asanaClockRuntimeRef.current = null;
    setShowExitConfirm(false);
    setTimerRunning(false);
    setPracticeActive(false);
    setPracticePhase('guide');
    setActivePracticeName(null);
    setPosePhase('list');
    setPracticeAborted(true);
    setPracticePaused(false);
    setPracticeFinishing(false);
    setPracticeMode('program');
    setAsanaVisualStage(null);
    voiceEngine.stop();
    setCurrentSubtitle('');
    if (selectedBreathworkId) {
      setSelectedBreathworkId(null);
      setDirectPractice(null);
    }
    if (selectedMeditationId) {
      setSelectedMeditationId(null);
      setDirectPractice(null);
    }
    setPoseElapsedTotal(0);
    setSessionStartedAt(null);
    setPracticeSessionId(null);
    const ret = getPracticeReturnStep();
    setStep(ret);
    setPracticeEntrySource(null);
  }, [voiceEngine, selectedBreathworkId, selectedMeditationId, getPracticeReturnStep]);

  useEffect(() => {
    if (step !== 'step6') return;
    history.pushState({ step6: true }, '');
    const onPop = () => {
      if (practiceActive && practicePhase === 'active') {
        setShowExitConfirm(true);
        history.pushState({ step6: true }, '');
      } else {
        confirmPracticeExit();
        setStep(getPracticeReturnStep());
      }
    };
    window.addEventListener('popstate', onPop);
    return () => {
      window.removeEventListener('popstate', onPop);
    };
  }, [step, practiceActive, practicePhase, confirmPracticeExit, getPracticeReturnStep]);

  const startVoiceGuide = useCallback((pose: ConcretePose) => {
    if (!voiceGuideOn) return;
    unlockAudioContext();
    asanaRuntimeRef.current?.dispose();
    asanaClockRuntimeRef.current?.dispose();
    const catalogEntry = getCatalogEntry(pose.id);
    if (!catalogEntry) return;

    const CLOCK_RUNTIME_POSES = new Set(['tadasana', 'catcow']);
    if (CLOCK_RUNTIME_POSES.has(pose.id)) {
      const durationMs = pose.defaultMinutes * 60 * 1000;
      const timeline = buildAsanaClockTimeline(catalogEntry, pose.defaultMinutes);
      const allKeys = timeline.map((c) => c.audioKey).filter((k): k is string => !!k);
      if (allKeys.length > 0) preloadVoiceKeys(allKeys);
      setAsanaVisualStage(null);
      const clock = new AsanaClockRuntime();
      asanaClockRuntimeRef.current = clock;
      clock.start(
        {
          poseId: pose.id,
          durationMs,
          timeline,
          onSubtitle: (text) => setCurrentSubtitle(text),
          onVisualStage: (stage) => setAsanaVisualStage(stage),
          onComplete: () => {
            const poseDurationSec = pose.defaultMinutes * 60;
            setPoseElapsedTotal((t) => t + poseDurationSec);
            setPracticeDuration(Math.max(1, Math.round(poseDurationSec / 60)));
            setPracticePhase('done');
            setTimerRunning(false);
            setCurrentSubtitle('');
            setAsanaVisualStage(null);
          },
        },
        (info) => {
          setSimpleTimerRemaining(Math.ceil(info.remainingMs / 1000));
          setPracticeFinishing(info.finishing);
        },
      );
      return;
    }

    const cues = buildAsanaCues(catalogEntry, pose.defaultMinutes);
    const allKeys = cues.map((c) => c.audioKey).filter((k): k is string => !!k);
    if (allKeys.length > 0) preloadVoiceKeys(allKeys);
    const handleAsanaEvent = (event: RuntimeEvent) => {
      if (event.type === 'subtitle') {
        setCurrentSubtitle(event.subtitle ?? '');
      } else if (event.type === 'phaseChange' && (event.phase === 'right' || event.phase === 'left')) {
        setBilateralSide(event.phase);
      } else if (event.type === 'complete') {
        const poseDurationSec = pose.id === 'vrksasana' ? Math.round(asanaRuntimeRef.current?.elapsedSeconds ?? pose.defaultMinutes * 60) : pose.defaultMinutes * 60;
        setPoseElapsedTotal((t) => t + poseDurationSec);
        setPracticeDuration(Math.max(1, Math.round(poseDurationSec / 60)));
        setPracticePhase('done');
        voiceEngine.stop();
        setCurrentSubtitle('');
      } else if (event.type === 'stateChange' && event.state === 'completed') {
        setPracticePhase('done');
      }
    };
    const runtime = createPracticeAudioRuntime();
    runtime.setSource('practice_audio_runtime');
    runtime.addListener(handleAsanaEvent);
    asanaRuntimeRef.current = runtime;
    runtime.start({ practiceId: pose.id, cues, totalDurationSec: pose.defaultMinutes * 60 });
  }, [voiceGuideOn, voiceEngine, sessionStartedAt]);

  const handlePausePractice = useCallback(() => {
    const elapsed = simpleTimerStartRef.current > 0 ? (Date.now() - simpleTimerStartRef.current) / 1000 : 0;
    const remaining = Math.max(0, simpleTimerTotalRef.current - elapsed);
    simpleTimerTotalRef.current = remaining;
    setTimerRunning(false);
    setPracticePaused(true);
    asanaRuntimeRef.current?.pause();
    asanaClockRuntimeRef.current?.pause();
  }, []);

  const handleResumePractice = useCallback(() => {
    unlockAudioContext();
    simpleTimerStartRef.current = Date.now();
    setTimerRunning(true);
    setPracticePaused(false);
    setPracticeFinishing(false);
    setAsanaVisualStage(null);
    asanaRuntimeRef.current?.resume();
    asanaClockRuntimeRef.current?.resume();
  }, []);

  const handleCompletePractice = useCallback(async () => {
    if (!practiceType || practicePhase !== 'done' || practiceAborted || isSavingPractice) return;
    setIsSavingPractice(true);
    setSaveState('saving');
    const isProgram = practiceMode === 'program' && concretePoses.length > 1;
    const practiceName = isProgram ? '今日のプログラム' : (activePracticeName ?? selectedGuide?.name ?? program?.items.find((i) => i.type === practiceType)?.name ?? '実践');
    const startedAt = simpleTimerStartRef.current || sessionStartedAt;
    const totalElapsedSec = poseElapsedTotal > 0 ? poseElapsedTotal : (startedAt ? Math.max(1, Math.round((Date.now() - startedAt) / 1000)) : practiceDuration * 60);
    const autoDuration = Math.max(1, Math.round(totalElapsedSec / 60));
    const sessionId = practiceSessionId ?? crypto.randomUUID();
    const logParams = {
      practice_type: isProgram ? ('program' as const) : practiceType!,
      practice_name: practiceName,
      duration_min: autoDuration,
      mood_before: moodBefore || null,
      mood_after: moodAfter || null,
      note: practiceNote || null,
      ai_teacher_used: true,
      practice_session_id: sessionId,
      fit: practiceFit,
    };

    if (auth.user) {
      const { error } = await savePracticeLog(auth.user.id, auth.privacy, logParams);
      if (error) {
        setSaveState('local_pending');
        setSaveStatus('クラウドに保存できなかったため、この端末に一時保存しました。');
        saveLocalPracticeLog(logParams);
      } else {
        setSaveState('cloud_saved');
        setSaveStatus('実践記録をクラウドに保存しました。');
        removeLocalPracticeLogBySessionId(sessionId);
      }
    } else {
      saveLocalPracticeLog(logParams);
      setSaveState('local_pending');
      setSaveStatus('ローカルに保存しました（ログインするとクラウド保存できます）');
    }

    // Update growth (non-sensitive)
    const newGrowth: AITeacherGrowth = {
      ...growth,
      sessions: growth.sessions + 1,
      favoriteTypes: updateFavoriteTypes(growth.favoriteTypes, practiceType),
      preferredStyle: growth.preferredStyle ?? formSpecialty,
      relationshipLevel: Math.min(10, growth.relationshipLevel + 0.5),
      understandingLevel: Math.min(10, growth.understandingLevel + 0.3),
      facts: updateFacts(growth.facts, practiceType, practiceDuration),
      streakDays: updateStreak(growth.streakDays, growth.lastPracticeDate),
      lastPracticeDate: new Date().toISOString().slice(0, 10),
    };
    saveGrowth(newGrowth);
    setGrowth(newGrowth);
    setLocalLogs(loadLocalPracticeLogs());

    // Generate next practice suggestion (non-sensitive)
    const ctx = teacherContext ?? buildLocalContextFast(newGrowth, conversationContext, undefined, auth.user?.id, memorySummary ?? undefined);
    const suggestion = generateNextSuggestion(ctx, practiceType, practiceDuration);
    const nextSug: NextSuggestion = {
      text: suggestion.text,
      suggestedType: suggestion.suggestedType,
      suggestedDuration: suggestion.suggestedDuration,
      createdAt: new Date().toISOString(),
    };
    saveNextSuggestion(nextSug);
    setNextSuggestion(nextSug);

    // Rebuild context for next session
    const updatedCtx = await buildTeacherContext(auth.user?.id ?? null, newGrowth, {});
    setTeacherContext(updatedCtx);
    setConversationContext({});

    if (auth.user) {
      const { data: refetched } = await getPracticeLogs(auth.user.id);
      if (refetched) setCloudLogs(refetched);
    }

    setPracticeActive(false);
    setPracticeType(null);
    setActivePracticeName(null);
    setMoodBefore('');
    setMoodAfter('');
    setPracticeNote('');
    setSelectedGuide(null);
    setPracticePhase('guide');
    setPosePhase('list');
    setPoseElapsedTotal(0);
    setTimerRunning(false);
    setTimerPhaseIdx(0);
    setTimerRound(1);
    asanaRuntimeRef.current?.dispose();
    asanaRuntimeRef.current = null;
    asanaClockRuntimeRef.current?.dispose();
    asanaClockRuntimeRef.current = null;
    setPracticePaused(false);
    setPracticeFinishing(false);
    setAsanaVisualStage(null);
    voiceEngine.stop();
    setCurrentSubtitle('');
    setSessionStartedAt(null);
    setSimpleTimerRemaining(0);
    setPracticeAborted(false);
    setPracticeSessionId(null);
    setPracticeMode('program');
    setIsSavingPractice(false);
    setStep('step7');
  }, [practiceType, program, practiceDuration, moodBefore, moodAfter, practiceNote, auth, growth, formSpecialty, teacherContext, conversationContext, selectedGuide, practicePhase, practiceAborted, sessionStartedAt, isSavingPractice, practiceSessionId, activePracticeName, concretePoses.length, poseElapsedTotal, practiceMode, voiceEngine]);

  const handleRetrySync = useCallback(async () => {
    if (!auth.user || syncInProgressRef.current) return;
    const pending = getLocalPendingLogs();
    if (pending.length === 0) return;
    syncInProgressRef.current = true;
    setIsRetryingSync(true);
    ensureStableSessionIds();
    const stablePending = getLocalPendingLogs();
    let allSynced = true;
    for (const log of stablePending) {
      const sessionId = log.practice_session_id;
      if (!sessionId) { allSynced = false; continue; }
      const { savedToCloud } = await syncPendingLog(auth.user.id, auth.privacy, {
        practice_type: log.practice_type,
        practice_name: log.practice_name,
        duration_min: log.duration_min,
        mood_before: log.mood_before,
        mood_after: log.mood_after,
        note: log.note,
        ai_teacher_used: log.ai_teacher_used,
        practice_session_id: sessionId,
      });
      if (savedToCloud) {
        removeLocalPracticeLogBySessionId(sessionId);
      } else {
        allSynced = false;
      }
    }
    const { data: refreshed } = await getPracticeLogs(auth.user.id);
    if (refreshed) setCloudLogs(refreshed);
    setLocalLogs(loadLocalPracticeLogs());
    if (allSynced) setSaveState('cloud_saved');
    setIsRetryingSync(false);
    syncInProgressRef.current = false;
  }, [auth.user, auth.privacy]);

  const steps: Array<{ id: StepId; label: string; n: string }> = [
    { id: 'step1', label: '今の状態', n: '1' },
    { id: 'step2', label: '今日のプログラム', n: '2' },
    { id: 'step3', label: '保存', n: '3' },
    { id: 'step4', label: 'AI先生設定', n: '4' },
    { id: 'step5', label: '対話', n: '5' },
    { id: 'step6', label: '実践', n: '6' },
    { id: 'step7', label: '記録', n: '7' },
    { id: 'step8', label: '先生の成長', n: '8' },
  ];

  const isEventDemo = entryTarget === 'event-demo';

  const initialPoseApplied = useRef(false);
  useEffect(() => {
    if (!initialPoseId || initialPoseApplied.current) return;
    const pose = getPoseById(initialPoseId);
    if (!pose) return;
    initialPoseApplied.current = true;
    const type = pose.type === 'pranayama' ? 'pranayama' : pose.type === 'dhyana' ? 'dhyana' : 'asana';
    setPracticeEntrySource('home');
    setConcretePosesOverride([pose]);
    setPracticeType(type);
    setSelectedGuide(null);
    setPracticePhase('guide');
    setPosePhase('guide');
    setPracticeMode('single');
    setPoseElapsedTotal(0);
    setCurrentPoseIdx(0);
    setStep('step6');
    setTimeout(() => {
      poseGuideRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }, [initialPoseId]);

  const initialKnowledgeApplied = useRef(false);
  useEffect(() => {
    if (!initialKnowledgeContext || initialKnowledgeApplied.current) return;
    initialKnowledgeApplied.current = true;
    setStep('step5');
    setChatInput(`${initialKnowledgeContext.title}について教えてください`);
    setTimeout(() => {
      const input = document.querySelector('.ai-teacher-chat-input-row input') as HTMLInputElement | null;
      input?.focus();
    }, 100);
  }, [initialKnowledgeContext]);

  const handleEventDemoStart = useCallback(() => {
    if (safetyBlocked || !practiceEntryAllows(practiceEntryVerdict)) return;
    setPracticeEntrySource('home');
    setConcretePosesOverride(getEventDemoPoses());
    setPracticeType('asana');
    setSelectedGuide(null);
    setPracticePhase('guide');
    setPosePhase('guide');
    setPracticeMode('program');
    setActivePracticeName('イベント体験ヨガ');
    setPoseElapsedTotal(0);
    setCurrentPoseIdx(0);
    setStep('step6');
    setTimeout(() => {
      poseGuideRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }, [safetyBlocked, practiceEntryVerdict]);

  return (
    <div className="page-shell ai-teacher-shell">
      {isEventDemo && step === 'home' && (
        <section className="panel event-demo-hero">
          <span className="eyebrow">Yoga AI / イベント体験</span>
          <h2>AI先生を体験してみよう</h2>
          <p className="event-demo-hero-sub">AI先生が、今日のあなたに合わせてヨガをガイドします。</p>
          <button className="primary-button event-demo-start-btn" onClick={handleEventDemoStart} disabled={safetyBlocked || practiceEntryBlocked}>
            {safetyBlocked ? '安全のため現在制限されています' : 'AI先生を体験する'}
          </button>
          <p className="event-demo-hero-hint">ログイン不要・数分で体験できます</p>
        </section>
      )}
      {(!isEventDemo || step !== 'home') && !(chatFocus && step === 'step5') && (
      <section className="hero-panel compact-hero ai-teacher-hero">
        <div className="ai-teacher-hero-main">
          <div className="ai-teacher-hero-top-bar">
            <span className="eyebrow">AI先生 / My AI Teacher</span>
            <button className="ghost-button ai-teacher-back-btn" onClick={onBackHome}>TOPへ戻る</button>
          </div>
          <h2>あなたのAI先生</h2>
          <p>AI先生が、今日の状態に合わせてヨガ・呼吸・瞑想を一緒にガイドします。</p>
          <p className="ai-teacher-brand-note">Yoga Knowledgeを基礎に、アーサナ・呼吸法・瞑想を流れとして分かりやすくガイドするAI先生です。使うほど、あなたの好みや継続傾向を覚えていきます。</p>
          <p className="ai-teacher-camera-hint-home">お手本や呼吸ガイドを見ながら、カメラを鏡として自分の姿勢も確認できます。</p>
          {persona && (
            <div className="ai-teacher-hero-teacher">
              <span className="ai-teacher-hero-avatar">{persona.avatar}</span>
              <div className="ai-teacher-hero-teacher-info">
                <strong>{persona.name}</strong>
                <span>{PERSONALITY_OPTIONS.find((p) => p.v === persona.personality)?.label ?? persona.personality}</span>
                <span>{specialtyLabel(persona.specialty)}</span>
                <span>指導言語: {LANG_OPTIONS.find((l) => l.v === persona.teachingLanguage)?.label ?? persona.teachingLanguage}</span>
              </div>
            </div>
          )}
          <div className="ai-teacher-hero-cta-row">
            {planGateVerdict === 'BLOCK_LOADING' && (
              <span className="ai-teacher-memory-loading-hint">{gateStateMessage('LOADING_MEMORY')}</span>
            )}
            {planGateVerdict === 'REQUIRE_TODAY_CHECK' && (
              <button className="primary-button" onClick={() => setShowTodayCheck(true)}>
                今日の状態を確認する
              </button>
            )}
            {gateVerdictAllowsGeneration(planGateVerdict) && (
              <button className="primary-button" onClick={() => void handleGenerateProgram()} disabled={safetyBlocked}>
                {safetyBlocked ? '安全のため現在プログラム生成を制限しています' : '今日のヨガ'}
              </button>
            )}
            {planGateVerdict === 'BLOCK_SAFETY' && (
              <span className="ai-teacher-safety-gate-text">安全のため実践を制限しています</span>
            )}
            <button className="secondary-button" onClick={() => setStep('step5')}>話しかける</button>
            <button className="ghost-button" onClick={() => setStep('step4')}>
              {persona ? '先生を育てる / 設定' : 'AI先生をつくる'}
            </button>
          </div>
          {showTodayCheck && todayCheckResult === null && !todayContext.selectionResolved && memoryConcerns.length > 0 && (
            <div className="ai-teacher-today-check" ref={todayCheckRef}>
              <p>以前、{memoryConcerns[0].split('に')[0]}に不安があると教えてもらっています。今日の状態はいかがですか？</p>
                <div className="ai-teacher-today-check-options">
                  <button className="secondary-button" onClick={() => {
                    invalidatePlan();
                    const updated = { ...todayContext, todayConcern: null, todayPain: null, requestedMode: 'normal' as RequestedMode, selectionResolved: true };
                    setTodayContext(updated);
                    setTodayCheckResult('none');
                    setShowTodayCheck(false);
                    handleGenerateProgram(updated);
                  }}>今日は気にならない</button>
                  <button className="secondary-button" onClick={() => {
                    invalidatePlan();
                    const updated = { ...todayContext, todayConcern: '少し気になる', todayPain: null, requestedMode: 'gentle' as RequestedMode, selectionResolved: true };
                    setTodayContext(updated);
                    setTodayCheckResult('mild');
                    setShowTodayCheck(false);
                    handleGenerateProgram(updated);
                  }}>少し気になる</button>
                  <button className="secondary-button" onClick={() => {
                    invalidatePlan();
                    const updated = { ...todayContext, todayPain: '痛みがある', todayConcern: null, requestedMode: null, selectionResolved: false };
                    setTodayContext(updated);
                    setTodayCheckResult('pain');
                    setShowTodayCheck(false);
                  }}>痛みがある</button>
                  <button className="ghost-button" onClick={() => {
                    setTodayCheckResult('unknown');
                    setShowTodayCheck(false);
                  }}>答えたくない</button>
                </div>
              </div>
          )}
          {todayCheckResult === 'pain' && (
            <div className="ai-teacher-today-check ai-teacher-safety-gate" ref={todayCheckRef}>
              <p>今日は痛みがあるとのことなので、AI先生から個別の身体判断やポーズ提案は行いません。無理に実践せず、必要に応じて医療専門家や信頼できる指導者に相談してください。</p>
              <div className="ai-teacher-today-check-options">
                <button className="secondary-button" onClick={() => {
                  setTodayCheckResult(null);
                  setStep('step5');
                }}>一般的な呼吸・瞑想について見る</button>
                <button className="ghost-button" onClick={() => {
                  setTodayCheckResult(null);
                  setStep('home');
                }}>今日は実践しない</button>
              </div>
              <p className="ai-teacher-safety-note" style={{ fontSize: '12px', marginTop: '8px' }}>※呼吸・瞑想も個別治療としては提供しません。</p>
            </div>
          )}
          {todayCheckResult === 'unknown' && (
            <div className="ai-teacher-today-check" ref={todayCheckRef}>
              <p>わかりました。身体の状態を前提にせず、一般的な短い実践をご案内できます。</p>
              <div className="ai-teacher-today-check-options">
                <button className="secondary-button" onClick={() => {
                  invalidatePlan();
                  const updated = { ...todayContext, todayConcern: null, todayPain: null, requestedMode: 'general_short' as RequestedMode, selectionResolved: true };
                  setTodayContext(updated);
                  setShowTodayCheck(false);
                  handleGenerateProgram(updated);
                }}>一般的な短い実践</button>
                <button className="secondary-button" onClick={() => {
                  invalidatePlan();
                  const updated = { ...todayContext, requestedType: null, requestedMode: 'breath_meditation' as RequestedMode, selectionResolved: true, todayConcern: null, todayPain: null };
                  setTodayContext(updated);
                  setShowTodayCheck(false);
                  handleGenerateProgram(updated);
                }}>呼吸・瞑想中心</button>
                <button className="ghost-button" onClick={() => {
                  setTodayCheckResult(null);
                  setStep('home');
                }}>今日はやめておく</button>
              </div>
            </div>
          )}
        </div>
        <div className="ai-teacher-hero-kpis">
          <div className="ai-teacher-hero-kpi">
            <strong>AI診断</strong>
            <span>{latestDiagnosis ? '済み' : 'まだ'}</span>
          </div>
          <div className="ai-teacher-hero-kpi">
            <strong>実践</strong>
            <span>{practiceCount}回</span>
          </div>
          <div className="ai-teacher-hero-kpi">
            <strong>覚えたこと</strong>
            <span>{growth.facts.length}件</span>
          </div>
        </div>
      </section>
      )}

      {/* Step navigation */}
      {!isEventDemo && !(chatFocus && step === 'step5') && (
      <nav className="ai-teacher-step-nav">
        <button className={step === 'home' ? 'active' : ''} onClick={() => setStep('home')}>Home</button>
        {steps.map((s) => (
          <button key={s.id} className={step === s.id ? 'active' : ''} onClick={() => setStep(s.id)}>
            <span className="step-num">{s.n}</span> {s.label}
          </button>
        ))}
      </nav>
      )}

      {/* Home / shortcut cards */}
      {step === 'home' && !isEventDemo && (
        <div className="ai-teacher-intro-notice">
          <p>AI先生はAIを利用して回答・提案を生成します。回答には誤りが含まれる可能性があります。AI先生は人間のヨガ指導者や医師の代替ではありません。入力内容は回答生成のために処理されます。</p>
        </div>
      )}
      {step === 'home' && !isEventDemo && (
        <section className="panel ai-teacher-pillars-panel">
          <div className="section-inline-header tight">
            <h3>今日の実践を選ぶ</h3>
          </div>

          {/* Featured sequence card — visible to all users */}
          {getActiveSequences().filter((s) => s.category === 'surya_namaskar').map((seq) => (
            <div key={seq.id} className="ai-teacher-featured-sequence-card">
              <div className="ai-teacher-featured-sequence-header">
                <span className="ai-teacher-featured-sequence-flag">🇮🇳</span>
                <div className="ai-teacher-featured-sequence-titles">
                  <strong className="ai-teacher-featured-sequence-name">{seq.nameJa}</strong>
                  <span className="ai-teacher-featured-sequence-en">{seq.nameEn}</span>
                </div>
              </div>
              <div className="ai-teacher-featured-sequence-meta">
                <span className="sn-badge sn-badge-level">経験者向け</span>
                <span className="sn-badge sn-badge-steps">12ステップ</span>
              </div>
              <p className="ai-teacher-featured-sequence-desc">呼吸と動きをつなぐ代表的シークエンス</p>
              <button
                className="primary-button ai-teacher-featured-sequence-btn"
                disabled={safetyBlocked || practiceEntryBlocked}
                onClick={() => {
                  if (safetyBlocked || practiceEntryBlocked) return;
                  setPracticeEntrySource('home');
                  setPracticeType('sequence');
                  setSelectedSequenceId('surya-namaskar-ayush');
                  setActivePracticeName(getSequenceEntry('surya-namaskar-ayush')?.shortNameJa ?? '太陽礼拝');
                  setSelectedGuide(null);
                  setSelectedMeditationId(null);
                  setSelectedBreathworkId(null);
                  setDirectPractice(null);
                  setPracticePhase('guide');
                  setStep('step6');
                }}
              >
                {safetyBlocked ? '安全確認が必要です' : practiceEntryBlocked ? '今日の状態を確認してください' : '実践する'}
              </button>
            </div>
          ))}

          <div className="ai-teacher-pillar-grid">
            {(['asana', 'pranayama', 'dhyana'] as const).map((pt) => {
              const labels = { asana: 'Asana', pranayama: 'Pranayama', dhyana: 'Dhyana' };
              const subs = { asana: 'アーサナ', pranayama: '呼吸法', dhyana: '瞑想' };
              const descs = {
                asana: '目的や体調に合わせて、今日のポーズを選んで実践します。',
                pranayama: 'ボックスブリージングなど、リズムを整える呼吸を案内します。',
                dhyana: '5分間の瞑想で、心を整えます。',
              };
              return (
                <article key={pt} className="ai-teacher-pillar-card"
                  onClick={() => { if (canStartDirectPractice()) { setPracticeEntrySource('home'); if (pt === 'dhyana') { setSelectedMeditationId(null); setStep('step6'); setPracticeType('dhyana'); setPracticePhase('guide'); setPosePhase('list'); setConcretePosesOverride(getDefaultPosesByType(pt)); setSelectedGuide(null); setActivePracticeName('瞑想'); } else { setConcretePosesOverride(getDefaultPosesByType(pt)); setPracticeType(pt); setSelectedGuide(null); setPracticePhase('guide'); setPosePhase('list'); setStep('step6'); setActivePracticeName(pt === 'asana' ? 'アーサナ' : '呼吸法'); } } }}
                  role="button" tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter' && canStartDirectPractice()) { setPracticeEntrySource('home'); if (pt === 'dhyana') { setSelectedMeditationId(null); setStep('step6'); setPracticeType('dhyana'); setPracticePhase('guide'); setPosePhase('list'); setConcretePosesOverride(getDefaultPosesByType(pt)); setSelectedGuide(null); setActivePracticeName('瞑想'); } else { setConcretePosesOverride(getDefaultPosesByType(pt)); setPracticeType(pt); setSelectedGuide(null); setPracticePhase('guide'); setPosePhase('list'); setStep('step6'); setActivePracticeName(pt === 'asana' ? 'アーサナ' : '呼吸法'); } } }}
                  style={(safetyBlocked || practiceEntryBlocked) ? { pointerEvents: 'none', opacity: 0.5 } : undefined}
                >
                  <span className="ai-teacher-pillar-label">{labels[pt]}</span>
                  <strong>{subs[pt]}</strong>
                  <p>{descs[pt]}</p>
                  <button type="button" className="secondary-button ai-teacher-pillar-button" disabled={safetyBlocked || practiceEntryBlocked}>
                    {safetyBlocked ? '安全確認が必要です' : practiceEntryBlocked ? '今日の状態を確認してください' : '実践を始める'}
                  </button>
                </article>
              );
            })}
          </div>
          <div className="ai-teacher-home-actions">
            {planGateVerdict === 'REQUIRE_TODAY_CHECK' && (
              <button className="primary-button" onClick={() => setShowTodayCheck(true)}>
                今日の状態を確認する
              </button>
            )}
            {gateVerdictAllowsGeneration(planGateVerdict) && (
              <button className="primary-button" onClick={() => { if (onOpenTodayPractice) { onOpenTodayPractice(); return; } void handleGenerateProgram(); }} disabled={safetyBlocked}>
                {safetyBlocked ? '安全のため現在プログラム生成を制限しています' : onOpenTodayPractice ? '今日の実践を始める' : '今日のプログラムを生成する'}
              </button>
            )}
            {planGateVerdict === 'BLOCK_LOADING' && (
              <span className="ai-teacher-memory-loading-hint">{gateStateMessage('LOADING_MEMORY')}</span>
            )}
            {planGateVerdict === 'BLOCK_SAFETY' && (
              <span className="ai-teacher-safety-gate-text">安全のため実践を制限しています</span>
            )}
            <button className="secondary-button" onClick={() => { if (!safetyBlocked && !practiceEntryBlocked) { setPracticeEntrySource('home'); setConcretePosesOverride(getDefaultPlanPoses()); setPracticeType('asana'); setSelectedGuide(null); setPracticePhase('guide'); setPosePhase('list'); setStep('step6'); setActivePracticeName('アーサナ'); } }} disabled={safetyBlocked || practiceEntryBlocked || (memoryConcerns.length > 0 && (planIsStale || !program))}>
              デモをすぐ始める
            </button>
            {!persona && (
              <button className="ghost-button" onClick={() => setStep('step4')}>AI先生をつくる</button>
            )}
          </div>
          {safetyCautioned && !safetyBlocked && (
            <p className="ai-teacher-safety-note">
              診断結果に注意フラグがあります。無理のない範囲で、一般的な実践のみ行ってください。
            </p>
          )}
          {safetyBlocked && (
            <p className="ai-teacher-safety-note safety-blocked">
              診断結果により個別実践の制限が必要です。専門家にご相談ください。一般的なリラックス呼吸のみ案内できます。
            </p>
          )}
          {todayPlan && todayPlan.sourceSignals.length > 0 && (
            <div className="ai-teacher-context-signals">
              <button className="ai-teacher-collapse-toggle" onClick={() => setShowContextSignals((v) => !v)}>
                先生が今日参考にしたこと {showContextSignals ? '▲' : '▼'}
              </button>
              {showContextSignals && (
                <ul className="ai-teacher-signal-list">
                  {todayPlan.sourceSignals.map((s, idx) => <li key={idx}>{s}</li>)}
                </ul>
              )}
            </div>
          )}
          {nextSuggestion && (
            <div className="ai-teacher-next-suggestion">
              <p>{nextSuggestion.text}</p>
              {nextSuggestion.suggestedType && (
                <button className="secondary-button" disabled={safetyBlocked || practiceEntryBlocked || (memoryConcerns.length > 0 && (planIsStale || !program))} onClick={() => {
                  if (safetyBlocked || practiceEntryBlocked || (memoryConcerns.length > 0 && (planIsStale || !program))) return;
                  setPracticeEntrySource('home');
                  setPracticeType(nextSuggestion.suggestedType as 'asana' | 'pranayama' | 'dhyana');
                  setActivePracticeName(nextSuggestion.text ?? null);
                  if (nextSuggestion.suggestedDuration) setPracticeDuration(nextSuggestion.suggestedDuration);
                  setSelectedGuide(null); setPracticePhase('guide');
                  setStep('step6');
                  clearNextSuggestion();
                  setNextSuggestion(null);
                }}>
                  {safetyBlocked ? '安全確認が必要です' : practiceEntryBlocked ? '今日の状態を確認してください' : (memoryConcerns.length > 0 && (planIsStale || !program)) ? 'プログラムを再生成してください' : 'この提案で始める'}
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* STEP 1: Diagnosis status */}
      {step === 'step1' && (
        <section className="panel ai-teacher-step-panel">
          <h3>STEP 1 — 今の状態</h3>
          {latestDiagnosis ? (
            <div className="ai-teacher-diagnosis-summary">
              <span className="eyebrow">最新AI診断</span>
              <strong>{new Date(latestDiagnosis.created_at).toLocaleDateString('ja-JP')}</strong>
              <p>診断タイプ: {latestDiagnosis.diagnosis_type === 'student' ? '生徒' : '先生'}</p>
              {latestDiagnosis.result_type && <p>結果: {latestDiagnosis.result_type}</p>}
              {latestDiagnosis.safety_state !== 'normal' && (
                <p className="safety-badge" data-state={latestDiagnosis.safety_state}>
                  安全状態: {latestDiagnosis.safety_state === 'caution' ? '注意' : '実践停止・専門家相談推奨'}
                </p>
              )}
              <button className="secondary-button" onClick={onOpenDiagnosis}>もう一度診断する</button>
            </div>
          ) : (
            <div className="ai-teacher-no-diagnosis">
              <p>まだAI診断を受けていません。まずは診断から始めましょう。</p>
              <button className="primary-button" onClick={onOpenDiagnosis}>AI診断を受ける</button>
            </div>
          )}
        </section>
      )}

      {/* STEP 2: Today's program */}
      {step === 'step2' && (
        <section className="panel ai-teacher-step-panel">
          <h3>STEP 2 — 今日のプログラム</h3>
          {safetyBlocked ? (
            <p className="ai-teacher-safety-note safety-blocked">
              診断結果により個別プログラムの生成を制限しています。専門家にご相談ください。
            </p>
          ) : program ? (
            <div className="ai-teacher-program-list">
              {program.items.map((item, idx) => {
                const planItem = todayPlan?.items[idx];
                const showKnowledgeLink = auth.user && planItem?.knowledgeAvailable && !safetyBlocked;
                return (
                <div key={idx} className="ai-teacher-program-item">
                  <span className={`type-pill ${item.type}`}>
                    {item.type === 'asana' ? 'アーサナ' : item.type === 'pranayama' ? '呼吸法' : item.type === 'sequence' ? 'シークエンス' : '瞑想'}
                  </span>
                  <strong>{item.name}</strong>
                  <span className="ai-teacher-duration">約{item.durationMin}分</span>
                  <button className="secondary-button" disabled={safetyBlocked || practiceEntryBlocked || (memoryConcerns.length > 0 && (planIsStale || !program))} onClick={() => {
                    if (safetyBlocked || practiceEntryBlocked || (memoryConcerns.length > 0 && (planIsStale || !program))) return;
                    setPracticeEntrySource('step2');
                    const practiceId = item.practiceId ?? '';
                    if (item.type === 'pranayama' && practiceId) {
                      unlockAudioContext();
                      setSelectedBreathworkId(practiceId);
                      setSelectedMeditationId(null);
                      setDirectPractice({ id: practiceId, type: 'pranayama' });
                      setPracticeType('pranayama');
                      setActivePracticeName(getBreathworkEntry(practiceId)?.nameJa ?? item.name);
                      setPracticePhase('active');
                      setPracticeActive(true);
                      setSessionStartedAt(Date.now());
                      setPracticeAborted(false);
                      setPracticeSessionId(crypto.randomUUID());
                      setTimerRunning(false);
                      setSelectedGuide(null);
                      setStep('step6');
                    } else if (item.type === 'dhyana' && practiceId) {
                      setSelectedMeditationId(practiceId);
                      setSelectedBreathworkId(null);
                      setDirectPractice({ id: practiceId, type: 'dhyana' });
                      setPracticeType('dhyana');
                      setActivePracticeName(getMeditationEntry(practiceId)?.nameJa ?? item.name);
                      setPracticePhase('active');
                      setPracticeActive(true);
                      setSessionStartedAt(Date.now());
                      setPracticeAborted(false);
                      setPracticeSessionId(crypto.randomUUID());
                      setTimerRunning(false);
                      setSelectedGuide(null);
                      setStep('step6');
                    } else {
                      setPracticeType(item.type);
                      setActivePracticeName(item.name);
                      setPracticeDuration(item.durationMin);
                      setSelectedGuide(null);
                      setSelectedMeditationId(null);
                      setSelectedBreathworkId(null);
                      setDirectPractice(null);
                      setPracticePhase('guide');
                      setStep('step6');
                    }
                  }}>{safetyBlocked ? '安全確認が必要です' : practiceEntryBlocked ? '今日の状態を確認してください' : (memoryConcerns.length > 0 && (planIsStale || !program)) ? 'プログラムを再生成してください' : '実践する'}</button>
                  {showKnowledgeLink && planItem?.knowledgeLinks && planItem.knowledgeLinks.length > 0 ? (
                    planItem.knowledgeLinks.map((link, linkIdx) => (
                      <button
                        key={linkIdx}
                        className="knowledge-link-button"
                        onClick={async () => {
                          setKnowledgeLoading(true);
                          setKnowledgeExplanation(null);
                          const entry = await fetchKnowledgeExplanation(link.masterId);
                          setKnowledgeExplanation(entry);
                          setKnowledgeLoading(false);
                        }}
                      >
                        {link.label}
                      </button>
                    ))
                  ) : showKnowledgeLink && planItem?.knowledgeMasterId ? (
                    <button
                      className="knowledge-link-button"
                      onClick={async () => {
                        if (!planItem?.knowledgeMasterId) return;
                        setKnowledgeLoading(true);
                        setKnowledgeExplanation(null);
                        const entry = await fetchKnowledgeExplanation(planItem.knowledgeMasterId);
                        setKnowledgeExplanation(entry);
                        setKnowledgeLoading(false);
                      }}
                    >
                      この実践について
                    </button>
                  ) : null}
                  {!auth.user && (
                    <span className="knowledge-login-hint">ログインで解説を見る</span>
                  )}
                </div>
                );
              })}
              <p className="ai-teacher-program-meta">
                生成日時: {new Date(program.generatedAt).toLocaleString('ja-JP')} / 元: {program.basedOn === 'diagnosis' ? '診断' : program.basedOn === 'history' ? '履歴' : 'デフォルト'}
              </p>
              {todayPlan && todayPlan.adaptationNotes.length > 0 && (
                <div className="ai-teacher-plan-reasons">
                  <h4>なぜこのプログラム？</h4>
                  <ul>
                    {todayPlan.adaptationNotes.map((note, idx) => <li key={idx}>{note}</li>)}
                  </ul>
                </div>
              )}
              {todayPlan && todayPlan.sourceSignals.length > 0 && (
                <div className="ai-teacher-context-signals">
                  <button className="ai-teacher-collapse-toggle" onClick={() => setShowContextSignals((v) => !v)}>
                    先生が参考にしたシグナル {showContextSignals ? '▲' : '▼'}
                  </button>
                  {showContextSignals && (
                    <ul className="ai-teacher-signal-list">
                      {todayPlan.sourceSignals.map((s, idx) => <li key={idx}>{s}</li>)}
                    </ul>
                  )}
                </div>
              )}
              <button className="primary-button" onClick={() => setStep('step3')}>プログラムを保存する</button>
              {knowledgeLoading && (
                <div className="knowledge-explanation-box">
                  <p className="knowledge-loading">読み込み中…</p>
                </div>
              )}
              {knowledgeExplanation && (
                <div className="knowledge-explanation-box">
                  <h4 className="knowledge-explanation-title">{knowledgeExplanation.title}</h4>
                  <p className="knowledge-explanation-text">{knowledgeExplanation.publicContent}</p>
                  <span className="chat-knowledge-badge">Yoga Knowledgeを参考にしています</span>
                  <button className="ghost-button knowledge-close-button" onClick={() => setKnowledgeExplanation(null)}>閉じる</button>
                </div>
              )}
            </div>
          ) : (
            <div>
              <p>プログラムがまだありません。</p>
              <button className="primary-button" onClick={() => void handleGenerateProgram()} disabled={safetyBlocked}>生成する</button>
            </div>
          )}
        </section>
      )}

      {/* STEP 3: Save */}
      {step === 'step3' && (
        <section className="panel ai-teacher-step-panel">
          <h3>STEP 3 — 保存</h3>
          {program ? (
            <div>
              <p>今日のプログラムを保存します。次回アクセス時に同じ内容が表示されます。</p>
              <button className="primary-button" onClick={() => {
                saveTodayProgram(program);
                setSaveStatus('保存しました');
                setTimeout(() => setSaveStatus(''), 3000);
              }}>保存する</button>
              {saveStatus && <p className="ai-teacher-save-status">{saveStatus}</p>}
            </div>
          ) : (
            <p>保存するプログラムがありません。STEP 2で生成してください。</p>
          )}
        </section>
      )}

      {/* STEP 4: AI Teacher persona */}
      {step === 'step4' && (
        <section className="panel ai-teacher-step-panel">
          <h3>STEP 4 — AI先生設定</h3>
          {persona && !editingPersona ? (
            <div className="ai-teacher-persona-display">
              <span className="ai-teacher-avatar-lg">{persona.avatar}</span>
              <div className="ai-teacher-persona-fields">
                <div><strong>名前</strong><span>{persona.name}</span></div>
                <div><strong>性格</strong><span>{PERSONALITY_OPTIONS.find((p) => p.v === persona.personality)?.label ?? persona.personality}</span></div>
                <div><strong>得意分野</strong><span>{specialtyLabel(persona.specialty)}</span></div>
                <div><strong>画面言語</strong><span>{persona.uiLanguage === 'ja' ? '日本語' : 'English'}</span></div>
                <div><strong>指導言語</strong><span>{persona.teachingLanguage === 'ja' ? '日本語' : 'English'}</span></div>
              </div>
              <div className="ai-teacher-persona-actions">
                <button className="secondary-button" onClick={() => setEditingPersona(true)}>変更する</button>
                <button className="ghost-button" onClick={() => {
                  clearPersona();
                  setPersona(null);
                  setEditingPersona(true);
                  setFormName('');
                  setFormAvatar('🧘‍♀️');
                  setFormPersonality('gentle');
                  setFormSpecialty('pranayama');
                }}>削除する</button>
              </div>
              <p className="ai-teacher-memory-note">
                AI先生を変更・削除しても、診断履歴や実践記録はmyYOGAカルテに残ります。
              </p>
            </div>
          ) : (
            <div className="ai-teacher-persona-form">
              <div className="field">
                <label>先生の名前</label>
                <input value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="MAYA" />
              </div>
              <div className="field">
                <label>見た目（アバター）</label>
                <div className="chip-grid">
                  {AVATAR_OPTIONS.map((a) => (
                    <button key={a} className={`select-chip ${formAvatar === a ? 'active' : ''}`} onClick={() => setFormAvatar(a)}>{a}</button>
                  ))}
                </div>
              </div>
              <div className="field">
                <label>性格</label>
                <select value={formPersonality} onChange={(e) => setFormPersonality(e.target.value)}>
                  {PERSONALITY_OPTIONS.map((p) => <option key={p.v} value={p.v}>{p.label}</option>)}
                </select>
              </div>
              <div className="field">
                <label>得意分野</label>
                <select value={formSpecialty} onChange={(e) => setFormSpecialty(e.target.value)}>
                  {SPECIALTY_OPTIONS.map((s) => <option key={s.v} value={s.v}>{s.label}</option>)}
                </select>
              </div>
              <div className="field-grid">
                <div className="field">
                  <label>画面言語</label>
                  <select value={formUiLang} onChange={(e) => setFormUiLang(e.target.value as LangCode)}>
                    {LANG_OPTIONS.map((l) => <option key={l.v} value={l.v}>{l.label}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>指導言語</label>
                  <select value={formTeachingLang} onChange={(e) => setFormTeachingLang(e.target.value as LangCode)}>
                    {LANG_OPTIONS.map((l) => <option key={l.v} value={l.v}>{l.label}</option>)}
                  </select>
                </div>
              </div>
              <button className="primary-button" onClick={handleSavePersona}>保存する</button>
            </div>
          )}
        </section>
      )}

      {/* STEP 5: Chat */}
      {step === 'step5' && (
        <section className="panel ai-teacher-step-panel">
          {chatFocus ? (
            <div className="ai-teacher-chat-head" data-testid="ai-teacher-chat-focus">
              <div className="ai-teacher-chat-head-row">
                <span className="ai-teacher-chat-kicker">Namaste</span>
                <button type="button" className="ghost-button ai-teacher-chat-settings" onClick={() => { setChatFocus(false); setStep('home'); }}>設定・記録</button>
              </div>
              {chatMessages.length === 0 && (
                <>
                  <h2 className="ai-teacher-chat-title" lang="en">What’s up, Yogi?</h2>
                  <p className="ai-teacher-chat-lead">今日はどうしますか？</p>
                </>
              )}
            </div>
          ) : (
            <h3>STEP 5 — 先生と対話</h3>
          )}
          <div className="ai-teacher-chat">
            <div className="ai-teacher-chat-messages" hidden={chatFocus && chatMessages.length === 0 && !chatTyping}>
              {chatMessages.length === 0 && !chatFocus && (
                <p className="ai-teacher-chat-empty">
                  {practiceCount === 0
                    ? `${persona?.name ?? 'AI先生'}です。今日のプログラムについて、変えたいことはありますか？`
                    : `${persona?.name ?? 'AI先生'}です。これまでの好みも参考にしながら調整します。今日はどんな実践にしますか？`}
                </p>
              )}
              {(() => {
                const mem = teacherContext?.memorySummary;
                if (!mem || mem.activeConcerns.length === 0) return null;
                return (
                  <div className="ai-teacher-memory-hint">
                    <span>AI先生が覚えていること:</span>
                    <ul>
                      {mem.activeConcerns.map((c, i) => <li key={i}>{c}</li>)}
                    </ul>
                  </div>
                );
              })()}
              {chatMessages.map((msg, idx) => (
                <div key={idx} className={`chat-message ${msg.role} ${msg.isSafety ? 'safety' : ''}`}>
                  <span className="chat-role">{msg.role === 'teacher' ? (persona?.name ?? 'AI先生') : 'あなた'}</span>
                  <p>{msg.text}</p>
                  {msg.knowledgeUsed && <span className="chat-knowledge-badge">{msg.knowledgeSource === 'bm5' ? `教科書「${TEXTBOOK.title}」を参考にしています` : msg.knowledgeSource === 'mixed' ? `教科書「${TEXTBOOK.title}」とYoga Knowledgeを参考にしています` : 'Yoga Knowledgeを参考にしています'}</span>}
                  {(() => {
                    const list = (msg.actions && msg.actions.length > 0 ? msg.actions : msg.action ? [msg.action] : [])
                      .filter((a) => a.type !== 'none' && a.label);
                    if (list.length === 0) return null;
                    return (
                      <div className={`chat-cta-card${list.length > 1 ? ' multi' : ''}`}>
                        {/* 2026-12-20: ログインの行き先が並ぶときは「このまま実践しますか？」が合わない。 */}
                        <span className="chat-cta-label">{list.some((a) => a.type === 'open_login') ? 'このあと、どうしますか？' : 'このまま実践しますか？'}</span>
                        {list.map((a, i) => (
                          <button
                            key={`${a.type}-${a.targetId ?? i}`}
                            className={`${a.type === 'continue_in_chat' ? 'secondary-button' : 'primary-button'} chat-cta-btn`}
                            onClick={() => handlePracticeAction(a)}
                          >{a.label}</button>
                        ))}
                      </div>
                    );
                  })()}
                </div>
              ))}
              {chatTyping && (
                <div className="chat-message teacher chat-typing">
                  <span className="chat-role">{persona?.name ?? 'AI先生'}</span>
                  <p className="chat-typing-dots"><span /><span /><span /></p>
                </div>
              )}
            </div>
            <div className="ai-teacher-chat-input-row">
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') handleSendChat(); }}
                placeholder={chatFocus ? 'AI先生に話しかける' : 'メッセージを入力…'}
                aria-label="AI先生へのメッセージ"
              />
              <button className="primary-button" onClick={() => handleSendChat()} disabled={chatTyping || !chatInput.trim()}>{chatTyping ? '…' : '送信'}</button>
            </div>
            {chatMessages.length === 0 && (
              <div className="ai-teacher-chat-chips ai-teacher-chat-chips-under">
                <button type="button" className="select-chip ai-teacher-chip-lead" onClick={() => {
                  if (onOpenTodayPractice && gateVerdictAllowsGeneration(planGateVerdict) && !safetyBlocked) { onOpenTodayPractice(); return; }
                  setChatFocus(false);
                  if (gateVerdictAllowsGeneration(planGateVerdict) && !safetyBlocked) { void handleGenerateProgram(); return; }
                  setStep('home');
                  if (planGateVerdict === 'REQUIRE_TODAY_CHECK') setShowTodayCheck(true);
                }}>今日のヨガを始める</button>
                {['肩が重い', '寝る前にゆるめたい', '呼吸だけ5分', '瞑想だけ5分'].map((t) => (
                  <button key={t} type="button" className="select-chip" onClick={() => handleSendChat(t)} disabled={chatTyping}>{t}</button>
                ))}
              </div>
            )}
            <p className="ai-teacher-safety-note">
              痛み・怪我・妊娠・既往症などについては個別提案を行いません。専門家にご相談ください。
            </p>
          </div>
        </section>
      )}

      {/* STEP 6: Safety Gate — exclusive when safetyBlocked or practiceEntryBlocked (pain) */}
      {step === 'step6' && (safetyBlocked || practiceEntryBlocked) && (
        <section className="panel ai-teacher-step-panel">
          <div className="ai-teacher-practice-gate-block">
            {(safetyBlocked || todayCheckResult === 'pain') ? (
              <p>今日は痛みがあるとのことなので、AI先生から個別のポーズ提案は行いません。無理に実践せず、必要に応じて医療専門家や信頼できる指導者に相談してください。</p>
            ) : (
              <p>以前教えてもらった身体の不安があります。今日の状態を確認してから始めましょう。</p>
            )}
            {(safetyBlocked || todayCheckResult === 'pain') ? (
              <div className="ai-teacher-today-check-options">
                <button className="secondary-button" onClick={() => { setTodayCheckResult(null); setStep('step5'); }}>一般的な呼吸・瞑想について見る</button>
                <button className="ghost-button" onClick={() => { setTodayCheckResult(null); setStep('home'); }}>今日は実践しない</button>
              </div>
            ) : (
              <button className="primary-button" onClick={handleShowTodayCheck}>
                今日の状態を確認する
              </button>
            )}
          </div>
        </section>
      )}
      {/* STEP 6: Normal practice — only when not safetyBlocked and not practiceEntryBlocked */}
      {step === 'step6' && !safetyBlocked && !practiceEntryBlocked && (
        <section className="panel ai-teacher-step-panel">
          <h3>{activePracticeName ? `${activePracticeName}を実践する` : '実践（STEP 6）'}</h3>
          <p className="ai-teacher-step-intro">お手本や呼吸ガイドを見てから、順番に実践します。全部終わったら記録しましょう。</p>
          {planIsStale && program && (
            <div className="ai-teacher-practice-gate-block">
              <p>今日の状態が変わりました。今日のヨガを再生成してから実践してください。</p>
              <button className="primary-button" onClick={() => void handleGenerateProgram()}>
                今日のヨガを再生成する
              </button>
            </div>
          )}

          {/* Camera disclaimer */}
          <div className="ai-teacher-camera-disclaimer">
            <p>
              ※カメラは姿勢を自分で確認するための鏡機能です。AI先生は姿勢の診断・採点・安全判定は行いません。
            </p>
          </div>

          {/* Meditation selection — when practiceType is dhyana and no meditation selected */}
          {practiceType === 'dhyana' && !selectedMeditationId && posePhase === 'list' && (
            <div className="meditation-select-section">
              <h4>瞑想を選ぶ</h4>
              <div className="meditation-select-grid">
                {getActiveMeditations().map((m) => (
                  <div key={m.id} className="meditation-select-card">
                    <div className="meditation-select-card-header">
                      <strong className="meditation-select-card-title">{m.nameJa}</strong>
                      <span className="meditation-select-card-category">
                        {m.category === 'concentration' ? '集中瞑想' : m.category === 'mindfulness' ? 'マインドフルネス' : m.category === 'yoga_nidra' ? 'Yoga Nidra' : 'その他'}
                      </span>
                    </div>
                    <p className="meditation-select-card-desc">{m.description}</p>
                    {m.tradition && <span className="meditation-tradition">{m.tradition}</span>}
                    <div className="meditation-select-card-meta">
                      <span className="meditation-select-card-duration">目安：{m.category === 'yoga_nidra' ? (m.durationSec >= 600 ? '約10分' : '約3分30秒') : `${Math.floor(m.durationSec / 60)}分${m.durationSec % 60 > 0 ? `${m.durationSec % 60}秒` : ''}`}</span>
                      <button
                        className="meditation-select-card-btn"
                        onClick={() => {
                          setSelectedMeditationId(m.id);
                          setPracticePhase('active');
                          setPracticeActive(true);
                          setSessionStartedAt(Date.now());
                          setPracticeAborted(false);
                          setPracticeSessionId(crypto.randomUUID());
                        }}
                      >
                        瞑想を始める
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <button className="ghost-button practice-back-btn" onClick={handlePracticeBack}>← 戻る</button>
            </div>
          )}

          {/* Breathwork direct practice — when a breathwork item is selected from STEP2 */}
          {practiceType === 'pranayama' && selectedBreathworkId && practicePhase === 'active' && (() => {
            const entry = getBreathworkEntry(selectedBreathworkId);
            if (!entry) {
              return (
                <div className="practice-error-section">
                  <p>この実践データを読み込めませんでした。</p>
                  <p className="practice-error-id">ID: {selectedBreathworkId} / type: pranayama</p>
                  <button className="ghost-button" onClick={() => {
                    setSelectedBreathworkId(null);
                    setDirectPractice(null);
                    setPracticePhase('guide');
                    setPracticeActive(false);
                  }}>戻る</button>
                </div>
              );
            }
            return (
              <div ref={activePracticeRef} className="breathwork-active-section">
                <button className="ghost-button practice-back-btn" onClick={handlePracticeBack}>← 戻る</button>
                <BreathworkExperience entryId={selectedBreathworkId} />
                <div className="practice-active-actions" style={{ marginTop: 24 }}>
                  <button
                    className="secondary-button"
                    onClick={() => {
                      setSelectedBreathworkId(null);
                      setDirectPractice(null);
                      setPracticePhase('done');
                      setPracticeActive(false);
                    }}
                  >
                    完了して記録する
                  </button>
                  <button
                    className="ghost-button"
                    onClick={() => {
                      setSelectedBreathworkId(null);
                      setDirectPractice(null);
                      setPracticePhase('guide');
                      setPracticeActive(false);
                    }}
                  >
                    中止する
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Sequence active — Surya Namaskar etc. */}
          {practiceType === 'sequence' && practicePhase === 'guide' && (() => {
            return (
              <div className="sequence-active-section">
                <button className="ghost-button practice-back-btn" onClick={handlePracticeBack}>← 戻る</button>
                <div className="sequence-beginner-intro">
                  <p>12ステップを連続して行うシークエンスです。初めての場合は、動きを確認しながらゆっくり進めましょう。</p>
                  <p><a className="primary-button" href="/?entry=surya-namaskar" target="_blank" rel="noopener noreferrer">練習前に公式動画を見る（別タブ）</a></p>
                </div>
                <SuryaNamaskarExperience
                  sequenceId="surya-namaskar-ayush"
                  onComplete={(_roundsCompleted, durationSec) => {
                    setPracticeDuration(Math.max(1, Math.round(durationSec / 60)));
                    setPracticePhase('done');
                    setPracticeActive(false);
                  }}
                />
                <div className="practice-active-actions" style={{ marginTop: 24 }}>
                  <button
                    className="secondary-button"
                    onClick={() => {
                      setPracticePhase('done');
                      setPracticeActive(false);
                    }}
                  >
                    完了して記録する
                  </button>
                  <button
                    className="ghost-button"
                    onClick={() => {
                      setPracticePhase('guide');
                      setPracticeActive(false);
                      setPracticeType(null);
                      setStep('home');
                    }}
                  >
                    中止する
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Meditation active — when a meditation is selected */}
          {practiceType === 'dhyana' && selectedMeditationId && practicePhase === 'active' && (() => {
            const entry = getMeditationEntry(selectedMeditationId);
            if (!entry) return null;
            return (
              <div className="meditation-active-section">
                <button className="ghost-button practice-back-btn" onClick={handlePracticeBack}>← 戻る</button>
                <MeditationExperience entry={entry} />
                <div className="practice-active-actions" style={{ marginTop: 24 }}>
                  <button
                    className="secondary-button"
                    onClick={() => {
                      setSelectedMeditationId(null);
                      setPracticePhase('done');
                      setPracticeActive(false);
                    }}
                  >
                    完了して記録する
                  </button>
                  <button
                    className="ghost-button"
                    onClick={() => {
                      setSelectedMeditationId(null);
                      setPracticePhase('guide');
                      setPracticeActive(false);
                    }}
                  >
                    中止する
                  </button>
                </div>
              </div>
            );
          })()}

          {/* Phase: List — show all concrete poses */}
          {/* 2026-12-17: AI先生から直接その実践に入ると、画面の下に空の「今日のプログラム」と
              「プログラムを生成する」が残っていた。実践している最中にプログラムを作らせる
              入口は要らないので、実践中で中身が無いときは出さない。 */}
          {posePhase === 'list' && practiceType !== 'dhyana' && practiceType !== 'sequence'
            && !(concretePoses.length === 0 && (practiceActive || practicePhase === 'done')) && (
            <div className="today-plan-inline-display">
              <div className="today-plan-inline-header">
                <h4>今日のプログラム</h4>
                {concretePoses.length > 0 && (
                  <span className="pose-progress-text">{concretePoses.length}つの実践</span>
                )}
              </div>

              {concretePoses.length === 0 ? (
                <div className="today-plan-empty">
                  <p>プログラムがまだありません。</p>
                  <button className="primary-button" onClick={() => void handleGenerateProgram()} disabled={safetyBlocked}>
                    プログラムを生成する
                  </button>
                </div>
              ) : (
                <>
                  <ol className="today-plan-pose-list">
                    {concretePoses.map((pose, idx) => (
                      <li key={idx} className="today-plan-pose-card">
                        <div className="today-plan-pose-card-header">
                          <span className="today-plan-pose-number">{idx + 1}</span>
                          <span className={`type-pill ${pose.type}`}>
                            {pose.type === 'asana' ? 'アーサナ' : pose.type === 'pranayama' ? '呼吸法' : '瞑想'}
                          </span>
                        </div>
                        <div className="today-plan-pose-visual">
                          {pose.type === 'asana' && pose.image && (
                            <img src={pose.image} alt={pose.name} className="today-plan-pose-thumb" loading="lazy"
                              onError={(e) => { e.currentTarget.style.display = 'none'; }}
                            />
                          )}
                          {pose.type === 'asana' && !pose.image && (
                            <div className="today-plan-pose-thumb-fallback">{pose.name}</div>
                          )}
                          {pose.type === 'pranayama' && (
                            <div className="today-plan-pose-thumb-icon">
                              <div className="breathing-circle is-running" style={{ width: 60, height: 60 }}>
                                <div className="breathing-circle-content">
                                  <strong style={{ fontSize: 10 }}>呼吸</strong>
                                </div>
                              </div>
                            </div>
                          )}
                          {pose.type === 'dhyana' && (
                            <div className="today-plan-pose-thumb-icon">
                              <div className="meditation-breath-circle" style={{ width: 60, height: 60, opacity: 0.4 }} />
                            </div>
                          )}
                          <div className="today-plan-pose-info">
                            <strong className="today-plan-pose-name">{pose.name}</strong>
                            {pose.sanskrit && (
                              <span className="today-plan-pose-sanskrit">{pose.sanskrit}</span>
                            )}
                            <span className="today-plan-pose-duration">{pose.id === 'vrksasana' ? '左右各' + Math.floor(pose.defaultMinutes * 30) + '秒＋準備・切替ガイド' : '目安：' + pose.defaultMinutes + '分'}</span>
                          </div>
                        </div>
                        <button
                          className="primary-button today-plan-pose-start-btn"
                          onClick={() => { setPracticeMode('single'); setPoseElapsedTotal(0); selectAsanaForPractice(idx); }}
                        >
                          {pose.type === 'asana' ? 'このポーズのお手本を見る' : '呼吸ガイドを見る'}
                        </button>
                      </li>
                    ))}
                  </ol>

                  <button
                    className="primary-button today-plan-start-all-btn"
                    onClick={() => { setPracticeMode('program'); setPoseElapsedTotal(0); selectAsanaForPractice(0); }}
                  >
                    最初から順番に実践する
                  </button>

                  {/* Program basis */}
                  {todayPlan && todayPlan.sourceSignals.length > 0 && (
                    <div className="ai-teacher-program-basis">
                      <button
                        className="ai-teacher-collapse-toggle"
                        onClick={() => setShowContextSignals((v) => !v)}
                      >
                        このプログラムについて {showContextSignals ? '▲' : '▼'}
                      </button>
                      {showContextSignals && (
                        <>
                          <ul className="ai-teacher-signal-list">
                            {todayPlan.sourceSignals.map((s, idx) => <li key={idx}>{s}</li>)}
                          </ul>
                          {todayPlan.adaptationNotes.length > 0 && (
                            <div className="ai-teacher-plan-reasons">
                              <h5>なぜこのプログラム？</h5>
                              <ul>
                                {todayPlan.adaptationNotes.map((note, idx) => <li key={idx}>{note}</li>)}
                              </ul>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Phase: Guide — show visual guide for current pose */}
          {posePhase === 'guide' && practicePhase === 'guide' && concretePoses[currentPoseIdx] && (
            <div ref={poseGuideRef} className="pose-guide-section">
              <button className="ghost-button practice-back-btn" onClick={handlePracticeBack}>← 戻る</button>
              {/* Progress indicator */}
              <div className="pose-progress-bar">
                <span className="pose-progress-current">{currentPoseIdx + 1} / {concretePoses.length}</span>
                <div className="pose-progress-dots">
                  {concretePoses.map((_, idx) => (
                    <span
                      key={idx}
                      className={`pose-progress-dot ${idx === currentPoseIdx ? 'active' : ''} ${idx < currentPoseIdx ? 'done' : ''}`}
                    />
                  ))}
                </div>
              </div>

              <div className="pose-guide-card">
                <div className="pose-guide-header">
                  <h4>{concretePoses[currentPoseIdx].name}</h4>
                  {concretePoses[currentPoseIdx].sanskrit && (
                    <span className="pose-guide-sanskrit">{concretePoses[currentPoseIdx].sanskrit}</span>
                  )}
                </div>

                <div className="pose-guide-image-wrap">
                  {concretePoses[currentPoseIdx].type === 'asana' && concretePoses[currentPoseIdx].image && (
                    <img
                      src={concretePoses[currentPoseIdx].image}
                      alt={concretePoses[currentPoseIdx].name}
                      className={`pose-guide-image${concretePoses[currentPoseIdx].id === 'tadasana' ? ' pose-guide-image--portrait' : ''}`}
                      onError={(e) => {
                        const img = e.currentTarget;
                        img.style.display = 'none';
                        const fallback = img.nextElementSibling as HTMLElement | null;
                        if (fallback) fallback.style.display = 'flex';
                      }}
                    />
                  )}
                  {(concretePoses[currentPoseIdx].type === 'asana' && !concretePoses[currentPoseIdx].image) && (
                    <div className="pose-guide-image-fallback">
                      <span>{concretePoses[currentPoseIdx].name}</span>
                    </div>
                  )}
                  {concretePoses[currentPoseIdx].type === 'pranayama' && (() => {
                    const bwEntry = getBreathworkEntry(concretePoses[currentPoseIdx].id);
                    if (!bwEntry) return (
                      <div className="pose-guide-image-fallback">
                        <span>呼吸法</span>
                      </div>
                    );
                    return (
                      <BreathworkVisual
                        breathwork={bwEntry}
                        phase="idle"
                        remainingSeconds={0}
                        isRunning={false}
                        isCompleted={false}
                        activeLayer={undefined}
                      />
                    );
                  })()}
                  {concretePoses[currentPoseIdx].type === 'dhyana' && (
                    <div className="pose-guide-image-fallback pose-guide-meditation-fallback">
                      <div className="meditation-breath-circle" style={{ width: 80, height: 80, opacity: 0.4 }} />
                      <span>瞑想</span>
                    </div>
                  )}
                </div>

                {/* Multi-stage images if available */}
                {concretePoses[currentPoseIdx].stages && concretePoses[currentPoseIdx].stages!.length > 0 && (
                  <div className="pose-stages">
                    {concretePoses[currentPoseIdx].stages!.map((stage: PoseStage, sIdx: number) => (
                      <div key={sIdx} className="pose-stage-item">
                        <img src={stage.image} alt={stage.label} className="pose-stage-image" loading="lazy" />
                        <div className="pose-stage-info">
                          <strong>{stage.label}</strong>
                          <p>{stage.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pose-guide-details">
                  <div className="pose-guide-detail-row">
                    <strong>開始姿勢</strong>
                    <p>{concretePoses[currentPoseIdx].startPose}</p>
                  </div>
                  <div className="pose-guide-detail-row">
                    <strong>動き方</strong>
                    <p>{concretePoses[currentPoseIdx].movement}</p>
                  </div>
                  <div className="pose-guide-detail-row">
                    <strong>呼吸</strong>
                    <p>{concretePoses[currentPoseIdx].breathing}</p>
                  </div>
                  <div className="pose-guide-detail-row">
                    <strong>目安時間</strong>
                    <p>{concretePoses[currentPoseIdx].id === 'vrksasana' ? '左右各' + Math.floor(concretePoses[currentPoseIdx].defaultMinutes * 30) + '秒。準備・切替ガイドの時間は別途かかります。' : concretePoses[currentPoseIdx].defaultMinutes + '分'}</p>
                  </div>
                  <div className="pose-guide-detail-row pose-caution-row">
                    <strong>注意</strong>
                    <p>{concretePoses[currentPoseIdx].caution}</p>
                  </div>
                </div>

                {/* Knowledge link — only when verified and link exists */}
                {(() => {
                  const pose = concretePoses[currentPoseIdx];
                  const link = getPoseKnowledgeLink(pose.id);
                  if (!link.available || !link.verified) return null;
                  if (!auth.user) return null;
                  const masterId = link.knowledgeMasterId;
                  if (!masterId) return null;
                  return (
                    <button
                      className="knowledge-link-button"
                      onClick={async () => {
                        setKnowledgeLoading(true);
                        setKnowledgeExplanation(null);
                        const entry = await fetchKnowledgeExplanation(masterId);
                        setKnowledgeExplanation(entry);
                        setKnowledgeLoading(false);
                      }}
                    >
                      詳しく知る
                    </button>
                  );
                })()}

                {/* Voice guide toggle */}
                <div className="ai-teacher-voice-toggle">
                  <span className="ai-teacher-voice-toggle-label">音声ガイド</span>
                  <button
                    className={voiceGuideOn ? 'secondary-button' : 'ghost-button'}
                    onClick={() => setVoiceGuideOn((v) => !v)}
                  >
                    {voiceGuideOn ? 'ON' : 'OFF'}
                  </button>
                  {voiceEngine.available && (
                    <button
                      className="ghost-button ai-teacher-voice-test-btn"
                      onClick={handleTestVoice}
                    >
                      音声をテスト
                    </button>
                  )}
                  {!voiceEngine.available && voiceGuideOn && (
                    <span className="ai-teacher-voice-unavailable">この端末では音声ガイドを利用できません。字幕で案内します。</span>
                  )}
                </div>
                {voiceEngine.available && (
                  <div className="ai-teacher-voice-status">
                    <span className="ai-teacher-voice-status-dot" data-status={voiceStatus} />
                    <span className="ai-teacher-voice-status-text">
                      {voiceStatus === 'playing' ? '再生中' : voiceStatus === 'stopped' ? '停止中' : voiceStatus === 'available' ? '利用可能' : '利用不可'}
                    </span>
                    {voiceName && auth.profile?.is_admin && <span className="ai-teacher-voice-status-name">音声: {voiceName}</span>}
                    {voiceError && <span className="ai-teacher-voice-status-error">音声ガイドを再生できませんでした。字幕を見ながら実践できます。</span>}
                  </div>
                )}
                {auth.profile?.is_admin && (
                <div className="ai-teacher-voice-diag" hidden={!auth.profile?.is_admin}>
                  <span>engine: {engineType === 'browser-tts' ? 'Browser TTS' : engineType === 'audio-file' ? 'AudioContext' : 'none'}</span>
                  <span>speechSynthesis: {ttsAvailable ? 'available' : 'unavailable'}</span>
                  {ttsAvailable && <span>voices: {voiceDiag.voicesCount}件</span>}
                  {ttsAvailable && <span>JA voices: {voiceDiag.jaCount}件</span>}
                  {ttsAvailable && <span>speaking: {voiceDiag.speaking ? 'true' : 'false'}</span>}
                  {ttsAvailable && <span>pending: {voiceDiag.pending ? 'true' : 'false'}</span>}
                  {ttsAvailable && <span>paused: {voiceDiag.paused ? 'true' : 'false'}</span>}
                  {voiceDiag.lastEvent && <span>last event: {voiceDiag.lastEvent}</span>}
                  {voiceDiag.errorCode && <span className="ai-teacher-voice-diag-error">error: {voiceDiag.errorCode}</span>}
                </div>
                )}
                {engineType === 'audio-file' && auth.profile?.is_admin && (() => {
                  const ad = getAudioDiagnostic();
                  return (
                    <div className="ai-teacher-voice-diag" hidden={!auth.profile?.is_admin}>
                      <span>context: {ad.contextState}</span>
                      {ad.lastCue && <span>lastCue: {ad.lastCue}</span>}
                      {ad.lastPlayResult && <span>play: {ad.lastPlayResult}</span>}
                      {ad.lastError && <span className="ai-teacher-voice-diag-error">err: {ad.lastError}</span>}
                    </div>
                  );
                })()}

                {/* Camera mirror — available before and during practice */}
                <CameraMirrorStatus camera={camera} />
                <div className="ai-teacher-camera-section ai-teacher-camera-section--guide">
                  <button
                    className={cameraOn ? 'secondary-button' : 'primary-button'}
                    onClick={() => cameraOn ? camera.controller.stop() : camera.start()}
                  >
                    {cameraOn ? 'カメラを閉じる' : 'カメラを鏡として使う'}
                  </button>
                  <p className="ai-teacher-camera-hint">{concretePoses[currentPoseIdx]?.type === 'asana' ? 'お手本を見ながら、自分の動きを画面で確認できます。' : '呼吸ガイドに合わせて、自分の姿勢を画面で確認できます。'}</p>
                  {cameraOn && (
                    <div className="ai-teacher-video-wrap">
                      <div className="ai-teacher-video-container">
                        <video ref={camera.controller.attach} autoPlay muted playsInline className="ai-teacher-video ai-teacher-video-mirror" />
                        <div className="ai-teacher-camera-overlay">
                          <span className="ai-teacher-overlay-text">{camera.state.status === 'playing' ? '自分の動きを確認中' : 'カメラを準備中'}</span>
                          <button
                            className="ghost-button ai-teacher-camera-switch-btn"
                            disabled={camera.state.status === 'requesting'}
                        onClick={() => void camera.controller.start(cameraFacingMode === 'user' ? 'environment' : 'user')}
                          >
                            {cameraFacingMode === 'user' ? '背面へ切替' : '前面へ切替'}
                          </button>
                        </div>
                      </div>
                      <p className="ai-teacher-demo-note">{CAMERA_DISCLAIMER.ja}</p>
                    </div>
                  )}
                </div>

                <div className="pose-guide-actions">
                  <button
                    className="ghost-button pose-guide-back-btn"
                    onClick={() => { setPosePhase('list'); setPracticePhase('guide'); }}
                  >
                    一覧に戻る
                  </button>
                  <button
                    className="primary-button pose-guide-start-btn"
                    onClick={() => {
                      if (practiceEntryBlocked) return;
                      asanaClockRuntimeRef.current?.dispose();
                      asanaClockRuntimeRef.current = null;
                      asanaRuntimeRef.current?.dispose();
                      asanaRuntimeRef.current = null;
                      setCurrentSubtitle('');
                      setAsanaVisualStage(null);
                      const pose = concretePoses[currentPoseIdx];
                      setPracticeType(pose.type);
                      setPracticeDuration(pose.defaultMinutes);
                      setPracticePhase('active');
                      setPracticeActive(true);
                      setSessionStartedAt(Date.now());
                      setPracticeAborted(false);
                      setPracticeSessionId(prev => prev ?? crypto.randomUUID());
                      setPracticePaused(false);
                      setPracticeFinishing(false);
                      if (pose.type === 'dhyana') {
                        setSelectedMeditationId(pose.id);
                        setTimerRunning(false);
                        setSelectedGuide(null);
                      } else if (pose.type === 'pranayama') {
                        unlockAudioContext();
                        setSelectedBreathworkId(pose.id);
                        setTimerRunning(false);
                        setSelectedGuide(null);
                      } else {
                        setTimerRunning(true);
                        setSelectedGuide(null);
                        const totalSec = pose.defaultMinutes * 60;
                        setSimpleTimerRemaining(pose.id === 'vrksasana' ? 0 : totalSec);
                        simpleTimerTotalRef.current = totalSec;
                        simpleTimerStartRef.current = Date.now();
                        startVoiceGuide(pose);
                      }
                    }}
                  >
                    実践スタート
                  </button>
                </div>
              </div>

              {knowledgeLoading && (
                <div className="knowledge-explanation-box">
                  <p className="knowledge-loading">読み込み中…</p>
                </div>
              )}
              {knowledgeExplanation && (
                <div className="knowledge-explanation-box">
                  <h4 className="knowledge-explanation-title">{knowledgeExplanation.title}</h4>
                  <p className="knowledge-explanation-text">{knowledgeExplanation.publicContent}</p>
                  <span className="chat-knowledge-badge">Yoga Knowledgeを参考にしています</span>
                  <button className="ghost-button knowledge-close-button" onClick={() => setKnowledgeExplanation(null)}>閉じる</button>
                </div>
              )}
            </div>
          )}

          {/* Phase: Active — practice with timer */}
          {practicePhase === 'active' && posePhase !== 'done' && !(practiceType === 'dhyana' && selectedMeditationId) && !(practiceType === 'pranayama' && selectedBreathworkId) && (
            <div ref={activePracticeRef} className="practice-active-section">
              <button className="ghost-button practice-back-btn" onClick={handlePracticeBack}>← 戻る</button>
              <div className="practice-active-header">
                <h4>{concretePoses[currentPoseIdx]?.name ?? selectedGuide?.name ?? '実践中'}</h4>
                <span className="practice-active-round">
                  {currentPoseIdx + 1} / {concretePoses.length}
                </span>
              </div>

              {/* Progress indicator during practice */}
              <div className="pose-progress-bar">
                <div className="pose-progress-dots">
                  {concretePoses.map((_, idx) => (
                    <span
                      key={idx}
                      className={`pose-progress-dot ${idx === currentPoseIdx ? 'active' : ''} ${idx < currentPoseIdx ? 'done' : ''}`}
                    />
                  ))}
                </div>
              </div>

              <CameraMirrorStatus camera={camera} />
              {cameraOn && <button type="button" className="secondary-button" onClick={camera.controller.stop}>カメラを閉じる</button>}
              {/* Sticky camera + mini guide during practice */}
              {cameraOn && (
                <div className="practice-sticky-camera">
                  <div className="ai-teacher-video-container">
                    <video ref={camera.controller.attach} autoPlay muted playsInline className="ai-teacher-video ai-teacher-video-mirror" />
                    <div className="ai-teacher-camera-overlay">
                      <span className="ai-teacher-overlay-text">{camera.state.status === 'playing' ? '自分の動きを確認中' : 'カメラを準備中'}</span>
                      <button
                        className="ghost-button ai-teacher-camera-switch-btn"
                        disabled={camera.state.status === 'requesting'}
                        onClick={() => void camera.controller.start(cameraFacingMode === 'user' ? 'environment' : 'user')}
                      >
                        {cameraFacingMode === 'user' ? '背面へ切替' : '前面へ切替'}
                      </button>
                    </div>
                    {concretePoses[currentPoseIdx] && (
                      <div className="practice-mini-guide-overlay">
                        {concretePoses[currentPoseIdx].image
                          ? <img src={concretePoses[currentPoseIdx].image} alt="" />
                          : <span className="practice-mini-guide-no-image">お手本画像を準備中</span>}
                        <span>{concretePoses[currentPoseIdx].name}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Reference visual during practice */}
              {concretePoses[currentPoseIdx]?.type === 'asana' && concretePoses[currentPoseIdx]?.image && (
                <div className="practice-reference-visual">
                  <img src={concretePoses[currentPoseIdx].image} alt={concretePoses[currentPoseIdx].name} loading="lazy" style={bilateralSide === 'left' && concretePoses[currentPoseIdx].bilateral ? { transform: 'scaleX(-1)' } : undefined} />
                  {concretePoses[currentPoseIdx].bilateral && (
                    <span className="practice-bilateral-label">{bilateralSide === 'right' ? '右側' : '左側'}</span>
                  )}
                </div>
              )}

              {/* Visual stage for clock-driven poses (catcow) */}
              {asanaVisualStage && concretePoses[currentPoseIdx] && (() => {
                const stageImages: Record<string, string> = { cow: '/pose-cow.webp', cat: '/pose-cat.webp' };
                const src = stageImages[asanaVisualStage];
                if (!src) return null;
                const label = asanaVisualStage === 'cow' ? '吸う：牛のポーズ' : '吐く：猫のポーズ';
                return (
                  <div className="practice-visual-stage">
                    <img src={src} alt={label} className="practice-visual-stage-img" />
                    <span className="practice-visual-stage-label">{label}</span>
                  </div>
                );
              })()}

              {/* Timer */}
              {selectedGuide?.hasTimer && timerRunning && (
                <div className="practice-timer">
                  <div className="breathing-orb-stage">
                    <div className="breathing-orb-halo" />
                    <div className="breathing-circle is-running" aria-live="polite">
                      <div className="breathing-circle-content">
                        <strong>{selectedGuide.timerPhases![timerPhaseIdx]?.label ?? ''}</strong>
                        <span>{timerRemaining}</span>
                      </div>
                    </div>
                  </div>
                  <p className="practice-timer-body">
                    {selectedGuide.timerPhases![timerPhaseIdx]?.body ?? ''}
                  </p>
                </div>
              )}

              {(!selectedGuide || !selectedGuide.hasTimer) && timerRunning && (
                <div className="practice-timer">
                  <div className="breathing-orb-stage">
                    <div className="breathing-orb-halo" />
                    <div className="breathing-circle is-running" aria-live="polite">
                      <div className="breathing-circle-content">
                        {concretePoses[currentPoseIdx]?.id === 'vrksasana' ? (
                          <TreeHoldTimer remaining={simpleTimerRemaining} holdSeconds={Math.floor(concretePoses[currentPoseIdx].defaultMinutes * 30)} />
                        ) : <>
                          <strong>{practiceFinishing ? '仕上げのガイド中' : '実践中'}</strong>
                          <span>{practiceFinishing ? '最後の説明です' : `${Math.floor(simpleTimerRemaining / 60)}:${String(simpleTimerRemaining % 60).padStart(2, '0')}`}</span>
                        </>}
                      </div>
                    </div>
                  </div>
                  <p className="practice-timer-body">{concretePoses[currentPoseIdx]?.type === 'asana' ? 'お手本画像を見ながら、ゆっくり実践してください。' : '呼吸ガイドを見ながら、音声に合わせて実践しましょう。'}</p>
                </div>
              )}

              {/* Subtitle */}
              {currentSubtitle && (
                <div className="practice-subtitle" aria-live="polite">
                  {currentSubtitle}
                </div>
              )}

              {/* Camera toggle (if not already on) */}
              {!cameraOn && (
                <div className="ai-teacher-camera-section">
                  <button
                    className="primary-button"
                    onClick={camera.start}
                  >
                    カメラを鏡として使う
                  </button>
                  <p className="ai-teacher-demo-note">{CAMERA_DISCLAIMER.ja}</p>
                </div>
              )}

              <div className="practice-active-actions">
                {practicePaused ? (
                  <button
                    className="primary-button"
                    onClick={handleResumePractice}
                  >
                    再開する
                  </button>
                ) : (
                  <button
                    className="secondary-button"
                    onClick={handlePausePractice}
                  >
                    一時停止
                  </button>
                )}
                <button
                  className="secondary-button practice-abort-btn"
                  onClick={handleAbortPractice}
                >
                  中止する
                </button>
              </div>
              <p className="practice-active-hint">
                タイマーが終わったら、次のポーズのお手本を確認して進みます。
              </p>
            </div>
          )}

          {/* Phase: Done — after pose practice, show next pose or final recording */}
          {practicePhase === 'done' && !practiceAborted && (
            <div className="practice-done-section">
              {/* 2026-12-17: 単体の実践だと「0 / 0 全完了」と出ていた。数えるものが無ければ出さない。 */}
              {practiceType !== 'sequence' && concretePoses.length > 0 && (
                <div className="pose-progress-bar">
                  <span className="pose-progress-current">
                    {currentPoseIdx + 1 < concretePoses.length
                      ? `${currentPoseIdx + 1} / ${concretePoses.length} 完了`
                      : `${concretePoses.length} / ${concretePoses.length} 全完了`}
                  </span>
                  <div className="pose-progress-dots">
                    {concretePoses.map((_, idx) => (
                      <span
                        key={idx}
                        className={`pose-progress-dot ${idx <= currentPoseIdx ? 'done' : ''} ${idx === currentPoseIdx ? 'active' : ''}`}
                      />
                    ))}
                  </div>
                </div>
              )}

              {practiceType !== 'sequence' && practiceMode === 'program' && currentPoseIdx < concretePoses.length - 1 ? (
                <div className="pose-next-section">
                  <h4>おつかれさまでした</h4>
                  <p>{concretePoses[currentPoseIdx].name} 完了！{concretePoses[currentPoseIdx]?.type === 'asana' ? '次のポーズのお手本画像を見ましょう。' : '次の呼吸ガイドを見ましょう。'}</p>
                  <div className="pose-next-preview">
                    {concretePoses[currentPoseIdx + 1].image
                      ? <img src={concretePoses[currentPoseIdx + 1].image} alt="" className="pose-next-thumb" />
                      : <div className="pose-next-thumb pose-next-thumb-placeholder"><span>お手本画像を準備中</span></div>}
                    <div>
                      <strong>次：{concretePoses[currentPoseIdx + 1].name}</strong>
                      {concretePoses[currentPoseIdx + 1].sanskrit && (
                        <span className="pose-next-sanskrit">{concretePoses[currentPoseIdx + 1].sanskrit}</span>
                      )}
                      <span className="pose-next-duration">{concretePoses[currentPoseIdx + 1].defaultMinutes}分</span>
                    </div>
                  </div>
                  <div className="pose-next-actions">
                    <button
                      className="primary-button"
                      onClick={() => selectAsanaForPractice(currentPoseIdx + 1)}
                    >
                      {concretePoses[currentPoseIdx]?.type === 'asana' ? '次のポーズのお手本を見る' : '次の呼吸ガイドを見る'}
                    </button>
                    <button
                      className="ghost-button"
                      onClick={() => { setPosePhase('list'); setPracticePhase('guide'); }}
                    >
                      一覧に戻る
                    </button>
                  </div>
                </div>
              ) : (
                <div className="pose-final-section">
                  {isEventDemo ? (
                    <>
                      <h4>デモ完了</h4>
                      <p>約3分の体験、お疲れさまでした。AI先生とのヨガをいかがでしたか？</p>
                      <div className="pose-total-time">
                        合計実践時間：約{Math.max(1, Math.round((poseElapsedTotal > 0 ? poseElapsedTotal : (simpleTimerStartRef.current ? Math.max(1, Math.round((Date.now() - simpleTimerStartRef.current) / 1000)) : practiceDuration * 60)) / 60))}分
                      </div>
                      <div className="pose-final-continue pose-final-continue--event-demo">
                        <p className="pose-final-line-benefit">イベントのあとも、LINEで今日のヨガやAI先生を続けられます。</p>
                        <a className="primary-button pose-final-line-cta pose-final-line-cta--primary" href="https://line.me/R/ti/p/%40159ppbis" target="_blank" rel="noopener noreferrer">LINEでYoga AIを続ける</a>
                        <div className="pose-final-nav">
                          <button className="ghost-button" onClick={onOpenDiagnosis}>無料AI診断をする</button>
                          <button className="ghost-button" onClick={onOpenMyPage}>{auth.user ? 'myYOGAカルテを見る' : 'ログインしてカルテに残す'}</button>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* 2026-12-17: 呼吸ひとつでも「全プログラム完了！」と出ていた。
                          プログラムが無いときは、その実践の名前で呼ぶ。 */}
                      <h4>{concretePoses.length > 0 && practiceMode === 'program' && currentPoseIdx >= concretePoses.length - 1
                        ? '全プログラム完了！'
                        : activePracticeName ? `${activePracticeName} 完了！` : '全プログラム完了！'}</h4>
                      <p>お疲れさまでした。今日の実践を記録しましょう。</p>
                      <div className="pose-total-time">
                        合計実践時間：約{Math.max(1, Math.round((poseElapsedTotal > 0 ? poseElapsedTotal : (simpleTimerStartRef.current ? Math.max(1, Math.round((Date.now() - simpleTimerStartRef.current) / 1000)) : practiceDuration * 60)) / 60))}分
                      </div>
                      <div className="field-grid">
                        <div className="field">
                          <label>実践後の気分</label>
                          <select value={moodAfter} onChange={(e) => setMoodAfter(e.target.value)}>
                            <option value="">選択してください</option>
                            {MOOD_AFTER_OPTIONS.map((m) => <option key={m} value={m}>{m}</option>)}
                          </select>
                        </div>
                        <div className="field">
                          <label>実践時間（分）</label>
                          <input type="number" min={1} max={120} value={Math.max(1, Math.round((poseElapsedTotal > 0 ? poseElapsedTotal : (simpleTimerStartRef.current ? Math.max(1, Math.round((Date.now() - simpleTimerStartRef.current) / 1000)) : practiceDuration * 60)) / 60))}
                            onChange={(e) => setPracticeDuration(Number(e.target.value))} />
                        </div>
                      </div>
                      <div className="field">
                        <label>自由メモ（任意）</label>
                        <input value={practiceNote} onChange={(e) => setPracticeNote(e.target.value)} placeholder="今日の気づきやメモ" />
                      </div>
                      <div className="practice-fit-ask">
                        <span className="practice-fit-label">今日のはどうでしたか？（任意）</span>
                        <div className="practice-fit-options">
                          {([['just_right', 'ちょうどよかった'], ['too_hard', '少しきつかった'], ['too_easy', '物足りなかった']] as const).map(([value, label]) => (
                            <button
                              key={value}
                              type="button"
                              className={`select-chip practice-fit-chip ${practiceFit === value ? 'is-selected' : ''}`}
                              aria-pressed={practiceFit === value}
                              onClick={() => setPracticeFit((prev) => (prev === value ? null : value))}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <button className="primary-button practice-save-btn" onClick={handleCompletePractice} disabled={isSavingPractice}>
                        {isSavingPractice ? '保存中…' : '記録して完了する'}
                      </button>
                      <div className="pose-final-continue">
                        <p className="pose-final-line-benefit">今日のヨガやAI先生を、イベントのあともLINEから続けられます。</p>
                        <a className="primary-button pose-final-line-cta" href="https://line.me/R/ti/p/%40159ppbis" target="_blank" rel="noopener noreferrer">LINEでYoga AIを続ける</a>
                        <div className="pose-final-nav">
                          <button className="ghost-button" onClick={onOpenDiagnosis}>AI診断を受ける</button>
                          <button className="ghost-button" onClick={onOpenMyPage}>{auth.user ? 'myYOGAカルテを見る' : 'ログインしてカルテに残す'}</button>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {showExitConfirm && (
            <div className="practice-exit-confirm-overlay" onClick={() => setShowExitConfirm(false)}>
              <div className="practice-exit-confirm-dialog" onClick={(e) => e.stopPropagation()}>
                <p className="practice-exit-confirm-text">実践を終了して戻りますか？</p>
                <div className="practice-exit-confirm-actions">
                  <button className="primary-button" onClick={() => setShowExitConfirm(false)}>続ける</button>
                  <button className="ghost-button" onClick={confirmPracticeExit}>終了して戻る</button>
                </div>
              </div>
            </div>
          )}
          {saveStatus && <p className="ai-teacher-save-status">{saveStatus}</p>}
        </section>
      )}

      {/* STEP 7: Records */}
      {step === 'step7' && (
        <section className="panel ai-teacher-step-panel">
          <h3>STEP 7 — 今日の記録</h3>
          {saveStatus && <p className="ai-teacher-save-status">{saveStatus}</p>}
          {saveState === 'cloud_saved' && <p className="ai-teacher-record-source">実践記録をクラウドに保存しました。</p>}
          {saveState === 'local_pending' && (
            <div className="ai-teacher-record-source">
              <p>クラウドに保存できなかったため、この端末に一時保存しました。</p>
              {auth.user && getLocalPendingLogs().length > 0 && (
                <button className="secondary-button" onClick={() => void handleRetrySync()} disabled={isRetryingSync}>
                  {isRetryingSync ? '同期中…' : 'クラウドに再同期する'}
                </button>
              )}
            </div>
          )}
          {saveState === 'error' && <p className="ai-teacher-record-source">実践記録を保存できませんでした。</p>}
          {saveState === 'idle' && auth.user && <p className="ai-teacher-record-source">実践記録はクラウドに保存されます。</p>}
          {saveState === 'idle' && !auth.user && <p className="ai-teacher-record-source">実践記録はこの端末のローカルに保存されています。ログインするとクラウド保存が可能です。</p>}

          {mergedLogs.length > 0 ? (
            <div className="ai-teacher-record-list">
              <h4>最近の実践記録</h4>
              {mergedLogs.slice(0, 10).map((log) => {
                const type = log.practice_type;
                const typeLabel = type === 'asana' ? 'アーサナ' : type === 'pranayama' ? '呼吸法' : type === 'program' ? 'プログラム' : '瞑想';
                const date = new Date(log.created_at).toLocaleDateString('ja-JP');
                return (
                  <div key={log.id} className="ai-teacher-record-card">
                    <div className="ai-teacher-record-header">
                      <span className={`type-pill ${type}`}>{typeLabel}</span>
                      <strong>{log.practice_name}</strong>
                      {log.ai_teacher_used && <span className="ai-teacher-badge">AI Teacher</span>}
                      {'sync_status' in log && (log as LocalPracticeLog).sync_status === 'pending' && <span className="ai-teacher-badge ai-teacher-badge-pending">未同期</span>}
                    </div>
                    <div className="ai-teacher-record-meta">
                      <span>📅 {date}</span>
                      <span>⏱ {log.duration_min ?? '-'}分</span>
                      {log.mood_before && <span>前: {log.mood_before}</span>}
                      {log.mood_after && <span>後: {log.mood_after}</span>}
                    </div>
                    {log.note && <p className="ai-teacher-record-note">{log.note}</p>}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="ai-teacher-no-records">まだ実践記録がありません。STEP 6で実践を始めましょう。</p>
          )}

          {nextSuggestion && (
            <div className="ai-teacher-next-suggestion">
              <h4>次回の提案</h4>
              <p>{nextSuggestion.text}</p>
              {nextSuggestion.suggestedType && (
                <button className="secondary-button" disabled={safetyBlocked || practiceEntryBlocked || (memoryConcerns.length > 0 && (planIsStale || !program))} onClick={() => {
                  if (safetyBlocked || practiceEntryBlocked || (memoryConcerns.length > 0 && (planIsStale || !program))) return;
                  setPracticeEntrySource('step7');
                  setPracticeType(nextSuggestion.suggestedType as 'asana' | 'pranayama' | 'dhyana');
                  setActivePracticeName(nextSuggestion.text ?? null);
                  if (nextSuggestion.suggestedDuration) setPracticeDuration(nextSuggestion.suggestedDuration);
                  setSelectedGuide(null); setPracticePhase('guide');
                  setStep('step6');
                  clearNextSuggestion();
                  setNextSuggestion(null);
                }}>
                  {safetyBlocked ? '安全確認が必要です' : practiceEntryBlocked ? '今日の状態を確認してください' : (memoryConcerns.length > 0 && (planIsStale || !program)) ? 'プログラムを再生成してください' : 'この提案で始める'}
                </button>
              )}
            </div>
          )}
          <div className="ai-teacher-step7-cta">
            <button className="primary-button" onClick={onOpenMyPage}>myYOGAカルテで実践履歴を見る</button>
            {practiceEntrySource === 'step5' && (
              <button className="secondary-button" onClick={() => { setPracticeEntrySource(null); setStep('step5'); }}>AI先生に戻る</button>
            )}
          </div>
          <p className="ai-teacher-safety-note">気分は感じ方のメモであり、医療診断ではありません。</p>
        </section>
      )}

      {/* STEP 8: Growth */}
      {step === 'step8' && (
        <section className="panel ai-teacher-step-panel">
          <h3>STEP 8 — 先生が育つ</h3>
          <div className="ai-teacher-growth-grid">
            <div className="ai-teacher-growth-stat">
              <strong>{practiceCount}</strong>
              <span>累計実践回数</span>
            </div>
            <div className="ai-teacher-growth-stat">
              <strong>{growth.streakDays}</strong>
              <span>継続日数</span>
            </div>
            <div className="ai-teacher-growth-stat">
              <strong>{growth.relationshipLevel.toFixed(1)}</strong>
              <span>関係性レベル</span>
            </div>
            <div className="ai-teacher-growth-stat">
              <strong>{growth.understandingLevel.toFixed(1)}</strong>
              <span>理解度レベル</span>
            </div>
          </div>

          {/* RELATIONSHIP */}
          <div className="ai-teacher-relationship-section">
            <h4>RELATIONSHIP</h4>
            {(() => {
              const stage = getRelationshipStage(practiceCount);
              const pct = Math.min(100, ((practiceCount - stage.min) / (stage.max - stage.min)) * 100);
              return (
                <>
                  <div className="ai-teacher-relationship-stage">
                    <span className="ai-teacher-relationship-label">{stage.label}</span>
                    <span className="ai-teacher-relationship-count">{practiceCount} / {stage.max} sessions</span>
                  </div>
                  <div className="ai-teacher-progress-bar">
                    <div className="ai-teacher-progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <p className="ai-teacher-relationship-note">
                    これはAI先生との利用・実践履歴に基づく関係性の演出です。医学的に理解していることを意味するものではありません。
                  </p>
                </>
              );
            })()}
          </div>

          {/* UNDERSTANDING */}
          <div className="ai-teacher-understanding-section">
            <h4>UNDERSTANDING</h4>
            {(() => {
              const axis = calcUnderstandingAxis(growth, !!persona);
              const axes = [
                { label: '実践', value: axis.practice, icon: '🧘' },
                { label: '好み', value: axis.preference, icon: '⚙️' },
                { label: '継続', value: axis.continuity, icon: '🌱' },
              ];
              return (
                <div className="ai-teacher-understanding-grid">
                  {axes.map((a) => (
                    <div key={a.label} className="ai-teacher-axis-card">
                      <span className="ai-teacher-axis-icon">{a.icon}</span>
                      <strong>{a.label}</strong>
                      <div className="ai-teacher-axis-bar">
                        <div className="ai-teacher-axis-fill" style={{ width: `${a.value}%` }} />
                      </div>
                      <span className="ai-teacher-axis-value">{a.value}%</span>
                    </div>
                  ))}
                </div>
              );
            })()}
            <p className="ai-teacher-understanding-note">
              この表示は実践履歴や設定情報に基づく目安です。
            </p>
          </div>

          {/* AI先生が覚えていること */}
          <div className="ai-teacher-memory-section">
            <button className="ai-teacher-collapse-toggle" onClick={() => setShowMemorySummary((v) => !v)}>
              AI先生が覚えていること {showMemorySummary ? '▲' : '▼'}
            </button>
            {showMemorySummary && (
              <ul className="ai-teacher-memory-list">
                {buildMemorySummary(growth, localLogs, cloudLogs, auth.user != null).map((m, idx) => <li key={idx}>{m}</li>)}
              </ul>
            )}
          </div>

          {/* 先生が知っていること */}
          {growth.facts.length > 0 && (
            <div className="ai-teacher-growth-section">
              <h4>先生が知っていること</h4>
              <ul className="ai-teacher-facts-list">
                {growth.facts.map((f, idx) => <li key={idx}>{f}</li>)}
              </ul>
            </div>
          )}

          {/* Prefs UI */}
          <div className="ai-teacher-prefs-section">
            <h4>好みの設定</h4>
            <p className="ai-teacher-prefs-desc">先生の説明や声かけの好みを設定できます。医療・身体情報は保存しません。</p>
            <div className="ai-teacher-prefs-grid">
              <div className="ai-teacher-pref-item">
                <label>説明量</label>
                <div className="chip-grid">
                  {PREF_EXPLANATION_OPTIONS.map((o) => (
                    <button key={o.v} className={`select-chip ${growth.prefs.explanation === o.v ? 'active' : ''}`}
                      onClick={() => {
                        const ng = { ...growth, prefs: { ...growth.prefs, explanation: o.v } };
                        saveGrowth(ng); setGrowth(ng);
                      }}>{o.label}</button>
                  ))}
                </div>
              </div>
              <div className="ai-teacher-pref-item">
                <label>声かけ</label>
                <div className="chip-grid">
                  {PREF_CUE_OPTIONS.map((o) => (
                    <button key={o.v} className={`select-chip ${growth.prefs.cue === o.v ? 'active' : ''}`}
                      onClick={() => {
                        const ng = { ...growth, prefs: { ...growth.prefs, cue: o.v } };
                        saveGrowth(ng); setGrowth(ng);
                      }}>{o.label}</button>
                  ))}
                </div>
              </div>
              <div className="ai-teacher-pref-item">
                <label>励まし</label>
                <div className="chip-grid">
                  {PREF_PRAISE_OPTIONS.map((o) => (
                    <button key={o.v} className={`select-chip ${growth.prefs.praise === o.v ? 'active' : ''}`}
                      onClick={() => {
                        const ng = { ...growth, prefs: { ...growth.prefs, praise: o.v } };
                        saveGrowth(ng); setGrowth(ng);
                      }}>{o.label}</button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Adapt */}
          <div className="ai-teacher-adapt-section">
            <h4>先生の指導の変化</h4>
            {getAdaptMessages(growth.prefs).length > 0 ? (
              <ul className="ai-teacher-adapt-list">
                {getAdaptMessages(growth.prefs).map((m, idx) => <li key={idx}>{m}</li>)}
              </ul>
            ) : (
              <p className="ai-teacher-adapt-default">標準的な指導で進めています。好みの設定を変更すると、先生の指導が変わります。</p>
            )}
          </div>

          {/* 最近の実践履歴 */}
          <div className="ai-teacher-history-section">
            <h4>最近の実践履歴</h4>
            {mergedLogs.length > 0 ? (
              <div className="ai-teacher-history-list">
                {mergedLogs.slice(0, 20).map((log) => {
                  const type = log.practice_type;
                  const typeLabel = type === 'asana' ? 'アーサナ' : type === 'pranayama' ? '呼吸法' : type === 'program' ? 'プログラム' : '瞑想';
                  const date = new Date(log.created_at).toLocaleDateString('ja-JP');
                  return (
                    <div key={log.id} className="ai-teacher-history-row">
                      <span className={`type-pill ${type}`}>{typeLabel}</span>
                      <strong>{log.practice_name}</strong>
                      <span className="ai-teacher-history-duration">{log.duration_min ?? '-'}分</span>
                      {log.mood_after && <span className="ai-teacher-history-mood">後: {log.mood_after}</span>}
                      {'sync_status' in log && (log as LocalPracticeLog).sync_status === 'pending' && <span className="ai-teacher-badge ai-teacher-badge-pending">未同期</span>}
                      <small>{date}</small>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="ai-teacher-no-records">まだ実践履歴がありません。</p>
            )}
          </div>

          <div className="ai-teacher-step8-cta">
            <button className="secondary-button" onClick={onOpenMyPage}>myYOGAカルテで実践履歴を見る</button>
          </div>
          <p className="ai-teacher-safety-note">
            成長データに医療・身体情報は保存されません。
          </p>
        </section>
      )}

      {dryRunMode && (
        <section className="panel ai-teacher-step-panel">
          <h3>LLM Request Dry Run（LLM未送信）</h3>
          <p className="ai-teacher-safety-note">この画面は開発・受入テスト用です。LLM APIへの通信は行いません。Guard通過後のpayloadだけを表示します。</p>
          <div className="ai-teacher-chat-input-row">
            <input
              value={dryRunInput}
              onChange={(e) => setDryRunInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleDryRun(); }}
              placeholder="質問を入力（例: タダーサナとは？）"
            />
            <button className="primary-button" onClick={handleDryRun} disabled={dryRunLoading}>{dryRunLoading ? '…' : 'Dry Run実行'}</button>
          </div>
          {dryRunResult && (
            <div className="knowledge-explanation-box">
              <p><strong>結果:</strong> {dryRunResult.reasonLabel}</p>
              <p><strong>採用件数:</strong> {dryRunResult.adoptedCount}</p>
              {dryRunResult.adoptedMasterIds.length > 0 && (
                <p><strong>採用master_id:</strong> {dryRunResult.adoptedMasterIds.join(', ')}</p>
              )}
              <p><strong>LLM送信:</strong> なし（Dry Run）</p>
              {dryRunResult.payloadJson && (
                <pre className="dry-run-payload-json">{dryRunResult.payloadJson}</pre>
              )}
            </div>
          )}
        </section>
      )

      }
      {/* Quick links */}
      {!(chatFocus && step === 'step5') && (
      <section className="panel ai-teacher-quick-links">
        <div className="section-inline-header tight">
          <h3>関連する機能</h3>
        </div>
        <div className="quick-link-grid">
          <button className="quick-link-card" onClick={onOpenMyPage}><strong>myYOGAカルテ</strong><span>実践記録と診断履歴を見る</span></button>
          <button className="quick-link-card" onClick={onOpenProYoga}><strong>Pro Yoga</strong><span>資格・検定の学習を始める</span></button>
        </div>
      </section>
      )}
    </div>
  );
}

// ── Helpers ──

function updateFavoriteTypes(current: string[], type: string): string[] {
  const counts: Record<string, number> = {};
  for (const t of current) counts[t] = (counts[t] ?? 0) + 1;
  counts[type] = (counts[type] ?? 0) + 1;
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([k]) => k);
}

function updateFacts(current: string[], type: string, duration: number): string[] {
  const facts = [...current];
  if (duration <= 5) facts.push('短い練習を好む');
  if (type === 'pranayama') facts.push('呼吸法をよく選ぶ');
  if (type === 'dhyana') facts.push('瞑想をよく実践する');
  if (type === 'asana') facts.push('アーサナをよく実践する');
  // Deduplicate, keep last 10
  return [...new Set(facts)].slice(-10);
}

function updateStreak(currentStreak: number, lastDate: string | null): number {
  const today = new Date().toISOString().slice(0, 10);
  if (!lastDate) return 1;
  if (lastDate === today) return currentStreak;
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yKey = yesterday.toISOString().slice(0, 10);
  if (lastDate === yKey) return currentStreak + 1;
  return 1;
}

function buildMemorySummary(growth: AITeacherGrowth, localLogs: LocalPracticeLog[], cloudLogs: PracticeLog[], isLoggedIn: boolean): string[] {
  const summary: string[] = [];
  const logs = isLoggedIn ? cloudLogs : localLogs;
  const durations = logs.map((l) => l.duration_min).filter((d): d is number => d != null);
  if (durations.length > 0) {
    const avg = Math.round(durations.reduce((a, b) => a + b, 0) / durations.length);
    summary.push(`${avg}分前後の実践をよく選ぶ`);
  }
  if (growth.favoriteTypes.length > 0) {
    const labels = growth.favoriteTypes.map((t) => t === 'asana' ? 'アーサナ' : t === 'pranayama' ? '呼吸法' : '瞑想');
    summary.push(`${labels[0]}をよく選ぶ`);
  }
  if (growth.prefs.explanation === 'short') summary.push('説明は短めが好み');
  else if (growth.prefs.explanation === 'detailed') summary.push('説明は詳しいのが好み');
  if (growth.prefs.cue === 'minimal') summary.push('声かけは最低限が好み');
  else if (growth.prefs.cue === 'more') summary.push('声かけは多めが好み');
  if (growth.prefs.praise === 'less') summary.push('励ましは控えめが好み');
  else if (growth.prefs.praise === 'more') summary.push('励ましは多めが好み');
  if (growth.streakDays >= 2) summary.push(`${growth.streakDays}回継続している`);
  if (logs.length > 0) summary.push(`累計${logs.length}回の実践`);
  return summary.slice(0, 5);
}

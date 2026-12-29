import { DirectoryDemoContext } from './lib/DirectoryDemoContext';
import { visibleDirectoryItems, isDemoDirectoryItem } from './lib/directoryVisibility';
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  AREAS,
  Club,
  EventItem,
  School,
  SearchItem,
  StudentDiagnosisInput,
  Teacher,
  clubs as initialClubs,
  events as initialEvents,
  schools as initialSchools,
  teachers as initialTeachers,
} from './data';
import { DiagnosisForm } from './components/DiagnosisForm';
import { CardList } from './components/CardList';
import { MapView } from './components/MapView';
import type { DiagnosisResult, YogaPoseRecommendation } from './components/ResultPage';
const ResultPage = lazy(() => import('./components/ResultPage').then((m) => ({ default: m.ResultPage })));
const BoxBreathingExperience = lazy(() => import('./components/ResultPage').then((m) => ({ default: m.BoxBreathingExperience })));
import { PracticeFitAsk } from './components/PracticeFitAsk';

const BreathworkExperience = lazy(() => import('./components/ResultPage').then((m) => ({ default: m.BreathworkExperience })));
import { resolveYogaKnowledge } from './lib/knowledgeResolver';
import type { FieldConfig, FormSectionConfig } from './components/RegisterForm';
import { formatEventTime } from './lib/eventDisplay';
const RegisterForm = lazy(() => import('./components/RegisterForm').then((m) => ({ default: m.RegisterForm })));
const ProYogaPage = lazy(() => import('./components/ProYogaPage').then((m) => ({ default: m.ProYogaPage })));
const ProDrillPage = lazy(() => import('./ProDrillPage').then((m) => ({ default: m.ProDrillPage })));
const DiagnosisV2Page = lazy(() => import('./DiagnosisV2Page'));
const SacredSitesPage = lazy(() => import('./components/SacredSitesPage').then((m) => ({ default: m.SacredSitesPage })));
const SacredArticlePage = lazy(() => import('./components/SacredArticlePage').then((m) => ({ default: m.SacredArticlePage })));
const LearnHubPage = lazy(() => import('./components/LearnHubPage').then((m) => ({ default: m.LearnHubPage })));
const BreathworkDictionaryPage = lazy(() => import('./components/BreathworkDictionaryPage').then((m) => ({ default: m.BreathworkDictionaryPage })));
const DictionaryGate = lazy(() => import('./components/DictionaryGate').then((m) => ({ default: m.DictionaryGate })));
const StaticInfoPage = lazy(() => import('./components/StaticInfoPage').then((m) => ({ default: m.StaticInfoPage })));
const TeacherDiagnosisPage = lazy(() => import('./components/TeacherDiagnosisPage').then((m) => ({ default: m.TeacherDiagnosisPage })));
import { TopBackLink } from './components/TopBackLink';
import { PageHeader } from './components/PageHeader';
import type { DiagnosisHistoryRecord, WellnessScores } from './components/MyPage';
const MyPage = lazy(() => import('./components/MyPage').then((m) => ({ default: m.MyPage })));
import { AuthPanel } from './components/AuthPanel';
import { SuryaIntroduction } from './components/SuryaIntroduction';
import { SuryaMemberGate } from './components/SuryaMemberGate';
import { isSupabaseConfigured } from './lib/supabase';
import { SALE, toSale } from './lib/saleEntry';
import { forgetKentei, kenteiWaiting, mayLeave } from './lib/kenteiReturn';
import { readSuryaAccountTarget, rememberSuryaAccountTarget, clearSuryaAccountTarget, type SuryaAccountTarget } from './lib/suryaAccountReturn';
import { CloudDiagnosisSection, CloudPracticeSection } from './components/MyYogaCloudSections';
import { MyTeachingJourney } from './components/MyTeachingJourney';
import { MyTeacherSection } from './components/MyTeacherSection';
import { AITeacherMemorySection } from './components/AITeacherMemorySection';
const MyAITeacherPage = lazy(() => import('./components/MyAITeacherPage').then((m) => ({ default: m.MyAITeacherPage })));
const SiteMapPage = lazy(() => import('./components/SiteMapPage').then((m) => ({ default: m.SiteMapPage })));
const SportsYogaPage = lazy(() => import('./components/SportsYogaPage').then((m) => ({ default: m.SportsYogaPage })));
const MudraPage = lazy(() => import('./components/MudraPage').then((m) => ({ default: m.MudraPage })));
const BandhaPage = lazy(() => import('./components/BandhaPage').then((m) => ({ default: m.BandhaPage })));
const ToeYogaPage = lazy(() => import('./components/ToeYogaPage').then((m) => ({ default: m.ToeYogaPage })));
import { SPORTS_YOGA_PAGES } from './data/sportsYoga';
const BM5AdminPage = lazy(() => import('./components/BM5AdminPage').then((m) => ({ default: m.BM5AdminPage })));
const AdminDashboardPage = lazy(() => import('./components/AdminDashboardPage'));
const ListingModerationPage = lazy(() => import('./components/ListingModerationPage').then((m) => ({ default: m.ListingModerationPage })));
const ListingEditPage = lazy(() => import('./components/ListingEditPage').then((m) => ({ default: m.ListingEditPage })));
const WithdrawPage = lazy(() => import('./components/WithdrawPage').then((m) => ({ default: m.WithdrawPage })));
const TeacherStandingCard = lazy(() => import('./components/TeacherStandingCard').then((m) => ({ default: m.TeacherStandingCard })));
const MyListingsSection = lazy(() => import('./components/MyListingsSection').then((m) => ({ default: m.MyListingsSection })));
import type { MudraUse } from './data/mudras';
import type { SituationProgramId } from './lib/todayPractice';
import { useAuth, getLastAuthEvent } from './lib/auth';
import { getDictionaryAccess } from './lib/dictionaryAccess';
import { ConsentGate } from './components/ConsentGate';
import { initLiffOnce, useLiff, attemptLiffAutoLogin, isAutoLoginAttempted } from './lib/liff';
import { addTeacherRelationship } from './services/teacherRelationshipService';
import { fetchDirectory } from './services/directoryService';
import { getActiveBreathwork } from './lib/breathworkCatalog';
import { getActiveMeditations, getMeditationEntry } from './lib/meditationCatalog';
const MeditationExperience = lazy(() => import('./components/MeditationExperience').then((m) => ({ default: m.MeditationExperience })));
const SuryaNamaskarExperience = lazy(() => import('./components/SuryaNamaskarExperience').then((m) => ({ default: m.SuryaNamaskarExperience })));
import { getActiveSequences, getSequenceEntry } from './lib/sequenceCatalog';
import { saveDiagnosis, getDiagnosisHistory, type DiagnosisRecord } from './services/diagnosisService';
import { type ListingContactInput, submitListing } from './services/directoryService';
import { GA_EVENTS, initAnalytics, trackEvent, trackPageView, trackSignUp } from './lib/analytics';
import { UNLISTED_PAGES } from './lib/analyticsCodes';
import { AnalyticsSettings } from './components/AnalyticsSettings';
import { AnalyticsConsentBar } from './components/AnalyticsConsentBar';
import { toStorableDiagnosisInput } from './lib/healthData';
import { explainScores, SCORE_GROW_HINTS } from './lib/scoreExplain';
import { recordConsentEvent, hasConsentDecision } from './lib/consentService';
import type { PrivacySettings } from './lib/auth';
import { DiagnosisSavePrompt, DiagnosisLoginToSaveCard } from './components/DiagnosisSavePrompt';
import { buildNextStepReason } from './lib/diagnosisNextStep';
import { formatNextStepTitle } from './lib/nextStepTitle';
import { formatPracticeDuration } from './lib/directPracticePick';
const TodayPracticePage = lazy(() => import('./components/TodayPracticePage').then((m) => ({ default: m.TodayPracticePage })));
const SingleAsanaPractice = lazy(() => import('./components/TodayPracticePage').then((m) => ({ default: m.SingleAsanaPractice })));
import { pickTodayAsanaWithReason, type AsanaTaste } from './lib/todayPractice';
import { loadAsanaTaste, recordPractice } from './lib/practiceRecord';
import { usePracticeActivity } from './lib/usePracticeActivity';
import { PracticeDoneWatcher } from './components/PracticeDoneWatcher';
import { getBreathworkEntry } from './lib/breathworkCatalog';
const PracticePickPage = lazy(() => import('./components/PracticePickPage').then((m) => ({ default: m.PracticePickPage })));
import { getCatalogEntry } from './lib/poseCatalog';
import { SavedRecordsManager } from './components/SavedRecordsManager';
import { metaForEntry, PAGE_META } from './lib/pageMeta';

function PageLoading() {
  return <div className="page-loading" role="status" aria-live="polite">読み込み中…</div>;
}

// 2026-12-22: 連盟サイト（https://yogaorg.jp/）の「お問合せ」「連盟について」「お知らせ」の行き先。
// 個人情報の専用窓口ではなく、連盟の一般お問い合わせフォーム。専用窓口が決まったらここを差し替える。
const FEDERATION_CONTACT_FORM_URL = 'https://docs.google.com/forms/d/e/1FAIpQLScXnI8ihhTGZ7scK4Vbe9NGScYdsmhGvcXJbU70GBbTvyi1Lw/viewform';
const FEDERATION_ABOUT_URL = 'https://yogaorg.jp/about.html';
const FEDERATION_NEWS_URL = 'https://yogaorg.jp/mag.html';

type PageKey = 'home' | 'diagnosis' | 'results' | 'search' | 'my-page' | 'teacher-diagnosis' | 'listing-select' | 'listing-moderation' | 'listing-edit' | 'withdraw' | 'teacher-register' | 'school-register' | 'event-register' | 'club-register' | 'pro-yoga' | 'pro-drill' | 'sacred-sites' | 'sacred-nishinoomote' | 'sacred-skytree' | 'sacred-kudaka' | 'terms' | 'privacy' | 'diagnosis-v2' | 'ai-teacher' | 'site-map' | 'box-breathing' | 'breathing-meditation' | 'breathwork-practice' | 'meditation' | 'learn' | 'surya-namaskar' | 'bm5-admin' | 'breathwork-dictionary' | 'dict-gate' | 'admin' | 'sports-yoga' | 'today-practice' | 'practice-pick-asana' | 'practice-pick-breath' | 'single-asana' | 'mudra' | 'bandha' | 'toe-yoga';

// 日本の聖地3か所。原稿のid ↔ 画面。URLは /sacred/<id>（pageMeta と ENTRY_PAGE_MAP が対応）。
const SACRED_PLACE_PAGE: Record<string, PageKey> = {
  nishinoomote: 'sacred-nishinoomote',
  'tokyo-skytree': 'sacred-skytree',
  'kudaka-island': 'sacred-kudaka',
};
const SACRED_ARTICLE_PAGES: Partial<Record<PageKey, string>> = {
  'sacred-nishinoomote': 'nishinoomote',
  'sacred-skytree': 'tokyo-skytree',
  'sacred-kudaka': 'kudaka-island',
};

type FilterType = SearchItem['type'] | 'all';

type SearchFilterPreset = {
  area: 'all' | string;
  levels: string[];
  purposes: string[];
  features: string[];
};

const searchLevelOptions = ['初心者', '中級', '上級'] as const;
const searchPurposeOptions = ['リラックス', '姿勢改善', '肩こり・腰痛', 'ダイエット', '瞑想・呼吸'] as const;
const searchFeatureOptions = ['初心者歓迎', '英語対応', '外国人対応', 'プロYoga対応', '資格対応'] as const;

const DIAGNOSIS_HISTORY_STORAGE_KEY = 'yoga-japan-diagnosis-history-v1';

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function buildWellnessScores(input: StudentDiagnosisInput): WellnessScores {
  const scores: WellnessScores = {
    flexibility: 46,
    strengthStability: 45,
    postureBalance: 46,
    stressManagement: 48,
    breathFocus: 44,
    yogaUnderstanding: 38,
    yogaActivity: 40,
    lifestyle: 42,
  };

  const experienceBoost = input.yogaExperience === '深く学んでいる'
    ? 18
    : input.yogaExperience === '継続中'
      ? 11
      : input.yogaExperience === '少しある'
        ? 5
        : 0;

  scores.flexibility += experienceBoost;
  scores.strengthStability += experienceBoost;
  scores.postureBalance += Math.round(experienceBoost * 0.9);
  scores.breathFocus += Math.round(experienceBoost * 0.7);
  scores.yogaUnderstanding += Math.round(experienceBoost * 1.1);
  scores.yogaActivity += Math.round(experienceBoost * 0.9);
  scores.lifestyle += Math.round(experienceBoost * 0.5);

  // Values from the diagnosis form: ほとんどない / 週1回程度 / 週2-3回 / 日常的にある
  if (input.exerciseHabit === '日常的にある' || input.exerciseHabit === '週2-3回') {
    scores.flexibility += 8;
    scores.strengthStability += 14;
    scores.postureBalance += 10;
    scores.yogaActivity += 6;
    scores.lifestyle += 8;
  } else if (input.exerciseHabit === '週1回程度') {
    scores.flexibility += 4;
    scores.strengthStability += 7;
    scores.postureBalance += 5;
    scores.yogaActivity += 3;
    scores.lifestyle += 4;
  } else {
    scores.strengthStability -= 4;
    scores.yogaActivity -= 2;
    scores.lifestyle -= 4;
  }

  if (input.goals.includes('柔軟性向上')) scores.flexibility += 16;
  if (input.goals.includes('運動不足解消') || input.goals.includes('ダイエット')) {
    scores.strengthStability += 14;
    scores.yogaActivity += 4;
    scores.lifestyle += 3;
  }
  if (input.goals.includes('リラックス') || input.goals.includes('ストレス軽減') || input.goals.includes('睡眠改善')) {
    scores.stressManagement += 16;
    scores.lifestyle += 8;
  }
  if (input.goals.includes('姿勢改善')) scores.postureBalance += 17;
  if (input.goals.includes('肩こり改善') || input.goals.includes('腰痛改善')) {
    scores.postureBalance += 8;
    scores.stressManagement += 4;
  }
  if (input.goals.includes('瞑想・呼吸法')) {
    scores.breathFocus += 18;
    scores.stressManagement += 8;
    scores.yogaUnderstanding += 4;
  }
  if (input.goals.includes('資格取得に興味がある') || input.goals.includes('本格的に学びたい')) {
    scores.yogaUnderstanding += 16;
    scores.yogaActivity += 10;
  }

  if (input.preferredStyles.includes('ゆったり')) {
    scores.stressManagement += 8;
    scores.lifestyle += 4;
  }
  if (input.preferredStyles.includes('しっかり動く')) {
    scores.strengthStability += 10;
    scores.yogaActivity += 6;
  }
  if (input.preferredStyles.includes('バランス型')) scores.postureBalance += 10;
  if (input.preferredStyles.includes('瞑想重視')) {
    scores.breathFocus += 12;
    scores.yogaUnderstanding += 6;
    scores.stressManagement += 4;
  }
  if (input.preferredStyles.includes('呼吸法重視')) {
    scores.breathFocus += 12;
    scores.stressManagement += 4;
  }

  if (input.participationModes.includes('先生に習いたい')) {
    scores.postureBalance += 4;
    scores.yogaUnderstanding += 4;
    scores.yogaActivity += 6;
  }
  if (input.participationModes.includes('スクールに通いたい')) {
    scores.postureBalance += 4;
    scores.strengthStability += 3;
    scores.yogaUnderstanding += 6;
    scores.yogaActivity += 8;
  }
  if (input.participationModes.includes('イベントで試したい')) {
    scores.yogaActivity += 4;
    scores.yogaUnderstanding += 3;
  }
  if (input.participationModes.includes('ヨガクラブに入りたい')) {
    scores.stressManagement += 4;
    scores.yogaActivity += 8;
    scores.lifestyle += 5;
  }
  if (input.participationModes.includes('オンラインで受けたい')) {
    scores.breathFocus += 3;
    scores.lifestyle += 3;
    scores.yogaActivity += 2;
  }
  if (input.participationModes.includes('自宅動画で始めたい')) {
    scores.lifestyle += 4;
    scores.yogaActivity += 3;
  }

  if (input.onlineAvailable === '可能') {
    scores.lifestyle += 2;
    scores.yogaActivity += 1;
  }

  input.bodyConditions.forEach((condition) => {
    if (condition === '股関節の硬さ') scores.flexibility -= 10;
    if (['肩こり', '首こり', '腰痛'].includes(condition)) {
      scores.postureBalance -= 8;
      scores.stressManagement -= 4;
    }
    if (['睡眠の悩み', '自律神経の乱れ'].includes(condition)) {
      scores.stressManagement -= 7;
      scores.breathFocus -= 6;
      scores.lifestyle -= 5;
    }
    if (['疲れやすい', 'むくみ', '冷え'].includes(condition)) {
      scores.strengthStability -= 5;
      scores.lifestyle -= 7;
      scores.stressManagement -= 3;
    }
  });

  return {
    flexibility: clampScore(scores.flexibility),
    strengthStability: clampScore(scores.strengthStability),
    postureBalance: clampScore(scores.postureBalance),
    stressManagement: clampScore(scores.stressManagement),
    breathFocus: clampScore(scores.breathFocus),
    yogaUnderstanding: clampScore(scores.yogaUnderstanding),
    yogaActivity: clampScore(scores.yogaActivity),
    lifestyle: clampScore(scores.lifestyle),
  };
}

function averageScoreFromKeys(scores: WellnessScores, keys: Array<keyof WellnessScores>) {
  const total = keys.reduce((sum, key) => sum + scores[key], 0);
  return Math.round(total / keys.length);
}

function buildResultScoreSummary(scores: WellnessScores) {
  return [
    {
      key: 'body',
      label: '身体',
      description: '体の動かしやすさと安定感',
      value: averageScoreFromKeys(scores, ['flexibility', 'strengthStability', 'postureBalance']),
    },
    {
      key: 'mind',
      label: '心',
      description: '気分の整え方と毎日のリズム',
      value: averageScoreFromKeys(scores, ['stressManagement', 'lifestyle']),
    },
    {
      key: 'breath',
      label: '呼吸',
      description: '呼吸の深さと集中しやすさ',
      value: averageScoreFromKeys(scores, ['breathFocus']),
    },
    {
      key: 'understanding',
      label: '理解',
      description: '自分に合う続け方の理解',
      value: averageScoreFromKeys(scores, ['yogaUnderstanding']),
    },
    {
      key: 'practice',
      label: '実践',
      description: '日常の中での取り入れやすさ',
      value: averageScoreFromKeys(scores, ['yogaActivity']),
    },
  ];
}

function loadDiagnosisHistory(): DiagnosisHistoryRecord[] {
  if (typeof window === 'undefined') return [];

  try {
    const raw = window.localStorage.getItem(DIAGNOSIS_HISTORY_STORAGE_KEY);
    if (!raw) return [];

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    return parsed
      .filter((record): record is Partial<DiagnosisHistoryRecord> & { input: StudentDiagnosisInput; result: DiagnosisResult } => (
        !!record && typeof record === 'object' && !!record.input && !!record.result
      ))
      .map((record, index) => ({
        id: typeof record.id === 'string' ? record.id : `diagnosis-history-${index}`,
        createdAt: typeof record.createdAt === 'string' ? record.createdAt : new Date().toISOString(),
        input: record.input,
        result: record.result,
        scores: buildWellnessScores(record.input),
      }))
      .slice(0, 2);
  } catch {
    return [];
  }
}

// The free diagnosis form (DiagnosisForm) saved only to this browser, so カルテ was empty on another phone.
// When the member has turned on 「AI診断を保存する」, it is also saved to the account and read back from there.
const STUDENT_FORM_SCHEMA = 'student-form-v1';

function mergeDiagnosisHistory(a: DiagnosisHistoryRecord[], b: DiagnosisHistoryRecord[]): DiagnosisHistoryRecord[] {
  const all = [...a, ...b].sort((x, y) => y.createdAt.localeCompare(x.createdAt));
  const out: DiagnosisHistoryRecord[] = [];
  for (const rec of all) {
    const t = Date.parse(rec.createdAt);
    // The same diagnosis exists locally and in the account with timestamps a few seconds apart.
    if (out.some((o) => Math.abs(Date.parse(o.createdAt) - t) < 120000 && o.result.typeName === rec.result.typeName)) continue;
    out.push(rec);
  }
  return out.slice(0, 2);
}

function persistDiagnosisHistory(history: DiagnosisHistoryRecord[]) {
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(DIAGNOSIS_HISTORY_STORAGE_KEY, JSON.stringify(history.slice(0, 2)));
  } catch {
    // ignore storage errors on unsupported/private browsers
  }
}

const initialDiagnosis: StudentDiagnosisInput = {
  // 2026-12-19: 年代・性別は未選択から。未回答を特定の年代・性別として扱わない。
  ageRange: '',
  gender: '',
  residentArea: '東京',
  preferredArea: '東京',
  yogaExperience: '未経験',
  exerciseHabit: 'ほとんどない',
  onlineAvailable: 'どちらでもよい',
  // 2026-12-19: 「リラックス」「ゆったり」が最初から選択済みだと、触らずに送った人の
  // 答えとして残り、点数まで動かしていた。未選択から始める。
  goals: [],
  bodyConditions: [],
  preferredStyles: [],
  participationModes: ['スクールに通いたい'],
  preferredLanguage: '日本語',
  japaneseAnxiety: 'ない',
  wantsForeignFriendly: 'どちらでもよい',
};

/**
 * 地図に立てる座標。各都道府県の県庁所在地の位置（小数2桁・約1km）を使う。
 *
 * 2026-12-20: ここは渋谷・新宿など東京の地名12件しか持っておらず、登録フォームの
 * 活動地域（47都道府県）とは一つも重なっていなかった。そのため既定値へ落ち、
 * どの県の先生も地図では渋谷に立っていた。県単位にすると同時に、正確な住所では
 * なく県庁所在地を指すので、個人の所在地を細かく出さずに済む。
 */
const areaCoordinates: Record<string, { lat: number; lng: number }> = {
  // 都道府県（県庁所在地）
  北海道: { lat: 43.06, lng: 141.35 }, 青森: { lat: 40.82, lng: 140.74 }, 岩手: { lat: 39.70, lng: 141.15 },
  宮城: { lat: 38.27, lng: 140.87 }, 秋田: { lat: 39.72, lng: 140.10 }, 山形: { lat: 38.24, lng: 140.36 },
  福島: { lat: 37.75, lng: 140.47 }, 茨城: { lat: 36.34, lng: 140.45 }, 栃木: { lat: 36.57, lng: 139.88 },
  群馬: { lat: 36.39, lng: 139.06 }, 埼玉: { lat: 35.86, lng: 139.65 }, 千葉: { lat: 35.61, lng: 140.12 },
  東京: { lat: 35.69, lng: 139.69 }, 神奈川: { lat: 35.45, lng: 139.64 }, 新潟: { lat: 37.90, lng: 139.02 },
  富山: { lat: 36.70, lng: 137.21 }, 石川: { lat: 36.59, lng: 136.63 }, 福井: { lat: 36.07, lng: 136.22 },
  山梨: { lat: 35.66, lng: 138.57 }, 長野: { lat: 36.65, lng: 138.18 }, 岐阜: { lat: 35.39, lng: 136.72 },
  静岡: { lat: 34.98, lng: 138.38 }, 愛知: { lat: 35.18, lng: 136.91 }, 三重: { lat: 34.73, lng: 136.51 },
  滋賀: { lat: 35.00, lng: 135.87 }, 京都: { lat: 35.02, lng: 135.76 }, 大阪: { lat: 34.69, lng: 135.52 },
  兵庫: { lat: 34.69, lng: 135.18 }, 奈良: { lat: 34.69, lng: 135.83 }, 和歌山: { lat: 34.23, lng: 135.17 },
  鳥取: { lat: 35.50, lng: 134.24 }, 島根: { lat: 35.47, lng: 133.05 }, 岡山: { lat: 34.66, lng: 133.93 },
  広島: { lat: 34.40, lng: 132.46 }, 山口: { lat: 34.19, lng: 131.47 }, 徳島: { lat: 34.07, lng: 134.56 },
  香川: { lat: 34.34, lng: 134.04 }, 愛媛: { lat: 33.84, lng: 132.77 }, 高知: { lat: 33.56, lng: 133.53 },
  福岡: { lat: 33.61, lng: 130.42 }, 佐賀: { lat: 33.25, lng: 130.30 }, 長崎: { lat: 32.74, lng: 129.87 },
  熊本: { lat: 32.79, lng: 130.74 }, 大分: { lat: 33.24, lng: 131.61 }, 宮崎: { lat: 31.91, lng: 131.42 },
  鹿児島: { lat: 31.56, lng: 130.56 }, 沖縄: { lat: 26.21, lng: 127.68 },
  // 場所を特定しないもの。地図の中心あたりに置く。
  オンライン: { lat: 35.6762, lng: 139.6503 }, 全国: { lat: 36.20, lng: 138.25 },
  海外: { lat: 35.6762, lng: 139.6503 }, 特に指定なし: { lat: 36.20, lng: 138.25 },
  // 見本データで使っている東京の地名。実在の掲載が増えたら整理する。
  渋谷: { lat: 35.6595, lng: 139.7005 }, 新宿: { lat: 35.6896, lng: 139.692 },
  銀座: { lat: 35.6717, lng: 139.765 }, 青山: { lat: 35.6659, lng: 139.7123 },
  表参道: { lat: 35.665, lng: 139.712 }, 恵比寿: { lat: 35.6467, lng: 139.7101 },
  世田谷: { lat: 35.6464, lng: 139.6532 }, 吉祥寺: { lat: 35.7022, lng: 139.5803 },
  品川: { lat: 35.6284, lng: 139.7387 }, 浅草: { lat: 35.7119, lng: 139.7967 },
  上野: { lat: 35.7141, lng: 139.7774 },
};

/**
 * 2026-12-23: 「運営のみ／公開されません」とラベルに書いてあるだけで、
 * 入力中はどれが公開されるのか見分けにくかった。公開される欄と、運営だけが見る欄を
 * ひとまとまりずつに分け、非公開の側は見出しと枠で分かるようにする。
 */
const PRIVATE_SECTION = (fields: FieldConfig[]): FormSectionConfig => ({
  title: '運営だけが見る項目',
  note: 'ここに書いた内容はサイトに出ません。連盟からの連絡にだけ使います。',
  visibility: 'private',
  fields,
});

const teacherSections: FormSectionConfig[] = [
  {
    title: '基本',
    fields: [
      { name: 'name', label: '氏名（活動名を書いたときは公開されません）', type: 'text' },
      { name: 'activityName', label: '活動名（空のときは氏名がサイトに出ます）', type: 'text' },
      { name: 'profile', label: 'プロフィール', type: 'textarea' },
      // 2026-12-20: 空のまま送られると地図に出す場所が決められず、既定で渋谷に置いていた。必須にする。
      { name: 'activityRegion', label: '活動地域（必須）', type: 'select', options: AREAS, required: true },
      // 2026-12-22: 都道府県だけでは場所が伝わらない。任意で市区町村を受ける。
      { name: 'activityCity', label: '市区町村（任意）', type: 'text' },
      { name: 'onlineSupport', label: 'オンライン対応', type: 'select', options: ['可能', '不可'] },
      { name: 'schoolAffiliation', label: '所属スクール', type: 'text' },
      // 2026-12-19: 公開するのは「次にどう申し込むか」。個人の電話とメールは公開しない。
      { name: 'websiteUrl', label: 'Webサイト', type: 'url' },
      { name: 'snsUrl', label: 'SNS', type: 'url' },
      { name: 'bookingUrl', label: '予約・問い合わせページ／公式LINE', type: 'url' },
      { name: 'privateActivity', label: '個人活動の有無', type: 'select', options: ['あり', 'なし'] },
      { name: 'experienceYears', label: '指導歴', type: 'text', placeholder: '例: 8年' },
      { name: 'monthlyLessons', label: '月間レッスン数', type: 'number' },
      // 2026-12-23: 受付状況。既定は空（選ばなければ保存側で「要相談」になる）。
      { name: 'acceptingStatus', label: '新しい生徒の受付状況', type: 'select', options: ['受付中', '要相談', '募集していない'] },
    ],
  },
  {
    title: '指導対象',
    fields: [
      { name: 'targetLevels', label: '指導対象', type: 'multiselect', options: ['初心者', '中級者', '上級者', 'シニア', '産後', 'キッズ', '男性向け', '企業向け', 'インストラクター向け'] },
      { name: 'specialties', label: '得意分野', type: 'multiselect', options: ['リラックスヨガ', 'ハタヨガ', 'パワーヨガ', 'ヴィンヤサ', '瞑想', '呼吸法', '姿勢改善', '肩こり改善', '腰痛改善', 'ダイエット', '睡眠改善', 'メンタルケア', 'ヨガ哲学', '資格対策'] },
      { name: 'formats', label: '提供形式', type: 'multiselect', options: ['個別レッスン', 'グループレッスン', 'オンライン', '出張', 'イベント登壇', '企業研修', 'スクール講師', '養成講座講師'] },
    ],
  },
  {
    title: '資格・認定 / 外国人対応',
    fields: [
      { name: 'certifications', label: '保有資格', type: 'text' },
      { name: 'proYogaStatus', label: 'プロフェッショナルYoga検定取得状況', type: 'select', options: ['未取得', '取得予定', 'プロYoga検定取得'] },
      { name: 'plannedCertification', label: '取得予定', type: 'text' },
      { name: 'managerCourseStatus', label: 'ヨガマネージャー講座修了状況', type: 'text' },
      { name: 'badgeDisplay', label: '認定バッジ表示可否', type: 'select', options: ['表示可', '表示不可'] },
      { name: 'foreignSupportStatus', label: '外国人対応可能か', type: 'select', options: ['対応可能', '一部対応可能', '対応不可'] },
      { name: 'languages', label: '対応言語', type: 'multiselect', options: ['英語', '中国語', 'イタリア語', 'その他'] },
      { name: 'languageLevel', label: '対応レベル', type: 'select', options: ['日常会話レベル', 'レッスン対応可能', '専門指導可能'] },
      { name: 'interpreterEvent', label: '通訳ありイベントへの対応', type: 'select', options: ['可能', '不可'] },
    ],
  },
  PRIVATE_SECTION([
    // 2026-12-20: 空のまま送ると保存されないのに「送りました」と出ていた。欄の側で止める。
    { name: 'contactEmail', label: 'メール（必須）', type: 'text', required: true },
    { name: 'contactPhone', label: '電話（任意）', type: 'text' },
  ]),
];

const schoolSections: FormSectionConfig[] = [
  {
    title: '基本',
    fields: [
      { name: 'name', label: 'スクール名', type: 'text' },
      { name: 'corporateName', label: '運営法人名', type: 'text' },
      { name: 'address', label: '所在地', type: 'text' },
      { name: 'areas', label: '対応エリア', type: 'multiselect', options: AREAS.filter((area) => area !== 'オンライン') },
      { name: 'website', label: 'Webサイト', type: 'url' },
      { name: 'sns', label: 'SNS', type: 'url' },
      { name: 'bookingUrl', label: '予約・問い合わせページ／公式LINE', type: 'url' },
      // 2026-12-23: 受付状況。既定は空（選ばなければ保存側で「要相談」になる）。
      { name: 'acceptingStatus', label: '新しい生徒の受付状況', type: 'select', options: ['受付中', '要相談', '募集していない'] },
      { name: 'description', label: '紹介文', type: 'textarea' },
    ],
  },
  {
    title: 'スクール特性',
    fields: [
      { name: 'schoolTypes', label: 'スクール種別', type: 'multiselect', options: ['ヨガスタジオ', '養成スクール', 'フィットネス併設', 'カルチャースクール', 'オンラインスクール', '地域コミュニティ型', '法人向け研修型'] },
      { name: 'programs', label: '提供プログラム', type: 'multiselect', options: ['通常レッスン', '体験レッスン', '月額会員', '回数券', 'ワークショップ', '指導者養成', 'プロYoga対策', 'ヨガ検定3級・2級対策', 'ヨガマネージャー講座', '法人研修', 'イベント開催'] },
      { name: 'strengths', label: '強み', type: 'multiselect', options: ['初心者に強い', '資格取得に強い', '少人数制', '本格指導', 'リラックス重視', '運動量多め', '解剖学重視', '哲学重視', '地域密着', '国際連携あり', 'インド政府公認プロYoga対応'] },
    ],
  },
  {
    title: '外国人対応',
    fields: [
      { name: 'foreignSupportStatus', label: '外国人受け入れ', type: 'select', options: ['積極的に受け入れ', '一部対応', '対応不可'] },
      { name: 'languages', label: '対応言語', type: 'multiselect', options: ['英語', '中国語', 'イタリア語', 'その他'] },
      { name: 'internationalSupportLevel', label: '国際対応レベル', type: 'select', options: ['観光客対応', '在日外国人対応', '外国人向けクラスあり', '国際資格対応'] },
      { name: 'internationalLinks', label: '国際連携', type: 'multiselect', options: ['イタリア連携対応', '台湾連携対応', '海外講師受け入れ可', '国際イベント開催可'] },
    ],
  },
  PRIVATE_SECTION([
    // 2026-12-19: ここは入力させていたのに、どこにも保存していなかった。
    { name: 'representative', label: '代表者名', type: 'text' },
    { name: 'contactEmail', label: 'メール（必須）', type: 'text', required: true },
    { name: 'contactPhone', label: '電話（任意）', type: 'text' },
  ]),
];

const eventSections: FormSectionConfig[] = [
  {
    title: '基本',
    fields: [
      { name: 'name', label: 'イベント名', type: 'text' },
      { name: 'date', label: '開催日', type: 'date' },
      { name: 'startTime', label: '開始時間', type: 'time' },
      { name: 'endTime', label: '終了時間', type: 'time' },
      { name: 'place', label: '開催場所', type: 'text' },
      { name: 'price', label: '参加費', type: 'text' },
      { name: 'capacity', label: '定員', type: 'number' },
      { name: 'applyUrl', label: '申込URL', type: 'url' },
      { name: 'organizer', label: '主催者', type: 'text' },
      { name: 'speakers', label: '登壇講師', type: 'text' },
    ],
  },
  {
    title: 'イベント分類',
    fields: [
      { name: 'organizerType', label: '主催者種別', type: 'select', options: ['先生', 'スクール', 'ヨガクラブ', '連盟', '自治体', '企業', '国際連携団体'] },
      { name: 'eventTypes', label: 'イベント種別', type: 'multiselect', options: ['体験会', '通常レッスン', 'ワークショップ', 'リトリート', '講座', '検定対策', 'プロYoga説明会', 'ヨガクラブ交流会', '国際イベント', '企業向けイベント', 'チャリティイベント'] },
      { name: 'contentTags', label: '内容タグ', type: 'multiselect', options: ['リラックス', '運動系', '瞑想', '呼吸法', '肩こり', '腰痛', '姿勢改善', '睡眠', 'メンタルケア', 'ダイエット', 'ヨガ哲学', '資格対策', 'プロYoga', '国際交流'] },
      { name: 'description', label: '説明', type: 'textarea' },
    ],
  },
  {
    title: '外国人対応',
    fields: [
      { name: 'foreignParticipantStatus', label: '外国人参加可能か', type: 'select', options: ['可能', '一部可能', '不可'] },
      { name: 'languages', label: '対応言語', type: 'multiselect', options: ['英語', '中国語', 'イタリア語', 'その他'] },
      { name: 'hasInterpreter', label: '通訳の有無', type: 'select', options: ['あり', 'なし'] },
      { name: 'isInternationalEvent', label: '国際イベント扱いか', type: 'select', options: ['はい', 'いいえ'] },
      { name: 'hasForeignSpeaker', label: '海外講師参加', type: 'select', options: ['あり', 'なし'] },
    ],
  },
  PRIVATE_SECTION([
    // 2026-12-23: イベントには運営用の連絡先欄が無く、掲載者に連絡する手段が無かった。
    //   オンラインURLはここでは受けない（保存する場所がまだ無い。第4段階Bで足す）。
    { name: 'contactEmail', label: 'メール（必須）', type: 'text', required: true },
    { name: 'contactPhone', label: '電話（任意）', type: 'text' },
  ]),
];

const clubSections: FormSectionConfig[] = [
  {
    title: '基本',
    fields: [
      { name: 'name', label: 'クラブ名', type: 'text' },
      { name: 'area', label: '活動地域', type: 'select', options: AREAS.filter((area) => area !== 'オンライン') },
      // 2026-12-23: クラブには公開の連絡の入口が無く、見た人が連絡できなかった。
      { name: 'websiteUrl', label: 'Webサイト', type: 'url' },
      { name: 'snsUrl', label: 'SNS', type: 'url' },
      { name: 'bookingUrl', label: '参加申込・問い合わせページ／公式LINE', type: 'url' },
      // 2026-12-23: 受付状況。既定は空（選ばなければ保存側で「要相談」になる）。
      { name: 'acceptingStatus', label: '新しい参加者の受付状況', type: 'select', options: ['受付中', '要相談', '募集していない'] },
      { name: 'description', label: '紹介文', type: 'textarea' },
    ],
  },
  {
    title: 'クラブ特性',
    fields: [
      { name: 'clubTypes', label: 'クラブ種別', type: 'multiselect', options: ['地域ヨガクラブ', '職場ヨガクラブ', '学校・大学系', '有志団体', 'シニア向け', '親子向け', '国際交流型'] },
      { name: 'activities', label: '活動内容', type: 'multiselect', options: ['定期レッスン', '勉強会', 'イベント参加', 'ボランティア', '検定学習会', 'プロYoga学習会'] },
    ],
  },
  {
    title: '外国人対応',
    fields: [
      { name: 'foreignParticipantStatus', label: '外国人参加可能か', type: 'select', options: ['可能', '一部可能', '不可'] },
      { name: 'languages', label: '対応言語', type: 'multiselect', options: ['英語', '中国語', 'イタリア語', 'その他'] },
      { name: 'internationalExchange', label: '国際交流イベント開催可否', type: 'select', options: ['可能', '不可'] },
      { name: 'exchangeHope', label: '海外連盟との交流希望', type: 'select', options: ['希望する', 'どちらでもよい'] },
    ],
  },
  PRIVATE_SECTION([
    // 2026-12-23: 代表者と連絡先は、公開の行から外したあと、どこにも保存していなかった。
    //   送信した時点で消えていた。運営用の表に入れる。
    { name: 'representative', label: '代表者', type: 'text' },
    { name: 'contactEmail', label: 'メール（必須）', type: 'text', required: true },
    { name: 'contactPhone', label: '電話（任意）', type: 'text' },
  ]),
];

function asArray(value: string | string[] | undefined) {
  return Array.isArray(value) ? value : [];
}

function asString(value: string | string[] | undefined) {
  return typeof value === 'string' ? value : '';
}

function inferArea(text: string, fallback = '特に指定なし') {
  const matched = AREAS.find((area) => text.includes(area));
  return matched || fallback;
}

function getCoordinates(area: string) {
  // 2026-12-20: 既定値を渋谷にしていたため、表に無い地域が渋谷に立っていた。
  // 分からないときは、実在の街ではなく「場所を特定しない」位置に置く。
  return areaCoordinates[area] || areaCoordinates['特に指定なし'];
}

function getItemTags(item: SearchItem) {
  if (item.type === 'teacher') return [...item.targetLevels, ...item.specialties, ...item.formats, ...item.certifications];
  if (item.type === 'school') return [...item.schoolTypes, ...item.programs, ...item.strengths];
  if (item.type === 'event') return [...item.eventTypes, ...item.contentTags, item.organizerType];
  return [...item.clubTypes, ...item.activities];
}

function isPastEventItem(item: SearchItem): boolean {
  if (item.type !== 'event') return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(item.date) < today;
}

function getForeignScore(item: SearchItem) {
  if (item.type === 'teacher' || item.type === 'school') {
    return item.foreignSupportStatus.includes('対応') || item.foreignSupportStatus.includes('受け入れ') ? 1 : 0;
  }
  return item.foreignParticipantStatus !== '不可' ? 1 : 0;
}

function getSearchableText(item: SearchItem) {
  return [item.name, item.description, item.area, ...item.languages, ...getItemTags(item)].join(' ').toLowerCase();
}

function toggleFilterValue(values: string[], value: string) {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

function uniqueValues(values: string[]) {
  return [...new Set(values)];
}

function supportsEnglish(item: SearchItem) {
  return item.languages.includes('英語');
}

function isForeignFriendly(item: SearchItem) {
  if (item.type === 'teacher' || item.type === 'school') return !item.foreignSupportStatus.includes('不可');
  return item.foreignParticipantStatus !== '不可';
}

function isBeginnerFriendly(item: SearchItem) {
  if (item.type === 'teacher') return item.targetLevels.includes('初心者');
  if (item.type === 'school') return item.strengths.includes('初心者に強い') || item.programs.includes('体験レッスン');
  if (item.type === 'event') return item.eventTypes.includes('体験会') || item.description.includes('初心者');
  return item.description.includes('初心者');
}

function supportsCertification(item: SearchItem) {
  if (item.type === 'teacher') {
    return item.specialties.includes('資格対策') || item.certifications.some((value) => /RYT|認定|講師|ファシリテーター/.test(value));
  }
  if (item.type === 'school') {
    return item.programs.some((value) => /指導者養成|プロYoga|検定|講座/.test(value)) || item.strengths.includes('資格取得に強い');
  }
  if (item.type === 'event') {
    return item.contentTags.includes('資格対策') || item.contentTags.includes('プロYoga') || item.eventTypes.includes('講座');
  }
  return item.activities.some((value) => /検定|学習会|プロYoga/.test(value));
}

/** 2026-12-19: 先生だけを特別扱いする。スクールやイベントの順番は変えない。 */
function isProYogaTeacher(item: SearchItem) {
  return item.type === 'teacher' && item.proYogaStatus.includes('取得');
}

function isProYoga(item: SearchItem) {
  if (item.type === 'teacher') return item.proYogaStatus.includes('取得');
  if (item.type === 'school') return item.proYogaSupported;
  if (item.type === 'event') return item.contentTags.includes('プロYoga');
  return item.activities.some((value) => value.includes('プロYoga'));
}

function matchesFeatureFilter(item: SearchItem, feature: string) {
  if (feature === '初心者歓迎') return isBeginnerFriendly(item);
  if (feature === '英語対応') return supportsEnglish(item);
  if (feature === '外国人対応') return isForeignFriendly(item);
  if (feature === 'プロYoga対応') return isProYoga(item);
  if (feature === '資格対応') return supportsCertification(item);
  return false;
}

function matchesLevelFilter(item: SearchItem, level: string) {
  if (item.type === 'teacher') {
    if (level === '初心者') return item.targetLevels.includes('初心者');
    if (level === '中級') return item.targetLevels.includes('中級者');
    if (level === '上級') return item.targetLevels.includes('上級者') || item.targetLevels.includes('インストラクター向け');
    return false;
  }

  if (item.type === 'school') {
    if (level === '初心者') return item.strengths.includes('初心者に強い') || item.programs.includes('体験レッスン');
    if (level === '中級') return item.strengths.some((value) => ['本格指導', '解剖学重視', '運動量多め'].includes(value)) || item.programs.includes('ワークショップ');
    if (level === '上級') return item.proYogaSupported || item.programs.some((value) => /指導者養成|プロYoga|検定|マネージャー/.test(value)) || item.strengths.some((value) => ['資格取得に強い', '哲学重視'].includes(value));
    return false;
  }

  if (item.type === 'event') {
    if (level === '初心者') return item.eventTypes.includes('体験会') || item.description.includes('初心者');
    if (level === '中級') return item.eventTypes.includes('ワークショップ') || item.contentTags.some((value) => ['姿勢改善', 'ダイエット', '肩こり', '腰痛', '運動系'].includes(value));
    if (level === '上級') return item.eventTypes.some((value) => ['講座', '検定対策', 'プロYoga説明会'].includes(value)) || item.contentTags.some((value) => ['資格対策', 'プロYoga', 'ヨガ哲学'].includes(value));
    return false;
  }

  if (item.type === 'club') {
    if (level === '初心者') return item.description.includes('初心者');
    if (level === '中級') return item.activities.includes('定期レッスン') || /姿勢改善|肩こり|腰痛/.test(item.description);
    if (level === '上級') return item.activities.some((value) => /検定|プロYoga/.test(value));
  }

  return false;
}

function matchesPurposeFilter(item: SearchItem, purpose: string) {
  const text = getSearchableText(item);

  if (purpose === 'リラックス') return /リラックス|睡眠|メンタル|やさしい/.test(text);
  if (purpose === '姿勢改善') return /姿勢改善/.test(text);
  if (purpose === '肩こり・腰痛') return /肩こり|腰痛/.test(text);
  if (purpose === 'ダイエット') return /ダイエット|運動量|パワーヨガ|ヴィンヤサ/.test(text);
  if (purpose === '瞑想・呼吸') return /瞑想|呼吸法|メディテーション/.test(text);
  return false;
}

function buildSearchPresetFromDiagnosis(input: StudentDiagnosisInput): SearchFilterPreset {
  const levels: string[] = [];
  const purposes: string[] = [];
  const features: string[] = [];

  if (['未経験', '少しある'].includes(input.yogaExperience)) {
    levels.push('初心者');
    features.push('初心者歓迎');
  } else if (input.yogaExperience === '継続中') {
    levels.push('中級');
  } else if (input.yogaExperience === '深く学んでいる') {
    levels.push('上級');
  }

  if (input.goals.includes('リラックス') || input.goals.includes('睡眠改善') || input.goals.includes('ストレス軽減')) {
    purposes.push('リラックス');
  }
  if (input.goals.includes('姿勢改善')) {
    purposes.push('姿勢改善');
  }
  if (
    input.goals.includes('肩こり改善')
    || input.goals.includes('腰痛改善')
    || input.bodyConditions.some((item) => ['肩こり', '首こり', '腰痛'].includes(item))
  ) {
    purposes.push('肩こり・腰痛');
  }
  if (input.goals.includes('ダイエット') || input.goals.includes('運動不足解消')) {
    purposes.push('ダイエット');
  }
  if (
    input.goals.includes('瞑想・呼吸法')
    || input.preferredStyles.includes('瞑想重視')
    || input.preferredStyles.includes('呼吸法重視')
  ) {
    purposes.push('瞑想・呼吸');
  }

  if (input.preferredLanguage === '英語') {
    features.push('英語対応');
  }
  if (input.preferredLanguage !== '日本語' || input.japaneseAnxiety !== 'ない' || input.wantsForeignFriendly === '希望する') {
    features.push('外国人対応');
  }
  if (input.goals.includes('資格取得に興味がある') || input.goals.includes('本格的に学びたい')) {
    features.push('資格対応', 'プロYoga対応');
  }

  const area = input.preferredArea !== 'オンライン'
    ? input.preferredArea
    : input.residentArea !== 'オンライン'
      ? input.residentArea
      : 'all';

  return {
    area,
    levels: uniqueValues(levels),
    purposes: uniqueValues(purposes),
    features: uniqueValues(features),
  };
}

function scoreItem(item: SearchItem, input: StudentDiagnosisInput) {
  let score = 0;
  if (item.area === input.preferredArea) score += 8;
  if (item.area === input.residentArea) score += 4;
  if (input.preferredArea === 'オンライン' && item.languages.length > 0) score += 1;

  const tags = getItemTags(item);
  input.goals.forEach((goal) => {
    if (tags.some((tag) => tag.includes(goal) || goal.includes(tag))) score += 5;
    if (goal === 'リラックス' && tags.some((tag) => tag.includes('リラックス') || tag.includes('睡眠') || tag.includes('瞑想'))) score += 2;
    if (goal === '資格取得に興味がある' && tags.some((tag) => tag.includes('資格') || tag.includes('プロYoga') || tag.includes('養成'))) score += 8;
    if (goal === '本格的に学びたい' && tags.some((tag) => tag.includes('本格') || tag.includes('哲学') || tag.includes('養成'))) score += 6;
  });
  input.bodyConditions.forEach((condition) => {
    if (tags.some((tag) => tag.includes(condition) || condition.includes(tag))) score += 4;
  });
  input.preferredStyles.forEach((style) => {
    if (tags.some((tag) => tag.includes(style))) score += 4;
  });

  if (input.yogaExperience === '未経験' && tags.some((tag) => tag.includes('初心者'))) score += 6;
  if (input.onlineAvailable === '可能' && tags.some((tag) => tag.includes('オンライン'))) score += 4;
  if (input.participationModes.includes('オンラインで受けたい') && tags.some((tag) => tag.includes('オンライン'))) score += 5;
  if (input.participationModes.includes('自宅動画で始めたい') && item.type === 'school' && item.schoolTypes.includes('オンラインスクール')) score += 5;

  if (input.preferredLanguage !== '日本語') {
    if (item.languages.includes(input.preferredLanguage)) score += 10;
    if (getForeignScore(item)) score += 6;
  }
  if (input.japaneseAnxiety !== 'ない' && getForeignScore(item)) score += 5;
  if (input.wantsForeignFriendly === '希望する' && getForeignScore(item)) score += 5;

  if (input.participationModes.includes('スクールに通いたい') && item.type === 'school') score += 12;
  if (input.participationModes.includes('先生に習いたい') && item.type === 'teacher') score += 10;
  if (input.participationModes.includes('イベントで試したい') && item.type === 'event') score += 10;
  if ((input.participationModes.includes('ヨガクラブに入りたい') || input.preferredStyles.includes('仲間と続けたい')) && item.type === 'club') score += 10;

  if ((input.goals.includes('資格取得に興味がある') || input.goals.includes('本格的に学びたい')) && (tags.some((tag) => tag.includes('プロYoga') || tag.includes('資格') || tag.includes('養成')))) {
    score += 8;
  }

  if (item.type === 'school') score += 2;

  return score;
}

function hasAny(values: string[], targets: string[]) {
  return targets.some((target) => values.includes(target));
}

function buildRecommendedYogaPose(input: StudentDiagnosisInput): YogaPoseRecommendation {
  const raw = buildRecommendedYogaPoseRaw(input);
  const resolution = resolveYogaKnowledge({
    nameJa: raw.title,
    catalogId: raw.poseId,
    typeHint: raw.type,
  });
  return { ...raw, resolution };
}

function buildRecommendedYogaPoseRaw(input: StudentDiagnosisInput): YogaPoseRecommendation {
  const beginner = ['未経験', '少しある'].includes(input.yogaExperience);
  const wantsStressCare = hasAny(input.goals, ['リラックス', 'ストレス軽減', '睡眠改善', '瞑想・呼吸法'])
    || hasAny(input.bodyConditions, ['睡眠の悩み', '自律神経の乱れ', '疲れやすい']);
  const wantsBackCare = input.goals.includes('腰痛改善') || input.bodyConditions.includes('腰痛');
  const wantsShoulderPosture = hasAny(input.goals, ['肩こり改善', '姿勢改善']) || hasAny(input.bodyConditions, ['肩こり', '首こり']);
  const wantsExercise = input.goals.includes('運動不足解消') || input.preferredStyles.includes('しっかり動く');
  const wantsFlexibility = input.goals.includes('柔軟性向上') || input.bodyConditions.includes('股関節の硬さ');
  const wantsBalance = input.preferredStyles.includes('バランス型');
  const wantsBreathFocus = input.preferredStyles.includes('瞑想重視') || input.preferredStyles.includes('呼吸法重視') || input.goals.includes('瞑想・呼吸法');
  const wantsDigestiveSupport = hasAny(input.bodyConditions, ['冷え', 'むくみ']);

  if (wantsBackCare) {
    if (beginner) {
      return {
        poseId: 'setu-bandhasana',
        type: 'asana',
        category: '仰臥位・伏臥位',
        title: 'セツ・バンダーサナ（橋のポーズ）',
        description: '仰向けでひざを立て、お将を小さく持ち上げます。無理のない範囲で背中と胸まわりをやさしく広げます。',
        practice: '10秒 × 3回',
      };
    }

    return {
      poseId: 'bhujangasana',
      type: 'asana',
      category: '仰臥位・伏臥位',
      title: 'ブジャンガーサナ（コブラのポーズ）',
      description: 'うつ伏せから上体をやさしく起こすポーズです。無理のない範囲で胸を開きます。',
      practice: '10秒 × 3回',
    };
  }

  if (wantsStressCare || wantsBreathFocus) {
    if (input.goals.includes('瞑想・呼吸法') || input.preferredStyles.includes('瞑想重視')) {
      return {
        poseId: 'mindfulness-1min',
        type: 'dhyana',
        category: '呼吸・瞑想',
        title: '瞑想（1分）',
        description: '楽に座って目を閉じ、呼吸の出入りを静かに見守ります。気持ちを落ち着け、自分の状態を整える時間として役立つとされています。',
        practice: '1分 × 1回',
      };
    }

    return {
      poseId: 'brahmari',
      type: 'pranayama',
      category: '呼吸・瞑想',
      title: 'ブラーマリー（ハチの呼吸）',
      description: '息を吐くときに小さくハミングする呼吸法です。無理のない範囲で音を響かせ、気分を静めます。',
      practice: '3呼吸 × 3回',
    };
  }

  if (wantsShoulderPosture) {
    if (!beginner && wantsBalance) {
      return {
        poseId: 'vrksasana',
        type: 'asana',
        category: '立位',
        title: 'ヴリクシャーサナ（木のポーズ）',
        description: '片足に少しずつ体重をのせて立つポーズです。姿勢を整えながら、肩や体幹をやさしく意識する助けになるとされています。',
        practice: '左右10秒 × 2回',
      };
    }

    return {
      poseId: 'tadasana',
      type: 'asana',
      category: '立位',
      title: 'タダーサナ（山のポーズ）',
      description: '足裏で床を感じながらまっすぐ立つ基本のポーズです。胸をひらきやすくなり、姿勢を見直したいときに役立つとされています。',
      practice: '10秒 × 3回',
    };
  }

  if (wantsExercise) {
    if (!beginner) {
      return {
        poseId: 'trikonasana',
        type: 'asana',
        category: '立位',
        title: 'トリコナーサナ（三角のポーズ）',
        description: '足幅を広げて体の横を気持ちよく伸ばすポーズです。全身を大きく使い、運動不足をやさしくほぐす助けになるとされています。',
        practice: '左右10秒 × 2回',
      };
    }

    return {
      poseId: 'tadasana',
      type: 'asana',
      category: '立位',
      title: 'タダーサナ（山のポーズ）',
      description: 'まっすぐ立って呼吸を整える基本のポーズです。体を起こしやすくし、最初の一歩として取り入れやすいとされています。',
      practice: '10秒 × 3回',
    };
  }

  if (wantsFlexibility) {
    return {
      poseId: null,
      type: 'asana',
      category: '座位',
      title: 'バッダ・コナーサナ（合せきのポーズ）',
      description: '足裏を合わせて座り、股関節まわりをゆっくりゆるめます。体の硬さが気になるときに、やさしくほぐす助けになるとされています。',
      practice: '15秒 × 2回',
    };
  }

  if (wantsDigestiveSupport) {
    return {
      poseId: 'vajrasana',
      type: 'asana',
      category: '座位',
      title: 'ヴァジュラーサナ（正座のポーズ）',
      description: '無理のない正座で背すじを整えて座ります。体を落ち着けながら、お腹まわりを静かに整える時間として役立つとされています。',
      practice: '20秒 × 2回',
    };
  }

  if (beginner) {
    return {
      poseId: 'tadasana',
      type: 'asana',
      category: '立位',
      title: 'タダーサナ（山のポーズ）',
      description: '足を腰幅に開いて立ち、肩の力を抜いて呼吸します。はじめてでも取り入れやすく、姿勢を整える基本として役立つとされています。',
      practice: '10秒 × 3回',
    };
  }

  return {
    poseId: 'anuloma-viloma',
    type: 'pranayama',
    category: '呼吸・瞑想',
    title: 'ナディ・ショーダナ（片鼻呼吸）',
    description: '左右の鼻を交互に使い、ゆっくり呼吸のリズムを整える方法です。気持ちを切り替えたいときや、呼吸を落ち着けたいときに役立つとされています。',
    practice: '3呼吸 × 2回',
  };
}

function buildResult(input: StudentDiagnosisInput, items: SearchItem[]): DiagnosisResult {
  const scored = [...items].sort((a, b) => scoreItem(b, input) - scoreItem(a, input));

  const recommendedSchools = items
    .filter((item): item is School => item.type === 'school')
    .sort((a, b) => {
      const scoreDiff = scoreItem(b, input) - scoreItem(a, input);
      if (scoreDiff !== 0) return scoreDiff;

      const priorityDiff = (b.priorityRank ?? 0) - (a.priorityRank ?? 0);
      if (priorityDiff !== 0) return priorityDiff;

      const adminDiff = Number(b.adminRecommended) - Number(a.adminRecommended);
      if (adminDiff !== 0) return adminDiff;

      return 0;
    })
    .slice(0, 4);

  // 2026-12-19: 同じくらい合う先生が並んだら、プロYoga検定を取得した先生を上に出す。
  const recommendedTeachers = [...scored.filter((item) => item.type === 'teacher')]
    .map((item, index) => ({ item, index }))
    .sort((a, b) => {
      const scoreDiff = scoreItem(b.item, input) - scoreItem(a.item, input);
      if (scoreDiff !== 0) return scoreDiff;
      const proDiff = Number(isProYogaTeacher(b.item)) - Number(isProYogaTeacher(a.item));
      if (proDiff !== 0) return proDiff;
      return a.index - b.index;
    })
    .map(({ item }) => item)
    .slice(0, 3);
  const recommendedEvents = scored.filter((item) => item.type === 'event').slice(0, 3);
  const recommendedClubs = scored.filter((item) => item.type === 'club').slice(0, 3);

  const wantsInternational = input.preferredLanguage !== '日本語' || input.japaneseAnxiety !== 'ない' || input.wantsForeignFriendly === '希望する';
  const wantsCertification = input.goals.includes('資格取得に興味がある') || input.goals.includes('本格的に学びたい');
  const wantsPosture = input.goals.includes('姿勢改善') || input.bodyConditions.some((item) => ['肩こり', '首こり', '腰痛'].includes(item));

  let typeName = '初心者リラックス型';
  let summary = 'まずは呼吸と、やさしいポーズから始めるのが合うタイプです。1日数分の練習から、無理なく続けていきましょう。';
  if (input.yogaExperience === '深く学んでいる') {
    typeName = '探求・深化型';
    summary = 'ヨガを深く学んでいるタイプです。アーサナ・呼吸法（クンバカ）・瞑想を古典の順序でつなぎ、学びを体系的に深めていく段階です。';
  } else if (input.yogaExperience === '継続中') {
    typeName = '実践継続型';
    summary = 'ヨガを続けているタイプです。呼吸法と瞑想を加えて、いまの練習の質を一段深めていく段階です。';
  }

  let internationalSupportTitle = '必要に応じて国際対応も確認できます';
  let internationalSupportSummary = '優先順位の高い候補を見たあとで、対応言語や外国人対応のしやすさも最後に確認できるようにしています。';
  let internationalSupportNotes = [
    '各候補の詳細で、対応言語や外国人対応の状況を確認できます。',
    '日本語以外のサポートが必要になったときも、後から比較しやすい構成です。',
  ];

  if (wantsInternational) {
    typeName = '国際対応希望型';
    summary = '言語・外国人対応を重視した学び方が向いています。英語・中国語・イタリア語などに対応したスクールや先生を優先表示しています。';
    internationalSupportTitle = '国際対応の確認ポイント';
    internationalSupportSummary = '優先候補を見たあとで、言語対応や外国人対応のしやすさを確認しやすいよう、国際対応の情報を後ろにまとめています。';
    internationalSupportNotes = [
      input.preferredLanguage !== '日本語'
        ? `${input.preferredLanguage}対応の候補を優先表示しています。`
        : '日本語以外の案内が必要な場合も、対応しやすい候補を確認できます。',
      input.japaneseAnxiety !== 'ない'
        ? '日本語での受講に不安がある場合も、案内しやすい候補を比較しやすくしています。'
        : '必要に応じて、言語面の安心感もあとから比較できます。',
      input.wantsForeignFriendly === '希望する'
        ? '外国人対応可能な先生・スクール・イベント・クラブを見つけやすくしています。'
        : '国際対応を重視する場合でも、主要候補の確認後に落ち着いて比較できます。',
    ];
  } else if (wantsCertification) {
    typeName = '資格学習関心型';
    summary = '本格的な学習や資格取得との相性が高いタイプです。プロYoga対応や養成・検定対策に強いスクールを優先しています。';
  } else if (wantsPosture && input.participationModes.includes('スクールに通いたい')) {
    typeName = '姿勢改善・スクール継続型';
    summary = '姿勢改善と継続性の両立を重視するタイプです。少人数や解剖学重視のスクールを中心におすすめしています。';
  }

  return {
    typeName,
    summary,
    recommendedYogaPose: buildRecommendedYogaPose(input),
    recommendedSchools,
    recommendedTeachers,
    recommendedEvents,
    recommendedClubs,
    allRecommendedItems: [...recommendedSchools, ...recommendedTeachers, ...recommendedEvents, ...recommendedClubs],
    shouldShowBoxBreathing: input.goals.includes('ストレス軽減') || input.goals.includes('睡眠改善') || input.bodyConditions.includes('自律神経の乱れ'),
    shouldHighlightProYoga: wantsCertification,
    shouldShowInternationalSupport: wantsInternational,
    internationalSupportTitle,
    internationalSupportSummary,
    internationalSupportNotes,
  };
}

/** 登録を保存したあとに出す画面。保存と公開は別であることを、ここではっきり書く。 */
function ListingSubmitted({ name, onBackHome }: { name: string; onBackHome: () => void }) {
  return (
    <div className="page-shell" data-testid="listing-submitted">
      <h2>登録を受け付けました</h2>
      <p>「{name}」の内容を保存しました。</p>
      <p>
        登録と同時に公開しました。一覧・地図・おすすめから見つけてもらえます。
        内容は、myYOGAカルテの「登録した掲載」からいつでも直せます。
        全日本ヨガ連盟の会員であることを連盟が確認できた掲載には、あとから「連盟会員」の印が付きます。
      </p>
      <div className="hero-actions wrap">
        <button type="button" className="primary-button" onClick={onBackHome}>ホームに戻る</button>
      </div>
    </div>
  );
}

function buildTeacherFromForm(values: Record<string, string | string[]>): Teacher {
  const area = asString(values.activityRegion) || '特に指定なし';
  const coords = getCoordinates(area);
  return {
    id: `t-${Date.now()}`,
    name: asString(values.activityName) || asString(values.name) || '新規先生',
    type: 'teacher',
    area,
    // 2026-12-22: 任意。入っていれば一覧と詳細に出す。地図の座標は都道府県のまま。
    city: asString(values.activityCity) || undefined,
    lat: coords.lat,
    lng: coords.lng,
    description: asString(values.profile) || `${area}エリアで活動する新規登録講師。`,
    targetLevels: asArray(values.targetLevels),
    specialties: asArray(values.specialties),
    // 2026-12-20: 実際の登録で ['オンライン','オンライン'] になっていた。レッスン形式で
    // 「オンライン」を選び、さらに「オンライン対応＝可能」を選ぶと二重に入る。重複を取る。
    formats: [...new Set([...asArray(values.formats), ...(asString(values.onlineSupport) === '可能' ? ['オンライン'] : [])])],
    certifications: [asString(values.certifications), asString(values.managerCourseStatus), asString(values.plannedCertification)].filter(Boolean),
    foreignSupportStatus: (asString(values.foreignSupportStatus) as Teacher['foreignSupportStatus']) || '対応不可',
    languages: ['日本語', ...asArray(values.languages)],
    languageLevel: asString(values.languageLevel) || '日常会話レベル',
    proYogaStatus: asString(values.proYogaStatus) || '未取得',
    websiteUrl: asString(values.websiteUrl) || undefined,
    acceptingStatus: (asString(values.acceptingStatus) as '受付中' | '要相談' | '募集していない') || undefined,
    snsUrl: asString(values.snsUrl) || undefined,
    bookingUrl: asString(values.bookingUrl) || undefined,
  };
}

/** 2026-12-19: 公開しない連絡先。掲載の行ではなく listing_contacts に入れる。 */
function contactFromForm(values: Record<string, string | string[]>): ListingContactInput {
  return {
    contactEmail: asString(values.contactEmail),
    contactPhone: asString(values.contactPhone) || null,
    representativeName: asString(values.representative) || null,
  };
}

function buildSchoolFromForm(values: Record<string, string | string[]>): School {
  const areas = asArray(values.areas);
  const area = areas[0] || inferArea(asString(values.address), '特に指定なし');
  const coords = getCoordinates(area);
  return {
    id: `s-${Date.now()}`,
    name: asString(values.name) || '新規スクール',
    type: 'school',
    area,
    lat: coords.lat,
    lng: coords.lng,
    description: asString(values.description) || `${area}エリアに対応する新規スクールです。`,
    schoolTypes: asArray(values.schoolTypes),
    programs: asArray(values.programs),
    strengths: [...asArray(values.strengths), ...asArray(values.internationalLinks)],
    foreignSupportStatus: (asString(values.foreignSupportStatus) as School['foreignSupportStatus']) || '対応不可',
    languages: ['日本語', ...asArray(values.languages)],
    internationalSupportLevel: asString(values.internationalSupportLevel) || '観光客対応',
    proYogaSupported: asArray(values.programs).includes('プロYoga対策') || asArray(values.strengths).includes('インド政府公認プロYoga対応'),
    address: asString(values.address) || undefined,
    websiteUrl: asString(values.website) || undefined,
    acceptingStatus: (asString(values.acceptingStatus) as '受付中' | '要相談' | '募集していない') || undefined,
    snsUrl: asString(values.sns) || undefined,
    bookingUrl: asString(values.bookingUrl) || undefined,
    featured: false,
    priorityRank: 0,
    adminRecommended: false,
  };
}

function buildEventFromForm(values: Record<string, string | string[]>): EventItem {
  const area = inferArea(asString(values.place), '渋谷');
  const coords = getCoordinates(area);
  return {
    id: `e-${Date.now()}`,
    name: asString(values.name) || '新規イベント',
    type: 'event',
    area,
    lat: coords.lat,
    lng: coords.lng,
    date: asString(values.date) || '2026-06-01',
    description: asString(values.description) || `${area}で開催予定のイベント。`,
    organizerType: asString(values.organizerType) || '先生',
    eventTypes: asArray(values.eventTypes),
    contentTags: asArray(values.contentTags),
    foreignParticipantStatus: (asString(values.foreignParticipantStatus) as EventItem['foreignParticipantStatus']) || '不可',
    languages: ['日本語', ...asArray(values.languages)],
    hasInterpreter: asString(values.hasInterpreter) === 'あり',
    isInternationalEvent: asString(values.isInternationalEvent) === 'はい',
  };
}

function buildClubFromForm(values: Record<string, string | string[]>): Club {
  const area = asString(values.area) || '渋谷';
  const coords = getCoordinates(area);
  return {
    id: `c-${Date.now()}`,
    name: asString(values.name) || '新規ヨガクラブ',
    type: 'club',
    area,
    lat: coords.lat,
    lng: coords.lng,
    description: asString(values.description) || `${area}で活動する新規ヨガクラブです。`,
    clubTypes: asArray(values.clubTypes),
    activities: asArray(values.activities),
    foreignParticipantStatus: (asString(values.foreignParticipantStatus) as Club['foreignParticipantStatus']) || '不可',
    languages: ['日本語', ...asArray(values.languages)],
    internationalExchangeAvailable: asString(values.internationalExchange) === '可能',
    websiteUrl: asString(values.websiteUrl) || undefined,
    snsUrl: asString(values.snsUrl) || undefined,
    bookingUrl: asString(values.bookingUrl) || undefined,
    acceptingStatus: (asString(values.acceptingStatus) as '受付中' | '要相談' | '募集していない') || undefined,
  };
}

function MeditationTimer({ seconds }: { seconds: number }) {
  const [remaining, setRemaining] = useState(seconds);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    if (!isRunning) return;
    if (remaining <= 0) {
      setIsRunning(false);
      return;
    }
    const timer = window.setTimeout(() => setRemaining((r) => r - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [isRunning, remaining]);

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;

  return (
    <div style={{ textAlign: 'center', padding: '24px' }}>
      <div style={{ fontSize: '48px', fontWeight: 700, color: 'var(--navy)', marginBottom: 16 }}>
        {remaining > 0 ? `${mins}:${secs.toString().padStart(2, '0')}` : '完了'}
      </div>
      {remaining <= 0 && (
        <p style={{ color: 'var(--green-strong)', fontWeight: 600 }}>お疲れさまでした。静かに目を開けてください。</p>
      )}
      <button
        className="primary-button"
        onClick={() => { if (remaining <= 0) setRemaining(seconds); setIsRunning(true); }}
        style={{ marginTop: 12 }}
      >
        {remaining <= 0 ? 'もう一度' : isRunning ? '実践中' : '瞑想を始める'}
      </button>
    </div>
  );
}

/**
 * URLの ?entry= / パス → 画面。
 * 2026-12-22: 画面の外（最初の描画）から引けるように、部品の外へ出した。
 * これまでは必ずホームを描いてからURLを読んでいたので、読み込みの途中で
 * 別の画面の本文（「あなたの今日」など）が一瞬見えていた。
 */
const ENTRY_PAGE_MAP: Record<string, PageKey> = {
  today: 'today-practice',
  teacher: 'ai-teacher',
  'event-demo': 'ai-teacher',
  search: 'search',
  karte: 'my-page',
  learn: 'learn',
  diagnosis: 'diagnosis',
  sacred: 'sacred-sites',
  // 日本の聖地3か所の詳細記事。/sacred/<id> のパス型URLで直接開ける。
  'sacred/nishinoomote': 'sacred-nishinoomote',
  'sacred/tokyo-skytree': 'sacred-skytree',
  'sacred/kudaka-island': 'sacred-kudaka',
  'surya-namaskar': 'surya-namaskar',
  sports: 'sports-yoga',
  mudra: 'mudra',
  bandha: 'bandha',
  toe: 'toe-yoga',
  train: 'today-practice',
  listing: 'listing-select',
  moderation: 'listing-moderation',
  // 2026-12-22: 共有と再読み込みのためのURL。
  terms: 'terms',
  privacy: 'privacy',
  'pro-yoga': 'pro-yoga',
  'pro-yoga/drill': 'pro-drill',
  'teacher-diagnosis': 'teacher-diagnosis',
  'listing/teacher': 'teacher-register',
  'listing/school': 'school-register',
  'listing/event': 'event-register',
  'listing/club': 'club-register',
  asana: 'practice-pick-asana',
  breath: 'practice-pick-breath',
  meditation: 'meditation',
};

// 画面ごとのURL。ENTRY_PAGE_MAP の先に書いてあるキーを、その画面の代表のURLにする
// （today-practice は today、ai-teacher は teacher）。
const PAGE_ENTRY_KEY: Partial<Record<PageKey, string>> = {};
for (const [key, target] of Object.entries(ENTRY_PAGE_MAP)) {
  if (!PAGE_ENTRY_KEY[target]) PAGE_ENTRY_KEY[target] = key;
}

/** いまのURLが指している入口（?entry= かパス）。無ければ null。 */
function readEntryFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  const fromPath = window.location.pathname.replace(/^\/+|\/+$/g, '');
  return params.get('entry') ?? (fromPath && PAGE_META[fromPath] ? fromPath : null);
}

/**
 * 最初に描く画面。URLから同期で決めるので、ホームを一瞬見せてから切り替えることがない。
 * 管理用の画面は、権限が確かめられるまで出さない（これまでどおり効果の中で移る）。
 */
const NOT_ON_FIRST_PAINT: ReadonlySet<PageKey> = new Set<PageKey>(['listing-moderation', 'admin', 'bm5-admin']);
function initialPageFromUrl(): PageKey {
  if (new URLSearchParams(window.location.search).get('entry') === 'surya-namaskar' || readSuryaAccountTarget()) return 'surya-namaskar';
  const entry = readEntryFromUrl();
  const target = entry ? ENTRY_PAGE_MAP[entry] : undefined;
  if (!target || NOT_ON_FIRST_PAINT.has(target)) return 'home';
  return target;
}

export default function App() {
  const [page, setPage] = useState<PageKey>(initialPageFromUrl);
  const [suryaAccountTarget, setSuryaAccountTarget] = useState<SuryaAccountTarget | null>(() => readSuryaAccountTarget());
  const [breathworkEntryId, setBreathworkEntryId] = useState<string | null>(null);
  // 2026-12-19: 保存した記録のID。実践後の一言を書き足す先。
  const [breathworkFitLogId, setBreathworkFitLogId] = useState<string | null>(null);
  const [meditationFitLogId, setMeditationFitLogId] = useState<string | null>(null);
  const [suryaFitLogId, setSuryaFitLogId] = useState<string | null>(null);
  const [sportsYogaId, setSportsYogaId] = useState<string | null>(null);
  const [meditationEntryId, setMeditationEntryId] = useState<string | null>(null);
  // Bump to bring the chosen meditation's player into view (it sits below the list on a phone).
  const [meditationScrollTick, setMeditationScrollTick] = useState(0);
  useEffect(() => {
    if (!meditationScrollTick) return;
    // Right after the commit (no timer), so it never moves the page while someone is already using the player.
    document.getElementById('meditation-practice')?.scrollIntoView({ block: 'start' });
  }, [meditationScrollTick]);
  const [teacherList, setTeacherList] = useState<Teacher[]>(initialTeachers);
  const [schoolList, setSchoolList] = useState<School[]>(initialSchools);
  const [eventList, setEventList] = useState<EventItem[]>(initialEvents);
  const [clubList, setClubList] = useState<Club[]>(initialClubs);
  const [diagnosisInput, setDiagnosisInput] = useState<StudentDiagnosisInput>(initialDiagnosis);
  const [diagnosisResult, setDiagnosisResult] = useState<DiagnosisResult | null>(null);
  const [diagnosisHistory, setDiagnosisHistory] = useState<DiagnosisHistoryRecord[]>(() => loadDiagnosisHistory());
  const [searchType, setSearchType] = useState<FilterType>('all');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchArea, setSearchArea] = useState<'all' | string>('all');
  const [searchLevels, setSearchLevels] = useState<string[]>([]);
  const [searchPurposes, setSearchPurposes] = useState<string[]>([]);
  const [searchFeatures, setSearchFeatures] = useState<string[]>([]);
  const [detailItem, setDetailItem] = useState<SearchItem | null>(null);

  useEffect(() => {
    if (!detailItem) return;
    window.history.pushState({ detailDrawer: true }, '');
    const handler = (e: PopStateEvent) => {
      setDetailItem(null);
    };
    window.addEventListener('popstate', handler);
    return () => {
      window.removeEventListener('popstate', handler);
    };
  }, [detailItem]);
  const [teacherRelationshipRefresh, setTeacherRelationshipRefresh] = useState(0);
  const [authOpenSignal, setAuthOpenSignal] = useState(0);
  const [dictGateMsg, setDictGateMsg] = useState<string | null>(null);
  const [dictReturnTarget, setDictReturnTarget] = useState<PageKey | null>(null);
  const [dictInitialQuery, setDictInitialQuery] = useState<string | null>(null);
  const [singleAsanaId, setSingleAsanaId] = useState<string | null>(null);
  // 「またやりたい／これは好みではない」 answers, read from AI先生's memory (the list the member can see and edit).
  const [asanaTaste, setAsanaTaste] = useState<AsanaTaste>({ liked: [], disliked: [] });
  const [dictGateTitle, setDictGateTitle] = useState<string>('ヨガ図鑑');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [mapFilterType, setMapFilterType] = useState<FilterType>('all');
  const [aiTeacherMinutes, setAiTeacherMinutes] = useState<number | undefined>(undefined);
  const [aiTeacherInitialPoseId, setAiTeacherInitialPoseId] = useState<string | null>(null);
  const [aiTeacherOpenChat, setAiTeacherOpenChat] = useState(false);
  const [aiTeacherChatRequest, setAiTeacherChatRequest] = useState(0);
  const [aiTeacherKnowledgeContext, setAiTeacherKnowledgeContext] = useState<{ title: string; knowledgeId: string } | null>(null);
  const [testMode, setTestMode] = useState<string | null>(null);
  const [entryTarget, setEntryTarget] = useState<string | null>(null);
  const [entrySection, setEntrySection] = useState<string | null>(null);
  // 2026-12-22: メニューからカルテの各項目へ。null ならカルテの先頭。
  const [karteSection, setKarteSection] = useState<string | null>(null);
  const [entryNavigated, setEntryNavigated] = useState(false);

  const auth = useAuth();
  const liffState = useLiff();


  useEffect(() => {
    void initLiffOnce();
  }, []);

  useEffect(() => {
    if (!liffState.initialized) return;
    const params = new URLSearchParams(window.location.search);
    setTestMode(params.get('testMode'));
    // 2026-12-18: /mudra のようなパス型のURLも受ける。検索結果とSNSの共有に
    // 画面ごとのHTMLを配るようにしたので、その入口から来た人をその画面へ送る。
    // これまでの ?entry= もそのまま動く（LINEのメニューが使っている）。
    setEntryTarget(readEntryFromUrl());
    setEntrySection(params.get('section'));
  }, [liffState.initialized]);

  // LIFF auto-login: when inside LINE LIFF browser, logged in to LINE,
  // and not yet authenticated with Supabase, verify the LINE ID Token
  // server-side and establish a Supabase session automatically.
  useEffect(() => {
    if (
      liffState.initialized &&
      liffState.isInClient &&
      liffState.isLoggedIn &&
      auth.authReady &&
      !auth.user &&
      !auth.loading &&
      !isAutoLoginAttempted()
    ) {
      void attemptLiffAutoLogin();
    }
  }, [liffState.initialized, liffState.isInClient, liffState.isLoggedIn, auth.authReady, auth.user, auth.loading]);


  useEffect(() => {
    if (entryNavigated || !entryTarget || !auth.authReady) return;
    setEntryNavigated(true);
    const target = ENTRY_PAGE_MAP[entryTarget];
    if (target) {
      if (target === 'sports-yoga') setSportsYogaId(entrySection);
      // LINE rich menu 「AI先生」 opens the conversation, like the bottom tab (12/12).
      if (entryTarget === 'teacher') moveToAITeacherChat();
      else if (entryTarget === 'train') openTrainYoga();
      else moveTo(target);
      if (entrySection) {
        let attempts = 0;
        const maxAttempts = 30;
        const interval = setInterval(() => {
          attempts++;
          const el = document.getElementById(entrySection);
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
            clearInterval(interval);
          } else if (attempts >= maxAttempts) {
            clearInterval(interval);
          }
        }, 100);
      }
    }
  }, [entryNavigated, entryTarget, entrySection, auth.authReady]);

  useEffect(() => {
    let active = true;
    void fetchDirectory().then((directory) => {
      if (!active) return;
      setTeacherList(directory.teachers);
      setSchoolList(directory.schools);
      setEventList(directory.events);
      setClubList(directory.clubs);
    });
    return () => { active = false; };
  }, []);

  const includeDemo = entryTarget === 'event-demo';
  const allItems = useMemo<SearchItem[]>(() => visibleDirectoryItems([...schoolList, ...teacherList, ...eventList, ...clubList], includeDemo), [schoolList, teacherList, eventList, clubList, includeDemo]);

  const filteredItems = useMemo(() => {
    return allItems.filter((item) => {
      const matchesType = searchType === 'all' || item.type === searchType;
      const matchesArea = searchArea === 'all' || item.area === searchArea;
      const text = getSearchableText(item);
      const matchesKeyword = !searchKeyword || text.includes(searchKeyword.toLowerCase());
      const matchesLevel = searchLevels.length === 0 || searchLevels.some((level) => matchesLevelFilter(item, level));
      const matchesPurpose = searchPurposes.length === 0 || searchPurposes.some((purpose) => matchesPurposeFilter(item, purpose));
      const matchesFeature = searchFeatures.length === 0 || searchFeatures.some((feature) => matchesFeatureFilter(item, feature));
      return matchesType && matchesArea && matchesKeyword && matchesLevel && matchesPurpose && matchesFeature;
    })
      // 2026-12-19: プロYoga検定を取得した先生を先に出す。ほかの並びは変えない（安定ソート）。
      // 取得状況は先生ご本人の申告（登録フォームの選択）で、連盟の照合はまだしていない。
      .map((item, index) => ({ item, index }))
      .sort((a, b) => {
        const pro = Number(isProYogaTeacher(b.item)) - Number(isProYogaTeacher(a.item));
        return pro !== 0 ? pro : a.index - b.index;
      })
      .map(({ item }) => item);
  }, [allItems, searchArea, searchFeatures, searchKeyword, searchLevels, searchPurposes, searchType]);

  // Phone back button (incl. the LINE in-app browser): every page move is a history entry,
  // so "back" returns to the previous page instead of leaving the site.
  const pageRef = useRef(page);
  pageRef.current = page;
  const moveToRef = useRef<(next: PageKey, opts?: { fromHistory?: boolean }) => void>(() => {});
  useEffect(() => {
    window.history.replaceState({ ...(window.history.state ?? {}), yogaPage: pageRef.current }, '');
    const onPop = (e: PopStateEvent) => {
      const st = e.state as { yogaPage?: PageKey; step6?: boolean; detailDrawer?: boolean } | null;
      // Entries pushed by the AI先生 practice guard and the search detail drawer belong to those pages.
      const target: PageKey | null = st?.yogaPage ?? (st?.step6 ? 'ai-teacher' : st?.detailDrawer ? 'search' : null);
      if (!target || target === pageRef.current) return;
      moveToRef.current(target, { fromHistory: true });
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const moveTo = (next: PageKey, opts?: { fromHistory?: boolean }) => {
    if (!opts?.fromHistory && next !== pageRef.current) window.history.pushState({ yogaPage: next }, '');
    if (page === 'surya-namaskar' && next !== 'surya-namaskar') {
      clearSuryaAccountTarget();
      setSuryaAccountTarget(null);
    }
    // The direct-chat entry applies only to the visit it started; any other page resets it.
    if (next !== 'ai-teacher') setAiTeacherOpenChat(false);
    if (next !== 'diagnosis') setDiagnosisRetake(false);
    setMobileMenuOpen(false);
    setMobileNavOpen(false);
    setPage(next);
    window.scrollTo({ top: 0, behavior: opts?.fromHistory ? 'auto' : 'smooth' });
  };
  moveToRef.current = moveTo;

  const moveToAITeacher = (minutes?: number) => {
    setAiTeacherMinutes(minutes);
    setAiTeacherOpenChat(false);
    moveTo('ai-teacher');
  };

  // Home "AI先生と話す": open the AI先生 page directly on the chat step.
  // Saves one diagnosis as a new row (never overwrites). Health answers (体の状態, condition-named 目的) are
  // stored only with the separate health consent; without it, the type and scores saved are computed
  // without them too, so nothing derived from them is stored.
  const saveDiagnosisToAccount = async (input: StudentDiagnosisInput, privacy: PrivacySettings) => {
    if (!auth.user) return;
    const { storable, containsHealthData } = toStorableDiagnosisInput(input, privacy.allow_sensitive_data_storage === true);
    await saveDiagnosis(auth.user.id, privacy, {
      diagnosis_type: 'student',
      schema_version: STUDENT_FORM_SCHEMA,
      answers_json: { ...storable } as unknown as Record<string, unknown>,
      result_type: buildResult(storable, allItems).typeName,
      score_json: { ...buildWellnessScores(storable) } as unknown as Record<string, unknown>,
      contains_health_data: containsHealthData,
    });
  };

  // Ask once (on the result page) whether to save to the account, if the member has not decided yet.
  // Members who already turned saving on, or who answered before, are not asked (their settings stay as they are).
  const [saveDecisionPending, setSaveDecisionPending] = useState(false);
  useEffect(() => {
    const userId = auth.user?.id;
    if (!userId || auth.privacy == null || auth.privacy.save_diagnosis) { setSaveDecisionPending(false); return; }
    let cancelled = false;
    void hasConsentDecision(userId, 'store_diagnosis').then((decided) => { if (!cancelled) setSaveDecisionPending(!decided); });
    return () => { cancelled = true; };
  }, [auth.user?.id, auth.privacy?.save_diagnosis]); // eslint-disable-line react-hooks/exhaustive-deps

  const decideDiagnosisSave = async (save: boolean, includeHealth: boolean) => {
    if (!auth.user || !auth.privacy) return;
    const hadHealthAnswers = toStorableDiagnosisInput(diagnosisInput, true).containsHealthData;
    await recordConsentEvent(auth.user.id, 'store_diagnosis', save, ['diagnosis_result', 'scores', 'answers'], 'diagnosis_prompt');
    if (save && hadHealthAnswers) await recordConsentEvent(auth.user.id, 'health_data', includeHealth, ['bodyConditions', 'health_goals'], 'diagnosis_prompt');
    setSaveDecisionPending(false);
    if (!save) return;
    const patch: Partial<PrivacySettings> = { save_diagnosis: true, ...(includeHealth ? { allow_sensitive_data_storage: true } : {}) };
    const { error } = await auth.updatePrivacy(patch);
    if (error) return;
    await saveDiagnosisToAccount(diagnosisInput, { ...auth.privacy, ...patch });
  };

  // 「ログインして残す」: remember which result to come back to; after login, reopen it so the save question
  // (or, for members who already save, the save itself) applies to that result.
  const PENDING_SAVE_KEY = 'yogai-pending-diagnosis-save-v1';
  const startLoginToSave = () => {
    const latest = diagnosisHistory[0];
    if (latest) {
      try { localStorage.setItem(PENDING_SAVE_KEY, JSON.stringify({ id: latest.id, at: Date.now() })); } catch { /* storage unavailable */ }
    }
    setAuthOpenSignal((v) => v + 1);
  };
  useEffect(() => {
    if (!auth.user || auth.privacy == null) return;
    let pending: { id?: string; at?: number } | null = null;
    try { pending = JSON.parse(localStorage.getItem(PENDING_SAVE_KEY) || 'null'); } catch { pending = null; }
    if (!pending) return;
    try { localStorage.removeItem(PENDING_SAVE_KEY); } catch { /* ignore */ }
    if (!pending.at || Date.now() - pending.at > 24 * 60 * 60 * 1000) return;
    const record = diagnosisHistory.find((r) => r.id === pending!.id);
    if (!record) return;
    setDiagnosisInput(record.input);
    setDiagnosisResult(record.result);
    moveTo('results');
    if (auth.privacy.save_diagnosis) void saveDiagnosisToAccount(record.input, auth.privacy);
  }, [auth.user?.id, auth.privacy == null]); // eslint-disable-line react-hooks/exhaustive-deps

  // After deleting saved diagnoses in カルテ, drop the same records from this device's display too.
  const forgetDeletedDiagnoses = (deletedAt: string[]) => {
    setDiagnosisHistory((prev) => {
      const all = deletedAt.length === 0;
      const next = all ? [] : prev.filter((rec) => !deletedAt.some((t) => Math.abs(Date.parse(t) - Date.parse(rec.createdAt)) < 120000));
      persistDiagnosisHistory(next);
      return next;
    });
  };

  // クラウドの記録を読み終えたか。読み終える前に白紙の設問を出すと、
  // 記録がある人にも初回の画面が一瞬見えてしまう。
  const [cloudHistoryLoaded, setCloudHistoryLoaded] = useState(false);
  /*
    2026-12-22: ログインしている人が変わったら、端末の記録を読み直す。
    別の人の記録は auth 側（claimDeviceRecords）で既に消えている。ここで読み
    直さないと、画面に前の人の診断が残るだけでなく、下のクラウド読み込みが
    それと混ぜて保存し、前の人の記録が新しい人のものになってしまう。
    この useEffect は、下のクラウド読み込みより先に置くこと。
  */
  useEffect(() => {
    setDiagnosisHistory(loadDiagnosisHistory());
    setCloudHistoryLoaded(false);
  }, [auth.user?.id]);
  // Read the member's saved diagnoses so カルテ and ホーム show the same 「今のあなた」 on every device.
  useEffect(() => {
    const userId = auth.user?.id;
    if (!userId || !auth.privacy?.save_diagnosis) { setCloudHistoryLoaded(true); return; }
    let cancelled = false;
    void getDiagnosisHistory(userId).then(({ data }) => {
      if (cancelled) return;
      setCloudHistoryLoaded(true);
      if (!data) return;
      const cloud: DiagnosisHistoryRecord[] = data
        .filter((row) => row.diagnosis_type === 'student' && row.schema_version === STUDENT_FORM_SCHEMA && row.answers_json)
        .slice(0, 2)
        .map((row) => {
          const saved = row.answers_json as Partial<StudentDiagnosisInput>;
          const input: StudentDiagnosisInput = { ...initialDiagnosis, ...saved };
          return { id: row.id, createdAt: row.created_at, input, scores: buildWellnessScores(input), result: buildResult(input, allItems) };
        });
      if (cloud.length === 0) return;
      setDiagnosisHistory((prev) => {
        const next = mergeDiagnosisHistory(cloud, prev);
        persistDiagnosisHistory(next);
        return next;
      });
    });
    return () => { cancelled = true; };
  }, [auth.user?.id, auth.privacy?.save_diagnosis]);

  const latestDiagnosis = diagnosisHistory[0] ?? null;
  // 2026-12-20: 今日の実践の3番目の呼吸を選べるようにした。診断でその人にすすめた呼吸があれば、
  // 開始画面で完全呼吸と入れ替えられる。無ければ選択肢は出さず、これまでどおり完全呼吸。
  const diagnosisBreathId = (() => {
    const rec = latestDiagnosis?.result.recommendedYogaPose;
    if (!rec?.title || rec.type !== 'pranayama') return null;
    return rec.resolution?.catalogId ?? rec.poseId ?? null;
  })();
  // AI先生にも、ホームと同じ診断を渡す。端末に残る記録には安全状態の欄がないので、
  // 画面に出す項目だけを写し、安全の扱いは今までどおり会話ごとの確認に任せる。
  const latestDiagnosisForTeacher = useMemo<DiagnosisRecord | null>(() => (latestDiagnosis ? {
    id: latestDiagnosis.id,
    user_id: auth.user?.id ?? '',
    diagnosis_type: 'student',
    schema_version: '',
    answers_json: null,
    condition_record_json: null,
    learning_record_json: null,
    result_type: latestDiagnosis.result.typeName,
    score_json: null,
    safety_state: 'normal',
    safety_urgency: 'none',
    requires_human_review: false,
    safety_category: null,
    created_at: latestDiagnosis.createdAt,
  } : null), [latestDiagnosis, auth.user?.id]);
  // 2026-12-17: 記録がある人が「AI診断」を押しても、いつも白紙の設問
  // （見出し「無料診断を始める」）が開いていた。前回の結果を先に見せ、
  // 設問は「もう一度診断する」を押したときだけ開く。
  const [diagnosisRetake, setDiagnosisRetake] = useState(false);
  const startDiagnosisRetake = () => { moveTo('diagnosis'); setDiagnosisRetake(true); };
  const todayFocus = latestDiagnosis
    ? buildResultScoreSummary(latestDiagnosis.scores).reduce((low, item) => (item.value < low.value ? item : low))
    : null;
  // 久しぶりに開いた人には、ホームの言葉をやわらげる（7日以上あいたとき）。
  const { activity: practiceActivity } = usePracticeActivity();
  const awayDays = practiceActivity.daysSinceLast;
  const isBack = awayDays !== null && awayDays >= 7;
  const todayAsana = pickTodayAsanaWithReason(latestDiagnosis?.result.recommendedYogaPose, todayFocus?.key, asanaTaste);
  // Re-read whenever the home or the practice opens, so a memory the member changed or deleted in the karte
  // changes the next choice.
  useEffect(() => {
    if (page !== 'home' && page !== 'today-practice') return;
    let alive = true;
    void loadAsanaTaste(auth).then((taste) => { if (alive) setAsanaTaste(taste); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, auth.user?.id, auth.privacy?.allow_ai_memory]);
  // 「今日の実践を始める」: one continuous practice (微細な運動 → アーサナ → 完全呼吸 → Box Breathing → 数息観).
  // Without a diagnosis it still works (山のポーズ); the AI先生 「今日のヨガを始める」 opens it too.
  const openTodayPractice = () => { setTodayProgram(null); setTodaySeated(false); moveTo('today-practice'); };
  // 電車yoga: 今日の実践の画面を、座ったままの組み立て（足指yoga → 呼吸 → 瞑想）から開く。
  const [todaySeated, setTodaySeated] = useState(false);
  const openTrainYoga = () => { setTodayProgram(null); setTodaySeated(true); moveTo('today-practice'); };
  // ムドラのページを、場面で絞った状態で開く。
  const [mudraInitialUse, setMudraInitialUse] = useState<MudraUse | null>(null);
  const [todayProgram, setTodayProgram] = useState<SituationProgramId | null>(null);
  const openSituationProgram = (p: SituationProgramId) => { setTodayProgram(p); setTodaySeated(false); moveTo('today-practice'); };
  const openMudraFor = (u: MudraUse | null) => { setMudraInitialUse(u); moveTo('mudra'); };

  // 2026-12-20: 掲載を直す画面。管理者は全件、本人は自分の分（許可はDB側で決まる）。
  const [editingListing, setEditingListing] = useState<{ type: SearchItem['type']; id: string } | null>(null);
  const openListingEdit = (type: SearchItem['type'], id: string) => { setEditingListing({ type, id }); moveTo('listing-edit'); };

  // 掲載の登録。保存と同時に公開される（DBの番人が登録時に公開にする）。
  const [listingSubmit, setListingSubmit] = useState<{ state: 'idle' | 'saving' | 'done' | 'error'; message: string }>({ state: 'idle', message: '' });
  const listingSaving = useRef(false);
  const submitListingFromForm = async (item: SearchItem, contact?: ListingContactInput, formValues?: Record<string, string | string[]>) => {
    if (!auth.user) {
      setListingSubmit({ state: 'error', message: '掲載の登録にはログインが必要です。ログインしてから、もう一度お試しください。' });
      return;
    }
    if (contact && !contact.contactEmail.trim()) {
      setListingSubmit({ state: 'error', message: '掲載の確認にメールが必要です。メール欄を入力してください。公開はされません。' });
      return;
    }
    // 続けて押されても、保存は1回だけ（同じ掲載が2件できるのを防ぐ）。
    if (listingSaving.current) return;
    listingSaving.current = true;
    setListingSubmit({ state: 'saving', message: '' });
    const result = await submitListing(item, auth.user.id, contact, formValues).finally(() => { listingSaving.current = false; });
    if (result.error) {
      setListingSubmit({ state: 'error', message: `保存できませんでした：${result.error}` });
      return;
    }
    setListingSubmit({ state: 'done', message: item.name });
    // 掲載の種別だけを送る。名前・連絡先は送らない。
    trackEvent(GA_EVENTS.listingSubmit, { listing_type: item.type });
  };

  // 画面が変わったらアドレスバーも変える。共有したURLで同じ画面が開き、履歴の「戻る」もそのまま使える。
  useEffect(() => {
    if (!liffState.initialized) return;
    const params = new URLSearchParams(window.location.search);
    // 電車yogaは今日の実践と同じ画面なので、電車yogaで開いたときは train のURLにする。
    const key = page === 'today-practice' && todaySeated ? 'train' : PAGE_ENTRY_KEY[page];
    // 2026-12-19: パス型（/mudra）で書く。共有したときに、その画面の題名と
    // 説明文が出るようにするため。HTMLを書き出していない画面（カルテなど）で
    // パス型にすると再読み込みで404になるので、そこは ?entry= のままにする。
    const hasOwnHtml = !!key && PAGE_META[key]?.indexable === true;
    if (key && !hasOwnHtml) params.set('entry', key);
    else params.delete('entry');
    // section は、その画面にいる間だけ残す。
    if (entryTarget && ENTRY_PAGE_MAP[entryTarget] !== page) params.delete('section');
    const query = params.toString();
    const path = hasOwnHtml ? `/${key}` : '/';
    const next = path + (query ? `?${query}` : '');
    if (next !== window.location.pathname + window.location.search) {
      window.history.replaceState({ ...(window.history.state ?? {}), yogaPage: page }, '', next);
    }

    // 画面ごとの題名と説明文。これが無いと、検索結果ではどの画面も同じ1ページに見える。
    const meta = metaForEntry(key);
    document.title = meta.title;
    const setMeta = (selector: string, attr: 'content', value: string) => {
      const el = document.head.querySelector(selector);
      if (el) el.setAttribute(attr, value);
    };
    setMeta('meta[name="description"]', 'content', meta.description);
    setMeta('meta[property="og:title"]', 'content', meta.title);
    setMeta('meta[property="og:description"]', 'content', meta.description);
    setMeta('meta[name="twitter:title"]', 'content', meta.title);
    setMeta('meta[name="twitter:description"]', 'content', meta.description);
    const url = window.location.origin + next;
    setMeta('meta[property="og:url"]', 'content', url);
    let canonical = document.head.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', url);

    // 2026-12-25: 利用状況の計測。測定IDが無いときは何も起きない（外部送信ゼロ）。
    // 画面の題名は pageMeta の固定文なので、利用者名や先生名は入らない。
    initAnalytics();
    if (key || page === 'home') trackPageView(key ?? 'home', meta.title);
    else {
      const unlisted = page === 'results' ? 'result' : 'other';
      trackPageView(unlisted, UNLISTED_PAGES[unlisted]);
    }
  }, [page, todaySeated, liffState.initialized]);

  // 会員登録の完了。ログインが成り立った後に、できたばかりの会員なら1回だけ数える（メール・LINE・Google共通）。
  useEffect(() => { trackSignUp(auth.user); }, [auth.user, page]);

  useEffect(() => { if (page !== 'today-practice') setTodaySeated(false); }, [page]);

  // Bottom-nav AI先生: always open the conversation directly (the long introduction is under 「設定・記録」).
  const openAITeacherFromNav = () => moveToAITeacherChat();

  const moveToAITeacherChat = () => {
    setAiTeacherMinutes(undefined);
    setAiTeacherOpenChat(true);
    setAiTeacherChatRequest((n) => n + 1);
    moveTo('ai-teacher');
  };

  const openSuryaAccount = (target: SuryaAccountTarget) => {
    if (auth.user) {
      moveTo(target);
      return;
    }
    rememberSuryaAccountTarget(target);
    setSuryaAccountTarget(target);
    setAuthOpenSignal((v) => v + 1);
  };

  useEffect(() => {
    if (!suryaAccountTarget || !auth.user || !auth.consentVerified) return;
    if (new URLSearchParams(window.location.search).has('entry') && !entryNavigated) return;
    clearSuryaAccountTarget();
    setSuryaAccountTarget(null);
    moveTo(suryaAccountTarget);
  }, [suryaAccountTarget, auth.user, auth.consentVerified, entryTarget, entryNavigated]);

  // 2026-12-29: 検定の申込から来た人。ログインの窓を開き、済んだら（規約への同意も済んでから）申込へ戻す。
  useEffect(() => {
    if (!SALE.kentei || new URLSearchParams(window.location.search).get('login') !== 'kentei') return;
    window.history.replaceState(window.history.state, '', '/');
    setAuthOpenSignal((v) => v + 1);
  }, []);
  const authEvent = getLastAuthEvent();
  useEffect(() => {
    if (!SALE.kentei || !auth.user || !auth.consentVerified || !mayLeave(authEvent) || !kenteiWaiting()) return;
    forgetKentei();
    window.location.replace(toSale('kentei', { page: 'apply' }));
  }, [auth.user, auth.consentVerified, authEvent]);

  // 呼吸図鑑。これまでの行き先は旧教科書と同じページなので、新しい教科書を出すときに、サイト内の図鑑へ替える。
  const openBreathingZukan = () => {
    if (!SALE.textbook) { guardDictionary('https://yogaorg.jp/breathing/', '呼吸図鑑'); return; }
    setDictInitialQuery(null);
    moveTo('breathwork-dictionary');
  };

  const dictAccess = getDictionaryAccess(auth.user, auth.profile, auth.consentVerified);

  useEffect(() => {
    if (dictReturnTarget && auth.user && auth.consentVerified) {
      const target = dictReturnTarget;
      setDictReturnTarget(null);
      setDictGateMsg(null);
      moveTo(target);
    }
  }, [dictReturnTarget, auth.user, auth.consentVerified]);

  const guardDictionary = (url: string, label: string) => {
    if (dictAccess.requiresLogin) {
      setDictGateTitle(label);
      moveTo('dict-gate');
      return;
    }
    window.open(url, '_blank', 'noopener noreferrer');
  };

  const handleDiagnosisSubmit = (input: StudentDiagnosisInput) => {
    setDiagnosisInput(input);
    const result = buildResult(input, allItems);
    setDiagnosisResult(result);
    // 2026-12-25: 診断を最後まで終えた人を数える。回答の中身は送らない。
    trackEvent(GA_EVENTS.diagnosisComplete, { diagnosis_type: 'student' });

    const historyRecord: DiagnosisHistoryRecord = {
      id: `diagnosis-${Date.now()}`,
      createdAt: new Date().toISOString(),
      input,
      scores: buildWellnessScores(input),
      result,
    };

    setDiagnosisHistory((prev) => {
      const next = [historyRecord, ...prev].slice(0, 2);
      persistDiagnosisHistory(next);
      return next;
    });

    if (auth.user && auth.privacy?.save_diagnosis) void saveDiagnosisToAccount(input, auth.privacy);

    moveTo('results');
  };

  const handleAddTeacher = async (item: Extract<SearchItem, { type: 'teacher' }>) => {
    if (!auth.user) {
      const shouldLogin = window.confirm('My TeacherとしてmyYOGAカルテに保存するにはログインしてください\n\nログイン画面を開きますか？');
      if (shouldLogin) setAuthOpenSignal((v) => v + 1);
      return;
    }
    const result = await addTeacherRelationship(auth.user.id, item.id, 'regular');
    if (result.error) {
      window.alert(result.error.includes('duplicate') ? 'この先生はすでにMy Teacherに登録されています。' : '先生を登録できませんでした。');
      return;
    }
    setTeacherRelationshipRefresh((value) => value + 1);
    window.alert('My Teacherに登録しました。');
  };

  const applySearchPreset = (preset: SearchFilterPreset, type: FilterType = 'all') => {
    setSearchType(type);
    setSearchKeyword('');
    setSearchArea(preset.area);
    setSearchLevels(preset.levels);
    setSearchPurposes(preset.purposes);
    setSearchFeatures(preset.features);
    moveTo('search');
  };

  const openSearchWithType = (type: FilterType, useDiagnosisPreset = false) => {
    if (useDiagnosisPreset) {
      applySearchPreset(buildSearchPresetFromDiagnosis(diagnosisInput), type);
      return;
    }

    setSearchType(type);
    moveTo('search');
  };

  const clearSearchFilters = () => {
    setSearchKeyword('');
    setSearchArea('all');
    setSearchLevels([]);
    setSearchPurposes([]);
    setSearchFeatures([]);
  };

  const hasAdvancedSearchFilters = searchLevels.length > 0 || searchPurposes.length > 0 || searchFeatures.length > 0 || searchArea !== 'all' || searchKeyword.length > 0;

  const currentYear = new Date().getFullYear();

  const footerGroups: Array<{
    title: string;
    links: Array<{ label: string; action?: () => void; disabled?: boolean }>;
  }> = [
    {
      title: 'Service',
      links: [
        { label: 'AI診断', action: () => moveTo('diagnosis') },
        { label: 'ヨガを探す', action: () => openSearchWithType('all') },
        { label: 'AI先生', action: moveToAITeacherChat },
      ],
    },
    {
      title: '学び・検定',
      links: [
        { label: '学び・検定', action: () => moveTo('learn') },
        { label: 'プロYoga検定', action: () => moveTo('pro-yoga') },
        { label: 'ヨガの聖地と文化', action: () => moveTo('sacred-sites') },
      ],
    },
    {
      title: 'Others',
      links: [
        // 2026-12-22: 3つとも連盟サイトのトップに飛んでいた。行き先は連盟サイト（yogaorg.jp）で確かめたもの。
        { label: '連盟について（連盟サイト）', action: () => window.open(FEDERATION_ABOUT_URL, '_blank', 'noopener noreferrer') },
        { label: '連盟からのお知らせ（連盟サイト）', action: () => window.open(FEDERATION_NEWS_URL, '_blank', 'noopener noreferrer') },
        { label: 'お問い合わせ（連盟のフォーム）', action: () => window.open(FEDERATION_CONTACT_FORM_URL, '_blank', 'noopener noreferrer') },
      ],
    },
  ];

  return (
    <DirectoryDemoContext.Provider value={includeDemo}>
    <div className="app-root">
      {includeDemo && <div className="directory-demo-notice" role="note">DEMO：掲載先はサンプルを含みます。実在の掲載者へのご案内ではありません。</div>}
      <header className="topbar">
        <div className="topbar-brand-row">
          <button className="brandmark" onClick={() => moveTo('home')}>
            <span className="brandmark-main">Yoga AI</span>
            <span className="brandmark-sub">Yoga Organization of Japan</span>
          </button>
          <button
            type="button"
            className={`menu-toggle ${mobileMenuOpen ? 'is-open' : ''}`}
            aria-expanded={mobileMenuOpen}
            aria-label="メニューを開く"
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
        <div className="topbar-actions">
          {!auth.user && (
            <button className="primary-button header-main-button" onClick={() => moveTo('diagnosis')}>無料診断を始める</button>
          )}
          <div className="auth-area">
            {dictGateMsg && <span className="dict-gate-hint">{dictGateMsg}</span>}
            <AuthPanel onOpenMyPage={() => moveTo('my-page')} openSignal={authOpenSignal} onNavigateTerms={() => moveTo('terms')} onNavigatePrivacy={() => moveTo('privacy')} />
          </div>
          <nav className={`nav-row nav-secondary-menu ${mobileMenuOpen ? 'is-open' : ''}`}>
            {!auth.user && (
              <button className="nav-mobile-auth" onClick={() => { setMobileMenuOpen(false); setAuthOpenSignal((v) => v + 1); }}>ログイン / 無料会員登録</button>
            )}
            {auth.user && (
              <>
                {mobileMenuOpen && (() => {
                  const name = auth.profile?.display_name || (auth.user.email && !auth.user.email.includes('@lineauth.local') ? auth.user.email.split('@')[0] : null);
                  return name ? <span className="nav-mobile-user-name">{name} さん</span> : null;
                })()}
                <button className="nav-mobile-auth" onClick={() => { setMobileMenuOpen(false); auth.signOut(); }}>ログアウト</button>
              </>
            )}
            <button className="nav-mobile-home" onClick={() => moveTo('home')}>TOPへ戻る</button>
            <button onClick={() => moveTo('diagnosis')}>AI診断</button>
            <button onClick={() => openSearchWithType('all', page === 'results')}>ヨガを探す</button>
            <button onClick={moveToAITeacherChat}>AI先生</button>
            <button onClick={() => moveTo('my-page')}>myYOGAカルテ</button>
            <button onClick={() => moveTo('learn')}>学び・検定</button>
            <button onClick={() => moveTo('site-map')}>メニュー</button>
          </nav>
        </div>
      </header>

      {liffState.initialized && testMode === 'liff-status' && (
        <div style={{ padding: '8px 16px', fontSize: '12px', color: '#333', background: '#f0f4f8', borderBottom: '1px solid #cce' }}>
          <strong>LIFF Status:</strong>{' '}
          initialized={String(liffState.initialized)}{' | '}
          isInClient={String(liffState.isInClient)}{' | '}
          isLoggedIn={String(liffState.isLoggedIn)}{' | '}
          displayName={liffState.profile ? '取得済み' : '未取得'}
          {liffState.error ? ` | error=${liffState.error}` : ''}
        </div>
      )}

      {liffState.autoLoginStatus === 'loading' && (
        <div className="liff-auto-login-banner">
          <span className="liff-spinner" />
          <span>LINEで確認しています…</span>
        </div>
      )}

      {liffState.initialized && testMode === 'liff-auth' && (
        <div style={{ padding: '8px 16px', fontSize: '12px', color: '#333', background: '#f0f4f8', borderBottom: '1px solid #cce', lineHeight: 1.8 }}>
          <strong>LIFF Auto-Login Diagnostics:</strong>
          <div>liffInitialized={String(liffState.initialized)} | isInClient={String(liffState.isInClient)} | isLoggedIn={String(liffState.isLoggedIn)}</div>
          <div>hasIdToken={String(liffState.diagnostics.hasIdToken)}</div>
          <div>edgeCalled={String(liffState.diagnostics.edgeCalled)} | edgeStatus={String(liffState.diagnostics.edgeStatus)} | edgeOk={String(liffState.diagnostics.edgeOk)}</div>
          <div>lineVerify={String(liffState.diagnostics.lineVerify)} | identityResolved={String(liffState.diagnostics.identityResolved)}</div>
          <div>sessionCreated={String(liffState.diagnostics.sessionCreated)}</div>
          <div>setSessionResult={String(liffState.diagnostics.setSessionResult)} | getSessionAfterSet={String(liffState.diagnostics.getSessionAfterSet)}</div>
          <div>autoLoginStatus={liffState.autoLoginStatus} | autoLoginError={liffState.autoLoginError ?? '(none)'}</div>
          <div>authReady={String(auth.authReady)} | authLoading={String(auth.loading)} | hasUser={String(Boolean(auth.user))}</div>
          <div>authEvent={getLastAuthEvent() ?? '(none)'}</div>
        </div>
      )}

      <main className="main-shell">
        <Suspense fallback={<PageLoading />}>
        {page === 'home' && (
          <div className="page-shell top-renewal">
            {/* Home answers one question: 「今日、何をする？」. Someone who has a diagnosis starts from 「あなたの今日」;
                someone new gets one button, the free diagnosis. Everything else lives under 探す / AI先生 / カルテ / メニュー. */}
            {latestDiagnosis && todayFocus ? (
              <>
                <section className="panel top-today-home" data-testid="top-today-card">
                  <span className="top-today-kicker">{isBack ? 'おかえりなさい' : 'あなたの今日'}</span>
                  {isBack && <p className="top-today-why" data-testid="top-today-back">{awayDays}日ぶりです。短いものからで大丈夫です。</p>}
                  <h1 className="top-today-title">伸ばしどころは「{todayFocus.label}」。<br />今日は「{getCatalogEntry(todayAsana.id)?.nameJa ?? latestDiagnosis.result.recommendedYogaPose.title}」から。</h1>
                  {latestDiagnosis.result.recommendedYogaPose?.type !== 'asana' && latestDiagnosis.result.recommendedYogaPose?.title && (
                    <p className="top-today-why" data-testid="top-today-recommendation">
                      診断では「{latestDiagnosis.result.recommendedYogaPose.title}」をおすすめしました。今日の実践はアーサナから始めるので、ここでは伸ばしどころに合う「{getCatalogEntry(todayAsana.id)?.nameJa ?? 'アーサナ'}」を選んでいます。
                      {/* 2026-12-20: すすめた呼吸が今日の実践の中で選べることを、ここで伝える。 */}
                      {diagnosisBreathId && '始めるときに、呼吸をこちらに替えられます。'}
                    </p>
                  )}
                  {todayAsana.why !== 'focus' && (
                    <p className="top-today-why" data-testid="top-today-why">
                      {todayAsana.why === 'again' ? '前に「またやりたい」と答えたアーサナです。' : '前に「好みではない」と答えたアーサナを避けて選びました。'}
                    </p>
                  )}
                  <button type="button" className="primary-button top-today-start" onClick={openTodayPractice}>今日の実践を始める</button>
                  {/* 2026-12-19: 診断ですすめた実践に、ホームから直接戻れるようにする。
                      一連の流れ（アーサナ→呼吸→瞑想）はそのまま。短い時間だけ使いたい人の入口。
                      「ほかのことをする」から探し直さなくてよい。 */}
                  {(() => {
                    const rec = latestDiagnosis.result.recommendedYogaPose;
                    if (!rec?.title || rec.type === 'asana') return null;
                    const id = rec.resolution?.catalogId ?? rec.poseId;
                    if (!id) return null;
                    const label = formatNextStepTitle(rec.title).lead;
                    const start = () => {
                      if (rec.type === 'pranayama') { setBreathworkFitLogId(null); setBreathworkEntryId(id); moveTo('breathwork-practice'); return; }
                      setMeditationFitLogId(null); setMeditationEntryId(id); moveTo('meditation'); setMeditationScrollTick((v) => v + 1);
                    };
                    return (
                      <button type="button" className="secondary-button top-today-second" data-testid="top-today-diagnosis-practice" onClick={start}>
                        診断の「{label}」をする
                      </button>
                    );
                  })()}
                  <p className="top-today-meta">
                    前回の診断：{latestDiagnosis.result.typeName}（{new Date(latestDiagnosis.createdAt).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' })}）
                  </p>
                </section>
                <section className="panel top-train-home" data-testid="top-train-card">
                  <span className="top-today-kicker">🚃 電車yoga</span>
                  <h2 className="top-train-title">毎日の通勤で、座ったまま約10分</h2>
                  <p className="top-train-copy">アーサナができない電車の中でも続けられます。足指yoga → 完全呼吸 → クンバカ → 瞑想（数息観かマインドフルネス瞑想）。手の形（ムドラ）も添えられます。</p>
                  <button type="button" className="secondary-button top-train-start" onClick={openTrainYoga}>電車yogaを始める</button>
                </section>
                <section className="top-other-actions" aria-label="ほかのこと">
                  <h2 className="top-other-title">ほかのことをする</h2>
                  {[
                    { label: 'からだを動かす', items: [
                      { text: 'アーサナだけ', go: () => moveTo('practice-pick-asana') },
                      { text: '太陽礼拝', go: () => moveTo('surya-namaskar') },
                      { text: '足指yoga', go: () => moveTo('toe-yoga') },
                    ] },
                    { label: '呼吸する', items: [
                      { text: '呼吸だけ', go: () => moveTo('practice-pick-breath') },
                      { text: 'バンダ', go: () => moveTo('bandha') },
                    ] },
                    { label: '瞑想する', items: [
                      { text: '瞑想だけ', go: () => moveTo('meditation') },
                      { text: 'ムドラ', go: () => moveTo('mudra') },
                    ] },
                    { label: '学ぶ', items: [
                      { text: '学びを深める', go: () => moveTo('learn') },
                      { text: 'ヨガAIドリルに挑戦', go: () => moveTo('pro-drill') },
                    ] },
                    { label: 'そのほか', items: [
                      { text: 'AI先生と話す', go: moveToAITeacherChat },
                      { text: 'スポーツヨガ', go: () => { setSportsYogaId(null); moveTo('sports-yoga'); } },
                      { text: '発声ヨガ', go: () => { setSportsYogaId('singers'); moveTo('sports-yoga'); } },
                      { text: 'もう一度診断する', go: startDiagnosisRetake },
                    ] },
                  ].map((group) => (
                    <div key={group.label} className="top-other-group">
                      <h3 className="top-other-group-title">{group.label}</h3>
                      <div className="top-other-grid">
                        {group.items.map((item) => (
                          <button key={item.text} type="button" className="top-other-button" onClick={item.go}>{item.text}</button>
                        ))}
                      </div>
                    </div>
                  ))}
                </section>
              </>
            ) : (
              <>
                <section className="hero-panel top-hero top-hero-logged-out top-hero-brushed">
                  <div className="top-hero-content">
                    <div className="hero-copy-block top-hero-brushed-copy">
                      <span className="top-hero-lead">今日より、ちょっといい私へ</span>
                      <h1 className="top-hero-headline">自分に合うヨガは、<br className="top-hero-br" />続く！</h1>
                      <p className="hero-subcopy top-hero-subcopy">1〜2分の無料診断で、いまのあなたの伸ばしどころと、今日の練習が分かります。</p>
                    </div>
                    <div className="hero-actions wrap top-hero-actions">
                      <button className="primary-button hero-primary-cta top-hero-primary" onClick={() => moveTo('diagnosis')}>無料AI診断を始める</button>
                    </div>
                  </div>
                  <div className="top-hero-visual" aria-hidden="true">
                    <img className="top-hero-visual-img" src="/hero-1672.webp" srcSet="/hero-836.webp 836w, /hero-1672.webp 1672w" sizes="(max-width: 900px) 100vw, 1000px" width={1672} height={941} alt="" fetchPriority="high" />
                    <div className="top-hero-visual-overlay" />
                  </div>
                </section>
                <section className="panel top-first-learn">
                  <h2 className="top-other-title">診断で分かること</h2>
                  <ol className="top-first-list">
                    <li>からだ・こころ・呼吸の、いまの傾向</li>
                    <li>今日の練習（アーサナ → 呼吸 → 瞑想）</li>
                    <li>次の一歩（先生探し・学び）</li>
                  </ol>
                </section>
                <section className="panel top-train-home" data-testid="top-train-card-first">
                  <span className="top-today-kicker">🚃 電車yoga</span>
                  <h2 className="top-train-title">診断の前でも、今すぐできます</h2>
                  <p className="top-train-copy">通勤の電車で座ったまま約10分。足指yoga → 完全呼吸 → クンバカ → 瞑想（数息観かマインドフルネス瞑想）。</p>
                  <button type="button" className="secondary-button top-train-start" onClick={openTrainYoga}>電車yogaを始める</button>
                </section>
                {/* 2026-12-19: 青い下線のリンク2本が、上のパネルの横で安っぽく見えていた。
                    上と同じ作りの小さいカードにして、それぞれ何の入口かを一行で言う。 */}
                <div className="top-first-cards">
                  <button type="button" className="top-first-card" onClick={moveToAITeacherChat}>
                    <span className="top-first-card-kicker">🧘 AI先生</span>
                    <strong className="top-first-card-title">まず話してみる</strong>
                    <span className="top-first-card-copy">何をするか迷ったら、話しかけてください。診断の前でも使えます。</span>
                  </button>
                  <button type="button" className="top-first-card" onClick={() => moveTo('sports-yoga')}>
                    <span className="top-first-card-kicker">🏃 スポーツ・発声</span>
                    <strong className="top-first-card-title">スポーツヨガ・発声ヨガ</strong>
                    <span className="top-first-card-copy">競技や武道、歌う人に向けた組み立てを見る。</span>
                  </button>
                </div>
              </>
            )}
            {/* 登録の前と後で何が変わるかを、登録を勧める前に出す。中身はアプリの実際の動きに合わせてある。 */}
            {!auth.user && (
            <section className="panel top-guest-compare" data-testid="top-guest-compare">
              <h2 className="top-other-title">登録しなくても、ほとんど使えます</h2>
              <div className="top-guest-grid">
                <div>
                  <h3 className="top-guest-head">登録なしでできること</h3>
                  <ul>
                    <li>無料AI診断（結果はこの端末に残ります）</li>
                    <li>今日の実践、電車yoga、本番前・静かな場所の流れ</li>
                    <li>アーサナ・呼吸・瞑想・ムドラ・バンダ・足指yoga</li>
                    <li>先生・スクール・イベントを探す</li>
                    <li>AI先生と話す</li>
                  </ul>
                </div>
                <div>
                  <h3 className="top-guest-head">登録するとできること</h3>
                  <ul>
                    <li>実践の記録が残り、機種を変えても引き継げます</li>
                    <li>診断の結果がmyYOGAカルテに残ります</li>
                    <li>AI先生の「この実践について」の解説が読めます</li>
                    <li>通っている先生をカルテに登録できます</li>
                    <li>先生・スクール・イベント・クラブを無料で掲載できます</li>
                  </ul>
                </div>
              </div>
              <p className="top-guest-note">
                登録しない場合、記録はこの端末の中だけに残ります。アプリの履歴を消したり、別の端末で開いたりすると見られなくなります。
              </p>
              <button type="button" className="secondary-button" data-testid="top-guest-register" onClick={() => setAuthOpenSignal((v) => v + 1)}>ログイン / 無料会員登録</button>
            </section>
            )}
          </div>
        )}

        {/* 記録がある人には前回の結果を先に出す。設問は「もう一度診断する」から。 */}
        {page === 'diagnosis' && !diagnosisRetake && latestDiagnosis && (
          <ResultPage
            result={latestDiagnosis.result}
            scoreSummary={(() => {
              const reasons = explainScores(latestDiagnosis.input, buildWellnessScores, buildResultScoreSummary as never);
              return buildResultScoreSummary(latestDiagnosis.scores)
                .map((item) => ({ ...item, reasons: reasons[item.key], growHint: SCORE_GROW_HINTS[item.key] }));
            })()}
            onRestart={startDiagnosisRetake}
            onOpenSearch={() => openSearchWithType('all', true)}
            onBackHome={() => moveTo('home')}
            onOpenMyPage={() => moveTo('my-page')}
            onOpenProYoga={() => moveTo('pro-yoga')}
            onOpenAITeacher={(poseId) => { setAiTeacherInitialPoseId(poseId); moveTo('ai-teacher'); }}
            onOpenPoseGuide={(poseId) => {
              // 2026-12-19: AI先生へ戻さず、そのアーサナの開始画面へ直接入る。
              if (poseId) { setSingleAsanaId(poseId); moveTo('single-asana'); return; }
              setAiTeacherInitialPoseId(poseId); moveTo('ai-teacher');
            }}
            onOpenBreathworkGuide={(entryId) => { setBreathworkFitLogId(null); setBreathworkEntryId(entryId); moveTo('breathwork-practice'); }}
            onOpenMeditation={(entryId) => { setMeditationFitLogId(null); setMeditationEntryId(entryId); moveTo('meditation'); setMeditationScrollTick((v) => v + 1); }}
            onDetail={setDetailItem}
            answerReason={buildNextStepReason(latestDiagnosis.input)}
            intents={latestDiagnosis.input.intents}
            onOpenTeacherDiagnosis={() => moveTo('teacher-diagnosis')}
          />
        )}
        {/* 記録を読み終えるまで待つ。先に設問を出すと、記録がある人にも初回の画面が見える。 */}
        {page === 'diagnosis' && !diagnosisRetake && !latestDiagnosis && auth.user && !cloudHistoryLoaded && (
          <div className="page-shell"><p className="karte-note">記録を読み込んでいます…</p></div>
        )}
        {page === 'diagnosis' && (diagnosisRetake || (!latestDiagnosis && (!auth.user || cloudHistoryLoaded))) && (
          <DiagnosisForm initialValue={diagnosisInput} onSubmit={handleDiagnosisSubmit} onBackHome={() => moveTo('home')} onOpenTeacherDiagnosis={() => moveTo('teacher-diagnosis')} />
        )}

        {page === 'results' && diagnosisResult && (
          <ResultPage
            result={diagnosisResult}
            scoreSummary={(() => {
              const shownInput = diagnosisHistory[0]?.input ?? diagnosisInput;
              const reasons = explainScores(shownInput, buildWellnessScores, buildResultScoreSummary as never);
              return buildResultScoreSummary(diagnosisHistory[0]?.scores ?? buildWellnessScores(diagnosisInput))
                .map((item) => ({ ...item, reasons: reasons[item.key], growHint: SCORE_GROW_HINTS[item.key] }));
            })()}
            onRestart={startDiagnosisRetake}
            onOpenSearch={() => openSearchWithType('all', true)}
            onBackHome={() => moveTo('home')}
            onOpenMyPage={() => moveTo('my-page')}
            onOpenProYoga={() => moveTo('pro-yoga')}
            onOpenAITeacher={(poseId) => { setAiTeacherInitialPoseId(poseId); moveTo('ai-teacher'); }}
            onOpenPoseGuide={(poseId) => {
              // 2026-12-19: AI先生へ戻さず、そのアーサナの開始画面へ直接入る。
              if (poseId) { setSingleAsanaId(poseId); moveTo('single-asana'); return; }
              setAiTeacherInitialPoseId(poseId); moveTo('ai-teacher');
            }}
            onOpenBreathworkGuide={(entryId) => { setBreathworkFitLogId(null); setBreathworkEntryId(entryId); moveTo('breathwork-practice'); }}
            onOpenMeditation={(entryId) => { setMeditationFitLogId(null); setMeditationEntryId(entryId); moveTo('meditation'); setMeditationScrollTick((v) => v + 1); }}
            onDetail={setDetailItem}
            answerReason={buildNextStepReason(diagnosisHistory[0]?.input ?? diagnosisInput)}
            intents={(diagnosisHistory[0]?.input ?? diagnosisInput).intents}
            onOpenTeacherDiagnosis={() => moveTo('teacher-diagnosis')}
          />
        )}
        {/* 2026-12-19: ログインと「カルテに残す」の案内は、結果と次の一歩より下に置く。 */}
        {page === 'results' && diagnosisResult && !auth.user && isSupabaseConfigured && (
          <div className="page-shell">
            <DiagnosisLoginToSaveCard onLogin={startLoginToSave} />
          </div>
        )}
        {page === 'results' && diagnosisResult && auth.user && saveDecisionPending && (
          <div className="page-shell">
            <DiagnosisSavePrompt hasHealthAnswers={toStorableDiagnosisInput(diagnosisInput, true).containsHealthData} onDecide={decideDiagnosisSave} />
          </div>
        )}

        {page === 'my-page' && (
          <MyPage
            key={karteSection ?? 'karte'}
            initialSection={karteSection}
            history={diagnosisHistory}
            onRestart={startDiagnosisRetake}
            onDetail={setDetailItem}
            onBackHome={() => moveTo('home')}
            cloudDiagnosisSection={<><CloudDiagnosisSection onStartDiagnosis={startDiagnosisRetake} /><SavedRecordsManager onDeleted={forgetDeletedDiagnoses} /></>}
            cloudPracticeSection={<CloudPracticeSection onStartAITeacher={moveToAITeacherChat} />}
            teacherStandingSection={<TeacherStandingCard onStartTeacherDiagnosis={() => moveTo('teacher-diagnosis')} onOpenProYoga={() => moveTo('pro-yoga')} onRegisterListing={() => moveTo('listing-select')} />}
            teachingJourneySection={<MyTeachingJourney onStartTeacherDiagnosis={() => moveTo('teacher-diagnosis')} onOpenProYoga={() => moveTo('pro-yoga')} />}
            myTeacherSection={<MyTeacherSection refreshToken={teacherRelationshipRefresh} />}
            myListingsSection={<MyListingsSection profileId={auth.user?.id ?? null} onEdit={openListingEdit} onRegister={() => moveTo('listing-select')} />}
            onWithdraw={auth.user ? () => moveTo('withdraw') : undefined}
            aiTeacherMemorySection={<AITeacherMemorySection />}
            onOpenTodayPractice={openTodayPractice}
            onStartAsana={(id) => { setSingleAsanaId(id); moveTo('single-asana'); }}
          />
        )}

        {page === 'teacher-diagnosis' && (
          <TeacherDiagnosisPage
            onOpenListingSelect={() => moveTo('listing-select')}
            onOpenTeacherRegister={() => moveTo('teacher-register')}
            onOpenProYoga={() => moveTo('pro-yoga')}
            onBackHome={() => moveTo('home')}
          />
        )}

        {page === 'search' && (
          <div className="page-shell search-page-shell">
            <PageHeader eyebrow="ヨガを探す" title="先生・スクール・イベント・ヨガクラブを探す" subtitle={allItems.length === 0 ? "地域や目的から、先生・スクール・イベント・ヨガクラブを探せるページです。" : "Googleマップで候補を地図から見つけて、条件で絞り込めます。"} onBackHome={() => moveTo('home')} />
            {allItems.length === 0 && (
              <section className="panel search-empty-start" data-testid="search-empty-start">
                <h3>先生・スクール・イベントの掲載を準備中です</h3>
                <p>掲載が始まったら、ここで地域や目的から探せるようになります。それまでは、ここから始められます。</p>
                <div className="search-empty-actions">
                  <button type="button" className="primary-button" onClick={moveToAITeacherChat}>AI先生と今日のヨガを始める</button>
                  <button type="button" className="secondary-button" onClick={() => moveTo('sports-yoga')}>スポーツヨガ・発声ヨガ</button>
                  <button type="button" className="secondary-button" onClick={() => moveTo('learn')}>ヨガ図鑑・呼吸図鑑・検定</button>

                </div>
              </section>
            )}
            {/*
              2026-12-20: 掲載の入口は「準備中です」の枠の中にしか無く、掲載が1件
              公開された途端に枠ごと消えていた。載せたい先生が入口を見失うので、
              件数に関係なく、この位置に出す。
            */}
            <section className="panel search-listing-entry" data-testid="search-listing-entry">
              <strong>先生・スクールの方へ</strong>
              <p className="today-practice-note">ご自身の活動をこのページに掲載できます。登録するとすぐに公開されます。</p>
              <button type="button" className="secondary-button" onClick={() => moveTo('listing-select')}>掲載を登録する</button>
            </section>
            {allItems.length > 0 && (<>
            <section className="panel search-input-panel">
              <div className="search-row">
                <input value={searchKeyword} onChange={(e) => setSearchKeyword(e.target.value)} placeholder="名前・説明・タグで検索" />
                <select value={searchArea} onChange={(e) => setSearchArea(e.target.value)}>
                  <option value="all">全エリア</option>
                  {AREAS.filter((area) => area !== 'オンライン').map((area) => <option key={area} value={area}>{area}</option>)}
                </select>
              </div>
            </section>
            <MapView items={filteredItems} selectedType={searchType} onSelectItem={setDetailItem} />
            {/* 2026-12-19: プロYoga検定の先生から探す入口。取得は本人の申告なので、そう書く。 */}
            <section className="panel search-pro-entry" data-testid="search-pro-entry">
              <div className="search-pro-entry-main">
                <span className="card-badge gold card-badge-pro">Professional Yoga</span>
                <strong className="search-pro-entry-title">プロYogaの先生から探す</strong>
                <p className="search-pro-entry-copy">
                  プロフェッショナルYoga検定を取得した先生だけを表示します。取得状況は先生ご本人の申告です。
                  「連盟会員」の印は、全日本ヨガ連盟の会員であることを連盟が確認した印で、指導内容や資格を保証するものではありません。
                </p>
              </div>
              <button
                type="button"
                className="primary-button"
                onClick={() => { setSearchType('teacher'); setSearchFeatures(['プロYoga対応']); setSearchKeyword(''); }}
              >
                プロYogaの先生を見る
              </button>
            </section>
            <section className="panel search-type-panel">
              <div className="tab-row">
                {(['all', 'school', 'teacher', 'event', 'club'] as const).map((type) => (
                  <button key={type} className={searchType === type ? 'tab-button active' : 'tab-button'} onClick={() => { setSearchType(type); setSearchKeyword(''); }}>
                    {type === 'all' ? 'すべて' : type === 'school' ? 'スクール' : type === 'teacher' ? '先生' : type === 'event' ? 'イベント' : 'ヨガクラブ'}
                  </button>
                ))}
              </div>
            </section>
            <section className="panel search-filter-panel">
              <details className="search-filter-collapse" open>
                <summary className="search-filter-toggle">絞り込み（レベル・目的・特徴）</summary>
                <div className="search-filter-groups">
                  <section className="search-filter-group">
                    <div className="search-filter-heading">
                      <strong>レベル</strong>
                      <span>経験値に合わせて探す</span>
                    </div>
                    <div className="chip-grid compact">
                      {searchLevelOptions.map((level) => (
                        <button
                          key={level}
                          type="button"
                          className={searchLevels.includes(level) ? 'select-chip active search-filter-chip' : 'select-chip search-filter-chip'}
                          onClick={() => setSearchLevels((prev) => toggleFilterValue(prev, level))}
                        >
                          {level}
                        </button>
                      ))}
                    </div>
                  </section>

                  <section className="search-filter-group">
                    <div className="search-filter-heading">
                      <strong>目的</strong>
                      <span>気になるテーマで絞り込む</span>
                    </div>
                    <div className="chip-grid compact">
                      {searchPurposeOptions.map((purpose) => (
                        <button
                          key={purpose}
                          type="button"
                          className={searchPurposes.includes(purpose) ? 'select-chip active search-filter-chip' : 'select-chip search-filter-chip'}
                          onClick={() => setSearchPurposes((prev) => toggleFilterValue(prev, purpose))}
                        >
                          {purpose}
                        </button>
                      ))}
                    </div>
                  </section>

                  <section className="search-filter-group">
                    <div className="search-filter-heading">
                      <strong>特徴</strong>
                      <span>気になる対応や強みで選ぶ</span>
                    </div>
                    <div className="chip-grid compact">
                      {searchFeatureOptions.map((feature) => (
                        <button
                          key={feature}
                          type="button"
                          className={searchFeatures.includes(feature) ? 'select-chip active search-filter-chip' : 'select-chip search-filter-chip'}
                          onClick={() => setSearchFeatures((prev) => toggleFilterValue(prev, feature))}
                        >
                          {feature}
                        </button>
                      ))}
                    </div>
                  </section>
                </div>
              </details>
            </section>
            <div className="search-filter-meta">
              <p><strong>{filteredItems.length}件</strong> 見つかりました</p>
              {hasAdvancedSearchFilters && (
                <button type="button" className="ghost-button search-filter-reset" onClick={clearSearchFilters}>
                  絞り込みをクリア
                </button>
              )}
            </div>
            <CardList title="検索結果一覧" items={filteredItems} onDetail={setDetailItem} onAddTeacher={handleAddTeacher} emptyMessage="条件に合う候補が見つかりませんでした。フィルターを少し減らしてみてください。" />
            </>)}
          </div>
        )}

        {page === 'listing-select' && (
          <div className="page-shell">
            <section className="hero-panel compact-hero listing-select-hero">
              <div>
                <span className="eyebrow">For Organizers</span>
                <h1>掲載するカテゴリを選択してください</h1>
                <p>掲載する種類を選んでください。先生・スクール・イベント・ヨガクラブを、無料で掲載できます。</p>
              </div>
              <div className="hero-actions">
                <button className="secondary-button" onClick={() => moveTo('home')}>TOPへ戻る</button>
              </div>
            </section>
            <section className="panel listing-select-panel">
              <div className="listing-option-grid">
                <button className="listing-option-card" onClick={() => moveTo('teacher-register')}>
                  <strong>先生として登録</strong>
                  <span>プロフィールや得意分野、外国語対応を掲載する</span>
                </button>
                <button className="listing-option-card" onClick={() => moveTo('school-register')}>
                  <strong>スクールを登録</strong>
                  <span>スクールの強みや資格の学び方、国際対応を掲載する</span>
                </button>
                <button className="listing-option-card" onClick={() => moveTo('event-register')}>
                  <strong>イベントを登録</strong>
                  <span>体験会・説明会・ワークショップ情報を掲載する</span>
                </button>
                <button className="listing-option-card" onClick={() => moveTo('club-register')}>
                  <strong>ヨガクラブを登録</strong>
                  <span>継続コミュニティや交流会情報を掲載する</span>
                </button>
              </div>
            </section>
          </div>
        )}

        {page === 'teacher-register' && (
          <>
            {listingSubmit.state === 'done' ? (
              <ListingSubmitted name={listingSubmit.message} onBackHome={() => { setListingSubmit({ state: 'idle', message: '' }); moveTo('home'); }} />
            ) : (
              <>
                {listingSubmit.state === 'error' && <p className="page-shell form-error" role="alert">{listingSubmit.message}</p>}
                <RegisterForm listingType="teacher" title="先生登録ページ" subtitle="先生プロフィールを登録します。登録するとすぐに公開されます。サイトに出る内容は、公開する前に確認できます。" sections={teacherSections} errorMessage={listingSubmit.state === 'error' ? listingSubmit.message : null} submitLabel={listingSubmit.state === 'saving' ? '保存しています…' : undefined} onSubmit={(values) => { void submitListingFromForm(buildTeacherFromForm(values), contactFromForm(values), values); }} />
              </>
            )}
          </>
        )}
        {page === 'school-register' && (
          <>
            {listingSubmit.state === 'done' ? (
              <ListingSubmitted name={listingSubmit.message} onBackHome={() => { setListingSubmit({ state: 'idle', message: '' }); moveTo('home'); }} />
            ) : (
              <>
                {listingSubmit.state === 'error' && <p className="page-shell form-error" role="alert">{listingSubmit.message}</p>}
                <RegisterForm listingType="school" title="スクール登録ページ" subtitle="スクール情報を登録します。登録するとすぐに公開されます。サイトに出る内容は、公開する前に確認できます。" sections={schoolSections} errorMessage={listingSubmit.state === 'error' ? listingSubmit.message : null} submitLabel={listingSubmit.state === 'saving' ? '保存しています…' : undefined} onSubmit={(values) => { void submitListingFromForm(buildSchoolFromForm(values), contactFromForm(values), values); }} />
              </>
            )}
          </>
        )}
        {page === 'event-register' && (
          <>
            {listingSubmit.state === 'done' ? (
              <ListingSubmitted name={listingSubmit.message} onBackHome={() => { setListingSubmit({ state: 'idle', message: '' }); moveTo('home'); }} />
            ) : (
              <>
                {listingSubmit.state === 'error' && <p className="page-shell form-error" role="alert">{listingSubmit.message}</p>}
                <RegisterForm listingType="event" title="イベント登録ページ" subtitle="イベント情報を登録します。登録するとすぐに公開されます。" sections={eventSections} errorMessage={listingSubmit.state === 'error' ? listingSubmit.message : null} submitLabel={listingSubmit.state === 'saving' ? '保存しています…' : undefined} onSubmit={(values) => { void submitListingFromForm(buildEventFromForm(values), contactFromForm(values), values); }} />
              </>
            )}
          </>
        )}
        {page === 'club-register' && (
          <>
            {listingSubmit.state === 'done' ? (
              <ListingSubmitted name={listingSubmit.message} onBackHome={() => { setListingSubmit({ state: 'idle', message: '' }); moveTo('home'); }} />
            ) : (
              <>
                {listingSubmit.state === 'error' && <p className="page-shell form-error" role="alert">{listingSubmit.message}</p>}
                <RegisterForm listingType="club" title="ヨガクラブ登録ページ" subtitle="クラブ情報を登録します。登録するとすぐに公開されます。" sections={clubSections} errorMessage={listingSubmit.state === 'error' ? listingSubmit.message : null} submitLabel={listingSubmit.state === 'saving' ? '保存しています…' : undefined} onSubmit={(values) => { void submitListingFromForm(buildClubFromForm(values), contactFromForm(values), values); }} />
              </>
            )}
          </>
        )}
        {page === 'pro-yoga' && <ProYogaPage onStartDiagnosis={startDiagnosisRetake} onBackHome={() => moveTo('home')} onOpenDrill={() => moveTo('pro-drill')} />}
        {page === 'pro-drill' && <ProDrillPage onBackHome={() => moveTo('home')} />}
        {page === 'diagnosis-v2' && <DiagnosisV2Page onMoveToSearch={() => moveTo('search')} onSaved={() => moveTo('my-page')} onOpenBreathing={openBreathingZukan} onOpenProYoga={() => moveTo('pro-yoga')} />}
        {page === 'learn' && (
          <LearnHubPage
            onBackHome={() => moveTo('home')}
            onOpenProYoga={() => moveTo('pro-yoga')}
            onOpenDrill={() => moveTo('pro-drill')}
            onOpenBoxBreathing={() => moveTo('box-breathing')}
            onOpenBreathingMeditation={() => moveTo('breathing-meditation')}
            onOpenAITeacher={moveToAITeacherChat}
            onOpenSacredSites={() => moveTo('sacred-sites')}
            onOpenBreathworkKnowledge={(knowledgeQuery) => {
              setDictInitialQuery(knowledgeQuery);
              moveTo('breathwork-dictionary');
            }}
            onOpenYogaZukan={() => guardDictionary('https://yogaorg.jp/yoga_zukan/', 'ヨガ図鑑')}
            onOpenBreathingZukan={openBreathingZukan}
          />
        )}
        {page === 'breathwork-dictionary' && (
          dictAccess.requiresLogin ? (
            <DictionaryGate
              title="呼吸図鑑"
              onSignUp={() => { setDictReturnTarget('breathwork-dictionary'); setAuthOpenSignal((v) => v + 1); }}
              onBack={() => moveTo('home')}
            />
          ) : (
            <BreathworkDictionaryPage
              key={dictInitialQuery ?? ''}
              initialQuery={dictInitialQuery}
              onBackHome={() => moveTo('home')}
              onAskAITeacher={(knowledgeTitle, knowledgeId) => {
                setAiTeacherKnowledgeContext({ title: knowledgeTitle, knowledgeId });
                setAiTeacherInitialPoseId(null);
                moveTo('ai-teacher');
              }}
            />
          )
        )}
        {page === 'dict-gate' && (
          <DictionaryGate
            title={dictGateTitle}
            onSignUp={() => { setDictReturnTarget('learn'); setAuthOpenSignal((v) => v + 1); }}
            onBack={() => moveTo('learn')}
          />
        )}
        {page === 'sacred-sites' && (
          <SacredSitesPage
            onBackHome={() => moveTo('home')}
            onOpenPlace={(placeId) => moveTo(SACRED_PLACE_PAGE[placeId] ?? 'sacred-sites')}
          />
        )}
        {SACRED_ARTICLE_PAGES[page] && (
          <SacredArticlePage
            placeId={SACRED_ARTICLE_PAGES[page] as string}
            onBackToList={() => moveTo('sacred-sites')}
            onBackHome={() => moveTo('home')}
          />
        )}
        {page === 'ai-teacher' && (
          <MyAITeacherPage
            onBackHome={() => moveTo('home')}
            onOpenDiagnosis={() => moveTo('diagnosis')}
            onOpenMyPage={() => moveTo('my-page')}
            onOpenProYoga={() => moveTo('pro-yoga')}
            latestDiagnosis={latestDiagnosisForTeacher}
            initialMinutes={aiTeacherMinutes}
            initialPoseId={aiTeacherInitialPoseId}
            initialKnowledgeContext={aiTeacherKnowledgeContext}
            entryTarget={entryTarget}
            openChat={aiTeacherOpenChat}
            chatRequest={aiTeacherChatRequest}
            onOpenTodayPractice={openTodayPractice}
            onOpenTrainYoga={openTrainYoga}
            onOpenLogin={() => setAuthOpenSignal((v) => v + 1)}
          />
        )}
        {page === 'breathing-meditation' && (
          <div className="page-shell">
            <section className="hero-panel compact-hero">
              <div>
                <button className="ghost-button" onClick={() => moveTo('home')}>TOPへ戻る</button>
                <span className="eyebrow">5分ルーティン</span>
                <h2>呼吸3分 ＋ 短い瞑想2分</h2>
                <p>まずBox Breathingで呼吸を整え、そのまま静かに目を閉じて2分間瞑想します。</p>
              </div>
            </section>
            <section className="panel">
              <h3 style={{ marginBottom: 12 }}>呼吸法を選んで実践する</h3>
              <p style={{ marginBottom: 16 }}>呼吸ガイドを見るボタンから視覚ガイド付きで練習できます。</p>
              <div className="breathwork-select-grid">
                {getActiveBreathwork().map((bw) => (
                  <button
                    key={bw.id}
                    className="breathwork-select-card"
                    onClick={() => {
                      setBreathworkFitLogId(null); setBreathworkEntryId(bw.id);
                      moveTo('breathwork-practice');
                    }}
                  >
                    <strong>{bw.nameJa}</strong>
                    <span>{bw.instructions.intro[0]}</span>
                  </button>
                ))}
              </div>
            </section>
            <section className="panel">
              <h3 style={{ marginBottom: 12 }}>Step 1: 呼吸（3分）</h3>
              <p style={{ marginBottom: 16 }}>4秒吸う・4秒止める・4秒吐く・4秒止めるを繰り返します。</p>
              <BoxBreathingExperience />
            </section>
            <section className="panel">
              <h3 style={{ marginBottom: 12 }}>Step 2: 短い瞑想（2分）</h3>
              <p style={{ marginBottom: 16 }}>呼吸が整ったら、目を閉じて静かに2分間過ごします。</p>
              <div className="breathing-meditation-timer">
                <MeditationTimer seconds={120} />
              </div>
            </section>
          </div>
        )}
        {page === 'box-breathing' && (
          <div className="page-shell">
            <section className="hero-panel compact-hero">
              <div>
                <button className="ghost-button" onClick={() => moveTo('home')}>TOPへ戻る</button>
                <span className="eyebrow">Box Breathing</span>
                <h2>2分 Box Breathing</h2>
                <p>4秒吸う・4秒止める・4秒吐く・4秒止める。円アニメーションに合わせて呼吸を整えます。</p>
              </div>
            </section>
            <section className="panel">
              <BoxBreathingExperience />
            </section>
          </div>
        )}
        {page === 'today-practice' && (
          <TodayPracticePage
            key={todaySeated ? 'train' : 'today'}
            startSeated={todaySeated}
            startProgram={todayProgram}
            asanaId={todayAsana.id}
            focusLabel={todayFocus?.label}
            onBackHome={() => moveTo('home')}
            onTasteChange={setAsanaTaste}
            onOpenBandha={() => moveTo('bandha')}
            chosenBreathId={diagnosisBreathId}
          />
        )}

        {page === 'breathwork-practice' && breathworkEntryId && (
          <div className="page-shell">
            <section className="hero-panel compact-hero">
              <div>
                <button className="ghost-button" onClick={() => moveTo('home')}>TOPへ戻る</button>
                <span className="eyebrow">呼吸ガイド</span>
                <h2>呼吸の動きを見る</h2>
                <p>視覚ガイドに合わせて呼吸を整えます。無理のない範囲で続けましょう。</p>
              </div>
            </section>
            <section className="panel">
              <BreathworkExperience
                entryId={breathworkEntryId}
                onComplete={() => {
                  const bw = getBreathworkEntry(breathworkEntryId);
                  if (!bw) return;
                  // 2026-12-19: 先に保存する。押さずに離れても記録は残る。
                  // そのうえで「今日のはどうでしたか？」を出し、答えたときだけ書き足す。
                  void recordPractice(auth, { type: 'pranayama', name: bw.nameJa, durationMin: bw.defaultDurationMin })
                    .then(({ logId }) => setBreathworkFitLogId(logId));
                }}
              />
              <PracticeFitAsk logId={breathworkFitLogId} />
            </section>
          </div>
        )}
        {(page === 'practice-pick-asana' || page === 'practice-pick-breath') && (
          <PracticePickPage
            kind={page === 'practice-pick-asana' ? 'asana' : 'breath'}
            onPickAsana={(id) => { setSingleAsanaId(id); moveTo('single-asana'); }}
            onPickBreath={(id) => { setBreathworkFitLogId(null); setBreathworkEntryId(id); moveTo('breathwork-practice'); }}
            onBackHome={() => moveTo('home')}
            onOpenSurya={() => moveTo('surya-namaskar')}
            onOpenMudra={() => openMudraFor(page === 'practice-pick-breath' ? 'breath' : null)}
          />
        )}
        {page === 'toe-yoga' && (
          <ToeYogaPage onBackHome={() => moveTo('home')} onOpenTrainYoga={openTrainYoga} />
        )}
        {page === 'bandha' && (
          <BandhaPage onBackHome={() => moveTo('home')} onOpenTrainYoga={openTrainYoga} onOpenMudra={() => moveTo('mudra')} />
        )}
        {page === 'mudra' && (
          <MudraPage
            initialMudraId={entryTarget === 'mudra' ? entrySection : null}
            initialUse={mudraInitialUse}
            onStartProgram={openSituationProgram}
            onBackHome={() => moveTo('home')}
            onOpenBreathPick={() => moveTo('practice-pick-breath')}
            onOpenMeditation={() => moveTo('meditation')}
          />
        )}
        {page === 'single-asana' && singleAsanaId && (
          <SingleAsanaPractice key={singleAsanaId} asanaId={singleAsanaId} onPickAnother={() => moveTo('practice-pick-asana')} onBackHome={() => moveTo('home')} onTasteChange={setAsanaTaste} />
        )}
        {page === 'meditation' && (
          <div className="page-shell">
            <section className="hero-panel compact-hero">
              <div>
                <button className="ghost-button" onClick={() => moveTo('home')}>TOPへ戻る</button>
                <span className="eyebrow">瞑想</span>
                <h1>瞑想ガイド</h1>
                {/* 2026-12-19: 一律「5分間の瞑想」と出ていた。選んでいる実践に合わせる。 */}
                {(() => {
                  const selected = meditationEntryId ? getMeditationEntry(meditationEntryId) : null;
                  return selected
                    ? <p>{selected.nameJa}（{formatPracticeDuration(selected.durationSec)}）を音声ガイド付きで実践します。静かな環境でご利用ください。</p>
                    : <p>音声ガイド付きの瞑想です。下から選んでください。静かな環境でご利用ください。</p>;
                })()}
                <button type="button" className="secondary-button" data-testid="meditation-open-mudra" onClick={() => openMudraFor('meditation')}>瞑想のときに使うムドラを見る</button>
              </div>
            </section>
            {meditationEntryId && (() => {
              const entry = getMeditationEntry(meditationEntryId);
              if (!entry) return null;
              return (
                <section className="panel" id="meditation-practice">
                  <PracticeDoneWatcher
                    key={entry.id}
                    doneSelector=".meditation-complete-mark"
                    onDone={() => {
                      // 2026-12-19: 先に保存してから聞く。押さずに離れても記録は残る。
                      void recordPractice(auth, { type: 'dhyana', name: entry.nameJa, durationMin: Math.max(1, Math.round(entry.durationSec / 60)) })
                        .then(({ logId }) => setMeditationFitLogId(logId));
                    }}
                  >
                    <MeditationExperience entry={entry} />
                  </PracticeDoneWatcher>
                  <PracticeFitAsk logId={meditationFitLogId} />
                </section>
              );
            })()}
            <section className="panel" data-testid="meditation-list">
              <h3 className="meditation-list-title">{meditationEntryId ? 'ほかの瞑想を選ぶ' : '瞑想を選ぶ'}</h3>
              <div className="meditation-select-grid">
                {getActiveMeditations().map((m) => (
                  <div key={m.id} className="meditation-select-card">
                    <div className="meditation-select-card-header">
                      <strong className="meditation-select-card-title">{m.nameJa}</strong>
                      <span className="meditation-select-card-category">
                        {m.category === 'concentration' ? '集中瞑想' : m.category === 'mindfulness' ? 'マインドフルネス' : 'その他'}
                      </span>
                    </div>
                    <p className="meditation-select-card-desc">{m.description}</p>
                    {m.tradition && <span className="meditation-tradition">{m.tradition}</span>}
                    <div className="meditation-select-card-meta">
                      <span className="meditation-select-card-duration">目安：{Math.round(m.durationSec / 60)}分</span>
                      <button
                        className="meditation-select-card-btn"
                        onClick={() => {
                          setMeditationFitLogId(null); setMeditationEntryId(m.id);
                          setMeditationScrollTick((v) => v + 1);
                        }}
                      >
                        瞑想を始める
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
        {page === 'surya-namaskar' && (
          <div className="page-shell">
            <section className="hero-panel compact-hero">
              <div>
                <button className="ghost-button" onClick={() => moveTo('home')}>TOPへ戻る</button>
                <span className="eyebrow">経験者向け実践</span>
                <h2>インド政府AYUSH省 公認 太陽礼拝</h2>
                <p>12ステップを呼吸とともに流れるようにつなぐ代表的なヨガシークエンスです。</p>
              </div>
            </section>
            <SuryaMemberGate
              signedIn={!!auth.user}
              consentVerified={auth.consentVerified}
              accountAvailable={isSupabaseConfigured}
              onOpenAccount={() => openSuryaAccount('surya-namaskar')}
            >
            <SuryaIntroduction
              signedIn={!!auth.user}
              accountAvailable={isSupabaseConfigured}
              onOpenAccount={() => openSuryaAccount('surya-namaskar')}
              onOpenTeacher={() => openSuryaAccount('ai-teacher')}
              onOpenRecords={() => openSuryaAccount('my-page')}
            />
            <section className="panel">
              <div className="sequence-select-grid">
                {getActiveSequences().map((seq) => (
                  <div key={seq.id} className="sequence-select-card">
                    <div className="sequence-select-card-header">
                      <strong className="sequence-select-card-title">{seq.nameJa}</strong>
                      <span className="sequence-select-card-level">経験者向け</span>
                    </div>
                    <p className="sequence-select-card-desc">{seq.description}</p>
                    <div className="sequence-select-card-meta">
                      <span className="sequence-select-card-steps">12ステップ</span>
                      <span className="sequence-select-card-rounds">左右で1ラウンド</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
            <section className="panel" id="surya-practice">
              <h3 id="surya-practice-title" tabIndex={-1}>12ステップを練習する</h3>
              {/* 2026-12-19: このページから練習しても記録が一件も残っていなかった。
                  onComplete を渡していないので、どこにも保存されていない。
                  AI先生から入ったときだけ記録されていた。 */}
              <SuryaNamaskarExperience
                sequenceId="surya-namaskar-ayush"
                onComplete={(_rounds, durationSec) => {
                  const seq = getSequenceEntry('surya-namaskar-ayush');
                  void recordPractice(auth, {
                    type: 'sequence',
                    name: seq?.shortNameJa ?? '太陽礼拝',
                    durationMin: Math.max(1, Math.round(durationSec / 60)),
                  }).then(({ logId }) => setSuryaFitLogId(logId));
                }}
              />
              <PracticeFitAsk logId={suryaFitLogId} />
            </section>
            </SuryaMemberGate>
          </div>
        )}
        {page === 'sports-yoga' && (
          <SportsYogaPage
            key={sportsYogaId ?? 'none'}
            initialSportId={sportsYogaId}
            onBackHome={() => moveTo('home')}
            onOpenSurya={() => moveTo('surya-namaskar')}
            onOpenBreath={(id) => { setBreathworkFitLogId(null); setBreathworkEntryId(id); moveTo('breathwork-practice'); }}
            onOpenMeditation={(id) => { setMeditationFitLogId(null); setMeditationEntryId(id); moveTo('meditation'); setMeditationScrollTick((v) => v + 1); }}
            onOpenTeacher={() => moveToAITeacher()}
          />
        )}
        {page === 'site-map' && (
          <SiteMapPage
            onNavigate={(p) => moveTo(p as PageKey)}
            onOpenSearchWithType={(t) => openSearchWithType(t)}
            onOpenKarte={(section) => { setKarteSection(section ?? null); moveTo('my-page'); }}
            onOpenTrainYoga={openTrainYoga}
          />
        )}
        {page === 'terms' && (
          <StaticInfoPage
            eyebrow="Terms"
            title="利用規約"
            intro="本利用規約は、一般社団法人 全日本ヨガ連盟（以下「当会」といいます）が運営するYOGAI.net（以下「本サービス」といいます）の利用条件を定めるものです。本サービスをご利用いただく前に、本規約をよくお読みください。"
            sections={[
              {
                heading: '第1条（サービスの目的）',
                body: '本サービスは、ヨガの診断、学習、実践支援、指導者・スクール・イベント情報の提供等を目的とする情報提供サービスです。AIを活用した診断や提案、実践プログラムの提供、myYOGAカルテ等の保存機能を含みますが、これらは参考情報として提供されるものであり、医療上の診断、治療、処方その他の医療行為を目的とするものではありません。',
              },
              {
                heading: '第2条（アカウント）',
                body: '本サービスの一部の機能を利用するには、メールアドレス、Googleアカウント、またはLINEアカウントによる会員登録が必要です。会員は、登録情報について正確かつ最新の内容を維持する責任を負います。アカウントの管理不十分による損害について、当会は責任を負いません。',
              },
              {
                heading: '第2条の2（Yoga AI会員）',
                body: '「Yoga AI会員」とは、本規約およびプライバシーポリシーに同意し、YOGAI.netの会員登録を完了した者をいいます。Yoga AI会員は、一般社団法人 全日本ヨガ連盟が運営するデジタルサービス上の会員区分です。Yoga AI会員であることのみをもって、当連盟の他の会員区分、資格、議決権その他の権利が当然に付与されるものではありません。',
              },
              {
                heading: '第3条（AI機能について）',
                body: '本サービスはAI（人工知能）を利用して診断、提案、実践プログラム、チャット回答等を生成します。AIによる回答・提案・診断結果等には誤りが含まれる可能性があります。AI先生は、人間のヨガ指導者、医師その他の専門家を代替するものではありません。AIの回答に基づいてご自身の判断で行動された結果について、当会は責任を負いません。',
              },
              {
                heading: '第4条（健康・安全）',
                body: '本サービスは医療上の診断、治療、処方その他の医療行為を目的とするものではありません。痛み、強い違和感、めまい、息苦しさその他の異常を感じた場合は直ちに実践を中止してください。医師から運動制限を受けている場合、妊娠中・産後など特別な配慮が必要な場合は、事前に医師等の専門家にご相談ください。体調に不安がある場合は、無理をせず専門家へご相談ください。',
              },
              {
                heading: '第5条（myYOGAカルテ等の保存機能）',
                body: '本サービスでは、診断結果、実践履歴、AI先生の記憶等をクラウドに保存する機能を提供します。保存は利用者のプライバシー設定に基づき、利用者の同意を得た場合のみ行われます。保存された情報は、利用者本人が設定画面で管理できます。保存機能を利用するには会員登録およびログインが必要です。',
              },
              {
                heading: '第6条（先生、スクール、イベント等の情報）',
                body: '本サービスに掲載される先生、スクール、イベント、ヨガクラブ等の情報は、情報提供を目的とするものです。掲載情報の正確性について当会は保証しません。掲載情報を利用される際は、利用者ご自身の判断で確認してください。',
              },
              {
                heading: '第7条（禁止事項）',
                body: '本サービスの利用にあたり、以下の行為を禁止します。法令違反、他者の権利侵害、虚偽情報の登録、迷惑行為、不正アクセス、本サービスの運営妨害、その他当会が不適切と判断する行為。',
              },
              {
                heading: '第8条（知的財産権）',
                body: '本サービスに掲載されるコンテンツ（文章、画像、音声等）の知的財産権は、当会または正当な権利者に帰属します。利用者は、本サービスのコンテンツを複製、転載、配信等することはできません。利用者が入力した情報については、本サービスの提供目的の範囲内で当会が利用できるものとします。',
              },
              {
                heading: '第9条（サービスの変更・停止）',
                body: '当会は、本サービスの内容を変更、追加、停止する場合があります。これらにより利用者に生じた損害について、当会は責任を負いません。',
              },
              {
                heading: '第10条（免責）',
                body: '本サービスは情報提供サービスであり、利用者の自己判断のもとでご利用いただきます。本サービスの利用により生じた損害について、当会は責任を負いません。AIの回答、診断結果、実践プログラム等は参考情報であり、その正確性、有用性、安全性を保証するものではありません。',
              },
              {
                heading: '第11条（退会・アカウント削除）',
                body: '利用者は、myYOGAカルテの画面からいつでも退会できます。当会が、規約違反その他やむを得ない事由があると判断した場合には、当会から退会の手続を行うことがあります。\n退会すると、ログイン、診断履歴、実践記録、AI先生の記憶、掲載情報および掲載に登録された連絡先を削除します。削除した情報は元に戻せず、再度ご登録いただいた場合も復元できません。\n次の情報は、退会後も当会が保存します。\n・プロフェッショナルYoga検定の合格・認定の記録（当会が交付した記録であるため。資格の照会に応じられるよう、氏名とメールアドレスを含みます）\n・退会した事実の記録（氏名・メールアドレスは含みません）\n・「統計・サービス改善への利用」を許可されていた場合に限り、個人を特定できない形にした診断・実践の記録\nお支払いを伴うサービスをご利用いただいた場合、取引に関する記録は、法令に定める期間、退会後も保存します。',
              },
              {
                heading: '第12条（未成年者）',
                body: '未成年者が本サービスを利用する場合は、年齢、サービス内容、取り扱う情報に応じて、保護者等の同意を求める場合があります。保護者の同意が得られない場合は、本サービスの利用を制限する場合があります。',
              },
              {
                heading: '第13条（規約の変更）',
                body: '当会は、本規約を変更する場合があります。変更後の規約は、本サービスに掲載した時点から効力を生じるものとします。重要な変更については、本サービス上で通知します。',
              },
              {
                heading: '第14条（準拠法・管轄）',
                body: '本規約は、日本法に準拠します。本規約に関する紛争は、当会の本部所在地を管轄する裁判所を第一審の専属的合意管轄裁判所とします。',
              },
            ]}
          />
        )}
        {page === 'privacy' && (
          <StaticInfoPage
            eyebrow="Privacy"
            title="プライバシーポリシー"
            intro="一般社団法人 全日本ヨガ連盟（以下「当会」といいます）は、YOGAI.net（以下「本サービス」といいます）の利用者から取得する情報の取扱いについて、以下の通り定めます。"
            sections={[
              {
                heading: '1. 取得する情報',
                body: '本サービスでは、以下の情報を取得する場合があります。\n・メールアドレス等の認証情報\n・Google認証により取得する情報（Googleアカウントの識別子等）\n・LINE認証により取得する識別情報・表示名等\n・プロフィール情報（表示名、ロール、エリア、希望言語等）\n・AI診断の入力内容および結果\n・身体状態、痛み、けが、妊娠、既往症、運動制限等、利用者が入力する健康関連情報\n・ヨガ、呼吸法、瞑想等の実践履歴\n・AI先生の記憶として保存を許可した情報（好み、目標、懸念事項等）\n・LINE上でYoga AIとやり取りしたメッセージ内容（安全上問題のある内容を除く）\n・利用者の端末内ストレージ（localStorage）に保存する情報（実践記録、AI先生の設定、診断履歴等）',
              },
              {
                heading: '2. 利用目的',
                body: '取得した情報は、以下の目的で利用します。\n・本人認証・会員登録の管理\n・本サービスの提供（AI診断、AI先生による提案、myYOGAカルテ、実践履歴の保存・表示）\n・パーソナライズ（利用者の好みや傾向に合わせた提案）\n・問い合わせ対応\n・安全性の確保（安全性情報の検出、実践の制限、専門家への相談案内等）\n・サービスの改善・開発\n・不正利用の防止',
              },
              {
                heading: '3. 利用する外部サービス',
                body: '本サービスは、以下の外部サービスを利用しています。各サービスの利用に伴い、利用者の情報がこれらの事業者に提供される場合があります。詳細は各サービス提供者のプライバシーポリシー等をご確認ください。\n・Supabase（認証・データベース・サーバー機能の提供）\n・Google（Googleアカウントを利用した認証）\n・LINE（LINEアカウントを利用した認証、LINEボットによる対話）\n・OpenAI（AIによる回答生成）\n・Google Analytics（アクセス解析。第3項の2を参照）',
              },
              {
                heading: '3の2. アクセス解析（外部送信）について',
                body: '本サービスは、Google LLC（以下「Google」）が提供するGoogle Analyticsを利用して、サイトの利用状況を把握します。この機能は初期状態ではOFFです。画面下部の案内またはフッターの「アクセス解析の設定」で「協力する」を選ばれた場合に限り、情報を送信します。選ばれるまで、また「許可しない」を選ばれた場合は、Cookieを使わない計測も含めて送信しません。\n【送信される情報】閲覧の動き（画面を開いたこと、診断の開始と完了、会員登録、掲載の登録）、閲覧したページのアドレス、ページの題名、どこから来たか（広告・検索・SNS等のサイト名）、見ていたおおよその長さ、端末やブラウザの種類、画面の大きさ、言語、おおよその地域、およびブラウザを見分けるためにGoogle Analyticsが付ける番号（会員IDとは結びつけません）。これらはCookie等を通じてGoogleへ送信されます。\n【送信しない情報】氏名、メールアドレス、電話番号、住所、会員ID、健康に関する情報、AI診断の回答内容および結果、ご相談の内容、AI先生とのやり取り、myYOGAカルテの内容、認証に用いる情報、自由記述。当会が送信する項目と値をあらかじめ限定しています。送信するアドレスについても、当会が定めた項目と値以外を取り除いたうえで送信します。\n【当会の利用目的】広告やお知らせがどの程度届いているかを確かめること、および画面の使いやすさを改善すること。\n【Googleにおける利用目的】Googleは、受け取った情報を同社のサービス提供のために利用します。詳細は同社の定めをご確認ください。Googleによる情報の取り扱い：https://policies.google.com/technologies/partner-sites\n【選択と変更の方法】フッターの「アクセス解析の設定」から、いつでも協力の開始と停止を切り替えられます。停止すると、保存されている解析用のCookieも削除します。会員登録は不要で、協力されない場合でも本サービスのすべての機能をご利用いただけます。設定はご利用の端末のブラウザに保存されるため、別の端末やブラウザでは改めて設定してください。このほか、Googleが提供する「Google アナリティクス オプトアウト アドオン」（https://tools.google.com/dlpage/gaoptout）を導入する方法もあります。なお、ブラウザのCookieの設定は、ブラウザや設定内容によって効果が異なるため、確実な停止方法としてはご案内しておりません。\n【第5項の設定との違い】第5項の「統計・サービス改善への利用」は、本サービスの中に保存されたお客様ご自身の診断・実践の記録を、個人を特定できない形に加工して当会が用いるかどうかの設定です。本項のアクセス解析は、サイトの閲覧の動きをGoogleへ送るかどうかの設定です。保存済みの記録を当会が使うか（第5項）と、閲覧の動きを外部へ送るか（本項）という別々のことであり、一方をOFFにしても他方は変わりません。',
              },
              {
                heading: '4. 情報の保存・安全管理',
                body: '取得した情報は、Supabaseが提供するクラウドデータベースに保存されます。健康関連情報（痛み、けが、妊娠、既往症等）のクラウド保存は、利用者がプライバシー設定で明示的に許可した場合のみ行われます。利用者の端末内ストレージ（localStorage）には、サービスの利便性向上、実践記録、AI先生の設定等のため、一部の情報が保存される場合があります。当会は、取得した情報の安全管理のために合理的な措置を講じます。',
              },
              {
                heading: '5. 本人による設定変更',
                body: '利用者は、myYOGAカルテの設定画面で、以下を自身で管理できます。\n・AI診断のクラウド保存のON/OFF\n・実践履歴のクラウド保存のON/OFF\n・AI先生による好みと診断の利用のON/OFF\n・リアル先生との共有のON/OFF\n・身体状態等のセンシティブ情報のクラウド保存のON/OFF\nこのうち「AI診断のクラウド保存」「実践履歴のクラウド保存」「AI先生による好みと診断の利用」の3つは、新規に会員登録された方について初期状態でONです。これらは、利用者ご自身のカルテ（記録の表示・振り返り・提案）のために利用するもので、設定画面でいつでもOFFにできます。「統計・サービス改善への利用」は、2026年12月21日以降に新規登録された方について初期状態でONです。これは、個人を特定できない形に加工したうえで、Yoga AIの内容や使いやすさの改善に用いるものです。設定画面でいつでもOFFにできます。同日より前に登録された方は初期状態でOFFのままで、この変更によって変わりません。\n「リアル先生との共有」「身体状態等のセンシティブ情報のクラウド保存」「AIモデルの学習への利用」は、初期状態でOFFであり、利用者の明示的な操作によりONにした場合のみ該当する利用・保存が行われます。いずれもOFFにした場合、以降の新規保存は停止されます。既に会員登録済みの方の設定は、この変更によって変わりません。',
              },
              {
                heading: '6. 開示、訂正、削除等の問い合わせ',
                body: '利用者は、当会に対し、自己の個人情報の開示、訂正、削除等を求めることができます。開示、訂正、削除等をご希望の場合は、当会のお問い合わせ窓口までご連絡ください。ただし、本サービス内の一部のデータ（診断履歴、実践履歴、AI先生の記憶）については、利用者自身がアプリ内で個別に削除できる機能を提供しています。',
              },
              {
                heading: '7. LINEとの連携について',
                body: 'LINEアカウントを利用して本サービスに会員登録した場合、LINEの識別情報と本サービスの会員情報が紐付けられます。LINE上でYoga AIとメッセージをやり取りした場合、メッセージ内容はAI処理および安全性確認のために利用されます。LINE友だち追加のみで本サービスに会員登録していない場合、LINE上のメッセージはYOGAI.net会員とは紐付けられません。詳細はLINE社のプライバシーポリシー等をご確認ください。',
              },
              {
                heading: '8. AI利用について',
                body: '本サービスは、OpenAIのAPIを利用してAIによる回答・提案を生成します。利用者の入力内容は、回答生成のためにAI処理に利用されます。プライバシー設定で「AI先生に好みと診断を使わせる」をONにした場合に限り、最新のAI診断のタイプと伸ばしどころも回答生成に利用します（診断の回答内容や健康関連情報は利用しません）。AIの回答には誤りが含まれる可能性があり、医療上の診断や専門家の助言を代替するものではありません。',
              },
              {
                heading: '9. ポリシーの変更',
                body: '当会は、本プライバシーポリシーを変更する場合があります。変更後のポリシーは、本サービスに掲載した時点から効力を生じるものとします。重要な変更については、本サービス上で通知します。',
              },
              {
                heading: '10. お問い合わせ窓口',
                body: '本プライバシーポリシーに関するお問い合わせ、および第6項の開示・訂正・削除等のご希望は、全日本ヨガ連盟への一般お問い合わせフォームからご連絡ください。フォームは連盟公式サイトのもので、外部サービス（Googleフォーム）が別のタブで開きます。',
                link: { label: '全日本ヨガ連盟への一般お問い合わせ', href: FEDERATION_CONTACT_FORM_URL },
              },
            ]}
          />
        )}

        {page === 'bm5-admin' && (
          <BM5AdminPage onBackHome={() => moveTo('home')} />
        )}
        {page === 'admin' && (
          <AdminDashboardPage onBackHome={() => moveTo('home')} onOpenListingModeration={() => moveTo('listing-moderation')} />
        )}
        {page === 'listing-moderation' && (
          auth.profile?.is_admin || auth.profile?.is_super_admin
            ? <ListingModerationPage onBackHome={() => moveTo('home')} onEdit={openListingEdit} />
            : <div className="page-shell"><p>このページは管理者だけが開けます。</p></div>
        )}
        {page === 'withdraw' && (
          !auth.user
            ? <div className="page-shell"><p>退会の手続きにはログインが必要です。</p></div>
            : <WithdrawPage onCancel={() => moveTo('my-page')} onDone={() => { auth.signOut(); moveTo('home'); }} />
        )}
        {page === 'listing-edit' && (
          !auth.user ? <div className="page-shell"><p>掲載を直すにはログインが必要です。</p></div>
          : !editingListing ? <div className="page-shell"><p>直す掲載が選ばれていません。</p></div>
          : (() => {
            // 種類ごとに、登録のときと同じ欄と組み立てを渡す。
            const config = {
              teacher: { sections: teacherSections, build: buildTeacherFromForm },
              school: { sections: schoolSections, build: buildSchoolFromForm },
              event: { sections: eventSections, build: buildEventFromForm },
              club: { sections: clubSections, build: buildClubFromForm },
            }[editingListing.type];
            return (
              <ListingEditPage
                type={editingListing.type}
                id={editingListing.id}
                sections={config.sections}
                build={config.build}
                onDone={() => { setEditingListing(null); moveTo(auth.profile?.is_admin || auth.profile?.is_super_admin ? 'listing-moderation' : 'my-page'); }}
                onBack={() => { setEditingListing(null); moveTo(auth.profile?.is_admin || auth.profile?.is_super_admin ? 'listing-moderation' : 'my-page'); }}
              />
            );
          })()
        )}
        </Suspense>
      </main>

      <footer className="site-footer">
        <div className="site-footer-inner enhanced-footer-grid">
          <section className="footer-brand-block">
            <button type="button" className="footer-brandmark" onClick={() => moveTo('home')}>
              <span className="footer-brand-logo" aria-hidden="true">YJ</span>
              <span className="footer-brand-copy">
                <strong>Yoga Organization of Japan</strong>
                <small>ヨガの診断・実践・学びをつなぐ、全日本ヨガ連盟のプラットフォーム</small>
              </span>
            </button>
          </section>

          {footerGroups.map((group) => (
            <section key={group.title} className="footer-group">
              <h4>{group.title}</h4>
              <div className="footer-link-list">
                {group.links.map((link) => (
                  <button
                    key={link.label}
                    type="button"
                    className={link.disabled ? 'footer-link is-disabled' : 'footer-link'}
                    onClick={link.action}
                    disabled={link.disabled}
                  >
                    {link.label}
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
        <div className="site-footer-meta">
          <p>© {currentYear} Yoga Organization of Japan. All rights reserved.</p>
          <div className="footer-legal-links">
            <button type="button" className="footer-link" onClick={() => moveTo('terms')}>利用規約</button>
            <button type="button" className="footer-link" onClick={() => moveTo('privacy')}>プライバシーポリシー</button>
            {SALE.kentei && <a className="footer-link" href={toSale('kentei', { page: 'tokusho' })}>特定商取引法に基づく表示</a>}
            <AnalyticsSettings />
            {auth.profile?.is_admin && (
              <button type="button" className="footer-link" onClick={() => moveTo('admin')} style={{ fontSize: 11, opacity: 0.5 }}>管理</button>
            )}
            {auth.profile?.is_super_admin && (
              <button type="button" className="footer-link" onClick={() => moveTo('bm5-admin')} style={{ fontSize: 11, opacity: 0.5 }}>BM5</button>
            )}
          </div>
        </div>
      </footer>

      <AnalyticsConsentBar page={page} onDetail={() => moveTo('privacy')} />

      <nav className={`mobile-bottom-nav ${mobileNavOpen ? 'is-open' : ''}`} aria-label="モバイルナビ">
        <button onClick={() => moveTo('home')} className={page === 'home' ? 'mbn-active' : ''}><span className="mbn-icon">🏠</span><span className="mbn-label">ホーム</span></button>
        <button onClick={() => openSearchWithType('all')} className={page === 'search' ? 'mbn-active' : ''}><span className="mbn-icon">🔍</span><span className="mbn-label">探す</span></button>
        <button onClick={openAITeacherFromNav} className={`mbn-center ${page === 'ai-teacher' ? 'mbn-active' : ''}`}><span className="mbn-icon">🧘</span><span className="mbn-label">AI先生</span></button>
        <button onClick={() => moveTo('my-page')} className={page === 'my-page' ? 'mbn-active' : ''}><span className="mbn-icon">📋</span><span className="mbn-label">カルテ</span></button>
        <button onClick={() => setMobileNavOpen((v) => !v)}><span className="mbn-icon">☰</span><span className="mbn-label">メニュー</span></button>
      </nav>
      {mobileNavOpen && (
        <div className="mobile-menu-overlay" onClick={() => setMobileNavOpen(false)}>
          <div className="mobile-menu-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="mobile-menu-header">
              <strong>メニュー</strong>
              <button onClick={() => setMobileNavOpen(false)}>×</button>
            </div>
            <nav className="mobile-menu-list">
              {auth.user ? (
                <button onClick={() => { setMobileNavOpen(false); auth.signOut(); }}>ログアウト</button>
              ) : (
                <button onClick={() => { setMobileNavOpen(false); setAuthOpenSignal((v) => v + 1); }}>ログイン / 無料会員登録</button>
              )}
              <span className="mobile-menu-group">始める</span>
              <button onClick={() => moveTo('diagnosis')}>AI診断</button>
              <button onClick={() => moveTo('sports-yoga')}>スポーツヨガ・発声ヨガ</button>
              <button onClick={() => moveTo('box-breathing')}>Box Breathing（2分）</button>
              <button onClick={() => moveTo('breathing-meditation')}>呼吸＋瞑想（5分）</button>
              <span className="mobile-menu-group">学ぶ</span>
              <button onClick={() => moveTo('learn')}>学び・検定・図鑑</button>
              <button onClick={() => moveTo('pro-yoga')}>Pro Yoga</button>
              <button onClick={() => moveTo('sacred-sites')}>ヨガの聖地と文化</button>
              <span className="mobile-menu-group">教える人へ</span>
              <button onClick={() => moveTo('teacher-diagnosis')}>先生AI診断</button>
              <button onClick={() => moveTo('listing-select')}>先生・スクール・イベントを掲載する</button>
              <span className="mobile-menu-group">Yoga AIについて</span>
              <button onClick={() => moveTo('site-map')}>Yoga AIでできること</button>
              <button onClick={() => moveTo('terms')}>利用規約</button>
              <button onClick={() => moveTo('privacy')}>プライバシーポリシー</button>
            </nav>
          </div>
        </div>
      )}

      {detailItem && (includeDemo || !isDemoDirectoryItem(detailItem)) && (
        <aside className="detail-drawer">
          <div className="detail-back-row">
            <button className="detail-back-button" onClick={() => setDetailItem(null)}>← 地図へ戻る</button>
            <button className="close-button" onClick={() => setDetailItem(null)} aria-label="閉じる">×</button>
          </div>
          <div className="detail-header">
            <div>
              <span className={`type-pill ${detailItem.type}`}>{detailItem.type === 'school' ? 'スクール' : detailItem.type === 'teacher' ? '先生' : detailItem.type === 'event' ? 'イベント' : 'ヨガクラブ'}</span>
              {detailItem.type === 'event' && isPastEventItem(detailItem) && <span className="badge-ended-event" style={{ marginLeft: 8 }}>終了</span>}
              {isDemoDirectoryItem(detailItem) && <span className="directory-demo-badge">DEMO / サンプル</span>}
              <h3>{detailItem.name}</h3>
            </div>
          </div>
          <p>{detailItem.description}</p>
          {/* 2026-12-19: 公開する連絡の入口。無い掲載には出さない。rel で外部サイトを切り離す。 */}
          {(() => {
            const links = detailItem.type === 'teacher' || detailItem.type === 'school' || detailItem.type === 'club'
              ? [
                  { label: '予約・問い合わせ', url: detailItem.bookingUrl },
                  { label: 'Webサイト', url: detailItem.websiteUrl },
                  { label: 'SNS', url: detailItem.snsUrl },
                ].filter((l): l is { label: string; url: string } => !!l.url)
              : [];
            // 2026-12-23: 連絡の入口が1つも無い掲載は、見た人が次に何をすればよいか分からない。
            //   既にある掲載は消さないし非公開にもしない。足りないことを画面で伝えるだけにする。
            const hasApply = detailItem.type === 'event' && !!detailItem.applyUrl;
            if (links.length === 0) {
              return hasApply ? null : (
                <p className="detail-no-contact" data-testid="detail-no-contact">
                  連絡先は未登録です。連盟までお問い合わせください。
                </p>
              );
            }
            return (
              <div className="detail-links" data-testid="detail-links">
                {links.map((l) => (
                  <a key={l.label} className="secondary-button" href={l.url} target="_blank" rel="noopener noreferrer nofollow">{l.label}</a>
                ))}
              </div>
            );
          })()}
          <div className="detail-grid">
            <div><strong>地域</strong><span>{detailItem.area}</span></div>
            {/* 2026-12-23: 連絡してよいのか分かるように。イベントは開催日で決まるので出さない。 */}
            {detailItem.type !== 'event' && (
              <div><strong>受付状況</strong><span>{detailItem.acceptingStatus ?? '要相談'}</span></div>
            )}
            {detailItem.type === 'school' && detailItem.address && <div><strong>所在地</strong><span>{detailItem.address}</span></div>}
            <div><strong>対応言語</strong><span>{detailItem.languages.length > 0 ? detailItem.languages.join(' / ') : '未登録'}</span></div>
            <div><strong>タグ</strong><span>{(() => { const tags = getItemTags(detailItem).slice(0, 8); return tags.length > 0 ? tags.join(' / ') : '未登録'; })()}</span></div>
            {detailItem.type === 'event' && (
              <>
                {/*
                  2026-12-23: ここは開催時刻・会場・料金・申込先の4つを
                  「詳細情報は掲載準備中」という固定の文字で出していた。入力された値を
                  読んでいなかったので、主催者が全部入れても画面には出ず、誰も申し込めなかった。
                  入力値を読む。無いときだけ「未登録」と出す。
                */}
                <div><strong>開催日</strong><span>{detailItem.date || '未登録'}</span></div>
                <div><strong>主催者</strong><span>{detailItem.organizer || detailItem.organizerType || '未登録'}</span></div>
                <div><strong>開催時刻</strong><span>{formatEventTime(detailItem)}</span></div>
                <div><strong>会場</strong><span>{detailItem.place || '未登録'}</span></div>
                <div><strong>参加費</strong><span>{detailItem.price || '未登録'}</span></div>
                <div><strong>定員</strong><span>{detailItem.capacity ? `${detailItem.capacity}名` : '未登録'}</span></div>
                {detailItem.speakers && <div><strong>登壇講師</strong><span>{detailItem.speakers}</span></div>}
                <div>
                  <strong>申込先</strong>
                  <span>
                    {detailItem.applyUrl
                      ? <a href={detailItem.applyUrl} target="_blank" rel="noopener noreferrer nofollow">申込ページを開く</a>
                      : '未登録'}
                  </span>
                </div>
              </>
            )}
            {detailItem.type === 'teacher' && (
              <>
                <div><strong>対象レベル</strong><span>{detailItem.targetLevels.length > 0 ? detailItem.targetLevels.join(' / ') : '未登録'}</span></div>
                <div><strong>得意分野</strong><span>{detailItem.specialties.length > 0 ? detailItem.specialties.join(' / ') : '未登録'}</span></div>
                <div><strong>指導形式</strong><span>{detailItem.formats.length > 0 ? detailItem.formats.join(' / ') : '未登録'}</span></div>
                <div><strong>資格</strong><span>{detailItem.certifications.length > 0 ? detailItem.certifications.join(' / ') : '未登録'}</span></div>
                <div><strong>外国人対応</strong><span>{detailItem.foreignSupportStatus}</span></div>
              </>
            )}
            {detailItem.type === 'school' && (
              <>
                <div><strong>スクール種別</strong><span>{detailItem.schoolTypes.length > 0 ? detailItem.schoolTypes.join(' / ') : '未登録'}</span></div>
                <div><strong>プログラム</strong><span>{detailItem.programs.length > 0 ? detailItem.programs.join(' / ') : '未登録'}</span></div>
                <div><strong>強み</strong><span>{detailItem.strengths.length > 0 ? detailItem.strengths.join(' / ') : '未登録'}</span></div>
                <div><strong>外国人受け入れ</strong><span>{detailItem.foreignSupportStatus}</span></div>
              </>
            )}
            {detailItem.type === 'club' && (
              <>
                <div><strong>クラブ種別</strong><span>{detailItem.clubTypes.length > 0 ? detailItem.clubTypes.join(' / ') : '未登録'}</span></div>
                <div><strong>活動内容</strong><span>{detailItem.activities.length > 0 ? detailItem.activities.join(' / ') : '未登録'}</span></div>
                <div><strong>外国人参加</strong><span>{detailItem.foreignParticipantStatus}</span></div>
              </>
            )}
          </div>
          <div className="detail-actions">
            <button className="secondary-button" onClick={() => setDetailItem(null)}>地図へ戻る</button>
          </div>
        </aside>
      )}

      {auth.user && !auth.consentVerified && (
        <ConsentGate
          onAgree={() => { moveTo('home'); }}
          onNavigateTerms={() => moveTo('terms')}
          onNavigatePrivacy={() => moveTo('privacy')}
          onLogout={() => { forgetKentei(); auth.signOut(); moveTo('home'); }}
        />
      )}
    </div>
    </DirectoryDemoContext.Provider>
  );
}

import {
  CRITICAL_TOPICS,
  type Attempt, type Credential, type CriticalTopic, type Entitlement, type Env, type Policy, type Qualification, type Question, type Review, type Store, type Track,
} from '../../supabase/functions/_shared/certification';

/*
  見本のサーバー。画面の流れを見るためのもので、記録はこの画面を閉じると消える。
  問題は足し算だけの架空のもの。呼吸検定・呼吸マネージャーの本物の問題は、ここにも、このリポジトリにも置かない。
  本番では画面の中で採点しない。採点はサーバーで行う。

  数字（問題数・時間・合格点）は、2026-12-26 の設計用の仮設定。正式な決定ではない。
*/

const page = (id: string, label: string) => ({ label: `図版${id} ${label}`, href: `?entry=textbook#${id}` });
const STUDY: Qualification['study'] = {
  呼吸の仕組み: [page('1-6', 'いまの呼吸を観察しよう'), page('3-9', '呼吸の動きに気づく')],
  '細胞・酸素': [page('4-1', '吸った酸素は、どこへ行く？'), page('5-7', '毎日のくらしと、細胞のエネルギー')],
  自律神経と脳: [page('7-1', '呼吸は、脳が調整している')],
  '睡眠・生活': [page('8-2', '睡眠とは何か')],
  '本番・発声': [],
  ヨガと呼吸: [page('17-1', '呼吸を意識的に整えるヨガの実践'), page('17-3', '3つの呼吸法')],
  '伝え方・倫理': [],
  安全: [page('4-9', 'SpO₂の数字と、つきあう'), page('6-13', 'ボックス呼吸')],
};
const FEDERATION = '全日本ヨガ連盟（見本）';

export const DEMO_QUALIFICATIONS: Record<Track, Qualification> = {
  kentei: { track: 'kentei', name: '呼吸検定', prefix: 'BK', certifier: FEDERATION, examiner: FEDERATION, requires: [], study: STUDY },
  manager: { track: 'manager', name: '呼吸マネージャー', prefix: 'BM', certifier: FEDERATION, examiner: FEDERATION, requires: ['kentei'], study: STUDY },
};

export const DEMO_POLICIES: Record<Track, Policy> = {
  kentei: {
    track: 'kentei', version: 'demo-1', status: 'approved', minutes: 45,
    blueprint: { 呼吸の仕組み: 9, '細胞・酸素': 7, 自律神経と脳: 7, '睡眠・生活': 6, '本番・発声': 5, ヨガと呼吸: 6, 安全: 10 },
    passRate: 0.8, safety: { field: '安全', min: 8 }, criticalCount: 3, criticalAlways: 'emergency', needsReview: false, validMonths: 0, retakeAfterHours: 24,
  },
  manager: {
    track: 'manager', version: 'demo-1', status: 'approved', minutes: 60,
    blueprint: { 呼吸の仕組み: 8, '細胞・酸素': 7, 自律神経と脳: 8, '睡眠・生活': 6, '本番・発声': 4, ヨガと呼吸: 6, '伝え方・倫理': 6, 安全: 15 },
    passRate: 0.85, safety: { field: '安全', min: 13 }, criticalCount: 5, criticalAlways: 'emergency', needsReview: true, validMonths: 0, retakeAfterHours: 24,
  },
};

const TOPICS = Object.keys(CRITICAL_TOPICS) as CriticalTopic[];
/** 分野ごとに、1回の出題数の3倍を用意する。前に出た問題を出さずに、3回受けられる数。 */
export const DEMO_QUESTIONS: Question[] = Object.values(DEMO_POLICIES).flatMap((policy, t) =>
  Object.entries(policy.blueprint).flatMap(([field, count], f) => Array.from({ length: count * 3 }, (_, n): Question => {
    const a = 2 + n + t;
    const b = 3 + f * 2;
    const critical = field === policy.safety.field && n < TOPICS.length * 3 ? TOPICS[n % TOPICS.length] : null;
    return { id: `demo-${policy.track}-${f}-${n}`, version: 1, track: policy.track, field, text: `見本の問題：${a} ＋ ${b} は、いくつですか。`, choices: [a + b, a + b + 1, a + b - 1, a + b + 10].map(String), answer: 0, critical, approved: true };
  })),
);

export interface DemoStore extends Store {
  reviews: Map<string, Review>; credentials: Map<string, Credential>; rights: Map<string, Entitlement>;
  /** 制度の版。同じ資格の古い版も残す。 */
  policies: Policy[];
  bank: Question[];
}

export function demoStore(policies: Policy[] = Object.values(DEMO_POLICIES), questions: Question[] = DEMO_QUESTIONS, qualifications = DEMO_QUALIFICATIONS): DemoStore {
  const attempts = new Map<string, Attempt>();
  const credentials = new Map<string, Credential>();
  const reviews = new Map<string, Review>();
  const rights = new Map<string, Entitlement>();
  const freed = new Set<string>();
  const books = structuredClone(policies);
  const bank = structuredClone(questions);
  const copy = <T,>(v: T | undefined): T | null => (v === undefined ? null : structuredClone(v));
  return {
    reviews, credentials, rights, policies: books, bank,
    qualification: async (t) => copy(qualifications[t]),
    policy: async (t, version) => copy(books.filter((p) => p.track === t && (version === undefined || p.version === version)).slice(-1)[0]),
    entitlements: async (c, t) => structuredClone([...rights.values()].filter((r) => r.candidateId === c && r.track === t)),
    questions: async (t) => structuredClone(bank.filter((q) => q.track === t)),
    question: async (id, version) => copy(bank.find((q) => q.id === id && q.version === version)),
    attempts: async (c, t) => structuredClone([...attempts.values()].filter((a) => a.candidateId === c && a.track === t)),
    attempt: async (id) => copy(attempts.get(id)),
    attemptsWithQuestion: async (id, version) => structuredClone([...attempts.values()].filter((a) => a.items.some((i) => i.questionId === id && i.version === version))),
    freeQuestion: async (id, version) => new Set(freed.add(`${id}@${version}`)),
    freedQuestions: async () => new Set(freed),
    saveAttempt: async (a, expected) => {
      const now = attempts.get(a.id);
      if (expected === null ? now !== undefined || [...attempts.values()].some((x) => x.candidateId === a.candidateId && x.track === a.track && x.submittedAt === null) : now?.revision !== expected) return false;
      attempts.set(a.id, structuredClone(a));
      return true;
    },
    review: async (id) => copy(reviews.get(id)),
    credentialByAttempt: async (id) => copy([...credentials.values()].find((c) => c.attemptId === id)),
    credentialByNumber: async (n) => copy(credentials.get(n)),
    saveCredential: async (c) => { credentials.set(c.number, structuredClone(c)); },
  };
}

export function demoEnv(store: DemoStore): Env {
  const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
  return { store, now: () => Date.now(), random, newId: () => crypto.randomUUID() };
}

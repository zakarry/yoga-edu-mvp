import type { Attempt, Credential, Entitlement, Env, Policy, Question, Review, Store, Track } from '../../supabase/functions/_shared/certification';

/*
  見本のサーバー。画面の流れを見るためのもので、記録はこの画面を閉じると消える。
  問題は足し算だけの架空のもの。呼吸検定・呼吸マネージャーの本物の問題は、ここにも、このリポジトリにも置かない。
  本番では画面の中で採点しない。採点はサーバーで行う。
*/

const FIELDS = ['分野A', '分野B', '安全'];

export const DEMO_POLICIES: Record<Track, Policy> = {
  kentei: { track: 'kentei', version: 'demo-1', status: 'approved', minutes: 5, blueprint: { 分野A: 3, 分野B: 2, 安全: 3 }, passRate: 0.7, safety: { field: '安全', min: 2 }, criticalCount: 1, needsReview: false, validMonths: 0, retakeAfterDays: 0 },
  manager: { track: 'manager', version: 'demo-1', status: 'approved', minutes: 5, blueprint: { 分野A: 3, 分野B: 2, 安全: 3 }, passRate: 0.7, safety: { field: '安全', min: 2 }, criticalCount: 1, needsReview: true, validMonths: 24, retakeAfterDays: 0 },
};

export const DEMO_QUESTIONS: Question[] = (['kentei', 'manager'] as const).flatMap((track, t) =>
  FIELDS.flatMap((field, f) => Array.from({ length: 8 }, (_, n) => {
    const a = 2 + n + t;
    const b = 3 + f * 2;
    return { id: `demo-${track}-${f}-${n}`, version: 1, track, field, text: `見本の問題：${a} ＋ ${b} は、いくつですか。`, choices: [a + b, a + b + 1, a + b - 1, a + b + 10].map(String), answer: 0, critical: field === '安全' && n < 3, approved: true };
  })),
);

export interface DemoStore extends Store { reviews: Map<string, Review>; credentials: Map<string, Credential>; entitlements: Map<string, Entitlement> }

export function demoStore(policies: Record<Track, Policy> = DEMO_POLICIES, questions: Question[] = DEMO_QUESTIONS): DemoStore {
  const attempts = new Map<string, Attempt>();
  const credentials = new Map<string, Credential>();
  const reviews = new Map<string, Review>();
  const entitlements = new Map<string, Entitlement>();
  const copy = <T,>(v: T | undefined): T | null => (v === undefined ? null : structuredClone(v));
  return {
    reviews, credentials, entitlements,
    entitlement: async (c, t) => copy(entitlements.get(`${c}/${t}`)),
    policy: async (t) => copy(policies[t]),
    questions: async (t) => structuredClone(questions.filter((q) => q.track === t)),
    question: async (id, version) => copy(questions.find((q) => q.id === id && q.version === version)),
    attempts: async (c, t) => structuredClone([...attempts.values()].filter((a) => a.candidateId === c && a.track === t)),
    attempt: async (id) => copy(attempts.get(id)),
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

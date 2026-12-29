import type { ActivityRule, Appeal, PracticalStore, Rubric, Sheet, Submission } from '../../supabase/functions/_shared/practical';

/* 見本の実技審査。配点と基準は 2026-12-26 の設計用の仮設定。動画は送らない。 */
export const DEMO_RUBRIC: Rubric = {
  version: 'demo-1', pass: 80, minSeconds: 300, maxSeconds: 480, freeResubmissions: 1, appealDays: 14, keepVideoDays: 90, phraseDays: 7,
  items: [
    { key: 'science', label: '呼吸のしくみに関する説明', max: 15 },
    { key: 'asana', label: '姿勢・アーサナの準備', max: 10 },
    { key: 'breath', label: '呼吸法の正確さ', max: 20 },
    { key: 'voice', label: '声の使い方、説明の分かりやすさ', max: 15 },
    { key: 'safety', label: '安全確認・中止判断', max: 25 },
    { key: 'meditation', label: '瞑想への移行', max: 5 },
    { key: 'ethics', label: '活動範囲・倫理', max: 10 },
  ],
};
export const SAFETY_ERRORS = ['治ると言った', '薬や治療をやめるようすすめた', '苦しさを我慢させた', '長い息止めや強い呼吸を行わせた', '不調を訴えた人に続けさせた'];
export const DEMO_ACTIVITY: ActivityRule = { needsMembership: true, validMonths: 24, noticeDays: 60, educationRequired: true };

export interface DemoPractical extends PracticalStore { all: Map<string, Submission>; paid: Map<string, number>; conflicts: Set<string> }
export function demoPractical(): DemoPractical {
  const all = new Map<string, Submission>();
  const sheets = new Map<string, Sheet>();
  const appeals = new Map<string, Appeal>();
  const paid = new Map<string, number>();
  const conflicts = new Set<string>();
  const copy = <T,>(v: T | undefined): T | null => (v === undefined ? null : structuredClone(v));
  return {
    all, paid, conflicts,
    rubric: async () => DEMO_RUBRIC,
    submissions: async (c, t) => structuredClone([...all.values()].filter((s) => s.candidateId === c && s.track === t)),
    submission: async (id) => copy(all.get(id)),
    submissionByHash: async (h) => copy([...all.values()].find((s) => s.video?.sha256 === h)),
    saveSubmission: async (s) => { all.set(s.id, structuredClone(s)); },
    paidResubmissions: async (c) => paid.get(c) ?? 0,
    sheets: async (id) => structuredClone([...sheets.values()].filter((s) => s.submissionId === id)),
    saveSheet: async (s) => { sheets.set(s.id, structuredClone(s)); },
    appeal: async (id) => copy(appeals.get(id)),
    saveAppeal: async (a) => { appeals.set(a.submissionId, { ...a }); },
    conflict: async (r, c) => conflicts.has(`${r}/${c}`),
    isReviewer: async (id) => id.startsWith('reviewer'),
  };
}

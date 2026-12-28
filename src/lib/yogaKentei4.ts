import { drillEntries } from '../drillData';
import { buildQuestion, type QuizQuestion } from '../drillEngine';

/*
  2026-12-28: ヨガ検定4級の案内。

  受験の受付の状況は、ここの state だけで決める。画面には書かない。
  - open     … 連盟サイトの受験画面で、申請なしで受けられる（受験画面は、申請メールの仕組みとは別の契約）。
  - paused   … 新しい申請を受けていない。申請のリンクは出さない。
  - external … これまでの申請フォームが動いている間。フォームへのリンクを出す。
  YOGA AIの中で正式に受けられるようになったら、ここに状態を足す。それまで「受けられます」と書かない。
*/
export type Kentei4State = 'open' | 'paused' | 'external';
export const KENTEI4_STATE: Kentei4State = 'open';
export const KENTEI4 = {
  exam: 'https://yogaorg.jp/kentei4.html',
  form: 'https://1lejend.com/stepmail/kd.php?no=ajXzUhs',
  mail: 'info@yogaorg.jp',
  contact: 'https://docs.google.com/forms/d/e/1FAIpQLScXnI8ihhTGZ7scK4Vbe9NGScYdsmhGvcXJbU70GBbTvyi1Lw/viewform',
  grade3: 'https://yogaorg.jp/exam/index.html',
  line: 'https://line.me/R/ti/p/%40159ppbis',
} as const;

/*
  無料の腕試し。今のヨガAIドリルの項目（だれでも見られるもの）から選ぶだけで、新しい問題は作らない。
  正式な試験の問題と正答は、ここにも、画面に配るファイルにも置かない。
*/
export const TRIAL_FIELDS = [
  { id: 'thought', label: 'ヨガの考え方', entries: ['yoga', 'ashtanga', 'yoga-sutra', 'yama', 'niyama'] },
  { id: 'asana', label: 'アーサナ', entries: ['asana-def', 'vrikshasana', 'paschimottanasana', 'shavasana-9', 'vajrasana'] },
  { id: 'breath', label: '呼吸', entries: ['pranayama-def-10', 'complete-yogic-breath', 'ujjayi', 'shitali-sitkari'] },
  { id: 'meditation', label: '瞑想', entries: ['pratyahara', 'dharana-dhyana', 'meditation-techniques', 'mantra-japa', 'samadhi'] },
] as const;
export type TrialField = (typeof TRIAL_FIELDS)[number]['id'];
export interface TrialQuestion extends QuizQuestion { field: TrialField; title: string }

/** 分野ごとに2問ずつ。同じ項目は1回だけ。 */
export function buildTrial(random: () => number = Math.random): TrialQuestion[] {
  return TRIAL_FIELDS.flatMap((f) => {
    const pool = f.entries.map((id) => drillEntries.find((e) => e.id === id)!);
    const picked = [...pool].map((e) => ({ e, r: random() })).sort((a, b) => a.r - b.r).slice(0, 2);
    return picked.map(({ e }) => ({ ...buildQuestion(e, pool), field: f.id, title: e.title }));
  });
}

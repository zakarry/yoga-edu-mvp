import type { LegalDoc, Sale } from '../../supabase/functions/_shared/saleLegal';
import type { LandingFacts } from './Landing';

/** サーバーの legal の答え。価格・回数・日数・合格点と、規約の文。 */
export interface SaleInfo {
  docs: LegalDoc[];
  /** 申し込めるか。販売者や規約がそろっていない本番では false。 */
  open: boolean;
  facts: { title: string; certifier: string; exam: Sale['exam']; attempts: number; days: number; /** 期限が、最終日の23時59分までか。 */ dayEnd?: boolean } & Pick<Sale, 'general' | 'member' | 'memberMonths' | 'memberOnce' | 'memberFee'>;
}
export const landingFacts = (f: SaleInfo['facts']): LandingFacts => ({
  body: f.certifier, questions: f.exam.questions, minutes: f.exam.minutes, pass: `${f.exam.pass}問以上`, safety: `${f.exam.safetyOf}問中${f.exam.safety}問以上`, critical: f.exam.critical,
  attempts: f.attempts, days: f.days, dayEnd: f.dayEnd, retakeHours: f.exam.retakeHours, memberOnce: f.memberOnce, general: f.general, member: f.member, dues: f.memberFee, memberMonths: f.memberMonths,
});
export const examFacts = (f: SaleInfo['facts']): [string, string][] => [
  ['問題数', `${f.exam.questions}問`], ['時間', `${f.exam.minutes}分`], ['合格', `${f.exam.pass}問以上`], ['安全の問題', `${f.exam.safetyOf}問中${f.exam.safety}問以上`], ['必ず正解する問題', `${f.exam.critical}問とも`],
];

import type { LandingFacts } from './Landing';

/** 募集ページと受験の画面に出す数字。設計用の仮設定。申込のときの金額は、いつもサーバーの値を使う。 */
export const KENTEI: LandingFacts = { questions: 50, minutes: 45, pass: 80, safety: '10問中8問以上', attempts: 3, days: 90, general: 5500, member: 3300, dues: 1100, memberMonths: 1 };
export const KENTEI_FACTS: [string, string][] = [
  ['問題数', `${KENTEI.questions}問`], ['時間', `${KENTEI.minutes}分`], ['合格', `${KENTEI.pass}%以上`], ['安全の問題', KENTEI.safety], ['必ず正解する問題', '3問'],
];

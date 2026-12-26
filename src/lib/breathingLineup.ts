/*
  2026-12-26: 呼吸の教材と資格の呼び方を、ここ1か所にまとめる。
  教科書は呼吸検定（一般向け）と呼吸マネージャー（専門資格）の共通の本なので、
  片方の資格の名前では呼ばない。「第5版」はAI回答用データの内部の版で、本の版ではない。
  名前を変えるときは、この定数だけを直す。
*/
export const TEXTBOOK = {
  title: '呼吸の科学',
  titleEn: 'Science of Breathing',
  subtitle: '呼吸検定・呼吸マネージャー 公式教科書',
  publisher: '全日本ヨガ連盟',
  /** リンク先の題名は、まだ前の名前のまま。直ったら空にする。 */
  oldName: '呼吸マネージャー検定',
  url: 'https://yogaorg.jp/breathing/',
  trainerUrl: 'https://breathing-manager-ce-rktk.bolt.host/',
} as const;

export type BreathingItemId =
  | 'textbook' | 'zukan' | 'trainer' | 'karte' | 'drill' | 'ai-teacher' | 'kentei' | 'manager';

export interface BreathingItem {
  id: BreathingItemId;
  name: string;
  role: string;
  text: string;
  /** false は、まだ使えないもの。押せる形にしない。 */
  ready: boolean;
}

export const BREATHING_LEARN: BreathingItem[] = [
  { id: 'textbook', name: TEXTBOOK.title, role: '教科書', text: '呼吸のしくみから、睡眠、本番、ヨガまでを順に学ぶ、5部17章の教科書です。', ready: true },
  { id: 'zukan', name: '呼吸図鑑', role: '調べる', text: '気になる言葉から、短い解説を探せます。ログインすると読めます。', ready: true },
  { id: 'trainer', name: '呼吸トレーナー', role: '体験する', text: '画面の動きに合わせて、呼吸を体験できます。', ready: true },
  { id: 'ai-teacher', name: 'AI先生', role: '相談する', text: '学んでいて分からないことを、AI先生に質問できます。', ready: true },
  { id: 'karte', name: '呼吸カルテ', role: '記録する', text: '自分の呼吸を記録して振り返ります。', ready: false },
  { id: 'drill', name: '呼吸ドリル', role: '練習する', text: '問題を解いて、理解を確かめます。', ready: false },
];

export const BREATHING_CERTS: BreathingItem[] = [
  { id: 'kentei', name: '呼吸検定', role: '一般向け', text: 'ヨガの経験がなくても受けられる、呼吸の基本の検定です。', ready: false },
  { id: 'manager', name: '呼吸マネージャー', role: '専門資格', text: '呼吸の知識と実践を、安全に伝える人のための資格です。医療の資格ではありません。', ready: false },
];

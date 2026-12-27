/*
  学び・検定の試作で使う一覧。検定・教材・道すじを1か所に置き、画面はここから作る。
  - 「おすすめの順」と「受験の条件」は別の項目にする。順番があっても、下の検定の合格を条件にしない。
  - 認定・試験の実施・申込先を、検定ごとに分けて書く。
  - 金額は、正会員の月額だけを置く。受験料は、公式の案内か申込の画面で見てもらう。
  - 試験の問題・正答・採点の決まりは、ここに置かない。
*/
export type ExamId = 'grade4' | 'grade3' | 'grade2' | 'breath-check' | 'breath' | 'breath-manager' | 'yoga-manager' | 'pro';
export type PathId = 'A' | 'B' | 'C' | 'D';
export type Status = 'open' | 'moving' | 'external' | 'soon' | 'design';
export const STATUS: Record<Status, string> = { open: '今すぐできる', moving: '移行の準備中', external: '受付は公式サイト', soon: '準備中', design: '設計中' };

export interface Exam {
  id: ExamId; name: string; fee: '無料' | '有料' | '未定'; status: Status; lead: string;
  /** 受験の条件。決まっていないものは、そう書く。 */
  condition: string; certifier: string; examiner: string; learn: string;
  next: ExamId[]; note?: string;
  action?: { label: string; href?: string; quiz?: 'yoga' | 'breath' };
}
const FED = '全日本ヨガ連盟';
export const EXAMS: Exam[] = [
  { id: 'grade4', name: 'ヨガ検定4級', fee: '無料', status: 'moving', lead: 'ヨガの基礎知識を確かめる、最初の検定です。', condition: '条件はありません', certifier: FED, examiner: FED, learn: '腕試し、ドリル、ヨガ図鑑', next: ['grade3', 'breath'], note: '受験をYOGA AIの中でできるように準備しています。今は、同じ範囲の腕試しができます。', action: { label: '腕試し8問を始める', quiz: 'yoga' } },
  { id: 'grade3', name: 'ヨガ検定3級', fee: '有料', status: 'external', lead: '基本を体系的に学び、太陽礼拝を自分で行えるようになります。', condition: '4級の合格は必要ありません', certifier: FED, examiner: FED, learn: '電子テキスト、動画、太陽礼拝', next: ['grade2', 'breath', 'yoga-manager'], note: '受験料のほかに、あとから正会員の会費（月額）が始まります。申し込む前に、公式の条件を確かめてください。', action: { label: '公式の条件を見る', href: 'https://yogaorg.jp/exam/index.html' } },
  { id: 'grade2', name: 'ヨガ検定2級', fee: '未定', status: 'soon', lead: '姿勢・呼吸・瞑想を組み合わせ、自分に合う練習を組み立てます。', condition: 'まだ決まっていません', certifier: FED, examiner: FED, learn: '学習計画と実践の記録', next: ['breath', 'yoga-manager', 'pro'] },
  { id: 'breath-check', name: '無料呼吸チェック10問', fee: '無料', status: 'open', lead: '身近な場面から、呼吸の知識を試します。ヨガの経験はいりません。', condition: '条件はありません。登録もいりません', certifier: '認定はありません', examiner: 'YOGA AI', learn: '答えのあとに、理由を読めます', next: ['breath'], action: { label: '10問を始める', quiz: 'breath' } },
  { id: 'breath', name: '呼吸検定', fee: '有料', status: 'soon', lead: '呼吸のしくみと安全な判断を学び、毎日の場面で使い分けます。', condition: '条件はありません', certifier: FED, examiner: FED, learn: '教科書、ドリル、お試し10問', next: ['breath-manager', 'grade3'], note: '受験料は1回払いです。会費が自動で始まることはありません。', action: { label: 'まず無料の10問を試す', quiz: 'breath' } },
  { id: 'breath-manager', name: '呼吸マネージャー', fee: '未定', status: 'design', lead: '相手の状況に合わせて、基本の呼吸を説明し、安全に案内する力を養います。', condition: 'まだ決まっていません', certifier: FED, examiner: FED, learn: '事例の学習と、実技の評価を検討中', next: ['yoga-manager'], note: '医療の資格ではありません。診断や治療は行いません。' },
  { id: 'yoga-manager', name: 'ヨガマネージャー', fee: '有料', status: 'external', lead: '職場や地域で何を行うかを考え、合う先生を探して開催します。初心者も受けられます。', condition: 'ほかの検定の合格は必要ありません', certifier: FED, examiner: FED, learn: '動画の講座と、修了の確認問題', next: ['breath', 'grade3'], note: '受講料のほかに、あとから正会員の会費（月額）が始まります。申し込む前に、公式の条件を確かめてください。', action: { label: '公式の条件を見る', href: 'https://yogaorg.jp/exam/index.html#manager' } },
  { id: 'pro', name: 'プロフェッショナルYoga検定', fee: '有料', status: 'external', lead: 'ヨガの指導を目指す人が、専門の知識と実技を学びます。', condition: 'ヨガ検定協会の募集要項で確かめてください', certifier: 'ヨガ検定協会の案内で確認', examiner: '全日本ヨガ検定協会', learn: '専門教科書、ヨガ図鑑、ヨガAIドリル', next: [], note: '試験は、ヨガ検定協会が独立して実施します。YOGA AIは学習を手伝うだけで、合否には関わりません。', action: { label: '協会の案内を見る', href: 'https://proyogakentei.com/' } },
];
export const exam = (id: ExamId) => EXAMS.find((e) => e.id === id)!;

export interface Step { exam?: ExamId; label?: string; text?: string; href?: string }
export const PATHS: { id: PathId; name: string; lead: string; steps: Step[] }[] = [
  { id: 'A', name: '自分のためにヨガを学ぶ', lead: '知っていることを確かめて、少しずつ深めます。', steps: [{ exam: 'grade4' }, { exam: 'grade3' }, { exam: 'grade2' }] },
  { id: 'B', name: '呼吸について学ぶ', lead: 'ヨガの経験がなくても、毎日の呼吸から始められます。', steps: [{ exam: 'breath-check' }, { exam: 'breath' }, { exam: 'breath-manager' }] },
  { id: 'C', name: '職場や地域にヨガを広める', lead: '教えなくても大丈夫。場をつくる人になります。', steps: [{ exam: 'yoga-manager' }, { label: 'イベント・講座の企画', text: '目的、人数、場所を決めて、企画書にまとめます。企画書の画面は、これから作ります。' }, { label: '先生検索と開催支援', text: '合う先生を探して、連絡します。', href: '/search' }] },
  { id: 'D', name: 'ヨガの先生として活躍する', lead: '専門の学びから、先生としての活動まで続けます。', steps: [{ label: 'プロYoga教科書・図鑑・ドリル', text: '234項目のドリルで確かめながら学びます。', href: '/pro-yoga/drill' }, { exam: 'pro' }, { label: '資格の確認・先生登録・活動支援', text: '資格を確かめたあと、先生として掲載できます。', href: '/listing/teacher' }] },
];

export type Reader = '誰でも' | '無料会員' | '正会員（予定）';
export interface Material { name: string; kind: '教科書' | '図鑑' | 'ドリル' | '模擬試験' | '実践'; amount: string; reader: Reader; exams: ExamId[]; href?: string; state?: string }
/** 1つの教材を、いくつもの検定で使う。対象は案。 */
export const MATERIALS: Material[] = [
  { name: 'ヨガ図鑑', kind: '図鑑', amount: 'ヨガの考え方から指導まで', reader: '無料会員', exams: ['grade4', 'grade3', 'grade2', 'pro'], href: '/learn' },
  { name: '呼吸図鑑', kind: '図鑑', amount: '呼吸のしくみから実践まで', reader: '無料会員', exams: ['breath', 'breath-manager', 'grade2'], href: '/learn' },
  { name: 'ヨガAIドリル', kind: 'ドリル', amount: '234項目', reader: '誰でも', exams: ['grade4', 'grade3', 'grade2', 'pro'], href: '/pro-yoga/drill' },
  { name: '呼吸ドリル', kind: 'ドリル', amount: '図鑑から作る予定', reader: '無料会員', exams: ['breath', 'breath-manager'], state: '準備中' },
  { name: '呼吸の教科書', kind: '教科書', amount: '呼吸検定の公式教材', reader: '誰でも', exams: ['breath', 'breath-manager'], state: '公開の準備中' },
  { name: '太陽礼拝', kind: '実践', amount: '12の動き', reader: '誰でも', exams: ['grade3', 'pro'], href: '/surya-namaskar' },
  { name: 'アーサナ・呼吸・瞑想', kind: '実践', amount: '今日の実践', reader: '誰でも', exams: ['grade4', 'grade3', 'grade2', 'breath', 'pro'], href: '/today' },
  { name: '模擬試験', kind: '模擬試験', amount: '検定ごと', reader: '正会員（予定）', exams: ['grade3', 'breath'], state: '準備中' },
];

export const MONTHLY_FEE = 1100;
export const BENEFITS = ['AI先生の利用枠の拡大', '模擬試験', '自分に合わせた学習計画', '活動に使える教材'];

/** 見本の3人。本物の会員の記録は使わない。 */
export type PersonId = 'new' | 'free' | 'member';
export interface Person {
  id: PersonId; label: string;
  resume?: { title: string; text: string; href: string };
  progress: { name: string; done: number; all: number }[];
  weak: { field: string; to: string; href: string }[];
  awards: { name: string; kind: 'badge' | 'certificate'; text: string }[];
}
export const PEOPLE: Person[] = [
  { id: 'new', label: 'はじめての人', progress: [], weak: [], awards: [] },
  { id: 'free', label: '無料会員', resume: { title: 'ヨガAIドリル　八支則', text: '20問のうち12問まで', href: '/pro-yoga/drill' }, progress: [{ name: 'ヨガの考え方', done: 18, all: 69 }, { name: '太陽礼拝', done: 4, all: 12 }], weak: [{ field: '瞑想', to: '瞑想を試す', href: '/meditation' }, { field: '呼吸', to: '呼吸を試す', href: '/breath' }], awards: [{ name: 'ヨガ検定4級 合格', kind: 'badge', text: 'デジタルバッジ。正式な合格証ではありません。' }] },
  { id: 'member', label: '正会員', resume: { title: '呼吸図鑑　横隔膜', text: '前回の続きから', href: '/learn' }, progress: [{ name: 'ヨガの考え方', done: 52, all: 69 }, { name: '太陽礼拝', done: 12, all: 12 }], weak: [{ field: '安全', to: 'AI先生に聞く', href: '/teacher' }], awards: [{ name: 'ヨガ検定4級 合格', kind: 'certificate', text: '氏名入りの正式な合格証。連盟が発行します。' }, { name: 'ヨガ検定3級 合格', kind: 'certificate', text: '合格証は、今は連盟の会員サイトで見られます。' }] },
];

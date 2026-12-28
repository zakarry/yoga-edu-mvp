/**
 * 画面ごとの題名と説明文。
 *
 * このサイトのURLは yogai.net/?entry=◯◯ の形で、どの画面も同じHTMLを返す。
 * 題名と説明文を切り替えないと、検索結果ではどの画面も同じ1ページに見えてしまう。
 * ムドラ22種・呼吸法・足指yoga・電車yogaなど、検索される中身はそろっているので、
 * 画面ごとに固有の題名と説明文を持たせる。
 *
 * 文言の決まり：
 * - 効能や治療をうたわない（「治る」「効く」は書かない）。
 * - 題名は「◯◯｜Yoga AI」。検索結果で切れないよう、全角30字程度まで。
 * - 説明文は、その画面で何ができるかを具体的に。120字程度まで。
 */

export interface PageMeta {
  /** URLの ?entry= の値。ホームは undefined。 */
  entry?: string;
  title: string;
  description: string;
  /**
   * ビルドでこの画面のHTMLを書き出し、パス型URL（/terms など）で直接開けるようにするか。
   * false の画面は ?entry= のままで、再読み込みするとホームに戻る。
   */
  indexable: boolean;
  /**
   * サイトマップに載せるか。省略すると indexable と同じ。
   * 2026-12-22: 掲載の登録フォームのように、URLは必要だが検索結果には出さない画面がある。
   */
  sitemap?: boolean;
}

const SITE = 'Yoga AI';

export const HOME_META: PageMeta = {
  title: 'Yoga AI｜自分に合うヨガは、続く！',
  description:
    '1〜2分の無料AI診断で、いまのあなたに合うヨガが分かります。アーサナ・呼吸・瞑想の今日の練習や、座ったままできる電車yogaは、登録なしですぐ始められます。',
  indexable: true,
};

/** entry の値 → その画面の題名と説明文。 */
export const PAGE_META: Record<string, PageMeta> = {
  diagnosis: {
    entry: 'diagnosis',
    title: `AI診断｜${SITE}`,
    description:
      'からだ・こころ・呼吸の傾向を1〜2分で見て、いまの伸ばしどころと今日の練習をお伝えします。無料、登録なしで受けられます。',
    indexable: true,
  },
  today: {
    entry: 'today',
    title: `今日の実践｜${SITE}`,
    description:
      'アーサナ → 呼吸（完全呼吸・クンバカ）→ 瞑想の順で、音声の案内に沿って進める一続きの練習です。微細な運動から始めて、図を見ながら行えます。',
    indexable: true,
  },
  train: {
    entry: 'train',
    title: `電車yoga｜座ったまま約10分｜${SITE}`,
    description:
      '通勤の電車で座ったままできる約10分の流れ。足指yoga → 完全呼吸 → クンバカ → 瞑想（数息観かマインドフルネス瞑想）。手の形（ムドラ）も添えられます。',
    indexable: true,
  },
  teacher: {
    entry: 'teacher',
    title: `AI先生｜${SITE}`,
    description:
      'いまの状態を話すと、今日に合う練習を一緒に考えます。「電車でヨガしたい」「肩が重い」など、普段の言葉でどうぞ。',
    indexable: true,
  },
  mudra: {
    entry: 'mudra',
    title: `ムドラ22種｜手の形と使い方｜${SITE}`,
    description:
      'チン・ジュニャーナ・シャンムキーなど22種のムドラを、呼吸・瞑想・アーサナ・舞台前・静かな場所といった場面別に探せます。結び方と伝承されてきた意味つき。',
    indexable: true,
  },
  bandha: {
    entry: 'bandha',
    title: `バンダ｜${SITE}`,
    description:
      'ムーラ・ウッディーヤーナ・ジャーランダラの3つのバンダ。『ハタ・ヨーガ・プラディーピカー』に伝わる位置づけと、座ったままでも行える手順。',
    indexable: true,
  },
  toe: {
    entry: 'toe',
    title: `足指yoga｜${SITE}`,
    description:
      '足の指を広げる・動かす練習と、その土台にある足部内在筋のはたらき。出典となった研究へのリンクつきで、何が分かっていて何が分かっていないかも示しています。',
    indexable: true,
  },
  'surya-namaskar': {
    entry: 'surya-namaskar',
    title: `太陽礼拝｜${SITE}`,
    description:
      '太陽礼拝（スーリヤ・ナマスカーラ）の流れと各ポーズの意味。全日本ヨガ連盟の公式動画とあわせてご覧いただけます。',
    indexable: true,
  },
  sports: {
    entry: 'sports',
    title: `スポーツヨガ・発声ヨガ｜武道・歌う人も｜${SITE}`,
    description:
      '走る・跳ぶ・組む・声を出すなど、やりたいことに合わせた練習の組み立て。種目ごとに、どこを整えると動きやすくなるかをまとめています。',
    indexable: true,
  },
  learn: {
    entry: 'learn',
    title: `学び・検定｜${SITE}`,
    description:
      'ヨガの図鑑・呼吸図鑑と、インド政府公認のプロYoga検定について。指導を目指す方の学びの入口です。',
    indexable: true,
  },
  sacred: {
    entry: 'sacred',
    title: `ヨガの聖地と文化｜${SITE}`,
    description:
      'リシケシュをはじめとするヨガの聖地と、その土地に根づいた文化。ヨガがどこから来たのかを知ると、practice の意味が変わります。',
    indexable: true,
  },
  // 日本の聖地3か所の詳細記事。/sacred/<id> で直接開ける（ビルド時にHTMLを書き出す）。
  'sacred/nishinoomote': {
    entry: 'sacred/nishinoomote',
    title: `種子島・西之表市｜ヨガの聖地｜${SITE}`,
    description:
      '2020年、全国の自治体で初めて全日本ヨガ連盟から「ヨガの聖地」に認定された鹿児島県・種子島の西之表市。認定の経緯、海・朝日・夕日・森の4か所、地域ヨガの歩みを出典とともに。',
    indexable: true,
  },
  'sacred/tokyo-skytree': {
    entry: 'sacred/tokyo-skytree',
    title: `東京スカイツリー｜ヨガの聖地｜${SITE}`,
    description:
      '2021年に全日本ヨガ連盟から「ヨガの聖地」に認定された東京スカイツリー。2016年からの活動、地上450mの天望回廊で行うSKYTREE YOGA、認定式の様子を出典とともに。',
    indexable: true,
  },
  'sacred/kudaka-island': {
    entry: 'sacred/kudaka-island',
    title: `南城市・久高島｜ヨガの聖地｜${SITE}`,
    description:
      '2022年に全日本ヨガ連盟から「ヨガの聖地」に認定された沖縄県南城市の久高島。琉球の神話と祈りの文化、島でのヨガ企画、南城市内での活動を出典とともに紹介します。',
    indexable: true,
  },
  // 2026-12-22: 共有と再読み込みのためのURL。ここまでは ?entry= すら無く、
  // 再読み込みするとホームに戻り、リンクも送れなかった。
  terms: {
    entry: 'terms',
    title: `利用規約｜${SITE}`,
    description: 'Yoga AI（YOGAI.net）の利用条件です。サービスの目的、アカウント、診断と実践の扱い、禁止事項、免責、規約の変更についてまとめています。',
    indexable: true,
  },
  privacy: {
    entry: 'privacy',
    title: `プライバシーポリシー｜${SITE}`,
    description: '取得する情報、利用目的、保存と削除、健康に関する情報の扱い、AIへの利用、お問い合わせ窓口をまとめています。一般社団法人全日本ヨガ連盟が運営します。',
    indexable: true,
  },
  'pro-yoga': {
    entry: 'pro-yoga',
    title: `プロYoga検定｜${SITE}`,
    description: 'インド政府公認のプロフェッショナルYoga検定について、学びの進め方とドリルを案内します。全日本ヨガ連盟が日本語で支援します。',
    indexable: true,
  },
  'pro-yoga/drill': {
    entry: 'pro-yoga/drill',
    title: `ヨガAIドリル｜プロYoga検定｜${SITE}`,
    description: 'プロYoga検定に向けた一問一答のドリルです。アーサナ・呼吸・瞑想・解剖・哲学の問題を、自分のペースで繰り返し解けます。',
    indexable: true,
  },
  'teacher-diagnosis': {
    entry: 'teacher-diagnosis',
    title: `先生AI診断｜${SITE}`,
    description: '指導歴・活動形態・資格・発信などの11の質問から、先生タイプと5つの軸の現在地、次に整えるポイントを整理します。',
    indexable: true,
  },
  listing: {
    entry: 'listing',
    title: `掲載の登録｜${SITE}`,
    description: '先生・スクール・イベント・ヨガクラブを無料で掲載するページです。',
    // URLは要るが、検索結果には出さない（robots.txt でも除いている）。
    indexable: true,
    sitemap: false,
  },
  'listing/teacher': {
    entry: 'listing/teacher',
    title: `先生として登録｜${SITE}`,
    description: 'プロフィール、得意分野、対応言語、外国人対応などを登録して、ヨガを探している人に見つけてもらえるようにします。',
    indexable: true,
    sitemap: false,
  },
  'listing/school': {
    entry: 'listing/school',
    title: `スクールを登録｜${SITE}`,
    description: 'スクールの強み、プログラム、資格の学び方、国際対応を登録して、ヨガを探している人に見つけてもらえるようにします。',
    indexable: true,
    sitemap: false,
  },
  'listing/event': {
    entry: 'listing/event',
    title: `イベントを登録｜${SITE}`,
    description: '体験会・説明会・ワークショップなどの開催情報を登録して、ヨガを探している人に見つけてもらえるようにします。',
    indexable: true,
    sitemap: false,
  },
  'listing/club': {
    entry: 'listing/club',
    title: `ヨガクラブを登録｜${SITE}`,
    description: '継続コミュニティや交流会の情報を登録して、一緒に続ける仲間を探している人に見つけてもらえるようにします。',
    indexable: true,
    sitemap: false,
  },
  asana: {
    entry: 'asana',
    title: `アーサナだけ｜1分から選ぶ｜${SITE}`,
    description: '山のポーズ、立ち木のポーズ、やさしい前屈など、1分からのアーサナを一覧から選んで、音声の案内付きで実践できます。',
    indexable: true,
  },
  breath: {
    entry: 'breath',
    title: `呼吸だけ｜完全呼吸とBox Breathing｜${SITE}`,
    description: '完全呼吸、Box Breathing、腹式呼吸などを一覧から選んで、吸う・止める・吐くのリズムを音声の案内で練習できます。',
    indexable: true,
  },
  meditation: {
    entry: 'meditation',
    title: `瞑想だけ｜1分から選ぶ｜${SITE}`,
    description: '数息観、Yoga Nidra、慈悲の瞑想などを一覧から選んで、1分から音声の案内付きで実践できます。',
    indexable: true,
  },
  'kentei-4': {
    entry: 'kentei-4',
    title: `ヨガ検定4級（無料）の案内と腕試し｜${SITE}`,
    description:
      '全日本ヨガ連盟のヨガ検定4級について、登録なしで受けられる受験画面と、合格証の条件を案内しています。考え方・アーサナ・呼吸・瞑想の腕試し8問は、登録なしで今すぐ無料で始められます。',
    indexable: true,
  },
  search: {
    entry: 'search',
    title: `ヨガを探す｜先生・スクール・イベント｜${SITE}`,
    description:
      '地域や目的から、ヨガの先生・スクール・イベント・ヨガクラブを探せます。',
    indexable: true,
  },
  // 個人の記録や手続きの画面。検索結果に出す意味がなく、サイトマップにも載せない。
  karte: {
    entry: 'karte',
    title: `myYOGAカルテ｜${SITE}`,
    description: '実践の記録と、その移り変わりを見るページです。',
    indexable: false,
  },
  moderation: {
    entry: 'moderation',
    title: `登録された掲載｜${SITE}`,
    description: '登録された掲載を運営が確認するページです。',
    indexable: false,
  },
};

/** いまのURLの entry から、その画面の題名と説明文を返す。 */
export function metaForEntry(entry: string | null | undefined): PageMeta {
  if (!entry) return HOME_META;
  return PAGE_META[entry] ?? HOME_META;
}

/** サイトマップに載せる entry の一覧（ホームは別に扱う）。 */
export function indexableEntries(): string[] {
  return Object.values(PAGE_META)
    .filter((m) => m.indexable && m.entry)
    .map((m) => m.entry as string);
}

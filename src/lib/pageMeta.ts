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
  /** サイトマップに載せるか。個人の記録や管理用の画面は載せない。 */
  indexable: boolean;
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
  listing: {
    entry: 'listing',
    title: `掲載の登録｜${SITE}`,
    description: '先生・スクール・イベント・ヨガクラブを無料で掲載するページです。',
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

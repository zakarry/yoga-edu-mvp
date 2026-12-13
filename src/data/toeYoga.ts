// 足指yoga「電車 Yoga — 座って約1分」。大橋さん作成の「YOGA AI 足指Yoga」（Excel「目的別3コース」）から機械的に取り込んだもの。文面は資料のまま。
// 時間と順序は編集提案（導入案）であり、電車内での有効性を検証した試験に基づくものではない（basis を画面に出す）。

export interface ToeCoursePart { title: string; how: string; adjust: string; sec: number; practiceId: string; image: string }
export interface ToeCourse { purpose: string; environment: string; basis: string; cautions: string[]; note: string; standing: string; closing: string; parts: ToeCoursePart[] }

export const TRAIN_TOE_COURSE: ToeCourse = {
  "purpose": "座っている時間に、靴の中で小さく動かし足裏の感覚を確かめる。",
  "environment": "座席に安定して座り、靴を履いた両足を床へ。目は開けたまま。",
  "basis": "移動中に使いやすく編集したコース。電車内での有効性を検証した試験は、本資料の根拠に含まれない。",
  "cautions": [
    "靴の中に余裕があるときだけ、小さな動きで行う。",
    "立位では手すり等を保持し、両足接地のまま感覚の注意だけにする。"
  ],
  "note": "秒数は進行の目安。指の動きを急がせず、難しい動作は省略する。",
  "standing": "立っているときは手すり・つり革を保持し、両足を床に置いたまま足裏の感覚を確かめる。指の運動、踵上げ、片脚立ちは行わない。",
  "closing": "両足を楽に置き、周囲へ注意を戻す。",
  "parts": [
    {
      "title": "足裏の3点を感じる",
      "how": "踵、親指の付け根、小指の付け根が床を感じる場所を確かめる。",
      "adjust": "原典の仰向けでの足指巡回を、座位・開眼・靴を履いた足裏3点の感覚確認へ変更。",
      "sec": 15,
      "practiceId": "toe_awareness",
      "image": "/toe/toe-toe_awareness.webp"
    },
    {
      "title": "親指を小さく動かす",
      "how": "靴に余裕があれば親指だけを2～3回、小さく上げ下げする。",
      "adjust": "靴の中で小さく行う。難しければ動作を省く。",
      "sec": 15,
      "practiceId": "big_toe_lift",
      "image": "/toe/toe-big_toe_lift.webp"
    },
    {
      "title": "4本を小さく動かす",
      "how": "親指を置き、小指を含む4本を2～3回、小さく上げ下げする。",
      "adjust": "足裏の位置は保つ。動きを感じるだけでもよい。",
      "sec": 15,
      "practiceId": "lesser_toe_lift",
      "image": "/toe/toe-lesser_toe_lift.webp"
    },
    {
      "title": "小指と足裏を感じる",
      "how": "指の力を抜き、右の小指、左の小指、両足裏へ注意を向ける。",
      "adjust": "原典の足指を順にたどる方法から、座位・開眼で左右の小指と足裏を感じる部分実践へ変更。",
      "sec": 15,
      "practiceId": "toe_awareness",
      "image": "/toe/toe-toe_awareness.webp"
    }
  ]
};

export const TRAIN_TOE_TOTAL_SEC = TRAIN_TOE_COURSE.parts.reduce((sum, p) => sum + p.sec, 0);

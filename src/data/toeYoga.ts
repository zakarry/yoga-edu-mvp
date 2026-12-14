// 足指yoga。大橋さん作成の「YOGA AI 足指Yoga」（図と説明文の分離版・2026年12月14日）のExcelから機械的に取り込んだもの。文面は資料のまま。「編集メモ」は取り込んでいない。
// 図は文字を含まない工程図で、見出し・説明・図の見方・色の凡例は画面側の文字として出す（資料の指示）。
// コースの時間と順序は編集提案（導入案）で、原資料で検証された同一プログラムではない（basis を画面に出す）。

export interface ToeSource { id: string; publisher: string; title: string; url: string }
/** 文字を含まない工程図と、画面側に出す文字。 */
export interface ToeFrame { no: number; heading: string; description: string; image: string; alt: string; viewNote: string; colorLegend: string[] }
export interface ToePractice {
  id: string; no: number; nameJa: string; nameEn: string; category: string; steps: string;
  benefit: string; benefitNature: string; benefitSourceIds: string[]; research: string;
  cautions: string[]; dose: string; intro: string; publicDescription: string; sourceIds: string[]; frames: ToeFrame[];
}
export interface ToeCoursePart { title: string; how: string; adjust: string; sec: number; practiceId: string }
export interface ToeCourse {
  id: string; title: string; subtitle: string; purpose: string; environment: string; basis: string;
  cautions: string[]; note: string; closing: string; standing?: string; parts: ToeCoursePart[];
}

export const TOE_SOURCES: ToeSource[] = [
  {
    "id": "T01",
    "publisher": "National Institute of Open Schooling（NIOS、インド）",
    "title": "Yoga Teachers’ Training Programme, Course Code 498–499, Practical Manual",
    "url": "https://cdn.nios.ac.in/cms/documents/2022/Oct/03/YTTP-Practical.pdf"
  },
  {
    "id": "T02",
    "publisher": "UW Medicine／University of Washington Medical Center",
    "title": "Foot Core Exercises: Making your feet stronger",
    "url": "https://healthonline.washington.edu/sites/default/files/record_pdfs/Foot-Core-Exercises_03-2020_a11y.pdf"
  },
  {
    "id": "T03",
    "publisher": "My Joint Health Hub（NHS）",
    "title": "Bunions（hallux valgus）— My Joint Health Hub",
    "url": "https://myjointhealthhub.bnssg.nhs.uk/foot-ankle-pain/bunions-hallux-valgus/"
  },
  {
    "id": "T04",
    "publisher": "Kimほか／延世大学・Joongbu大学（韓国）、Journal of Physical Therapy Science",
    "title": "Effect of toe-spread-out exercise on hallux valgus angle and cross-sectional area of abductor hallucis muscle in subjects with hallux valgus",
    "url": "https://doi.org/10.1589/jpts.27.1019"
  },
  {
    "id": "T05",
    "publisher": "Whittington Health NHS Trust",
    "title": "Foot and ankle pain",
    "url": "https://www.whittington.nhs.uk/mini-apps/leaflet/?id=535"
  },
  {
    "id": "T06",
    "publisher": "U.S. Preventive Services Task Force（USPSTF）",
    "title": "Falls Prevention in Community-Dwelling Older Adults: Interventions",
    "url": "https://www.uspreventiveservicestaskforce.org/uspstf/recommendation/falls-prevention-community-dwelling-older-adults-interventions"
  },
  {
    "id": "T07",
    "publisher": "Gooding TMほか／University of Virginia, Journal of Athletic Training",
    "title": "Intrinsic Foot Muscle Activation During Specific Exercises: A T2 Time Magnetic Resonance Imaging Study",
    "url": "https://doi.org/10.4085/1062-6050-51.10.07"
  },
  {
    "id": "T08",
    "publisher": "Fraser JJ, Hertel J／Journal of Sport Rehabilitation",
    "title": "Effects of a 4-Week Intrinsic Foot Muscle Exercise Program on Motor Function: A Preliminary Randomized Control Trial",
    "url": "https://doi.org/10.1123/jsr.2017-0150"
  },
  {
    "id": "T09",
    "publisher": "Lai Zほか／BMC Geriatrics",
    "title": "Effects of intrinsic foot muscle training combined with the lower extremity resistance training on postural stability in older adults: a randomised controlled trial",
    "url": "https://doi.org/10.1186/s12877-025-06407-5"
  },
  {
    "id": "T10",
    "publisher": "Willemse Lほか／Gait & Posture",
    "title": "Effects of a 12-week intrinsic foot muscle strengthening program (STIFF) on gait, balance and concerns about falling in physically active older adults: An assessor-blinded randomized-controlled trial",
    "url": "https://doi.org/10.1016/j.gaitpost.2025.110018"
  },
  {
    "id": "T11",
    "publisher": "Willemse Lほか／Physiotherapy Theory and Practice",
    "title": "Plantar intrinsic foot muscle activation during functional exercises compared to isolated foot exercises in younger adults",
    "url": "https://doi.org/10.1080/09593985.2023.2204947"
  },
  {
    "id": "T12",
    "publisher": "Morarji Desai National Institute of Yoga（MDNIY、インドAYUSH省）、WHO Collaborating Centre for Traditional Medicine (Yoga)",
    "title": "Yoga for Women of Reproductive Age",
    "url": "https://www.yogamdniy.nic.in/ckfinder/userfiles/files/Yoga%20for%20Women%20of%20%20Rreproductive%20Age.pdf"
  },
  {
    "id": "T13",
    "publisher": "Wei Zほか／上海体育学院、PLOS ONE",
    "title": "Effect of intrinsic foot muscles training on foot function and dynamic postural balance: A systematic review and meta-analysis",
    "url": "https://doi.org/10.1371/journal.pone.0266525"
  },
  {
    "id": "T14",
    "publisher": "Department of Prasuti Tantra and Stri Roga, All India Institute of Ayurveda（AYUSH省傘下）",
    "title": "Standard Operating Procedures in Preconceptional and Prenatal Care Through Ayurveda",
    "url": "https://aiia.gov.in/wp-content/uploads/2022/03/Standard-Operating-Procedures-in-Preconceptional-and-Prenatal-Care-Through-Ayurveda.pdf"
  },
  {
    "id": "T15",
    "publisher": "Jaffri AHほか／Journal of Athletic Training",
    "title": "Evidence for Intrinsic Foot Muscle Training in Improving Foot Function: A Systematic Review and Meta-Analysis",
    "url": "https://doi.org/10.4085/1062-6050-0162.22"
  }
];

export const TOE_COMMON: Record<string, string> = {
  "教材の位置づけ": "MDNIYの微細運動の教育体系、NIOSとMDNIYの実践手順、医療機関の運動資料、関連する研究を照合した。資料の実施量と、本教材の短い導入案を併記する。",
  "根拠の範囲": "足指の微細な運動には、筋活動と動かし分けの研究がある。足部内在筋の練習をまとめた系統的レビューとメタアナリシスでは、内側縦アーチ、動的バランス、筋力、障害の自己報告が改善する方向の結果が示される一方、痛みの軽減については対照群より優れているとは言えないと報告されている。［T13］［T15］ 12週間の練習を機能的運動の教室に加えた試験では、最大歩行速度に群間差は出ていない。［T10］ 座位の短い練習は入り口で、つま先立ちやホッピングのような荷重のかかる動きでも、内在筋は同程度かそれ以上に働くと報告されている。［T11］ 今回の1～3分コースはその考え方を使う導入案で、全コースの効果を検証した試験ではない。転倒予防には脚力・歩行・バランス等の継続練習へつなぐ。［T06～T09］",
  "共通の注意 1": "動きは小さく始め、足指を強く握り込まない。痛みが増す、鋭く痛むときは中止する。［T05］",
  "共通の注意 2": "小指の付け根に注意を向けるときも、足の外側だけに体重を寄せない。（編集上の補足）",
  "共通の注意 3": "電車内は安定した座位を基本とする。立っている場合は手すり等を保持し、両足を接地したまま感覚の確認だけにする。（編集上の補足）"
};

/** 「このページについて」の根拠の範囲が挙げる出典。本文の［T..］から読者がたどれるようにする。 */
export const TOE_COMMON_SOURCE_IDS = ['T06', 'T07', 'T08', 'T09', 'T10', 'T11', 'T13', 'T15'];

export const TOE_PRACTICES: ToePractice[] = [
  {
    "id": "padanguli_naman",
    "no": 1,
    "nameJa": "足指の曲げ伸ばし",
    "nameEn": "Padanguli Naman",
    "category": "NIOS掲載のヨガ準備運動",
    "steps": "目的：足首の動きと分けて、足指をゆっくり曲げ伸ばしする。\n\n開始姿勢：両脚を前に伸ばして座り、両手を体の後ろの床について上体を支える。\n\n1. 足首と足全体の位置を保つ。\n2. 息を吐きながら、足指だけを前方・下方へ曲げる。\n3. 息を吸いながら、足指を上へ戻す。\n4. ゆっくり繰り返したら力を抜き、足指の感覚を確かめる。\n\n呼吸：下へ曲げるときに吐き、上へ戻すときに吸う。原資料に明記。［T01］\n\n指導のポイント：親指から小指まで、指だけをゆっくり動かす。",
    "benefit": "脚関節の準備運動の一つとして、足指を動かして軽い伸びや感覚を観察する方法が示される。",
    "benefitNature": "公式実践教材の記載",
    "benefitSourceIds": [
      "T01"
    ],
    "research": "足指運動の個別項目は手順の説明。系列全体についての効用を、この動きだけの治療効果として扱わない。",
    "cautions": [
      "足首ごと大きく動かさず、足指の動く範囲を優先する。",
      "つる感じや痛みが出たら力を抜く。痛みが増す場合は中止する。［T05を踏まえた編集補足］"
    ],
    "dose": "5回行った後、しばらく休む。［T01 印刷p.33／PDF p.47］",
    "intro": "まず3回、楽にできれば5回。椅子で行う場合は、足を床に置いたまま小さく曲げ伸ばしする変更例。",
    "publicDescription": "呼吸に合わせて5本の足指を曲げ伸ばしし、足先を動かす準備をする。",
    "sourceIds": [
      "T01",
      "T05",
      "T14"
    ],
    "frames": [
      {
        "no": 1,
        "heading": "伸ばして準備",
        "description": "かかとを置き、足首の位置を保ちます。",
        "image": "/toe/frames/padanguli_naman_01.webp",
        "alt": "伸ばして準備。かかとを置き、足首の位置を保ちます。 足の内側から見た椅子座位での動作例。重なって見えない4本も親指と一緒に動かします。NIOS原典の基本姿勢は長座です。",
        "viewNote": "足の内側から見た椅子座位での動作例。重なって見えない4本も親指と一緒に動かします。NIOS原典の基本姿勢は長座です。",
        "colorLegend": [
          "#C46725：足指を動かす方向"
        ]
      },
      {
        "no": 2,
        "heading": "吐きながら曲げる",
        "description": "足指だけを小さく足裏側へ曲げます。",
        "image": "/toe/frames/padanguli_naman_02.webp",
        "alt": "吐きながら曲げる。足指だけを小さく足裏側へ曲げます。 足の内側から見た椅子座位での動作例。重なって見えない4本も親指と一緒に動かします。NIOS原典の基本姿勢は長座です。",
        "viewNote": "足の内側から見た椅子座位での動作例。重なって見えない4本も親指と一緒に動かします。NIOS原典の基本姿勢は長座です。",
        "colorLegend": [
          "#C46725：足指を動かす方向"
        ]
      },
      {
        "no": 3,
        "heading": "吸いながら戻す",
        "description": "足指をゆっくり伸ばし、力を抜きます。",
        "image": "/toe/frames/padanguli_naman_03.webp",
        "alt": "吸いながら戻す。足指をゆっくり伸ばし、力を抜きます。 足の内側から見た椅子座位での動作例。重なって見えない4本も親指と一緒に動かします。NIOS原典の基本姿勢は長座です。",
        "viewNote": "足の内側から見た椅子座位での動作例。重なって見えない4本も親指と一緒に動かします。NIOS原典の基本姿勢は長座です。",
        "colorLegend": [
          "#C46725：足指を動かす方向"
        ]
      }
    ]
  },
  {
    "id": "big_toe_lift",
    "no": 2,
    "nameJa": "親指だけ上げる",
    "nameEn": "Big-toe lift（Toe Yoga）",
    "category": "医療機関の教材に掲載された足部運動",
    "steps": "目的：親指と、ほかの4本の動きを分けて練習する。\n\n開始姿勢：椅子に座り、足を腰幅程度に開いて膝の下に置く。足裏を床につける。\n\n1. 第2～5趾は床に触れたままにする。\n2. 親指だけを小さく持ち上げる。\n3. 親指をゆっくり下ろして休む。\n4. 難しければ手を軽く添えて動きを助ける。\n\n呼吸：原資料に同期指定はない。息を止めず自然に呼吸する。（編集上の補足）\n\n指導のポイント：小指も床にそっと触れたまま、親指だけ上へ。",
    "benefit": "親指とほかの4本を使い分け、足部内在筋を働かせる練習。関連する筋の活動と、練習後の動かしやすさが研究されている。",
    "benefitNature": "医療教材・筋活動実験・予備的RCT",
    "benefitSourceIds": [
      "T02",
      "T07",
      "T08"
    ],
    "research": "T07は8人・各40回のMRI実験で筋活動を確認。T08は24人・4週間の予備的RCTで、親指上げの主観的難しさが低下した。筋力増加や転倒減少を直接示す結果ではない。",
    "cautions": [
      "足首を持ち上げて代償せず、動く範囲を小さくする。",
      "手を添える場合も、親指を強く引っ張らない。痛みが増せば中止する。"
    ],
    "dose": "UW教材は練習群を休みながら日中10回。NHSは親指上げと4本上げを交互に各足2分。［T02 p.1、T03 Toe Yoga］",
    "intro": "各足3～5回。高く上げることより、ほかの指を楽に床へ置くことを優先する。",
    "publicDescription": "小指を含む4本を床へ残し、親指だけを動かす練習。",
    "sourceIds": [
      "T02",
      "T03",
      "T05",
      "T07",
      "T08"
    ],
    "frames": [
      {
        "no": 1,
        "heading": "親指だけを上げる",
        "description": "親指を小さく上げ、他の4本と指の付け根・かかとを床へ残します。",
        "image": "/toe/frames/big_toe_lift_01.webp",
        "alt": "親指だけを上げる。親指を小さく上げ、他の4本と指の付け根・かかとを床へ残します。 右足をつま先側から見た図。画面右側が親指です。",
        "viewNote": "右足をつま先側から見た図。画面右側が親指です。",
        "colorLegend": [
          "#286A56：親指を上げる方向"
        ]
      }
    ]
  },
  {
    "id": "lesser_toe_lift",
    "no": 3,
    "nameJa": "小指を含む4本を上げる",
    "nameEn": "Lesser-toe lift（Toe Yoga）",
    "category": "医療機関の教材に掲載された足部運動",
    "steps": "目的：親指を置いたまま、第2～5趾を動かす感覚を練習する。\n\n開始姿勢：椅子に座り、足を膝の下へ。足裏を床につけ、親指を楽に接地する。\n\n1. 親指は床へ置いたままにする。\n2. 第2～5趾の4本をまとめて小さく上げる。\n3. ゆっくり下ろして指の力を抜く。\n4. 親指上げと交互に行ってもよい。\n\n呼吸：原資料に同期指定はない。自然呼吸で行う。（編集上の補足）\n\n指導のポイント：親指は床へ。小指も含めた4本をそっと上げる。",
    "benefit": "小指を含む4本を親指と別に動かす練習。MRI研究では小指側の筋も働き、4週間の練習では動作の主観的難しさが低下した。",
    "benefitNature": "筋活動実験・予備的RCT",
    "benefitSourceIds": [
      "T07",
      "T08"
    ],
    "research": "T07は4本上げを含む4運動で小指外転筋等の活動を確認した8人の実験。T08は24人・4週間の練習で動かしやすさが改善。小指1本だけの効果や転倒件数を検証した研究ではない。",
    "cautions": [
      "親指を強く押しつけず、踵と前足部を落ち着かせる。",
      "指を高く上げようとして足全体を反らさない。痛みが増せば中止する。"
    ],
    "dose": "UW教材は日中10回。NHSでは親指上げとの交互動作を各足2分。［T02 pp.1–2、T03 Toe Yoga］",
    "intro": "各足3～5回。小指が少し動くだけでも、無理に高さをそろえない。",
    "publicDescription": "親指を床へ残して4本を動かし、小指まで動きを確かめる。",
    "sourceIds": [
      "T02",
      "T03",
      "T05",
      "T07",
      "T08"
    ],
    "frames": [
      {
        "no": 1,
        "heading": "小指を含む4本を上げる",
        "description": "親指を床に置いたまま、小指を含む4本を小さく上げます。",
        "image": "/toe/frames/lesser_toe_lift_01.webp",
        "alt": "小指を含む4本を上げる。親指を床に置いたまま、小指を含む4本を小さく上げます。 右足をつま先側から見た図。画面右側が親指です。",
        "viewNote": "右足をつま先側から見た図。画面右側が親指です。",
        "colorLegend": [
          "#286A56：小指を含む4本を上げる方向"
        ]
      }
    ]
  },
  {
    "id": "foot_doming",
    "no": 4,
    "nameJa": "土踏まずを軽く持ち上げる",
    "nameEn": "Foot doming",
    "category": "医療機関の教材に掲載された足部運動",
    "steps": "目的：足指を丸めず、足のアーチを働かせる感覚を練習する。\n\n開始姿勢：椅子に座り、踵と前足部を床につける。足指は楽に伸ばしておく。\n\n1. 踵と足指の付け根を床へ置く。\n2. 足指を握り込まず、指の付け根を踵へ近づけるつもりで土踏まずを軽く持ち上げ、小さなドームを作る。\n3. 短く保った後、力を抜いて元へ戻す。\n\n呼吸：原資料に同期指定はない。保持中も自然に呼吸する。（編集上の補足）\n\n指導のポイント：小指の付け根も床へ。指は長く、土踏まずだけを少し上げる。",
    "benefit": "足のアーチを支える筋を働かせる練習。近い方法のショートフットで、筋活動と、継続練習後の姿勢安定性が研究されている。",
    "benefitNature": "医療教材・筋活動実験・下肢訓練と併用したRCT",
    "benefitSourceIds": [
      "T02",
      "T07",
      "T09"
    ],
    "research": "T07でショートフット後の足部内在筋の活動を確認。T09では高齢者の下肢筋力訓練へ週3回・8週間の足筋練習を加え、静的姿勢安定性等の改善を報告した。保持時間や負荷のある研究条件と、この短い導入は分けて考える。",
    "cautions": [
      "指を握り込まず、踵と前足部を床から浮かせない。［T03］",
      "小指の付け根も軽く接地し、足の外側へ傾けない。（編集上の補足）"
    ],
    "dose": "UW教材は練習群を日中10回。NHSは1回5秒、2分間、1日3回。［T02 pp.1–2、T03 Foot Doming］",
    "intro": "2～3秒を3回。足指が丸まる場合は、力を弱める。",
    "publicDescription": "足指を丸めず土踏まずを軽く持ち上げ、足裏の支え方を感じる。",
    "sourceIds": [
      "T02",
      "T03",
      "T05",
      "T07",
      "T09"
    ],
    "frames": [
      {
        "no": 1,
        "heading": "力を抜いて置く",
        "description": "かかとと指の付け根を床に残します。",
        "image": "/toe/frames/foot_doming_01.webp",
        "alt": "力を抜いて置く。かかとと指の付け根を床に残します。 足の内側から見た図。小指の付け根も床へ残します。",
        "viewNote": "足の内側から見た図。小指の付け根も床へ残します。",
        "colorLegend": [
          "#286A56：土踏まず",
          "#287EAD：床に残す踵と指の付け根",
          "#C46725：土踏まずを持ち上げる方向"
        ]
      },
      {
        "no": 2,
        "heading": "土踏まずを少し持ち上げる",
        "description": "足指を丸めず、緑の部分を少し上へ持ち上げます。",
        "image": "/toe/frames/foot_doming_02.webp",
        "alt": "土踏まずを少し持ち上げる。足指を丸めず、緑の部分を少し上へ持ち上げます。 足の内側から見た図。小指の付け根も床へ残します。",
        "viewNote": "足の内側から見た図。小指の付け根も床へ残します。",
        "colorLegend": [
          "#286A56：土踏まず",
          "#287EAD：床に残す踵と指の付け根",
          "#C46725：土踏まずを持ち上げる方向"
        ]
      }
    ]
  },
  {
    "id": "toe_spread_out",
    "no": 5,
    "nameJa": "小指と親指を広げて下ろす",
    "nameEn": "Toe-spread-out（TSO）",
    "category": "研究で用いられた足部運動",
    "steps": "目的：小指と親指を離す方向へ動かし、足の両端を接地する感覚を練習する。\n\n開始姿勢：入門版は椅子に座る。踵と足指の付け根を床につけ、足を安定させる。（座位は導入用の編集提案）\n\n1. 踵と足指の付け根を床へ残して、5本の足指を上げる。\n2. 小指を薬指から離す方向、足の外側へ広げながら床へ下ろす。\n3. 親指を第2趾から離す方向、足の内側へ広げながらゆっくり床へ下ろす。\n4. 足全体を傾けず、力を抜いて戻す。\n\n呼吸：研究手順に呼吸の指定はない。自然呼吸で行う。（編集上の補足）\n\n指導のポイント：踵と指の付け根は床へ。小指を外へ、親指を内へ。",
    "benefit": "小指側を含む足部内在筋を働かせ、足指を広げる動きを練習する。MRIでの筋活動、4週間の動作学習、装具併用での母趾角度等が研究されている。",
    "benefitNature": "筋活動実験・予備的RCT・装具併用RCT",
    "benefitSourceIds": [
      "T04",
      "T07",
      "T08"
    ],
    "research": "T07で小指側の筋の活動、T08の24人・4週間試験で指を広げる動作の遂行と動かしやすさを報告。T04は外反母趾の19～29歳24人・8週間、装具併用で母趾角度・母趾外転筋断面積を評価。各研究の手順には違いがあり、本教材はT04の順番を採用している。",
    "cautions": [
      "小指を広げるために足全体を外側へ倒さない。",
      "指を強く押し広げない。靴の中に十分な余裕がない場合は行わない。（編集上の補足）"
    ],
    "dose": "研究では1日20分・週4日・8週間。装具着用と定期的指導を併用。［T04 p.1020／PDF p.2］",
    "intro": "各足1～3回、楽なら2～3秒保つ。まず小指を離す方向が分かる範囲で行う。",
    "publicDescription": "小指と親指を広げて下ろし、足裏の両端に気づく練習。",
    "sourceIds": [
      "T04",
      "T05",
      "T07",
      "T08"
    ],
    "frames": [
      {
        "no": 1,
        "heading": "足指をすべて上げる",
        "description": "かかとと指の付け根を床へ残し、5本の足指を上げます。",
        "image": "/toe/frames/toe_spread_out_01.webp",
        "alt": "足指をすべて上げる。かかとと指の付け根を床へ残し、5本の足指を上げます。 右足をつま先側から見た図。画面左側が小指、右側が親指です。最後にすべての足指をゆっくり床へ戻します。",
        "viewNote": "右足をつま先側から見た図。画面左側が小指、右側が親指です。最後にすべての足指をゆっくり床へ戻します。",
        "colorLegend": [
          "#286A56：足指を動かす方向"
        ]
      },
      {
        "no": 2,
        "heading": "小指を広げて下ろす",
        "description": "小指を小指側へ広げ、そっと床へ下ろします。",
        "image": "/toe/frames/toe_spread_out_02.webp",
        "alt": "小指を広げて下ろす。小指を小指側へ広げ、そっと床へ下ろします。 右足をつま先側から見た図。画面左側が小指、右側が親指です。最後にすべての足指をゆっくり床へ戻します。",
        "viewNote": "右足をつま先側から見た図。画面左側が小指、右側が親指です。最後にすべての足指をゆっくり床へ戻します。",
        "colorLegend": [
          "#286A56：足指を動かす方向"
        ]
      },
      {
        "no": 3,
        "heading": "親指も広げて下ろす",
        "description": "親指も親指側へ広げて下ろします。中央の3本は上げたままです。",
        "image": "/toe/frames/toe_spread_out_03.webp",
        "alt": "親指も広げて下ろす。親指も親指側へ広げて下ろします。中央の3本は上げたままです。 右足をつま先側から見た図。画面左側が小指、右側が親指です。最後にすべての足指をゆっくり床へ戻します。",
        "viewNote": "右足をつま先側から見た図。画面左側が小指、右側が親指です。最後にすべての足指をゆっくり床へ戻します。",
        "colorLegend": [
          "#286A56：足指を動かす方向"
        ]
      }
    ]
  },
  {
    "id": "toe_awareness",
    "no": 6,
    "nameJa": "親指から小指へ感覚をたどる",
    "nameEn": "Toe awareness（Yoga Nidra excerpt）",
    "category": "NIOS・MDNIY掲載のヨーガ・ニドラーからの部分実践",
    "steps": "目的：動かすことを休み、左右の足指一つずつへ注意を向ける。\n\n開始姿勢：原典はシャヴァーサナ。仰向けで体を楽にし、静かに目を閉じる。\n\n1. 足指は動かさず、体の緊張をゆるめる。\n2. 右足の親指、第2趾、第3趾、第4趾、小指へ順に注意を向ける。\n3. 左足も同じ順序でたどる。\n4. 両足裏へ注意を広げ、静かにひと呼吸する。\n\n呼吸：原典の導入は深呼吸し、吐きながら力を抜く。各指への注意に呼吸同期の指定はない。短い部分実践では自然呼吸を用いる。（一部編集）\n\n指導のポイント：右の小指、左の小指。動かさず、そこにあることを感じる。",
    "benefit": "小指まで1本ずつ注意を向け、足先の感覚を観察する練習。NIOSとMDNIYのヨーガ・ニドラーに、この注意巡回が掲載されている。",
    "benefitNature": "公的ヨガ教材の実践手順",
    "benefitSourceIds": [
      "T01",
      "T12"
    ],
    "research": "ヨーガ・ニドラーの一部分を取り出した感覚への注意。全プロトコルの効用や、足指の筋力強化を示すものとしては扱わない。",
    "cautions": [
      "何もはっきり感じなくても、無理に感覚を作ろうとしない。（編集上の補足）",
      "電車内では座位・開眼へ変更し、周囲への注意を保つ。仰向けのヨーガ・ニドラー全体として案内しない。（編集上の補足）"
    ],
    "dose": "足指部分だけの秒数・回数は指定されていない。原典は足裏・脚・手・体幹等へ続く全身の実践。［T01 印刷p.122／PDF p.136］",
    "intro": "左右を1巡、約30～60秒。座位に変える場合は足を床へ置き、目を開けたままでもよい。",
    "publicDescription": "親指から小指まで1本ずつ注意を向け、足先の感覚を静かに確かめる。",
    "sourceIds": [
      "T01",
      "T12"
    ],
    "frames": [
      {
        "no": 1,
        "heading": "親指から小指へ感覚をたどる",
        "description": "足は動かさず、親指から小指まで一本ずつ注意を向けます。右足の次は左足へ。",
        "image": "/toe/frames/toe_awareness_01.webp",
        "alt": "親指から小指へ感覚をたどる。足は動かさず、親指から小指まで一本ずつ注意を向けます。右足の次は左足へ。 右足を甲側から見た図。画面左側が親指、右側が小指です。",
        "viewNote": "右足を甲側から見た図。画面左側が親指、右側が小指です。",
        "colorLegend": []
      }
    ]
  }
];

export const TOE_COURSES: ToeCourse[] = [
  {
    "id": "train",
    "title": "電車yoga",
    "subtitle": "座って約1分",
    "purpose": "座っている時間に、靴の中で小さく動かし足裏の感覚を確かめる。",
    "environment": "座席に安定して座り、靴を履いた両足を床へ。目は開けたまま。",
    "basis": "移動中に使いやすく編集したコース。電車内での有効性を検証した試験は、本資料の根拠に含まれない。",
    "cautions": [
      "靴の中に余裕があるときだけ、小さな動きで行う。",
      "立位では手すり等を保持し、両足接地のまま感覚の注意だけにする。"
    ],
    "note": "秒数は進行の目安。指の動きを急がせず、難しい動作は省略する。",
    "closing": "両足を楽に置き、周囲へ注意を戻す。",
    "parts": [
      {
        "title": "足裏の3点を感じる",
        "how": "踵、親指の付け根、小指の付け根が床を感じる場所を確かめる。",
        "adjust": "原典の仰向けでの足指巡回を、座位・開眼・靴を履いた足裏3点の感覚確認へ変更。",
        "sec": 15,
        "practiceId": "toe_awareness"
      },
      {
        "title": "親指を小さく動かす",
        "how": "靴に余裕があれば親指だけを2～3回、小さく上げ下げする。",
        "adjust": "靴の中で小さく行う。難しければ動作を省く。",
        "sec": 15,
        "practiceId": "big_toe_lift"
      },
      {
        "title": "4本を小さく動かす",
        "how": "親指を置き、小指を含む4本を2～3回、小さく上げ下げする。",
        "adjust": "足裏の位置は保つ。動きを感じるだけでもよい。",
        "sec": 15,
        "practiceId": "lesser_toe_lift"
      },
      {
        "title": "小指と足裏を感じる",
        "how": "指の力を抜き、右の小指、左の小指、両足裏へ注意を向ける。",
        "adjust": "原典の足指を順にたどる方法から、座位・開眼で左右の小指と足裏を感じる部分実践へ変更。",
        "sec": 15,
        "practiceId": "toe_awareness"
      }
    ],
    "standing": "立っているときは手すり・つり革を保持し、両足を床に置いたまま足裏の感覚を確かめる。指の運動、踵上げ、片脚立ちは行わない。"
  },
  {
    "id": "wakagaeri",
    "title": "若返り Yoga",
    "subtitle": "足づくり約3分",
    "purpose": "足指を動かす練習を習慣にし、脚力やバランスの練習へつなぐ。",
    "environment": "自宅の安定した椅子で、両足を床へ。無理に全種目を行う必要はない。",
    "basis": "『若返り』は企画名。転倒予防の根拠は歩行・バランス・機能訓練・筋力訓練等の運動全体にあり、この足指コース単独の若返りや転倒減少を確認したものではない。［T06］",
    "cautions": [
      "足指の準備後は、本人に合った脚力・歩行・バランスの練習へつなげる。",
      "立つときに不安があれば、椅子や手すりを使う。"
    ],
    "note": "秒数は進行の目安。指の動きを急がせず、難しい動作は省略する。",
    "closing": "足裏の感覚を確かめたら、自分に合った脚力やバランスの練習へ。",
    "parts": [
      {
        "title": "左右の小指を感じる",
        "how": "足裏を床に置き、左右の小指の位置を感じる。",
        "adjust": "原典の仰向けでの足指巡回から、座位で左右の小指の位置を感じる導入へ変更。",
        "sec": 15,
        "practiceId": "toe_awareness"
      },
      {
        "title": "足指を曲げ伸ばす",
        "how": "足裏を床に置いたまま、足指だけを小さく3～5回曲げ伸ばしする。",
        "adjust": "原典の長座から、椅子での小さな動きへ変更。",
        "sec": 25,
        "practiceId": "padanguli_naman"
      },
      {
        "title": "親指だけ上げる",
        "how": "親指だけを数回上げ、ゆっくり戻す。",
        "adjust": "回数より動かし分けを優先。",
        "sec": 25,
        "practiceId": "big_toe_lift"
      },
      {
        "title": "小指を含む4本を上げる",
        "how": "小指を含む4本を数回上げ、ゆっくり戻す。",
        "adjust": "親指は楽に床へ。",
        "sec": 25,
        "practiceId": "lesser_toe_lift"
      },
      {
        "title": "土踏まずを軽く上げる",
        "how": "指を丸めず土踏まずを軽く上げ、2～3秒で戻す動きを3回ほど。",
        "adjust": "保持時間と回数は導入用の目安。",
        "sec": 30,
        "practiceId": "foot_doming"
      },
      {
        "title": "小指と親指を広げる",
        "how": "小指を外へ、親指を内へ広げて下ろす。各足1～2回、動く範囲で行う。",
        "adjust": "研究の運動量から減らした動作練習。",
        "sec": 30,
        "practiceId": "toe_spread_out"
      },
      {
        "title": "5本の足指を順に感じる",
        "how": "指の力を抜き、左右の親指から小指まで順番に感じる。",
        "adjust": "原典の仰向けから座位・開眼へ変更。足指巡回だけを取り出した部分実践。",
        "sec": 30,
        "practiceId": "toe_awareness"
      }
    ]
  },
  {
    "id": "balance",
    "title": "バランスポーズ前",
    "subtitle": "約90秒",
    "purpose": "小指の付け根を含む接地を感じ、立位のポーズへ移る準備をする。",
    "environment": "最初は椅子に座る。最後に支えを使いながら、安定した床で両足立ちへ。",
    "basis": "既存の動作を組み合わせた1～2分の導入案。ポーズ直前に行うことで直ちにバランスが改善するという検証ではない。",
    "cautions": [
      "足の外縁だけへ体重を寄せず、踵・親指の付け根・小指の付け根の接地を感じる。",
      "揺れる乗り物ではバランスポーズへ移行しない。"
    ],
    "note": "秒数は進行の目安。指の動きを急がせず、難しい動作は省略する。",
    "closing": "足裏が落ち着いたら、壁や椅子の支えを用意してバランスポーズへ進む。",
    "parts": [
      {
        "title": "足裏の3点を感じる",
        "how": "座って踵・親指の付け根・小指の付け根の接地を感じる。",
        "adjust": "原典の仰向けでの足指巡回を、座位で足裏3点の接地を感じる方法へ変更。",
        "sec": 15,
        "practiceId": "toe_awareness"
      },
      {
        "title": "親指と4本を交互に上げる",
        "how": "親指だけ、次に4本だけを上げる動きを2回ほど交互に行う。",
        "adjust": "短い導入へ回数を調整。",
        "sec": 20,
        "practiceId": "big_toe_lift"
      },
      {
        "title": "土踏まずを上げてゆるめる",
        "how": "指を丸めず土踏まずを軽く上げ、すぐにゆるめる動きを2～3回。",
        "adjust": "力まず感覚を確かめる。",
        "sec": 20,
        "practiceId": "foot_doming"
      },
      {
        "title": "小指と親指を広げる",
        "how": "小指と親指を広げて床へ戻す動きを1～2回。",
        "adjust": "踵と前足部の接地を保つ。",
        "sec": 20,
        "practiceId": "toe_spread_out"
      },
      {
        "title": "両足で立ち、接地を確かめる",
        "how": "支えを使って両足で立ち、足裏の3か所を感じる。足の外側へ偏らず、呼吸を続ける。",
        "adjust": "原典の仰向けでの足指巡回を、支えのある両足立ち・開眼で足裏3点を感じる方法へ変更。",
        "sec": 15,
        "practiceId": "toe_awareness"
      }
    ]
  }
];

export const getToeSource = (id: string) => TOE_SOURCES.find((s) => s.id === id);
export const getToePractice = (id: string | null | undefined) => TOE_PRACTICES.find((p) => p.id === id);
export const toeCourseTotalSec = (course: ToeCourse) => course.parts.reduce((sum, p) => sum + p.sec, 0);

/** 電車yogaの最初のステップで使うコース。 */
export const TRAIN_TOE_COURSE: ToeCourse & { standing: string } = TOE_COURSES[0] as ToeCourse & { standing: string };
export const TRAIN_TOE_TOTAL_SEC = toeCourseTotalSec(TRAIN_TOE_COURSE);

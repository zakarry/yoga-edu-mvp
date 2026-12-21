// ムドラ22種。大橋さん作成の「YOGA AI ムドラ22種」（資料確認日 2026年12月13日）のExcelから機械的に取り込んだもの。
// 文面は資料のまま。「編集注」は公開しない欄なので取り込んでいない。
// 効用は「資料に記載された伝統的な説明」であり、研究で確かめられた効果ではない（各項目の research を必ず一緒に表示する）。

/**
 * 2026-12-21: url を任意にした。印刷書籍だけで確認した出典（QCIのLevel I公式ガイド、
 * 『ムドラ全書』）を、URLを作らずにISBNと印刷ページで示すため。url が無いものは
 * リンクにせず、書名とISBNを文字で出す。
 */
export interface MudraSource { id: string; publisher: string; title: string; url?: string; isbn?: string }
export interface MudraBenefit { text: string; nature: string; sourceIds: string[]; ref: string }
export interface MudraCaution { text: string; nature: string; sourceIds: string[] }
export type MudraUse = 'breath' | 'meditation' | 'asana' | 'stage' | 'quiet' | 'stage-traditional' | 'alone';

export interface Mudra {
  id: string; no: number; nameJa: string; nameEn: string; aliases: string[];
  shape: string; practice: string; benefits: MudraBenefit[]; research: string;
  cautions: MudraCaution[]; time: string; publicDescription: string; sourceIds: string[]; image: string;
  /** どの場面で使うか。各ムドラの手順・効用の記載だけで分けている。 */
  uses: MudraUse[];
  /**
   * 2026-12-20: 図のすぐ下に出す、採用した型の断り書き。
   * 同じ名前でも資料によって手の型が違うことがあるため、この図鑑がどの資料の型を
   * 載せているのかを、図と並べて読めるようにする。注意事項の中に埋もれていると、
   * 図を見てから手を組む人には届かない。
   */
  adoptedForm?: string;
}

export const MUDRA_SOURCES: MudraSource[] = [
  {
    "id": "S01",
    "publisher": "MDNIY公式サイト掲載／Government of India",
    "title": "Common Yoga Protocol Brochure",
    "url": "https://yogamdniy.nic.in/ckfinder/userfiles/files/CYPBrochure%28E%29%281%29.pdf"
  },
  {
    "id": "S02",
    "publisher": "Morarji Desai National Institute of Yoga（MDNIY）／Ministry of Ayush",
    "title": "Consumer Information on Proper Use of Yoga",
    "url": "https://yogamdniy.nic.in/files/pdf/Consumer-Information-on-Proper-Use-of-Yoga.pdf"
  },
  {
    "id": "S03",
    "publisher": "Ministry of Ayush, Government of India",
    "title": "Common Yoga Protocol 2026",
    "url": "https://yoga.ayush.gov.in/uploads/assets/cyp/CYP_Book_English_2026.pdf"
  },
  {
    "id": "S04",
    "publisher": "Publications Division, Ministry of Information and Broadcasting, Government of India",
    "title": "Yojana, June 2023",
    "url": "https://www.publicationsdivision.nic.in/journals/Journalarchives/Yojana/Yojana-English/2023/June/Yojana_2023_June_pdf.pdf#page=26"
  },
  {
    "id": "S05",
    "publisher": "Yoga Certification Board（YCB）公式サイト",
    "title": "Surya Namaskar",
    "url": "https://yogacertificationboard.nic.in/bulkyp/suryanamaskar.php"
  },
  {
    "id": "S06",
    "publisher": "Morarji Desai National Institute of Yoga（MDNIY）",
    "title": "Yoga for Adolescents",
    "url": "https://www.yogamdniy.nic.in/files/pdf/YogaAdolescents.pdf"
  },
  {
    "id": "S07",
    "publisher": "National Institute of Technology Warangal (NIT Warangal)",
    "title": "Yoga for Vasudhaiva Kutumbakam / Mudras for Pranayama and Meditation",
    "url": "https://nitw.ac.in/api/static/files/yogabook_2025-4-24-10-53-50.pdf"
  },
  {
    "id": "S08",
    "publisher": "Alagappa University",
    "title": "Alagappa University: Scientific Approaches of Yoga",
    "url": "https://mis.alagappauniversity.ac.in/siteAdmin/dde-admin/uploads/1/__Diploma_PG%20DIPLOMA_Yoga_426%2013_Scientific%20Approaches%20of%20Yoga_Binder_8979.pdf"
  },
  {
    "id": "S09",
    "publisher": "National Institute of Open Schooling (NIOS)",
    "title": "Yoga Teachers’ Training Programme, Course Code 498-499, Practical Manual - Practical No.35 Mudra (Hast Mudra)",
    "url": "https://cdn.nios.ac.in/cms/documents/2022/Oct/03/YTTP-Practical.pdf"
  },
  {
    "id": "S10",
    "publisher": "National Institute of Open Schooling (NIOS)",
    "title": "NIOS: Physical Education and Yog (373), Book-2, Lesson22 Mudra and Bandha (2019)",
    "url": "https://digital.nios.ac.in/content/373en/Book-2-373.pdf"
  },
  {
    "id": "S11",
    "publisher": "National Instructional Media Institute (NIMI) / Directorate General of Training (DGT)",
    "title": "NIMI/DGT: Cosmetology (CITS), Trade Practical, Exercise16 (2024)",
    "url": "https://bharatskills.gov.in/pdf/E_Books/CITS/163/English/Cosmetology%20%28Trade%20Practical%29.pdf"
  },
  {
    "id": "S12",
    "publisher": "National Institute of Open Schooling (NIOS)",
    "title": "NIOS: Physical Education and Yog, Practical31 Hasta Mudra",
    "url": "https://digital.nios.ac.in/content/373en/Pract/31/files/basic-html/page2.html"
  },
  {
    "id": "S13",
    "publisher": "Jain Vishva Bharati Institute (Deemed University), Ladnun - Directorate of Distance Education",
    "title": "M.A./M.Sc. Yoga and Science of Living - Practical Book (Hindi) / जीवन विज्ञान प्रायोगिक",
    "url": "https://www.jvbi.ac.in/pdf/menu/distance/SLM/MA-MSc-Yoga-SOL-Practical-Book-(Hindi).pdf?d=1"
  },
  {
    "id": "S14",
    "publisher": "Prachya Vidyapith / Sajjan Mani Granthmala",
    "title": "Hindu Mudrao Ki Upayogita Chikitsa Aur Sadhna Ke Sandarbh Me",
    "url": "https://jainqq.org/booktext/Hindu_Mudrao_Ki_Upayogita_Chikitsa_Aur_Sadhna_Ke_Sandarbh_Me/006255"
  },
  {
    "id": "S15",
    "publisher": "National Book Trust, India - Ministry of Education, Government of India",
    "title": "NBT Newsletter, August 2021, Vol.39 No.8 - Excerpts: Grow with Yoga",
    "url": "https://www.nbtindia.gov.in/writereaddata/attachment/monday-august-2-202110-59-01-amaugust-2021.pdf"
  },
  {
    "id": "S16",
    "publisher": "Vardhman Mahaveer Open University（VMOU）公式配布教材／作成 SIGFA Solutions",
    "title": "Certificate in Memory Enhancement Science, Paper 3, Practical of Psycho Neurobics",
    "url": "https://assets.vmou.ac.in/CMES03"
  },
  {
    "id": "S17",
    "publisher": "American Heart Association",
    "title": "Warning Signs of a Heart Attack",
    "url": "https://www.heart.org/en/health-topics/heart-attack/warning-signs-of-a-heart-attack"
  },
  {
    "id": "S19",
    "publisher": "Quality Council of India（QCI）認証スキーム向け公式ガイドブック",
    "title": "Certification of Yoga Professionals — Official Guidebook, For Level I (Instructor)",
    "isbn": "978-81-8323-183-1"
  },
  {
    "id": "S20",
    "publisher": "ガイアブックス",
    "title": "ムドラ全書（ジョゼフ・ルペイジ／リリアン・ルペイジ著、小浜杳訳）",
    "url": "https://www.gaiajapan.co.jp/books/bodywork/yoga_pilates/4556/",
    "isbn": "978-4-86654-015-3"
  },
  {
    "id": "S18",
    "publisher": "National Institute on Deafness and Other Communication Disorders（NIDCD）, NIH",
    "title": "Sudden Deafness",
    "url": "https://www.nidcd.nih.gov/health/sudden-deafness"
  }
];

export const MUDRAS: Mudra[] = [
  {
    "id": "jnana",
    "no": 1,
    "nameJa": "ジュニャーナ・ムドラ",
    "nameEn": "Jnana Mudra",
    "aliases": [
      "Gyan Mudra",
      "Gyana Mudra"
    ],
    "shape": "親指と人差し指の先を軽く合わせて輪を作り、残り3本の指を力まず伸ばしてそろえる。手の甲を太ももに置き、掌を上に向ける。",
    "practice": "楽な座位で親指と人差し指の先を合わせて輪を作り、残り3本の指はそろえて、力を抜いて伸ばす。掌を上に向けて太ももに置き、腕と肩を緩める。採用したCYP Brochureの瞑想の節は、ジュニャーナ・ムドラかディヤーナ・ムドラを用いると記している。［S01 p.20］",
    "benefits": [
      {
        "text": "MDNIYは、心を落ち着け、集中・注意を助ける手印として紹介している。",
        "nature": "教材に記載された作用",
        "sourceIds": [
          "S02"
        ],
        "ref": "印刷p.135／PDF p.146"
      },
      {
        "text": "知恵や直観を表す伝統的な意味を持つ。資料は記憶・認知への作用にも言及するが、この欄では臨床試験による裏付けを示していない。",
        "nature": "伝統的説明・研究による検証は別途必要",
        "sourceIds": [
          "S02"
        ],
        "ref": "印刷pp.135・150／PDF pp.146・161"
      }
    ],
    "research": "ここで確認した教材の作用説明は、ジュニャーナ単独の比較試験の結果ではない。CYPが説明する瞑想全体の効果を、指の形だけの効果に置き換えない。",
    "cautions": [
      {
        "text": "肩と腕を緩めて行う。",
        "nature": "原典",
        "sourceIds": [
          "S01",
          "S03"
        ]
      },
      {
        "text": "指先を強く押し付けず、指や手首に痛みが出たら手をほどく。",
        "nature": "編集上の実践補足",
        "sourceIds": []
      }
    ],
    "time": "ムドラ単独の分数指定はない。CYPの瞑想では、無理なく続けられる範囲で座ると説明している。",
    "publicDescription": "親指と人差し指の先を軽く合わせて輪を作り、残り3本の指を力まず伸ばします。手の甲を太ももに置き、掌を上に向けます。本図鑑では、AYUSHのCommon Yoga Protocolに沿った型を紹介します。",
    "adoptedForm": "流派・教材によって、名称と掌の向き、指の接触位置が異なる場合があります。",
    "sourceIds": [
      "S01",
      "S02",
      "S03"
    ],
    "image": "/mudra/mudra-jnana.webp",
    "uses": ["meditation", "stage"]
  },
  {
    "id": "chin",
    "no": 2,
    "nameJa": "チン・ムドラ",
    "nameEn": "Chin Mudra",
    "aliases": [],
    "shape": "親指と人差し指の先を軽く合わせて輪を作り、中指・薬指・小指を力まず伸ばしてそろえる。掌を下に向けて膝や太ももに置く。",
    "practice": "楽な座位で、親指と人差し指の先を軽く合わせて輪を作る。中指・薬指・小指は力まず伸ばす。掌を下に向けて膝や太ももに置き、指先を強く押し合わせない。採用したQCIのガイドは、ジュニャーナの手形を説明したうえで、同じ手形を掌下にするとチンと呼ぶと記している。［S19 印刷p.177］",
    "benefits": [
      {
        "text": "MDNIYの用語集は、チンを『意識』に関わる手印と定義している。ただしそこでの手の形は人差し指を親指の根元に添える別の型で、本図鑑が採用した図の根拠ではない。採用箇所に、チン固有の健康効果の記載はない。",
        "nature": "別の資料での定義・採用型とは手の形が異なる",
        "sourceIds": [
          "S02"
        ],
        "ref": "印刷pp.62・148／PDF pp.73・159"
      }
    ],
    "research": "今回の変更は、採用する型を資料に合わせてそろえた編集である。QCIの該当ページからも、手形単独の治療効果は評価できない。名称が同じでも資料によって手の形と掌の向きが異なるため、名称だけで効用を移し替えない。",
    "cautions": [
      {
        "text": "指先を強く押し合わせず、指や手首を無理のない位置に保つ。",
        "nature": "編集上の実践補足",
        "sourceIds": []
      },
      {
        "text": "QCIガイドの該当本文は公開転載で確認し、書名・ISBN・出版の関係を出版社公式カタログで照合した。QCI公式サイトから該当ページを取得したものではない。",
        "nature": "出典の確認方法",
        "sourceIds": [
          "S19"
        ]
      },
      {
        "text": "図は『ムドラ全書』項目83の図を作画の参考にしている。採用した手形と掌を下に向ける型の根拠はQCIのガイドで、役割が異なる。83は項目番号で、ページ番号ではない。",
        "nature": "図の作画参考",
        "sourceIds": [
          "S20"
        ]
      },
      {
        "text": "同じ名前で、人差し指を親指の根元に添える型もある（MDNIYの用語集）。MDNIY公式サイト掲載のPOISE誌には、チンを掌上とする用例もある。資料によって手の形と掌の向きが異なる。",
        "nature": "別型・別用例の確認",
        "sourceIds": [
          "S02"
        ]
      }
    ],
    "adoptedForm": "本図鑑では、QCIのLevel I公式ガイドに記載された、親指と人差し指の先を合わせて掌を下に向ける型を紹介しています。流派・教材によって、名称と掌の向き、指の接触位置が異なる場合があります。",
    "time": "採用したQCIの該当ページに、分数・呼吸比率・回数の指定は確認していない。［S19 印刷p.177］",
    "publicDescription": "親指と人差し指の先を軽く合わせて輪を作り、残り3本の指を力まず伸ばします。掌を下に向けて膝や太ももに置きます。本図鑑では、QCIのLevel I公式ガイドに記載された、掌を下に向ける型を紹介します。",
    "sourceIds": [
      "S19",
      "S20",
      "S02"
    ],
    "image": "/mudra/mudra-chin.webp",
    "uses": ["breath", "meditation", "quiet"]
  },
  {
    "id": "dhyana",
    "no": 3,
    "nameJa": "ディヤーナ・ムドラ",
    "nameEn": "Dhyana Mudra",
    "aliases": [],
    "shape": "両方の掌を上向きにして、左手の上に右手を重ね、両親指の先を軽く合わせる。",
    "practice": "左手を掌が上になるように膝上の下腹部前へ置き、右手も掌を上にして左手の上へ重ねる。両親指の先を軽く合わせ、肩と腕の力を抜いて呼吸に注意を向ける。Yojanaの図と本文に沿う型。［S04 p.26、S03 p.47］",
    "benefits": [
      {
        "text": "Yojanaの解説は、心の平穏と静けさを助ける瞑想の手印として紹介している。",
        "nature": "公的刊行物に掲載された実践解説",
        "sourceIds": [
          "S04"
        ],
        "ref": "印刷p.26／PDF p.26のDhyana Mudra図解"
      },
      {
        "text": "MDNIYは、思考のざわつきを静め、集中・注意を助けるものと説明している。",
        "nature": "教材に記載された作用",
        "sourceIds": [
          "S02"
        ],
        "ref": "印刷p.136／PDF p.147"
      }
    ],
    "research": "ここで示すのは教材・実践解説の記載。両手を重ねる形だけを比較した臨床効果は、この資料から判定できない。座位、呼吸への注意、瞑想を含む実践全体と区別する。",
    "cautions": [
      {
        "text": "肩と腕を緩め、楽な座位で行う。",
        "nature": "原典",
        "sourceIds": [
          "S03",
          "S04"
        ]
      },
      {
        "text": "親指を突っ張らせたり、重ねた手を強く押したりしない。",
        "nature": "編集上の実践補足",
        "sourceIds": []
      }
    ],
    "adoptedForm": "このページでは、『Yojana』2023年6月号p.26に掲載された、左手の上に右手を重ね、両親指の先を軽く合わせる型を紹介しています。中央で指を組み合わせる別の型をディヤーナと呼ぶ資料もあり、同じ名前でも構成が異なります。",
    "time": "手形単独の分数指定はない。CYPは瞑想を無理なく続けられる範囲で行うと説明する。［S03 p.47］",
    "publicDescription": "両掌を上向きに重ね、親指の先を合わせる瞑想の手の形です。資料では、心の静けさや集中を助けるものとして紹介されています。",
    "sourceIds": [
      "S04",
      "S03",
      "S02"
    ],
    "image": "/mudra/mudra-dhyana.webp",
    "uses": ["meditation", "stage"]
  },
  {
    "id": "namaskara",
    "no": 4,
    "nameJa": "ナマスカーラ・ムドラ",
    "nameEn": "Namaskara Mudra",
    "aliases": [],
    "shape": "左右の掌を胸の前で合わせ、指を上に向ける。",
    "practice": "太陽礼拝の開始姿勢では立位で胸の前に両掌を合わせ、指を上に向け、自然に呼吸する。最終姿勢でも胸前の合掌へ戻る。［S05 手順1・12］",
    "benefits": [
      {
        "text": "太陽礼拝の始まりと終わりに用いる胸前合掌。YCBの採用箇所では、自然呼吸を伴う準備・終結の姿勢として示される。手形だけの独立した健康効果は示されていない。",
        "nature": "実践上の役割",
        "sourceIds": [
          "S05",
          "S06"
        ],
        "ref": "S05 手順1・12、S06 印刷pp.43・47／PDF pp.54・58"
      }
    ],
    "research": "太陽礼拝は全身の複数の姿勢と呼吸からなる。太陽礼拝全体の研究や教材上の効用を、この合掌だけの効果として扱わない。",
    "cautions": [
      {
        "text": "掌を合わせる圧を軽くし、肩や手首を無理に曲げない。",
        "nature": "編集上の実践補足",
        "sourceIds": []
      },
      {
        "text": "太陽礼拝全体を実践する場合は、各姿勢の注意事項も確認する。",
        "nature": "原典",
        "sourceIds": [
          "S05"
        ]
      }
    ],
    "time": "YCBは自然呼吸を指定する。手形だけの保持時間・実践分数は指定されていない。［S05 手順1・12］",
    "publicDescription": "胸の前で左右の掌を合わせる形です。YCBの太陽礼拝では、自然に呼吸しながら、始まりと終わりの姿勢に用います。",
    "sourceIds": [
      "S05",
      "S06"
    ],
    "image": "/mudra/mudra-namaskara.webp",
    "uses": ["asana"]
  },
  {
    "id": "nasagra",
    "no": 5,
    "nameJa": "ナーサーグラ・ムドラ",
    "nameEn": "Nasagra Mudra",
    "aliases": [
      "Nasikagra Mudra",
      "Nasika Mudra"
    ],
    "shape": "右手の人差し指と中指を折り、右親指を右鼻孔、右薬指と小指を左鼻孔に添える。",
    "practice": "右手の人差し指・中指を折り、右親指を右鼻孔、右薬指・小指を左鼻孔の切替に使う。CYPの呼吸例は、左から吸う→右から吐く→右から吸う→左から吐く、で1巡。左手は膝上のジュニャーナ・ムドラ。［S03 p.41］",
    "benefits": [
      {
        "text": "左右の鼻孔を切り替える呼吸を行うための手の位置として用いる。",
        "nature": "実践上の役割",
        "sourceIds": [
          "S02",
          "S03"
        ],
        "ref": "S02 印刷p.152／PDF p.163、S03 印刷p.41／PDF p.56"
      },
      {
        "text": "MDNIYは心や感情の落ち着き、伝統的なエネルギーの調和と結び付けて説明する。CYPは、この手形を使うナーディー・ショーダナ全体について、静けさ・集中・ストレス軽減を紹介する。",
        "nature": "伝統的説明・併用する呼吸法全体の教材記載",
        "sourceIds": [
          "S02",
          "S03"
        ],
        "ref": "S02 印刷p.135／PDF p.146、S03 印刷p.42／PDF p.57"
      }
    ],
    "research": "呼吸の切替を助ける機能と、呼吸法全体についての効果を区別する。引用箇所にはナーサーグラの指の配置だけを比較した臨床試験の結果は示されていない。",
    "cautions": [
      {
        "text": "呼吸を強制したり制限したりしない。鼻孔を押す圧を軽くし、切替は手首の穏やかな動きで行う。",
        "nature": "原典",
        "sourceIds": [
          "S03",
          "S07"
        ]
      },
      {
        "text": "この基本例に息止めを追加しない。鼻詰まりで無理なく通気できないときは無理に続けない。",
        "nature": "編集上の実践補足",
        "sourceIds": []
      }
    ],
    "time": "CYPではナーディー・ショーダナを5巡。初心者は吸気と呼気を同じ長さとし、呼吸を無理に伸ばさない。これは呼吸法の回数で、ムドラ単独の保持時間ではない。［S03 pp.41–42］",
    "publicDescription": "鼻孔を切り替える呼吸で用いる右手の形です。親指と薬指・小指で軽く鼻孔を調節し、落ち着いて呼吸を観察する実践を支えます。",
    "sourceIds": [
      "S03",
      "S02",
      "S07"
    ],
    "image": "/mudra/mudra-nasagra.webp",
    "uses": ["breath", "stage"]
  },
  {
    "id": "shanmukhi",
    "no": 6,
    "nameJa": "シャンムキー・ムドラ",
    "nameEn": "Shanmukhi Mudra",
    "aliases": [],
    "shape": "親指を耳、人差し指を閉じた目元、中指を鼻の脇、薬指と小指を口元に添え、鼻を塞がない。",
    "practice": "目を閉じ、親指を耳、人差し指を目元、中指を鼻の脇、薬指・小指を口元に添える。鼻を塞がずに吸い、低く安定した蜂の羽音のようなハミングで吐く。CYPのブラーマリーType 2に沿う。［S03 pp.45–46］",
    "benefits": [
      {
        "text": "MDNIYは、注意を内側に向けて集中を育て、瞑想へ向かうための手印として説明する。",
        "nature": "教材に記載された作用・実践目的",
        "sourceIds": [
          "S02"
        ],
        "ref": "印刷p.135／PDF p.146"
      },
      {
        "text": "CYPは、シャンムキーを使うブラーマリーについて、ストレスや高ぶりを和らげ、心を落ち着け、集中・瞑想の準備となると紹介する。",
        "nature": "ハミングを含む呼吸法全体の教材記載",
        "sourceIds": [
          "S03"
        ],
        "ref": "印刷pp.45–46／PDF pp.60–61"
      }
    ],
    "research": "ブラーマリーには呼吸とハミングが含まれる。教材にある作用やブラーマリーの研究を、顔に指を添える手形単独の効果に置き換えない。",
    "cautions": [
      {
        "text": "鼻または耳に感染症があるときは実践を避ける。CYPのこの型では鼻を塞がない。",
        "nature": "原典",
        "sourceIds": [
          "S03"
        ]
      },
      {
        "text": "眼球を押さえず、顔に強い圧をかけない。位置と圧を指導者と確認する。",
        "nature": "編集上の実践補足",
        "sourceIds": []
      }
    ],
    "time": "CYPはブラーマリーを5巡としている。手形を15分保持するという指定ではない。［S03 p.45］",
    "publicDescription": "顔に指を軽く添えて注意を内側へ向ける手の形です。CYPでは鼻を塞がず、ハミングを伴うブラーマリーの一つの方法として紹介されています。",
    "sourceIds": [
      "S03",
      "S02"
    ],
    "image": "/mudra/mudra-shanmukhi.webp",
    "uses": ["breath", "stage"]
  },
  {
    "id": "chinmaya",
    "no": 7,
    "nameJa": "チンマヤ・ムドラ",
    "nameEn": "Chinmaya Mudra",
    "aliases": [
      "Cinmaya Mudra"
    ],
    "shape": "両手の親指と人差し指の先を合わせ、残りの3指を掌へ曲げて、手を太ももに置く。",
    "practice": "両手の親指と人差し指の先を合わせ、中指・薬指・小指を掌へ曲げる。手を太ももに置き、肘を曲げて腕を緩める。NIT Warangalは呼吸法・瞑想に用いる手のムドラとして掲載している。［S07 p.37］",
    "benefits": [
      {
        "text": "Alagappa大学の教材は、『気づき』の手印として、心身の健康を支える実践と説明している。具体的な効果量や疾病別の成績はこの項には記載されていない。",
        "nature": "大学教材に記載された一般的作用",
        "sourceIds": [
          "S08"
        ],
        "ref": "印刷p.61／PDF p.72"
      }
    ],
    "research": "採用した大学教材は実践の紹介であり、チンマヤ単独の健康効果を比較試験で示した報告ではない。『心身の健康』という説明から特定の病気の改善を導かない。",
    "cautions": [
      {
        "text": "肘を曲げ、腕を緩めた位置に保つ。",
        "nature": "原典",
        "sourceIds": [
          "S07"
        ]
      },
      {
        "text": "曲げた3指を掌に強く食い込ませず、指先の輪も軽く保つ。",
        "nature": "編集上の実践補足",
        "sourceIds": []
      }
    ],
    "time": "採用したNIT Warangal・Alagappa大学の該当項に、分数・呼吸比率・回数の指定はない。［S07 p.37、S08 p.61］",
    "publicDescription": "親指と人差し指で輪をつくり、残り3指を掌へ曲げる手の形です。大学教材では、呼吸法や瞑想で用いる『気づき』の手印として紹介されています。",
    "sourceIds": [
      "S07",
      "S08"
    ],
    "image": "/mudra/mudra-chinmaya.webp",
    "uses": ["breath", "meditation"]
  },
  {
    "id": "adi",
    "no": 8,
    "nameJa": "アーディ・ムドラ",
    "nameEn": "Adi Mudra",
    "aliases": [],
    "shape": "親指を掌へ折り込み、その上から残りの4指を巻いて握り、両拳を太ももに置く。",
    "practice": "親指を掌へ折り込み、残り4指をその上から軽く巻く。両拳を太ももに置き、肘と腕の力を抜く。NIT Warangalの呼吸法・瞑想用ムドラの手順に沿う。［S07 p.37］",
    "benefits": [
      {
        "text": "Alagappa大学の教材は、心と神経系を鎮める目的で行う手印と説明している。",
        "nature": "大学教材に記載された作用",
        "sourceIds": [
          "S08"
        ],
        "ref": "印刷p.61／PDF p.72"
      }
    ],
    "research": "『心と神経系を鎮める』は教材の説明であり、このページに神経系への効果を測定した臨床試験は示されていない。神経疾患の治療効果を意味するものとして扱わない。",
    "cautions": [
      {
        "text": "肘を曲げ、腕を緩めた位置に保つ。",
        "nature": "原典",
        "sourceIds": [
          "S07"
        ]
      },
      {
        "text": "親指を強く握り込まない。指の痛みやしびれが出たら拳を開く。",
        "nature": "編集上の実践補足",
        "sourceIds": []
      }
    ],
    "time": "採用したNIT Warangal・Alagappa大学の該当項に、分数・呼吸比率・回数の指定はない。［S07 p.37、S08 p.61］",
    "publicDescription": "親指をほかの4指で軽く包む手の形です。大学教材では、呼吸法・瞑想に使い、心を落ち着ける目的の手印として紹介されています。",
    "sourceIds": [
      "S07",
      "S08"
    ],
    "image": "/mudra/mudra-adi.webp",
    "uses": ["breath", "meditation", "stage", "quiet"]
  },
  {
    "id": "brahma",
    "no": 9,
    "nameJa": "ブラフマ・ムドラ",
    "nameEn": "Brahma Mudra",
    "aliases": [],
    "shape": "両手の親指を握り込んだ拳を掌側が上になる向きにし、臍の左右で拳の指関節側を互いに合わせる。",
    "practice": "両手の親指を掌の内側に入れて軽く拳を作る。掌側を上へ向けて臍の左右へ置き、両拳の指関節側を合わせる。肘を曲げて腕を緩める。［S07 p.37］",
    "benefits": [
      {
        "text": "NIT Warangalは、呼吸法・瞑想に用いる手の位置として掲載する。採用した項には、ブラフマ固有の健康効果は記載されていない。",
        "nature": "実践上の役割",
        "sourceIds": [
          "S07"
        ],
        "ref": "印刷p.37／PDF p.53"
      }
    ],
    "research": "採用した手のムドラの手順から、独立した治療効果は評価できない。同じBrahma Mudraという名称で行われる首の運動の研究を、この両拳の手形へ流用しない。",
    "cautions": [
      {
        "text": "肘を曲げ、腕を緩めた位置に保つ。",
        "nature": "原典",
        "sourceIds": [
          "S07"
        ]
      },
      {
        "text": "拳や親指を強く締め付けず、腹部へ押し込まない。",
        "nature": "編集上の実践補足",
        "sourceIds": []
      },
      {
        "text": "掌を上に向けると前腕が回外し、親指を握り込んだ側はそれぞれ外側を向く。両拳は小指側どうしが内側で接する。原典は「掌を上に向ける」「拳の節どうしを合わせる」とだけ記し、どの面が触れるかは書いていないため、これは向きから導いた補足である。",
        "nature": "編集上の補足（原典の記述から導いたもの）",
        "sourceIds": [
          "S07"
        ]
      }
    ],
    "time": "採用したNIT Warangalの項に、分数・呼吸比率・回数の指定はない。［S07 p.37］",
    "publicDescription": "親指を握り込んだ両拳を、掌を上に向けて臍の左右に置き、拳どうしを合わせます。掌を上に向けるので、親指側はそれぞれ外側になります。NIT Warangalの教材では、呼吸法や瞑想で用いる手の形として紹介されています。",
    "sourceIds": [
      "S07"
    ],
    "image": "/mudra/mudra-brahma.webp",
    "uses": ["breath", "meditation"]
  },
  {
    "id": "vayu",
    "no": 10,
    "nameJa": "ヴァーユ・ムドラ",
    "nameEn": "Vayu Mudra",
    "aliases": [],
    "shape": "人差し指の先を親指の付け根へ曲げ、親指で軽く押さえ、残りの3指を伸ばす。",
    "practice": "楽に座り、両手で形を作って太ももに置く。呼吸を止めず、指の接触を軽く保つ。",
    "benefits": [
      {
        "text": "NIOS教材では、おなかの張りや関節の不快感に用いる手形として説明される。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S09",
          "S10"
        ],
        "ref": "S09: 印刷 p.112／PDF p.126 / S10: 印刷 p.116／PDF p.124"
      },
      {
        "text": "同教材は、不安や落ち着かなさを和らげる用途も挙げている。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S10"
        ],
        "ref": "S10: 印刷 p.116／PDF p.124"
      }
    ],
    "research": "採用資料は実践教育のための説明で、この手形単独の比較試験ではない。記載された効用の大きさや治療効果は、この資料だけでは判断できない。",
    "cautions": [
      {
        "text": "NIOSは痛みが軽くなったら手形をほどき、漫然と長く続けないよう記載。",
        "nature": "原典の注意",
        "sourceIds": [
          "S10"
        ]
      },
      {
        "text": "人差し指を強く押し込まない。痛みやしびれが出たらほどく。",
        "nature": "編集上の注意",
        "sourceIds": []
      }
    ],
    "time": "S10には1日30〜45分の記載があるが、これは教材の目安で治療量の根拠ではない。無理に満たさず、楽に保てる短い時間から行う。［S10 印刷p.116／PDF p.124］",
    "publicDescription": "人差し指を軽く曲げて親指で支える手形。伝統教材では、おなかの張りや気持ちの落ち着きに関連づけて紹介されます。",
    "sourceIds": [
      "S09",
      "S10"
    ],
    "image": "/mudra/mudra-vayu.webp",
    "uses": ["alone", "stage-traditional"]
  },
  {
    "id": "surya",
    "no": 11,
    "nameJa": "スーリヤ・ムドラ",
    "nameEn": "Surya Mudra",
    "aliases": [],
    "shape": "薬指の先を親指の付け根へ曲げ、親指で軽く押さえ、残りの3指を伸ばす。",
    "practice": "薬指を親指の付け根へ軽く曲げ、押しつぶさず支える。楽な座位で自然に呼吸する。",
    "benefits": [
      {
        "text": "NIOS教材では、体の冷えや重さ、体重管理に関連する手形として紹介される。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S09",
          "S10"
        ],
        "ref": "S09: 印刷 p.112／PDF p.126 / S10: 印刷 p.117／PDF p.125"
      },
      {
        "text": "食欲や消化に関わる用途も記載されている。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S10"
        ],
        "ref": "S10: 印刷 p.117／PDF p.125"
      }
    ],
    "research": "採用資料は実践教育のための説明で、この手形単独の比較試験ではない。記載された効用の大きさや治療効果は、この資料だけでは判断できない。",
    "cautions": [
      {
        "text": "NIOSは高血圧の人は行わないと記載。",
        "nature": "原典の注意",
        "sourceIds": [
          "S10"
        ]
      },
      {
        "text": "低体重や意図しない体重減少がある場合、減量法として案内しない。",
        "nature": "編集上の注意",
        "sourceIds": []
      }
    ],
    "time": "S10は1日30分、S11は1回10〜15分と記載。一定時間で脂肪が減ることを保証する数字ではない。［S10 印刷p.117／PDF p.125、S11 印刷pp.170–171／PDF pp.182–183］",
    "publicDescription": "薬指を親指で支える、太陽を名に持つ手形。伝統教材では温かさや体重管理に関連づけられています。",
    "sourceIds": [
      "S09",
      "S10",
      "S11"
    ],
    "image": "/mudra/mudra-surya.webp",
    "uses": ["alone"]
  },
  {
    "id": "prithvi",
    "no": 12,
    "nameJa": "プリトヴィー・ムドラ",
    "nameEn": "Prithvi Mudra",
    "aliases": [],
    "shape": "薬指と親指の先を合わせ、残りの3指を伸ばす。",
    "practice": "楽に座って薬指と親指の先を合わせ、残る3指を力まず伸ばす。両手を太ももで支える。",
    "benefits": [
      {
        "text": "NIOSは体力・持久力を養う用途と、やせた人の健康維持への利用を記している。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S10"
        ],
        "ref": "S10: 印刷 p.118／PDF p.126"
      },
      {
        "text": "別のNIOS教材では、活気や外見のつやに関わる伝統的な説明がある。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S09"
        ],
        "ref": "S09: 印刷 p.113／PDF p.127"
      }
    ],
    "research": "採用資料は実践教育のための説明で、この手形単独の比較試験ではない。記載された効用の大きさや治療効果は、この資料だけでは判断できない。",
    "cautions": [
      {
        "text": "NIOSには、カパ体質の人は短時間にするという伝統上の注意がある。",
        "nature": "原典の注意",
        "sourceIds": [
          "S10"
        ]
      },
      {
        "text": "薬指と親指の先をそっと合わせ、関節を反らせて固定しない。",
        "nature": "編集上の注意",
        "sourceIds": []
      }
    ],
    "time": "S10には1日30〜45分とある。体質分類は伝統理論によるもので、医学的に検証された投与量ではない。［S10 印刷p.118／PDF p.126］",
    "publicDescription": "薬指と親指の先を合わせる、地の要素に結びついた手形。伝統教材では体力や安定感に関わる実践として説明されます。",
    "sourceIds": [
      "S09",
      "S10"
    ],
    "image": "/mudra/mudra-prithvi.webp",
    "uses": ["alone"]
  },
  {
    "id": "prana",
    "no": 13,
    "nameJa": "プラーナ・ムドラ",
    "nameEn": "Prana Mudra",
    "aliases": [
      "Pran Mudra"
    ],
    "shape": "薬指と小指の先を親指の先に合わせ、人差し指と中指を伸ばす。",
    "practice": "薬指・小指・親指の3本の先を軽く合わせ、残りの2指を楽に伸ばす。手と肩の力を抜く。",
    "benefits": [
      {
        "text": "NIOSは心身の活力、希望、意欲に関わる手形として説明している。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S09"
        ],
        "ref": "S09: 印刷 p.113／PDF p.127"
      },
      {
        "text": "同教材群には、プラーナの働きや免疫への効用も記される。これは伝統的な説明である。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S10"
        ],
        "ref": "S10: 印刷 p.119／PDF p.127"
      }
    ],
    "research": "採用資料は実践教育のための説明で、この手形単独の比較試験ではない。記載された効用の大きさや治療効果は、この資料だけでは判断できない。",
    "cautions": [
      {
        "text": "NIOSは咳やかぜの時は短時間にするよう記載。",
        "nature": "原典の注意",
        "sourceIds": [
          "S10"
        ]
      },
      {
        "text": "視力回復、血管の詰まりの解消、病気の予防を保証する実践として案内しない。",
        "nature": "編集上の注意",
        "sourceIds": []
      }
    ],
    "time": "S10には1日30〜45分、S11には15〜30分と記載される。無理に長く保つ必要はなく、快適さを優先する。［S10 印刷p.119／PDF p.127、S11 印刷p.171／PDF p.183］",
    "publicDescription": "薬指・小指・親指の先を合わせる、生命力を名に持つ手形。伝統的には活力や意欲を養うために用いられます。",
    "sourceIds": [
      "S09",
      "S10",
      "S11"
    ],
    "image": "/mudra/mudra-prana.webp",
    "uses": ["alone"]
  },
  {
    "id": "varuna",
    "no": 14,
    "nameJa": "ヴァルナ・ムドラ",
    "nameEn": "Varuna Mudra",
    "aliases": [
      "Varun Mudra"
    ],
    "shape": "小指と親指の先を合わせ、残りの3指を伸ばす。",
    "practice": "小指と親指の先を軽く触れ合わせる。爪で小指を押さえず、手全体を楽に保つ。",
    "benefits": [
      {
        "text": "NIOSでは水の要素に関連づけ、乾燥への用途を記している。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S10"
        ],
        "ref": "S10: 印刷 p.119／PDF p.127"
      },
      {
        "text": "皮膚や体内の水分に関する伝統的説明がある。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S09",
          "S10"
        ],
        "ref": "S09: 印刷 p.114／PDF p.128 / S10: 印刷 p.119／PDF p.127"
      }
    ],
    "research": "採用資料は実践教育のための説明で、この手形単独の比較試験ではない。記載された効用の大きさや治療効果は、この資料だけでは判断できない。",
    "cautions": [
      {
        "text": "NIOSは肥満やむくみがある場合は行わないと記載。",
        "nature": "原典の注意",
        "sourceIds": [
          "S10"
        ]
      },
      {
        "text": "水分補給や、脱水・皮膚症状に必要な診療の代わりにしない。",
        "nature": "編集上の注意",
        "sourceIds": []
      }
    ],
    "time": "S10には1日30分、途中に休憩を入れてよいとある。水分補給の代わりになる実践時間ではない。［S10 印刷p.119／PDF p.127］",
    "publicDescription": "小指と親指の先を合わせる、水の要素に結びつく手形。伝統教材では乾燥や水分の調和に関連づけて紹介されます。",
    "sourceIds": [
      "S09",
      "S10"
    ],
    "image": "/mudra/mudra-varuna.webp",
    "uses": ["alone"]
  },
  {
    "id": "linga",
    "no": 15,
    "nameJa": "リンガ・ムドラ",
    "nameEn": "Linga Mudra",
    "aliases": [
      "Ling Mudra"
    ],
    "shape": "左右の指を組み、実践者本人の左親指を上向きに立てる。",
    "practice": "左右の指を組み、実践者本人の左親指を上に立てる。画面上の左右ではなく、自分の左手を確認する。右親指と人差し指で、立てた左親指の周囲を軽く囲み、胸の前か膝の上で楽に保つ。強く握り締めない。",
    "benefits": [
      {
        "text": "NIOSでは、体を温めることや、かぜに関連する用途を挙げている。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S09",
          "S10"
        ],
        "ref": "S09: 印刷 p.113／PDF p.127 / S10: 印刷 p.117／PDF p.125"
      },
      {
        "text": "NIMI教材では火の要素と結びつけ、温かさや活力を意識する実践として説明される。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S11"
        ],
        "ref": "S11: 印刷 pp.172–173／PDF pp.184–185"
      }
    ],
    "research": "採用資料は実践教育のための説明で、この手形単独の比較試験ではない。記載された効用の大きさや治療効果は、この資料だけでは判断できない。",
    "cautions": [
      {
        "text": "NIOSは発熱時やピッタ体質では行わず、長時間続けないと記載。",
        "nature": "原典の注意",
        "sourceIds": [
          "S10"
        ]
      },
      {
        "text": "両手を強く握り締めない。熱感や不快感があればほどく。",
        "nature": "編集上の注意",
        "sourceIds": []
      }
    ],
    "adoptedForm": "このページでは、NIOSの説明に沿って、実践者本人の左親指を立てる型を紹介しています。図は、自分の手を見下ろしたときの見え方です。手前から入る両腕のうち、左側が自分の左手にあたります。",
    "time": "S10には30分とともに必要時のみ、長時間行わないという注意がある。S11は15〜30分、初心者は短めと記す。長時間固定のタイマー設定にはしない。［S10 印刷pp.117–118／PDF pp.125–126、S11 印刷pp.172–173／PDF pp.184–185］",
    "publicDescription": "指を組んで左親指を立てる手形。伝統的に火や温かさと結びつけられ、自然な呼吸とともに用いられます。",
    "sourceIds": [
      "S09",
      "S10",
      "S11"
    ],
    "image": "/mudra/mudra-linga.webp",
    "uses": ["alone"]
  },
  {
    "id": "hridaya",
    "no": 16,
    "nameJa": "フリダヤ・ムドラ",
    "nameEn": "Hridaya Mudra",
    "aliases": [
      "Hridya Mudra"
    ],
    "shape": "人差し指の先を親指の付け根へ曲げ、親指・中指・薬指の先を合わせ、小指を伸ばす。",
    "practice": "人差し指を親指の付け根へ曲げ、親指・中指・薬指の先を軽く合わせる。小指を楽に伸ばし、静かな座位で行う。",
    "benefits": [
      {
        "text": "NIOSは心臓に関連する用途を持つ手形として紹介している。原典の治療的主張は、臨床効果の確認とは区別して読む。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S09"
        ],
        "ref": "S09: 印刷 p.114／PDF p.128"
      }
    ],
    "research": "NIOSの掲載は実践教育上の説明で、心臓発作の治療成績を示す試験報告ではない。この手形を救急処置や心疾患治療として位置づける根拠にはならない。",
    "cautions": [
      {
        "text": "心臓発作への応急処置として用いない。胸の圧迫感・痛みや息苦しさなどがあれば、ムドラで様子を見ず救急対応を優先する。",
        "nature": "医学情報を踏まえた編集上の注意",
        "sourceIds": [
          "S17"
        ]
      },
      {
        "text": "治療や服薬をこの実践に置き換えない。",
        "nature": "編集上の注意",
        "sourceIds": []
      }
    ],
    "time": "主出典S09は「しばらく保つ」とし、分単位の時間は指定していない。病気の治療量としての時間設定は行わない。［S09 印刷p.114／PDF p.128］",
    "publicDescription": "親指・中指・薬指を合わせ、人差し指を曲げる手形。心臓を名に持ち、静かに座る練習に取り入れられます。",
    "sourceIds": [
      "S09",
      "S12",
      "S17"
    ],
    "image": "/mudra/mudra-hridaya.webp",
    "uses": ["alone"]
  },
  {
    "id": "shunya",
    "no": 17,
    "nameJa": "シューニャ・ムドラ",
    "nameEn": "Shunya Mudra",
    "aliases": [
      "Shoonya Mudra"
    ],
    "shape": "中指の先を親指の付け根へ曲げて親指で軽く押さえ、人差し指・薬指・小指を伸ばす。",
    "practice": "中指を親指の付け根へ軽く曲げ、親指でそっと支える。他の3指を力まず伸ばす。",
    "benefits": [
      {
        "text": "NIOSおよびNIMI教材は、耳の不快感や聴覚に関連する伝統的な用途を紹介している。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S09",
          "S11"
        ],
        "ref": "S09: 印刷 p.113／PDF p.127 / S11: 印刷 pp.169–170／PDF pp.181–182"
      },
      {
        "text": "NIMIは気持ちの安定に関わる用途も説明している。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S11"
        ],
        "ref": "S11: 印刷 p.170／PDF p.182"
      }
    ],
    "research": "採用資料は実践教育のための説明で、この手形単独の比較試験ではない。記載された効用の大きさや治療効果は、この資料だけでは判断できない。",
    "cautions": [
      {
        "text": "中指を親指の付け根へ曲げる型。中指の先と親指の先を合わせるアーカーシャと混同しない。",
        "nature": "編集上の注意",
        "sourceIds": []
      },
      {
        "text": "急な聴力低下は速やかな受診が必要。ムドラで改善を待たない。",
        "nature": "医学情報を踏まえた編集上の注意",
        "sourceIds": [
          "S18"
        ]
      }
    ],
    "time": "S11には1日15〜45分、分割可とある。難聴の治療に必要な時間を意味するものではない。［S11 印刷pp.169–170／PDF pp.181–182］",
    "publicDescription": "中指を曲げて親指で支える手形。伝統教材では耳や気持ちの安定に結びつけて紹介されます。",
    "sourceIds": [
      "S09",
      "S11",
      "S18"
    ],
    "image": "/mudra/mudra-shunya.webp",
    "uses": ["alone", "stage-traditional"]
  },
  {
    "id": "apana",
    "no": 18,
    "nameJa": "アパーナ・ムドラ",
    "nameEn": "Apana Mudra",
    "aliases": [
      "Apan Mudra"
    ],
    "shape": "中指と薬指の先を親指の先に合わせ、人差し指と小指を伸ばす。",
    "practice": "中指・薬指・親指の先を軽く合わせる。両手を太ももに置き、腹部を締めつけず自然に呼吸する。",
    "benefits": [
      {
        "text": "NIOSは、おなかの張りや腹部の不快感に関連する用途を記している。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S09"
        ],
        "ref": "S09: 印刷 p.113／PDF p.127"
      },
      {
        "text": "NIMIでは消化や排出の働きを意識する伝統的実践として説明される。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S11"
        ],
        "ref": "S11: 印刷 p.172／PDF p.184"
      }
    ],
    "research": "採用資料は実践教育のための説明で、この手形単独の比較試験ではない。記載された効用の大きさや治療効果は、この資料だけでは判断できない。",
    "cautions": [
      {
        "text": "「毒素が排出される」といった原典表現を、医学的な解毒作用として保証しない。",
        "nature": "編集上の注意",
        "sourceIds": []
      },
      {
        "text": "中指と薬指を無理に引き寄せず、指や手首が楽な位置で行う。",
        "nature": "編集上の注意",
        "sourceIds": []
      }
    ],
    "time": "S11には1日15〜45分とあるが、体調と快適さに合わせるよう併記されている。［S11 印刷p.172／PDF p.184］",
    "publicDescription": "中指・薬指・親指の先を合わせる手形。伝統的には消化や排出に関わるアパーナの働きと結びつけられます。",
    "sourceIds": [
      "S09",
      "S11"
    ],
    "image": "/mudra/mudra-apana.webp",
    "uses": ["alone"]
  },
  {
    "id": "akasha",
    "no": 19,
    "nameJa": "アーカーシャ・ムドラ",
    "nameEn": "Akasha Mudra",
    "aliases": [
      "Akash Mudra",
      "Aakash Mudra"
    ],
    "shape": "親指と中指の先を合わせ、人差し指・薬指・小指を伸ばす。",
    "practice": "親指と中指の先を軽く合わせ、残る3指は楽に伸ばす。両手を膝や太ももに置き、静かに呼吸する。",
    "benefits": [
      {
        "text": "VMOU公式配布教材は、耳の不調・吐き気・めまいに関わる用途を挙げている。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S16"
        ],
        "ref": "S16: PDF p.6（3. आकाश मुद्रा）"
      },
      {
        "text": "同資料は親指を火、中指を空間の要素として説明し、両者の接触で形を作る。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S16"
        ],
        "ref": "S16: PDF p.6（3. आकाश मुद्रा）"
      }
    ],
    "research": "手形はJVBIの実技図版、効用はVMOU公式配布の別教材に基づく。どちらもこの手形単独の臨床比較試験ではなく、耳やめまいへの治療効果は確定できない。",
    "cautions": [
      {
        "text": "中指の先を親指の先へ合わせる。中指を親指の付け根へ曲げるシューニャとは区別する。",
        "nature": "編集上の注意",
        "sourceIds": []
      },
      {
        "text": "めまい・耳の症状への治療をこの手形に置き換えない。急な聴力低下は速やかに受診する。",
        "nature": "医学情報を踏まえた編集上の注意",
        "sourceIds": [
          "S18"
        ]
      }
    ],
    "time": "S16には1日20〜30分とある。JVBIの手形図版には時間の記載はなく、治療量としては扱わない。［S16 PDF p.6］",
    "publicDescription": "親指と中指の先を合わせる、空間の要素に結びつく手形。指先の接点に注意を向けながら、静かに座る練習に取り入れます。",
    "sourceIds": [
      "S13",
      "S16",
      "S18"
    ],
    "image": "/mudra/mudra-akasha.webp",
    "uses": ["alone"]
  },
  {
    "id": "vyana",
    "no": 20,
    "nameJa": "ヴィヤーナ・ムドラ",
    "nameEn": "Vyana Mudra",
    "aliases": [
      "Vyan Mudra"
    ],
    "shape": "親指・人差し指・中指の先を合わせ、薬指と小指を伸ばす。",
    "practice": "親指・人差し指・中指の先を軽く合わせる。残る2指を楽に伸ばし、太ももに手を置く。",
    "benefits": [
      {
        "text": "VMOU公式配布教材は、緊張を和らげる用途を記している。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S16"
        ],
        "ref": "S16: PDF p.10（11. व्यान मुद्रा）"
      },
      {
        "text": "同教材に高血圧への用途もあるが、血圧の低下量や安全性を検証したデータは当該ページに示されていない。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S16"
        ],
        "ref": "S16: PDF p.10（11. व्यान मुद्रा）"
      }
    ],
    "research": "JVBIは手形の図版、VMOU公式配布教材は実践の説明である。高血圧に対する降圧効果をこの2資料から証明することはできない。",
    "cautions": [
      {
        "text": "血圧の治療や服薬をこの実践に置き換えない。",
        "nature": "編集上の注意",
        "sourceIds": []
      },
      {
        "text": "3本の指先は強く押し合わず、肩と手首を楽にする。",
        "nature": "編集上の注意",
        "sourceIds": []
      }
    ],
    "time": "S16には1日20〜30分とある。JVBIの図版には実践時間の記載はない。［S16 PDF p.10］",
    "publicDescription": "親指・人差し指・中指の先を合わせる手形。補足教材では緊張を和らげる用途が紹介されています。",
    "sourceIds": [
      "S13",
      "S16"
    ],
    "image": "/mudra/mudra-vyana.webp",
    "uses": ["alone", "stage-traditional"]
  },
  {
    "id": "surabhi",
    "no": 21,
    "nameJa": "スラビ・ムドラ",
    "nameEn": "Surabhi Mudra",
    "aliases": [
      "Dhenu Mudra"
    ],
    "shape": "左右の人差し指を反対側の中指と、左右の薬指を反対側の小指とそれぞれ指先で合わせ、両親指を離しておく。",
    "practice": "右人差し指と左中指、右中指と左人差し指、右薬指と左小指、右小指と左薬指の先を、それぞれ合わせる。両親指は離して楽に伸ばし、肘や手首の力を抜く。左右は実践者本人を基準にする。",
    "benefits": [
      {
        "text": "補足書籍S14は、ガーヤトリー唱誦の後に内面を整える実践として紹介する。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S14"
        ],
        "ref": "S14: 印刷 pp.167–168／オンライン表示 pp.233–234"
      },
      {
        "text": "同書ではピッタ・カパなどの内的な調和を保つ手形と説明される。伝統理論上の意味である。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S14"
        ],
        "ref": "S14: 印刷 p.168／オンライン表示 p.234"
      }
    ],
    "research": "JVBIの図版は形の根拠、S14は著者による伝統解説である。両者ともムドラ単独の病気への治療効果を検証した臨床試験ではない。",
    "cautions": [
      {
        "text": "4組すべてを無理に接触させず、指が痛むときはほどく。",
        "nature": "編集上の注意",
        "sourceIds": []
      },
      {
        "text": "内分泌や消化器の病気を治す効用として断定しない。",
        "nature": "編集上の注意",
        "sourceIds": []
      }
    ],
    "adoptedForm": "指先が合わさるのは次の4組です。右人差し指と左中指、右中指と左人差し指、右薬指と左小指、右小指と左薬指。両親指は離します。人差し指と中指どうし、薬指と小指どうしが、それぞれ交差して向かい合います。",
    "time": "採用したJVBI図版およびS14の該当説明には、分単位の実践時間は記載されていない。楽に形を保てる範囲で行う。［S13 印刷・PDF p.153、S14 印刷pp.167–168］",
    "publicDescription": "左右の指先を4組で交差させて合わせる手形。伝統書では唱誦の後に内面を整える実践として紹介されています。",
    "sourceIds": [
      "S13",
      "S14"
    ],
    "image": "/mudra/mudra-surabhi.webp",
    "uses": ["alone"]
  },
  {
    "id": "padma",
    "no": 22,
    "nameJa": "パドマ・ムドラ",
    "nameEn": "Padma Mudra",
    "aliases": [
      "Lotus Mudra",
      "Padmamudra"
    ],
    "shape": "両手の親指同士と小指同士を触れ合わせ、掌の付け根を合わせたまま、人差し指・中指・薬指を花びらのように開く。",
    "practice": "胸の前で掌の付け根を合わせ、親指同士と小指同士を接触させる。ほかの3指を柔らかく開く。原典は蓮華座を示すが、座り方は無理のない形に調整する。",
    "benefits": [
      {
        "text": "NBT掲載の児童向け教材では、活力に関わる手形として紹介される。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S15"
        ],
        "ref": "S15: Newsletter p.4／転載元の本 p.73"
      },
      {
        "text": "同教材には身体の熱や泌尿器の不調に関わる効用も記されるが、伝統的な説明である。",
        "nature": "教育資料に記載された伝統的用途",
        "sourceIds": [
          "S15"
        ],
        "ref": "S15: Newsletter p.4／転載元の本 p.73"
      }
    ],
    "research": "採用資料は実践教育のための説明で、この手形単独の比較試験ではない。記載された効用の大きさや治療効果は、この資料だけでは判断できない。",
    "cautions": [
      {
        "text": "指を花びらのように開く際、親指・小指・手首を無理に反らせない。",
        "nature": "編集上の注意",
        "sourceIds": []
      },
      {
        "text": "尿の症状や発熱への治療をこの実践に置き換えない。",
        "nature": "編集上の注意",
        "sourceIds": []
      }
    ],
    "time": "原典S15の手順は2〜5分。膝や指に負担があれば短くし、楽な座位で行う。［S15 Newsletter p.4／転載元の本p.73］",
    "publicDescription": "蓮の花をかたどって両手を開く手形。純粋さや美しさの象徴とともに、子ども向けのヨガ教材でも紹介されています。",
    "sourceIds": [
      "S15"
    ],
    "image": "/mudra/mudra-padma.webp",
    "uses": ["alone"]
  }
];

export function getMudra(id: string | null | undefined): Mudra | undefined {
  return MUDRAS.find((m) => m.id === id);
}

export function getMudraSource(id: string): MudraSource | undefined {
  return MUDRA_SOURCES.find((s) => s.id === id);
}

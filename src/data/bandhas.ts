// バンダ（締め）の紹介。出典は2つだけ：
//  B1 MDNIY『Consumer Information on Proper Use of Yoga』（2023）§5.8.2（p.62）、Annexure 7（p.137–138）
//  B2 『ハタ・ヨーガ・プラディーピカー』第3章（Pancham Sinh 訳、1914）
// 文面は資料の内容を自分の言葉でまとめたもの。資料にない指示（電車yogaでの添え方）は trainNote に分け、編集上の補足と明示する。
// B1 の Health Benefits には病名を挙げた記述があるが、研究で確かめられた効果ではないので載せない（ページにもそう書く）。

export interface BandhaSource { id: string; label: string; url?: string }
export interface Bandha {
  id: string; nameJa: string; nameEn: string; place: string;
  /** 古典の記述（B2）。体のどこを、どうするか。 */
  classic: string; classicRef: string;
  /** 伝統的な説明（B1・B2）。 */
  tradition?: string;
  /** 資料が挙げる「行わない人」（B1）。 */
  avoid: string[];
  /** 電車yogaでの添え方（編集上の補足）。 */
  trainNote: string;
}

export const BANDHA_SOURCES: BandhaSource[] = [
  { id: 'B1', label: 'Morarji Desai National Institute of Yoga（インド政府AYUSH省）『Consumer Information on Proper Use of Yoga』2023年、ISBN 978-81-947026-2-7。§5.8.2（p.62）、Annexure 7（p.137–138）' },
  { id: 'B2', label: '『ハタ・ヨーガ・プラディーピカー』第3章（Pancham Sinh 訳、1914年）', url: 'https://sacred-texts.com/hin/hyp/hyp05.htm' },
];

export const BANDHA_INTRO = {
  meaning: 'バンダはサンスクリット語で「締める」「錠をかける」「保つ」という意味です。プラーナを体の特定の場所にとどめ、ナーディー（通り道）に沿って導くもの、と伝統的に説明されます。',
  use: '伝統的にはムドラの中で行われ、クンバカ（息を止める）を伴うプラーナーヤーマで広く用いられます。資料は、クンバカのあいだに3つを一緒に用いることを勧めています。',
  ref: 'B1 p.62',
};

export const BANDHAS: Bandha[] = [
  {
    id: 'mula', nameJa: 'ムーラ・バンダ', nameEn: 'Moola Bandha', place: '骨盤の底（会陰）',
    classic: 'かかとを会陰に当て、肛門を引き上げる。下へ向かうアパーナを上へ引き上げるとされる。',
    classicRef: 'B2 第3章60〜69節',
    tradition: '根のチャクラを働かせるとされる。',
    avoid: ['高血圧、心臓の病気、そのほか大きな病気のある人', '腸の不調がある人'],
    trainNote: '骨盤の底を、軽く引き上げる程度に添えます。',
  },
  {
    id: 'uddiyana', nameJa: 'ウディヤナ・バンダ', nameEn: 'Uddiyana Bandha', place: '腹部',
    classic: 'へその上と下の腹を、背骨のほうへ引き入れる。',
    classicRef: 'B2 第3章55〜60節',
    avoid: ['高血圧、心臓の病気、ヘルニア、緑内障のある人', '月経中、妊娠中の人', '胃・十二指腸に潰瘍のある人'],
    trainNote: '息を吐いたあとの「止める」で、下腹を軽く背骨のほうへ寄せる程度にします。古典にある深く引き入れる形は、電車では行いません。',
  },
  {
    id: 'jalandhara', nameJa: 'ジャーランダラ・バンダ', nameEn: 'Jalandhara Bandha', place: 'のど',
    classic: 'のどを締め、あごを胸に付ける。',
    classicRef: 'B2 第3章70〜73節',
    tradition: 'のど（ヴィシュッディ）のチャクラを働かせ、プラーナが上へ動くのをとどめるとされる。',
    avoid: ['高血圧・低血圧、心臓の病気のある人', '首のこわばり、頸椎の病気のある人', 'あごを胸のくぼみに無理に付けようとしない'],
    trainNote: 'あごを軽く引く程度に添えます。胸に押し付けません。',
  },
  {
    id: 'maha', nameJa: 'マハー・バンダ', nameEn: 'Maha Bandha', place: '3つを同時に',
    classic: '左のかかとを会陰に当て、右足を左ももに置く。息を満たし、あごを胸に付けて、できるだけ息を保ち、ゆっくり吐く。反対側も行う。',
    classicRef: 'B2 第3章19〜24節',
    tradition: 'ムーラ、ウディヤナ、ジャーランダラの3つを合わせたもの。ジャーランダラは、マハー・バンダの前に身につけるものとされる。',
    avoid: ['高血圧・低血圧、心臓の病気、脳卒中、ヘルニア、胃や腸の潰瘍のある人', '内臓の病気から回復中の人', '妊娠中の人'],
    trainNote: '電車では行いません。',
  },
];

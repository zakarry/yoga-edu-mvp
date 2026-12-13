// 目的別ヨガ（スポーツ・武道・歌う人）のページ内容。
// 原稿: Claude Docs「目的別ヨガ ページ原稿」第3版（2026-12-09、オーナー確認済み）。
// 効果の約束・治療の表現は書かない。伝統の説明は伝統として書く。

export interface SportsPose {
  /** POSE_CATALOG の id（絵・名前はカタログから表示） */
  poseId: string;
  cue: string;
}

export interface SportsPracticeLink {
  /** 呼吸法は BREATHWORK_CATALOG、瞑想は MEDITATION_CATALOG の id */
  practiceId: string;
  label: string;
}

export interface SportsYogaPage {
  id: string;
  name: string;
  aim: string[];
  /** 歌う人のページだけ：声ができるまでの段階 */
  aimSteps?: string[];
  aimAfterSteps?: string;
  sukshma: string;
  poses: SportsPose[];
  completeBreath: string;
  kumbhaka: string;
  meditation: string;
  meditationLink: SportsPracticeLink;
  finishing?: { text: string; link: SportsPracticeLink };
  /** 実在の人物の言葉（出典つき・要約） */
  voice?: { title: string; text: string; sourceLabel: string; sourceHref: string };
  /** 現場での取り入れ方（出典つき・要約） */
  field?: { title: string; text: string; sources: { label: string; href: string }[] };
  note?: string;
}

export const SPORTS_YOGA_INTRO = {
  lead: 'どのページも『ハタ・ヨーガ・プラディーピカー』の順に従い、アーサナ → プラーナーヤーマ（完全呼吸・クンバカ） → 瞑想 をバランスよく行います。体を動かす人の入口はアーサナです。',
  principles: [
    {
      title: 'アーサナは修行の入口',
      body: '『ハタ・ヨーガ・プラディーピカー』は、ハタ・ヨーガをラージャ・ヨーガ（瞑想）へ登る階段とし、その最初の段にアーサナを置いています。アーサナは「安定した姿勢、健やかさ、体の軽さ」を得るために行い、そのあとにプラーナーヤーマ（クンバカ）、瞑想へと進みます。',
    },
    {
      title: 'アーサナはストレッチだけではない',
      body: '足の指・手の指で床をとらえてバランス感覚を養う。地面を押し、その反発を体に通して力に変える。体を動かして血の巡りを促す。体を動かす感覚（運動神経）と、呼吸による自律神経の切り替えを整える。',
    },
    {
      title: '最初はスークシュマ・ヴィヤーヤーマ（微細な運動）',
      body: '足指から首・目・顎まで、全身の関節と小さな筋肉を一つずつ、呼吸に合わせて小さくゆっくり動かし、その部位の感覚に意識を向けます。インド政府AYUSH省の共通ヨガ・プロトコルも、アーサナの前にこのほぐしの運動を置いています。スポーツをする人が普段の練習で抜かしやすい部分です。',
    },
    {
      title: 'バンダ（締める）は「意識する」ことに意味がある',
      body: 'クンバカはバンダ（ムーラ・ウッディーヤーナ・ジャーランダラ）とともに行うと説かれています。スポーツでいえば体の芯を内側から締める感覚です。大切なのは強く締めることより、普段は意識しない体の奥に意識を向けることです。',
    },
    {
      title: '瞑想は「集める」から「溶かす」へ',
      body: 'パタンジャリの二元論では、プルシャ（真我）は消滅させられないため、止めるのはチッタ（心）の働き（チッタ・ヴリッティ・ニローダハ）で、方法は一点に集める集中瞑想です。一元論のハタ・ヨーガは、心と気を溶かしていくこと（ラヤ）を目指し、想念を評価せず目撃者として眺めるマインドフルネス型の瞑想が位置を得ます。各ページの瞑想はこの2段階で行います。',
    },
    {
      title: '相手の息を読む、味方と息を合わせる',
      body: '相撲の立ち合いは、互いの呼吸が合ったところで立つ「阿吽の呼吸」です。対戦相手のいるスポーツでは、相手が息を吸う瞬間のように力が出にくい間を狙う駆け引きがあり、チーム競技では味方の息が合うと動くタイミングがそろいます。自分の呼吸をコントロールできるようになると、相手や味方の呼吸にも気づけるようになります。',
    },
  ],
  breathingNote: '適切な呼吸法は、肺の換気効率や循環動態、自律神経の調節に影響を与えます。酸素を取り込むことだけでなく、二酸化炭素とのバランスを保ち、酸素を全身の組織に届ける仕組みを理解することが重要です。酸素は、細胞内のミトコンドリアがエネルギーを産生するために欠かせない物質です。',
  kumbhakaSafety: [
    'バンダは力いっぱい締めず、軽く意識するところから始める。',
    '息を止める前に、速く大きな呼吸（過呼吸）をしない。',
    '水の中、入浴中、運転中には行わない。',
    'めまい・しびれ・息苦しさが出たら、すぐにやめて普通の呼吸に戻る。',
    '高血圧・心臓の病気・妊娠中の方は、医師に相談してから行う。',
  ],
};

const COMPLETE = { practiceId: 'complete-yoga-breathing', label: '完全なヨガ呼吸を練習する' };
const BOX = { practiceId: 'box-breathing', label: 'Box Breathingを練習する' };
const KUMBHAKA = { practiceId: 'kumbhaka-intro', label: 'クンバカ入門を練習する' };
const SUSOKU = { practiceId: 'susokukan-5min', label: '数息観（5分）を始める' };
const MINDFUL1 = { practiceId: 'mindfulness-1min', label: '1分マインドフルネスを始める' };
const MINDFUL5 = { practiceId: 'mindfulness-5min', label: 'マインドフルネス瞑想（5分）を始める' };
const NIDRA = { practiceId: 'yoga-nidra-3m30s', label: 'ヨガニドラ（3分30秒）を始める' };

export const SPORTS_BREATH_LINKS = { complete: COMPLETE, box: BOX, kumbhaka: KUMBHAKA };

export const SPORTS_YOGA_PAGES: SportsYogaPage[] = [
  {
    id: 'surfing',
    name: 'サーフィン',
    aim: ['サーフィンは、パドリングで息が上がり、波に巻かれたあとは呼吸を素早く立て直すことが求められます。波待ちでは、落ち着いて波を見る集中が要ります。呼吸をコントロールする力と、波を待つ集中を育てます。'],
    sukshma: '足の指と足首（ボードの上で踏ん張る）、手首と肩（パドリング）、首（波を見る）を、呼吸に合わせて一つずつ小さく動かし、感覚を目覚めさせます。',
    poses: [
      { poseId: 'catcow', cue: '手の指を大きく開いて床を押し、背骨を波のように動かします。パドリングで固まる背中に血の巡りを促します。' },
      { poseId: 'bhujangasana', cue: '手のひらと指で床を押し、その反発で胸を起こします。テイクオフでボードを押し上げる動きの土台です。' },
      { poseId: 'vrksasana', cue: '足の指で床をとらえ、軸足で地面を押して立ちます。ボードの上でのバランス感覚を養います。' },
    ],
    completeBreath: 'おなか（腹式）から胸（胸式）、鎖骨の順に息を満たし、逆の順にゆっくり吐きます。海に入る前や波待ちで、息が上がった呼吸を深くゆっくりした呼吸に戻す練習です。',
    kumbhaka: 'Box Breathing。息を保つ感覚を、必ず陸の上で身につけます。',
    meditation: 'まず数息観で、パドリングで乱れた息に心を集めます。次に、波の音や風、体の感覚を評価せずにそのまま眺め、波を待つ時間そのものを瞑想にします。',
    meditationLink: MINDFUL1,
    voice: {
      title: 'レジェンドの言葉 — ジェリー・ロペス',
      text: '伝説的サーファーのジェリー・ロペスは、1968年、ハワイ大学の学生時代にヨガと出会い、サーフィンに取り入れてきました。呼吸はたいへん重要で、ヨガで呼吸を学べば呼吸をコントロールできると語っています。ワイプアウトして水中に長くとどまり、息ができないとき——ヨガが教えてくれるのは、どれだけ長く息を止められるかだけでなく、その場面で心を落ち着ける方法でもある、と。',
      sourceLabel: 'スポーツナビ（THE SURF NEWS配信、2020年2月17日）',
      sourceHref: 'https://sports.yahoo.co.jp/column/detail/202002170056-spnavido',
    },
    note: '息を止める練習は、海の中では絶対に行わないでください。',
  },
  {
    id: 'golf',
    name: 'ゴルフ',
    aim: ['ゴルフは、数秒のスイングと、その前の長い「待つ時間」のくり返しです。1打ごとに呼吸と集中を同じ状態に戻す力を育てます。'],
    sukshma: '手の指と手首（グリップ）、肩と体幹のひねり、足首を、呼吸に合わせて一つずつ小さく動かします。クラブを握る指先の繊細な感覚を目覚めさせます。',
    poses: [
      { poseId: 'trikonasana', cue: '足の裏全体と足の指で地面を押し、その力を体の側面まで通します。アドレスで地面をとらえる感覚を養います。' },
      { poseId: 'vrksasana', cue: '足の指で床をとらえ、片脚で地面を押して立ちます。フィニッシュの片脚バランスを養います。' },
      { poseId: 'parivrtta-utkatasana', cue: 'ラウンド前に。椅子のポーズで下半身を止めたまま、吐く息でみぞおちから上をひねります。アドレスの形から、下と上のひねりの差を確かめます。' },
      { poseId: 'catcow', cue: 'ラウンド後に。手の指で床を押し、背骨を一つずつ丸めて反らします。ひねりの前に、背中をほぐします。' },
      { poseId: 'ardha-matsyendrasana', cue: 'ラウンド後に。床に座って骨盤を安定させ、背骨をまっすぐに保ったまま左右同じ時間ひねります。' },
      { poseId: 'jathara-parivartanasana', cue: 'ラウンド後に。仰向けで膝を左右に倒し、体の重さを床にあずけます。一日打ったあとの左右差を、力を抜いて整えます。そのまま呼吸と瞑想へ移ります。' },
    ],
    completeBreath: 'ラウンド前に、腹式と胸式を切り替えながら、息を深くゆっくり使う感覚を確かめます。',
    kumbhaka: 'Box Breathing。ショット前のルーティンに1〜2回取り入れ、息を保つ間で呼吸のリズムを一定にします。',
    meditation: 'まず数息観で、次の1打の前に心を一点に集めます。次に、前のミスや結果への想念が浮かんでも評価せずに流し、目撃者として眺めます。',
    meditationLink: SUSOKU,
    voice: {
      title: 'トッププロの言葉 — リディア・コ',
      text: '世界ランキング1位を経験したリディア・コは、2019年シーズンを前にしたオフにヨガを始めました。自分にとってヨガでいちばん大きいのは瞑想の部分で、ヨガの1時間は心が自由になる時間だ——と語っています。',
      sourceLabel: 'LPGA.com（2019年シーズン開幕前の記事）',
      sourceHref: 'https://www.lpga.com/news/2019-yoga-helps-ko-find-quiet-time-in-new-year',
    },
    field: {
      title: '「ゴルファーのためのヨガ」を広めた人',
      text: 'ゴルファーで認定ヨガ指導者のキャサリン・ロバーツは、「Yoga for Golfers」というプログラムをつくり、アメリカのゴルフチャンネルで同じ名前の番組のホストを務めました。2004年には本『Yoga for Golfers』を出し、ゴルファー向けに選んだポーズ、呼吸のしかた、心を静める方法、イメージの使い方を1冊にまとめています。ゴルフチャンネルのコラムでも、この本の呼吸の章を紹介しています。',
      sources: [
        { label: 'Katherine Roberts『Yoga for Golfers』McGraw Hill、2004年（Apple Books）', href: 'https://books.apple.com/us/book/yoga-for-golfers/id530388025' },
        { label: 'Golf Channel「Breathing Awareness」（Katherine Roberts、2005年9月16日）', href: 'https://www.golfchannel.com/news/article-katherine-roberts-breathing-awareness' },
      ],
    },
  },
  {
    id: 'running',
    name: 'ランニング',
    aim: ['ランニングは、走るあいだずっと呼吸のリズムを刻み続けるスポーツです。走っているときは、酸素飽和度が同じでも、運ばれ使われる酸素の量が大きく増えます。深く効率のよい呼吸と、走ったあとに呼吸を落ち着ける力を育てます。'],
    sukshma: '足の指・足首・膝・股関節を、呼吸に合わせて一つずつ小さく動かします。走る前に、着地を受け止める末端の関節を目覚めさせます。',
    poses: [
      { poseId: 'tadasana', cue: '足の指を広げて床をとらえ、足の裏で地面を押し返す感覚を確かめます。着地と蹴り出しの土台です。' },
      { poseId: 'setu-bandhasana', cue: '足の裏で床を押し、その反発でお尻を持ち上げます。地面を押す力を股関節とお尻に通す練習です。' },
      { poseId: 'uttanasana', cue: '走ったあと、脚の裏側を伸ばして血の巡りを促します。' },
    ],
    completeBreath: '完全なヨガ呼吸と腹式呼吸。走る前に、おなかを使った深くゆっくりした呼吸を確かめます。浅く速い呼吸より、同じ量の呼吸で肺の奥まで届く空気が多くなります。',
    kumbhaka: 'Box Breathing。走り終えて呼吸が落ち着いてから行います。息が上がっているうちは行いません。',
    meditation: '5分。まず数息観で、走ったあとの呼吸に心を集めます。次に、脚の重さや鼓動など体の感覚を評価せずにそのまま眺めます。',
    meditationLink: MINDFUL5,
  },
  {
    id: 'soccer',
    name: 'サッカー',
    aim: [
      'サッカーは、走り続ける強い呼吸と、PKやセットプレーでの一瞬の集中の両方が必要です。短いマインドフルネスの練習で、プレッシャーの下でも大事な目標に視線を保ちやすくなったという研究があります（Wu・Ai、2025年）。',
      '1対1では相手の息が吸う側に入った間を見て仕掛け、チームでは味方と息を合わせて連動します。',
    ],
    sukshma: '足の指・足首・膝・股関節を、呼吸に合わせて一つずつ小さく動かします。ボールに触れる足先の細かな感覚を目覚めさせます。',
    poses: [
      { poseId: 'vrksasana', cue: '足の指で床をとらえ、軸足で地面を押して立ちます。キックのときの軸足の安定を養います。' },
      { poseId: 'trikonasana', cue: '足の裏で地面を押しながら、股関節まわりと体の側面を大きく使います。方向転換の土台です。' },
      { poseId: 'paschimottanasana', cue: '練習のあと、脚の裏側を伸ばして血の巡りを促します。' },
    ],
    completeBreath: '試合前やハーフタイムに、上がった呼吸を深くゆっくりした呼吸に戻します。',
    kumbhaka: 'Box Breathing。PKやセットプレーの前に呼吸を整える型として、普段から練習します。',
    meditation: '1分。まず数息観で、自分の息に心を集めます。次に、観客の声や前のプレーへの想念を評価せずに流し、今の1つの目標に戻ります。',
    meditationLink: MINDFUL1,
    voice: {
      title: 'レジェンドの言葉 — ライアン・ギグス',
      text: 'マンチェスター・ユナイテッドで40歳までプレーしたライアン・ギグスは、ハムストリング（太ももの裏）のけがをくり返したことをきっかけに、29〜30歳でヨガを始めました。ヨガは頭からつま先まで、体のすみずみを感じさせてくれる。そして、40歳までプレーを続けられたのは、ヨガが大きな助けになったからだ——と語っています。',
      sourceLabel: 'RISING（rsng.com）「Ryan Giggs: Yoga kept him playing until he was forty」',
      sourceHref: 'https://rsng.com/categories/movement-fuel/articles/ryan-giggs-reveals-how-yoga-helped-him-become-the-most-successful-british-footballer-in-history',
    },
    field: {
      title: 'ギグスのヨガDVDと、次の世代',
      text: 'ギグスは37歳だった2011年、ヨガをもとにした練習DVD「Giggs Fitness」を出しました。インストラクターのサラ・ラムスデンとつくったもので、柔軟性・体幹・バランス・全身の力を育てる内容です。20代半ばのギグスは、太ももの裏と腰の不調でシーズンに10〜12試合を欠場していました。のちにアーセナルのDFになるロブ・ホールディングは、子どものころ母親からこのDVDを贈られ、ヨガがギグスの選手生活を長くしたという話を聞いて自分もやろうと決め、その後も続けています。アーセナルでは、6人ほどの選手とフレドリック・ユングベリがヨガに取り組んでいたと語っています。',
      sources: [
        { label: 'Irish Examiner「Giggs togs out for DVD debut」（2011年1月3日）', href: 'https://www.irishexaminer.com/world/arid-20140935.html' },
        { label: 'Sports Yoga（Sarah Ramsden）「Giggs Fitness」（2022年1月12日更新）', href: 'https://www.sportsyoga.co.uk/yoga-for-athletes/giggs-fitness/' },
        { label: 'Arsenal.com（ロブ・ホールディングのインタビュー）', href: 'https://www.arsenal.com/node/55296' },
      ],
    },
  },
  {
    id: 'american-football',
    name: 'アメリカンフットボール',
    aim: [
      'アメリカンフットボールは、数秒の爆発的なプレーと、ハドルでの短い合間が交互に来ます。大学の選手約100人の研究では、マインドフルネスの練習をよく続けた選手ほど、厳しい練習期間でも注意が安定し、集中が途切れる回数が少なかったと報告されています（Rooks ほか、2017年）。',
      '合間ごとに呼吸と注意を立て直す力を育てます。スナップの瞬間にラインの息がそろうと、一つの塊として前に出られます。向かい合う相手の息を読む目も養います。',
    ],
    sukshma: '首と肩（当たりを受ける）、足首と膝（踏ん張る）を、呼吸に合わせて一つずつ小さく動かします。大きな負荷をかける前に、関節の感覚を目覚めさせます。',
    poses: [
      { poseId: 'tadasana', cue: '足の指を広げて地面を押し、体の軸を通します。構えから飛び出すときの土台です。' },
      { poseId: 'setu-bandhasana', cue: '足の裏で床を押し、その反発でお尻を持ち上げます。当たり負けない「地面を押す力」を股関節に通す練習です。' },
      { poseId: 'trikonasana', cue: '足の裏で地面を押しながら、股関節まわりと体の側面を大きく使います。' },
    ],
    completeBreath: '試合前やシリーズの合間に、腹式と胸式を切り替えて呼吸を深くします。',
    kumbhaka: 'Box Breathing。ハドルの短い時間に1回、呼吸のリズムを戻す型として使います。',
    meditation: '5分。まず数息観で、自分の息に心を集めます。次に、一点にとらわれず周り全体を眺める段階へ進みます。毎日続けることが大切です。上の研究でも、練習をよく続けた選手ほど結果がよかったとされています。',
    meditationLink: MINDFUL5,

    voice: {
      title: 'NFLの言葉 — エディ・ジョージ',
      text: 'ハイズマン賞を受け、NFLのオールプロに選ばれたランニングバックのエディ・ジョージは、1997年、テネシー・オイラーズ（現タイタンズ）でのルーキーシーズンからヨガを続けてきました。ヨガは、リーグで長くプレーし、あのポジションをあれだけ長く務められたことに本当に役立ったと思う——と語っています。',
      sourceLabel: 'STACK「Eddie George’s Recovery Workout for Football Players」',
      sourceHref: 'https://www.stack.com/?p=223308',
    },
    field: {
      title: 'NFL選手とつくったヨガのプログラム',
      text: 'エディ・ジョージは、多くのトップ選手を指導してきたヨガ指導者ケント・カティッチと、映像プログラム「Yoga for Strength with Eddie George」（2015年）をつくりました。4つの練習でできていて、太陽礼拝で体を温める練習、呼吸のコントロールで持久力をつくり、股関節を開くポーズと立位のポーズで脚を強くする練習、立位のポーズで土台とバランスをつくる練習、そして締めくくりのクールダウンです。動きと呼吸から入り、最後は静かに終える流れになっています。',
      sources: [
        { label: 'Athletic Yoga（GAIAM／Kent Katich）「Eddie George: Core Strength & Endurance」ほか各回の説明（視聴は有料）', href: 'https://athleticyoga.vhx.tv/packages/athletic-yoga-yoga-for-strength-with-eddie-george/videos/eddie-george-core-strength-endurance' },
        { label: 'Apple TV「Yoga for Strength with Eddie George」', href: 'https://tv.apple.com/us/show/yoga-for-strength-with-eddie-george/umc.cmc.2zok8a7j097f5xvupocz4i0e8' },
      ],
    },
  },
  {
    id: 'baseball',
    name: '野球',
    aim: [
      '野球は、待つ時間が長く、打席やマウンドでは一球ごとに集中を作り直します。一球ごとに呼吸と集中を同じ状態に戻す力を育てます。',
      '投手と打者は互いの呼吸の間合いを読み合い、守備では味方と息を合わせて連係します。',
    ],
    sukshma: '手の指・手首・肘・肩、体幹のひねりを、呼吸に合わせて一つずつ小さく動かします。ボールを握り、投げ、打つ指先と腕の感覚を目覚めさせます。',
    poses: [
      { poseId: 'vrksasana', cue: '足の指で床をとらえ、軸足で地面を押して立ちます。投げる・打つときの軸足の安定を養います。' },
      { poseId: 'trikonasana', cue: '足の裏で地面を押し、その力を体の側面まで通します。体をひねる動きの土台です。' },
      { poseId: 'bhujangasana', cue: '手のひらと指で床を押し、胸の前を開きます。投げる動きで使う胸と肩まわりを目覚めさせます。' },
    ],
    completeBreath: '試合前に、腹式と胸式を切り替えて、深くゆっくりした呼吸を確かめます。',
    kumbhaka: 'Box Breathing。打席やマウンドに向かう前のルーティンにし、息を保つ間で心を落ち着けます。',
    meditation: '1分。まず数息観で、ベンチの待ち時間に自分の息へ心を集めます。次に、前の打席への想念を評価せずに流し、一球ごとに今に戻ります。',
    meditationLink: MINDFUL1,

    voice: {
      title: 'メジャーリーガーの言葉 — カイル・ヘンドリックス',
      text: 'シカゴ・カブスの投手カイル・ヘンドリックスは、春季キャンプでヨガを始め、投げる日以外は毎日続けるようになりました。マウンドでは落ち着いているつもりでも、呼吸を意識したことはなかった。今はピンチの場面で一瞬だけ息に意識を向け、ゆっくり吸ってゆっくり吐く。ヨガは心の面で大きな道具になっている——と語っています。',
      sourceLabel: 'MLB.com「Yoga keeps Hendricks centered on mound」（Carrie Muskat、2017年3月25日）',
      sourceHref: 'https://www.mlb.com/news/cubs-kyle-hendricks-finds-strength-in-yoga-c220896142',
    },
    field: {
      title: 'メジャーリーグのクラブハウスでは',
      text: 'MLBの球団でも、ヨガは体づくりに取り入れられています。ボルティモア・オリオールズでは、ヨガ指導者トレーシー・ヘイズの機能的ヨガが球団のプログラムになり、横隔膜を使った効率のよい呼吸も教えています。2020年の夏には、MLB全体で股関節の動き・体幹・呼吸を中心にしたクラスが行われました。投球の指導と研究で知られるドライブライン・ベースボールは、踏み出した足が着いた瞬間に腰は開き、上半身はまだ閉じている「捻転差」と、胸椎（背中の中ほど）を回せることが投球に大切だとしています。そのための動きとして、猫と牛のポーズ、鳩のポーズ、橋のポーズ、座って行う90/90の股関節回旋などが紹介されています。',
      sources: [
        { label: 'MLB.com「Yoga & Baseball: Balancing the Power of the Mind and Body」（Logan Jones、2020年9月23日）', href: 'https://www.mlb.com/news/featured/yoga-baseball-balancing-the-power-of-the-mind-and-body' },
        { label: 'Driveline Baseball「Mobility & Pitching Mechanics」（Kyle Rogers、2017年5月12日）', href: 'https://drivelinebaseball.com/blogs/blog/mobility-pitching-mechanics' },
      ],
    },
  },
  {
    id: 'tennis',
    name: 'テニス',
    aim: [
      'テニスは、激しいラリーで息が上がった状態から、数十秒で次のサーブへ集中を作り直すスポーツです。ポイントの合間で呼吸を立て直す力を育てます。',
      '相手がショットの前に息を吸う間合いを感じ取ること、ダブルスではパートナーと息を合わせることも駆け引きの一部です。',
    ],
    sukshma: '手の指・手首・肘・肩と足首を、呼吸に合わせて一つずつ小さく動かします。ラケットを握る指先と、一歩目を踏む足首の感覚を目覚めさせます。',
    poses: [
      { poseId: 'tadasana', cue: '足の指で床をとらえ、地面を押し返す感覚を確かめます。構えから一歩目を踏み出す土台です。' },
      { poseId: 'trikonasana', cue: '足の裏で地面を押し、その力を体の側面まで通します。体をひねって打つ動きの土台です。' },
      { poseId: 'vrksasana', cue: '足の指で床をとらえ、片脚で立ちます。走りながら打つときのバランス感覚を養います。' },
    ],
    completeBreath: '試合前やチェンジコートで、上がった呼吸を深くゆっくりした呼吸に戻します。',
    kumbhaka: 'Box Breathing。サーブ前のルーティンにし、息を保つ間でリズムを一定にします。',
    meditation: 'まず数息観で、ポイントの合間に心を一点に集めます。次に、失ったポイントへの想念を評価せずに流し、次の1球に戻ります。',
    meditationLink: SUSOKU,
  },
  {
    id: 'swimming',
    name: '水泳',
    aim: ['水泳は、息を吸うタイミングが泳ぎに決められているスポーツです。限られた瞬間に大きく吸い、水の中で長く吐く力が求められます。陸の上で、呼吸を大きく使い、吐く息をコントロールする力を育てます。'],
    sukshma: '肩・首・手首と足首を、呼吸に合わせて一つずつ小さく動かします。水をとらえる手先と、水を蹴る足首の感覚を目覚めさせます。',
    poses: [
      { poseId: 'bhujangasana', cue: '手のひらと指で床を押し、胸と肩の前を開きます。水をかく肩まわりを目覚めさせます。' },
      { poseId: 'catcow', cue: '手の指で床を押し、背骨を波のように動かします。うねる動きの土台です。' },
      { poseId: 'balasana', cue: '泳いだあと、背中と肩を休め、血の巡りを落ち着けます。' },
    ],
    completeBreath: 'おなか・胸・鎖骨の順に息を満たし、吐く息を長く均一に保つ練習です。泳ぐ前に陸の上で行います。',
    kumbhaka: 'Box Breathing。陸の上での練習に限ります。',
    meditation: '泳いだあと、まず呼吸に心を集め、次に体の各部の感覚を評価せずに順に眺めながら、体をゆるめて呼吸をふだんのリズムに戻します。',
    meditationLink: NIDRA,
    note: '水の中で息を止める練習は、絶対に行わないでください。潜る前に速く大きな呼吸をくり返すことも、しないでください。',
  },
  {
    id: 'sumo-budo',
    name: '相撲・武道',
    aim: ['相撲や武道（柔道・剣道・空手など）は、相手と向き合い、呼吸の間合いで勝負が決まる競技です。相撲の立ち合いは、仕切りの中で互いの息が合ったところで立ちます。武道では、相手が息を吸う瞬間のように力が出にくい間を捉えることが大切とされます。自分の呼吸を乱さず、相手の息を読む力を育てます。'],
    sukshma: '足の指と足首（すり足・踏み込み）、手の指と手首（まわしや道着、竹刀をつかむ）、首を、呼吸に合わせて一つずつ小さく動かします。相手に触れる指先と、床をとらえる足先の感覚を目覚めさせます。',
    poses: [
      { poseId: 'tadasana', cue: '足の指で床をとらえ、足の裏全体で地面を押します。すり足と踏み込みの土台です。' },
      { poseId: 'vrksasana', cue: '足の指で床をとらえ、片脚で地面を押して立ちます。四股や蹴りの片脚バランスを養います。' },
      { poseId: 'setu-bandhasana', cue: '足の裏で床を押し、その反発でお尻を持ち上げます。立ち合いで前に出る「地面を押す力」を股関節に通す練習です。' },
    ],
    completeBreath: 'おなか（腹式）を土台に胸（胸式）、鎖骨の順に満たし、ゆっくり吐きます。仕切りや構えの前に、呼吸を深くゆっくりした状態に整えます。',
    kumbhaka: 'Box Breathing。息を保つ間を自分でコントロールする練習です。仕切りや構えの中でも呼吸を乱さない土台になります。',
    meditation: 'まず数息観で、自分の息に心を集めます。次に、一点にとらわれず相手の体全体を眺めます（武道でいう「遠山の目付」）。相手の息の変化に気づく目を養います。',
    meditationLink: SUSOKU,
    note: '当たる・組む練習の最中に、息を止め続けないでください。クンバカは静かな場所で、一人で練習します。',
  },
  {
    id: 'singers',
    name: '歌う人（声楽家）',
    aim: ['声は、次のような細かなコントロールが重なってできています。'],
    aimSteps: [
      '完全呼吸をコントロールし、息の量をコントロールする',
      '声帯を微妙にコントロールする',
      '口腔の形を微妙にコントロールする',
      '唇や鼻腔の形を絶妙にコントロールする',
      '舌の位置と形をコントロールする',
      '最後に、その響きを全身に響かせる',
    ],
    aimAfterSteps: '呼吸から体の隅々までを意識で動かすハタ・ヨーガと呼吸法は、そのまま歌の土台になります。息を吸う量・保つ力・吐く速さと、顔や口まわりの細かな動き、全身の響きを育てます。',
    sukshma: '首・肩・顎に加え、唇・舌・顔・目を、呼吸に合わせて一つずつ小さく動かします。声を形づくる口まわりの細かな感覚を目覚めさせ、声の通り道の力みをほどきます。',
    poses: [
      { poseId: 'tadasana', cue: '足の指を広げて床を押し、その反発で頭までまっすぐ伸びます。声を支える立ち姿勢の土台です。' },
      { poseId: 'catcow', cue: '手の指で床を押し、背骨の動きと呼吸を合わせます。息と体がいっしょに動く感覚をつかみます。' },
      { poseId: 'vajrasana', cue: '座って背すじを伸ばし、おなかと背中が呼吸で動くのを感じます。' },
    ],
    completeBreath: '完全なヨガ呼吸、あわせて腹式呼吸と胸式呼吸。腹式と胸式を別々に意識できるようにしたうえで、おなか→胸→鎖骨の順に満たします。吐くときは、息が一定の速さで長く続くようにコントロールします。',
    kumbhaka: 'Box Breathing。息を吸ったあとに保ち、力まずに吐き始める感覚を身につけます。長いフレーズを歌う土台になります。',
    meditation: 'まず数息観で、本番前の緊張の中でも自分の息に心を集めます。次に、緊張や不安の想念を評価せずに眺め、響きを感じられる静けさに戻ります。',
    meditationLink: SUSOKU,
    finishing: {
      text: 'ブラーマリー（ハチの呼吸）。吐きながら「ん〜」とハミングし、頭や顔に響きを感じます。発声練習の前の準備に使います。',
      link: { practiceId: 'brahmari', label: 'ブラーマリーを練習する' },
    },
  },
];

export const SPORTS_YOGA_SOURCES = [
  { label: 'Rooks JD ほか（2017）J Cogn Enhanc 1:141–153', href: 'https://link.springer.com/article/10.1007/s41465-017-0016-5' },
  { label: 'Wu J, Ai L（2025）PLoS One 20(6):e0327134', href: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12193906/' },
  { label: 'インド政府AYUSH省 共通ヨガ・プロトコル（CYP）第4版・2019年5月', href: 'https://www.mea.gov.in/images/pdf/common-yoga-protocol-english.pdf' },
];

export function getSportsYogaPage(id: string | null | undefined): SportsYogaPage | undefined {
  return SPORTS_YOGA_PAGES.find((p) => p.id === id);
}

import type { Policy, Qualification } from './certification.ts';
import type { Audience, ExpiryRule, Order, Parties, Product } from './orders.ts';

/*
  2026-12-27: 受験規約、キャンセル・返金規定、特定商取引法に基づく表示、申込みの最終確認。
  もとの原稿は「呼吸検定_受験規約_返金規定_特商法表示_原稿」（2026-12-27案）。

  - 販売者・価格・回数・日数・合格点は、ここに書かない。DBの1か所から受け取って文に入れる。画面と規約と実際の動きが食い違わないようにするため。
  - 決まっていないものは【　】のまま出す。【　】が1つでも残っていれば、本番では申し込めない（gaps）。
  - 文を変えたら LEGAL.version を変える。申込のときの全文は、注文ごとに残す。
*/
export const LEGAL = {
  version: 'draft-2026-12-29',
  /** 決まったら日付を入れる。 */
  effective: null as string | null,
  updated: null as string | null,
  /** 動作を確かめた端末・OS・ブラウザ。 */
  environment: null as string | null,
  /** 登録を消したあとの、合格番号の記録の保存期間と起算日。 */
  keepAfterDelete: null as string | null,
  site: 'https://yogai.net',
} as const;
/** 試験を始める直前の説明。申込のときの条件とは別に、押したことを確かめる。 */
export const START = {
  version: 'start-2026-12-29',
  text: (minutes: number) => `この先で「試験を開始する」を押し、サーバーが開始を受け付けると、1回分を使用し、自己都合による返金は原則できなくなります。画面を閉じても${minutes}分の制限時間は進みます。受験期限の近くで始めると、残りの回を受けられないことがあります。`,
};

export type LegalPageId = 'terms' | 'refund' | 'tokusho';
export interface LegalDoc { id: LegalPageId; title: string; date: string; sections: { h: string; p: string[] }[] }
/** 規約と画面に入れる値。すべてDBから来る。null は「決まっていない」。 */
export interface Sale {
  product: Product;
  title: string;
  exam: { questions: number; minutes: number; pass: number; safety: number; safetyOf: number; critical: number; emergency: boolean; retakeHours: number };
  parties: Parties;
  general: number | null;
  member: number | null;
  memberMonths: number | null;
  /** 割引を1人1回に限るか。限らないときは、申込みのたびに会員資格を確かめる。 */
  memberOnce?: boolean;
  memberFee: number | null;
  /** 新しい注文を受ける決済口座が、決まっていて使えるか。 */
  account?: boolean;
}
export type Row = [string, string];
export interface Contract {
  legal: string; version: string; parties: Parties; product: Pick<Product, 'id' | 'name' | 'attempts' | 'windowDays' | 'expiryRule'>;
  audience: Audience; amount: number; general: number; refund: LegalDoc; final: Row[];
}

export const examOf = (p: Policy): Sale['exam'] => {
  const questions = Object.values(p.blueprint).reduce((n, x) => n + x, 0);
  return { questions, minutes: p.minutes, pass: Math.ceil(questions * p.passRate - 1e-9), safety: p.safety.min, safetyOf: p.blueprint[p.safety.field] ?? 0, critical: p.criticalCount, emergency: p.criticalAlways === 'emergency', retakeHours: p.retakeAfterHours };
};
export const saleTitle = (q: Qualification) => q.name;

const DAY = 86_400_000;
const JST = 9 * 3_600_000;
/** 受験できる期限。この時刻の手前まで始められる。 */
export function expiryOf(at: number, days: number, rule: ExpiryRule = 'exact'): number {
  return rule === 'exact' ? at + days * DAY : (Math.floor((at + JST) / DAY) + days + 1) * DAY - JST;
}
/** 止まっていた分を足した期限。延ばしたあとは、少なくとも14日を確保する。もとの期限より短くはしない。 */
export const extended = (expiresAt: number, stoppedAt: number, now: number): number => Math.max(endOfDay(expiresAt - 1 + Math.max(0, now - stoppedAt)), expiryOf(now, 14, 'day_end'));
/** 日本時間で、その時刻を含む日の終わり。 */
export const endOfDay = (t: number): number => expiryOf(t, 0, 'day_end');
/** 始められる最後の時刻を、日本時間の文にする。 */
export function lastStart(expiresAt: number): string {
  const d = new Date(expiresAt - 1 + JST);
  return `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日 ${d.getUTCHours()}時${String(d.getUTCMinutes()).padStart(2, '0')}分`;
}

const yen = (n: number) => `${n.toLocaleString('en-US')}円`;
const or = (v: string | null | undefined, label: string) => (v && v.trim() ? v.trim() : `【${label}】`);
const page = (id: string) => `${LEGAL.site}/?entry=kentei&page=${id}`;
const deadline = (p: Product) => (p.expiryRule === 'day_end'
  ? `決済が完了した日の翌日を1日目として${p.windowDays}日目の23時59分（日本時間）まで`
  : `決済が完了した時刻から${p.windowDays}日後の同じ時刻（日本時間）まで`);

function discount(s: Sale): string[] {
  if (s.member === null) return [];
  return [
    `連盟の正会員で、会費を${s.memberMonths ?? '【必要な月数】'}か月分以上お支払い済みの方は、申込前に連盟による本人・会員資格・入金の確認が完了すると、${s.title}を${s.memberOnce ? '1人1回に限り' : ''}${yen(s.member)}（税込）でお申し込みいただけます。会費無料の月だけでは対象になりません。${s.memberOnce ? '退会・再入会によって割引回数は戻りません。' : '改めて申し込むときも、その時点で条件を満たしていれば対象です。1件の申込みに重ねて使うことはできません。会員番号は、ご本人のものに限ります。'}申込み後の退会で差額を請求することはありません。`,
    `確認中は一般価格です。割引を希望する方は、確認完了後、決済前に${yen(s.member)}と表示されていることをお確かめください。一般価格で申込み後の割引への変更は原則できません。当方の確認・表示の誤りは訂正します。${s.memberOnce ? '全額取消しの場合は割引の利用回数を戻します。' : ''}`,
    `連盟の正会員会費は月額${s.memberFee === null ? '【会費】' : yen(s.memberFee)}です。入会は別契約で、退会まで会費がかかります。この受験申込みで入会や会費の決済は行いません。`,
  ];
}

/** 再受験できる時期。 */
const retake = (e: Sale['exam']) => `前回の試験の開始から${e.retakeHours}時間が過ぎ、不合格が確定した後`;
/** 残りの回を使い切れないことがある、という注意。 */
const tight = (attempts: number) => `受験期限の近くで申し込んだり、試験を始めたりすると、最大${attempts}回を使い切れないことがあります。`;

export function legalDocs(s: Sale): LegalDoc[] {
  const { product: p, exam: e, parties: x } = s;
  const seller = or(x.seller, '販売者名');
  const mail = or(x.contact.email, '問い合わせ先');
  const price = s.general === null ? '【一般受験料】' : yen(s.general);
  const again = p.attempts - 1;
  const date = `施行日 ${or(LEGAL.effective, '施行日')}`;
  const terms: LegalDoc = {
    id: 'terms', title: `${s.title} 受験規約`, date,
    sections: [
      { h: '第1条　検定の目的と契約の相手方', p: [
        `${s.title}は、呼吸の基礎知識と日常生活での安全な判断を確認するオンラインの筆記試験です。販売者は${seller}、合格を認定する団体は${x.certifier}（以下「連盟」）です。受験契約は、申込者と販売者との間で成立します。`,
        '合格証は本検定に合格した事実を示します。医療行為や指導を行う資格、国家資格、外国政府の認定、呼吸マネージャーの資格は付与されません。試験中に呼吸法を実践する必要はありません。',
      ] },
      { h: '第2条　申込み', p: [
        '受験者本人がYOGA AIのアカウントで申し込みます。未成年の方は、親権者など法定代理人の同意を得てください。連盟への入会や、ヨガの経験は必要ありません。',
        '申込者は最終確認画面で内容を確認し、誤りがあれば訂正してから、有料で申し込むボタンを押してください。決済が完了し、販売者の承諾が申込完了画面またはメールで申込者に届いた時に契約が成立します。決済後に完了を確認できないときは、再購入せず窓口にご連絡ください。',
      ] },
      { h: '第3条　受験料と提供開始', p: [
        `一般受験料は1人1申込み${price}（税込）です。クレジットカードで申込時に一括決済します。自動更新や月額課金はありません。受験、採点、合格時の電子合格証発行を含みます。端末代、通信料、任意の印刷費は受験者の負担です。`,
        '契約成立後、決済が完了した当日から受験できます。受験権は本人専用です。譲渡、貸与、複数人での利用はできません。',
        ...discount(s),
      ] },
      { h: '第4条　回数と期限', p: [
        `1申込みで初回と、不合格時の再受験${again}回まで、合計最大${p.attempts}回受験できます。合格した時点でその申込みは終了します。再受験は、${retake(e)}に可能です。再購入や再登録をしても待ち時間は短くなりません。`,
        `${deadline(p)}に各試験を開始してください。期限内に開始した試験は、期限を過ぎても制限時間まで解答できます。待ち時間中に期限が来ると残りの回は使えません。${tight(p.attempts)}${p.attempts}回不合格または期限満了後に改めて受験するには新規申込みが必要です。`,
      ] },
      { h: '第5条　試験の開始と採点', p: [
        `1回${e.questions}問、四肢択一、制限時間${e.minutes}分です。「試験を開始する」を押し、サーバーが開始を受け付けた時点で1回を使用します。画面を閉じたり通信が切れたりしても時間は進みます。同じアカウントで時間内に戻ると、サーバーに保存された解答から再開できます。提出時または時間切れの時点で保存された解答を採点し、未解答は不正解とします。`,
        `合格には、①全${e.questions}問中${e.pass}問以上正解、②安全分野${e.safetyOf}問中${e.safety}問以上正解、③指定必須${e.critical}問すべて正解、のすべてが必要です。必須${e.critical}問は${e.questions}問に含ま${e.emergency ? 'れ、うち1問は救急対応です' : 'れます'}。どの問題が必須かは表示しません。再受験で同じ問題が出ることがあります。`,
      ] },
      { h: '第6条　結果と訂正', p: [
        '採点後に結果を画面でお知らせします。出題に誤りがあれば対象者全員の該当問題を正解として再採点し、点数は下げません。必須問題に誤りがあり、その確認が合格に必要な場合は、同じ領域の代替問題に無料で回答し、正解した後に合格証を発行します。代替問題は受験回数に含めず、期限後も回答できる機会を設けます。',
        `採点や判定に疑問があるときは、注文番号、受験日時、疑問点を${mail}へお知らせください。記録を確認し、理由と結果を回答します。`,
      ] },
      { h: '第7条　受験の公正', p: [
        '代理受験、他人や生成AIへの解答依頼、受験中の解答検索、試験問題の撮影・複製・公開・第三者への提供、受験回数や採点の不正な操作を禁止します。読み上げなど、解答を代行しない支援機能は利用できます。',
        '不正の疑いがある場合、販売者または連盟は結果の確定を一時保留し、理由を伝え、本人の説明を受けた上で判断します。不正が確認された場合は、内容と程度に応じて受験の無効、合格の取消し等を行い、理由と再確認の窓口を通知します。',
        '合格の取消しは、代理受験、なりすまし、試験問題の不正な取得や販売、その他の重大な規約違反、重大な採点・判定の誤りなどの場合に限ります。原則として、保留、事実の確認、本人への通知、14日間の説明・異議申立ての機会を経て、連盟の認定責任者が判断します。運営側の誤りによって、受験者に不利益が生じないようにします。',
        '保留を解除し、本人に責任がなかった場合は、保留していた期間の分だけ受験期限を延ばし、解除後少なくとも14日間は受験できるようにします。',
      ] },
      { h: '第8条　合格証の発行', p: ['合格後に氏名を登録すると、電子合格証を表示し、ブラウザの印刷機能で保存できます。郵送はありません。連盟の正会員を退会しても合格の事実は失われません。番号照会の取扱いは第9条をご覧ください。'] },
      { h: '第9条　合格番号の照会', p: [`合格番号を知る人は、[合格番号の確認ページ](${page('number')})で検定名、合格番号、発行日、有効・無効の状態、認定主体を確認できます。氏名、メールアドレス、点数、解答は照会結果に表示しません。番号だけで本人であることを証明することはできません。合格番号の共有先はご自身でお選びください。`] },
      { h: '第10条　アカウントの削除', p: [
        `YOGA AIのアカウントを削除すると、受験画面や合格証の表示にアクセスできなくなります。削除前に合格証を保存してください。未受験分や返金手続中の注文がある場合は、削除前に${mail}へご連絡ください。削除だけでは返金申請になりません。再登録しても受験回数はリセットされません。`,
        `削除後も、合格番号の照会は利用できます。残す項目は、合格番号、検定名、認定主体、発行日、有効・無効の状態、合格証の氏名です。氏名の削除、照会の停止、合格証の出し直しは、合格番号と再発行コードを使って、合格番号の確認ページから本人が行えます。保存期間と起算日は${or(LEGAL.keepAfterDelete, '削除後の保存期間・起算日')}です。注文や返金に関する記録は法令上必要な範囲などで保存します。削除後も注文の確認や返金の相談を受け付けます。`,
      ] },
      { h: '第11条　情報の利用', p: [`申込みの受付、会員資格の確認、決済、受験管理、採点、合格証の発行・照会、不正防止、返金、問い合わせ対応のため、必要な情報を取り扱います。各事業者が取り扱う情報、提供先、保存期間、開示等の窓口は[プライバシーポリシー](${LEGAL.site}/privacy)に記載します。`] },
      { h: '第12条　取消しとサービスの中断', p: [`申込みの取消し、重複決済、システム障害時の対応は、受験契約の一部をなす[キャンセル・返金規定](${page('refund')})に従います。計画的な保守は事前に告知し、受験に影響が出る場合は期限延長などの対応を行います。販売者が法令上負う責任を免除するものではありません。`] },
      { h: '第13条　適用条件と変更', p: ['申込時に提示した規約、返金規定、受験料と受験条件を当該申込みに適用します。改定する場合は変更内容と適用日を事前に掲示し、原則として改定後の申込みから適用します。YOGA AI共通利用規約と本規約が異なる場合、本検定については本規約を優先します。準拠法は日本法とし、適用される強行法規に基づく権利を妨げません。'] },
    ],
  };
  const refund: LegalDoc = {
    id: 'refund', title: 'キャンセル・返金規定', date: `${s.title}　${date}`,
    sections: [
      { h: '1　初回試験の開始前', p: [
        '受験期限内で、初回の試験を開始する前に取消しのお申し出が届いた場合、受験料を全額返金します。手数料は差し引きません。教科書の閲覧、お試し問題の利用、決済だけでは試験開始になりません。',
        '「試験を開始する」を押し、サーバーが開始を受け付けた時点を試験開始とします。窓口の営業時間外でも、当方のメールサーバー等に申出が届いた日時で判断します。お申し出の後は受験を開始しないでください。',
      ] },
      { h: '2　開始後または受験期限後', p: ['初回試験開始後の自己都合による中断、不合格、残りの再受験の辞退、受験者の都合による期限切れ（一度も受験しないまま期限が過ぎた場合を含みます）は、原則として返金の対象外です。受験料は初回の受験・採点と合格時の合格証発行等を含む一括料金です。不合格時の再受験に別料金は設定していません。'] },
      { h: '3　重複決済・提供の不具合', p: [
        '同じ申込みで代金が二重に引き落とされた場合は、受験の有無にかかわらず、重複分を全額返金します。決済後に受験権が付かない場合は、再購入せずにご連絡ください。決済を確認し、受験権を付与して利用できなかった期間を補います。',
        '販売者側の障害で問題が表示されない、解答を保存できないなど、正常に受験できなかった場合は、該当回を消費扱いにせず、その回による待ち時間を解除し、復旧後少なくとも14日間は無料で受験できるようにします。もとの受験期限の方が長いときは、短くしません。合理的な期間内に提供できない場合や、販売者の都合で中止し受験目的を達成できない場合は、当該申込みの受験料を全額返金します。',
        '端末や通信回線の不具合でも、原因が分からないときはご相談ください。記録を確認し、対応をお知らせします。法令に基づく取消し、解除、返金、損害賠償等の権利は制限しません。',
      ] },
      { h: '4　申請方法と返金時期', p: [
        `受験期限内で、初回の試験を始める前の取消しは、YOGA AIの受験画面の「申込を取り消す」から手続きできます。メールの場合は、${mail}へ、件名を「${s.title} 取消し・返金」とし、注文番号、登録メールアドレス、申出内容、障害の場合は発生日時をお知らせください。番号が不明でもご相談いただけます。カード番号、暗証番号、試験問題の画像は送らないでください。`,
        '返金の処理が完了しなかったときは、当方から連絡し、別の方法による返金、または受験できる状態への復旧と期限の延長を行います。営業日は土日祝日と年末年始（12月29日〜1月3日）を除く平日です。原則5営業日以内に一次回答します。返金決定から7営業日以内に、元のお支払い方法へ返金処理を行います。明細への反映日はカード会社によって異なります。全額返金した注文の受験権は終了します。重複分だけを返した場合、正しい注文は有効です。',
      ] },
    ],
  };
  const tokusho: LegalDoc = {
    id: 'tokusho', title: '特定商取引法に基づく表示', date: `${s.title}　最終更新日 ${or(LEGAL.updated, '更新日')}`,
    sections: [
      { h: '販売者名', p: [seller] },
      { h: '代表者または通信販売業務の責任者', p: [or(x.contact.rep, '氏名')] },
      { h: '所在地', p: [`〒${or(x.contact.postal, '郵便番号')} ${or(x.contact.address, '実際の営業所在地・建物名・部屋番号')}`] },
      { h: '電話番号', p: [`${or(x.contact.phone, '連絡可能な電話番号')}　受付 ${or(x.contact.hours, '曜日・時間・休業日／日本時間')}`] },
      { h: 'メールアドレス', p: [mail] },
      { h: '販売サイト', p: [`[${LEGAL.site}/](${LEGAL.site}/)`] },
      { h: '商品', p: [`${s.title}（オンライン試験）　1人1申込み`, `初回1回と不合格時の再受験${again}回まで、採点、合格時の電子合格証を含みます。合格後の再受験はできません。合格認定主体は${x.certifier}です。継続課金や入会義務はありません。`] },
      { h: '受験料', p: [`一般 ${price}（税込）`, ...discount(s)] },
      { h: '受験料以外の費用', p: ['端末代、インターネット通信料、任意の印刷費はお客様のご負担です。送料、当方が請求する決済手数料、電子合格証の別途発行料はありません。'] },
      { h: '支払方法・支払時期', p: ['クレジットカード（Stripe経由）。申込時に一括決済します。口座からの引落日はカード会社の定めによります。'] },
      { h: '提供時期', p: ['契約成立後ただちにYOGA AIで受験できます。採点後に結果を表示し、合格後、氏名の登録が完了すると電子合格証を表示できます。紙の合格証の発送はありません。'] },
      { h: '申込期間', p: ['通年受付。期間限定の募集は、開始日と締切日時を募集ページと申込最終確認画面に表示します。'] },
      { h: '受験期限', p: [`${deadline(p)}に試験開始。決済が完了した当日から受験できます。再受験は、${retake(e)}、期限内に限ります。${tight(p.attempts)}`] },
      { h: '利用環境', p: [`本人のYOGA AIアカウントと安定したインターネット接続が必要です。対応端末・OS・ブラウザは${or(LEGAL.environment, '動作確認済みの環境')}です。`] },
      { h: 'キャンセル・返金', p: [`期限内かつ初回開始前に、YOGA AIの受験画面または${mail}へ届いた取消しは全額返金します。開始後・期限後の自己都合は原則返金対象外です。重複決済は重複分を返金します。販売者側の障害には無料再受験・期限延長、提供できない場合には全額返金で対応します。詳細は[キャンセル・返金規定](${page('refund')})をご覧ください。法令に基づく権利は妨げません。`] },
    ],
  };
  return [terms, refund, tokusho];
}

/** 申込みの最終確認。画面に出したものと同じ内容を、注文にも残す。 */
export function finalCheck(s: Sale, audience: Audience, amount: number, now: number): Row[] {
  const { product: p, exam: e, parties: x } = s;
  const again = p.attempts - 1;
  return [
    ['販売者', or(x.seller, '販売者名')],
    ['認定主体', x.certifier],
    ['申込み', `${s.title}　オンライン試験　本人1人分・1件`],
    ['適用区分', audience === 'member' ? '正会員' : '一般'],
    ['お支払い総額', `${yen(amount)}（税込）`],
    ['お支払い', 'クレジットカードで今すぐ1回払い。自動更新・月額課金はありません。端末代、通信料、任意の印刷費はご負担ください。'],
    ['受験できる時期と回数', `決済が完了した当日から受験できます。初回1回と不合格時の再受験${again}回まで、合計最大${p.attempts}回です。合格すると終了します。再受験は、${retake(e)}にできます。`],
    ['受験期限', `${deadline(p)}に開始してください。今申し込む場合の最終開始日時は${lastStart(expiryOf(now, p.windowDays, p.expiryRule))}（日本時間）です。期限内に開始した試験は、制限時間まで受けられます。${tight(p.attempts)}`],
    ['申込期間', '通年受付'],
    ['試験と合格', `四肢択一${e.questions}問・${e.minutes}分。全体${e.pass}問以上、安全${e.safetyOf}問中${e.safety}問以上、必須${e.critical}問全問正解のすべてを満たすと合格です。合格時の電子合格証を含みます。`],
    ['取消し・返金', `期限内で初回試験開始前に、受験画面または${or(x.contact.email, '問い合わせ先')}へ届いた取消しは全額返金します。開始後・期限後の自己都合は原則返金対象外です。重複決済や販売者側の障害には返金規定に沿って対応します。`],
    ...(s.member === null ? [] : [['正会員割引', audience === 'member'
      ? `${s.memberOnce ? '1人1回の割引を使います。' : '今の会員資格と会費のお支払いを確認した、正会員の価格です。'}申込み後の退会で差額を請求することはありません。${s.memberOnce ? '全額取消しの場合は割引の利用回数を戻します。' : ''}`
      : '今回は一般価格です。一般価格で申込み後の割引への変更は原則できません。割引を希望する方は、連盟の確認が終わり、割引後の金額が表示されてから申し込んでください。'] as Row]),
  ];
}

/** 本番で売る前に、まだ足りないもの。空なら売れる。 */
export function gaps(s: Sale, approved: boolean): string[] {
  const text = JSON.stringify([legalDocs(s), finalCheck(s, 'general', s.general ?? 0, 0)]);
  const found = [...text.matchAll(/【([^】]+)】/g)].map((m) => m[1]);
  const { seller, paymentContractor, payee } = s.parties;
  if (!paymentContractor?.trim()) found.push('Stripeの契約者');
  if (!payee?.trim()) found.push('代金の受領者');
  if (s.account !== true) found.push('代金を受け取る決済口座');
  // 契約の相手と、決済の契約者・入金先が違うまま売らない。
  if (seller?.trim() && [paymentContractor, payee].some((v) => v?.trim() && v.trim() !== seller.trim())) found.push('販売者とStripeの契約者・受領者の一致');
  if (LEGAL.version.startsWith('draft')) found.push('規約の正式な版');
  if (!approved) found.push('回数・日数・販売者の最終確認');
  return [...new Set(found)];
}

export async function legalHash(docs: LegalDoc[]): Promise<string> {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([LEGAL.version, docs])));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export function contractOf(s: Sale, docs: LegalDoc[], legal: string, audience: Audience, amount: number, now: number): Contract {
  const { id, name, attempts, windowDays, expiryRule } = s.product;
  return { legal, version: LEGAL.version, parties: s.parties, product: { id, name, attempts, windowDays, expiryRule }, audience, amount, general: s.general ?? amount, refund: docs.find((d) => d.id === 'refund')!, final: finalCheck(s, audience, amount, now) };
}

/** Stripeの支払い画面に出す説明。1200字まで。同じ注文からは、いつも同じ文になる。 */
export function checkoutText(o: Order): { description: string; note: string } | null {
  const c = o.contract;
  if (!c) return null;
  const p = c.product;
  return {
    description: `オンライン試験 1人1申込み。最大${p.attempts}回まで受験できます。税込。`,
    note: [
      `**販売者**：${or(c.parties.seller, '販売者名')}`,
      '**お支払い**：今回1回だけです。自動更新はありません。',
      `**受験**：お支払いのあと、すぐに始められます。${lastStart(expiryOf(o.createdAt, p.windowDays, p.expiryRule))}（日本時間）までに開始してください。`,
      '**取消し**：期限内で初回の試験を始める前なら、全額を返金します。開始後・期限後の自己都合による返金は、原則としてできません。',
      `**連絡先**：${or(c.parties.contact.email, '問い合わせ先')}`,
      `[受験規約](${page('terms')})　[キャンセル・返金規定](${page('refund')})　[特定商取引法に基づく表示](${page('tokusho')})`,
      '内容を直すときは、この画面の「戻る」からYOGA AIへ戻ってください。',
    ].join('\n\n'),
  };
}

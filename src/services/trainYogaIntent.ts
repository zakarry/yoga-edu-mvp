import { detectSafetyKeyword, isRedFlag } from './safetyAndIntent';

// 「電車でヨガしたい」「会社の椅子でできることは？」のように、乗り物の中や座ったままの場面での実践を求められたとき、
// AI先生は電車yoga（座ったままの組み立て）を案内する。
// 痛みや体調の言葉があるとき、安全確認の途中のときは、ここでは答えず、いつもの安全の流れに任せる。
// 「会社で嫌なことがあった」「通勤がつらい」のような気持ちの話は、実践の相談ではないので案内に切り替えない。

const NAMED = /電車yoga|電車ヨガ/i;
const TRANSIT = /電車|でんしゃ|通勤|つうきん|地下鉄|新幹線|車内|移動中|乗り物|バスの中|バスで|飛行機|機内/;
const SEATED = /会社|職場|オフィス|デスク|仕事中|仕事の合間|待ち時間|待合|座ったまま|座りながら|椅子に座って|椅子で/;
// 実践の相談であることを示す言葉（場所の言葉だけでは切り替えない）
const ASKS_FOR_PRACTICE = /できる|できます|できそう|やれる|やりたい|したい|ヨガ|よが|yoga|おすすめ|オススメ|何か|なにか/i;

const STEPS = '足指yoga → 完全呼吸 → クンバカ（Box Breathing）→ 瞑想の順に進みます。瞑想は、数息観かマインドフルネス瞑想を選べます。';

export const TRAIN_YOGA_REPLY =
  `乗り物の中なら「電車yoga」があります。座ったまま約10分で、${STEPS}立っているときは、手すりやつり革を持ち、足裏の感覚を確かめるだけにしてください。`;

export const SEATED_YOGA_REPLY =
  `座ったままなら「電車yoga」が使えます。電車の中向けに作った約10分のプログラムで、椅子に座っていれば、会社や待ち時間でもそのまま行えます。${STEPS}音声が流れるので、周りに人がいるときはイヤホンを使ってください。`;

export const TRAIN_YOGA_ACTION = { type: 'open_train_yoga', targetId: 'train-yoga', label: '電車yogaを始める' } as const;

export type TrainYogaContext = 'transit' | 'seated';

/** 電車yogaを案内する場面か。案内しないときは null。 */
export function trainYogaContext(userMessage: string, safetyHoldActive = false): TrainYogaContext | null {
  if (safetyHoldActive) return null;
  if (detectSafetyKeyword(userMessage) || isRedFlag(userMessage)) return null;
  if (NAMED.test(userMessage)) return 'transit';
  if (!ASKS_FOR_PRACTICE.test(userMessage)) return null;
  if (TRANSIT.test(userMessage)) return 'transit';
  if (SEATED.test(userMessage)) return 'seated';
  return null;
}

export function isTrainYogaRequest(userMessage: string, safetyHoldActive = false): boolean {
  return trainYogaContext(userMessage, safetyHoldActive) !== null;
}

export function trainYogaReplyFor(context: TrainYogaContext): string {
  return context === 'seated' ? SEATED_YOGA_REPLY : TRAIN_YOGA_REPLY;
}

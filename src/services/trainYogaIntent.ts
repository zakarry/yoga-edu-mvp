import { detectSafetyKeyword, isRedFlag } from './safetyAndIntent';

// 「電車でヨガしたい」のように、電車・通勤の中での実践を求められたとき、AI先生は電車yoga（座ったままの組み立て）を案内する。
// 痛みや体調の言葉があるとき、安全確認の途中のときは、ここでは答えず、いつもの安全の流れに任せる。

const TRAIN_PATTERN = /電車|でんしゃ|通勤|つうきん|地下鉄|新幹線|車内|電車yoga|電車ヨガ|移動中|乗り物|バスの中|バスで|飛行機|機内/i;

export const TRAIN_YOGA_REPLY =
  '乗り物の中なら「電車yoga」があります。座ったまま約10分で、足指yoga → 完全呼吸 → クンバカ（Box Breathing）→ 瞑想の順に進みます。瞑想は、数息観かマインドフルネス瞑想を選べます。立っているときは、手すりやつり革を持ち、足裏の感覚を確かめるだけにしてください。';

export const TRAIN_YOGA_ACTION = { type: 'open_train_yoga', targetId: 'train-yoga', label: '電車yogaを始める' } as const;

export function isTrainYogaRequest(userMessage: string, safetyHoldActive = false): boolean {
  if (safetyHoldActive) return false;
  if (!TRAIN_PATTERN.test(userMessage)) return false;
  if (detectSafetyKeyword(userMessage) || isRedFlag(userMessage)) return false;
  return true;
}

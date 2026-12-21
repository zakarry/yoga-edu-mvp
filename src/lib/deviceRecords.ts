/**
 * 2026-12-22: 端末に残る個人の記録を、持ち主ごとに扱う。
 *
 * これまで localStorage の鍵は利用者ごとに分かれておらず、ログアウトでも
 * 消えなかった。そのため同じブラウザを使う次の人に、前の人の診断結果・
 * AI先生の記憶・実践記録・週の目標が「自分のもの」として見えていた。
 * 新規登録した人が、診断していないのに診断結果を見る状態だった。
 *
 * 規約 第11条は「退会すると、ログイン、診断履歴、実践記録、AI先生の記憶…を
 * 削除します」と約束している。端末側に残り続けるなら、その約束も守れていない。
 *
 * 決め方
 *   未ログインの人の記録は、そのまま端末に残す（持ち主なし）。
 *   ログインした人の記録（持ち主が一致）は、そのまま使う。
 *   それ以外は消してから始める。持ち主の印が無い記録は、本人のものか
 *   前に使った人のものか区別できないため。
 *   ただし「ログインして保存」を押した直後だけは引き継ぐ。本人が自分の診断を
 *   残そうとして押した印（PENDING_SAVE_KEY）があり、24時間以内のときに限る。
 *   ログアウトしたら消す。記録はアカウント側にあるため、端末に残す理由がない。
 *
 * 2026-12-22 追記：最初は「持ち主の印が無ければ引き継ぐ」にしていたが、
 * それでは共有端末で前の人が未ログインのまま残した記録を、次にログインした
 * 人が引き継いでしまう。実際、修正前からあった記録を新しい利用者が引き継いだ。
 * 引き継ぐ条件は、本人が押したと分かる印があるときだけに狭める。
 */

/** 端末に置く個人の記録。消すときは全部まとめて消す。 */
const DEVICE_RECORD_KEYS = [
  'yoga-japan-diagnosis-history-v1', // 診断の履歴
  'yoga-ai-teacher-memory-v1',       // AI先生の記憶（好み・目標・懸念）
  'yoga-ai-practice-local-v1',       // 実践の記録
  'yoga-ai-next-suggestion-v1',      // 次に勧める実践
  'yogaTeacher',                     // AI先生の設定
  'todayYoga',                       // 今日の実践
  'yogaGrowth',                      // 伸びの記録
  'yogai-weekly-goal-v1',            // 週の目標
  'yogai_drill_streak',              // ドリルの連続日数
  'yoga-pro-drill-progress-v1',      // プロYoga検定ドリルの進み
  'yogai-pending-diagnosis-save-v1', // 保存待ちの診断（診断の中身を持つ）
  'yoga-ai-today-context-session-v2',// 今日の文脈
] as const;

/** いまの記録が誰のものかを覚えておく鍵。未ログインの人の記録には入れない。 */
const OWNER_KEY = 'yogai-device-records-owner-v1';

/** 「ログインして保存」を押したときに付く印。App.tsx が書き、ここでは読むだけ。 */
const HANDOFF_KEY = 'yogai-pending-diagnosis-save-v1';

/** 引き継いでよい印があるか。本人が押してから24時間以内のものだけ認める。 */
function hasFreshHandoff(store: Storage): boolean {
  try {
    const raw = store.getItem(HANDOFF_KEY);
    if (!raw) return false;
    const pending = JSON.parse(raw) as { at?: number } | null;
    if (!pending || typeof pending.at !== 'number') return false;
    return Date.now() - pending.at <= 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

const storage = (): Storage | null => {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null; // 保存が使えない設定のブラウザ
  }
};

/** 端末に残る個人の記録を、すべて消す。 */
export function clearDeviceRecords(): void {
  const store = storage();
  if (!store) return;
  for (const key of DEVICE_RECORD_KEYS) {
    try { store.removeItem(key); } catch { /* 消せなくても続ける */ }
  }
  try { store.removeItem(OWNER_KEY); } catch { /* 同上 */ }
}

/** いまの記録の持ち主。未ログインの人の記録なら null。 */
export function deviceRecordsOwner(): string | null {
  const store = storage();
  if (!store) return null;
  try { return store.getItem(OWNER_KEY); } catch { return null; }
}

/**
 * ログインした人に合わせて端末の記録を整える。
 * 別の人の記録が残っていたら消す。消したときは true を返す。
 */
export function claimDeviceRecords(userId: string): boolean {
  const store = storage();
  if (!store) return false;
  const owner = deviceRecordsOwner();
  if (owner === userId) return false;
  /*
    本人が「ログインして保存」を押した直後だけ、未ログイン中の記録を引き継ぐ。
    それ以外は消す。持ち主の印が無いだけでは、本人のものか前に使った人のものか
    区別できない。区別できないものを引き継ぐと、前の人の記録が新しい人の
    ものになる。
  */
  const keep = owner === null && hasFreshHandoff(store);
  if (!keep) clearDeviceRecords();
  try { store.setItem(OWNER_KEY, userId); } catch { /* 覚えられなくても続ける */ }
  return !keep;
}

/** ログアウト・退会のとき。記録はアカウント側にあるので端末からは消す。 */
export function releaseDeviceRecords(): void {
  clearDeviceRecords();
}

export const DEVICE_RECORD_KEYS_FOR_TEST = DEVICE_RECORD_KEYS;

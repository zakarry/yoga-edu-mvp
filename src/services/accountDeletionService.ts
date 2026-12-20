import { supabase } from '../lib/supabase';

/**
 * 2026-12-20: 退会。
 * 本人の退会と、管理者による削除の両方がここを通る。実際の処理は
 * Edge Function（delete-account）側。戻せないので、呼ぶ側で確認を取ること。
 */
export interface DeleteAccountResult {
  ok: boolean;
  /** 消した掲載の件数 */
  listingsRemoved?: number;
  /** 匿名で残した件数 */
  diagnosesKept?: number;
  practiceLogsKept?: number;
  error?: string;
}

/** 本人が退会するときに打ってもらう言葉。Edge Function 側と同じ。 */
export const SELF_DELETE_CONFIRM = '退会します';

export async function deleteAccount(params: { userId?: string; confirm?: string; reason?: string }): Promise<DeleteAccountResult> {
  if (!supabase) return { ok: false, error: '現在クラウドに接続できません' };
  const { data: session } = await supabase.auth.getSession();
  const accessToken = session?.session?.access_token;
  if (!accessToken) return { ok: false, error: 'ログインが切れています。入り直してください' };

  const url = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/delete-account`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
        apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
      },
      body: JSON.stringify(params),
    });
  } catch {
    return { ok: false, error: '通信できませんでした。しばらくしてからお試しください' };
  }

  let data: Record<string, unknown> = {};
  try { data = await res.json(); } catch { /* 本文が無いこともある */ }

  if (!res.ok) {
    const code = typeof data.error === 'string' ? data.error : '';
    if (code === 'MFA_REQUIRED') return { ok: false, error: '追加認証が必要です。管理画面に入り直してください' };
    if (code === 'CONFIRM_REQUIRED') return { ok: false, error: `確認の言葉が違います。「${SELF_DELETE_CONFIRM}」と入力してください` };
    if (code === 'SUPER_ADMIN_PROTECTED') return { ok: false, error: 'この会員はここからは退会させられません（最上位の管理者）' };
    if (code === 'NOT_FOUND') return { ok: false, error: '会員が見つかりませんでした' };
    return { ok: false, error: code || '退会の処理に失敗しました' };
  }

  return {
    ok: true,
    listingsRemoved: typeof data.listingsRemoved === 'number' ? data.listingsRemoved : undefined,
    diagnosesKept: typeof data.diagnosesKept === 'number' ? data.diagnosesKept : undefined,
    practiceLogsKept: typeof data.practiceLogsKept === 'number' ? data.practiceLogsKept : undefined,
  };
}

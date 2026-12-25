/** AIの回数の上限と、使った量の記録。会話の中身は渡さない。DBの関数は service_role だけが呼べる。 */
export interface AiClaim { allowed: boolean; reason?: string; call_id?: string; mode?: string; limit?: number | null; remaining?: number | null; resets_at?: string; alert_level?: number }
/** known=使用量が分かる / none=断られたので請求なし / unknown=時間切れなどで分からない（最大額を使ったとみなす） */
export type Billing = 'known' | 'none' | 'unknown';
// deno-lint-ignore no-explicit-any
type RpcClient = any;

/** 送る前に、回数と費用を確かめて最大額を予約する。inputChars は1文字1.2トークンとして多めに見る。 */
export async function claimAiCall(admin: RpcClient, userId: string, requestId: unknown, channel: 'web' | 'line', counts: boolean, model: string, inputChars: number, maxOutputTokens: number): Promise<AiClaim> {
  // 依頼の番号が無い古い画面からの依頼は、こちらで番号を付ける。
  const id = typeof requestId === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(requestId) ? requestId : crypto.randomUUID();
  const { data, error } = await admin.rpc('claim_ai_call', { p_user_id: userId, p_request_id: id, p_channel: channel, p_counts: counts,
    p_model: model, p_max_input: Math.ceil(inputChars * 1.2), p_max_output: maxOutputTokens });
  // 数えられないときは送らない（費用が見えないまま使われるのを防ぐ）。
  if (error || !data) { console.error('ai-usage: claim failed'); return { allowed: false, reason: 'limit_unavailable' }; }
  if (data.alert_level) console.warn(`ai-budget: level ${data.alert_level}`);
  return data as AiClaim;
}

// deno-lint-ignore no-explicit-any
export async function finishAiCall(admin: RpcClient, claim: AiClaim, status: 'succeeded' | 'rejected' | 'failed', model: string, attempts: number, latencyMs: number, billing: Billing, usage?: any): Promise<void> {
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null);
  try {
    const { error } = await admin.rpc('finish_ai_call', {
      p_call_id: claim.call_id, p_status: status, p_model: model, p_attempts: attempts, p_latency_ms: Math.round(latencyMs), p_billing: billing,
      p_input: n(usage?.prompt_tokens), p_cached: n(usage?.prompt_tokens_details?.cached_tokens),
      p_cache_write: n(usage?.prompt_tokens_details?.cache_write_tokens), p_output: n(usage?.completion_tokens),
      p_reasoning: n(usage?.completion_tokens_details?.reasoning_tokens),
    });
    if (error) console.error('ai-usage: finish failed');
  } catch {
    console.error('ai-usage: finish failed');
  }
}

/** 先生の確認の質問への短い返事は、相談の回数に入れない（内部の安全上限には入る）。 */
export function countsAsConsult(message: string, lastTeacherText: string | undefined): boolean {
  return !(message.trim().length <= 15 && /[？?]\s*$/.test(lastTeacherText ?? ''));
}

/** AIの回数の上限と、使った量の記録。会話の中身は渡さない。DBの関数は service_role だけが呼べる。 */
export interface AiClaim { allowed: boolean; reason?: string; call_id?: string; mode?: string; limit?: number; remaining?: number; resets_at?: string }
// deno-lint-ignore no-explicit-any
type RpcClient = any;

export async function claimAiCall(admin: RpcClient, userId: string, requestId: unknown, channel: 'web' | 'line', counts: boolean): Promise<AiClaim> {
  // 依頼の番号が無い古い画面からの依頼は、こちらで番号を付ける。
  const id = typeof requestId === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(requestId) ? requestId : crypto.randomUUID();
  const { data, error } = await admin.rpc('claim_ai_call', { p_user_id: userId, p_request_id: id, p_channel: channel, p_counts: counts });
  // 数えられないときは送らない（費用が見えないまま使われるのを防ぐ）。
  if (error || !data) return { allowed: false, reason: 'limit_unavailable' };
  return data as AiClaim;
}

// deno-lint-ignore no-explicit-any
export async function finishAiCall(admin: RpcClient, claim: AiClaim, status: 'succeeded' | 'rejected' | 'failed', model: string, attempts: number, latencyMs: number, usage?: any): Promise<void> {
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null);
  try {
    const { error } = await admin.rpc('finish_ai_call', {
      p_call_id: claim.call_id, p_status: status, p_model: model, p_attempts: attempts, p_latency_ms: Math.round(latencyMs),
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

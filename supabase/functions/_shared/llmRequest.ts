/** OpenAIへの頼み方を1か所に決める。モデル名はサーバーの環境変数で変えられる。
 * 2027-01-14 に gpt-4o / gpt-4.1 の系列が終了するため、後継の gpt-6-luna を既定にした。
 * 公式: https://developers.openai.com/api/docs/deprecations
 */
export const DEFAULT_LLM_MODEL = 'gpt-6-luna';
/** 終了した、または終了が決まったモデル。環境変数に残っていても使わない（使うと終了日に止まる）。 */
const RETIRED_MODEL = /^(?:ft:)?(?:chatgpt-4o|gpt-3\.5|gpt-4)/;
const EFFORTS = ['none', 'low', 'medium', 'high', 'xhigh', 'max'];

export function resolveLlmModel(configured: string | undefined): string {
  const name = (configured ?? '').trim();
  if (!name) return DEFAULT_LLM_MODEL;
  if (RETIRED_MODEL.test(name)) {
    console.warn('llm: configured model is retired; using default', name);
    return DEFAULT_LLM_MODEL;
  }
  return name;
}

/** 考える深さ。既定は none（考える分の料金と待ち時間を足さない。GPT-4系の動きに一番近い）。 */
export function resolveReasoningEffort(configured: string | undefined): string {
  const value = (configured ?? '').trim();
  return EFFORTS.includes(value) ? value : 'none';
}

export function buildChatBody(options: {
  model: string; effort: string; maxOutputTokens: number; temperature: number;
  messages: Array<{ role: string; content: string }>;
}): Record<string, unknown> {
  const body: Record<string, unknown> = {
    model: options.model,
    // 今のモデルでは、指示は system ではなく developer に置く。
    messages: options.messages.map((m) => (m.role === 'system' ? { ...m, role: 'developer' } : m)),
    // max_tokens は廃止扱いで、断るモデルがある。
    max_completion_tokens: options.maxOutputTokens,
    reasoning_effort: options.effort,
  };
  // 考える深さが none 以外のとき、temperature は受け付けられない。
  if (options.effort === 'none') body.temperature = options.temperature;
  return body;
}

/** 送る。temperature を理由に断られたときだけ、それを外して1回送り直す。ほかの失敗は再試行しない。 */
export async function postChatCompletion(apiKey: string, body: Record<string, unknown>, signal: AbortSignal, onSend: () => void = () => {}): Promise<Response> {
  const send = (payload: Record<string, unknown>) => (onSend(), fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
    body: JSON.stringify(payload),
    signal,
  }));
  const res = await send(body);
  if (res.status !== 400 || !('temperature' in body)) return res;
  const reason = await res.clone().text();
  if (!reason.includes('temperature')) return res;
  const { temperature: _omitted, ...rest } = body;
  return send(rest);
}

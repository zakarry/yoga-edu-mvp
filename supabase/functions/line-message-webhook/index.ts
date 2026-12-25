type SupabaseClient = Awaited<ReturnType<typeof import("npm:@supabase/supabase-js@2.45.4")["createClient"]>>;

// BEGIN inlined from ../_shared/llmRequest.ts (keep identical; checked by tests/llm-request.test.ts).
// Inlined because the deploy takes only this file.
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
export async function postChatCompletion(apiKey: string, body: Record<string, unknown>, signal: AbortSignal): Promise<Response> {
  const send = (payload: Record<string, unknown>) => fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
    body: JSON.stringify(payload),
    signal,
  });
  const res = await send(body);
  if (res.status !== 400 || !('temperature' in body)) return res;
  const reason = await res.clone().text();
  if (!reason.includes('temperature')) return res;
  const { temperature: _omitted, ...rest } = body;
  return send(rest);
}
// END inlined from ../_shared/llmRequest.ts

const LINE_REPLY_URL = "https://api.line.me/v2/bot/message/reply";
const LLM_MODEL = resolveLlmModel(Deno.env.get("LLM_MODEL"));
const LLM_REASONING_EFFORT = resolveReasoningEffort(Deno.env.get("LLM_REASONING_EFFORT"));
const LLM_TIMEOUT_MS = 10000;
const MAX_USER_MESSAGE_CHARS = 1000;
const RATE_LIMIT_WINDOW_SECONDS = 60;
const RATE_LIMIT_MAX_MESSAGES = 5;

const LIFF_BASE = "https://liff.line.me/2011544150-dpYIsAbE";

const SAFETY_KEYWORDS = [
  "痛い", "痛み", "ケガ", "怪我", "妊娠", "産後", "手術", "病気",
  "めまい", "呼吸困難", "胸痛", "医師", "治療", "診断", "持病",
  "腰が痛", "膝が痛", "肩が痛", "首が痛", "違和感", "しびれ",
  "腫れ", "炎症", "骨折", "脱臼", "ヘルニア", "坐骨神経",
];

const SYSTEM_PROMPT = `あなたはYoga AIのLINE公式アカウントのアシスタントです。
以下のルールを厳守してください：
- 親しみやすく、落ち着いたトーンで返答する
- 1〜4短文で簡潔に答える
- 医療診断・治療・安全性判断は絶対にしない
- 痛み、ケガ、妊娠、疾患等への個別助言はしない
- ヨガの一般的な案内、呼吸法、瞑想、習慣化の相談には応える
- 必要に応じてYoga AI内の機能（AI先生、今日のヨガ等）へ誘導する
- 「画面下のメニューを開いて『AI先生』をタップしてください」のように次のアクションを明示する
- 効果効能を誇張しない
- 回答本文のみを出力する`;

type Intent =
  | "GREETING"
  | "TODAY_YOGA"
  | "BREATHING"
  | "MEDITATION"
  | "PRACTICE_HISTORY"
  | "AI_TEACHER"
  | "SEARCH_YOGA"
  | "LEARN"
  | "GENERAL_YOGA"
  | "SAFETY_SENSITIVE"
  | "UNKNOWN";

function classifyIntent(text: string): Intent {
  const t = text.toLowerCase().trim();

  if (SAFETY_KEYWORDS.some((kw) => t.includes(kw.toLowerCase()))) {
    return "SAFETY_SENSITIVE";
  }

  if (/^(こんにちは|こんばんは|おはよう|はじめまして|hi|hello|やっと|久しぶり)/.test(t)) {
    return "GREETING";
  }
  if (/(今日|きょう).*(したい|しよう|やりたい|やろう|プログラム|メニュー|提案|おすすめ)/.test(t) || /今日.*何/.test(t)) {
    return "TODAY_YOGA";
  }
  if (/(呼吸|ブレス|腹式|鼻呼吸|ボックスブリージング|box breathing)/.test(t)) {
    return "BREATHING";
  }
  if (/(瞑想|めいそう|マインドフルネス|meditation| mindfulness)/.test(t)) {
    return "MEDITATION";
  }
  if (/(履歴|記録|ログ|やった|やったよ|実践した|できた)/.test(t)) {
    return "PRACTICE_HISTORY";
  }
  if (/(ai先生|先生|対話|チャット|質問|聞きたい|教えてほしい)/.test(t)) {
    return "AI_TEACHER";
  }
  if (/(探す|検索|ヨガスタジオ|教室|スクール|イベント|近く|探して)/.test(t)) {
    return "SEARCH_YOGA";
  }
  if (/(学び|学ぶ|検定|勉強|資格|知識|クイズ|ドリル)/.test(t)) {
    return "LEARN";
  }
  if (/(ヨガ|yoga|ストレッチ|体|姿勢|ポーズ|アーサナ|リラックス|寝る前|朝|夜)/.test(t)) {
    return "GENERAL_YOGA";
  }

  return "UNKNOWN";
}

function isSafetySensitive(text: string): boolean {
  const t = text.toLowerCase();
  return SAFETY_KEYWORDS.some((kw) => t.includes(kw.toLowerCase()));
}

function getDeterministicResponse(intent: Intent, isLoggedIn: boolean): string {
  switch (intent) {
    case "GREETING":
      return "こんにちは！Yoga AIです。\n今日のヨガ、呼吸法、瞑想、AI先生、ヨガ探しなどをご案内できます。\n今日は何をしてみたいですか？";

    case "TODAY_YOGA":
      return isLoggedIn
        ? "今日のヨガプログラムをご案内します。\n画面下のメニューを開いて『今日のヨガ』をタップしてください。"
        : "今日のヨガをご案内できます。\n画面下のメニューを開いて『AI先生』をタップして、あなたに合った実践を始めてみませんか？";

    case "BREATHING":
      return "呼吸法のご案内ですね。\nBox Breathing（4秒吸う・4秒止める・4秒吐く・4秒止める）は、落ち着きたい時に手軽にできます。\n画面下のメニューを開いて『AI先生』をタップすると、手順とタイマー付きでご案内できます。";

    case "MEDITATION":
      return "瞑想のご案内ですね。\n1分間のマインドフルネスから始めるのがおすすめです。\n画面下のメニューを開いて『AI先生』をタップすると、手順付きでご案内できます。";

    case "PRACTICE_HISTORY":
      return isLoggedIn
        ? "これまでの実践記録はこちらで確認できます。\n画面下のメニューを開いて『カルテ』をタップしてください。"
        : "実践記録を見るには、LIFFログインが必要です。\n画面下のメニューを開いて『AI先生』をタップしてログインすると、記録が保存されます。";

    case "AI_TEACHER":
      return "AI先生と対話できます。\n画面下のメニューを開いて『AI先生』をタップしてください。";

    case "SEARCH_YOGA":
      return "ヨガスタジオやイベントを探せます。\n画面下のメニューを開いて『ヨガを探す』をタップしてください。";

    case "LEARN":
      return "ヨガの学びや検定をご利用いただけます。\n画面下のメニューを開いて『学び・検定』をタップしてください。";

    case "GENERAL_YOGA":
      return "身体を動かす習慣があるんですね。\n毎日のYogaを始める、とても良い入口です。\n呼吸や短い実践も試してみたい場合は、\n画面下のメニューを開いて『AI先生』をタップしてください。";

    case "SAFETY_SENSITIVE":
      return "その状態では、LINE上で個別の身体判断はできません。\n無理に実践せず、必要に応じて医療専門家や信頼できる指導者にご相談ください。\nYoga AIでは一般的な呼吸や学びの案内はできます。";

    default:
      return isLoggedIn
        ? "ヨガに関するご相談ですね。\n画面下のメニューを開いて『AI先生』をタップすると、詳しくご案内できます。"
        : "ヨガに関するご相談ですね。\n画面下のメニューを開いて『AI先生』をタップすると、あなたに合った実践をご案内できます。";
  }
}

async function callLLM(userMessage: string, intent: Intent, isLoggedIn: boolean): Promise<string | null> {
  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) return null;

  const intentContext = `Intent: ${intent}, LoggedIn: ${isLoggedIn}`;
  const prompt = `${SYSTEM_PROMPT}\n\nUser message:\n${userMessage.slice(0, MAX_USER_MESSAGE_CHARS)}\n\n${intentContext}\n\n上記に基づいて、1〜4短文で日本語で返答してください。`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

  try {
    const res = await postChatCompletion(apiKey, buildChatBody({
      model: LLM_MODEL,
      effort: LLM_REASONING_EFFORT,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: prompt },
      ],
      maxOutputTokens: 400,
      temperature: 0.7,
    }), controller.signal);

    if (!res.ok) return null;

    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || text.trim().length === 0) return null;

    if (text.length > 1000) return null;

    const forbidden = ["治す", "治療する", "安全です", "治療します", "治ります", "医学的", "診断します", "完治", "療法"];
    for (const phrase of forbidden) {
      if (text.includes(phrase)) return null;
    }

    return text.trim();
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function verifySignature(body: string, signature: string, channelSecret: string): Promise<boolean> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(channelSecret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  const expected = btoa(String.fromCharCode(...new Uint8Array(sig)));

  if (expected.length !== signature.length) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) {
    mismatch |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  }
  return mismatch === 0;
}

async function checkRateLimit(adminClient: SupabaseClient, lineUserId: string): Promise<boolean> {
  const oneMinuteAgo = new Date(Date.now() - RATE_LIMIT_WINDOW_SECONDS * 1000).toISOString();
  const { count, error } = await adminClient
    .from("line_ai_messages")
    .select("*", { count: "exact", head: true })
    .eq("line_user_id", lineUserId)
    .eq("direction", "user")
    .gte("created_at", oneMinuteAgo);

  if (error) return true;
  return (count ?? 0) >= RATE_LIMIT_MAX_MESSAGES;
}

async function sendLineReply(replyToken: string, text: string): Promise<boolean> {
  const channelAccessToken = Deno.env.get("LINE_CHANNEL_ACCESS_TOKEN");
  if (!channelAccessToken) {
    console.error("line-webhook: LINE_CHANNEL_ACCESS_TOKEN not set");
    return false;
  }

  try {
    const res = await fetch(LINE_REPLY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${channelAccessToken}`,
      },
      body: JSON.stringify({
        replyToken,
        messages: [{ type: "text", text }],
      }),
    });
    // 返信の期限切れ・使用済みもここで分かる。本文は記録しない。
    if (!res.ok) console.error("line-webhook: reply rejected", res.status);
    return res.ok;
  } catch (err) {
    console.error("line-webhook: reply failed", err);
    return false;
  }
}

/** 同じイベントが2回届いても、処理は1回だけにする。
 * 表がまだ無い・DBの不調のときは、返事が止まらないよう処理を続ける。 */
async function claimEvent(adminClient: SupabaseClient, eventId: unknown): Promise<boolean> {
  if (typeof eventId !== "string" || !/^[A-Za-z0-9_-]{8,64}$/.test(eventId)) return true;
  const { error } = await adminClient.from("line_webhook_events").insert({ event_id: eventId });
  if (!error) return true;
  if (error.code === "23505") return false;
  console.error("line-webhook: event claim unavailable", error.code);
  return true;
}

async function handleEvent(adminClient: SupabaseClient, event: unknown): Promise<void> {
  if (typeof event !== "object" || event === null) return;
  const ev = event as Record<string, unknown>;

  if (ev.type !== "message") return;

  const message = ev.message as Record<string, unknown> | undefined;
  if (!message || message.type !== "text") return;

  const source = ev.source as Record<string, unknown> | undefined;
  const lineUserId = typeof source?.userId === "string" ? source.userId : "";
  const replyToken = typeof ev.replyToken === "string" ? ev.replyToken : "";
  const userText = typeof message.text === "string" ? message.text : "";

  if (!lineUserId || !replyToken) return;
  if (!(await claimEvent(adminClient, ev.webhookEventId))) {
    console.log("line-webhook: duplicate event skipped");
    return;
  }

  const safety = isSafetySensitive(userText);
  const intent = classifyIntent(userText);

  let userId: string | null = null;
  let isLoggedIn = false;
  let membershipTier: string | null = null;

  const { data: identity } = await adminClient
    .from("line_identities")
    .select("user_id")
    .eq("line_sub", lineUserId)
    .maybeSingle();

  if (identity?.user_id) {
    userId = identity.user_id;
    isLoggedIn = true;

    const { data: profile } = await adminClient
      .from("profiles")
      .select("membership_tier")
      .eq("id", userId)
      .maybeSingle();

    membershipTier = profile?.membership_tier ?? null;
  }

  const rateLimited = await checkRateLimit(adminClient, lineUserId);
  if (rateLimited) {
    await sendLineReply(replyToken, "少し続けて送信されていますね。\n1分ほど時間をおいてから、また送ってください。");
    await adminClient.from("line_ai_messages").insert({
      user_id: userId,
      line_user_id: lineUserId,
      direction: "user",
      message_text: safety ? null : userText.slice(0, 500),
      intent,
      safety_flag: safety,
    });
    return;
  }

  await adminClient.from("line_ai_messages").insert({
    user_id: userId,
    line_user_id: lineUserId,
    direction: "user",
    message_text: safety ? null : userText.slice(0, 500),
    intent,
    safety_flag: safety,
  });

  let responseText: string;

  if (safety) {
    responseText = getDeterministicResponse("SAFETY_SENSITIVE", isLoggedIn);
  } else if (isLoggedIn && membershipTier === "paid") {
    const llmText = await callLLM(userText, intent, isLoggedIn);
    responseText = llmText ?? getDeterministicResponse(intent, isLoggedIn);
  } else {
    responseText = getDeterministicResponse(intent, isLoggedIn);
  }

  await sendLineReply(replyToken, responseText);

  await adminClient.from("line_ai_messages").insert({
    user_id: userId,
    line_user_id: lineUserId,
    direction: "assistant",
    message_text: responseText.slice(0, 500),
    intent,
    safety_flag: safety,
  });
}

Deno.serve(async (req: Request) => {
  console.log("line-webhook: request received", req.method);

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Line-Signature",
    }});
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const channelSecret = Deno.env.get("LINE_MESSAGING_CHANNEL_SECRET");
  console.log("line-webhook: secret configured:", !!channelSecret);
  if (!channelSecret) {
    console.error("line-webhook: LINE_MESSAGING_CHANNEL_SECRET missing");
    return new Response(JSON.stringify({ error: "server_configuration_error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  const rawBody = await req.text();
  const signature = req.headers.get("X-Line-Signature") ?? "";
  console.log("line-webhook: signature present:", signature.length > 0);

  const valid = await verifySignature(rawBody, signature, channelSecret);
  console.log("line-webhook: signature valid:", valid);
  if (!valid) {
    return new Response(JSON.stringify({ error: "invalid_signature" }), { status: 401 });
  }

  let body: { events?: unknown[] };
  try {
    body = JSON.parse(rawBody);
  } catch {
    console.log("line-webhook: JSON parse failed, returning 200");
    return new Response("OK", { status: 200, headers: { "Content-Type": "text/plain" } });
  }

  const events = body?.events;
  console.log("line-webhook: events is array:", Array.isArray(events), "length:", Array.isArray(events) ? events.length : "N/A");
  if (!Array.isArray(events) || events.length === 0) {
    console.log("line-webhook: empty events, returning 200");
    return new Response("OK", { status: 200, headers: { "Content-Type": "text/plain" } });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("line-webhook: missing supabase env");
    return new Response("OK", { status: 200 });
  }

  const { createClient } = await import("npm:@supabase/supabase-js@2.45.4");
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // LINEへは先に200を返し、AIの返事はその後ろで作って返信する。
  // LINEは2秒以内に応答が無いとタイムアウトとして扱う。AIは10秒まで待つことがある。
  // waitUntil に渡した処理は、応答を返した後も終わるまで続く。
  const work = Promise.allSettled(events.map((event) => handleEvent(adminClient, event))).then((results) => {
    for (const r of results) if (r.status === "rejected") console.error("line-webhook: event failed", r.reason?.name ?? "unknown");
  });
  const runtime = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
  if (runtime) runtime.waitUntil(work);
  else await work;
  return new Response("OK", { status: 200 });
});
  }
});

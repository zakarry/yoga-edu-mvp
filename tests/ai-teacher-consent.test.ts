// 「AI先生に好みと診断を使わせる」がOFFなら、好み・診断・実践の記録をAIに渡さない。
// 本番と同じ入口を動かし、OpenAIへ送る中身そのものを見る（通信はすべて偽物）。
type Consent = 'on' | 'off' | 'missing' | 'error';
const USER = '00000000-0000-4000-8000-000000000001';

const originalServe = Deno.serve;
let handler!: (r: Request) => Response | Promise<Response>;
Deno.env.set('SUPABASE_URL', 'https://consent-test.invalid');
Deno.env.set('SUPABASE_ANON_KEY', 'local-fixture');
Deno.env.set('SUPABASE_SERVICE_ROLE_KEY', 'local-fixture');
Deno.env.set('OPENAI_API_KEY', 'local-fixture');
Deno.serve = ((fn: typeof handler) => { handler = fn; return {}; }) as unknown as typeof Deno.serve;
await import('../supabase/functions/ai-teacher-explanation/index.ts');
Deno.serve = originalServe;

async function sentToAi(consent: Consent): Promise<string> {
  const originalFetch = globalThis.fetch;
  let sent = '';
  globalThis.fetch = async (input, init) => {
    const req = new Request(input as RequestInfo, init);
    const url = req.url;
    if (url.includes('api.openai.com')) {
      sent = await req.text();
      return Response.json({ choices: [{ message: { content: '今日は座ってゆっくり息をしてみましょう。' }, finish_reason: 'stop' }], usage: { prompt_tokens: 1, completion_tokens: 1 } });
    }
    if (url.includes('/auth/v1/user')) return Response.json({ id: USER });
    if (url.includes('/rest/v1/profiles')) return Response.json({ membership_tier: 'free' });
    if (url.includes('/rest/v1/rpc/')) return Response.json({ allowed: true });
    if (url.includes('/rest/v1/privacy_settings')) {
      if (consent === 'error') return Response.json({ message: 'down' }, { status: 500 });
      return Response.json(consent === 'missing' ? [] : [{ allow_ai_memory: consent === 'on' }]);
    }
    if (url.includes('/rest/v1/diagnoses')) return Response.json([{ result_type: '架空タイプ', safety_state: 'normal', created_at: '2026-12-01T00:00:00Z', score_json: {} }]);
    return Response.json([]);
  };
  try {
    const res = await handler(new Request('https://consent-test.invalid', {
      method: 'POST', headers: { Authorization: 'Bearer local-test-session', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userMessage: '今日は何をしたらいいですか', knowledge: [], turns: [], requestId: crypto.randomUUID(),
        persona: { name: '架空先生', personality: '', specialty: '', teachingLanguage: 'ja' },
        sessionContext: { requestedMinutes: 7, requestedType: 'dhyana', requestedStyle: null, explanationPreference: 'short', cuePreference: 'more', praisePreference: 'less',
          practiceSummary: { totalSessions: 4321, favoriteTypes: ['架空の種類'], preferredStyle: null } },
        memory: { favoritePractices: ['架空の好み'], dislikedPractices: ['架空の苦手'], preferredDuration: 15 },
      }),
    }));
    await res.body?.cancel();
  } finally { globalThis.fetch = originalFetch; }
  if (!sent) throw new Error('AIへの送信が起きていない（試験が成り立っていない）');
  return sent;
}

const PERSONAL = ['4321', '架空の種類', '架空の好み', '架空の苦手', '架空タイプ', 'practiceSessions', 'favoriteTypes:'];
const opts = { sanitizeOps: false, sanitizeResources: false };

Deno.test({ name: '同意がONなら、今までどおり渡す', ...opts, fn: async () => {
  const s = await sentToAi('on');
  for (const w of PERSONAL) if (!s.includes(w)) throw new Error(`missing ${w}`);
} });

for (const c of ['off', 'missing', 'error'] as const) {
  Deno.test({ name: `同意が${c}なら、好み・診断・実践の記録を渡さない`, ...opts, fn: async () => {
    const s = await sentToAi(c);
    for (const w of PERSONAL) if (s.includes(w)) throw new Error(`leaked ${w}`);
    // 今の会話で頼まれたことと、答え方の設定は残る
    for (const w of ['requestedMinutes: 7', 'requestedType: dhyana', 'explanationPreference: short']) if (!s.includes(w)) throw new Error(`lost ${w}`);
  } });
}

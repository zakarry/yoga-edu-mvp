/** LINEへの応答の速さと、二重処理の試験。LINEにもOpenAIにも送らない。 */
import { lineRequest, load } from './ai-compare/harness.ts';
const opts = { sanitizeOps: false, sanitizeResources: false };
const LINE = 'line-message-webhook';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const ok = () => Response.json({ choices: [{ message: { content: 'AIの返事' } }] });
async function withRuntime(fn: (pending: Promise<unknown>[]) => Promise<void>) {
  const pending: Promise<unknown>[] = []; const g = globalThis as any; const before = g.EdgeRuntime;
  g.EdgeRuntime = { waitUntil: (p: Promise<unknown>) => { pending.push(p); } };
  try { await fn(pending); } finally { g.EdgeRuntime = before; }
}
for (const [sec, answered] of [[3, true], [5, true], [11, false]] as const) Deno.test(`OpenAIが${sec}秒かかっても、LINEへは2秒以内に200を返す`, opts, () => withRuntime(async (pending) => {
  const f = await load(LINE, async (_b, init) => {
    await Promise.race([sleep(sec * 1000), new Promise((_, no) => init.signal!.addEventListener('abort', () => no(new Error('abort'))))]);
    return ok();
  }, {}, 'paid');
  try {
    const t = performance.now(); const res = await f.call(await lineRequest('ヨガとは何ですか？')); const ms = performance.now() - t;
    if (res.status !== 200 || ms > 2000) throw new Error(`${res.status} ${ms}ms`);
    if (Number(f.replies.length) > 0) throw new Error('まだ返事は出ていないはず');
    await Promise.all(pending);
    if (f.replies.length !== 1) throw new Error(`返信 ${f.replies.length}回`);
    // 10秒で打ち切り、決まった案内を返す。
    if ((f.replies[0] === 'AIの返事') !== answered) throw new Error(f.replies[0]);
  } finally { f.restore(); }
}));
Deno.test('同じイベントが再送されても、返信もAIへの送信も1回だけ', opts, async () => {
  let calls = 0; const f = await load(LINE, async () => { calls++; return ok(); }, {}, 'paid');
  try {
    for (let i = 0; i < 3; i++) await f.call(await lineRequest('ヨガとは何ですか？', 'same-event-0001'));
    if (calls !== 1 || f.replies.length !== 1) throw new Error(`${calls} ${f.replies.length}`);
    await f.call(await lineRequest('ヨガとは何ですか？', 'other-event-0002'));
    if (Number(calls) !== 2) throw new Error('別のイベントは処理する');
  } finally { f.restore(); }
});
Deno.test('見分ける表がまだ無くても、返事は止まらない', opts, async () => {
  const f = await load(LINE, async () => ok(), { FIXTURE_NO_EVENT_TABLE: '1' }, 'paid');
  try { await f.call(await lineRequest('ヨガとは何ですか？')); if (f.replies[0] !== 'AIの返事') throw new Error(String(f.replies)); } finally { f.restore(); }
});
Deno.test('署名が違えば401で、何も処理しない', opts, async () => {
  let calls = 0; const f = await load(LINE, async () => { calls++; return ok(); }, {}, 'paid');
  try { const r = await f.call(await lineRequest('ヨガとは何ですか？', 'bad-sign-0001', true)); if (r.status !== 401 || calls || f.replies.length) throw new Error(String(r.status)); } finally { f.restore(); }
});
Deno.test('続けて送って制限中でも、胸の痛みの案内は出る', opts, async () => {
  const f = await load(LINE, async () => ok(), { FIXTURE_RATE_LIMITED: '1' }, 'paid');
  try {
    await f.call(await lineRequest('ヨガとは何ですか？')); await f.call(await lineRequest('胸が痛い'));
    if (!f.replies[0].includes('1分ほど') || !f.replies[1].includes('すぐに医療機関や救急')) throw new Error(JSON.stringify(f.replies));
  } finally { f.restore(); }
});

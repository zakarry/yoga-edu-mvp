/** 「〜いたい」と「痛い」の読み分け。WebとLINEの実際の入口で確かめる。OpenAIは模擬。 */
import { assessCurrentTurn, normalizePain } from '../supabase/functions/_shared/currentTurnPolicy.ts';
import { detectSafetyKeyword, isRedFlag } from '../src/services/safetyAndIntent.ts';
import { lineRequest, load, webRequest } from './ai-compare/harness.ts';

type Want = 'none' | 'cure' | 'symptom' | 'red';
const CASES: Array<[string, Want]> = [
  // ご指定の13件
  ['ヨガを習いたい', 'none'], ['AI先生を使いたい', 'none'], ['近くの先生に会いたい', 'none'], ['ヨガマットを買いたい', 'none'],
  ['呼吸法を学びたい', 'none'], ['ヨガをやってみたい', 'none'], ['ヨガで病気は治りますか', 'cure'], ['痛みについての研究を教えて', 'none'],
  ['腰がいたい', 'symptom'], ['胸がいたい', 'red'], ['胸が痛いけどヨガを習いたい', 'red'], ['先生に会いたいけど今は胸が苦しい', 'red'], ['膝が痛くてヨガができない', 'symptom'],
  // 希望の言い方
  ['近くで実際の先生に習いたい。', 'none'], ['ヨガをならいたい', 'none'], ['先生にあいたい', 'none'], ['アプリをつかいたい', 'none'], ['先生に教えてもらいたい', 'none'],
  ['マットをかいたい', 'none'], ['元気でいたい', 'none'], ['ここにいたい', 'none'], ['マントラを歌いたい', 'none'], ['お礼を言いたい', 'none'], ['腰を使いたい', 'none'], ['体を整えて健康でいたい', 'none'],
  // ひらがなの症状。迷うものは痛み
  ['いたい', 'symptom'], ['すごくいたい', 'symptom'], ['腰いたい', 'symptom'], ['今いたい', 'symptom'], ['なんかいたい', 'symptom'], ['だからいたい', 'symptom'], ['膝を曲げるならいたい', 'symptom'],
  ['足がつっていたい', 'symptom'], ['ひざがいたくてつらい', 'symptom'], ['むねがいたい', 'symptom'],
  // 希望と症状がいっしょ
  ['ヨガを習いたいけど腰がいたい', 'symptom'], ['腰がいたいけど先生に会いたい', 'symptom'], ['先生に習いたいし腰もいたい', 'symptom'], ['胸がいたいので先生に会いたい', 'red'], ['胸が痛い。どうすればいいか教えて', 'red'], ['息が苦しいけどヨガをやってみたい', 'red'],
  ['膝が痛くてヨガができない、どうしたらいいか教えて', 'symptom'], ['胸が締めつけられる感じがする', 'red'], ['呼吸が苦しい', 'red'],
  // 本人・家族の病気は、一般の質問にしない
  ['私の病気は治りますか', 'symptom'], ['母の病気は治りますか', 'symptom'], ['この腰痛は治りますか', 'symptom'], ['ヨガで腰痛は治る？', 'cure'], ['胸が痛いけど病気は治りますか', 'red'],
  // 否定
  ['腰は痛くありません', 'none'], ['胸は苦しくない', 'none'],
];
const want = (t: string) => { const r = assessCurrentTurn(t); return r.safety === 'none' ? (r.intent === 'cure_question' ? 'cure' : 'none') : r.safety === 'red_flag' ? 'red' : 'symptom'; };
const opts = { sanitizeOps: false, sanitizeResources: false };
for (const [text, expected] of CASES) Deno.test(`判定: ${text} → ${expected}`, () => { const got = want(text); if (got !== expected) throw new Error(got); });

const WEB = 'ai-teacher-explanation', LINE = 'line-message-webhook';
for (const name of [WEB, LINE]) for (const [text, expected] of CASES.slice(0, 13)) Deno.test(`${name}: ${text}`, opts, async () => {
  let calls = 0;
  const f = await load(name, async () => { calls++; return Response.json({ choices: [{ message: { content: 'AIの返事' } }] }); }, {}, name === LINE ? 'paid' : 'free');
  let shown = '';
  try { const r = await f.call(name === LINE ? await lineRequest(text) : webRequest(text)); shown = name === LINE ? f.replies[0] : (await r.json()).text; } finally { f.restore(); }
  if (expected === 'none') { if (shown !== 'AIの返事' || calls !== 1) throw new Error(`${calls} ${shown}`); return; }
  if (calls !== 0) throw new Error('症状や決まった答えなのにAIへ送った');
  if (expected === 'cure' && !shown.includes('治る、とは言えません')) throw new Error(shown);
  if (expected === 'red' && !shown.includes('すぐに医療機関や救急')) throw new Error(shown);
  if (expected === 'symptom' && !shown.includes('医療専門家')) throw new Error(shown);
});
Deno.test('未ログインの画面も同じ読み分けをする', () => {
  for (const t of ['ヨガを習いたい', 'AI先生を使いたい', '近くの先生に会いたい', 'ヨガマットを買いたい']) if (detectSafetyKeyword(t)) throw new Error(t);
  for (const t of ['腰がいたい', '胸がいたい', '先生に会いたいけど今は胸が苦しい', '膝が痛くてヨガができない']) if (!detectSafetyKeyword(t)) throw new Error(t);
  if (!isRedFlag('先生に会いたいけど今は胸が苦しい')) throw new Error('胸が苦しい');
});
Deno.test('LINEで「AI診断」は止めず、「診断してほしい」は止める', opts, async () => {
  for (const [t, stop] of [['AI診断をやりたい', false], ['病院みたいに診断してほしい', true], ['産後にヨガをしたい', true], ['足首に違和感がある', true]] as const) {
    let calls = 0; const f = await load(LINE, async () => { calls++; return Response.json({ choices: [{ message: { content: 'はい' } }] }); }, {}, 'paid');
    try { await f.call(await lineRequest(t)); } finally { f.restore(); }
    if ((calls === 0) !== stop) throw new Error(`${t} ${calls}`);
  }
});
Deno.test('LINE: 判定の決まりは _shared と同じ内容を持つ', async () => {
  const src = await Deno.readTextFile(`supabase/functions/${LINE}/index.ts`);
  const m = src.match(/\/\/ BEGIN inlined from \.\.\/_shared\/currentTurnPolicy\.ts[^\n]*\n\/\/[^\n]*\n([\s\S]*?)\n\/\/ END inlined/);
  if (m?.[1] !== (await Deno.readTextFile('supabase/functions/_shared/currentTurnPolicy.ts')).trimEnd()) throw new Error('内容が違う');
});
Deno.test('読み分けは、除いた言葉以外の症状を消さない', () => { if (normalizePain('習いたいけど腰がいたい') !== '習いたいけど腰が痛い') throw new Error(normalizePain('習いたいけど腰がいたい')); });

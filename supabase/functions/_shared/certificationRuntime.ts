import postgres from 'npm:postgres@3.4.5';
import type { Deps } from './certificationApi.ts';
import { certificationStore, deskStore, freeStore, orderStore, type Query, type Row } from './certificationSql.ts';
import type { PaymentProvider } from './orders.ts';
import { readSetup, type Setup } from './certificationSetup.ts';
import { stripeProvider } from './stripe.ts';

/*
  2026-12-26: 検定の関数を Supabase で動かすときの、つなぎ込み（試作。試験用の環境にだけ置く）。
  - 動かすかどうかは、DBの cert_environment の1行で決める。行が無い、または off なら、いつも「準備中」と返す。
  - 本番（live）は、本番の支払い（stripe_live）との組でしか動かない。片方だけ変わっていたら「準備中」と返す。
  - 試験中は、cert_testers に登録した架空の利用者だけが使える。サイトに登録しただけの人は使えない。
  - 支払いは、はじめは「代わり」を使う（どこにもつながらない）。stripe_test に変えると、Stripeの試験用の鍵を使う。
  - 照合用の鍵は、Supabaseの保管庫（Vault）の中で自動で作る。画面・記録・ソースコードには出さない。
*/
let sql: ReturnType<typeof postgres> | null = null;
const db = () => (sql ??= postgres(Deno.env.get('SUPABASE_DB_URL') ?? '', { prepare: false, max: 3, idle_timeout: 20 }));

/** 今の設定。止めているときは null。 */
export async function setup(): Promise<Setup | null> {
  return readSetup((await db()`select mode, payments, site from public.cert_environment`)[0]);
}
/** 試験に参加できる利用者か。期限が切れたら使えない。 */
export const tester = async (id: string): Promise<boolean> => (await db()`select 1 from public.cert_testers where user_id = ${id} and until > now()`).length > 0;

const vault = new Map<string, string>();
/** 保管庫の値。無い、または短すぎるときは動かさない（鍵が無いと、番号から元の値を当てられてしまう）。 */
async function secret(name: string): Promise<string> {
  const known = vault.get(name);
  if (known) return known;
  const v = (await db()`select decrypted_secret as v from vault.decrypted_secrets where name = ${name}`)[0]?.v;
  if (typeof v !== 'string' || v.length < 32) throw new Error('鍵がありません。');
  vault.set(name, v);
  return v;
}
/** 決済会社からの知らせの署名の鍵。代わりの支払いとStripeとで、別の鍵を使う。 */
export const webhookSecret = (s: Setup) => (s.payments === 'stand_in' ? secret('cert_webhook_stand_in') : Promise.resolve(Deno.env.get(s.live ? 'STRIPE_LIVE_WEBHOOK_SECRET' : 'STRIPE_TEST_WEBHOOK_SECRET') ?? ''));

export function runtime(s: Setup): Deps {
  const pay = () => (s.payments === 'stand_in' ? standIn(s.site) : stripeProvider(Deno.env.get(s.live ? 'STRIPE_LIVE_KEY' : 'STRIPE_TEST_KEY') ?? '', s.site, 60, fetch, s.live));
  return {
    live: s.live,
    locked: (who, work) => db().begin(async (tx) => {
      // 同じ人の操作は、前の操作が終わるまで待つ。
      await tx`select pg_advisory_xact_lock(hashtextextended(${who}, 0))`;
      const q: Query = async (text, params = []) => [...await tx.unsafe(text, params as never[])] as Row[];
      return work({
        store: certificationStore(q), orders: orderStore(q), desk: deskStore(q), free: freeStore(q), guests: certificationStore(q, 'guest_id'),
      });
    }) as never,
    pay: {
      checkout: (o, p) => pay().checkout(o, p),
      refund: (o) => pay().refund(o),
    },
    now: () => Date.now(),
    random: () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32,
    newId: () => crypto.randomUUID(),
    hash: keyed,
  };
}
/** 支払いの代わり。どこにもつながらず、お金も動かない。 */
const standIn = (site: string): PaymentProvider => ({
  checkout: (o) => Promise.resolve({ url: `${site}/?exam=stand-in&order=${o.id}` }),
  refund: () => Promise.resolve(),
});

/** 鍵つきの照合用の値。元の文には戻せない。 */
export async function keyed(kind: string, text: string): Promise<string> {
  const e = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', e.encode(await secret('cert_hash_key')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, e.encode(`${kind}\n${text}`)))].map((x) => x.toString(16).padStart(2, '0')).join('');
}

import postgres from 'npm:postgres@3.4.5';
import type { Deps } from './certificationApi.ts';
import { certificationStore, deskStore, orderStore, type Query, type Row } from './certificationSql.ts';
import { stripeProvider } from './stripe.ts';

/*
  2026-12-26: 検定の関数を Supabase で動かすときの、つなぎ込み（試作。配備していない）。
  CERTIFICATION_MODE が test のときだけ動く。設定が無ければ、いつも「準備中」と返す。
*/
export const enabled = () => Deno.env.get('CERTIFICATION_MODE') === 'test';

let sql: ReturnType<typeof postgres> | null = null;
const db = () => (sql ??= postgres(Deno.env.get('SUPABASE_DB_URL') ?? '', { prepare: false, max: 3, idle_timeout: 20 }));

export function runtime(): Deps {
  return {
    locked: (who, work) => db().begin(async (tx) => {
      // 同じ人の操作は、前の操作が終わるまで待つ。
      await tx`select pg_advisory_xact_lock(hashtextextended(${who}, 0))`;
      const q: Query = async (text, params = []) => [...await tx.unsafe(text, params as never[])] as Row[];
      return work({
        store: certificationStore(q), orders: orderStore(q), desk: deskStore(q),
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
const pay = () => stripeProvider(Deno.env.get('STRIPE_TEST_KEY') ?? '', Deno.env.get('CERTIFICATION_SITE') ?? '', 60);

/** 鍵つきの照合用の値。鍵が無ければ動かさない（鍵が無いと、番号から元の値を当てられてしまう）。 */
export async function keyed(kind: string, text: string): Promise<string> {
  const secret = Deno.env.get('CERTIFICATION_HASH_KEY') ?? '';
  if (secret.length < 32) throw new Error('照合用の鍵がありません。');
  const e = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', e.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, e.encode(`${kind}\n${text}`)))].map((x) => x.toString(16).padStart(2, '0')).join('');
}

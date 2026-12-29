export interface Setup { payments: 'stand_in' | 'stripe_test' | 'stripe_live'; site: string; live: boolean }
/** 設定の行を読む。知らない値や、試験と本番が混ざった組は、止めているのと同じに扱う。 */
export function readSetup(r: { mode?: unknown; payments?: unknown; site?: unknown } | undefined): Setup | null {
  if (!r || typeof r.site !== 'string') return null;
  if (r.mode === 'live') return r.payments === 'stripe_live' ? { payments: 'stripe_live', site: r.site, live: true } : null;
  return r.mode === 'test' && (r.payments === 'stand_in' || r.payments === 'stripe_test') ? { payments: r.payments, site: r.site, live: false } : null;
}

/** 口座のうち、鍵を選ぶのに要る部分。 */
export interface AccountKey { provider: 'stripe' | 'stand_in'; mode: 'test' | 'live'; slot: string }
/** 秘密鍵を入れる環境変数の名前。DBには名前の印（slot）だけを置き、鍵は置かない。 */
export const secretName = (a: AccountKey, kind: 'KEY' | 'WEBHOOK_SECRET') => `STRIPE_${a.mode.toUpperCase()}_${kind}${a.slot ? `_${a.slot}` : ''}`;
/** 今の設定で使ってよい口座か。試験の設定で本番の口座を、本番の設定で試験の口座を動かさない。 */
export const usable = (s: Setup, a: AccountKey): boolean => a.mode === (s.live ? 'live' : 'test') && a.provider === (s.payments === 'stand_in' ? 'stand_in' : 'stripe');

export interface Setup { payments: 'stand_in' | 'stripe_test' | 'stripe_live'; site: string; live: boolean }
/** 設定の行を読む。知らない値や、試験と本番が混ざった組は、止めているのと同じに扱う。 */
export function readSetup(r: { mode?: unknown; payments?: unknown; site?: unknown } | undefined): Setup | null {
  if (!r || typeof r.site !== 'string') return null;
  if (r.mode === 'live') return r.payments === 'stripe_live' ? { payments: 'stripe_live', site: r.site, live: true } : null;
  return r.mode === 'test' && (r.payments === 'stand_in' || r.payments === 'stripe_test') ? { payments: r.payments, site: r.site, live: false } : null;
}

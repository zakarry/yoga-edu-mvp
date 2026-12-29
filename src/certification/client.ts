import type { Call } from './ExamJourney';

/*
  2026-12-26: 受験者の画面と、サーバーの窓口（Edge Function）をつなぐ。
  - 関数は、DBと同じ地域で動かす。利用者の近く（東京）で動くとDBとの往復が重なり、1回に1秒以上かかった（同じ地域なら約0.25秒）。
  - 通信が切れたときだけ、少し待ってやり直す。どの操作も、2回届いても1回分にしかならない作りにしてある。
*/
const REGION = 'ap-southeast-1';
const WAIT = [600, 1800];
type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export function certificationCall(base: string, anonKey: string, token: () => Promise<string | null>, request: Fetch = (u, i) => fetch(u, i), sleep = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms); })): Call {
  return async (action, body = {}) => {
    const t = await token();
    const init: RequestInit = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: anonKey, Authorization: `Bearer ${t ?? anonKey}` },
      body: JSON.stringify({ ...body, action }),
    };
    for (let i = 0; ; i += 1) {
      try {
        const r = await request(`${base}/functions/v1/certification?forceFunctionRegion=${REGION}`, init);
        const data: unknown = await r.json().catch(() => null);
        return { status: r.status, body: data ?? { error: '今は受け付けられません。少し待ってから、もう一度お試しください。' } };
      } catch {
        if (i >= WAIT.length) return { status: 0, body: { error: '通信できませんでした。電波のよい所で、もう一度お試しください。保存できた答えは残っています。' } };
        await sleep(WAIT[i]);
      }
    }
  };
}

/** 支払いの画面として開いてよいアドレスか。Stripe の支払い画面だけ。 */
export const isCheckout = (url: string): boolean => {
  try { const u = new URL(url); return u.protocol === 'https:' && u.hostname === 'checkout.stripe.com'; } catch { return false; }
};

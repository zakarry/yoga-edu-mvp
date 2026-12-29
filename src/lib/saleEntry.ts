import { isPreview } from '../textbook/preview';
import { SALE_META, type SaleEntry } from './saleMeta';

/*
  2026-12-29: 呼吸検定と、その公式教科書『呼吸の科学』の入口。
  - 教科書は VITE_TEXTBOOK=on、検定は VITE_KENTEI=on で出る。検定は教科書へ案内するので、教科書が出ていなければ検定も出さない。
  - 旧教材への入口を外すのは、新しい教科書が出たとき。それまでは、今までの表示を変えない。
  - 確認用のアドレスだけは、?sale=demo で、見本の検定と一緒に出せる。本番のアドレスでは、付けても何も変わらない。
*/
export interface Sale { textbook: boolean; kentei: boolean; demo: boolean }
const OFF: Sale = { textbook: false, kentei: false, demo: false };

export function saleState(env: { textbook?: string; kentei?: string }, hostname: string, search: string, kept = false): Sale {
  if (isPreview(hostname) && (kept || new URLSearchParams(search).get('sale') === 'demo')) return { textbook: true, kentei: true, demo: true };
  const textbook = env.textbook === 'on';
  return textbook ? { textbook, kentei: env.kentei === 'on', demo: false } : OFF;
}

/** /kentei や /textbook を、?entry= の形にそろえる。 */
export function entrySearch(pathname: string, search: string): string {
  const path = pathname.replace(/^\/+|\/+$/g, '');
  const q = new URLSearchParams(search);
  if (!q.has('entry') && Object.prototype.hasOwnProperty.call(SALE_META, path)) q.set('entry', path);
  return `?${q.toString()}`;
}

/** 検定・教科書の画面への道。確認用のアドレスには /kentei のHTMLが無いので、?entry= で開く。 */
export function saleHref(demo: boolean, entry: SaleEntry, params: Record<string, string> = {}): string {
  const q = new URLSearchParams(demo ? { entry, sale: 'demo', ...params } : params).toString();
  return `${demo ? '/' : `/${entry}`}${q ? `?${q}` : ''}`;
}

const KEPT = 'yogaai.sale-demo';
function here(): Sale {
  if (typeof window === 'undefined' || !window.location) return OFF;
  const { hostname, search } = window.location;
  let kept = false;
  try {
    if (saleState({}, hostname, search).demo) sessionStorage.setItem(KEPT, '1');
    kept = sessionStorage.getItem(KEPT) === '1';
  } catch { /* 覚えられない端末では、アドレスの印だけで決める。 */ }
  return saleState({ textbook: import.meta.env?.VITE_TEXTBOOK, kentei: import.meta.env?.VITE_KENTEI }, hostname, search, kept);
}
export const SALE = here();
export const toSale = (entry: SaleEntry, params?: Record<string, string>) => saleHref(SALE.demo, entry, params);

/** ?entry= の形で開いたときも、題名をその画面のものにする。確認用の画面は、検索に載せない。 */
export function applySaleMeta({ pathname, search }: { pathname: string; search: string }) {
  if (SALE.demo) document.head.insertAdjacentHTML('beforeend', '<meta name="robots" content="noindex" />');
  const entry = new URLSearchParams(entrySearch(pathname, search)).get('entry');
  if ((entry === 'kentei' && SALE.kentei) || (entry === 'textbook' && SALE.textbook)) document.title = SALE_META[entry].title;
}

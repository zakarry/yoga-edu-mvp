import { PAGE_META } from '../../src/lib/pageMeta';
/** 今ある画面のアドレス。 */
export const ENTRY_FREE: ReadonlySet<string> = new Set(['/', ...Object.keys(PAGE_META).map((k) => `/${k}`)]);

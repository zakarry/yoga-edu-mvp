/**
 * LINEログインのあと、どこへ戻してよいか。
 *
 * 戻り先にはログインの鍵（access_token / refresh_token）を付けて送るので、
 * 決まったサイト以外には絶対に送らない。知らない戻り先は、本番のトップに置き換える。
 * 2026-12-15: 以前は redirect_to をそのまま使っていたため、他人のサイトへ鍵を送れてしまった。
 */
export const DEFAULT_REDIRECT = "https://yogai.net/";

const BASE_ALLOWED_ORIGINS = ["https://yogai.net", "https://www.yogai.net"];

/** extra: 公開先の移行テスト用などに、環境変数で足す戻り先（https のみ、カンマ区切り）。 */
export function allowedOrigins(extra: string | undefined | null): Set<string> {
  const set = new Set(BASE_ALLOWED_ORIGINS);
  for (const raw of (extra ?? "").split(",")) {
    const s = raw.trim();
    if (!s) continue;
    try {
      const u = new URL(s);
      if (u.protocol === "https:" && u.origin === s.replace(/\/+$/, "")) set.add(u.origin);
    } catch {
      // 読めないものは足さない
    }
  }
  return set;
}

/** 許可した戻り先ならそのまま（#以降は捨てる）、それ以外は本番のトップ。 */
export function safeRedirect(raw: string | null | undefined, allowed: Set<string>): string {
  if (!raw) return DEFAULT_REDIRECT;
  try {
    const u = new URL(raw);
    if (!allowed.has(u.origin)) return DEFAULT_REDIRECT;
    return `${u.origin}${u.pathname}${u.search}`;
  } catch {
    return DEFAULT_REDIRECT;
  }
}

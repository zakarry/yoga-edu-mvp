/** 下書きPRごとの確認用アドレス（Cloudflare）。頭に8けたの版番号が付くものだけ。本番と同じ中身の yogai.zak25g.workers.dev は含めない。 */
const isBranchPreview = (hostname: string) => /^[0-9a-f]{8}-yogai\.zak25g\.workers\.dev$/.test(hostname);
/** 確認用の画面だけで出す。知らないホスト（本番を含む）では出さない。 */
export const isPreview = (hostname: string) => hostname === 'localhost' || hostname === '127.0.0.1' || /^deploy-preview-\d+--[a-z0-9-]+\.netlify\.app$/.test(hostname) || isBranchPreview(hostname);
const entry = (search: string) => new URLSearchParams(search).get('entry');
export const showTextbookPreview = (hostname: string, search: string): boolean => isPreview(hostname) && entry(search) === 'textbook';

/**
  受験者が読む教科書。設定（VITE_TEXTBOOK=on）があるときだけ出す。設定の無い本番では、今までどおりホームが開く。
  確認用の画面では、設定が無くても ?entry=textbook-reader で開ける（身内に読んでもらうため）。
*/
export const showTextbook = (setting: unknown, hostname: string, search: string): boolean =>
  (setting === 'on' && entry(search) === 'textbook') || (isPreview(hostname) && entry(search) === 'textbook-reader');

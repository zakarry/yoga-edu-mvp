/** 確認用の画面だけで出す。知らないホスト（本番を含む）では出さない。 */
export function showTextbookPreview(hostname: string, search: string): boolean {
  const preview = hostname === 'localhost'
    || hostname === '127.0.0.1'
    || /^deploy-preview-\d+--[a-z0-9-]+\.netlify\.app$/.test(hostname);
  return preview && new URLSearchParams(search).get('entry') === 'textbook';
}

/** 受験者が読む教科書。設定（VITE_TEXTBOOK=on）があるときだけ出す。設定の無い本番では、今までどおりホームが開く。 */
export const showTextbook = (setting: unknown, search: string): boolean => setting === 'on' && new URLSearchParams(search).get('entry') === 'textbook';

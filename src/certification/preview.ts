/** 確認用の画面だけで出す。知らないホスト（本番を含む）では出さない。 */
export function showCertificationPreview(hostname: string, search: string): boolean {
  const preview = hostname === 'localhost'
    || hostname === '127.0.0.1'
    || /^deploy-preview-\d+--[a-z0-9-]+\.netlify\.app$/.test(hostname);
  return preview && new URLSearchParams(search).get('entry') === 'certification';
}

/** 本物の検定の画面。設定（VITE_KENTEI=on）があるときだけ出す。 */
export const showKentei = (setting: unknown, search: string): boolean => setting === 'on' && new URLSearchParams(search).get('entry') === 'kentei';
/** 検定の運営の画面。同じ設定があるときだけ出す。使えるのは、サーバーが認めた管理者だけ。 */
export const showKenteiDesk = (setting: unknown, search: string): boolean => setting === 'on' && new URLSearchParams(search).get('entry') === 'kentei-desk';

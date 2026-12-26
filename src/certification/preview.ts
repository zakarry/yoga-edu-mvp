/** 確認用の画面だけで出す。知らないホスト（本番を含む）では出さない。 */
export function showCertificationPreview(hostname: string, search: string): boolean {
  const preview = hostname === 'localhost'
    || hostname === '127.0.0.1'
    || /^deploy-preview-\d+--[a-z0-9-]+\.netlify\.app$/.test(hostname);
  return preview && new URLSearchParams(search).get('entry') === 'certification';
}

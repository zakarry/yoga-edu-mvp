/** 学び・検定の新しい画面の試作。確認用のアドレスで ?entry=learn-next を開いたときだけ出す。本番と、知らないアドレスでは出さない。 */
export function showLearnNext(host: string, search: string): boolean {
  const preview = /^(localhost|127\.0\.0\.1)$/.test(host) || /\.(workers\.dev|vercel\.app)$/.test(host) || /^deploy-preview-\d+--[a-z0-9-]+\.netlify\.app$/.test(host);
  return preview && new URLSearchParams(search).get('entry') === 'learn-next';
}

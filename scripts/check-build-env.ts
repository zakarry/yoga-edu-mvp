/**
 * 2026-12-23: ビルドに渡された接続先の形を確かめる。
 *
 * Cloudflare 側のビルド変数 VITE_SUPABASE_URL が1文字足りておらず
 * （ouusipzfgdvspkkgop_u_ ← g が抜けていた）、存在しないホストを呼んでいた。
 * プレビューを開くたびに通信が17本失敗し、掲載が1件も出なかったが、
 * 画面はただ「準備中です」と出るだけなので、間違いに気づけなかった。
 *
 * 値そのものはここに書かない（打ち間違いを見つけるのに、正解は要らない）。
 * Supabase のプロジェクト名は英数字20文字と決まっているので、形で分かる。
 *
 * 値が入っていないとき（手元のビルド・GitHubのCI）は通す。入っていて形が違うときだけ止める。
 *
 * 2026-12-24: ただし Netlify（本番を配る側）では、空も止める。
 * 両方とも空のままビルドすると、Supabase につながらないサイトがそのまま本番に出る。
 * 画面は「準備中です」と出るだけなので、出てしまったことに気づけない。
 * Netlify は NETLIFY という変数を必ず立てるので、それで見分ける。
 */
const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY;
const problems: string[] = [];

if (url !== undefined && url !== '') {
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co\/?$/.test(url)) {
    const ref = url.replace(/^https:\/\//, '').split('.')[0];
    problems.push(
      `VITE_SUPABASE_URL の形が違います。` +
        `Supabase のプロジェクト名は英数字20文字ですが、「${ref}」は${ref.length}文字です。`,
    );
  }
}

if (key !== undefined && key !== '') {
  if (!/^ey[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}$/.test(key)) {
    problems.push('VITE_SUPABASE_ANON_KEY の形が違います（3つの部分を . でつないだ形のはずです）。');
  }
}

if ((url && !key) || (key && !url)) {
  problems.push('VITE_SUPABASE_URL と VITE_SUPABASE_ANON_KEY は、両方そろっている必要があります。');
}

// 2026-12-25: GA4の測定ID。未設定は正常（計測しないだけ）。
// ただし入っていて形が違う場合は、黙って計測されない状態になるので止める。
// 広告を出してから「数字が入っていない」と気づくのが一番高くつく。
const gaId = (process.env.VITE_GA_MEASUREMENT_ID ?? '').trim();
if (gaId && !/^G-[A-Z0-9]{6,}$/.test(gaId)) {
  problems.push(
    'VITE_GA_MEASUREMENT_ID の形が違います。GA4の測定IDは G- で始まります' +
      '（例: G-ABC123XYZ）。GTM- で始まる値はGoogleタグマネージャーのIDで、別物です。',
  );
}

// 本番を配る Netlify では、空のままビルドさせない。
const onNetlify = process.env.NETLIFY === 'true' || process.env.NETLIFY === '1';
if (onNetlify && !url && !key) {
  problems.push(
    'Netlify のビルドなのに、接続先が設定されていません。' +
      'Site configuration → Environment variables に ' +
      'VITE_SUPABASE_URL と VITE_SUPABASE_ANON_KEY を入れてください。',
  );
}

if (problems.length > 0) {
  console.error('\nビルドの設定が正しくありません:\n');
  for (const p of problems) console.error('  - ' + p);
  console.error('\n配信側（Netlify / Cloudflare）のビルド変数を直してください。\n');
  process.exit(1);
}

if (!url) {
  console.log('check-build-env: 接続先の設定なし（手元のビルド）。');
} else {
  console.log('check-build-env: 接続先の形は正しい。');
}

/**
 * SNSアプリの中のブラウザか。
 * Google は、アプリ内ブラウザからのログインを断る（403 disallowed_useragent）。
 * 押してからエラーを見せるのではなく、先に別の入り方を案内するために使う。
 */
export function isInAppBrowser(ua: string): boolean {
  return /FBAN|FBAV|FB_IAB|Instagram|Line\/|Twitter|BytedanceWebview|musical_ly|; wv\)/i.test(ua);
}

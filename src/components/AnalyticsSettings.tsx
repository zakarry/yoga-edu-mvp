import { useEffect, useState } from 'react';
import { chooseAnalytics, isAnalyticsConfigured, onAnalyticsChoice } from '../lib/analytics';
import { isAnalyticsAllowed } from '../lib/analyticsConsent';

/**
 * アクセス解析（GA4）のON/OFF。フッターから開く。
 *
 * 2026-12-25: プライバシーポリシーに「画面下部の設定から停止できる」と書いたので、
 * その設定の実体。会員登録は要らず、未ログインの人も変えられる。
 *
 * OFFにしても、サイトの機能は何ひとつ使えなくならない。
 * 選択はこの端末のブラウザに残る（サーバーには送らない）ので、
 * 別の端末や別のブラウザでは改めて設定が要る。
 */
export function AnalyticsSettings() {
  const [open, setOpen] = useState(false);
  const [allowed, setAllowed] = useState(() => isAnalyticsAllowed());
  const [saved, setSaved] = useState(false);

  const change = (next: boolean) => {
    chooseAnalytics(next ? 'on' : 'off');
    setAllowed(next);
    setSaved(true);
  };

  // 画面下の案内で選ばれたときも、ここの表示を合わせる。
  useEffect(() => onAnalyticsChoice(() => setAllowed(isAnalyticsAllowed())), []);

  return (
    <>
      <button type="button" className="footer-link" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        アクセス解析の設定
      </button>
      {open && (
        <div className="analytics-settings-panel" data-testid="analytics-settings">
          <h3>アクセス解析の設定</h3>
          <p>
            このサイトでは、どのページがどれだけ見られているかを知るために、Google
            Analyticsを使います。協力を選ばれた場合だけ、閲覧の記録をGoogleへ送信します。初期状態では送信しません。氏名・メールアドレス・診断の回答・AI先生とのやり取り・カルテの内容は送信しません。
          </p>
          <label className="analytics-settings-row">
            <input
              type="checkbox"
              checked={allowed}
              onChange={(e) => change(e.target.checked)}
              data-testid="analytics-settings-toggle"
            />
            <span>アクセス解析に協力する</span>
          </label>
          <p className="analytics-settings-note">
            チェックを外すと、以降の送信を停止し、すでに保存されている解析用のCookieも削除します。
            <strong>外しても、サイトのすべての機能はこれまでどおりご利用いただけます。</strong>
            この設定はご利用の端末のブラウザに保存されます。別の端末やブラウザでは、改めて設定してください。
          </p>
          <p className="analytics-settings-note">
            これは、myYOGAカルテの設定にある「統計・サービス改善への利用」とは別の設定です。あちらは、保存されたご自身の記録を当会が使うかどうかの設定です。
          </p>
          {!isAnalyticsConfigured && (
            <p className="analytics-settings-note" data-testid="analytics-settings-inactive">
              現在、アクセス解析は動作していません（計測の設定が入っていないため）。この設定は、解析を開始したときに有効になります。
            </p>
          )}
          {saved && <p className="analytics-settings-saved">設定を保存しました。</p>}
        </div>
      )}
    </>
  );
}

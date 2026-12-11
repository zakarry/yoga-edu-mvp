import { useState } from 'react';

/**
 * Asked once, on the result page, to a logged-in member who has not yet decided about saving.
 * Saving the result and saving health answers are separate choices; health starts unchecked.
 */
export function DiagnosisSavePrompt({ hasHealthAnswers, onDecide }: {
  hasHealthAnswers: boolean;
  onDecide: (save: boolean, includeHealth: boolean) => Promise<void>;
}) {
  const [includeHealth, setIncludeHealth] = useState(false);
  const [busy, setBusy] = useState(false);
  const decide = async (save: boolean) => {
    setBusy(true);
    await onDecide(save, save && includeHealth);
    setBusy(false);
  };
  return (
    <section className="panel result-section diagnosis-save-prompt" data-testid="diagnosis-save-prompt">
      <h3>この結果をアカウントに保存しますか？</h3>
      <p>保存すると、LINE・ブラウザ・別のスマホなど、同じアカウントでログインすればどこでも同じ結果と変化を見返せます。保存した内容は、myYOGAカルテでいつでも確認・削除できます。</p>
      {hasHealthAnswers && (
        <label className="diagnosis-save-health">
          <input type="checkbox" checked={includeHealth} onChange={(e) => setIncludeHealth(e.target.checked)} />
          <span>体の状態など健康にかかわる回答も保存する（任意）。チェックしない場合、健康にかかわる回答と、それをもとにした結果は保存しません。</span>
        </label>
      )}
      <div className="hero-actions">
        <button type="button" className="primary-button" disabled={busy} onClick={() => decide(true)}>保存する</button>
        <button type="button" className="ghost-button" disabled={busy} onClick={() => decide(false)}>今はしない</button>
      </div>
      <p className="diagnosis-save-note">保存の設定は、あとからmyYOGAカルテの「Yoga Memory設定」で変えられます。</p>
    </section>
  );
}

/**
 * Shown on the result page to people who are not logged in. Logging in brings them back to this
 * result, where the save question above is asked (or, if they already save, it is saved).
 */
export function DiagnosisLoginToSaveCard({ onLogin }: { onLogin: () => void }) {
  return (
    <section className="panel result-section diagnosis-save-prompt" data-testid="diagnosis-login-to-save">
      <h3>この結果をカルテに残しませんか？</h3>
      <p>LINEなどで無料ログインすると、この結果をmyYOGAカルテに残せます。次に診断したとき前回との変化が分かり、別のスマホからも同じ記録が見られます。保存するかどうかは、ログインしたあとで選べます。</p>
      <div className="hero-actions">
        <button type="button" className="primary-button" onClick={onLogin}>ログインして残す</button>
      </div>
      <p className="diagnosis-save-note">ログインしなくても、この結果はこのスマホの中には残ります。</p>
    </section>
  );
}

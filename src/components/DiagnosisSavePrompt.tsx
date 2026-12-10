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

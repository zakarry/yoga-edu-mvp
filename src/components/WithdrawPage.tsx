import { useState } from 'react';
import { deleteAccount, SELF_DELETE_CONFIRM } from '../services/accountDeletionService';

interface Props {
  onCancel: () => void;
  onDone: () => void;
}

/**
 * 2026-12-20: 本人の退会。戻せないので、何が消えて何が残るかを先に書き、
 * 言葉を打ってもらってから実行する。
 */
export function WithdrawPage({ onCancel, onDone }: Props) {
  const [confirm, setConfirm] = useState('');
  const [state, setState] = useState<'idle' | 'working' | 'done'>('idle');
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setState('working');
    setError(null);
    const result = await deleteAccount({ confirm });
    if (!result.ok) { setError(result.error ?? '退会できませんでした'); setState('idle'); return; }
    setState('done');
  };

  if (state === 'done') {
    return (
      <div className="page-shell" data-testid="withdraw-done">
        <h2>退会しました</h2>
        <p>ご利用ありがとうございました。アカウントと記録は削除しました。</p>
        <p>同じメールで登録し直すことはできますが、以前の記録は戻りません。</p>
        <div className="hero-actions wrap">
          <button type="button" className="primary-button" onClick={onDone}>ホームへ</button>
        </div>
      </div>
    );
  }

  return (
    <div className="page-shell" data-testid="withdraw">
      <h2>退会する</h2>

      <section className="karte-card">
        <h3>消えるもの</h3>
        <ul className="mudra-sources">
          <li>ログイン（同じメールで入れなくなります）</li>
          <li>診断の履歴</li>
          <li>実践の記録とmyYOGAカルテ</li>
          <li>AI先生が覚えていること</li>
          <li>先生・スクールなどの掲載と、そこに登録した連絡先</li>
        </ul>
        <p className="today-practice-note">
          <strong>元に戻せません。</strong>登録し直しても、以前の記録は戻りません。
        </p>
      </section>

      <section className="karte-card">
        <h3>残るもの</h3>
        <ul className="mudra-sources">
          <li>プロフェッショナルYoga検定の合格・認定の記録（当会が出した記録のため）</li>
          <li>退会した日の記録（氏名・メールは残しません）</li>
          {/* 2026-12-21: 本人の設定を見て残すかどうかが決まる。全員残すとは書かない。 */}
          <li>
            設定の「統計・サービス改善への利用」をONにしている場合に限り、診断と実践の内容を、
            誰のものか分からない形にしたもの（OFFの場合は残しません）
          </li>
        </ul>
      </section>

      <label className="field full-width">
        <span>確認のため「{SELF_DELETE_CONFIRM}」と入力してください</span>
        <input
          type="text"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          placeholder={SELF_DELETE_CONFIRM}
          data-testid="withdraw-confirm"
        />
      </label>

      {error && <p className="form-error" role="alert">{error}</p>}

      <div className="hero-actions wrap">
        <button
          type="button"
          className="secondary-button danger"
          disabled={confirm.trim() !== SELF_DELETE_CONFIRM || state === 'working'}
          data-testid="withdraw-submit"
          onClick={() => { void run(); }}
        >
          {state === 'working' ? '処理しています…' : '退会する（戻せません）'}
        </button>
        <button type="button" className="text-link-button" onClick={onCancel}>やめる</button>
      </div>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth, OAUTH_PROVIDERS, takeExpiredLink } from '../lib/auth';
import { isSupabaseConfigured } from '../lib/supabase';
import { recordConsent } from '../lib/consentService';
import { isInAppBrowser } from '../lib/inAppBrowser';

interface AuthPanelProps {
  onOpenMyPage: () => void;
  openSignal?: number;
  onNavigateTerms?: () => void;
  onNavigatePrivacy?: () => void;
}

type OAuthId = 'google' | 'apple' | 'line';

const OAUTH_ORDER: OAuthId[] = ['google', 'apple', 'line'];

const OAUTH_SVGS: Record<OAuthId, React.ReactElement> = {
  google: (
    <svg className="oauth-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
    </svg>
  ),
  apple: (
    <svg className="oauth-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path fill="#000" d="M17.05 12.04c-.03-2.62 2.14-3.87 2.24-3.94-1.22-1.79-3.12-2.04-3.79-2.07-1.61-.16-3.16.95-3.98.95-.83 0-2.09-.93-3.44-.9-1.77.03-3.42 1.03-4.34 2.62-1.85 3.22-.47 7.98 1.33 10.59.88 1.28 1.93 2.72 3.29 2.67 1.32-.05 1.82-.85 3.42-.85 1.59 0 2.05.85 3.45.82 1.43-.03 2.33-1.31 3.2-2.6 1.01-1.49 1.43-2.94 1.45-3.02-.03-.01-2.77-1.06-2.8-4.22zM14.2 4.46c.73-.88 1.22-2.11 1.09-3.33-1.05.04-2.32.7-3.07 1.58-.67.78-1.26 2.03-1.1 3.23 1.17.09 2.36-.59 3.08-1.48z"/>
    </svg>
  ),
  line: (
    <svg className="oauth-icon" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path fill="#06C755" d="M12 1C5.37 1 0 5.27 0 10.5c0 4.7 4.29 8.64 10.09 9.38.39.08.93.25 1.07.57.12.29.08.74.04 1.03l-.17 1.03c-.05.3-.25 1.16 1.07.63s7.25-4.27 9.9-7.32C23.5 14.5 24 12.56 24 10.5 24 5.27 18.63 1 12 1z"/>
      <path fill="#fff" d="M19.5 10.5h-1.2v-3.6h.6c.33 0 .6-.27.6-.6s-.27-.6-.6-.6h-3.6c-.33 0-.6.27-.6.6s.27.6.6.6h.6v3.6h-3.6v-3.6h.6c.33 0 .6-.27.6-.6s-.27-.6-.6-.6h-3.6c-.33 0-.6.27-.6.6s.27.6.6.6h.6v3.6H8.7v-3.6h.6c.33 0 .6-.27.6-.6s-.27-.6-.6-.6H5.7c-.33 0-.6.27-.6.6s.27.6.6.6h.6v3.6H5.1c-.33 0-.6.27-.6.6s.27.6.6.6h14.4c.33 0 .6-.27.6-.6s-.27-.6-.6-.6z"/>
    </svg>
  ),
};

/** signin/signup に加えて、再設定の申込（reset）、新しいパスワードの決定（newPassword）と、その完了（passwordSet）。 */
type AuthMode = 'signin' | 'signup' | 'reset' | 'newPassword' | 'passwordSet';

export function AuthPanel({ onOpenMyPage, openSignal = 0, onNavigateTerms, onNavigatePrivacy }: AuthPanelProps) {
  const auth = useAuth();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<AuthMode>('signin');
  const [notice, setNotice] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // 案内メールのリンクから戻ってくると PASSWORD_RECOVERY が起きる（auth.passwordRecovery）。
  // 放っておくと、ログイン済みなのに新しいパスワードを決める画面が出ず、
  // 利用者は何をすればよいのか分からない。
  const recovering = auth.passwordRecovery && Boolean(auth.user);
  useEffect(() => {
    if (recovering) {
      setOpen(true);
      setShowEmailForm(true);
      setMode('newPassword');
      setPassword('');
      setError(null);
      setNotice(null);
    } else if (mode === 'newPassword') {
      // 別のタブで決め終わった、またはログアウトした。この画面で決めたときは、handleSubmit が完了の画面を出す。
      setMode('signin');
      setOpen(false);
    }
  }, [recovering]); // eslint-disable-line react-hooks/exhaustive-deps

  // 期限切れ・使用済みのリンク：理由を伝え、その場で送り直せるようにする。
  useEffect(() => {
    if (!takeExpiredLink()) return;
    setOpen(true);
    setShowEmailForm(true);
    setMode('reset');
    setError('このリンクは、期限が切れているか、すでに使われています。メールアドレスをご入力いただくと、新しい案内をお送りします。');
  }, []);

  useEffect(() => {
    if (openSignal > 0) {
      setOpen(true);
      setMode('signin');
    }
  }, [openSignal]);

  const close = () => {
    setOpen(false);
    // 再設定の途中で閉じた人に、次に開いたとき同じ画面を出さない。
    if (mode === 'reset' || mode === 'newPassword' || mode === 'passwordSet') {
      setMode('signin');
      setError(null);
      setNotice(null);
      setPassword('');
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, mode]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  // Show error if redirected back from LINE auth with an error
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('line_auth_error')) {
      setError('LINEログインを完了できませんでした。もう一度お試しいただくか、Googleまたはメールでお進みください。');
      setOpen(true);
      params.delete('line_auth_error');
      const cleanUrl = params.toString()
        ? `${window.location.pathname}?${params.toString()}`
        : window.location.pathname;
      window.history.replaceState(null, '', cleanUrl);
    }
  }, []);

  if (!isSupabaseConfigured) {
    return (
      <span className="auth-unavailable-text">クラウド保存未接続</span>
    );
  }

  const resetting = open && (mode === 'reset' || mode === 'newPassword' || mode === 'passwordSet');
  const nameLabel = auth.user ? (() => {
    const name = auth.profile?.display_name || (auth.user.email && !auth.user.email.includes('@lineauth.local') ? auth.user.email.split('@')[0] : null) || 'Yoga AIユーザー';
    return (
      // 2026-12-20: ここに「カルテ」と「退出」を置いていたが、すぐ隣のメニューに
      // 「myYOGAカルテ」と「ログアウト」があり、同じ行に二組並んでいた。
      // 名前だけを出し、行き先はメニューに一本化する。
      <div className="auth-logged-in auth-logged-in-compact">
        <span className="auth-user-name">{name} さん</span>
      </div>
    );
  })() : null;
  // ログイン中でも、再設定の画面だけは出す。リンクを開いた人は、もうログイン済みになっている。
  if (nameLabel && !resetting) return nameLabel;

  /**
   * タブを押して切り替えたときは、前のタブで出たエラーを消す。
   * 残っていると、ログインの失敗の文言が新規登録の画面に出たままになり、
   * 登録に失敗したように見える。
   * 登録成功後の setMode('signin') はこれを通さない（案内文を残すため）。
   */
  const switchMode = (next: AuthMode) => {
    if (next === mode) return;
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const handleOAuth = async (provider: 'google' | 'apple' | 'line') => {
    setBusy(true);
    setError(null);
    const { error: err } = await auth.signInWithOAuth(provider);
    setBusy(false);
    if (err) setError(err);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // 再設定の申込：メールアドレスだけを受け取り、結果にかかわらず同じ案内を出す。
    if (mode === 'reset') {
      setBusy(true);
      setError(null);
      setNotice(null);
      const { error: err } = await auth.requestPasswordReset(email);
      setBusy(false);
      if (err) {
        setError(err);
        return;
      }
      setNotice(
        'ご登録のメールアドレス宛に、パスワード再設定のご案内をお送りしました。届かない場合は、迷惑メールフォルダもご確認ください。',
      );
      return;
    }

    // 新しいパスワードを決める：案内メールのリンクから戻ってきた人だけが来る。
    if (mode === 'newPassword') {
      if (password.length < 8) {
        setError('パスワードは8文字以上でご入力ください。');
        return;
      }
      setBusy(true);
      setError(null);
      setNotice(null);
      const { error: err } = await auth.setNewPassword(password);
      setBusy(false);
      if (err) {
        setError(err);
        return;
      }
      setPassword('');
      setMode('passwordSet');
      setOpen(true);
      return;
    }

    if (mode === 'signup' && password.length < 8) {
      setError('パスワードは8文字以上でご入力ください。');
      return;
    }
    if (mode === 'signup' && !agreed) {
      setError('利用規約およびプライバシーポリシーへの同意が必要です。');
      return;
    }
    setBusy(true);
    setError(null);
    const fn = mode === 'signin' ? auth.signIn : auth.signUp;
    const { error: err } = await fn(email, password);
    setBusy(false);
    if (mode === 'signup') {
      // 本当に伝えるべき理由（弱いパスワード等）があれば、それを出す。
      // 「登録済みのアドレス」は signUp 側で成功と同じ扱いにしてあるので、
      // この入力欄から会員かどうかを調べることはできない。
      if (err) {
        setError(err);
        return;
      }
      setError('ご登録を受け付けました。ログイン画面からお進みください。');
      setMode('signin');
      // 会員登録の計測はここでは行わない（登録済みのアドレスでもここへ来るため）。App.tsx の trackSignUp を参照。
      // After successful signup, attempt to record v1.0 consent.
      // If this fails, the ConsentGate will appear on next login (safe-side).
      if (auth.user) {
        await recordConsent(auth.user.id);
        await auth.refreshConsent();
      }
      return;
    }
    if (err) {
      setError(err);
    } else {
      setOpen(false);
      setEmail('');
      setPassword('');
    }
  };

  const inApp = typeof navigator !== 'undefined' && isInAppBrowser(navigator.userAgent);
  const enabledProviders = OAUTH_ORDER.filter((id) => OAUTH_PROVIDERS[id].enabled && !(inApp && id === 'google'));
  const disabledProviders = OAUTH_ORDER.filter((id) => !OAUTH_PROVIDERS[id].enabled);

  const portalContent = open ? createPortal(
    <div className="auth-portal-root">
      {/* パスワードを決めている途中は、外側を押しただけでは閉じない。 */}
      <div className="auth-backdrop" onClick={mode === 'newPassword' ? undefined : close} />
      <div className="auth-dropdown" ref={dropdownRef} role="dialog">
        <button type="button" className="auth-close-btn" aria-label="閉じる" onClick={close}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M6 6l12 12M18 6L6 18"/></svg>
        </button>
        <div className="auth-welcome">
          {resetting ? <h3>{mode === 'passwordSet' ? 'パスワードを変更しました' : 'パスワードの再設定'}</h3> : <>
            <h3>Yoga AIをはじめる</h3>
            <p>登録もログインも同じ入口です</p>
          </>}
        </div>
        {mode === 'passwordSet' && (
          <div className="auth-form">
            <p className="auth-notice" role="status">次からは、新しいパスワードでログインしてください。いまはログインしたままです。</p>
            <button type="button" className="primary-button auth-submit" onClick={close}>閉じる</button>
          </div>
        )}
        {!resetting && enabledProviders.length > 0 && (
          <div className="oauth-buttons">
            {enabledProviders.map((id) => (
              <button
                key={id}
                type="button"
                className={`oauth-button oauth-${id}`}
                onClick={() => handleOAuth(id as 'google' | 'apple' | 'line')}
                disabled={busy}
              >
                {OAUTH_SVGS[id]}
                {OAUTH_PROVIDERS[id].label}
              </button>
            ))}
            {inApp && <p className="auth-notice">アプリの中の画面では、Googleログインを使えません。LINEかメールで進むか、SafariやChromeで開いてください。</p>}
          </div>
        )}
        {!resetting && disabledProviders.length > 0 && (
          <div className="oauth-buttons">
            {disabledProviders.map((id) => (
              <button
                key={id}
                type="button"
                className={`oauth-button oauth-${id} oauth-disabled`}
                disabled
              >
                {OAUTH_SVGS[id]}
                <span>{OAUTH_PROVIDERS[id].label}</span>
                <span className="oauth-coming-soon">準備中</span>
              </button>
            ))}
          </div>
        )}
        {!resetting && <div className="auth-divider">
          <span>または</span>
        </div>}
        {mode === 'passwordSet' ? null : !showEmailForm ? (
          <button
            type="button"
            className="oauth-button oauth-email"
            onClick={() => setShowEmailForm(true)}
          >
            メールアドレスで続ける
          </button>
        ) : (
          <>
            {(mode === 'signin' || mode === 'signup') && (
              <div className="auth-tabs">
                <button type="button" className={mode === 'signin' ? 'active' : ''} onClick={() => switchMode('signin')}>ログイン</button>
                <button type="button" className={mode === 'signup' ? 'active' : ''} onClick={() => switchMode('signup')}>新規登録</button>
              </div>
            )}
            {mode === 'reset' && <p className="auth-reset-lead">ご登録のメールアドレスをご入力ください。パスワード再設定のご案内をお送りします。</p>}
            {mode === 'newPassword' && <p className="auth-reset-lead">新しいパスワードをお決めください。8文字以上で、英大文字・英小文字・数字・記号を混ぜ、他では使っていないものにしてください。</p>}
            <form onSubmit={handleSubmit} className="auth-form">
              {mode !== 'newPassword' && (
                <input
                  type="email"
                  placeholder="メールアドレス"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                />
              )}
              {mode !== 'reset' && (
                <input
                  type="password"
                  placeholder={mode === 'newPassword' ? '新しいパスワード' : 'パスワード'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  minLength={mode === 'signin' ? 6 : 8}
                />
              )}
              {mode === 'signup' && (
                <>
                  {/*
                    2026-12-22: 条件を先に出す。出していなかったため、弾かれた人は
                    何を直せばよいか分からず、同じ壁に何度も当たっていた。
                  */}
                  <p className="auth-password-hint">
                    パスワードは8文字以上。英大文字・英小文字・数字・記号を混ぜてください。
                    よく使われる言葉や、流出したことのあるパスワードは使えません。
                  </p>
                  <p className="auth-membership-notice">
                    YOGAI.netに無料登録すると、一般社団法人 全日本ヨガ連盟「Yoga AI会員」として登録されます。
                  </p>
                  <label className="auth-consent-row">
                    <input
                      type="checkbox"
                      checked={agreed}
                      onChange={(e) => setAgreed(e.target.checked)}
                      className="auth-consent-checkbox"
                    />
                    <span className="auth-consent-text">
                      <button type="button" className="auth-consent-link" onClick={(e) => { e.preventDefault(); setOpen(false); onNavigateTerms?.(); }}>利用規約</button>
                      および
                      <button type="button" className="auth-consent-link" onClick={(e) => { e.preventDefault(); setOpen(false); onNavigatePrivacy?.(); }}>プライバシーポリシー</button>
                      を確認し、同意します
                    </span>
                  </label>
                </>
              )}
              {notice && <p className="auth-notice">{notice}</p>}
              {error && <p className="auth-error">{error}</p>}
              <button type="submit" className="primary-button auth-submit" disabled={busy}>
                {busy
                  ? '送信中…'
                  : mode === 'signin'
                    ? 'ログイン'
                    : mode === 'signup'
                      ? 'アカウント作成'
                      : mode === 'reset'
                        ? '再設定の案内を送る'
                        : 'このパスワードにする'}
              </button>
              {mode === 'signin' && (
                <button type="button" className="auth-text-link" onClick={() => switchMode('reset')}>
                  パスワードをお忘れですか？
                </button>
              )}
              {mode === 'newPassword' && error?.includes('期限') && (
                <button type="button" className="auth-text-link" onClick={() => switchMode('reset')}>
                  再設定の案内をもう一度送る
                </button>
              )}
              {mode === 'reset' && !auth.user && (
                <button type="button" className="auth-text-link" onClick={() => switchMode('signin')}>
                  ログイン画面に戻る
                </button>
              )}
            </form>
          </>
        )}
        {error && !showEmailForm && <p className="auth-error">{error}</p>}
      </div>
    </div>,
    document.body
  ) : null;

  return (
    <>
      {nameLabel ?? <button
        type="button"
        className="ghost-button auth-trigger-button"
        onClick={() => setOpen((v) => !v)}
      >
        ログイン / myYOGAカルテを保存
      </button>}
      {portalContent}
    </>
  );
}

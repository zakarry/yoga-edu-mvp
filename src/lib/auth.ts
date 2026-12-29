import { useEffect, useState, useCallback, type ReactNode } from 'react';
import { supabase, isSupabaseConfigured } from './supabase';
import type { User, Provider } from '@supabase/supabase-js';
import { hasCurrentConsent } from './consentService';
import { claimDeviceRecords, releaseDeviceRecords } from './deviceRecords';

export interface Profile {
  id: string;
  role: 'student' | 'teacher' | 'both';
  display_name: string | null;
  preferred_language: string;
  area: string | null;
  created_at: string;
  updated_at: string;
  is_admin?: boolean;
  is_super_admin?: boolean;
  membership_tier?: 'free' | 'paid';
}

export interface PrivacySettings {
  user_id: string;
  save_diagnosis: boolean;
  save_practice_history: boolean;
  allow_ai_memory: boolean;
  allow_teacher_sharing: boolean;
  allow_sensitive_data_storage: boolean;
  /** 統計・サービス改善への利用（2026-12 追加。未設定はOFF扱い） */
  allow_analytics?: boolean;
  /** AIモデルの学習への利用（2026-12 追加。未設定はOFF扱い） */
  allow_model_training?: boolean;
  updated_at: string;
}

type OAuthProvider = 'google' | 'apple' | 'line';

export const OAUTH_PROVIDERS = {
  google: { enabled: true, label: 'Googleで続ける' },
  apple: { enabled: false, label: 'Appleで続ける' },
  line: { enabled: true, label: 'LINEで続ける' },
} as const;

interface AuthState {
  user: User | null;
  profile: Profile | null;
  privacy: PrivacySettings | null;
  consentVerified: boolean;
  loading: boolean;
  authReady: boolean;
  cloudUnavailable: boolean;
  /** 再設定メールのリンクから来て、まだ新しいパスワードを決めていない。 */
  passwordRecovery: boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string) => Promise<{ error: string | null }>;
  signInWithOAuth: (provider: OAuthProvider) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshConsent: () => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => Promise<{ error: string | null }>;
  updatePrivacy: (patch: Partial<PrivacySettings>) => Promise<{ error: string | null }>;
  /** 再設定の案内メールを送る。相手が会員かどうかは返さない。 */
  requestPasswordReset: (email: string) => Promise<{ error: string | null }>;
  /** 案内メールのリンクから戻ってきた人が、新しいパスワードを決める。 */
  setNewPassword: (password: string) => Promise<{ error: string | null }>;
}

function noop(): never {
  throw new Error('auth context not initialized');
}

const initialAuthState: AuthState = {
  user: null,
  profile: null,
  privacy: null,
  consentVerified: false,
  loading: false,
  authReady: false,
  cloudUnavailable: !isSupabaseConfigured,
  passwordRecovery: false,
  signIn: noop,
  signUp: noop,
  signInWithOAuth: noop,
  signOut: noop,
  refreshProfile: noop,
  refreshConsent: noop,
  updateProfile: noop,
  updatePrivacy: noop,
  requestPasswordReset: noop,
  setNewPassword: noop,
};

let authState: AuthState = initialAuthState;
let lastAuthEvent: string | null = null;
const listeners = new Set<() => void>();

/**
 * メールのリンクが期限切れ・使用済みだと、Supabase は #error_code=otp_expired を付けて戻す。
 * 何も出さないと、押した人には「開いたのに何も起きない」としか見えない。
 * Google や LINE の失敗は別の符号なので、ここには入らない。
 */
export function isExpiredLinkHash(hash: string): boolean {
  return new URLSearchParams(hash.replace(/^#/, '')).get('error_code') === 'otp_expired';
}
let expiredLink = typeof window !== 'undefined' && isExpiredLinkHash(window.location.hash);

/** 期限切れのリンクで開いたか。一度だけ答え、アドレスに残った印も消す。 */
export function takeExpiredLink(): boolean {
  if (!expiredLink) return false;
  expiredLink = false;
  window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  return true;
}

export function getLastAuthEvent(): string | null {
  return lastAuthEvent;
}

function notify() {
  listeners.forEach((fn) => fn());
}

function setAuthState(patch: Partial<AuthState>) {
  authState = { ...authState, ...patch };
  notify();
}

async function fetchProfileAndPrivacy(userId: string) {
  if (!supabase) return { profile: null, privacy: null };

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  const { data: privacy } = await supabase
    .from('privacy_settings')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  return { profile: profile as Profile | null, privacy: privacy as PrivacySettings | null };
}

if (supabase && isSupabaseConfigured) {
  supabase.auth.onAuthStateChange((event, session) => {
    lastAuthEvent = event;
    // 直後に別の出来事（INITIAL_SESSION など）が続いても、決め終わるまで覚えておく。
    if (event === 'PASSWORD_RECOVERY') authState = { ...authState, passwordRecovery: true };
    if (event === 'USER_UPDATED' || event === 'SIGNED_OUT') authState = { ...authState, passwordRecovery: false };
    notify();
    (async () => {
      if (session?.user) {
        setAuthState({ loading: true });
        /*
          2026-12-22: 端末に残る記録を、いまログインした人のものに合わせる。
          前に別の人が使っていたら、その記録を先に消す。消さないと、新しく
          登録した人が、診断していないのに前の人の診断結果を見ることになる。
          未ログインのうちに作った記録は、その人のものとして引き継ぐ。
        */
        const replacedAnotherPerson = claimDeviceRecords(session.user.id);
        if (replacedAnotherPerson) notify();
        const { profile, privacy } = await fetchProfileAndPrivacy(session.user.id);
        const verified = await hasCurrentConsent(session.user.id);
        setAuthState({
          user: session.user,
          profile,
          privacy,
          consentVerified: verified,
          loading: false,
          authReady: true,
          cloudUnavailable: false,
        });
      } else {
        setAuthState({
          user: null,
          profile: null,
          privacy: null,
          consentVerified: false,
          authReady: true,
          loading: false,
        });
      }
    })();
  });
} else {
  setAuthState({ authReady: true, cloudUnavailable: true });
}

const signIn = async (email: string, password: string) => {
  if (!supabase) return { error: '現在クラウド保存を利用できません' };
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { error: 'メールアドレスまたはパスワードが正しくありません。' };
  }
  return { error: null };
};

/**
 * 登録できなかった理由のうち、本人に伝えてよいもの。
 *
 * 「このアドレスは登録済み」だけは伝えない。伝えると、誰が会員かを
 * この入力欄から外部の人が一件ずつ調べられてしまう。そこは成功と同じ扱いにする。
 *
 * 2026-12-15 まで、すべての失敗を成功として表示していた。そのため
 * パスワードが流出リストに載っていて拒否された人も「受け付けました」と言われ、
 * ログインできずに去っていた（9月以降、メールでの登録が1件も成立していなかった）。
 */
const SIGNUP_ERROR_MESSAGES: Record<string, string> = {
  weak_password:
    'このパスワードは使えません。過去に流出したパスワードとして知られているか、簡単すぎます。別のパスワードをご入力ください。',
  // 上は理由が分からないときの控え。weak_password は weakPasswordMessage() で
  // 具体的な理由に置き換える。
  email_address_invalid: 'メールアドレスの形式をご確認ください。',
  validation_failed: '入力内容をご確認のうえ、もう一度お試しください。',
  over_email_send_rate_limit:
    '短時間に何度も試されたため、受け付けを止めています。しばらく時間をおいてからお試しください。',
  over_request_rate_limit:
    '短時間に何度も試されたため、受け付けを止めています。しばらく時間をおいてからお試しください。',
  signup_disabled: '現在、新規登録を受け付けていません。',
};

/** 既存アドレスであることを示す符号。成功と同じ扱いにして、会員かどうかを漏らさない。 */
const EXISTING_ACCOUNT_CODES = new Set(['user_already_exists', 'email_exists']);

/**
 * 2026-12-22: パスワードが弱いと言われたとき、何が足りないかを本人に伝える。
 *
 * Supabase は理由を reasons（length / characters / pwned）で返す。これまでは
 * それを捨てて固定文だけを出していたので、利用者は何を直せばよいか分からず、
 * 同じ壁に何度も当たっていた。実際にオーナー自身が2回続けて弾かれ、
 * 登録できなかった。登録の入口でこれは致命的になる。
 *
 * 流出リスト（pwned）は、長さや文字種を満たしていても起こる。他と混ぜずに
 * 「別のものに変える」と伝える。
 */
const weakPasswordMessage = (error: unknown): string => {
  const reasons = (error as { reasons?: unknown })?.reasons;
  const list = Array.isArray(reasons) ? reasons.map(String) : [];
  const parts: string[] = [];
  if (list.includes('length')) parts.push('文字数が足りません');
  if (list.includes('characters')) parts.push('英大文字・英小文字・数字・記号のうち、足りない種類があります');
  if (list.includes('pwned')) parts.push('過去に流出したパスワードとして知られています');
  if (parts.length > 0) {
    return `このパスワードは使えません。${parts.join('。')}。別のパスワードをご入力ください。`;
  }
  return SIGNUP_ERROR_MESSAGES.weak_password;
};

const signUp = async (email: string, password: string) => {
  if (!supabase) return { error: '現在クラウド保存を利用できません' };
  const { error } = await supabase.auth.signUp({ email, password });
  if (!error) return { error: null };

  const code = error.code ?? '';
  // 既存アドレスは成功と同じ扱い（呼び出し側が「受け付けました」を出す）。
  if (EXISTING_ACCOUNT_CODES.has(code)) return { error: null };

  if (code === 'weak_password') return { error: weakPasswordMessage(error) };

  const known = SIGNUP_ERROR_MESSAGES[code];
  if (known) return { error: known };

  // 理由が分からないときも、成功したとは言わない。
  return {
    error: '登録を完了できませんでした。入力内容をご確認のうえ、もう一度お試しください。',
  };
};

const signInWithOAuth = async (provider: OAuthProvider) => {
  if (!supabase) return { error: '現在クラウド保存を利用できません' };
  if (!OAUTH_PROVIDERS[provider].enabled) {
    return { error: '現在このログイン方法は利用できません。メールアドレスでお進みください。' };
  }

  if (provider === 'line') {
    // LINE is not a built-in Supabase OAuth provider, so we redirect to our
    // custom Edge Function which handles the LINE Login flow server-side.
    const startUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/line-auth/start?redirect_to=${encodeURIComponent(window.location.origin)}`;
    window.location.href = startUrl;
    return { error: null };
  }

  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: window.location.origin,
    },
  });
  if (error) {
    return {
      error:
        'Googleログインを完了できませんでした。もう一度お試しいただくか、メールアドレスでお進みください。',
    };
  }
  return { error: null };
};

const signOut = async () => {
  if (!supabase) return;
  await supabase.auth.signOut();
  /*
    2026-12-22: 端末に残る個人の記録を消す。消さないと、同じブラウザを使う
    次の人に、前の人の診断結果やAI先生の記憶が「自分のもの」として見える。
    記録はアカウント側にあるので、端末に残す理由がない。
  */
  releaseDeviceRecords();
  setAuthState({ user: null, profile: null, privacy: null, consentVerified: false });
};

const refreshProfile = async () => {
  if (!supabase || !authState.user) return;
  const { profile, privacy } = await fetchProfileAndPrivacy(authState.user.id);
  setAuthState({ profile, privacy });
};

const refreshConsent = async () => {
  if (!supabase || !authState.user) return;
  const verified = await hasCurrentConsent(authState.user.id);
  setAuthState({ consentVerified: verified });
};

// Columns a user is allowed to change on their own profile. Privileged columns
// such as membership_tier are never writable from the client; the database also
// enforces this with column-level privileges.
const EDITABLE_PROFILE_FIELDS = ['display_name', 'role', 'preferred_language', 'area'] as const;

const updateProfile = async (patch: Partial<Profile>) => {
  if (!supabase || !authState.user) return { error: 'ログインしていません' };
  const safePatch: Record<string, unknown> = {};
  for (const field of EDITABLE_PROFILE_FIELDS) {
    if (field in patch) safePatch[field] = (patch as Record<string, unknown>)[field];
  }
  const { error } = await supabase
    .from('profiles')
    .update({ ...safePatch, updated_at: new Date().toISOString() })
    .eq('id', authState.user.id);
  if (!error) await refreshProfile();
  return { error: error ? 'プロフィールを保存できませんでした。' : null };
};

const updatePrivacy = async (patch: Partial<PrivacySettings>) => {
  if (!supabase || !authState.user) return { error: 'ログインしていません' };
  const { error } = await supabase
    .from('privacy_settings')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('user_id', authState.user.id);
  if (!error) await refreshProfile();
  return { error: error ? '設定を保存できませんでした。' : null };
};

/**
 * パスワード再設定の案内メールを送る。
 *
 * 「そのアドレスは登録されていません」とは返さない。返すと、この入力欄から
 * 誰が会員かを一件ずつ調べられてしまう。送れた場合も送れなかった場合も、
 * 呼び出し側は同じ案内を出す。
 *
 * ただし送信の回数制限だけは伝える。会員かどうかとは無関係で、
 * 黙っているとメールが来ない理由が本人に分からないため。
 */
const requestPasswordReset = async (email: string) => {
  if (!supabase) return { error: '現在クラウド保存を利用できません' };
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin,
  });
  if (!error) return { error: null };
  const code = error.code ?? '';
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit' || error.status === 429) {
    return {
      error: '短時間に何度も送信されたため、受け付けを止めています。しばらく時間をおいてからお試しください。',
    };
  }
  if (code === 'email_address_invalid' || code === 'validation_failed') {
    return { error: 'メールアドレスの形式をご確認ください。' };
  }
  // 宛先が存在しない等は、成功と同じ扱い（会員かどうかを漏らさない）。
  return { error: null };
};

/** 案内メールのリンクから戻ってきた人が、新しいパスワードを決める。 */
const setNewPassword = async (password: string) => {
  if (!supabase) return { error: '現在クラウド保存を利用できません' };
  const { error } = await supabase.auth.updateUser({ password });
  if (!error) return { error: null };
  const code = error.code ?? '';
  // 登録と同じく、何が足りないかを伝える。固定文だと直しようがない。
  if (code === 'weak_password') return { error: weakPasswordMessage(error) };
  if (code === 'same_password') {
    return { error: 'いまと同じパスワードです。別のパスワードをご入力ください。' };
  }
  // 案内メールのリンクには期限がある。期限切れはここに来る。
  return {
    error: 'パスワードを変更できませんでした。案内メールのリンクには期限があります。お手数ですが、もう一度お送りください。',
  };
};

setAuthState({ signIn, signUp, signInWithOAuth, signOut, refreshProfile, refreshConsent, updateProfile, updatePrivacy, requestPasswordReset, setNewPassword });

export function useAuth(): AuthState {
  const [, forceUpdate] = useState(0);
  useEffect(() => {
    const fn = () => forceUpdate((n) => n + 1);
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  }, []);
  return authState;
}

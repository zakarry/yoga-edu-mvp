import { useCallback, useEffect, useMemo, useState } from 'react';
import AdminMfaChallenge from '../components/AdminMfaChallenge';
import AdminMfaSetup from '../components/AdminMfaSetup';
import { supabase } from '../lib/supabase';
import { certificationCall } from './client';
import { StaffDesk } from './StaffDesk';
import './certification.css';

/*
  2026-12-29: 検定の運営の画面（?entry=kentei-desk）。VITE_KENTEI を設定したときだけ出る。
  ここでの確かめは、画面の案内のため。操作してよいかは、毎回サーバーが、管理者の印と追加の認証で決める。
*/
type State = 'checking' | 'login' | 'refused' | 'setup' | 'challenge' | 'ready';

export function KenteiDesk() {
  const [state, setState] = useState<State>('checking');
  const call = useMemo(() => certificationCall(
    import.meta.env.VITE_SUPABASE_URL as string, import.meta.env.VITE_SUPABASE_ANON_KEY as string,
    async () => (await supabase?.auth.getSession())?.data.session?.access_token ?? null,
  ), []);
  const check = useCallback(async () => {
    const user = (await supabase?.auth.getSession())?.data.session?.user;
    if (!supabase || !user) { setState('login'); return; }
    const { data: profile } = await supabase.from('profiles').select('is_admin').eq('id', user.id).maybeSingle();
    if (profile?.is_admin !== true) { setState('refused'); return; }
    const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    setState(data?.currentLevel === 'aal2' ? 'ready' : data?.nextLevel === 'aal2' ? 'challenge' : 'setup');
  }, []);
  useEffect(() => { void check(); }, [check]);
  if (state === 'setup') return <AdminMfaSetup onSuccess={() => void check()} />;
  if (state === 'challenge') return <AdminMfaChallenge onSuccess={() => void check()} />;
  return (
    <main className="ct">
      {state === 'checking' && <p role="status">読み込んでいます。</p>}
      {state === 'login' && <section className="ct-card"><h1>ログインしてください</h1><p>管理者のアカウントでログインしたあと、このページをもう一度開いてください。</p><p><a href="/">YOGA AIを開いて、ログインする</a></p></section>}
      {state === 'refused' && <section className="ct-card"><h1>この画面は使えません</h1><p>検定の運営を担当する管理者だけが使えます。</p></section>}
      {state === 'ready' && <StaffDesk call={call} />}
    </main>
  );
}

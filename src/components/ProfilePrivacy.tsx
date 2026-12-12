import { useState } from 'react';
import { useAuth, type PrivacySettings } from '../lib/auth';
import { isSupabaseConfigured } from '../lib/supabase';
import { recordConsentEvent, type ConsentPurpose } from '../lib/consentService';

const PURPOSE_OF: Partial<Record<keyof PrivacySettings, ConsentPurpose>> = {
  save_diagnosis: 'store_diagnosis',
  save_practice_history: 'store_practice',
  allow_ai_memory: 'ai_personalization',
  allow_teacher_sharing: 'teacher_sharing',
  allow_sensitive_data_storage: 'health_data',
  allow_analytics: 'analytics',
  allow_model_training: 'model_training',
};

const privacyItems: Array<{
  key: keyof PrivacySettings;
  label: string;
  description: string;
}> = [
  { key: 'save_diagnosis', label: 'AI診断を保存する', description: 'オンにすると、診断の結果をアカウントに保存し、別のスマホでも見返せます。オフのときは、このスマホの中だけに残ります。' },
  { key: 'save_practice_history', label: '練習の記録を保存する', description: 'オンにすると、アーサナ・呼吸法・瞑想の記録をアカウントに保存し、別のスマホでも見られます。オフのときは、このスマホの中だけに残ります。' },
  { key: 'allow_ai_memory', label: 'AI先生に好みと診断を使わせる', description: 'AI先生があなたの好みと、最新のAI診断のタイプ・伸ばしどころを踏まえて提案します。診断の回答や体の状態は使いません。' },
  { key: 'allow_teacher_sharing', label: 'リアル先生との共有を許可する', description: 'ONにしても現段階で自動共有は行いません。将来、あなたが確認したタイミングでのみ共有します。' },
  { key: 'allow_analytics', label: '統計・サービス改善への利用を許可する', description: '個人が特定されない形で集計し、Yoga AIの内容や使いやすさの改善に使うことを許可します。' },
  { key: 'allow_model_training', label: 'AIモデルの学習への利用を許可する', description: 'あなたの記録をAIモデルの学習に使うことを許可します。現在、Yoga AIは会員の記録をAIモデルの学習に使っていません。' },
  { key: 'allow_sensitive_data_storage', label: '身体状態などセンシティブ情報の保存を許可する', description: 'ONにすると、痛み・けが・妊娠・既往症等、入力した身体状態に関する情報をクラウドへ保存することを許可します。気分（実践前後のムード）もこの設定に準じます。OFFの場合、これらの情報はクラウドに保存されません。' },
];

export function ProfileSection() {
  const auth = useAuth();
  const [displayName, setDisplayName] = useState(auth.profile?.display_name ?? '');
  const [role, setRole] = useState(auth.profile?.role ?? 'student');
  const [area, setArea] = useState(auth.profile?.area ?? '');
  const [saved, setSaved] = useState(false);

  if (!isSupabaseConfigured) {
    return (
      <section className="panel mypage-section">
        <h3>プロフィール</h3>
        <p className="auth-unavailable-text">現在クラウド保存を利用できません。</p>
      </section>
    );
  }

  if (!auth.user) {
    return (
      <section className="panel mypage-section">
        <h3>プロフィール</h3>
        <p>クラウドにプロフィールを保存するには、ログインが必要です。</p>
      </section>
    );
  }

  const handleSave = async () => {
    const { error } = await auth.updateProfile({
      display_name: displayName || null,
      role: role as 'student' | 'teacher' | 'both',
      area: area || null,
    });
    if (!error) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    }
  };

  return (
    <section className="panel mypage-section">
      <div className="section-inline-header tight">
        <h3>プロフィール</h3>
      </div>
      <div className="profile-form-grid">
        <label className="profile-field">
          <span>表示名</span>
          <input type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="ニックネーム" />
        </label>
        <label className="profile-field">
          <span>ロール</span>
          <select value={role} onChange={(e) => setRole(e.target.value as 'student' | 'teacher' | 'both')}>
            <option value="student">生徒</option>
            <option value="teacher">先生</option>
            <option value="both">生徒兼先生</option>
          </select>
        </label>
        <label className="profile-field">
          <span>エリア</span>
          <input type="text" value={area} onChange={(e) => setArea(e.target.value)} placeholder="渋谷、オンラインなど" />
        </label>
      </div>
      <div className="hero-actions">
        <button type="button" className="secondary-button" onClick={handleSave}>保存</button>
        {saved && <span className="profile-saved-badge">保存しました</span>}
      </div>
    </section>
  );
}

export function PrivacySection() {
  const auth = useAuth();
  const [saving, setSaving] = useState(false);

  if (!isSupabaseConfigured) {
    return (
      <section className="panel mypage-section">
        <h3>Yoga Memory設定</h3>
        <p className="auth-unavailable-text">現在クラウド保存を利用できません。</p>
      </section>
    );
  }

  if (!auth.user || !auth.privacy) {
    return (
      <section className="panel mypage-section">
        <h3>Yoga Memory設定</h3>
        <p>クラウド保存の許可設定を利用するには、ログインが必要です。</p>
      </section>
    );
  }

  const toggle = async (key: keyof PrivacySettings) => {
    setSaving(true);
    const next = !auth.privacy![key];
    const { error } = await auth.updatePrivacy({ [key]: next });
    const purpose = PURPOSE_OF[key];
    if (!error && purpose) await recordConsentEvent(auth.user!.id, purpose, next, [String(key)], 'privacy_settings');
    setSaving(false);
  };

  return (
    <section className="panel mypage-section">
      <div className="section-inline-header tight">
        <h3>Yoga Memory設定</h3>
        <p>何をアカウントに保存するか、あなた自身が選べます。上の3つ（診断・練習の記録・AI先生の利用）は初めからオンで、いつでもオフにできます。残りは初めからオフです。</p>
      </div>
      <div className="privacy-toggle-list">
        {privacyItems.map((item) => (
          <label key={item.key} className="privacy-toggle-row">
            <div className="privacy-toggle-text">
              <strong>{item.label}</strong>
              <p>{item.description}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={auth.privacy![item.key] ? 'true' : 'false'}
              className={`toggle-switch ${auth.privacy![item.key] ? 'on' : ''}`}
              disabled={saving}
              onClick={() => toggle(item.key)}
            >
              <span className="toggle-knob" />
            </button>
          </label>
        ))}
      </div>
    </section>
  );
}

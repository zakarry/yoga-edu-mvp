import { supabase } from './supabase';

export const CURRENT_TERMS_VERSION = '1.0';
export const CURRENT_PRIVACY_VERSION = '1.0';

export interface ConsentRecord {
  id: string;
  user_id: string;
  terms_version: string;
  privacy_version: string;
  terms_accepted_at: string;
  privacy_accepted_at: string;
  created_at: string;
}

export async function hasCurrentConsent(userId: string): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase
    .from('user_consents')
    .select('id')
    .eq('user_id', userId)
    .eq('terms_version', CURRENT_TERMS_VERSION)
    .eq('privacy_version', CURRENT_PRIVACY_VERSION)
    .maybeSingle();
  if (error) {
    console.error('[consentService] SELECT failed:', {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
      userId,
    });
    return false;
  }
  return data !== null;
}

export async function recordConsent(userId: string): Promise<boolean> {
  if (!supabase) return false;

  // Check if consent already exists (e.g. recorded during signup).
  // If so, no need to INSERT again — avoids UNIQUE constraint violation.
  const already = await hasCurrentConsent(userId);
  if (already) return true;

  const { error } = await supabase
    .from('user_consents')
    .insert({
      user_id: userId,
      terms_version: CURRENT_TERMS_VERSION,
      privacy_version: CURRENT_PRIVACY_VERSION,
    });
  if (error) {
    // 23505 = unique_violation — another concurrent INSERT won the race.
    // Treat as success since the consent record exists.
    if (error.code === '23505') return true;
    console.error('[consentService] INSERT failed:', {
      code: error.code,
      message: error.message,
      details: error.details,
      hint: error.hint,
      userId,
    });
    return false;
  }
  return true;
}

// ---- Purpose-by-purpose consent log (consent_events) ----
// Each grant or withdrawal is appended with its time, items and the privacy-policy version.

export type ConsentPurpose = 'store_diagnosis' | 'store_practice' | 'ai_personalization' | 'health_data' | 'teacher_sharing' | 'analytics' | 'model_training';
export type ConsentSource = 'diagnosis_prompt' | 'privacy_settings' | 'signup';

export async function recordConsentEvent(userId: string, purpose: ConsentPurpose, granted: boolean, items: string[], source: ConsentSource): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.from('consent_events').insert({
    user_id: userId, purpose, granted, items, policy_version: CURRENT_PRIVACY_VERSION, source,
  });
  if (error) console.error('[consentService] consent_events insert failed:', error.code, error.message);
  return !error;
}

/** True when the member has already answered (yes or no) for this purpose, so we do not ask again. */
export async function hasConsentDecision(userId: string, purpose: ConsentPurpose): Promise<boolean> {
  if (!supabase) return true;
  const { data, error } = await supabase.from('consent_events').select('id').eq('user_id', userId).eq('purpose', purpose).limit(1);
  if (error) return true; // fail closed: never nag when the log cannot be read
  return (data ?? []).length > 0;
}

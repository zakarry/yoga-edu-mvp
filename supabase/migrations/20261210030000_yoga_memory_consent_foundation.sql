-- Yoga Memory / myYOGAカルテ foundation (2026-12-10, owner-approved design).
-- Additive only: no existing row is changed or deleted, and every existing member keeps their current settings.

-- ⑧ Consent log: when, for which purpose and items, under which policy version. Append-only for members.
create table if not exists public.consent_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  purpose text not null check (purpose in (
    'store_diagnosis',      -- 診断結果をアカウントに保存
    'store_practice',       -- 実践記録をアカウントに保存
    'ai_personalization',   -- AI先生による個別指導への利用
    'health_data',          -- 健康情報（体の状態など）の保存
    'teacher_sharing',      -- リアルの先生との共有
    'analytics',            -- 統計・サービス改善への利用
    'model_training'        -- AIモデルの学習への利用
  )),
  granted boolean not null,
  items text[] not null default '{}',
  policy_version text not null,
  source text not null check (source in ('diagnosis_prompt', 'privacy_settings', 'signup')),
  created_at timestamptz not null default now()
);
create index if not exists consent_events_user_purpose_idx on public.consent_events (user_id, purpose, created_at desc);
alter table public.consent_events enable row level security;
drop policy if exists select_own_consent_events on public.consent_events;
create policy select_own_consent_events on public.consent_events for select to authenticated using (auth.uid() = user_id);
drop policy if exists insert_own_consent_events on public.consent_events;
create policy insert_own_consent_events on public.consent_events for insert to authenticated with check (auth.uid() = user_id);
-- No update/delete policy: the log is not rewritten. Rows go away only with the account (on delete cascade).

-- ④ Purposes kept apart. Existing columns already cover storage (save_diagnosis / save_practice_history),
-- AI先生 personalization (allow_ai_memory), health data (allow_sensitive_data_storage) and teacher sharing.
-- New purposes start OFF for everyone, existing members included (⑤).
alter table public.privacy_settings add column if not exists allow_analytics boolean not null default false;
alter table public.privacy_settings add column if not exists allow_model_training boolean not null default false;

-- ③ Mark records that hold health information. NULL = saved before this column existed (unknown).
alter table public.diagnoses add column if not exists contains_health_data boolean;

-- ② One timeline over every kind of record. Each source table keeps its own detail; new kinds
-- (breath measurement, AI先生 programs, growth records) are added here with UNION ALL.
-- security_invoker: the caller's row-level security on each source table applies.
create or replace view public.my_yoga_memory with (security_invoker = true) as
  select user_id, 'diagnosis'::text as kind, id as source_id, created_at as occurred_at,
         coalesce(result_type, '') as title, contains_health_data
    from public.diagnoses
  union all
  select user_id, 'practice'::text, id, created_at, coalesce(practice_name, ''), null::boolean
    from public.practice_logs
  union all
  select user_id, 'ai_teacher_memory'::text, id, created_at, coalesce(label, ''), null::boolean
    from public.ai_teacher_memory;
grant select on public.my_yoga_memory to authenticated;
revoke all on public.my_yoga_memory from anon;

-- 資格の共通のしくみの下書き（2026-12-26）。
-- まだ本番のDBには当てていない。承認のあとで supabase/migrations に移す。
-- 決まり：画面（anon・authenticated）からは、どの表も読めず、書けない。Edge Function（service_role）だけが使う。
-- 再入会した人の受験回数の引き継ぎは未決定（引き継ぐなら、残す記録と期間を退会前に示す）。
-- 名前・メール・健康の情報・決済のカード情報は置かない。

create table public.cert_policies (
  track text not null check (track in ('kentei', 'manager')),
  version text not null,
  status text not null default 'draft' check (status in ('draft', 'approved', 'closed')),
  minutes int not null check (minutes between 1 and 300),
  blueprint jsonb not null,
  pass_rate numeric not null check (pass_rate > 0 and pass_rate <= 1),
  safety_field text not null,
  safety_min int not null check (safety_min >= 0),
  critical_count int not null default 0 check (critical_count >= 0),
  needs_review boolean not null,
  valid_months int not null default 0 check (valid_months >= 0),
  retake_after_days int not null default 0 check (retake_after_days >= 0),
  approved_by uuid,
  approved_at timestamptz,
  primary key (track, version),
  check (status <> 'approved' or (approved_by is not null and approved_at is not null))
);
-- 受け付ける制度は、資格ごとに1つだけ。
create unique index cert_policies_one_open on public.cert_policies (track) where status = 'approved';

create table public.cert_questions (
  id uuid not null,
  version int not null check (version > 0),
  track text not null check (track in ('kentei', 'manager')),
  field text not null,
  body text not null,
  choices text[] not null check (cardinality(choices) between 2 and 6),
  answer int not null,
  critical boolean not null default false,
  evidence text[] not null default '{}',
  approved_by uuid,
  approved_at timestamptz,
  primary key (id, version),
  check (answer >= 0 and answer < cardinality(choices)),
  -- 根拠の資料が無い問題は、承認できない。
  check (approved_at is null or (approved_by is not null and cardinality(evidence) > 0))
);

-- 受験権。申込・決済・本人確認が済んだときに、サーバーだけが書く。決済の中身は持たず、取引番号だけを残す。
create table public.cert_entitlements (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references auth.users (id) on delete cascade,
  track text not null check (track in ('kentei', 'manager')),
  max_attempts int not null check (max_attempts between 1 and 20),
  expires_at timestamptz not null,
  payment_ref text unique,
  identity_checked_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.cert_attempts (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references auth.users (id) on delete cascade,
  track text not null,
  policy_version text not null,
  entitlement_id uuid not null references public.cert_entitlements (id),
  revision int not null default 1 check (revision > 0),
  started_at timestamptz not null default now(),
  ends_at timestamptz not null,
  submitted_at timestamptz,
  items jsonb not null,
  result jsonb,
  foreign key (track, policy_version) references public.cert_policies (track, version),
  check (ends_at > started_at),
  check ((submitted_at is null) = (result is null))
);
-- 同じ人が、同じ資格の受験を同時に2つ開かない（二重に押したとき、通信が重なったとき）。
create unique index cert_attempts_one_open on public.cert_attempts (candidate_id, track) where submitted_at is null;

create table public.cert_reviews (
  attempt_id uuid primary key references public.cert_attempts (id) on delete cascade,
  decision text not null check (decision in ('approved', 'rejected')),
  reviewer_id uuid not null,
  -- 共通の基準のどれに、どう当てはまったか。重大な安全上の誤りがあれば不合格にする。
  criteria jsonb not null,
  safety_failure boolean not null default false,
  reviewed_at timestamptz not null default now(),
  check (not (decision = 'approved' and safety_failure))
);

create table public.cert_credentials (
  number text primary key check (number ~ '^(BK|BM)-[2-9A-HJ-NP-Z]{5}-[2-9A-HJ-NP-Z]{5}$'),
  -- 退会すると人とのつながりが消え、番号・資格・発行日・期限・取り消しだけが残る。
  -- 退会で資格を失効させるか、いつまで残すかは未決定。
  attempt_id uuid unique references public.cert_attempts (id) on delete set null,
  candidate_id uuid references auth.users (id) on delete set null,
  track text not null,
  issued_at timestamptz not null default now(),
  expires_at timestamptz,
  revoked_at timestamptz
);

-- 使った問題と制度は書き換えない。直すときは新しい版を足す（前の受験の採点が変わるのを防ぐ）。
create function public.cert_keep_approved() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.approved_at is not null and (to_jsonb(new) - 'status') is distinct from (to_jsonb(old) - 'status') then
    raise exception '承認済みの記録は書き換えられません。新しい版を足してください。';
  end if;
  return new;
end; $$;
create trigger cert_questions_keep before update on public.cert_questions for each row execute function public.cert_keep_approved();
create trigger cert_policies_keep before update on public.cert_policies for each row execute function public.cert_keep_approved();

do $$
declare t text;
begin
  foreach t in array array['cert_policies', 'cert_questions', 'cert_entitlements', 'cert_attempts', 'cert_reviews', 'cert_credentials'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to service_role', t);
  end loop;
end; $$;
revoke all on function public.cert_keep_approved() from public, anon, authenticated;

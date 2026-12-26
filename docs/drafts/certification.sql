-- 資格の共通のしくみの下書き（2026-12-26）。
-- まだ本番のDBには当てていない。承認のあとで supabase/migrations に移す。
-- 決まり：画面（anon・authenticated）からは、どの表も読めず、書けない。Edge Function（service_role）だけが使う。
-- 受け直せる回数は受験権（購入）ごとに数える。退会して入り直しても、新しく買わない限り回数は戻らない。
-- 名前・メール・健康の情報・決済のカード情報は置かない。

-- 資格の設定。種類を足すときは1行足す。認定主体と試験の実施主体は、資格ごとに持つ。
create table public.cert_qualifications (
  track text primary key check (track ~ '^[a-z][a-z0-9_]{1,30}$'),
  name text not null,
  prefix text not null unique check (prefix ~ '^[A-Z]{2,4}$'),
  certifier text not null,
  examiner text not null,
  requires text[] not null default '{}',
  study jsonb not null default '{}'
);

create table public.cert_policies (
  track text not null references public.cert_qualifications (track),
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
  retake_after_hours int not null default 24 check (retake_after_hours >= 0),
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
  track text not null references public.cert_qualifications (track),
  field text not null,
  body text not null,
  choices text[] not null check (cardinality(choices) between 2 and 6),
  answer int not null,
  critical text check (critical in ('stop', 'emergency', 'hold', 'scope', 'refer')),
  -- 互いに答えのヒントになる問題の組。1回の試験には、同じ組から1問だけ出す。
  group_name text,
  -- 誤りが見つかった時刻。以後、この版を受けた人は全員正解として数える。
  freed_at timestamptz,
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
  track text not null references public.cert_qualifications (track),
  max_attempts int not null check (max_attempts between 1 and 20),
  expires_at timestamptz not null,
  -- 1つの注文から受験権は1つだけ。
  order_id uuid unique,
  revoked_at timestamptz,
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
  voided jsonb,
  history jsonb not null default '[]',
  foreign key (track, policy_version) references public.cert_policies (track, version),
  check (ends_at > started_at),
  check ((submitted_at is null) = (result is null and voided is null))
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
  number text primary key check (number ~ '^[A-Z]{2,4}-[2-9A-HJ-NP-Z]{5}-[2-9A-HJ-NP-Z]{5}$'),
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
  if old.approved_at is not null and (to_jsonb(new) - 'status' - 'freed_at') is distinct from (to_jsonb(old) - 'status' - 'freed_at') then
    raise exception '承認済みの記録は書き換えられません。新しい版を足してください。';
  end if;
  return new;
end; $$;
create trigger cert_questions_keep before update on public.cert_questions for each row execute function public.cert_keep_approved();
create trigger cert_policies_keep before update on public.cert_policies for each row execute function public.cert_keep_approved();

do $$
declare t text;
begin
  foreach t in array array['cert_qualifications', 'cert_policies', 'cert_questions', 'cert_entitlements', 'cert_attempts', 'cert_reviews', 'cert_credentials'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to service_role', t);
  end loop;
end; $$;
revoke all on function public.cert_keep_approved() from public, anon, authenticated;

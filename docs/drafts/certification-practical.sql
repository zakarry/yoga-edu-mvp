-- 実技の審査と、活動の認定の下書き（2026-12-26）。certification-orders.sql のあとに当てる。本番のDBには当てていない。
-- 決まり：画面（anon・authenticated）からは、どの表も読めず、書けない。動画は非公開の置き場に置き、ここには場所だけを持つ。
-- 「状態」の列は作らない。状態は記録から毎回計算する（practical.ts の standing）。退会・再入会で食い違わないようにするため。

create table public.cert_reviewers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  tracks text[] not null,
  approved_by uuid not null,
  approved_at timestamptz not null default now(),
  ended_at timestamptz
);
-- 自分が教えた人・家族など、採点してはいけない組み合わせ。
create table public.cert_reviewer_conflicts (
  reviewer_id uuid not null references auth.users (id) on delete cascade,
  candidate_id uuid not null references auth.users (id) on delete cascade,
  primary key (reviewer_id, candidate_id)
);

create table public.cert_submissions (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references auth.users (id) on delete cascade,
  track text not null references public.cert_qualifications (track),
  number int not null check (number > 0),
  phrase text not null,
  phrase_until timestamptz not null,
  video_path text,
  -- 同じ動画の使い回しを断る。動画を消したあとも、照合用の値は残す。
  video_sha256 text unique check (video_sha256 ~ '^[0-9a-f]{64}$'),
  video_seconds int check (video_seconds > 0),
  consent_at timestamptz,
  submitted_at timestamptz,
  decision jsonb,
  delete_video_after timestamptz,
  video_deleted_at timestamptz,
  unique (candidate_id, track, number, phrase),
  -- 同意の無い動画は受け取らない。
  check ((submitted_at is null) or (consent_at is not null and video_sha256 is not null))
);
create unique index cert_submissions_one_in_review on public.cert_submissions (candidate_id, track) where submitted_at is not null and decision is null;

create table public.cert_sheets (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.cert_submissions (id) on delete cascade,
  reviewer_id uuid not null,
  kind text not null check (kind in ('first', 'appeal')),
  rubric_version text not null,
  scores jsonb not null,
  phrase_said boolean not null,
  safety_errors text[] not null default '{}',
  improve text[] not null default '{}',
  history jsonb not null default '[]',
  created_at timestamptz not null default now(),
  unique (submission_id, kind),
  -- 異議の確認は、最初と違う審査員が行う。
  unique (submission_id, reviewer_id)
);
create table public.cert_appeals (
  submission_id uuid primary key references public.cert_submissions (id) on delete cascade,
  reason text not null,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
-- 動画を開いた記録。だれが、いつ、どの動画を見たか。
create table public.cert_video_views (
  id bigint generated always as identity primary key,
  submission_id uuid not null references public.cert_submissions (id) on delete cascade,
  viewer_id uuid not null,
  viewed_at timestamptz not null default now()
);

-- 活動の認定。更新のたびに until を延ばす。正会員をやめても消さず、戻ったときに期限まで再開できる（YOGA AIの登録ごと削除したときは消える）。
create table public.cert_recognitions (
  candidate_id uuid not null references auth.users (id) on delete cascade,
  track text not null references public.cert_qualifications (track),
  started_at timestamptz not null,
  until timestamptz not null,
  revoked_at timestamptz,
  revoked_reason text,
  primary key (candidate_id, track),
  check (until > started_at),
  check (revoked_at is null or length(trim(revoked_reason)) > 0)
);
create table public.cert_education (
  id uuid primary key default gen_random_uuid(),
  candidate_id uuid not null references auth.users (id) on delete cascade,
  track text not null references public.cert_qualifications (track),
  title text not null,
  completed_at timestamptz not null
);

do $$
declare t text;
begin
  foreach t in array array['cert_reviewers', 'cert_reviewer_conflicts', 'cert_submissions', 'cert_sheets', 'cert_appeals', 'cert_video_views', 'cert_recognitions', 'cert_education'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to service_role', t);
  end loop;
end; $$;

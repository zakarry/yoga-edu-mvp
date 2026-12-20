-- 2026-12-20: 退会の受け皿を作る。
--
-- 方針（オーナーの判断）
--   退会したら人は消す。再入会しても最初から。
--   ただしデータは、誰のものか分からない形にして残す（分析のため）。
--   検定の合格・認定だけは、団体が出した記録なので実名で残す。
--
-- auth.users を消すと、診断・実践記録・AI先生の記憶・同意・検定まで
-- 連鎖で消える（CASCADE）。消す前に、残すものをこの受け皿へ移す。
--
-- この移行では、まだ誰も消せない。受け皿だけを作る。

-- 1) 退会の記録。個人は特定できない形で残す（氏名もメールも入れない）。
create table if not exists public.account_deletions (
  id uuid primary key default gen_random_uuid(),
  deleted_user_id uuid not null,
  deleted_at timestamptz not null default now(),
  deleted_by uuid,                       -- 実行した管理者。本人からの退会なら deleted_user_id と同じ
  source text not null check (source in ('admin', 'self')),
  membership_tier text,                  -- 退会時点の区分。無料か有料かの集計用
  reason text,                           -- 任意。運営のメモ
  listings_removed integer not null default 0
);
comment on table public.account_deletions is '退会の記録。氏名・メールは入れない（入れると「消した」ことにならない）。';

alter table public.account_deletions enable row level security;
create policy "admin reads deletions" on public.account_deletions
  for select to authenticated using (is_listing_admin());
-- 書き込みはサーバー側（Edge Function）だけ。ポリシーを作らないので、
-- ログイン中の利用者からは一切書けない。

-- 2) 匿名で残すデータ。
--    anon_key は退会のたびに新しく作る乱数。これがあると「同じ人の記録」を
--    まとめて見られるが、誰なのかを引く手がかりはどこにも残さない（対応表を作らない）。
create table if not exists public.diagnoses_anon (
  id uuid primary key default gen_random_uuid(),
  anon_key uuid not null,
  diagnosis_type text,
  schema_version text,
  result_type text,
  safety_state text,
  -- 自由記述と体調の記録は持ってこない。氏名や病歴が混じりうるため。
  answers_json jsonb,                    -- contains_health_data = false のものだけ
  created_at timestamptz
);

create table if not exists public.practice_logs_anon (
  id uuid primary key default gen_random_uuid(),
  anon_key uuid not null,
  practice_type text,
  practice_name text,
  duration_min integer,
  mood_before text,
  mood_after text,
  fit text,
  ai_teacher_used boolean,
  created_at timestamptz
  -- note（自由記述）は持ってこない。
);

create index if not exists diagnoses_anon_key_idx on public.diagnoses_anon (anon_key);
create index if not exists practice_logs_anon_key_idx on public.practice_logs_anon (anon_key);

alter table public.diagnoses_anon enable row level security;
alter table public.practice_logs_anon enable row level security;
create policy "admin reads anon diagnoses" on public.diagnoses_anon
  for select to authenticated using (is_listing_admin());
create policy "admin reads anon practice logs" on public.practice_logs_anon
  for select to authenticated using (is_listing_admin());

-- 3) 検定は実名で残す。
--    いまは auth.users が消えると一緒に消える（CASCADE）。残せるように付け替え、
--    誰に出したかが分かるよう、氏名とメールの写しを持たせる。
alter table public.pro_yoga_certifications
  add column if not exists holder_name text,
  add column if not exists holder_email text,
  add column if not exists holder_withdrew_at timestamptz;

alter table public.pro_yoga_certifications alter column user_id drop not null;

alter table public.pro_yoga_certifications
  drop constraint if exists pro_yoga_certifications_user_id_fkey;
alter table public.pro_yoga_certifications
  add constraint pro_yoga_certifications_user_id_fkey
  foreign key (user_id) references auth.users(id) on delete set null;

comment on column public.pro_yoga_certifications.holder_name is
  '退会後も誰に出した記録か分かるようにするための写し。退会処理のときに入れる。';

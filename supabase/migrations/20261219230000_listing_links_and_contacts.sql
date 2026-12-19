-- 2026-12-19: 掲載の「連絡先」と「Webサイト」「SNS」について。
--
-- スクール登録フォームは所在地・代表者名・連絡先・Webサイト・SNSを入力させていたが、
-- School 型にも submitListing にも無く、どれも保存されていなかった。
-- 先生登録にはURL欄もSNS欄も無い。
--
-- 公開するもの（掲載の行に置く）：Webサイト・SNS・予約/問い合わせページ・所在地。
-- 公開しないもの（別表に置く）：メール・電話・代表者名。
--
-- 別表にする理由：RLSは行単位で、列単位ではない。公開掲載は
-- 「published ... are publicly readable」で誰でも読めるので、
-- 同じ行にメールや電話を置くと、画面に出さなくても取り出せてしまう。

alter table public.teachers
  add column if not exists website_url text,
  add column if not exists sns_url text,
  add column if not exists booking_url text;

alter table public.schools
  add column if not exists sns_url text,
  add column if not exists booking_url text,
  add column if not exists address text;

-- 本人と運営だけが読む連絡先。公開ポリシーは置かない。
create table if not exists public.listing_contacts (
  id uuid primary key default gen_random_uuid(),
  listing_type text not null check (listing_type in ('teacher', 'school', 'event', 'club')),
  listing_id uuid not null,
  profile_id uuid not null,
  contact_email text not null,
  contact_phone text,
  representative_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (listing_type, listing_id)
);

alter table public.listing_contacts enable row level security;

drop policy if exists "owner inserts own contact" on public.listing_contacts;
create policy "owner inserts own contact" on public.listing_contacts
  for insert to authenticated with check (profile_id = auth.uid());

drop policy if exists "owner reads own contact" on public.listing_contacts;
create policy "owner reads own contact" on public.listing_contacts
  for select to authenticated using (profile_id = auth.uid());

drop policy if exists "owner updates own contact" on public.listing_contacts;
create policy "owner updates own contact" on public.listing_contacts
  for update to authenticated using (profile_id = auth.uid()) with check (profile_id = auth.uid());

drop policy if exists "admin reads all contacts" on public.listing_contacts;
create policy "admin reads all contacts" on public.listing_contacts
  for select to authenticated using (is_listing_admin());

create index if not exists listing_contacts_profile_idx on public.listing_contacts (profile_id);

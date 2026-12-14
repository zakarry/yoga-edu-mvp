-- 先生・スクール・イベント・クラブの登録を保存できるようにする。
-- 方針：ログインした人だけが登録でき、保存した時点では一覧に出ない（未公開）。
--       公開と「確認済み」の切り替えは管理者だけが行う。

-- 1. 登録した人の欄。teachers にはすでにある。
alter table public.schools add column if not exists profile_id uuid references auth.users(id) on delete set null;
alter table public.events  add column if not exists profile_id uuid references auth.users(id) on delete set null;
alter table public.clubs   add column if not exists profile_id uuid references auth.users(id) on delete set null;

create index if not exists schools_profile_id_idx on public.schools(profile_id);
create index if not exists events_profile_id_idx  on public.events(profile_id);
create index if not exists clubs_profile_id_idx   on public.clubs(profile_id);
create index if not exists teachers_profile_id_idx on public.teachers(profile_id);

-- 2. これから登録されるものは未公開から始める。既存の10件ずつはそのまま公開のまま。
alter table public.teachers alter column is_published set default false;
alter table public.schools  alter column is_published set default false;
alter table public.events   alter column is_published set default false;
alter table public.clubs    alter column is_published set default false;

-- 3. 管理者かどうかを一か所で判定する。
create or replace function public.is_listing_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select p.is_admin or p.is_super_admin from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

revoke all on function public.is_listing_admin() from public;
grant execute on function public.is_listing_admin() to authenticated;

-- 4. 本人が自分で公開・確認済みにできないようにする。
--    登録時は必ず未公開・未確認。更新時は管理者以外が触ってもその2つは元の値に戻す。
create or replace function public.guard_listing_moderation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_listing_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.is_published := false;
    new.verified := false;
  elsif tg_op = 'UPDATE' then
    new.is_published := old.is_published;
    new.verified := old.verified;
    new.profile_id := old.profile_id;
  end if;
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['teachers', 'schools', 'events', 'clubs'] loop
    execute format('drop trigger if exists guard_listing_moderation on public.%I', t);
    execute format(
      'create trigger guard_listing_moderation before insert or update on public.%I
         for each row execute function public.guard_listing_moderation()', t);
  end loop;
end $$;

-- 5. 読み書きの許可。公開済みを誰でも読めるルールは、すでにあるものをそのまま残す。
do $$
declare t text;
begin
  foreach t in array array['teachers', 'schools', 'events', 'clubs'] loop
    execute format('drop policy if exists "owner reads own listing" on public.%I', t);
    execute format('drop policy if exists "admin reads all listings" on public.%I', t);
    execute format('drop policy if exists "owner inserts own listing" on public.%I', t);
    execute format('drop policy if exists "owner updates own listing" on public.%I', t);
    execute format('drop policy if exists "admin updates all listings" on public.%I', t);

    -- 本人は、公開前でも自分の登録を見られる
    execute format(
      'create policy "owner reads own listing" on public.%I for select to authenticated
         using (profile_id = auth.uid())', t);
    -- 管理者は、公開前のものも含めて全部見られる
    execute format(
      'create policy "admin reads all listings" on public.%I for select to authenticated
         using (public.is_listing_admin())', t);
    -- 登録は、自分のものとしてだけ
    execute format(
      'create policy "owner inserts own listing" on public.%I for insert to authenticated
         with check (profile_id = auth.uid())', t);
    -- 本人は自分の登録を直せる（公開・確認済みは4のトリガーが戻す）
    execute format(
      'create policy "owner updates own listing" on public.%I for update to authenticated
         using (profile_id = auth.uid()) with check (profile_id = auth.uid())', t);
    -- 管理者は全部直せる（公開の切り替えを含む）
    execute format(
      'create policy "admin updates all listings" on public.%I for update to authenticated
         using (public.is_listing_admin()) with check (public.is_listing_admin())', t);
  end loop;
end $$;

-- 6. 表そのものの権限。許可（RLS）だけでは足りず、これが無いと INSERT が拒否される。
--    どの行を触れるかは 4・5 が決める。未ログイン（anon）は読み取りのみのまま。削除は誰にも与えない。
grant insert, update on public.teachers to authenticated;
grant insert, update on public.schools  to authenticated;
grant insert, update on public.events   to authenticated;
grant insert, update on public.clubs    to authenticated;

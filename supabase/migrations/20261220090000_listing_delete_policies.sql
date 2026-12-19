-- 2026-12-20: 掲載の削除を、本人と管理者ができるようにする。
--
-- これまで teachers / schools / events / clubs / listing_contacts のどれにも
-- 削除のポリシーが無く、本人も管理者も消せなかった。本人から「消してほしい」と
-- 言われたときに応えられない状態だった。
--
-- 画面（管理者の削除ボタン、本人の編集画面）はこのあと別に作る。ここでは権限だけ。
-- 公開を下げるだけなら is_published を false に戻せばよく、削除は使わない。

-- 本人と管理者の削除を許す。anon には与えない。
create policy "owner deletes own listing" on public.teachers
  for delete to authenticated using (profile_id = auth.uid());
create policy "admin deletes all listings" on public.teachers
  for delete to authenticated using (is_listing_admin());

create policy "owner deletes own listing" on public.schools
  for delete to authenticated using (profile_id = auth.uid());
create policy "admin deletes all listings" on public.schools
  for delete to authenticated using (is_listing_admin());

create policy "owner deletes own listing" on public.events
  for delete to authenticated using (profile_id = auth.uid());
create policy "admin deletes all listings" on public.events
  for delete to authenticated using (is_listing_admin());

create policy "owner deletes own listing" on public.clubs
  for delete to authenticated using (profile_id = auth.uid());
create policy "admin deletes all listings" on public.clubs
  for delete to authenticated using (is_listing_admin());

create policy "owner deletes own contact" on public.listing_contacts
  for delete to authenticated using (profile_id = auth.uid());
create policy "admin deletes all contacts" on public.listing_contacts
  for delete to authenticated using (is_listing_admin());

-- 掲載を消したら、その連絡先（メール・電話・氏名）も一緒に消す。
-- listing_contacts は掲載の行を外部キーで指していないので、消し忘れると
-- 個人情報だけが残る。画面側の実装に頼らず、DBで必ず消す。
create or replace function public.delete_listing_contact_on_listing_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.listing_contacts
   where listing_type = tg_argv[0]
     and listing_id = old.id;
  return old;
end;
$$;

create trigger teachers_delete_contact
  after delete on public.teachers
  for each row execute function public.delete_listing_contact_on_listing_delete('teacher');

create trigger schools_delete_contact
  after delete on public.schools
  for each row execute function public.delete_listing_contact_on_listing_delete('school');

create trigger events_delete_contact
  after delete on public.events
  for each row execute function public.delete_listing_contact_on_listing_delete('event');

create trigger clubs_delete_contact
  after delete on public.clubs
  for each row execute function public.delete_listing_contact_on_listing_delete('club');

-- 本人による変更について。
-- 変更の権限は4種類とも既にある（owner updates own listing）。ただし列の制限が
-- 無いため、本人が is_published を自分で true にでき、確認を通さず公開できてしまう。
-- 「内容を確かめてから公開する」という運用が効かないので、ここで閉じる。
-- 管理者（is_listing_admin）はこれまでどおり切り替えられる。
create or replace function public.keep_is_published_for_admin_only()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- auth.uid() が無いのはサーバー側（service role）からの操作で、RLSの対象外。
  -- ここで止めると管理用の処理まで効かなくなるので、ログイン中の利用者だけを見る。
  if new.is_published is distinct from old.is_published
     and auth.uid() is not null
     and not is_listing_admin() then
    new.is_published := old.is_published;
  end if;
  return new;
end;
$$;

create trigger teachers_keep_is_published
  before update on public.teachers
  for each row execute function public.keep_is_published_for_admin_only();

create trigger schools_keep_is_published
  before update on public.schools
  for each row execute function public.keep_is_published_for_admin_only();

create trigger events_keep_is_published
  before update on public.events
  for each row execute function public.keep_is_published_for_admin_only();

create trigger clubs_keep_is_published
  before update on public.clubs
  for each row execute function public.keep_is_published_for_admin_only();

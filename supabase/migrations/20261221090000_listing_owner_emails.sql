-- 2026-12-21: 掲載の持ち主のログイン用メールを、運営だけが読めるようにする。
--
-- 連盟の正会員かどうかは STORES とメルマガ応援団で、どちらもメールで引く。
-- 管理画面に出ているのは掲載フォームに入力された連絡先メールで、ログイン用の
-- メールとは別のことがある。片方しか見えないと、会員なのに印を付け損ねる。
--
-- auth.users は画面から直接読めないので、運営だけに絞った関数で渡す。
-- 守り方は listing_contacts と同じ is_listing_admin()。
--
-- LINE で入った会員には本物のメールが無く、line-<識別子>@lineauth.local という
-- 実在しない値が入っている。名簿と突き合わせる役に立たず、本物と見分けが
-- つかないと誤って外すので、null にして返す。
create or replace function public.listing_owner_emails(p_profile_ids uuid[])
returns table (profile_id uuid, email text)
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if not public.is_listing_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  return query
  select u.id,
         case when u.email like '%@lineauth.local' then null else u.email::text end
  from auth.users u
  where u.id = any(p_profile_ids);
end;
$function$;

revoke all on function public.listing_owner_emails(uuid[]) from public, anon;
grant execute on function public.listing_owner_emails(uuid[]) to authenticated;

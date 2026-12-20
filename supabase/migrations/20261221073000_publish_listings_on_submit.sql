-- 2026-12-21: 掲載を登録と同時に公開する。
--
-- これまでは登録すると is_published = false で止まり、管理者が公開するまで一覧に
-- 出なかった。だが、この承認は資格を確かめていない（資格は自己申告と決めた）。
-- 人が見て止めていたのはゴミと悪用だけで、そのためにまっとうな先生を待たせていた。
-- 管理者は1人なので、人数が増えれば破綻する。
--
-- 代わりに verified（連盟確認済み）を印として使う。公開は誰でもすぐ、印は連盟が
-- 確かめたものだけ。承認を「門」から「印」に変える。
--
-- UPDATE 側の守りは変えない。管理者が公開を下げた掲載を、本人が上げ直すことは
-- できないままにする。verified と profile_id も本人からは触れない。
create or replace function public.guard_listing_moderation()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if public.is_listing_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    -- 登録と同時に公開する。印は連盟が後から付ける。
    new.is_published := true;
    new.verified := false;
  elsif tg_op = 'UPDATE' then
    new.is_published := old.is_published;
    new.verified := old.verified;
    new.profile_id := old.profile_id;
  end if;
  return new;
end;
$function$;

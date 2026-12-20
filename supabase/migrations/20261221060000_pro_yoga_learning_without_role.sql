-- 2026-12-21: プロYoga検定の「学習を始める」が role で閉じていた。
--
-- profiles.role は登録のときの値のまま誰も更新しないので、掲載を登録して先生として
-- 活動していても 'student' のことがある。そのため学習の開始が記録されず、検定の
-- 進み方がずっと「未開始」のままになっていた。
--
-- 検定ページ自身が「ヨガ指導者や指導者を目指す方のための学び・検定です」と書いている
-- ので、ログイン済みなら記録する。開始の記録は資格ではない。合格・認定は別の経路。
create or replace function public.start_pro_yoga_learning()
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_uid uuid := auth.uid();
  v_row public.pro_yoga_certifications;
begin
  if v_uid is null then
    return jsonb_build_object('error', 'not_authenticated');
  end if;

  select * into v_row
  from public.pro_yoga_certifications
  where user_id = v_uid
  for update;

  if not found then
    insert into public.pro_yoga_certifications (user_id, status, started_at)
    values (v_uid, 'learning', now())
    returning * into v_row;
  else
    if v_row.status = 'not_started' then
      update public.pro_yoga_certifications
      set status = 'learning', started_at = coalesce(started_at, now())
      where user_id = v_uid
      returning * into v_row;
    end if;
  end if;

  return jsonb_build_object('data', to_jsonb(v_row));
end;
$function$;

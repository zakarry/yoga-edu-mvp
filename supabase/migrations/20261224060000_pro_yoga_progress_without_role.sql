-- 2026-12-24: プロYoga検定の「進捗の記録」も role で閉じていた。
--
-- 12/21に start_pro_yoga_learning() の role 判定は外したが、進捗を書く
-- update_pro_yoga_learning_progress() の判定が残っていた。そのため学習は始められても
-- ドリルを進めた分が一切記録されず、検定の進み方が 0% のままだった。
-- 本番の会員76人のうち74人が role='student' で、記録が作られたのは 'both' の1人だけ。
--
-- profiles.role は登録のときの値のまま誰も更新しないので、掲載を出して先生として
-- 活動していても 'student' のことがある。検定ページ自身が「ヨガ指導者や指導者を
-- 目指す方のための学び・検定です」と書いているので、ログイン済みなら記録する。
--
-- 外すのは role の判定だけ。ほかの守りはそのまま残す。
--   ・ログインしていない人は書けない（auth.uid() が null なら拒否）
--   ・進捗は 0〜100 の整数だけ
--   ・合格・認定（passed / certified）に進んだ記録は、進捗で上書きしない
--   ・applied（受験申込）はこの関数では設定できない
create or replace function public.update_pro_yoga_learning_progress(p_progress integer)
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

  if p_progress is null or p_progress < 0 or p_progress > 100 then
    return jsonb_build_object('error', 'invalid_progress');
  end if;

  select * into v_row
  from public.pro_yoga_certifications
  where user_id = v_uid
  for update;

  if not found then
    insert into public.pro_yoga_certifications (user_id, status, learning_progress, started_at)
    values (v_uid, 'learning', p_progress, now())
    returning * into v_row;
  else
    if v_row.status in ('passed', 'certified') then
      return jsonb_build_object('data', to_jsonb(v_row));
    end if;

    update public.pro_yoga_certifications
    set learning_progress = p_progress,
        status = case when v_row.status = 'not_started' then 'learning' else v_row.status end,
        started_at = coalesce(started_at, now())
    where user_id = v_uid
    returning * into v_row;
  end if;

  return jsonb_build_object('data', to_jsonb(v_row));
end;
$function$;

-- 念のため、実行できるのはログイン済みの人だけだと明示しておく。
-- （create or replace は権限を引き継ぐので、本番の状態は変わらない）
revoke execute on function public.update_pro_yoga_learning_progress(integer) from public;
revoke execute on function public.update_pro_yoga_learning_progress(integer) from anon;
grant execute on function public.update_pro_yoga_learning_progress(integer) to authenticated;

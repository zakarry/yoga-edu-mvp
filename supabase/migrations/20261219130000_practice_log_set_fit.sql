-- 2026-12-19: 呼吸ガイドのページ（ホームから入る経路）は、4ラウンド終わった時点で
-- 自動で記録していた。そのため「今日のはどうでしたか？」を聞く場所がなく、
-- fit が一件も入っていなかった。AI先生から入ったときだけ聞いていて、
-- 同じ実践なのに入口で記録の中身が変わっていた。
--
-- 先に自動保存してから質問を出す形にする（押さずに離れても記録は残る）。
-- 答えたときだけ、その一行の fit を後から書き込む。
--
-- practice_logs に UPDATE のポリシーは置かない。置くと本人が実践名も時間も
-- メモも書き換えられるようになる。fit だけを書ける関数を一つ用意する。
create or replace function public.set_practice_log_fit(p_log_id uuid, p_fit text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_fit is not null and p_fit not in ('just_right', 'too_hard', 'too_easy') then
    raise exception 'invalid fit value';
  end if;

  update public.practice_logs
     set fit = p_fit
   where id = p_log_id
     and user_id = auth.uid();
end;
$$;

revoke all on function public.set_practice_log_fit(uuid, text) from public;
grant execute on function public.set_practice_log_fit(uuid, text) to authenticated;
-- 既定で anon にも EXECUTE が付く。auth.uid() が null なので更新できる行は
-- 無いが、呼べる必要がないので外す。
revoke execute on function public.set_practice_log_fit(uuid, text) from anon;

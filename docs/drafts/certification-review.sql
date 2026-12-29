-- 必須問題の出し方と、問題の承認の記録（2026-12-27）。certification-trial.sql のあとに当てる。本番のDBには当てていない。

-- 必須問題に、毎回かならず1問入れる領域。空なら決めない。
alter table public.cert_policies add column critical_always text check (critical_always in ('stop', 'emergency', 'hold', 'scope', 'refer'));

-- 承認したときの中身を、そのまま残す。だれが・いつ・どの版の・どんな中身を承認したかを、あとから確かめられる。
alter table public.cert_question_reviews
  add column content_hash text not null check (content_hash ~ '^[0-9a-f]{64}$'),
  add column snapshot jsonb not null,
  add column approver_name text not null default '',          -- 本人が画面に入れた名前
  add column decided_at timestamptz not null default now(),   -- 本人がボタンを押した時刻（reviewed_at は、ここに記録した時刻）
  add column source text not null default 'screen' check (source in ('screen', 'file'));  -- 書き出した記録から戻したものは file

-- 記録は足すだけ。直す・消すは、管理者の鍵でもできない。
create function public.cert_reviews_append_only() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception '承認の記録は、書き換えも削除もできません。';
end; $$;
revoke all on function public.cert_reviews_append_only() from public, anon, authenticated;
create trigger cert_question_reviews_keep before update or delete on public.cert_question_reviews for each row execute function public.cert_reviews_append_only();
create trigger cert_question_reviews_no_truncate before truncate on public.cert_question_reviews for each statement execute function public.cert_reviews_append_only();

-- 販売者などの主体を、1回の操作で替える（2026-12-27）。certification-review.sql のあとに当てる。本番のDBには当てていない。

-- 主体の行は書き換えない。注文は行を指しているので、上書きすると過去の注文の販売者まで変わってしまう。
create function public.cert_parties_append_only() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception '主体の記録は、書き換えも削除もできません。cert_switch_parties で新しい行を足してください。';
end; $$;
create trigger cert_parties_keep before update or delete on public.cert_parties for each row execute function public.cert_parties_append_only();

-- 新しい主体の行を足し、全部の商品をまとめて付け替える。空の名前は受け付けない。
-- 認定の主体（certifier）を替えるときは、合格証の名前（cert_qualifications.certifier）を別に決める。発行済みの合格証の表示にもかかわるため、ここでは変えない。
create function public.cert_switch_parties(
  operator text, seller text, payment_contractor text, payee text, certifier text, examiner text, content_owner text, data_controller text
) returns uuid language plpgsql set search_path = '' as $$
declare new_id uuid;
begin
  if exists (select 1 from unnest(array[$1, $2, $3, $4, $5, $6, $7, $8]) as n where coalesce(btrim(n), '') = '') then
    raise exception '主体の名前が空です。';
  end if;
  insert into public.cert_parties (operator, seller, payment_contractor, payee, certifier, examiner, content_owner, data_controller, starts_at)
    values ($1, $2, $3, $4, $5, $6, $7, $8, now()) returning id into new_id;
  update public.cert_products set parties_id = new_id where true;
  return new_id;
end; $$;
revoke all on function public.cert_parties_append_only() from public, anon, authenticated;
revoke all on function public.cert_switch_parties(text, text, text, text, text, text, text, text) from public, anon, authenticated;

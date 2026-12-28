-- 決済会社の記録と注文の、毎日の照合（2026-12-29）。certification-desk.sql のあとに当てる。本番のDBには当てていない。
-- 見つけたことを残すだけ。注文・受験権・お金は動かさない。氏名・メール・カードの情報は置かない。

create table public.cert_reconcile_runs (
  id bigint generated always as identity primary key,
  account_id uuid not null references public.payment_accounts (id),
  ran_at timestamptz not null,
  from_at timestamptz not null,
  to_at timestamptz not null,
  ok boolean not null,                 -- false は、決済会社の記録を取れなかった回
  payments int not null, orders int not null,
  others int not null,                 -- この検定の印が無い入金の数（同じ口座の、ほかの商品）
  found int not null,
  by_id uuid                           -- 手で動かした管理者。毎日の自動なら空
);
create index cert_reconcile_runs_account on public.cert_reconcile_runs (account_id, id desc);
create trigger cert_reconcile_runs_keep before update or delete on public.cert_reconcile_runs for each row execute function public.cert_append_only();

create table public.cert_findings (
  account_id uuid not null references public.payment_accounts (id),
  kind text not null check (kind in ('payment_not_recorded', 'unknown_payment', 'wrong_account', 'amount_differs', 'second_payment', 'refund_not_recorded', 'refund_missing', 'refund_stuck', 'payment_missing', 'no_right', 'disputed')),
  ref text not null,                   -- 決済の番号。受験権が無いときは注文番号
  order_id uuid references public.cert_orders (id),
  detail jsonb not null,
  first_seen timestamptz not null,
  last_seen timestamptz not null,
  resolved_at timestamptz,             -- 次の照合で食い違いが消えたか、管理者が確認を終えた日時
  resolved_by uuid,
  primary key (account_id, kind, ref)
);
create index cert_findings_open on public.cert_findings (last_seen) where resolved_at is null;

-- 食い違いが残っている口座は、解約ずみにできない（不審請求への対応も含む）。
create function public.cert_accounts_open_findings() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.ended_at is not null and old.ended_at is null and exists (select 1 from public.cert_findings where account_id = new.id and resolved_at is null) then
    raise exception 'この口座には、確認の終わっていない食い違いがあります。決済会社のアカウントを、解約しないでください。';
  end if;
  return new;
end; $$;
create trigger cert_accounts_open_findings before update on public.payment_accounts for each row execute function public.cert_accounts_open_findings();

do $$
declare t text;
begin
  foreach t in array array['cert_reconcile_runs', 'cert_findings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
    execute format('grant select, insert on public.%I to service_role', t);
  end loop;
end; $$;
grant update on public.cert_findings to service_role;
revoke all on function public.cert_accounts_open_findings() from public, anon, authenticated;

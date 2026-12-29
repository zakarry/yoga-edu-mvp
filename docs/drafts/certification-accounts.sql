-- YOGA AI の顧客番号と、注文ごとの決済口座の記録（2026-12-28）。certification-free.sql のあとに当てる。本番のDBには当てていない。
-- 決まり：画面（anon・authenticated）からは、どの表も読めず、書けない。氏名・メール・カード・会員番号・健康情報・会話は置かない。秘密鍵も置かない。

-- ───────── 顧客 ─────────
-- 決済会社にも、連盟の会員制度にも、ログインの方法にもよらない番号。
-- ログイン（auth.users）の番号は、メールの変更やログイン方法の追加では変わらないので、そのまま1対1で結ぶ。
-- メールは置かない。メールが同じというだけで、別の登録とつなぐ処理も作らない。
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  -- 登録を消すと null になり、番号と注文だけが残る。再登録した人をもとの番号へ戻すかどうかは、制度が決まってから作る。
  user_id uuid unique references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create function public.customers_keep() returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.id, new.created_at) is distinct from (old.id, old.created_at) or (new.user_id is distinct from old.user_id and new.user_id is not null) then
    raise exception '顧客番号を、別の登録に付け替えることはできません。';
  end if;
  return new;
end; $$;
create trigger customers_keep before update on public.customers for each row execute function public.customers_keep();

-- ───────── 決済口座 ─────────
create table public.payment_accounts (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('stripe', 'stand_in')),
  mode text not null check (mode in ('test', 'live')),
  -- 決済会社が付けた口座の番号（Stripeなら acct_ で始まる）。秘密鍵ではない。
  ref text not null check (length(ref) between 3 and 80 and ref !~ '^(sk|rk|pk|whsec)_'),
  holder text not null check (btrim(holder) <> ''),  -- 決済会社と契約した法人
  label text not null check (btrim(label) <> ''),    -- 運営の画面での呼び名
  -- 秘密鍵を入れてある環境変数を見分ける印。空なら STRIPE_LIVE_KEY、'B' なら STRIPE_LIVE_KEY_B。鍵そのものは、ここにも注文にも入れない。
  key_slot text not null default '' check (key_slot ~ '^[A-Z0-9]{0,12}$'),
  opened_at timestamptz not null default now(),
  closed_at timestamptz,                             -- 新しい注文を受けない。前の注文の返金と知らせは、続けて扱う
  unique (provider, mode, ref),
  unique (provider, mode, key_slot),
  check (provider <> 'stripe' or ref ~ '^acct_[A-Za-z0-9]+$')
);
create function public.payment_accounts_keep() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' or (to_jsonb(new) - array['label', 'closed_at']) is distinct from (to_jsonb(old) - array['label', 'closed_at']) then
    raise exception '決済口座の記録は、書き換えも削除もできません。新しい行を足してください。';
  end if;
  return new;
end; $$;
create trigger payment_accounts_keep before update or delete on public.payment_accounts for each row execute function public.payment_accounts_keep();

-- 決済会社が付けた顧客の番号。口座ごとに別の番号を持てる。YOGA AI の顧客番号としては使わない。
create table public.payment_customers (
  account_id uuid not null references public.payment_accounts (id),
  ref text not null check (length(ref) between 3 and 80),
  customer_id uuid not null references public.customers (id),
  created_at timestamptz not null default now(),
  primary key (account_id, ref)
);
create index payment_customers_customer on public.payment_customers (customer_id);

-- ───────── 販売者と口座の組 ─────────
-- 販売者・受取人・認定者は、これまでどおり cert_parties の別々の欄。そこへ、新しい注文を受ける口座を足す。
alter table public.cert_parties add column account_id uuid references public.payment_accounts (id);
create function public.cert_parties_check_account() returns trigger language plpgsql set search_path = '' as $$
declare a public.payment_accounts;
begin
  if new.account_id is null then return new; end if;
  select * into a from public.payment_accounts where id = new.account_id;
  if a.closed_at is not null then raise exception '閉じた決済口座は選べません。'; end if;
  if a.holder is distinct from new.payment_contractor then raise exception '決済の契約者と、決済口座の名義が違います。口座も一緒に指定してください。'; end if;
  return new;
end; $$;
create trigger cert_parties_check_account before insert on public.cert_parties for each row execute function public.cert_parties_check_account();

-- 前と同じ操作で、口座（account_id）も替えられるようにする。
do $$
declare src text := pg_get_functiondef('public.cert_switch_parties(jsonb, text[])'::regprocedure);
begin
  if position('''seller_email''];' in src) = 0 then raise exception 'cert_switch_parties の形が、想定と違います。'; end if;
  execute replace(src, '''seller_email''];', '''seller_email'', ''account_id''];');
end; $$;

-- ───────── 注文 ─────────
-- candidate_id（ログインの番号）は受験のしくみが使うので残し、customer_id を、登録を消しても切れないつながりとして足す。
alter table public.cert_orders
  add column customer_id uuid not null references public.customers (id),
  add column account_id uuid not null references public.payment_accounts (id),
  add column currency text not null default 'jpy' check (currency ~ '^[a-z]{3}$'),
  add column closed_at timestamptz,     -- 支払いの失敗、または期限切れの日時
  add column canceled_at timestamptz,   -- 本人が取り消した日時
  add column refunded_at timestamptz,   -- 全額の返金が済んだ日時
  alter column provider drop default,
  drop constraint cert_orders_provider_ref_key;
create unique index cert_orders_payment on public.cert_orders (account_id, provider_ref);
create index cert_orders_customer on public.cert_orders (customer_id);

create function public.cert_orders_bind() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.candidate_id is not null and not exists (select 1 from public.customers where id = new.customer_id and user_id = new.candidate_id) then
    raise exception '注文の顧客番号と、申し込んだ人が違います。';
  end if;
  if not exists (select 1 from public.cert_parties where id = new.parties_id and account_id = new.account_id) then
    raise exception '注文の販売者と、決済口座の組が違います。';
  end if;
  select provider into new.provider from public.payment_accounts where id = new.account_id;
  return new;
end; $$;
create trigger cert_orders_bind before insert on public.cert_orders for each row execute function public.cert_orders_bind();

create or replace function public.cert_keep_contract() returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.product_id, new.price_id, new.parties_id, new.audience, new.amount, new.created_at, new.terms_version, new.member_rule, new.contract, new.legal_hash, new.customer_id, new.account_id, new.provider, new.currency)
     is distinct from (old.product_id, old.price_id, old.parties_id, old.audience, old.amount, old.created_at, old.terms_version, old.member_rule, old.contract, old.legal_hash, old.customer_id, old.account_id, old.provider, old.currency) then
    raise exception '申込のときの契約内容は、書き換えられません。';
  end if;
  return new;
end; $$;

-- ───────── 決済会社からの知らせ ─────────
-- 知らせの番号は、口座と組で見分ける。どの口座から、いつ、いくらの、何の知らせが来て、どう扱ったかを残す。
alter table public.cert_payment_events
  add column account_id uuid not null references public.payment_accounts (id),
  add column ref text,
  add column amount int,
  add column occurred_at timestamptz,
  add column outcome text not null check (outcome in ('granted', 'ignored', 'updated', 'attention', 'wrong_account', 'unknown_order')),
  drop constraint cert_payment_events_pkey,
  add primary key (account_id, id);
create index cert_payment_events_order on public.cert_payment_events (order_id);
create trigger cert_payment_events_keep before update or delete on public.cert_payment_events for each row execute function public.cert_append_only();

insert into public.cert_retention (category, purpose, on_account_delete) values
  ('顧客番号', '注文、返金、問い合わせのつながり', '人とのつながりを消して残す');  -- 仮。保存期間も再登録の扱いも未決定

do $$
declare t text;
begin
  foreach t in array array['customers', 'payment_accounts', 'payment_customers'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
    execute format('grant select, insert on public.%I to service_role', t);
  end loop;
end; $$;
grant update (label, closed_at) on public.payment_accounts to service_role;
revoke all on function public.customers_keep(), public.payment_accounts_keep(), public.cert_parties_check_account(), public.cert_orders_bind() from public, anon, authenticated;

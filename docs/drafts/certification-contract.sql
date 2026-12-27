-- 販売者の情報の一元管理と、注文ごとの契約内容の写し（2026-12-27）。certification-apart.sql のあとに当てる。本番のDBには当てていない。

-- ───────── 販売者 ─────────
-- 決まっていないものは null のまま置く。null が残っている間は、本番の申込を受け付けない（saleLegal.ts の gaps）。
alter table public.cert_parties
  alter column seller drop not null,
  alter column payee drop not null,
  alter column payment_contractor drop not null,
  alter column payment_contractor drop default,
  add column seller_rep text,       -- 代表者、または通信販売業務の責任者
  add column seller_postal text,    -- 郵便番号
  add column seller_address text,   -- 実際の営業所在地
  add column seller_phone text,     -- 連絡のつく電話番号
  add column seller_hours text,     -- 電話の受付の曜日と時間
  add column seller_email text;     -- 取消し・返金の申出が届くメールアドレス

-- 変えたい項目だけを渡す。残りは、今の行から引き継いで新しい行を足す。前の注文は、前の行を指したまま。
-- 例：select cert_switch_parties('{"seller":"…","seller_rep":"…"}');  商品を限るときは第2引数に商品の番号を渡す。
drop function public.cert_switch_parties(text, text, text, text, text, text, text, text);
create function public.cert_switch_parties(change jsonb, only_products text[] default null) returns uuid language plpgsql set search_path = '' as $$
declare
  fields text[] := array['operator', 'seller', 'payment_contractor', 'payee', 'certifier', 'examiner', 'content_owner', 'data_controller', 'seller_rep', 'seller_postal', 'seller_address', 'seller_phone', 'seller_hours', 'seller_email'];
  old public.cert_parties; new_row public.cert_parties; bad text;
begin
  if jsonb_typeof(change) is distinct from 'object' then raise exception '変える項目を渡してください。'; end if;
  select k into bad from jsonb_object_keys(change) k where k <> all (fields) limit 1;
  if bad is not null then raise exception '知らない項目です：%', bad; end if;
  if exists (select 1 from jsonb_each(change) e where e.value <> 'null' and (jsonb_typeof(e.value) <> 'string' or btrim(e.value #>> '{}') = '')) then
    raise exception '空の値は入れられません。未定に戻すときは null を渡してください。';
  end if;
  if only_products is null then
    if (select count(distinct parties_id) from public.cert_products) > 1 then raise exception '商品によって主体が違います。商品を指定してください。'; end if;
    select p.* into old from public.cert_parties p join public.cert_products c on c.parties_id = p.id limit 1;
  else
    if (select count(*) from public.cert_products where id = any (only_products)) <> cardinality(only_products) then raise exception '商品が見つかりません。'; end if;
    if (select count(distinct parties_id) from public.cert_products where id = any (only_products)) > 1 then raise exception '指定した商品の主体が、そろっていません。'; end if;
    select p.* into old from public.cert_parties p join public.cert_products c on c.parties_id = p.id where c.id = any (only_products) limit 1;
  end if;
  if old.id is null then raise exception '今の主体の行がありません。'; end if;
  new_row := jsonb_populate_record(old, change);
  new_row.id := gen_random_uuid();
  new_row.starts_at := now();
  insert into public.cert_parties select new_row.*;
  update public.cert_products set parties_id = new_row.id where only_products is null or id = any (only_products);
  return new_row.id;
end; $$;

-- ───────── 商品 ─────────
alter table public.cert_products
  -- 受験期限の数え方。exact は支払いの時刻から日数ちょうど、day_end は翌日を1日目として最終日の終わりまで（日本時間）。
  add column expiry_rule text not null default 'exact' check (expiry_rule in ('exact', 'day_end')),
  -- 回数・日数・販売者を確かめて「この内容で売る」と決めた記録。無ければ本番では売らない。
  add column sale_approved_by uuid,
  add column sale_approved_at timestamptz,
  add check ((sale_approved_by is null) = (sale_approved_at is null));
-- 内容や販売者を変えたら、決めた記録は消える。もう一度確かめてから売る。
create function public.cert_recheck_sale() returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.name, new.attempts, new.window_days, new.expiry_rule, new.parties_id) is distinct from (old.name, old.attempts, old.window_days, old.expiry_rule, old.parties_id) then
    new.sale_approved_by := null; new.sale_approved_at := null;
  end if;
  return new;
end; $$;
create trigger cert_products_recheck before update on public.cert_products for each row execute function public.cert_recheck_sale();

-- 正会員の会費（月額・税込）。募集ページと規約の文に使う。
alter table public.cert_member_rules add column monthly_fee int check (monthly_fee > 0);

-- ───────── 契約内容の写し ─────────
create function public.cert_append_only() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'この記録は、書き換えも削除もできません。';
end; $$;

-- 申込のときに見せた規約・返金規定・特商法表示の全文。中身から作った値（hash）で区別し、注文から指す。
create table public.cert_legal_texts (
  hash text primary key check (hash ~ '^[0-9a-f]{64}$'),
  version text not null,
  body jsonb not null,
  created_at timestamptz not null default now()
);
create trigger cert_legal_texts_keep before update or delete on public.cert_legal_texts for each row execute function public.cert_append_only();
create trigger cert_legal_texts_no_truncate before truncate on public.cert_legal_texts for each statement execute function public.cert_append_only();

-- 販売者・価格・回数・期限・返金の条件・最後の確認画面の内容を、注文に写す。
alter table public.cert_orders add column contract jsonb, add column legal_hash text references public.cert_legal_texts (hash);
-- 支払いの途中で登録を消した人の注文も、返金の対象として一覧に出す。
alter table public.cert_orders drop constraint cert_orders_attention_check;
alter table public.cert_orders add constraint cert_orders_attention_check check (attention in ('amount_mismatch', 'duplicate_payment', 'partial_refund', 'refund_after_use', 'discount_reused', 'no_account'));
create function public.cert_keep_contract() returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.product_id, new.price_id, new.parties_id, new.audience, new.amount, new.created_at, new.terms_version, new.member_rule, new.contract, new.legal_hash)
     is distinct from (old.product_id, old.price_id, old.parties_id, old.audience, old.amount, old.created_at, old.terms_version, old.member_rule, old.contract, old.legal_hash) then
    raise exception '申込のときの契約内容は、書き換えられません。';
  end if;
  return new;
end; $$;
create trigger cert_orders_keep_contract before update on public.cert_orders for each row execute function public.cert_keep_contract();

-- ───────── 運営の操作の記録 ─────────
create table public.cert_staff_log (
  id bigint generated always as identity primary key,
  at timestamptz not null,
  by_id uuid not null,
  action text not null,
  order_id uuid references public.cert_orders (id),
  attempt_id uuid,
  reason text not null
);
create trigger cert_staff_log_keep before update or delete on public.cert_staff_log for each row execute function public.cert_append_only();

do $$
declare t text;
begin
  foreach t in array array['cert_legal_texts', 'cert_staff_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert on public.%I to service_role', t);
  end loop;
end; $$;
revoke all on function public.cert_switch_parties(jsonb, text[]) from public, anon, authenticated;
revoke all on function public.cert_recheck_sale(), public.cert_append_only(), public.cert_keep_contract() from public, anon, authenticated;

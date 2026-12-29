-- 申込・価格・決済の下書き（2026-12-26）。certification.sql のあとに当てる。本番のDBには当てていない。
-- 決まり：画面（anon・authenticated）からは、どの表も読めず、書けない。カード番号・氏名・住所は置かない。

-- 主体。新会社ができたら新しい行を足す。前の注文は、注文のときの行を指したままにする。
create table public.cert_parties (
  id uuid primary key default gen_random_uuid(),
  operator text not null,        -- サービスの運営者
  seller text not null,          -- 販売事業者
  payee text not null,           -- 代金の受領者
  certifier text not null,       -- 資格の認定主体
  examiner text not null,        -- 試験の実施主体
  content_owner text not null,   -- 教材の権利者
  data_controller text not null, -- 個人情報の管理主体
  starts_at timestamptz not null
);

create table public.cert_products (
  id text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  kind text not null check (kind in ('exam', 'retake', 'practical_retake')),
  track text not null references public.cert_qualifications (track),
  name text not null,
  attempts int not null check (attempts >= 0),
  window_days int not null check (window_days > 0),
  parties_id uuid not null references public.cert_parties (id)
);

create table public.cert_prices (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.cert_products (id),
  audience text not null check (audience in ('general', 'member')),
  kind text not null check (kind in ('base', 'campaign')),
  amount int not null check (amount > 0),
  starts_at timestamptz not null,
  ends_at timestamptz,
  status text not null default 'draft' check (status in ('draft', 'approved')),
  approved_by uuid,
  approved_at timestamptz,
  check (ends_at is null or ends_at > starts_at),
  check (kind = 'base' or ends_at is not null),
  check (status = 'draft' or (approved_by is not null and approved_at is not null))
);
-- 承認した価格は書き換えない。値上げ・値下げは、新しい行を足す。終わりの日時だけ入れられる。
create function public.cert_keep_price() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status = 'approved' and (to_jsonb(new) - 'ends_at') is distinct from (to_jsonb(old) - 'ends_at') then
    raise exception '承認した価格は書き換えられません。新しい価格を足してください。';
  end if;
  return new;
end; $$;
create trigger cert_prices_keep before update on public.cert_prices for each row execute function public.cert_keep_price();

create table public.cert_settings (
  one boolean primary key default true check (one),
  member_min_paid_months int not null default 3 check (member_min_paid_months between 0 and 24),
  pending_minutes int not null default 60 check (pending_minutes between 10 and 1440)
);

create table public.cert_orders (
  id uuid primary key default gen_random_uuid(),
  -- 退会しても、売上の記録（日付・商品・金額）は残し、人とのつながりだけを消す。
  candidate_id uuid references auth.users (id) on delete set null,
  product_id text not null references public.cert_products (id),
  price_id uuid not null references public.cert_prices (id),
  parties_id uuid not null references public.cert_parties (id),
  audience text not null check (audience in ('general', 'member')),
  amount int not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'expired', 'refunded')),
  provider text not null default 'stripe',
  provider_ref text unique,
  fee int check (fee >= 0),
  refunded_amount int not null default 0 check (refunded_amount between 0 and amount),
  attention text check (attention in ('amount_mismatch', 'duplicate_payment', 'partial_refund', 'refund_after_use')),
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  check (status not in ('paid', 'refunded') or paid_at is not null)
);
create index cert_orders_candidate on public.cert_orders (candidate_id);
alter table public.cert_entitlements add foreign key (order_id) references public.cert_orders (id);

-- 連盟が確かめた、正会員の支払いの状況。会員サイトの一覧と照らした人が、期限つきで書く。
-- メールアドレスが同じというだけでは書かない。会員番号・氏名・メールは置かない。
create table public.cert_member_checks (
  candidate_id uuid primary key references auth.users (id) on delete cascade,
  paid_months int not null check (paid_months >= 0),
  paid_through timestamptz not null,
  checked_by uuid not null,
  checked_at timestamptz not null default now()
);

-- 決済会社からの知らせ。同じ番号は1回だけ処理する。中身（氏名・カードの情報）は保存しない。
create table public.cert_payment_events (
  id text primary key,
  type text not null,
  order_id uuid references public.cert_orders (id),
  processed_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['cert_parties', 'cert_products', 'cert_prices', 'cert_settings', 'cert_orders', 'cert_member_checks', 'cert_payment_events'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to service_role', t);
  end loop;
end; $$;
revoke all on function public.cert_keep_price() from public, anon, authenticated;

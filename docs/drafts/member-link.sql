-- 連盟の正会員とYOGA AIの登録の結び付け（2026-12-27 下書き）。本番のDBにも試験用のDBにも当てていない。
-- 決まり：画面（anon・authenticated）からは、どの表も読めず、書けない。氏名・メール・支払いの情報は置かない。

-- 会員制度と、その主体。会費の受取と会員情報の管理は、販売者（cert_parties）とは別に持つ。
create table public.member_programs (
  id text primary key check (id ~ '^[a-z0-9-]{2,40}$'),
  name text not null,
  certifier text,          -- 会員資格を認める団体
  fee_receiver text,       -- 会費の受取主体
  data_controller text,    -- 会員情報の管理主体
  starts_at timestamptz not null default now()
);

-- 確認の申し込み。会員番号は、連盟の人が名簿と照らすまでだけ置く。
create table public.member_link_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  program_id text not null references public.member_programs (id),
  source text not null check (source in ('donmeru', 'stores', 'office')),
  member_no text check (length(member_no) between 1 and 40),
  member_key text not null check (member_key ~ '^[0-9a-f]{64}$'),
  asked_at timestamptz not null default now(),
  code_hash text check (code_hash ~ '^[0-9a-f]{64}$'),
  code_until timestamptz,
  tries int not null default 0 check (tries between 0 and 5),
  check ((code_hash is null) = (code_until is null)),
  -- コードを出したら、会員番号はもう要らない。
  check (code_hash is null or member_no is null)
);

-- 結び付いた会員資格。1つの会員資格は、1つの登録にだけ。1人が2つの窓口（PayPalとSTORES）を持つことはありうる。
create table public.member_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  program_id text not null references public.member_programs (id),
  source text not null check (source in ('donmeru', 'stores', 'office')),
  member_key text not null check (member_key ~ '^[0-9a-f]{64}$'),
  -- 会員システムへ問い合わせるための値。保管庫（Vault）に暗号で置き、ここには場所だけを持つ。
  secret_id uuid,
  linked_at timestamptz not null default now(),
  linked_by uuid not null,
  state text not null check (state in ('valid', 'expired', 'left', 'broken')),
  until timestamptz,
  checked_at timestamptz not null default now(),
  fee_paid_at timestamptz,
  fee_paid_by text check (fee_paid_by in ('office', 'renewal')),
  unique (program_id, source, member_key),
  unique (user_id, program_id, source),
  check ((fee_paid_at is null) = (fee_paid_by is null)),
  -- 手で確かめる窓口は、必ず期限を付ける。消し忘れで正会員のままにしない。
  check (source = 'donmeru' or until is not null)
);

-- 状態が変わった記録。足すだけ。
create table public.member_link_log (
  id bigint generated always as identity primary key,
  link_id uuid not null,
  at timestamptz not null default now(),
  by_id uuid,              -- 自動の照合なら null
  before text, after text not null, until timestamptz,
  note text not null default ''
);
create function public.member_log_append_only() returns trigger language plpgsql set search_path = '' as $$
begin raise exception 'この記録は、書き換えも削除もできません。'; end; $$;
create trigger member_link_log_keep before update or delete on public.member_link_log for each row execute function public.member_log_append_only();
revoke all on function public.member_log_append_only() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['member_programs', 'member_link_requests', 'member_links', 'member_link_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end; $$;

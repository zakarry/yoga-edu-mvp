-- 動かすかどうかの設定と、試験に参加できる人（2026-12-26）。certification-sale.sql のあとに当てる。
-- 行が無ければ、検定の関数はいつも「準備中」と返す。本番のDBには当てていない。

create table public.cert_environment (
  one boolean primary key default true check (one),
  mode text not null default 'off' check (mode in ('off', 'test', 'live')),
  payments text not null default 'stand_in' check (payments in ('stand_in', 'stripe_test', 'stripe_live')),
  site text not null check (site ~ '^https://[a-z0-9.-]+$'),
  -- 本番の受付と本番の支払いは、必ず同時に切り替える。
  check ((mode = 'live') <= (payments = 'stripe_live') and (payments = 'stripe_live') <= (mode in ('live', 'off')))
);
-- 試験中に使える人。架空の利用者だけを、期限つきで登録する。
create table public.cert_testers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  until timestamptz not null
);

do $$
declare t text;
begin
  foreach t in array array['cert_environment', 'cert_testers'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', t);
  end loop;
end; $$;

-- 照合用の鍵と、支払いの代わりに使う署名の鍵。DBの中で作り、だれの画面にも出さない。
do $$
declare n text;
begin
  foreach n in array array['cert_hash_key', 'cert_webhook_stand_in'] loop
    if not exists (select 1 from vault.secrets where name = n) then
      perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), n, '検定の試験用');
    end if;
  end loop;
end; $$;

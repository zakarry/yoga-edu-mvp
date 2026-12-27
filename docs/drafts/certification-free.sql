-- 無料の検定と、未登録での受験（2026-12-28）。certification-contract.sql のあとに当てる。本番のDBには当てていない。
-- 同じ試験のしくみ（制度・問題・採点）を、無料の検定でも使う。無料用の別の試験システムは作らない。

-- ───────── 無料の商品 ─────────
alter table public.cert_products add column free boolean not null default false;
-- 合格したときに渡すもの。badge は「合格の記録とデジタルバッジ」だけで、番号つきの合格証は出さない。
alter table public.cert_qualifications add column award text not null default 'certificate' check (award in ('certificate', 'badge'));

-- 無料の商品に価格を付けない。無料と有料を、同じ資格の中で混ぜない。
create function public.cert_keep_free() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'cert_prices' then
    if (select free from public.cert_products where id = new.product_id) then raise exception '無料の商品に、価格は付けられません。'; end if;
  else
    if new.free and exists (select 1 from public.cert_prices where product_id = new.id) then raise exception '価格のある商品は、無料にできません。'; end if;
    if exists (select 1 from public.cert_products where track = new.track and id <> new.id and free <> new.free) then raise exception '同じ資格の中で、無料と有料を混ぜられません。'; end if;
  end if;
  return new;
end; $$;
create trigger cert_prices_free before insert or update on public.cert_prices for each row execute function public.cert_keep_free();
create trigger cert_products_free before insert or update on public.cert_products for each row execute function public.cert_keep_free();

-- 有料の検定の問題を、無料の検定へ入れない（逆も）。同じ文の問題は、登録の時点で断る。
create function public.cert_keep_apart_free() returns trigger language plpgsql set search_path = '' as $$
declare mine boolean := exists (select 1 from public.cert_products where track = new.track and free);
begin
  if exists (select 1 from public.cert_questions q where q.track <> new.track
             and regexp_replace(q.body, '\s', '', 'g') = regexp_replace(new.body, '\s', '', 'g')
             and mine <> exists (select 1 from public.cert_products p where p.track = q.track and p.free)) then
    raise exception '同じ文の問題が、無料と有料の両方に入ります。';
  end if;
  return new;
end; $$;
create trigger cert_questions_apart_free before insert on public.cert_questions for each row execute function public.cert_keep_apart_free();

-- ───────── 未登録の受験 ─────────
-- 受けた端末だけが持つ合い言葉（token）の、照合用の値だけを置く。氏名・メール・IPアドレスは置かない。
create table public.cert_guests (
  id uuid primary key,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  track text not null references public.cert_qualifications (track),
  -- 作りすぎを止めるための、つなぎ元の照合用の値。期限が過ぎたら行ごと消える。
  visitor text not null check (visitor ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null,
  expires_at timestamptz not null,
  claimed_by uuid references auth.users (id) on delete set null,
  claimed_at timestamptz,
  check (expires_at > created_at)
);
create index cert_guests_visitor on public.cert_guests (visitor, created_at);

-- 受験権と受験は、登録した人か未登録の人の、どちらか1人のもの。
alter table public.cert_entitlements alter column candidate_id drop not null,
  add column guest_id uuid references public.cert_guests (id) on delete cascade,
  add check (num_nonnulls(candidate_id, guest_id) = 1);
alter table public.cert_attempts alter column candidate_id drop not null,
  add column guest_id uuid references public.cert_guests (id) on delete cascade,
  add check (num_nonnulls(candidate_id, guest_id) = 1);
create unique index cert_attempts_one_open_guest on public.cert_attempts (guest_id, track) where submitted_at is null;

alter table public.cert_guests enable row level security;
revoke all on public.cert_guests from public, anon, authenticated;
grant select, insert, update, delete on public.cert_guests to service_role;
revoke all on function public.cert_keep_free(), public.cert_keep_apart_free() from public, anon, authenticated;

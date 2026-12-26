-- 販売開始に必要な追加の下書き（2026-12-26）。certification.sql、-orders.sql、-practical.sql のあとに当てる。本番のDBには当てていない。

-- 決済契約者（Stripeなどと契約する主体）を、販売者・受領者と分けて残す。
alter table public.cert_parties add column payment_contractor text not null default '未設定';

-- ───────── 問題の登録と承認 ─────────
alter table public.cert_questions
  add column details jsonb not null default '{}',              -- 理由、教科書の場所、根拠、直す前の文など。運営だけが見る
  add column materials_ready boolean not null default false,   -- 正答に必要な教材が、受験者に公開されているか
  add column retired_at timestamptz;                           -- 承認のあとで、使うのをやめた時刻

create table public.cert_question_reviews (
  id bigint generated always as identity primary key,
  question_id uuid not null,
  version int not null,
  decision text not null check (decision in ('approve', 'revise', 'hold', 'reject')),
  comment text not null default '',
  reviewer_id uuid not null,
  reviewed_at timestamptz not null default now(),
  foreign key (question_id, version) references public.cert_questions (id, version),
  check (decision <> 'revise' or comment <> '')
);
create index cert_question_reviews_at on public.cert_question_reviews (question_id, version, id);

create or replace function public.cert_keep_approved() returns trigger language plpgsql set search_path = '' as $$
declare free text[] := array['status', 'freed_at', 'retired_at', 'materials_ready'];
begin
  if old.approved_at is not null and (to_jsonb(new) - free) is distinct from (to_jsonb(old) - free) then
    raise exception '承認済みの記録は書き換えられません。新しい版を足してください。';
  end if;
  return new;
end; $$;

-- ───────── 試験 ─────────
-- 必須の問題に誤りが見つかったとき、同じ領域の別の問題で確かめた記録。
alter table public.cert_attempts add column supplement jsonb not null default '[]';

-- 登録を消して入り直しても、24時間の待ち時間が消えないようにする。
-- メールなどは置かず、鍵つきの照合用の値だけを、待ち時間が終わるまで置く。終わった行は消す。
create table public.cert_cooldowns (
  person_key text not null check (person_key ~ '^[0-9a-f]{64}$'),
  track text not null references public.cert_qualifications (track),
  until timestamptz not null,
  primary key (person_key, track)
);

-- ───────── 申込と返金 ─────────
alter table public.cert_orders
  add column duplicate_ref text,
  add column duplicate_amount int check (duplicate_amount > 0),
  add column refund_asked_at timestamptz,
  add column terms_version text,
  add column member_rule int;                                   -- 申し込んだときの、割引に必要な会費の月数
alter table public.cert_orders drop constraint cert_orders_attention_check;
alter table public.cert_orders add check (attention in ('amount_mismatch', 'duplicate_payment', 'partial_refund', 'refund_after_use', 'discount_reused'));

-- 正会員の割引の条件。資格ごとに決める。変えたら新しい行を足す（前の条件と比べられるように残す）。
create table public.cert_member_rules (
  track text not null references public.cert_qualifications (track),
  starts_at timestamptz not null default now(),
  min_paid_months int not null check (min_paid_months between 0 and 24),
  once_per_person boolean not null default true,
  primary key (track, starts_at)
);
alter table public.cert_settings drop column member_min_paid_months;

-- 会員番号は、確認が終わるまでだけ置く。終わったら行を消し、鍵つきの照合用の値だけを残す。
create table public.cert_member_requests (
  candidate_id uuid primary key references auth.users (id) on delete cascade,
  member_no text not null check (length(member_no) between 1 and 40),
  asked_at timestamptz not null default now()
);
-- 1つの会員番号は、1つの登録にだけ結びつける。
alter table public.cert_member_checks add column member_key text unique check (member_key ~ '^[0-9a-f]{64}$');
-- 割引を使った記録。登録を消しても、退会して入り直しても残る。
create table public.cert_discount_uses (
  track text not null references public.cert_qualifications (track),
  member_key text not null,
  order_id uuid not null references public.cert_orders (id),
  used_at timestamptz not null default now(),
  primary key (track, member_key)
);

-- ───────── 合格の記録（YOGA AIの登録とは別に残す） ─────────
create table public.cert_candidate_names (
  candidate_id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (length(name) between 1 and 40),
  updated_at timestamptz not null default now()
);
create table public.cert_credential_holders (
  number text primary key references public.cert_credentials (number),
  name text check (length(name) between 1 and 40),              -- 本人の求めで消せる
  recovery_hash text not null check (recovery_hash ~ '^[0-9a-f]{64}$'),
  failed int not null default 0,
  failed_at timestamptz,
  hidden_at timestamptz,                                        -- 本人の求めで、番号の照会を止めた時刻
  updated_at timestamptz not null default now()
);

-- 記録の種類ごとの保存期間。未決定のものは null のまま置き、あとで変えられる。
create table public.cert_retention (
  category text primary key,
  purpose text not null,
  keep_months int check (keep_months >= 0),
  on_account_delete text not null check (on_account_delete in ('消す', '人とのつながりを消して残す', '残す')),
  decided_at timestamptz
);
insert into public.cert_retention (category, purpose, on_account_delete) values
  ('個人アカウント', 'ログインとサービスの提供', '消す'),
  ('学習履歴', '本人の学習の続き', '消す'),
  ('健康情報', '本人への提案', '消す'),
  ('AIとの会話', '本人との会話', '消す'),
  ('受験履歴', '採点、異議への対応', '消す'),
  ('合格実績', '資格の証明と番号の照会', '人とのつながりを消して残す'),
  ('活動認定', '認定の証明と更新', '人とのつながりを消して残す'),
  ('取引記録', '返金、会計と税の記録', '人とのつながりを消して残す');

do $$
declare t text;
begin
  foreach t in array array['cert_question_reviews', 'cert_cooldowns', 'cert_member_rules', 'cert_member_requests', 'cert_discount_uses', 'cert_candidate_names', 'cert_credential_holders', 'cert_retention'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update on public.%I to service_role', t);
  end loop;
end; $$;
grant delete on public.cert_cooldowns, public.cert_member_requests, public.cert_discount_uses to service_role;

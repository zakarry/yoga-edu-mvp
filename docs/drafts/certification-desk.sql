-- 運営の画面のための追加（2026-12-29）。certification-accounts.sql のあとに当てる。本番のDBには当てていない。
-- 決まり：画面（anon・authenticated）からは、どの表も読めず、書けない。

-- ───────── 決済口座の3つの状態 ─────────
-- ① 新しい注文を受けている    stopped_at も ended_at も空
-- ② YOGA AI の側で販売を止めた  stopped_at だけ。決済会社のアカウントは開いたまま。前の注文の返金と知らせは、続けて扱う
-- ③ 決済会社のアカウントを解約した  ended_at。前の注文がどの口座のものかは分かるが、返金も不審請求への対応もできない
alter table public.payment_accounts rename column closed_at to stopped_at;
alter table public.payment_accounts add column ended_at timestamptz, add constraint payment_accounts_ended check (ended_at is null or stopped_at is not null);
create or replace function public.payment_accounts_keep() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' or (to_jsonb(new) - array['label', 'stopped_at', 'ended_at']) is distinct from (to_jsonb(old) - array['label', 'stopped_at', 'ended_at']) then
    raise exception '決済口座の記録は、書き換えも削除もできません。新しい行を足してください。';
  end if;
  if old.ended_at is not null and (new.ended_at, new.stopped_at) is distinct from (old.ended_at, old.stopped_at) then
    raise exception '解約した決済口座は、元に戻せません。';
  end if;
  -- 返金や確認が残っている間は、解約ずみにできない。不審請求が来うる期間は決済会社ごとに違うので、人が確かめる。
  if new.ended_at is not null and old.ended_at is null and exists (
    select 1 from public.cert_orders o where o.account_id = new.id and (o.attention is not null
      or (o.status = 'pending' and o.created_at > now() - interval '2 days')
      or (o.status = 'paid' and (o.refund_asked_at is not null
        or exists (select 1 from public.cert_entitlements e where e.order_id = o.id and e.revoked_at is null and e.expires_at > now()))))) then
    raise exception 'この口座には、返金や確認が残っている注文があります。決済会社のアカウントを、解約しないでください。';
  end if;
  return new;
end; $$;
create or replace function public.cert_parties_check_account() returns trigger language plpgsql set search_path = '' as $$
declare a public.payment_accounts;
begin
  if new.account_id is null then return new; end if;
  select * into a from public.payment_accounts where id = new.account_id;
  if a.stopped_at is not null then raise exception '販売を止めた決済口座は選べません。'; end if;
  if a.holder is distinct from new.payment_contractor then raise exception '決済の契約者と、決済口座の名義が違います。口座も一緒に指定してください。'; end if;
  return new;
end; $$;

-- ───────── 注文 ─────────
-- 返金が、あとから失敗した注文も、一覧に出す。
alter table public.cert_orders drop constraint cert_orders_attention_check;
alter table public.cert_orders add constraint cert_orders_attention_check check (attention in ('amount_mismatch', 'duplicate_payment', 'partial_refund', 'refund_after_use', 'discount_reused', 'no_account', 'refund_failed'));

-- ───────── 結果の保留と、合格の取消し ─────────
-- どんなときに取り消すか、取り消したあとに受け直せるかは、未決定。ここは、操作と記録のしくみだけ。
alter table public.cert_attempts add column held_at timestamptz, add column canceled_at timestamptz,
  add constraint cert_attempts_standing check ((held_at is null and canceled_at is null) or submitted_at is not null);
-- 登録を消して受験の記録が無くなっても、合格番号の側に残る。取消しは、前からある revoked_at を使う。
alter table public.cert_credentials add column held_at timestamptz;

-- ───────── 運営の操作の記録 ─────────
-- だれが・いつ・なぜ・何を。before と after は、操作の前と後の状態。氏名・メール・会員番号・答えは入れない。
alter table public.cert_staff_log
  add column before jsonb not null,
  add column after jsonb not null,
  add column customer_id uuid references public.customers (id),
  add column credential text references public.cert_credentials (number);
create index cert_staff_log_order on public.cert_staff_log (order_id);
create index cert_staff_log_attempt on public.cert_staff_log (attempt_id);

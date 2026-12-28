-- 検定で足したものだけを、元に戻す（2026-12-26）。名前が cert_ で始まる表・関数・鍵だけを消す。
-- 例外は、検定の注文のために足した customers・payment_accounts・payment_customers の3つ。
-- AI先生、LINE、利用者、権限の設定には触れない。当てたあと、関数 certification と certification-webhook は、管理画面で削除する。
begin;
do $$
declare r record;
begin
  -- cert_ の外から参照されていたら、何も消さずに止める。
  if exists (select 1 from pg_constraint c join pg_class a on a.oid = c.conrelid join pg_class b on b.oid = c.confrelid
             where c.contype = 'f' and b.relname like 'cert\_%' and a.relname not like 'cert\_%') then
    raise exception '検定の表が、ほかの表から使われています。';
  end if;
  for r in select tablename from pg_tables where schemaname = 'public' and tablename like 'cert\_%' loop
    execute format('drop table public.%I cascade', r.tablename);
  end loop;
end; $$;
-- 顧客番号と決済口座。ほかの表から使われていたら、ここで止まり、何も消えない。
-- 毎日の照合の予定を入れていたら、先に止める。
do $$ begin if to_regclass('cron.job') is not null then delete from cron.job where jobname = 'cert-daily'; end if; end; $$;
drop table if exists public.payment_customers;
drop table if exists public.payment_accounts;
drop table if exists public.customers;
drop function if exists public.customers_keep();
drop function if exists public.payment_accounts_keep();
drop function if exists public.cert_parties_check_account();
drop function if exists public.cert_orders_bind();
drop function if exists public.cert_keep_approved();
drop function if exists public.cert_keep_price();
drop function if exists public.cert_reviews_append_only();
drop function if exists public.cert_parties_append_only();
drop function if exists public.cert_switch_parties(text, text, text, text, text, text, text, text);
drop function if exists public.cert_switch_parties(jsonb, text[]);
drop function if exists public.cert_recheck_sale();
drop function if exists public.cert_append_only();
drop function if exists public.cert_keep_contract();
drop function if exists public.cert_keep_free();
drop function if exists public.cert_keep_apart_free();
drop function if exists public.cert_accounts_open_findings();
delete from vault.secrets where name in ('cert_hash_key', 'cert_daily_key') or name like 'cert\_webhook\_stand\_in%';
commit;

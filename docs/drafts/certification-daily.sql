-- 毎日の照合を、自動で動かす設定（2026-12-29）。certification-reconcile.sql のあとに当てる。本番のDBには当てていない。
-- 当てる前に、下の ＜プロジェクトの番号＞ を、そのSupabaseのものに替える。替え忘れると、宛先が無いので動かない。
-- 止めるとき： select cron.unschedule('cert-daily');
create extension if not exists pg_cron;
create extension if not exists pg_net;
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'cert_daily_key') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'cert_daily_key', '毎日の照合を動かす合い言葉');
  end if;
end; $$;
-- 毎日、日本時間の午前4時10分。合い言葉は、動かすときに保管庫から読む。ここにも、記録にも書かない。
select cron.schedule('cert-daily', '10 19 * * *', $job$
  select net.http_post(
    url := 'https://＜プロジェクトの番号＞.supabase.co/functions/v1/certification?forceFunctionRegion=ap-southeast-1',
    headers := jsonb_build_object('Content-Type', 'application/json', 'X-Cert-Daily', (select decrypted_secret from vault.decrypted_secrets where name = 'cert_daily_key')),
    body := '{}'::jsonb, timeout_milliseconds := 120000)
$job$);

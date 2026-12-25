#!/usr/bin/env bash
# 空のPostgresで、移行SQLと上限の動きを確かめる。本番のDBには触れない。
# 使い方: PGHOST=… PGUSER=… tests/ai-limits/run.sh（使い捨てのDBを自分で作って消す）
set -euo pipefail
cd "$(dirname "$0")/../.."
DB="ai_limits_test_$$"
createdb "$DB"; trap 'dropdb --force "$DB"' EXIT
q() { psql -X -qAt -v ON_ERROR_STOP=1 -d "$DB" "$@"; }
q <<'S'
DO $$ BEGIN CREATE ROLE anon; EXCEPTION WHEN duplicate_object THEN END $$;
DO $$ BEGIN CREATE ROLE authenticated; EXCEPTION WHEN duplicate_object THEN END $$;
DO $$ BEGIN CREATE ROLE service_role; EXCEPTION WHEN duplicate_object THEN END $$;
CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid primary key);
CREATE TABLE profiles(id uuid primary key references auth.users(id) on delete cascade, is_admin boolean, is_super_admin boolean, membership_tier text);
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
INSERT INTO auth.users SELECT ('00000000-0000-4000-8000-00000000000'||n)::uuid FROM generate_series(1,9) n;
INSERT INTO profiles SELECT id, id::text LIKE '%2', false, CASE WHEN id::text LIKE '%3' THEN 'paid' ELSE 'free' END FROM auth.users;
S
q -f supabase/migrations/20261226010000_ai_usage_limits.sql
q -f supabase/migrations/20261226010000_ai_usage_limits.sql 2>/dev/null   # 2回当てても壊れない
U() { echo "00000000-0000-4000-8000-00000000000$1"; }
claim() { q -c "SET ROLE service_role" -c "SELECT claim_ai_call('$(U "$1")','$2','${3:-web}',${4:-true},'${5:-gpt-6-luna}',${6:-6000},${7:-800})"; }
field() { python3 -c "import json,sys;print(json.load(sys.stdin).get('$1'))"; }
finish() { q -c "SET ROLE service_role" -c "SELECT finish_ai_call('$1','$2','gpt-6-luna',1,100,'${3:-known}',${4:-5500,0,0,250,0})" >/dev/null; }
one() { local id; id=$(claim "$1" "$2" "${3:-web}" "${4:-true}" | field call_id); finish "$id" succeeded; q -c "UPDATE ai_requests SET created_at = created_at - interval '61 seconds' WHERE id='$id'"; }
set_() { q -c "UPDATE ai_settings SET $1"; }
day() { q -c "SELECT trim_scale($1) FROM ai_budget_days WHERE jst_date=(now() AT TIME ZONE 'Asia/Tokyo')::date"; }
n=0; ok() { n=$((n+1)); [ "$2" = "$3" ] && echo "ok $n - $1" || { echo "not ok $n - $1: '$2' != '$3'"; exit 1; }; }

echo "# 最初の設定（記録と試算だけ）"
for i in $(seq 7); do one 1 "trial-000$i"; done
ok "試算のあいだは、5回を超えても断らない" "$(claim 1 trial-0008 | field allowed)" True
ok "試算のあいだは、残り回数を見せない" "$(claim 1 trial-0009 | field remaining)" None
one 4 light-0001
ok "5回に制限していたら1人が対象で、2回断っていた" "$(q -F, -c "SELECT users,users_over,consults_refused FROM ai_quota_trial(7) WHERE daily_limit=5")" 2,1,2
ok "同じ記録で10回の場合も試せる" "$(q -c "SELECT users_over FROM ai_quota_trial(7) WHERE daily_limit=10")" 0
set_ "abuse_cap=false"; for i in $(seq 6); do claim 5 "noabuse-$i" >/dev/null; done
ok "異常利用の上限だけを切れる" "$(claim 5 noabuse-7 | field allowed)" True
set_ "abuse_cap=true"; ok "1分5回を超えたら待ってもらう" "$(claim 5 noabuse-8 | field reason)" rate_limited
set_ "record_usage=false"; c=$(q -c "SELECT count(*) FROM ai_calls"); one 4 norecord-1
ok "記録だけを切れる（明細が増えない）" "$(q -c "SELECT count(*) FROM ai_calls")" "$c"; set_ "record_usage=true"

echo "# 正式な制限"
set_ "quota_mode='enforce'"
for i in $(seq 20); do claim 6 "same-time-$i" > "/tmp/$DB.$i" & done; wait
ok "同時に20件来ても、通るのは5件" "$(cat /tmp/$DB.* | grep -c '"allowed": true')" 5; rm -f /tmp/$DB.*
ok "6回目は1日の上限" "$(claim 6 sixth-request | field reason)" daily_limit
one 7 web-00001; ok "WebとLINEを合わせて数える" "$(claim 7 line-0001 line | field remaining)" 3
ok "同じ依頼の2回目は送らない" "$(claim 7 web-00001 | field reason)" duplicate
id=$(claim 8 fail-0001 | field call_id); finish "$id" failed none "NULL,NULL,NULL,NULL,NULL"
ok "失敗した相談は数えない" "$(claim 8 fail-0002 | field remaining)" 4
q -c "UPDATE ai_requests SET jst_date=jst_date-1 WHERE user_id='$(U 6)' AND status='reserved'; UPDATE ai_requests SET created_at=created_at-interval '61 seconds' WHERE user_id='$(U 6)'"
ok "日付が変わると戻る" "$(claim 6 next-day1 | field remaining)" 4
ok "切り替わりは日本時間0時" "$(q -c "SET timezone='Asia/Tokyo'" -c "SELECT to_char((claim_ai_call('$(U 2)','reset-001','web',true,'gpt-6-luna',1,1)->>'resets_at')::timestamptz,'HH24:MI')")" 00:00
ok "管理者は別枠" "$(claim 2 staff-001 | field limit)" 200
ok "今のpaidを正会員とはみなさない" "$(claim 3 paid-0001 | field limit)" 5
set_ "quota_mode='trial'"

echo "# 費用"
clean() { q -c "DELETE FROM ai_requests; UPDATE ai_budget_days SET spent_usd=0, reserved_usd=0, level=0"; }
clean; id=$(claim 9 cost-0001 | field call_id)
ok "送る前に最大額を予約する" "$(day reserved_usd)" 0.00115
finish "$id" succeeded known "10000,6000,3000,1000,400"
ok "終わったら実際の額に直す（二重に足さない）" "$(day spent_usd)/$(day reserved_usd)" 0.001035/0
finish "$id" failed; ok "結果は1回しか書けない" "$(q -c "SELECT status FROM ai_requests WHERE id='$id'")/$(day spent_usd)" succeeded/0.001035
clean; id=$(claim 9 cost-0002 | field call_id); finish "$id" failed none "NULL,NULL,NULL,NULL,NULL"
ok "断られた送信は0円で、予約も外れる" "$(day spent_usd)/$(day reserved_usd)" 0/0
clean; id=$(claim 9 cost-0003 | field call_id); finish "$id" failed unknown "NULL,NULL,NULL,NULL,NULL"
ok "時間切れは最大額を使ったとみなす" "$(day spent_usd)" 0.00115
clean; claim 9 cost-0004 >/dev/null; q -c "UPDATE ai_requests SET created_at=now()-interval '3 minutes'"; claim 8 other-0001 >/dev/null
ok "途切れた予約は2分で精算される" "$(day spent_usd)/$(q -c "SELECT status FROM ai_requests WHERE request_id='cost-0004'")" 0.00115/failed
clean; set_ "stop_usd=0.0046, restrict_usd=0.0046, review_usd=0.0046, notice_usd=0.0046"
for u in 1 3 4 5 6 7 8 9; do for i in 1 2; do claim $u "race-$u-$i" > "/tmp/$DB.$u.$i" & done; done; wait
ok "別々の人が同時に16件送っても、予算ちょうどの4件で止まる" "$(cat /tmp/$DB.* | grep -c '"allowed": true')" 4; rm -f /tmp/$DB.*
ok "予約の合計は上限を超えない" "$(day "reserved_usd")" 0.0046
set_ "notice_usd=3, review_usd=6, restrict_usd=9, stop_usd=12" 2>/dev/null || q -c "UPDATE ai_settings SET notice_usd=3, review_usd=6, restrict_usd=9, stop_usd=12"
clean
for c in "2.9 None normal" "3 1 normal" "6 2 normal" "9 3 reduced"; do set -- $c
  q -c "UPDATE ai_budget_days SET spent_usd=$1"; r=$(claim 9 "level-$1-x")
  ok "$1ドル: 通知$2、品質$3" "$(echo "$r" | field alert_level) $(echo "$r" | field mode)" "$2 $3"
done
ok "同じ段階の通知は1日1回" "$(claim 9 level-again | field alert_level)" None
ok "9ドルでも管理者はふつうの品質" "$(claim 2 level-staff | field mode)" normal
q -c "UPDATE ai_budget_days SET spent_usd=12"; ok "12ドルで止める" "$(claim 8 stopped-1 | field reason)" budget_stopped
set_ "budget_mode='notify'"; ok "費用の停止だけを切れる" "$(claim 8 stopped-2 | field allowed)" True
set_ "budget_mode='enforce', force_stop=true"; q -c "UPDATE ai_budget_days SET spent_usd=0"; ok "手で止められる" "$(claim 8 stopped-3 | field reason)" budget_stopped; set_ "force_stop=false"
clean; claim 8 noprice-1 web true gpt-new >/dev/null; ok "単価の無いモデルは高く見積もる" "$(day reserved_usd)" 0.0115

echo "# 保存期間"
q <<'S'
DELETE FROM ai_calls; DELETE FROM ai_requests; DELETE FROM ai_monthly_stats;
INSERT INTO ai_calls SELECT gen_random_uuid(), ('00000000-0000-4000-8000-00000000000'||(1+g%6))::uuid,'web','free',true,false,'succeeded',1,'gpt-6-luna',100,0,0,10,0,0.01,false,100,
  (now() AT TIME ZONE 'Asia/Tokyo')::date - g FROM generate_series(0,200) g;
INSERT INTO ai_requests(user_id,request_id,channel,tier,counts,over_quota,status,reserved_usd,jst_date,created_at)
 VALUES ('00000000-0000-4000-8000-000000000001','old','web','free',true,false,'succeeded',0,current_date-3,now()-interval '49 hours'),
        ('00000000-0000-4000-8000-000000000001','new','web','free',true,false,'succeeded',0,current_date-1,now()-interval '47 hours');
INSERT INTO ai_monthly_stats VALUES ('2024-10-01','web','free','gpt-old',9,1,1,1,0,1,1,1,1,0,5);
SELECT ai_purge(); 
S
ok "明細は90日を過ぎたら消える" "$(q -c "SELECT max((now() AT TIME ZONE 'Asia/Tokyo')::date - jst_date) FROM ai_calls")" 90
ok "当日の管理は48時間で消える" "$(q -c "SELECT string_agg(request_id,',') FROM ai_requests")" new
ok "26か月前の月の合計は残る" "$(q -c "SELECT cost_usd FROM ai_monthly_stats WHERE month='2024-10-01'")" 5
before=$(q -c "SELECT json_agg(m ORDER BY month) FROM ai_monthly_stats m"); q -c "SELECT ai_purge()" >/dev/null
ok "2回掃除しても合計は変わらない" "$(q -c "SELECT json_agg(m ORDER BY month) FROM ai_monthly_stats m")" "$before"
# 1日ずつ進めて、途中で明細が消えた月の合計が減らないこと
q <<'S'
DELETE FROM ai_calls; DELETE FROM ai_monthly_stats;
INSERT INTO ai_calls SELECT gen_random_uuid(), NULL,'web','free',true,false,'succeeded',1,'gpt-6-luna',1,0,0,1,0,1,false,1, d::date FROM generate_series(date '2026-01-01', date '2026-01-31','1 day') d;
DO $$ DECLARE f text := pg_get_functiondef('ai_purge()'::regprocedure); d date; BEGIN
  f := replace(replace(f,'FUNCTION public.ai_purge()','FUNCTION public.ai_purge_at(p date)'),'(now() AT TIME ZONE ''Asia/Tokyo'')::date','p');
  EXECUTE f; FOR d IN SELECT generate_series(date '2026-02-01', date '2026-06-30','1 day')::date LOOP PERFORM ai_purge_at(d); END LOOP; END $$;
S
ok "毎日掃除しても、1月の合計31件が欠けない" "$(q -c "SELECT requests FROM ai_monthly_stats WHERE month='2026-01-01'")/$(q -c "SELECT count(*) FROM ai_calls")" 31/0
q -c "DELETE FROM ai_budget_days; INSERT INTO ai_requests(user_id,request_id,channel,tier,counts,over_quota,status,reserved_usd,jst_date,created_at) VALUES ('$(U 1)','old2','web','free',true,false,'succeeded',0,current_date-3,now()-interval '49 hours')"
claim 8 firstofday >/dev/null; ok "その日の最初の依頼で自動的に掃除する" "$(q -c "SELECT count(*) FROM ai_requests WHERE request_id='old2'")" 0

echo "# 退会と権限"
one 7 leaving-1; q -c "DELETE FROM auth.users WHERE id='$(U 7)'"
ok "退会すると当日の管理は消え、明細は誰のものか分からなくなる" "$(q -c "SELECT count(*) FROM ai_requests WHERE user_id='$(U 7)'")/$(q -c "SELECT count(*) FROM ai_calls WHERE user_id IS NULL")" 0/1
ok "集計に会員の番号が入らない" "$(q -c "SELECT (ai_cost_summary(30)::text || (SELECT string_agg(t::text,'') FROM ai_quota_trial(30) t)) ~ '00000000-0000-4000'")" f
for r in anon authenticated; do
  ok "$r は関数を呼べない" "$(q -c "SET ROLE $r" -c "SELECT claim_ai_call('$(U 1)','x','web',true,'m',1,1)" 2>&1 | grep -c 'permission denied')" 1
  for t in ai_calls ai_requests ai_settings ai_budget_days ai_monthly_stats; do ok "$r は $t を読めない" "$(q -c "SET ROLE $r" -c "SELECT * FROM $t" 2>&1 | grep -c 'permission denied')" 1; done
done
echo "合格 $n件"

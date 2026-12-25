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
claim() { q -c "SET ROLE service_role" -c "SELECT claim_ai_call('$(U "$1")','$2','${3:-web}',${4:-true})"; }
field() { python3 -c "import json,sys;print(json.load(sys.stdin).get('$1'))"; }
finish() { q -c "SELECT finish_ai_call('$1','$2','gpt-6-luna',1,100,${3:-5500,0,0,250,0})" >/dev/null; }
n=0; ok() { n=$((n+1)); [ "$2" = "$3" ] && echo "ok $n - $1" || { echo "not ok $n - $1: '$2' != '$3'"; exit 1; }; }
nominute() { q -c "UPDATE ai_calls SET created_at = created_at - interval '61 seconds' WHERE user_id='$(U "$1")' AND status<>'reserved'"; }

# 同時に20件。1分5回で止まる
for i in $(seq 20); do claim 1 "same-time-$i" > "/tmp/$DB.$i" & done; wait
ok "同時に20件来ても、通るのは5件" "$(cat /tmp/$DB.* | grep -c '"allowed": true')" 5; rm -f /tmp/$DB.*
ok "6回目は1日の上限" "$(claim 1 sixth-request | field reason)" daily_limit
# WebとLINEは同じ人なら合算
claim 4 web-1 >/dev/null; ok "WebとLINEを合わせて数える" "$(claim 4 line-1 line | field remaining)" 3
# 重複
ok "同じ依頼の2回目は送らない" "$(claim 4 web-1 | field reason)" duplicate
# 失敗は回数を返す
id=$(claim 5 fail-1 | field call_id); finish "$id" failed "NULL,NULL,NULL,NULL,NULL"
ok "失敗した相談は数えない" "$(claim 5 fail-2 | field remaining)" 4
id=$(claim 5 rej-1 | field call_id); finish "$id" rejected
ok "検査で止めた回答も数えない" "$(claim 5 rej-2 | field remaining)" 3
# 数えない相談と、内部の上限
for i in $(seq 15); do id=$(claim 6 "nc-$i" web false | field call_id); finish "$id" succeeded; nominute 6; done
ok "数えない相談でも、内部の上限で止まる" "$(claim 6 nc-16 web false | field reason)" daily_limit
# 途切れた予約
claim 7 stale-1 >/dev/null; q -c "UPDATE ai_calls SET created_at = now() - interval '3 minutes' WHERE request_id='stale-1'"
ok "途切れた予約は2分で返る" "$(claim 7 stale-2 | field remaining)" 4
# 日付
q -c "UPDATE ai_calls SET jst_date = jst_date - 1, created_at = created_at - interval '1 day' WHERE user_id='$(U 1)'"
ok "日付が変わると戻る" "$(claim 1 next-day | field remaining)" 4
ok "切り替わりは日本時間0時" "$(q -c "SET timezone='Asia/Tokyo'" -c "SELECT to_char((claim_ai_call('$(U 8)','reset-1','web',true)->>'resets_at')::timestamptz,'HH24:MI')")" 00:00
# 区分
ok "管理者は別枠" "$(claim 2 staff-1 | field limit)" 200
ok "今のpaidを正会員とはみなさない" "$(claim 3 paid-1 | field limit)" 5
q -c "CREATE OR REPLACE FUNCTION ai_tier_for(p_user_id uuid) RETURNS text LANGUAGE sql AS \$\$ SELECT 'member' \$\$"
ok "正会員の値は30回（試験だけの設定）" "$(claim 9 member-1 | field limit)" 30
# 原価。キャッシュと考えた分を二重に足さない
id=$(claim 9 cost-1 | field call_id); finish "$id" succeeded "10000,6000,3000,1000,400"
ok "原価の計算" "$(q -c "SELECT trim_scale(cost_usd) FROM ai_calls WHERE id='$id'")" 0.001035
finish "$id" failed; ok "結果は1回しか書けない" "$(q -c "SELECT status FROM ai_calls WHERE id='$id'")" succeeded
# 予算
q -c "UPDATE ai_settings SET daily_warn_usd=0.0001"; ok "警告額を超えたら短い回答" "$(claim 9 reduced-1 | field mode)" reduced
q -c "UPDATE ai_settings SET daily_stop_usd=0.0001"; ok "停止額を超えたら止める" "$(claim 9 stopped-1 | field reason)" budget_stopped
# 集計と退会
ok "集計に会員の番号が入らない" "$(q -c "SELECT ai_cost_summary(30)::text ~ '00000000-0000-4000'")" f
before=$(q -c "SELECT sum(cost_usd) FROM ai_calls"); q -c "DELETE FROM auth.users WHERE id='$(U 9)'"
ok "退会しても費用の合計は残る" "$(q -c "SELECT sum(cost_usd) FROM ai_calls")" "$before"
ok "退会後は誰のものか分からない" "$(q -c "SELECT count(*) FROM ai_calls WHERE user_id='$(U 9)'")" 0
# 権限
for r in anon authenticated; do
  ok "$r は上限の関数を呼べない" "$(q -c "SET ROLE $r" -c "SELECT claim_ai_call('$(U 1)','x','web',true)" 2>&1 | grep -c 'permission denied')" 1 || true
  ok "$r は記録を読めない" "$(q -c "SET ROLE $r" -c "SELECT * FROM ai_calls" 2>&1 | grep -c 'permission denied')" 1
done
echo "合格 $n件"

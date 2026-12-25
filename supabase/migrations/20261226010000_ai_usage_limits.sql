/*
  AIの利用量の記録、利用枠の試算、回数の制限、異常利用の上限、費用の上限。

  - 5つは ai_settings で別々に切り替える。最初は「記録と試算だけ」。会員への回数制限はかからない。
  - 会話の中身、質問、回答、健康の情報は保存しない。
  - 保存期間: 当日の管理 48時間 / 1件ごとの明細 90日 / 個人を含まない月の合計 消さない。
    個人別の月の合計は、必要性と同意の確認が済むまで作らない。
  - 書き込みはサーバー（service_role）だけ。既存の ai_teacher_llm_usage には触れない（切り戻しのため）。
*/

CREATE TABLE IF NOT EXISTS public.ai_limits (
  tier text PRIMARY KEY CHECK (tier IN ('guest','free','member','staff')),
  daily_consults int NOT NULL CHECK (daily_consults >= 0),   -- 利用者から見た相談の回数（暫定値）
  daily_calls int NOT NULL CHECK (daily_calls >= 0),         -- 異常利用を止める1日の上限
  per_minute int NOT NULL CHECK (per_minute >= 0)
);
INSERT INTO public.ai_limits VALUES
  ('guest', 3, 6, 3), ('free', 5, 60, 5), ('member', 30, 120, 5), ('staff', 200, 400, 20)
ON CONFLICT (tier) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.ai_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  record_usage boolean NOT NULL DEFAULT true,                                        -- 1. 明細を残す
  quota_mode text NOT NULL DEFAULT 'trial' CHECK (quota_mode IN ('off','trial','enforce')), -- 2.3. 試算だけ / 正式に制限
  abuse_cap boolean NOT NULL DEFAULT true,                                           -- 4. 異常利用の上限
  budget_mode text NOT NULL DEFAULT 'enforce' CHECK (budget_mode IN ('off','notify','enforce')), -- 5. 全体の費用
  notice_usd numeric NOT NULL DEFAULT 3,     -- 知らせる。品質はそのまま
  review_usd numeric NOT NULL DEFAULT 6,     -- もう一度知らせる。異常利用を確かめる
  restrict_usd numeric NOT NULL DEFAULT 9,   -- 無料枠だけ回答を短くする
  stop_usd numeric NOT NULL DEFAULT 12,      -- 止める
  force_stop boolean NOT NULL DEFAULT false, -- 手で止める
  CHECK (0 <= notice_usd AND notice_usd <= review_usd AND review_usd <= restrict_usd AND restrict_usd <= stop_usd)
);
INSERT INTO public.ai_settings (id) VALUES (true) ON CONFLICT DO NOTHING;

-- 100万トークンあたりのドル。値上げ・値下げは行を足す（過去の費用は変わらない）。
CREATE TABLE IF NOT EXISTS public.ai_model_prices (
  model text NOT NULL, effective_from date NOT NULL,
  input_usd numeric NOT NULL, cached_usd numeric NOT NULL, cache_write_usd numeric NOT NULL, output_usd numeric NOT NULL,
  PRIMARY KEY (model, effective_from)
);
INSERT INTO public.ai_model_prices VALUES ('gpt-6-luna', '2026-12-01', 0.10, 0.01, 0.125, 0.50) ON CONFLICT DO NOTHING;

-- 当日の管理。重複の見分け、回数、予約。48時間で消す。
CREATE TABLE IF NOT EXISTS public.ai_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  request_id text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('web','line')),
  tier text NOT NULL,
  counts boolean NOT NULL,       -- 相談の回数に入れるか
  over_quota boolean NOT NULL,   -- 制限していれば断っていたか（試算）
  status text NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved','succeeded','rejected','failed')),
  reserved_usd numeric NOT NULL,
  jst_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, request_id)
);
CREATE INDEX IF NOT EXISTS ai_requests_user_day ON public.ai_requests (user_id, jst_date);
CREATE INDEX IF NOT EXISTS ai_requests_open ON public.ai_requests (created_at) WHERE status = 'reserved';

-- 1件ごとの明細。90日で消す。退会すると、誰のものか分からない費用だけが残る。
CREATE TABLE IF NOT EXISTS public.ai_calls (
  id uuid PRIMARY KEY,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  channel text NOT NULL, tier text NOT NULL, counts boolean NOT NULL, over_quota boolean NOT NULL,
  status text NOT NULL, attempts int NOT NULL, model text,
  input_tokens int, cached_tokens int, cache_write_tokens int, output_tokens int, reasoning_tokens int,
  cost_usd numeric NOT NULL, cost_estimated boolean NOT NULL,  -- 使用量が分からず最大額とみなした
  latency_ms int, jst_date date NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ai_calls_day ON public.ai_calls (jst_date);

-- 日ごとの費用。個人を含まない。
CREATE TABLE IF NOT EXISTS public.ai_budget_days (
  jst_date date PRIMARY KEY,
  spent_usd numeric NOT NULL DEFAULT 0, reserved_usd numeric NOT NULL DEFAULT 0,
  level int NOT NULL DEFAULT 0,                 -- 0〜4。その日に達した一番上の段階
  level_at timestamptz                          -- 最後に段階が上がった時刻（管理画面での通知に使う）
);
-- 月の合計。個人を含まない。消さない。
CREATE TABLE IF NOT EXISTS public.ai_monthly_stats (
  month date NOT NULL, channel text NOT NULL, tier text NOT NULL, model text NOT NULL,
  users int, -- 5人未満のときは空
  requests int NOT NULL, consults int NOT NULL, succeeded int NOT NULL, not_answered int NOT NULL, api_calls int NOT NULL,
  input_tokens bigint, cached_tokens bigint, output_tokens bigint, reasoning_tokens bigint, cost_usd numeric NOT NULL,
  PRIMARY KEY (month, channel, tier, model)
);

ALTER TABLE public.ai_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_model_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_budget_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_monthly_stats ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_limits, public.ai_settings, public.ai_model_prices, public.ai_requests, public.ai_calls, public.ai_budget_days, public.ai_monthly_stats FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.ai_limits, public.ai_settings, public.ai_model_prices, public.ai_requests, public.ai_calls, public.ai_budget_days, public.ai_monthly_stats TO service_role;

-- 区分。未ログインはここに来ない。正会員の確認の仕組みができたら 'member' の条件を足す。
CREATE OR REPLACE FUNCTION public.ai_tier_for(p_user_id uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN COALESCE(is_admin, false) OR COALESCE(is_super_admin, false) THEN 'staff' ELSE 'free' END
  FROM profiles WHERE id = p_user_id;
$$;

-- 予約を外し、実際の費用に置き換える。
CREATE OR REPLACE FUNCTION public.ai_settle(p_request public.ai_requests, p_status text, p_cost numeric) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  UPDATE ai_budget_days SET reserved_usd = GREATEST(reserved_usd - p_request.reserved_usd, 0), spent_usd = spent_usd + p_cost
   WHERE jst_date = p_request.jst_date;
  UPDATE ai_requests SET status = p_status WHERE id = p_request.id;
END; $$;

-- 期限の過ぎた記録を消す。消す前に月の合計を作る。
CREATE OR REPLACE FUNCTION public.ai_purge() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_today date := (now() AT TIME ZONE 'Asia/Tokyo')::date; v_cut date; v_req int; v_calls int;
BEGIN
  v_cut := v_today - 90;
  -- 明細が月初から全部そろっている月だけを計算し直す。一部を消した月は、そろっていた時の合計を残す。
  DELETE FROM ai_monthly_stats WHERE month >= v_cut;
  INSERT INTO ai_monthly_stats
  SELECT date_trunc('month', jst_date)::date, channel, tier, COALESCE(model, '不明'),
    CASE WHEN count(DISTINCT user_id) >= 5 THEN count(DISTINCT user_id) END, count(*),
    count(*) FILTER (WHERE counts AND status = 'succeeded'), count(*) FILTER (WHERE status = 'succeeded'), count(*) FILTER (WHERE status <> 'succeeded'),
    sum(attempts), sum(input_tokens), sum(cached_tokens), sum(output_tokens), sum(reasoning_tokens), sum(cost_usd)
  FROM ai_calls WHERE date_trunc('month', jst_date)::date >= v_cut GROUP BY 1,2,3,4;
  DELETE FROM ai_calls WHERE jst_date < v_cut; GET DIAGNOSTICS v_calls = ROW_COUNT;
  DELETE FROM ai_requests WHERE created_at < now() - interval '48 hours' AND status <> 'reserved'; GET DIAGNOSTICS v_req = ROW_COUNT;
  RETURN jsonb_build_object('requests', v_req, 'calls', v_calls);
END; $$;

/* 相談を始めてよいかを決め、最大額を予約する。
   同じ人の判定は順番に、費用の予約は全員で順番に行うので、同時に何件来ても上限を超えない。 */
CREATE OR REPLACE FUNCTION public.claim_ai_call(p_user_id uuid, p_request_id text, p_channel text, p_counts boolean, p_model text, p_max_input int, p_max_output int)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Asia/Tokyo')::date;  -- 日本時間0時で切り替わる
  v_resets timestamptz := ((v_today + 1)::timestamp AT TIME ZONE 'Asia/Tokyo');
  v_tier text; v_lim ai_limits; v_set ai_settings; v_price ai_model_prices; v_day ai_budget_days; v_open ai_requests;
  v_used int; v_calls int; v_minute int; v_reserve numeric; v_total numeric; v_level int; v_id uuid; v_over boolean; v_new_day boolean;
BEGIN
  v_tier := ai_tier_for(p_user_id);
  IF v_tier IS NULL THEN RETURN jsonb_build_object('allowed', false, 'reason', 'unknown_user'); END IF;
  SELECT * INTO STRICT v_lim FROM ai_limits WHERE tier = v_tier;
  SELECT * INTO STRICT v_set FROM ai_settings;

  PERFORM pg_advisory_xact_lock(hashtextextended('ai:' || p_user_id::text, 0));
  -- 同じ依頼が2回届いたら、2回目は送らない。
  IF EXISTS (SELECT 1 FROM ai_requests WHERE user_id = p_user_id AND request_id = p_request_id) THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'duplicate');
  END IF;

  -- 途中で切れた予約は2分で失敗とみなす。費用は分からないので、最大額を使ったことにする。
  FOR v_open IN SELECT * FROM ai_requests WHERE status = 'reserved' AND created_at < now() - interval '2 minutes'
    ORDER BY created_at LIMIT 20 FOR UPDATE SKIP LOCKED LOOP
    PERFORM ai_settle(v_open, 'failed', v_open.reserved_usd);
  END LOOP;

  SELECT count(*) FILTER (WHERE counts AND status IN ('reserved','succeeded')), count(*)
    INTO v_used, v_calls FROM ai_requests WHERE user_id = p_user_id AND jst_date = v_today;
  SELECT count(*) INTO v_minute FROM ai_requests WHERE user_id = p_user_id AND created_at > now() - interval '1 minute';
  v_over := p_counts AND v_used >= v_lim.daily_consults;

  IF v_set.quota_mode = 'enforce' AND v_over THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'daily_limit', 'limit', v_lim.daily_consults, 'remaining', 0, 'resets_at', v_resets);
  END IF;
  IF v_set.abuse_cap AND v_calls >= v_lim.daily_calls THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'daily_limit', 'resets_at', v_resets);
  END IF;
  IF v_set.abuse_cap AND v_minute >= v_lim.per_minute THEN RETURN jsonb_build_object('allowed', false, 'reason', 'rate_limited'); END IF;

  SELECT * INTO v_price FROM ai_model_prices WHERE model = p_model AND effective_from <= v_today ORDER BY effective_from DESC LIMIT 1;
  IF NOT FOUND THEN  -- 単価の無いモデルは、登録済みの一番高い単価の10倍で見積もる
    SELECT p_model, v_today, max(input_usd)*10, max(cached_usd)*10, max(cache_write_usd)*10, max(output_usd)*10 INTO v_price FROM ai_model_prices;
  END IF;
  v_reserve := (p_max_input * GREATEST(v_price.input_usd, v_price.cache_write_usd) + p_max_output * v_price.output_usd) / 1000000;

  INSERT INTO ai_budget_days (jst_date) VALUES (v_today) ON CONFLICT DO NOTHING; v_new_day := FOUND;
  SELECT * INTO v_day FROM ai_budget_days WHERE jst_date = v_today FOR UPDATE;
  v_total := v_day.spent_usd + v_day.reserved_usd + v_reserve;
  v_level := CASE WHEN v_set.force_stop OR v_total > v_set.stop_usd THEN 4 WHEN v_total >= v_set.restrict_usd THEN 3
    WHEN v_total >= v_set.review_usd THEN 2 WHEN v_total >= v_set.notice_usd THEN 1 ELSE 0 END;
  IF v_set.budget_mode = 'off' AND NOT v_set.force_stop THEN v_level := 0; END IF;
  IF v_level > v_day.level THEN UPDATE ai_budget_days SET level = v_level, level_at = now() WHERE jst_date = v_today; END IF;
  IF v_level = 4 AND (v_set.force_stop OR v_set.budget_mode = 'enforce') THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'budget_stopped', 'resets_at', v_resets,
      'alert_level', CASE WHEN v_day.level < 4 THEN 4 END);
  END IF;

  UPDATE ai_budget_days SET reserved_usd = reserved_usd + v_reserve WHERE jst_date = v_today;
  INSERT INTO ai_requests (user_id, request_id, channel, tier, counts, over_quota, reserved_usd, jst_date)
  VALUES (p_user_id, p_request_id, p_channel, v_tier, p_counts, v_over, v_reserve, v_today) RETURNING id INTO v_id;

  -- その日の最初の依頼のときに掃除する。失敗しても相談は止めない。
  IF v_new_day THEN BEGIN PERFORM ai_purge(); EXCEPTION WHEN OTHERS THEN RAISE WARNING 'ai_purge failed: %', SQLSTATE; END; END IF;

  RETURN jsonb_build_object('allowed', true, 'call_id', v_id, 'resets_at', v_resets,
    'mode', CASE WHEN v_level >= 3 AND v_tier = 'free' AND v_set.budget_mode = 'enforce' THEN 'reduced' ELSE 'normal' END,
    'alert_level', CASE WHEN v_level > v_day.level THEN v_level END,
    -- 試算のあいだは、残り回数を利用者に見せない。
    'limit', CASE WHEN v_set.quota_mode = 'enforce' THEN v_lim.daily_consults END,
    'remaining', CASE WHEN v_set.quota_mode = 'enforce' THEN GREATEST(v_lim.daily_consults - v_used - (CASE WHEN p_counts THEN 1 ELSE 0 END), 0) END);
END; $$;

/* 結果を1回だけ書き込み、予約を実際の費用に直す。成功以外は相談の回数に入らない。
   入力にはキャッシュ分、出力には考えた分が最初から含まれるので、二重に足さない。 */
CREATE OR REPLACE FUNCTION public.finish_ai_call(
  p_call_id uuid, p_status text, p_model text, p_attempts int, p_latency_ms int, p_billing text,
  p_input int DEFAULT NULL, p_cached int DEFAULT NULL, p_cache_write int DEFAULT NULL, p_output int DEFAULT NULL, p_reasoning int DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_req ai_requests; v_price ai_model_prices; v_cost numeric; v_known boolean;
BEGIN
  SELECT * INTO v_req FROM ai_requests WHERE id = p_call_id AND status = 'reserved' FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  SELECT * INTO v_price FROM ai_model_prices WHERE model = p_model AND effective_from <= v_req.jst_date ORDER BY effective_from DESC LIMIT 1;
  v_known := FOUND AND p_billing = 'known' AND p_input IS NOT NULL AND p_output IS NOT NULL;
  v_cost := CASE WHEN p_billing = 'none' THEN 0 WHEN v_known THEN
    (GREATEST(p_input - COALESCE(p_cached,0) - COALESCE(p_cache_write,0), 0) * v_price.input_usd
      + COALESCE(p_cached,0) * v_price.cached_usd + COALESCE(p_cache_write,0) * v_price.cache_write_usd
      + p_output * v_price.output_usd) / 1000000
    ELSE v_req.reserved_usd END;
  PERFORM ai_settle(v_req, p_status, v_cost);
  IF (SELECT record_usage FROM ai_settings) THEN
    INSERT INTO ai_calls (id, user_id, channel, tier, counts, over_quota, status, attempts, model, input_tokens, cached_tokens, cache_write_tokens,
      output_tokens, reasoning_tokens, cost_usd, cost_estimated, latency_ms, jst_date, created_at)
    VALUES (v_req.id, v_req.user_id, v_req.channel, v_req.tier, v_req.counts, v_req.over_quota, p_status, p_attempts, p_model, p_input, p_cached, p_cache_write,
      p_output, p_reasoning, v_cost, p_billing <> 'none' AND NOT v_known, p_latency_ms, v_req.jst_date, v_req.created_at);
  END IF;
END; $$;

/* 「もし1日N回に制限したら」の試算。明細から計算するので、Nは後から何通りでも試せる。会員の番号は返さない。 */
CREATE OR REPLACE FUNCTION public.ai_quota_trial(p_days int, p_limits int[] DEFAULT ARRAY[3,5,10,15,30]) RETURNS TABLE (
  daily_limit int, user_days int, users int, users_over int, user_days_over int, consults int, consults_refused int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH d AS (SELECT user_id, jst_date, count(*)::int n FROM ai_calls
    WHERE counts AND status = 'succeeded' AND tier <> 'staff' AND user_id IS NOT NULL
      AND jst_date > (now() AT TIME ZONE 'Asia/Tokyo')::date - p_days GROUP BY 1,2)
  SELECT l, count(d.*)::int, count(DISTINCT user_id)::int, count(DISTINCT user_id) FILTER (WHERE n > l)::int,
    count(*) FILTER (WHERE n > l)::int, COALESCE(sum(n),0)::int, COALESCE(sum(GREATEST(n - l, 0)),0)::int
  FROM unnest(p_limits) l LEFT JOIN d ON true GROUP BY l ORDER BY l;
$$;

/* 期間の集計（90日まで）。1日・7日・30日などを引数で変える。会員の番号は返さない。 */
CREATE OR REPLACE FUNCTION public.ai_cost_summary(p_days int) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH r AS (SELECT * FROM ai_calls WHERE jst_date > (now() AT TIME ZONE 'Asia/Tokyo')::date - p_days),
  u AS (SELECT sum(cost_usd) c FROM r WHERE user_id IS NOT NULL GROUP BY user_id),
  d AS (SELECT jst_date, channel, model, count(*) requests, sum(attempts) api_calls,
      count(*) FILTER (WHERE status='succeeded') succeeded, count(*) FILTER (WHERE status <> 'succeeded') not_answered,
      count(*) FILTER (WHERE status='succeeded' AND counts) consults,
      sum(input_tokens) input, sum(cached_tokens) cached, sum(output_tokens) output, sum(reasoning_tokens) reasoning,
      sum(cost_usd) cost_usd, count(*) FILTER (WHERE cost_estimated) cost_estimated,
      percentile_cont(0.5) WITHIN GROUP (ORDER BY latency_ms) latency_median_ms
    FROM r GROUP BY 1,2,3)
  SELECT jsonb_build_object('days', p_days, 'users', (SELECT count(*) FROM u), 'cost_usd', (SELECT COALESCE(sum(cost_usd),0) FROM r),
    -- 5人未満のときは、個人の使い方が分かってしまうので出さない。
    'per_user', (SELECT CASE WHEN count(*) >= 5 THEN jsonb_build_object('average', avg(c), 'median', percentile_cont(0.5) WITHIN GROUP (ORDER BY c),
      'top10', percentile_cont(0.9) WITHIN GROUP (ORDER BY c), 'top1', percentile_cont(0.99) WITHIN GROUP (ORDER BY c)) END FROM u),
    'daily', (SELECT COALESCE(jsonb_agg(to_jsonb(d) ORDER BY jst_date, channel), '[]') FROM d));
$$;

DO $$ DECLARE f regprocedure; BEGIN
  FOR f IN SELECT p.oid::regprocedure FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace WHERE n.nspname = 'public'
    AND p.proname IN ('ai_tier_for','ai_settle','ai_purge','claim_ai_call','finish_ai_call','ai_quota_trial','ai_cost_summary') LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f);
  END LOOP;
END $$;

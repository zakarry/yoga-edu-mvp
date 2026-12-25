/*
  AIの利用回数の上限と、原価の記録。

  - 会話の中身、質問、回答、健康の情報は保存しない。回数・文字量・費用だけを残す。
  - 書き込みはサーバー（service_role）だけ。利用者は読むことも書くこともできない。
  - 上限の値は暫定。ai_limits / ai_settings の行を変えれば、コードを変えずに直せる。
  - 既存の ai_teacher_llm_usage と claim_ai_teacher_llm_call には触れない（切り戻しのため）。
  - 正会員を見分ける仕組みがまだ無いので、'member' に当てはまる人は今は誰もいない。
*/

CREATE TABLE IF NOT EXISTS public.ai_limits (
  tier text PRIMARY KEY CHECK (tier IN ('guest','free','member','staff')),
  daily_consults int NOT NULL CHECK (daily_consults >= 0),   -- 利用者から見た相談の回数
  daily_calls int NOT NULL CHECK (daily_calls >= 0),         -- 失敗や数えない相談も含めた内部の安全上限
  per_minute int NOT NULL CHECK (per_minute >= 0)
);
INSERT INTO public.ai_limits VALUES
  ('guest', 3, 6, 3), ('free', 5, 15, 5), ('member', 30, 60, 5), ('staff', 200, 400, 20)
ON CONFLICT (tier) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.ai_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  daily_warn_usd numeric NOT NULL DEFAULT 3 CHECK (daily_warn_usd >= 0),   -- 超えたら短い回答に切り替える
  daily_stop_usd numeric NOT NULL DEFAULT 12 CHECK (daily_stop_usd >= 0),  -- 超えたらその日はAIを止める
  force_reduced boolean NOT NULL DEFAULT false,                            -- 手で短い回答に切り替える
  force_stop boolean NOT NULL DEFAULT false                                -- 手で止める
);
INSERT INTO public.ai_settings (id) VALUES (true) ON CONFLICT DO NOTHING;

-- 100万トークンあたりのドル。値上げ・値下げは行を足す（過去の費用は変わらない）。
CREATE TABLE IF NOT EXISTS public.ai_model_prices (
  model text NOT NULL,
  effective_from date NOT NULL,
  input_usd numeric NOT NULL, cached_usd numeric NOT NULL, cache_write_usd numeric NOT NULL, output_usd numeric NOT NULL,
  PRIMARY KEY (model, effective_from)
);
INSERT INTO public.ai_model_prices VALUES ('gpt-6-luna', '2026-12-01', 0.10, 0.01, 0.125, 0.50)
ON CONFLICT DO NOTHING;

CREATE TABLE IF NOT EXISTS public.ai_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,  -- 退会後は、誰のものか分からない費用だけが残る
  request_id text NOT NULL,
  channel text NOT NULL CHECK (channel IN ('web','line')),
  feature text NOT NULL DEFAULT 'teacher',
  tier text NOT NULL,
  counts boolean NOT NULL,                                    -- 相談の回数に入れるか
  status text NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved','succeeded','rejected','failed')),
  attempts int NOT NULL DEFAULT 0,                            -- OpenAIへ実際に送った回数
  model text,
  input_tokens int, cached_tokens int, cache_write_tokens int, output_tokens int, reasoning_tokens int,
  cost_usd numeric,                                           -- 単価や使用量が分からないときは空
  latency_ms int,
  jst_date date NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  UNIQUE (user_id, request_id)
);
CREATE INDEX IF NOT EXISTS ai_calls_user_day ON public.ai_calls (user_id, jst_date);
CREATE INDEX IF NOT EXISTS ai_calls_day ON public.ai_calls (jst_date);

ALTER TABLE public.ai_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_model_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_calls ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.ai_limits, public.ai_settings, public.ai_model_prices, public.ai_calls FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.ai_limits, public.ai_settings, public.ai_model_prices, public.ai_calls TO service_role;

-- 区分。正会員の確認の仕組みができたら、ここに 'member' の条件を足す。
CREATE OR REPLACE FUNCTION public.ai_tier_for(p_user_id uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE WHEN COALESCE(is_admin, false) OR COALESCE(is_super_admin, false) THEN 'staff' ELSE 'free' END
  FROM profiles WHERE id = p_user_id;
$$;

/* 相談を始めてよいかを決め、よければ1件押さえる。
   同じ人の判定は1つずつ順番に行うので、同時に何件来ても上限を超えない。 */
CREATE OR REPLACE FUNCTION public.claim_ai_call(p_user_id uuid, p_request_id text, p_channel text, p_counts boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_today date := (now() AT TIME ZONE 'Asia/Tokyo')::date;  -- 日本時間0時で切り替わる
  v_resets timestamptz := ((v_today + 1)::timestamp AT TIME ZONE 'Asia/Tokyo');
  v_tier text; v_lim ai_limits; v_set ai_settings; v_old ai_calls;
  v_used int; v_calls int; v_minute int; v_cost numeric; v_id uuid; v_mode text := 'normal';
BEGIN
  v_tier := ai_tier_for(p_user_id);
  IF v_tier IS NULL THEN RETURN jsonb_build_object('allowed', false, 'reason', 'unknown_user'); END IF;
  SELECT * INTO STRICT v_lim FROM ai_limits WHERE tier = v_tier;
  SELECT * INTO STRICT v_set FROM ai_settings;

  PERFORM pg_advisory_xact_lock(hashtextextended('ai:' || p_user_id::text, 0));

  -- 途中で切れたままの予約は2分で失敗とみなし、相談の回数を返す。
  UPDATE ai_calls SET status = 'failed', finished_at = now()
   WHERE user_id = p_user_id AND status = 'reserved' AND created_at < now() - interval '2 minutes';

  -- 同じ依頼が2回届いたら、2回目は送らない。
  SELECT * INTO v_old FROM ai_calls WHERE user_id = p_user_id AND request_id = p_request_id;
  IF FOUND THEN RETURN jsonb_build_object('allowed', false, 'reason', 'duplicate'); END IF;

  SELECT count(*) FILTER (WHERE counts AND status IN ('reserved','succeeded')), count(*)
    INTO v_used, v_calls FROM ai_calls WHERE user_id = p_user_id AND jst_date = v_today;
  SELECT count(*) INTO v_minute FROM ai_calls WHERE user_id = p_user_id AND created_at > now() - interval '1 minute';

  IF p_counts AND v_used >= v_lim.daily_consults OR v_calls >= v_lim.daily_calls THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'daily_limit', 'limit', v_lim.daily_consults, 'remaining', 0, 'resets_at', v_resets);
  END IF;
  IF v_minute >= v_lim.per_minute THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'rate_limited');
  END IF;

  SELECT COALESCE(sum(cost_usd), 0) INTO v_cost FROM ai_calls WHERE jst_date = v_today;
  IF v_set.force_stop OR v_cost >= v_set.daily_stop_usd THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'budget_stopped', 'resets_at', v_resets);
  END IF;
  IF v_set.force_reduced OR v_cost >= v_set.daily_warn_usd THEN v_mode := 'reduced'; END IF;

  INSERT INTO ai_calls (user_id, request_id, channel, tier, counts, jst_date)
  VALUES (p_user_id, p_request_id, p_channel, v_tier, p_counts, v_today) RETURNING id INTO v_id;
  RETURN jsonb_build_object('allowed', true, 'call_id', v_id, 'mode', v_mode, 'limit', v_lim.daily_consults,
    'remaining', GREATEST(v_lim.daily_consults - v_used - (CASE WHEN p_counts THEN 1 ELSE 0 END), 0), 'resets_at', v_resets);
END;
$$;

/* 結果を1回だけ書き込む。成功以外は相談の回数に入らない。
   入力にはキャッシュ分、出力には考えた分が最初から含まれるので、二重に足さない。 */
CREATE OR REPLACE FUNCTION public.finish_ai_call(
  p_call_id uuid, p_status text, p_model text, p_attempts int, p_latency_ms int,
  p_input int DEFAULT NULL, p_cached int DEFAULT NULL, p_cache_write int DEFAULT NULL, p_output int DEFAULT NULL, p_reasoning int DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_price ai_model_prices; v_cost numeric;
BEGIN
  SELECT * INTO v_price FROM ai_model_prices WHERE model = p_model AND effective_from <= (now() AT TIME ZONE 'Asia/Tokyo')::date
   ORDER BY effective_from DESC LIMIT 1;
  IF FOUND AND p_input IS NOT NULL AND p_output IS NOT NULL THEN
    v_cost := (GREATEST(p_input - COALESCE(p_cached,0) - COALESCE(p_cache_write,0), 0) * v_price.input_usd
      + COALESCE(p_cached,0) * v_price.cached_usd + COALESCE(p_cache_write,0) * v_price.cache_write_usd
      + p_output * v_price.output_usd) / 1000000;
  END IF;
  UPDATE ai_calls SET status = p_status, model = p_model, attempts = p_attempts, latency_ms = p_latency_ms,
    input_tokens = p_input, cached_tokens = p_cached, cache_write_tokens = p_cache_write, output_tokens = p_output,
    reasoning_tokens = p_reasoning, cost_usd = v_cost, finished_at = now()
  WHERE id = p_call_id AND model IS NULL;
END;
$$;

/* 期間の集計。1日・7日・30日などを引数で変える。会員の番号は返さない。 */
CREATE OR REPLACE FUNCTION public.ai_cost_summary(p_days int) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH r AS (SELECT * FROM ai_calls WHERE jst_date > (now() AT TIME ZONE 'Asia/Tokyo')::date - p_days),
  u AS (SELECT sum(COALESCE(cost_usd,0)) c FROM r WHERE user_id IS NOT NULL GROUP BY user_id),
  d AS (SELECT jst_date, channel, model, count(*) requests, sum(attempts) api_calls,
      count(*) FILTER (WHERE status='succeeded') succeeded, count(*) FILTER (WHERE status IN ('failed','rejected')) not_answered,
      count(*) FILTER (WHERE status='succeeded' AND counts) consults,
      sum(input_tokens) input, sum(cached_tokens) cached, sum(output_tokens) output, sum(reasoning_tokens) reasoning,
      sum(cost_usd) cost_usd, count(*) FILTER (WHERE attempts > 0 AND cost_usd IS NULL) cost_unknown,
      percentile_cont(0.5) WITHIN GROUP (ORDER BY latency_ms) latency_median_ms
    FROM r GROUP BY 1,2,3)
  SELECT jsonb_build_object('days', p_days, 'users', (SELECT count(*) FROM u),
    'cost_usd', (SELECT COALESCE(sum(cost_usd),0) FROM r),
    -- 5人未満のときは、個人の使い方が分かってしまうので出さない。
    'per_user', (SELECT CASE WHEN count(*) >= 5 THEN jsonb_build_object('average', avg(c), 'median', percentile_cont(0.5) WITHIN GROUP (ORDER BY c),
      'top10', percentile_cont(0.9) WITHIN GROUP (ORDER BY c), 'top1', percentile_cont(0.99) WITHIN GROUP (ORDER BY c)) END FROM u),
    'daily', (SELECT COALESCE(jsonb_agg(to_jsonb(d) ORDER BY jst_date, channel), '[]') FROM d));
$$;

REVOKE ALL ON FUNCTION public.ai_tier_for(uuid), public.claim_ai_call(uuid,text,text,boolean),
  public.finish_ai_call(uuid,text,text,int,int,int,int,int,int,int), public.ai_cost_summary(int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_tier_for(uuid), public.claim_ai_call(uuid,text,text,boolean),
  public.finish_ai_call(uuid,text,text,int,int,int,int,int,int,int), public.ai_cost_summary(int) TO service_role;

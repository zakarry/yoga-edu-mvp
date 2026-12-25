/* LINEから同じイベントが2回届いたことを見分けるための表。番号と時刻だけを持ち、誰の何の発言かは持たない。
   48時間より古い行は purge_line_webhook_events() で消す。 */
CREATE TABLE IF NOT EXISTS public.line_webhook_events (
  event_id text PRIMARY KEY,
  received_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS line_webhook_events_received ON public.line_webhook_events (received_at);
ALTER TABLE public.line_webhook_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.line_webhook_events FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.line_webhook_events TO service_role;

CREATE OR REPLACE FUNCTION public.purge_line_webhook_events() RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v int;
BEGIN
  DELETE FROM line_webhook_events WHERE received_at < now() - interval '48 hours';
  GET DIAGNOSTICS v = ROW_COUNT; RETURN v;
END; $$;
REVOKE ALL ON FUNCTION public.purge_line_webhook_events() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_line_webhook_events() TO service_role;

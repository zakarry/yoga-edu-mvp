-- 実践のあとの一言フィードバック。
-- 「ちょうどよかった / 少しきつかった / 物足りなかった」を記録に残し、
-- 次に出す実践の長さや強さを合わせていくための手がかりにする。
-- 体調や気分ではなく、その実践が合っていたかどうかだけを持つ。
-- 任意回答なので null を許す。既存の記録は null のまま。
alter table public.practice_logs
  add column if not exists fit text;

alter table public.practice_logs
  drop constraint if exists practice_logs_fit_check;

alter table public.practice_logs
  add constraint practice_logs_fit_check
  check (fit is null or fit in ('just_right', 'too_hard', 'too_easy'));

comment on column public.practice_logs.fit is
  '実践後の一言フィードバック: just_right / too_hard / too_easy。任意。';

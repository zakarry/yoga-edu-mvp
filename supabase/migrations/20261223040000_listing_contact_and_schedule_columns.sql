-- 第4段階B：掲載の「申し込める」「連絡できる」を、行の列として持つ。
--
-- 2026-12-23 適用済み（承認：理事長。Supabase の SQL Editor から本番に実行）。
-- 適用後の確認：列はすべて追加、受付状況は全件「要相談」、
-- 写真のファイル名は0件、制約6つが有効。掲載の表示と通信に異常なし。
--
-- なぜ列にするか：
--   いまイベントの開催時刻・会場・参加費・定員・申込URLは payload.formValues
--   （入力の控え）から読んでいる。控えは自由な形なので、空文字も、時刻でない
--   文字列も、http で始まらないURLもそのまま入る。申込リンクは押させるものなので、
--   形を決めて入口で止める。
--
-- 当てる順番：
--   1) このSQLを実行する（列を足して、控えから値を写す）
--   2) そのあとアプリ側の変更をマージする（列を読む・保存する）
--   逆にすると、列がまだ無い間だけ画面から値が消える。
--   この順なら、1と2のあいだも控えから読めているので画面は変わらない。

begin;

-- ============================================================
-- 1) イベント：申し込みに要る項目
-- ============================================================
alter table public.events
  add column if not exists place      text,
  add column if not exists start_time time,
  add column if not exists end_time   time,
  add column if not exists price      text,
  add column if not exists capacity   integer,
  add column if not exists apply_url  text,
  add column if not exists website_url text,
  add column if not exists sns_url     text;

-- 控え（payload.formValues）から写す。
-- 空文字は null にする（「未登録」と「空文字」を画面で区別できるように）。
update public.events set
  place       = nullif(btrim(payload->'formValues'->>'place'), ''),
  price       = nullif(btrim(payload->'formValues'->>'price'), ''),
  -- URLは http(s) で始まるものだけ写す。そうでない値は列に入れない。
  -- 控え（payload.formValues）には元のまま残るので、本人が直すときに見える。
  apply_url   = case when btrim(payload->'formValues'->>'applyUrl')   ~ '^https?://'
                     then btrim(payload->'formValues'->>'applyUrl') end,
  website_url = case when btrim(payload->'formValues'->>'websiteUrl') ~ '^https?://'
                     then btrim(payload->'formValues'->>'websiteUrl') end,
  sns_url     = case when btrim(payload->'formValues'->>'snsUrl')     ~ '^https?://'
                     then btrim(payload->'formValues'->>'snsUrl') end,
  -- 時刻は HH:MM か HH:MM:SS のときだけ入れる。そうでなければ null。
  start_time  = case when payload->'formValues'->>'startTime' ~ '^\d{1,2}:\d{2}(:\d{2})?$'
                     then (payload->'formValues'->>'startTime')::time end,
  end_time    = case when payload->'formValues'->>'endTime' ~ '^\d{1,2}:\d{2}(:\d{2})?$'
                     then (payload->'formValues'->>'endTime')::time end,
  -- 定員は数字だけのときに入れる。
  capacity    = case when payload->'formValues'->>'capacity' ~ '^\d+$'
                     then (payload->'formValues'->>'capacity')::integer end
where payload ? 'formValues'
  -- 一度だけ写す。二度目からは何もしない（あとで直した値を控えで上書きしないため）。
  and place is null and start_time is null and end_time is null and price is null
  and capacity is null and apply_url is null and website_url is null and sns_url is null;

-- 形が合わなくて列に入れられなかったURLがあれば、件数を知らせる。
-- （値は控えに残っている。画面には「未登録」と出る）
do $$
declare n integer;
begin
  select count(*) into n from public.events
  where payload ? 'formValues'
    and (btrim(coalesce(payload->'formValues'->>'applyUrl',''))   <> '' and apply_url   is null
      or btrim(coalesce(payload->'formValues'->>'websiteUrl','')) <> '' and website_url is null
      or btrim(coalesce(payload->'formValues'->>'snsUrl',''))     <> '' and sns_url     is null);
  if n > 0 then
    raise notice '形が合わず列に入れなかったURLを持つイベント: % 件（控えには残っています）', n;
  end if;
end $$;

-- ============================================================
-- 2) クラブ：公開の連絡の入口
--    （いまクラブには公開リンクの欄も列も無く、見た人が連絡できない）
-- ============================================================
alter table public.clubs
  add column if not exists website_url text,
  add column if not exists sns_url     text,
  add column if not exists booking_url text;

-- ============================================================
-- 3) 受付状況
--    初期値は「要相談」。「受付中」を既定にすると、実際には受け付けていない
--    掲載まで受付中になってしまう（2026-12-23 理事長判断）。
--    イベントは開催日と定員で決まるので、ここには含めない。
-- ============================================================
do $$
declare t text;
begin
  foreach t in array array['teachers','schools','clubs'] loop
    execute format(
      'alter table public.%I add column if not exists accepting_status text not null default %L',
      t, '要相談');
    execute format(
      'alter table public.%I drop constraint if exists %I',
      t, t || '_accepting_status_check');
    execute format(
      'alter table public.%I add constraint %I check (accepting_status in (%L, %L, %L))',
      t, t || '_accepting_status_check', '受付中', '要相談', '募集していない');
  end loop;
end $$;

-- ============================================================
-- 4) URLの形を入口で止める
--    押させるリンクなので、http(s) で始まらないものは入れない。
--    （先生・スクールの既存のURL列には、この確認がまだ無い。別途そろえる）
-- ============================================================
do $$
declare r record;
begin
  for r in
    select 'events'::text as tbl, unnest(array['apply_url','website_url','sns_url']) as col
    union all
    select 'clubs', unnest(array['website_url','sns_url','booking_url'])
  loop
    execute format('alter table public.%I drop constraint if exists %I', r.tbl, r.tbl || '_' || r.col || '_check');
    execute format(
      'alter table public.%I add constraint %I check (%I is null or %I ~ ''^https?://'')',
      r.tbl, r.tbl || '_' || r.col || '_check', r.col, r.col);
  end loop;
end $$;

alter table public.events drop constraint if exists events_capacity_check;
alter table public.events add constraint events_capacity_check
  check (capacity is null or capacity > 0);

-- ============================================================
-- 5) 使われていない写真のファイル名を、公開の行から消す
--    写真を保存する仕組みは無く、入力欄も外してある。
--    当時のファイル名だけが公開の行に残っている（2026-12-23 理事長判断で削除）。
-- ============================================================
update public.teachers
set payload = payload #- '{formValues,photo}'
where payload->'formValues' ? 'photo';

update public.schools set payload = payload #- '{formValues,photo}' where payload->'formValues' ? 'photo';
update public.events  set payload = payload #- '{formValues,photo}' where payload->'formValues' ? 'photo';
update public.clubs   set payload = payload #- '{formValues,photo}' where payload->'formValues' ? 'photo';

commit;

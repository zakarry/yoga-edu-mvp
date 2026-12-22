-- 2026-12-22: 掲載に市区町村を足す。任意。
--
-- 先生の掲載は都道府県しか持っていなかった。地図のピンは県庁所在地に立つため、
-- 小田原の先生も横浜に立つ。ピンが正確な場所に見えてしまう。
--
-- まずは文字として受けて、一覧と詳細に出す。座標は変えない（市区町村から座標を
-- 出すには Geocoding が要るので、掲載が増えてから）。
-- スクールには「所在地」、イベントには「開催場所」が既にあるので足さない。
alter table public.teachers add column if not exists city text;
alter table public.schools  add column if not exists city text;
alter table public.events   add column if not exists city text;
alter table public.clubs    add column if not exists city text;

comment on column public.teachers.city is
  '市区町村（任意）。公開される。都道府県だけでは場所が伝わらないため。';

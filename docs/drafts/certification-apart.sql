-- 同じ試験に一緒に出さない問題の組（2026-12-27）。certification-parties.sql のあとに当てる。本番のDBには当てていない。
-- 形は [["問題の番号","問題の番号"], ...]。承認した方針は書き換えられないので、組を変えるときは新しい版の方針を足す。
alter table public.cert_policies add column apart jsonb not null default '[]' check (jsonb_typeof(apart) = 'array');

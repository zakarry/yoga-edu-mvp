-- 2026-12-22 適用済み（承認：理事長）。
-- 12月17日に作った控えの表が、保護なしで公開APIから読み書きできる状態だった。
-- 表と中身は残し、外からの入口だけ閉じる。経緯は docs/DATA_DECISIONS.md。
alter table public.privacy_settings_backup_20261217 enable row level security;
revoke all on public.privacy_settings_backup_20261217 from anon, authenticated;

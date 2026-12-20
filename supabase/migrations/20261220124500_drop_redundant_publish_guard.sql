-- 2026-12-20: 重複した公開フラグの番人を落とす。
--
-- 20261220090000 で keep_is_published_for_admin_only を足したが、既に
-- guard_listing_moderation（BEFORE INSERT OR UPDATE）が同じことをしていた。
-- そちらは管理者以外の更新で is_published に加えて verified と profile_id も
-- 元に戻すので、守りとしては既存のほうが広い。既存を調べずに足したのが誤りだった。
--
-- 20261220090000 の削除ポリシーと、掲載を消したときに連絡先も消すトリガー
-- （delete_listing_contact_on_listing_delete）は必要なので、そのまま残す。

drop trigger if exists teachers_keep_is_published on public.teachers;
drop trigger if exists schools_keep_is_published on public.schools;
drop trigger if exists events_keep_is_published on public.events;
drop trigger if exists clubs_keep_is_published on public.clubs;
drop function if exists public.keep_is_published_for_admin_only();

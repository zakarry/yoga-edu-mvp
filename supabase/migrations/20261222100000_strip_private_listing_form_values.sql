-- 2026-12-22 適用済み（承認：理事長。Supabase の SQL Editor から実行）。
-- 2026-12-22 緊急：掲載の行（公開）の payload.formValues に、「運営のみ／公開されません」と
-- 説明しているメール・電話が入っており、公開APIから読めた。
-- 連絡先は listing_contacts（本人と運営だけが読める）に別に保存済みなので、控えからは外す。

-- 1) 公開名と違う本名は、運営用の表へ移してから控えから外す
update public.listing_contacts c
set representative_name = t.payload->'formValues'->>'name'
from public.teachers t
where c.listing_type = 'teacher' and c.listing_id = t.id
  and c.representative_name is null
  and coalesce(t.payload->'formValues'->>'activityName','') <> ''
  and t.payload->'formValues'->>'name' is distinct from t.payload->'formValues'->>'activityName';

update public.teachers
set payload = payload #- '{formValues,name}'
where coalesce(payload->'formValues'->>'activityName','') <> ''
  and payload->'formValues'->>'name' is distinct from payload->'formValues'->>'activityName';

-- 2) 番人：保存のたびに、控えから非公開の項目を外す
create or replace function public.strip_private_listing_form_values()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.payload ? 'formValues' then
    new.payload := new.payload
      #- '{formValues,contactEmail}' #- '{formValues,contactPhone}'
      #- '{formValues,representative}' #- '{formValues,contact}';
  end if;
  return new;
end $$;

revoke all on function public.strip_private_listing_form_values() from public, anon, authenticated;

drop trigger if exists strip_private_form_values on public.teachers;
create trigger strip_private_form_values before insert or update on public.teachers
  for each row execute function public.strip_private_listing_form_values();
drop trigger if exists strip_private_form_values on public.schools;
create trigger strip_private_form_values before insert or update on public.schools
  for each row execute function public.strip_private_listing_form_values();
drop trigger if exists strip_private_form_values on public.events;
create trigger strip_private_form_values before insert or update on public.events
  for each row execute function public.strip_private_listing_form_values();
drop trigger if exists strip_private_form_values on public.clubs;
create trigger strip_private_form_values before insert or update on public.clubs
  for each row execute function public.strip_private_listing_form_values();

-- 3) 既存の行に番人を通す
update public.teachers set payload = payload where payload ? 'formValues';
update public.schools  set payload = payload where payload ? 'formValues';
update public.events   set payload = payload where payload ? 'formValues';
update public.clubs    set payload = payload where payload ? 'formValues';

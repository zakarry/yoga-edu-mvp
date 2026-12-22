-- 2026-12-22: 掲載を消せない不具合。
--
-- teacher_relationships.teacher_id が ON DELETE RESTRICT で teachers を掴んでいたため、
-- 誰か1人でも My Teacher に登録していると、その掲載は削除できなかった。
-- そのせいで、(1) 先生の退会が「掲載(teachers)を消せませんでした」で止まる、
-- (2) 先生が自分の掲載を消せない、(3) 運営が問題のある掲載を消せない。
--
-- 掲載が消えた先生との関係は、指す先が無くなる（teacher_id は NOT NULL なので残せない）。
-- 掲載の削除に追従して消す。生徒のカルテからは、その先生の記録が消える。
alter table public.teacher_relationships
  drop constraint if exists teacher_relationships_teacher_id_fkey;

alter table public.teacher_relationships
  add constraint teacher_relationships_teacher_id_fkey
  foreign key (teacher_id) references public.teachers(id) on delete cascade;

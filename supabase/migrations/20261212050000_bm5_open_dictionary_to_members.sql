-- 呼吸図鑑（呼吸マネージャー検定 第5版の知識87項目）をログインした会員に公開する。
-- 2026-12-12 理事長の承認（「B：87項目を会員に公開する」）。
-- 会員に見せるのは図鑑が使う列だけ（編集メモ・課題番号などは管理者のみのまま）。未ログイン（anon）には出さない。

create policy bm5_member_select_knowledge on breath_manager_v5.bm5_knowledge
  for select to authenticated using (true);
create policy bm5_member_select_passages on breath_manager_v5.bm5_passages
  for select to authenticated using (true);
create policy bm5_member_select_catalog on breath_manager_v5.bm5_catalog
  for select to authenticated using (true);

revoke all on public.bm5_knowledge_view from authenticated;
grant select (knowledge_id, title, answer_short, answer_detail, category_id, tags, example_questions, source_passage_ids)
  on public.bm5_knowledge_view to authenticated;

revoke all on public.bm5_passages_view from authenticated;
grant select (passage_id, source_id, chapter, section_label, content, page_label)
  on public.bm5_passages_view to authenticated;

revoke all on public.bm5_catalog_view from authenticated;
grant select (catalog_id, name, aliases, category_id)
  on public.bm5_catalog_view to authenticated;

-- The views run as the caller, so the base tables get the same column limits.
revoke select on breath_manager_v5.bm5_knowledge from authenticated;
grant select (knowledge_id, title, answer_short, answer_detail, category_id, tags, example_questions, source_passage_ids)
  on breath_manager_v5.bm5_knowledge to authenticated;
revoke select on breath_manager_v5.bm5_passages from authenticated;
grant select (passage_id, source_id, chapter, section_label, content, page_label)
  on breath_manager_v5.bm5_passages to authenticated;
revoke select on breath_manager_v5.bm5_catalog from authenticated;
grant select (catalog_id, name, aliases, category_id)
  on breath_manager_v5.bm5_catalog to authenticated;

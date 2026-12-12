-- A security_invoker view checks every column it lists on the base table, so column grants there block the view.
-- The breath_manager_v5 schema is not exposed by the API (only public), so members still read only the view columns granted.
grant select on breath_manager_v5.bm5_knowledge to authenticated;
grant select on breath_manager_v5.bm5_passages to authenticated;
grant select on breath_manager_v5.bm5_catalog to authenticated;

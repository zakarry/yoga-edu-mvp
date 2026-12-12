-- 新しく会員登録した方は、自分の記録がカルテに残る状態から始まります（理事長承認 2026-12-13）。
-- 変えるのは「これから作られる行」の既定値だけです。いまの会員の設定は書き換えません（UPDATE は行いません）。
-- 要配慮個人情報（身体状態）、第三者提供（リアル先生との共有）、統計・サービス改善、AIモデルの学習は、
-- これまでどおり既定でオフのままです。
alter table public.privacy_settings alter column save_diagnosis set default true;
alter table public.privacy_settings alter column save_practice_history set default true;
alter table public.privacy_settings alter column allow_ai_memory set default true;

-- 2026-12-21: これから登録する会員だけ、「統計・サービス改善への利用」を初期ONにする。
--
-- 既存の会員（この時点で75人）は、初期OFFの説明を読んで登録している。
-- 既定値を変えても既存の行は変わらないので、彼らの設定はそのまま。
-- 遡って変えることはしない。
--
-- モデル学習（allow_model_training）はOFFのまま。こちらは約束の重さが違う。
--
-- 退会のときに匿名で残すかどうかは、この設定を見て決める（delete-account）。

alter table public.privacy_settings
  alter column allow_analytics set default true;

comment on column public.privacy_settings.allow_analytics is
  '統計・サービス改善への利用。2026-12-21以降に登録した会員は初期ON。それ以前の会員は初期OFFのまま。設定画面でいつでも変えられる。';

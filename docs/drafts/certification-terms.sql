-- 料金・期限・割引・返金の、試験用の仮設定にそろえるための追加（2026-12-29）。certification-reconcile.sql のあとに当てる。本番のDBには当てていない。
-- 正式な料金・規約・制度の決定ではない。

-- 受験期限は、支払いが済んだ日の翌日を1日目として、最終日の23時59分（日本時間）まで。
alter table public.cert_products alter column expiry_rule set default 'day_end';
-- 正会員の価格は、申込みのたびに、その時点の会員資格と会費で決める。1人1回に限るときだけ true にする。
alter table public.cert_member_rules alter column once_per_person set default false;

-- 返金が失敗した記録。お金は戻っていないので、注文は「支払い済み」に戻し、もう一度返すか、受験できる状態に戻す。
alter table public.cert_orders
  add column refund_tries int not null default 0 check (refund_tries >= 0),   -- 返金をやり直した回数。決済会社へ、前とは別の依頼として送るため
  add column refund_failed_at timestamptz,
  add column refund_failed_ref text;                                         -- 失敗した決済の番号。二重に払われた分のこともある

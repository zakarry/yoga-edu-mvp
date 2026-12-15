# yogai.net を Bolt から Cloudflare Workers へ移す

2026-12-15 作成。基準main `88d21cd`。

Boltの役目は「GitHubのmainを取り込んでNetlifyに載せる公開ボタン」だけになっている。
これをCloudflare Workersに置き換えて、mainにマージしたら自動で本番に出るようにする。
コード（GitHub）、データ（Supabase）、ドメイン（お名前.com）の持ち主は変わらない。

## 0. なぜ Pages ではなく Workers か

Cloudflare公式の Best practices に「新しくプロジェクトを始めるなら、PagesではなくWorkersを使う」と
明記されている。Pagesも引き続き動くが、新機能はWorkers側に入る。
https://developers.cloudflare.com/workers/best-practices/

費用は変わらない。Workersの料金ページに「静的ファイルへのリクエストは無料・無制限」とあり、
課金対象は自分で書いたプログラム（Worker）が呼ばれたときだけ。
この移行ではプログラムを一切置かない（`wrangler.jsonc` に `main` を書かない）ので、0円のまま。
https://developers.cloudflare.com/workers/platform/pricing/

## 1. 移行前のDNS記録（戻すときの基準）

2026-12-15 12:40 JST、`dns.google` で確認した yogai.net の全レコード。
ネームサーバー: `ns-rs1.gmoserver.jp` / `ns-rs2.gmoserver.jp`（GMO）

| 名前 | 種類 | 値 | 移行後 |
|---|---|---|---|
| yogai.net | A | 75.2.60.5 | **変える**（Cloudflareへ） |
| www.yogai.net | CNAME | site-dns.bolt.host. | **変える**（Cloudflareへ） |
| yogai.net | MX | 10 mail1025.onamae.ne.jp. | そのまま |
| mail.yogai.net | A | 160.251.148.174 | そのまま |
| yogai.net | TXT | `v=spf1 include:_spf.onamae.ne.jp ~all` | そのまま |
| default._domainkey.yogai.net | TXT | `v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA16RLm1sxhwnsOAHDSY+Ctuma+KWvo/+yBaLz4RtLACnURZdPWIntB32QxLQBg8Snuicqw9LSQA/DkJ+HBnquaWLWhdHYBugPwC2w4EjIPracac6uc+XTdW5pGg9pn79qe8NEaSInGgHPICBofAuCAkppD1qhFNmXE5lfMcvG9Zkz9ejv6EqKCgad1Jp5O9Plhoj/pj0a/rg7g2K5QUay6IUVCqrdk5LMnhSO5xLZCQFu6VU3VC4a/OudBeTYXtGggDSRPvAiMiRwcAUmBdZfcmda1wiApoSemJTm8pSMxJusvtjJIsUGQb7WbAWf3KssxRrHMDZlLnMy2MiDADOXjwIDAQAB` | そのまま |

存在しないことを確認済み: CAA、DMARC(`_dmarc`)、ワイルドカード、
pop / smtp / imap / webmail / cpanel / rs / lp / shop / info / blog / api / ftp / autodiscover。

**メールが止まる原因になるのは、MX・mail・SPF・DKIMの4件。移行時にこの4件をそのまま写す。**

## 2. ビルドの設定（Workers Builds）

ダッシュボードの Settings > Build。

| 項目 | 値 |
|---|---|
| ビルドコマンド | `npm run build` |
| デプロイコマンド | `npx wrangler deploy`（既定のまま） |
| ルートディレクトリ | （空欄） |
| 本番ブランチ | `main` |

- **Worker名は `yogai`。`wrangler.jsonc` の `name` と一致させる。違うとビルドが失敗する。**
- Nodeのバージョンは `.nvmrc`（22）で指定している。効かない場合はビルド変数 `NODE_VERSION` に `22` を入れる。
- main以外のブランチは自動でプレビューが作られ、本番には出ない。

## 3. 環境変数は「ビルド変数」に入れる（ここを間違えると全部動かない）

Cloudflareには2種類ある。

- **ビルド変数（Build variables and secrets）** … ビルド中に使われる。`VITE_` で始まるものは**必ずこちら**。
- **実行時の変数（Variables and Secrets）** … 動いているWorkerが読む。このサイトはWorkerを置かないので**使わない**。

Viteは**ビルドのときに** `VITE_` の値をJavaScriptに埋め込む。実行時の変数に入れても読まれず、
Supabaseにつながらないサイトができあがる（ログイン・診断の保存・掲載がすべて失敗する）。

設定場所: Workers & Pages → 対象のWorker → Settings → Build → Build variables and secrets。
本番とプレビューの両方に入れる。値はBoltの環境変数画面、またはSupabaseの管理画面から写す。
**このファイルに鍵の値は書かない。**

| 変数名 | 値 | どこから |
|---|---|---|
| `VITE_SUPABASE_URL` | `https://ouusipzfgdvspkkgopgu.supabase.co` | 公開情報 |
| `VITE_SUPABASE_ANON_KEY` | （写す） | Supabase → Project Settings → API Keys の publishable / anon |
| `VITE_LINE_LIFF_ID` | `2011544150-dpYIsAbE` | 公開情報 |
| `VITE_AI_TEACHER_LLM_ENABLED` | `true` | 本番の現状がtrue |

`VITE_AI_TEACHER_TEST_FUNCTION` は開発用。本番には設定しない。

### 設定しないとどうなるか
- `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` なし → ログイン・診断の保存・掲載がすべて動かない
- `VITE_LINE_LIFF_ID` なし → LINEアプリ内からのログインが動かない（通常のLINEログインは動く）
- `VITE_AI_TEACHER_LLM_ENABLED` なし → AI先生の「この実践について」の解説が出ない

## 4. 仮アドレスで試すときに必要な3つの設定

仮アドレス（`◯◯.workers.dev` など）では、ログインの戻り先が yogai.net と違うため、
3か所に仮アドレスを登録しないとログインが試せない。**確認が終わったら元に戻す。**

| どこ | 何を | 対象 |
|---|---|---|
| Supabase → Authentication → URL Configuration → Redirect URLs | 仮アドレスを追加 | Googleログイン（`signInWithOAuth` の `redirectTo: window.location.origin`、`src/lib/auth.ts`） |
| Supabase → Edge Functions → line-auth の環境変数 `LINE_AUTH_EXTRA_ORIGINS` | 仮アドレスを追加 | LINEログイン（`supabase/functions/line-auth/redirect.ts` の許可一覧） |
| LINE Developers → LIFF | エンドポイントURL | LINEアプリ内からの起動。仮アドレスで試さないなら変更不要 |

メールアドレス＋パスワードのログインは戻り先を使わないので、設定なしで試せる。

## 5. URLの形

このサイトのURLはすべて `yogai.net/?entry=◯◯` の形で、パスは `/` しか使わない
（`src/App.tsx` のURL同期は `window.location.pathname` をそのまま使う）。
そのため `wrangler.jsonc` に `not_found_handling` を設定していない（未知のパスは404）。
現状のBolt/Netlifyも未知のパスには404を返しており、挙動を変えない。

## 6. 手順

1. Cloudflareのアカウントを作る。
2. Workers & Pages → Create application → GitHub → `zakarry/yoga-edu-mvp` を選ぶ。Worker名は `yogai`。
3. 上記2章のビルド設定と、3章のビルド変数を入れる。
4. 仮アドレスで公開される。**この時点で本番 yogai.net は一切変わらない。**
5. 4章の3か所に仮アドレスを登録する。
6. 仮アドレスで確認:
   表示 / メール会員登録・ログイン / Googleログイン / LINEログイン / 診断と保存 /
   今日の実践の音声 / 電車yoga / ムドラ / 掲載申請 / カルテに記録が残り再訪で戻ること。
7. CloudflareにDNSを移す。Cloudflareが既存レコードを読み込むので、
   **1章の表の4件（MX・mail・SPF・DKIM）が正しく入っているかを1件ずつ照合する。**
8. GMO（お名前.com）でネームサーバーをCloudflareのものに変更する。
9. Workerに `yogai.net` と `www.yogai.net` を割り当てる。
10. 切り替え後の確認: サイト、**メールの送受信**、ログイン一式、共有時の表示。
11. 4章で足した仮アドレスの設定を外す。
12. Boltはすぐ解約せず残す。問題があればGMOでネームサーバーを元に戻せば復旧する。

## 7. 戻し方

- 切り替え直後に問題が出た場合: GMOでネームサーバーを `ns-rs1.gmoserver.jp` / `ns-rs2.gmoserver.jp` に戻す。
  1章の表のレコードに戻るので、Boltの公開に戻る。
- 反映には数分〜数時間かかる。
- デプロイが突然失敗するようになった場合は、`npx wrangler deploy` が毎回最新のwranglerを取ってくるため。
  `package.json` にwranglerをバージョン指定で追加して固定する。

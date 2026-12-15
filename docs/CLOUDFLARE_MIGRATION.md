# yogai.net を Bolt から Cloudflare Pages へ移す

2026-12-15 作成。基準main `88d21cd`。

Boltの役目は「GitHubのmainを取り込んでNetlifyに載せる公開ボタン」だけになっている。
これをCloudflare Pagesに置き換えて、mainにマージしたら自動で本番に出るようにする。
コード（GitHub）、データ（Supabase）、ドメイン（お名前.com）の持ち主は変わらない。

## 1. 移行前のDNS記録（戻すときの基準）

2026-12-15 12:40 JST、`dns.google` で確認した yogai.net の全レコード。
ネームサーバー: `ns-rs1.gmoserver.jp` / `ns-rs2.gmoserver.jp`（GMO）

| 名前 | 種類 | 値 | 移行後 |
|---|---|---|---|
| yogai.net | A | 75.2.60.5 | **変える**（Cloudflare Pagesへ） |
| www.yogai.net | CNAME | site-dns.bolt.host. | **変える**（Cloudflare Pagesへ） |
| yogai.net | MX | 10 mail1025.onamae.ne.jp. | そのまま |
| mail.yogai.net | A | 160.251.148.174 | そのまま |
| yogai.net | TXT | `v=spf1 include:_spf.onamae.ne.jp ~all` | そのまま |
| default._domainkey.yogai.net | TXT | `v=DKIM1; k=rsa; p=MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA16RLm1sxhwnsOAHDSY+Ctuma+KWvo/+yBaLz4RtLACnURZdPWIntB32QxLQBg8Snuicqw9LSQA/DkJ+HBnquaWLWhdHYBugPwC2w4EjIPracac6uc+XTdW5pGg9pn79qe8NEaSInGgHPICBofAuCAkppD1qhFNmXE5lfMcvG9Zkz9ejv6EqKCgad1Jp5O9Plhoj/pj0a/rg7g2K5QUay6IUVCqrdk5LMnhSO5xLZCQFu6VU3VC4a/OudBeTYXtGggDSRPvAiMiRwcAUmBdZfcmda1wiApoSemJTm8pSMxJusvtjJIsUGQb7WbAWf3KssxRrHMDZlLnMy2MiDADOXjwIDAQAB` | そのまま |

下記は存在しないことを確認済み: CAA、DMARC(`_dmarc`)、ワイルドカード、
pop / smtp / imap / webmail / cpanel / rs / lp / shop / info / blog / api / ftp / autodiscover。

**メールが止まる原因になるのは、MX・mail・SPF・DKIMの4件。移行時にこの4件をそのまま写す。**

## 2. Cloudflare Pages のビルド設定

| 項目 | 値 |
|---|---|
| フレームワーク | Vite |
| ビルドコマンド | `npm run build` |
| 出力ディレクトリ | `dist` |
| ルートディレクトリ | （空欄） |
| 本番ブランチ | `main` |

Nodeのバージョンは `.nvmrc`（22）で指定している。

## 3. 環境変数（Cloudflare Pages に設定する）

本番とプレビューの両方に設定する。値はBoltの環境変数画面、またはSupabaseの管理画面から写す。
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

## 4. URLの形

このサイトのURLはすべて `yogai.net/?entry=◯◯` の形で、パスは `/` しか使わない
（`src/App.tsx` のURL同期は `window.location.pathname` をそのまま使う）。
そのためSPA用の書き換え設定（`_redirects` の `/* /index.html 200`）は不要。
現状のBolt/Netlifyも未知のパスには404を返しており、挙動を変えない。

## 5. 手順

1. Cloudflareのアカウントを作り、GitHubの `zakarry/yoga-edu-mvp` をPagesに接続する。上記のビルド設定と環境変数を入れる。
2. 仮アドレス（`◯◯.pages.dev`）で公開される。**この時点で本番 yogai.net は一切変わらない。**
3. 仮アドレスを `LINE_AUTH_EXTRA_ORIGINS`（Supabase Edge Functionの環境変数）に追加し、仮アドレスでもLINEログインを試せるようにする。確認が終わったら外す。
4. 仮アドレスで確認: 表示 / 会員登録・ログイン / LINEログイン / 診断と保存 / 今日の実践の音声 / 電車yoga / 掲載申請 / カルテ。
5. CloudflareにDNSを移す。Cloudflareが既存レコードを読み込むので、**上の表の4件（MX・mail・SPF・DKIM）が正しく入っているかを1件ずつ照合する**。
6. GMO（お名前.com）でネームサーバーをCloudflareのものに変更する。
7. Cloudflare Pagesに `yogai.net` と `www.yogai.net` を割り当てる。
8. 切り替え後の確認: サイト、**メールの送受信**、LINEログイン、共有時の表示。
9. Boltはすぐ解約せず残す。問題があればGMOでネームサーバーを元に戻せば復旧する。

## 6. 戻し方

- 切り替え直後に問題が出た場合: GMOでネームサーバーを `ns-rs1.gmoserver.jp` / `ns-rs2.gmoserver.jp` に戻す。
  上の表のレコードに戻るので、Boltの公開に戻る。
- 反映には数分〜数時間かかる。

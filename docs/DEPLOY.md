# 公開のしかた

## いま（2026-12-24 時点）

本番 https://yogai.net は **Netlify** が配っている。
ただし、その Netlify サイトは **大橋さんの Netlify アカウントの中に無い**。**Bolt 側のアカウントにある。**
だから Bolt の画面で「publish」を押したときだけ入れ替わる。

**問題**：Bolt が GitHub の main を pull していないと、古いものが公開される。
実際に一度それが起きた。押す前にそれを確かめる方法が Bolt の画面には無い。

### 確かめた事実（2026-12-24）

| 調べたこと | 結果 |
|---|---|
| 本番は何が配っているか | Netlify（応答ヘッダー `server: Netlify` / `cache-status: "Netlify Edge"`） |
| 大橋さんの Netlify チーム | `KOO`（slug `zakarry`）1つだけ |
| その中のサイト | 5件。大星会・発声練習ナビ×2・脚の外張りリセット・呼吸マネージャー検定。**yogai.net は無い**（名前「yoga」で検索しても0件） |

**2026-12-23 版のこの文書には「Netlify にログインし、yogai.net のサイトを開く」と書いてあったが、
そのサイトは開けない。アカウントが違う。** 確かめずに書いたための誤り。

## ドメインとDNSの状態（2026-12-24 実測）

| 項目 | 値 |
|---|---|
| 登録事業者 | お名前.com（GMO Internet Group） |
| ネームサーバー | `ns-rs1.gmoserver.jp` / `ns-rs2.gmoserver.jp` |
| `yogai.net`（www無し） | A → **75.2.60.5**（Netlify 共通のIP） |
| `www.yogai.net` | CNAME → `site-dns.bolt.host`（Bolt） |
| サイトの canonical | `https://yogai.net/`（www無しが正） |

### 大事な点が3つ

**1. apex の A レコードは変えない。**
`75.2.60.5` は Netlify 共通のIPで、どのサイトに配るかは「どの Netlify サイトがそのドメインを
登録しているか」で決まる。だから移行で A レコードを触る必要は無い。

**2. ネームサーバーは絶対に触らない。**
`ns-rs1/ns-rs2.gmoserver.jp` はお名前.comのレンタルサーバー（ベーシック/RSプラン）・
AIホームページパック・お名前メール（エコノミー/ベーシック）のネームサーバー。
登録時の設定（`dns1.onamae.com`）に戻すと、運用中のホームページとメールアドレスが使えなくなる。

**3. ログイン画面が2つある。**

| 画面 | できること |
|---|---|
| お名前.com Navi | ドメイン、ネームサーバーの切り替え |
| レンタルサーバー／お名前メールのコントロールパネル | **DNSレコード（TXT・CNAME）の編集** |

DNSレコードを触りたいときに Navi のID・パスワードを試しても入れない。逆も同じ。

## これから：Netlify を GitHub に直接つなぐ

つなぐと、**main にマージした時点で自動で公開**される。Bolt は公開の経路から外れる。

### 先に Bolt を見る

Bolt の画面に「自分の Netlify アカウントに接続」があれば、今のサイトごと大橋さんの
アカウントに入る。**ドメイン移動もDNS操作も要らなくなる**ので、まずこれを確認する。

### 無ければ：新しいサイトを作って、あとからドメインを移す

**手順1〜3は大橋さんの操作**（NetlifyのGitHubアプリを GitHub アカウントに許可する作業なので、
本人しかできない）。4以降は Claude が引き取れる。

1. Netlify で **Add new project → Import an existing project → GitHub**
   （サイト作成とリポジトリ接続が1回で済む。空のサイトを先に作らない）
2. `zakarry/yoga-edu-mvp` を選ぶ。ブランチ `main`。
   ビルドコマンドと公開ディレクトリは `netlify.toml` が持っているので、画面の入力欄は空のままでよい
3. **Site configuration → Environment variables** に2つ入れる。値は Bolt の設定から写す。
   **チャットに貼らないこと。**
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

   先に Deploy を押すと**失敗する。それが正常**（下の「ビルド変数の形」を参照）
4. デプロイして緑になるのを確認
5. **仮URL（`◯◯.netlify.app`）で動作確認する。ここまで本番には一切触れていない。**
   掲載が出るか、Supabase への通信が成功しているかまで見る
6. 確認が済んでから、**Bolt で yogai.net を手放し、新サイトで受け取る**。
   A レコードは Netlify を向いたままなので、DNSは触らない
7. `www` は `site-dns.bolt.host` を向いたままなので壊れる。
   お名前.comのコントロールパネルに入れるようになったら、CNAME を新サイトに向け替える

**6で失敗したときの戻し方**：Bolt でドメインを戻す。お名前.comは要らない。
だから6に入る前に、Bolt の画面にドメインの設定項目があること（＝戻せること）を目で確認する。

つないだあとは、マージするたびに自動で公開される。Bolt では publish を押さない。

### つないだか確かめる

Netlify の Deploys 一覧に、GitHub のコミット名が並ぶようになる。

### Netlify のコネクタでできないこと

Claude の Netlify コネクタには、**GitHub リポジトリをつなぐ操作が無い**（2026-12-24 時点。
プロジェクト作成・名前変更・環境変数・フォーム・アクセス制御・デプロイ・Agent Runner・拡張を確認）。
これは制限というより当然で、GitHubアプリの許可は本人にしかできないため。

コネクタでできるのは、サイトの作成、環境変数の確認と設定、デプロイの実行と状態確認、サイト名の変更。

## ビルド変数の形は、ビルド時に確かめている

`scripts/check-build-env.ts` が `npm run build` の最初に走る。

- `VITE_SUPABASE_URL` が `https://<英数字20文字>.supabase.co` の形か
- `VITE_SUPABASE_ANON_KEY` が3つの部分を `.` でつないだ形か
- 片方だけ入っていないか

**なぜ入れたか**：Cloudflare 側のビルド変数が1文字足りず
（`ouusipzfgdvspkkgop_u_` ← `g` が抜けていた）、存在しないホストを呼んでいた。
プレビューを開くたびに通信が17本失敗していたが、画面は「準備中です」と出るだけなので、
間違いに気づけなかった。形が違えばビルドが止まるので、同じことは起きない。

値そのものはリポジトリに書かない（打ち間違いを見つけるのに、正解は要らない）。
変数が空のとき（手元のビルド・GitHubのCI）は通す。

**ただし Netlify では、空も止める**（2026-12-24に追加）。
両方とも空のままビルドすると、Supabase につながらないサイトがそのまま本番に出る。
画面は「準備中です」と出るだけなので、出てしまったことに気づけない。
Netlify は `NETLIFY` という変数を必ず立てるので、それで見分けている。

| 場面 | 変数 | 結果 |
|---|---|---|
| 手元のビルド | 空 | 通す |
| GitHub の CI | 空 | 通す（CIは変数なしで `npm run build` を走らせている） |
| Netlify | 空 | **止める** |
| Netlify | 正しい | 通す |
| どこでも | 片方だけ・形違い | 止める |

## Cloudflare のプレビュー

main と各ブランチから自動でビルドされ、`https://<番号>-yogai.zak25g.workers.dev` が出る。
本番ではない。確認用。

設定は `wrangler.jsonc`。知らないURLは 404 のまま `404.html` を返す。

Cloudflare 側のビルド変数 `VITE_SUPABASE_URL` の1文字欠けは **2026-12-23 に修正済み**
（Workers → yogai → Settings → Build → Variables and Secrets の Previews Base 側）。

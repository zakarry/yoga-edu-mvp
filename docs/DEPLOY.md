# 公開のしかた

## いま（2026-12-25 以降）

**main にマージすれば、約20〜30秒で https://yogai.net に公開される。**
Netlify が GitHub の `main` を見てビルドし、そのまま本番に出る。

**Bolt の publish ボタンは押さない。** 公開の経路から外れた。押しても yogai.net には影響しない。

| 項目 | 値 |
|---|---|
| Netlify プロジェクト | `stupendous-capybara-4ddef2` |
| 管理画面 | https://app.netlify.com/projects/stupendous-capybara-4ddef2 |
| 本番ドメイン | `yogai.net`（primary）／`www.yogai.net`（primaryへリダイレクト） |
| 仮URL | https://stupendous-capybara-4ddef2.netlify.app |
| チーム | KOO（slug `zakarry`） |
| ブランチ | `main` |
| GitHubアプリの権限 | Only select repositories（`yoga-edu-mvp` のみ） |

ビルド設定は `netlify.toml` が持っている。Netlify の画面側では何も設定していない。
[netlify.toml は画面の設定より優先される](https://docs.netlify.com/build/configure-builds/file-based-configuration/)ので、
画面に値が入っていても無視される。

### 環境変数

`VITE_SUPABASE_URL` と `VITE_SUPABASE_ANON_KEY` の2つだけ。
Site configuration → Environment variables にある。

**どちらも Netlify の「secret」指定を付けない。** この鍵は公開されるJSに埋め込まれる前提のもので、
守りは RLS が担当する。secret 指定を付けると「公開物に秘密の値が入っている」と判定され、
毎回ビルドが失敗する。

**`.env` の一括取り込みは使わない。** 管理用の鍵（`sb_secret_...`）が混ざっていると
ビルド環境に渡ってしまう。`VITE_` で始まる名前なら公開JSに埋め込まれて誰でも読める。

## ドメインとDNSの状態（2026-12-25 実測）

| 項目 | 値 |
|---|---|
| 登録事業者 | お名前.com（GMO Internet Group） |
| ネームサーバー | `ns-rs1.gmoserver.jp` / `ns-rs2.gmoserver.jp` |
| `yogai.net` | A → 75.2.60.5（Netlify 共通のIP） |
| `www.yogai.net` | CNAME → `site-dns.bolt.host` |
| サイトの canonical | `https://yogai.net/`（www無しが正） |

**DNSは移行で1文字も変えていない。** 変える必要が無かった。

`site-dns.bolt.host` と `stupendous-capybara-4ddef2.netlify.app` は
**同じIP（13.215.239.219 / 52.74.6.109）に解決する**。どちらも Netlify のエッジで、
Netlify は「どのサイトに配るか」をドメイン名の登録で判断する。
apex の 75.2.60.5 も Netlify 共通のIP。だから登録を付け替えるだけで切り替わった。

### 触ってはいけないもの

**ネームサーバーを変えない。** `ns-rs1/ns-rs2.gmoserver.jp` はお名前.comの
レンタルサーバー（ベーシック/RSプラン）・AIホームページパック・お名前メールのもの。
登録時の設定（`dns1.onamae.com`）に戻すと、運用中のサイトとメールが使えなくなる。

**apex の A レコードを変えない。** 75.2.60.5 のままでよい。

### お名前.comはログイン画面が2つある

| 画面 | できること |
|---|---|
| お名前.com Navi | ドメイン、ネームサーバーの切り替え |
| レンタルサーバー／お名前メールのコントロールパネル | DNSレコード（TXT・CNAME）の編集 |

DNSレコードを触りたいときに Navi のID・パスワードを試しても入れない。逆も同じ。

## ドメインを戻す／別のサイトに移すとき

Netlify では同じドメインを2つのプロジェクトが同時に持てない。
別のサイトで使いたいときは、**先に今のサイトから外す**。

1. 移したい先で `yogai.net` を追加してみる
   → 「Another project is already using this domain」が出る。**この時点では本番は何も変わらない**
2. 今のサイト（Netlify: Domain management／Bolt: Domains & Hosting）からドメインを外す
3. すぐ移したい先で追加する。`www` は自動で付く

**Bolt の画面では、`www` の行に外す項目が無い。** primary（`yogai.net`）を外せば www も一緒に外れる。

**切替直後、一瞬 HSTS が消えて見えることがある。** すぐ戻るので焦って設定を変えない。
証明書は条件が合えば引き継がれるので、発行待ちが発生しないこともある。

## Netlify のコネクタでできないこと

Claude の Netlify コネクタには、**GitHub リポジトリをつなぐ操作とドメインを管理する操作が無い**
（2026-12-25 時点。プロジェクト作成・名前変更・環境変数・フォーム・アクセス制御・デプロイ・
Agent Runner・拡張を確認）。GitHubアプリの許可とドメインの付け替えは画面で行う。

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

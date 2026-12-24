# 公開のしかた

## いま（2026-12-23 時点）

本番 https://yogai.net は **Netlify** が配っている。
Bolt の画面で「publish」を押したときだけ入れ替わる。

**問題**：Bolt が GitHub の main を pull していないと、古いものが公開される。
実際に一度それが起きた。押す前にそれを確かめる方法が Bolt の画面には無い。

## これから：Netlify を GitHub に直接つなぐ

つなぐと、**main にマージした時点で自動で公開**される。Bolt は公開の経路から外れる。
ドメインも証明書もいまのまま。変わるのは「誰がビルドするか」だけ。

### 手順（Netlify の画面で行う）

1. Netlify にログインし、yogai.net のサイトを開く。
2. **Site configuration → Build & deploy → Continuous deployment** を開く。
3. **Link repository**（すでに別のつなぎ方をしていれば、いったん外してからつなぐ）で
   GitHub の `zakarry/yoga-edu-mvp` を選ぶ。
4. ブランチは `main`。ビルドの設定は、このリポジトリの `netlify.toml` が持っているので
   画面で入れ直さなくてよい（`npm run build` / 公開ディレクトリ `dist`）。
5. **Site configuration → Environment variables** に次の2つを入れる。
   値は Bolt の設定から写す。**チャットに貼らないこと。**
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

   **この5を飛ばすとビルドが止まる。**止まるのが正しい動き（下記）。
6. **Deploys → Trigger deploy → Deploy site** で1回動かし、緑になるのを確認する。
7. 緑になったら https://yogai.net を開き、掲載が出ることを見る。
   「準備中です」としか出ないときは、5の値が違う。

つないだあとは、マージするたびに自動で公開される。Bolt では publish を押さない。

### つないだか確かめる

Netlify の Deploys 一覧に、GitHub のコミット名が並ぶようになる。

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

## Cloudflare のプレビュー

main と各ブランチから自動でビルドされ、`https://<番号>-yogai.zak25g.workers.dev` が出る。
本番ではない。確認用。

設定は `wrangler.jsonc`。知らないURLは 404 のまま `404.html` を返す。

**Cloudflare 側のビルド変数 `VITE_SUPABASE_URL` は、上の打ち間違いが入ったままなら直すこと。**
Workers → yogai → Settings → Build → Variables and Secrets。
直すまで、上の確認が働いてビルドが止まる（止まること自体が、間違いが残っている印）。

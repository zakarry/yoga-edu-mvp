# GA4の設定手順

測定IDを入れる前に、**GA4管理画面側の設定が先**。順番を逆にすると二重計測のデータが残る。

## 0. いまの動き（2026-12-25）

- **既定はOFF**。画面下の案内かフッターの設定で「協力する」を選ぶまで、Googleのスクリプトを読み込まず、
  Cookieを使わない計測も含めて何も送らない。
- 測定IDが無い間は、案内そのものが出ない。
- 送ってよい名前と値は `src/lib/analyticsEvents.ts` の `PARAM_RULES` と `src/lib/analyticsCodes.ts` にある。
- 新しい広告を始める前に、`analyticsCodes.ts` の `UTM_CAMPAIGNS` に1行足して公開する。
  足し忘れると、その広告は `unregistered` として届く。

## 1. 管理画面でやること（測定IDを入れる前に）

### 1-1. 「ブラウザの履歴イベントに基づくページの変更」をオフにする（必須）

**場所**：管理 → データストリーム → ウェブのストリームを選ぶ → 拡張計測機能の歯車
→ 「ページビュー数」の中の **「ブラウザの履歴イベントに基づくページの変更」** のチェックを外す

**理由**：このサイトは画面を移るたびに `history.pushState` でアドレスを書き換える。
Googleの資料に、`send_page_view: false` を設定していても履歴の変更に基づいて `page_view` が
送信されると明記されている。コード側だけでは止まらない。

ここをオフにしないと、**1回の画面移動で page_view が2件**記録される。
数字が倍になるので、広告の判断を誤る。

参考：https://developers.google.com/analytics/devguides/collection/ga4/views

### 1-2. 他の拡張計測機能の扱い

| 機能 | 設定 | 理由 |
|---|---|---|
| ページビュー数 | オン（ただし上の履歴イベントはオフ） | 基本 |
| **スクロール数** | オフでよい | 使わない |
| **離脱クリック** | **要判断** | 先生のサイトへのリンクURLが送られる。公開情報だが、送客は `contact_outbound` で自前で測るほうが正確 |
| **サイト内検索** | **オフ** | 検索語がそのまま送られる。「腰痛」等、健康状態を推測できる語が入りうる |
| 動画エンゲージメント | オフでよい | 対象が無い |
| ファイルのダウンロード | オフでよい | 対象が無い |
| **フォームの操作** | **オフ** | 診断・掲載登録のフォームが対象になる。入力内容そのものは送られないが、送る必要が無い |

### 1-3. データの保持期間

管理 → データ設定 → データの保持 → **14か月**（既定は2か月）。
広告の前年比較をするなら長いほうがよい。

### 1-4. Google シグナルは有効にしない

コード側で `allow_google_signals: false` にしてあるが、管理画面側でも有効にしない。
有効にすると、ログイン中のGoogleアカウントと結びついた情報が増える。

## 2. 測定IDを入れる

Netlify → `stupendous-capybara-4ddef2` → Site configuration → Environment variables

| Key | Value |
|---|---|
| `VITE_GA_MEASUREMENT_ID` | `G-` で始まる測定ID |

**「Contains secret values」にはチェックしない**（公開されるJSに埋め込まれる前提の値のため）。

入れたあと、Deploys → Trigger deploy で1回ビルドし直す。
ビルド時に埋め込まれるので、**入れただけでは反映されない**。

形が違う値を入れるとビルドが止まる（`scripts/check-build-env.ts`）。
黙って計測されない状態を防ぐため。

## 3. 入れたあとに実測すること

コードだけでは確かめられないので、測定IDを入れてから必ず行う。

### 3-1. DebugView で、二重計測が無いことを確かめる

GA4 → 管理 → DebugView。Chrome拡張「Google Analytics Debugger」を入れるか、
URLに `?debug_mode=1` を付けて開く。

次の6通りで、**1画面につき `page_view` が1件だけ**であることを確認する。

| 操作 | 確認 |
|---|---|
| 通常の画面移動（メニューをクリック） | 1件 |
| ブラウザの「戻る」 | 1件 |
| ブラウザの「進む」 | 1件 |
| 再読み込み | 1件 |
| 直リンク（`https://yogai.net/diagnosis` を直接開く） | 1件 |
| 再訪（閉じて開き直す） | 1件 |

2件出る場合は、**1-1 の設定が外れている**。

### 3-2. 送られている中身を確かめる

架空の値だけを使う。次のURLを開いて「協力する」を選ぶ。

```
https://yogai.net/diagnosis?utm_source=instagram&utm_medium=paid_social&utm_campaign=dummy-word&utm_content=a1&utm_term=dummy-term&gclid=dummy-gclid&email=dummy@example.com
```

DebugViewに加えて、ブラウザの開発者ツール → Network で `collect` を絞り込み、実際の通信も見る。

| 見る項目 | 合格の形 |
|---|---|
| URL（`dl`） | `utm_campaign=unregistered`。`utm_term` `gclid` `email` が無い |
| ページの題名（`dt`） | `pageMeta.ts` の固定文 |
| 参照元（`dr`） | サイト名まで。パスと検索語が無い |
| 拡張計測 | `scroll` `click` `view_search_results` `form_start` `form_submit` が出ない |
| 自動で送られるイベント（`first_visit` `session_start` `user_engagement`） | 付いてくるURL・題名・参照元が上と同じ形 |
| 「協力する」を選ぶ前 | `googletagmanager.com` と `google-analytics.com` への通信が0件 |
| 「許可しない」を選んだ後 | 同じく0件 |
| 協力 → 停止 | 以降の通信が0件。`_ga` で始まるCookieが消えている |

DebugViewでイベントを開き、パラメータに次が**入っていないこと**を目で見る。

氏名、メールアドレス、電話番号、住所、会員ID、診断の回答、診断結果の個別内容、
健康情報、相談内容、AI先生の会話、カルテの内容、認証トークン、自由記述。


### 3-3. 4つのイベントが届くことを確かめる

| イベント | 起こし方 |
|---|---|
| `diagnosis_start` | 協力を選んだ状態で `/diagnosis` を開く（開き直すともう1件） |
| `diagnosis_complete` | 診断を最後まで進める |
| `sign_up` | 新規登録が成り立ち、ログインできた後に1回だけ（メール・LINE・Google共通、登録から10分以内）。登録済みの人のログイン、登録済みアドレスでの再登録は数えない。協力を選んでいない人は入らないので、実際の会員数はDBで見る |
| `listing_submit` | 掲載を登録する（検証用の内容で） |

**プレビューも本番と同じデータベースにつながっている。** `sign_up` と `listing_submit` は、
データベースからの返事を画面側で差し替えて試し、本番の会員や掲載を増やさない。

yogai.net 以外から送る分には `debug_mode` が必ず付く。GA4の「データフィルタ」で
「デベロッパー トラフィック」を除外にすると、試験の分が集計から外れる。

## 4. 偽IDでの試験と、本物での試験は別物

| 試験 | 何を確かめられるか | 確かめられないこと |
|---|---|---|
| 偽IDまたは本物のID＋通信遮断（`GA_MOCK=1` で `analytics-mock.spec.ts`） | アプリ側が何回送ろうとしたか | **GA4側の挙動**（拡張計測機能、受信、重複排除） |
| 本物の測定ID＋DebugView | 実際にGA4が受け取った件数と中身 | — |

`tests/browser/analytics-no-id.spec.ts` は前者でもなく、
「測定IDが無いとき外部へ一切出さない」ことだけを常時確認する試験。

**本物の測定IDでの受信試験は、IDを取得するまで実施できない。** 未実施であることを隠さない。

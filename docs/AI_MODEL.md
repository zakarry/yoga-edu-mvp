# AIのモデルの決めかた

2026-12-25。`gpt-4o` / `gpt-4.1` の系列は **2027-01-14** に終了する（[公式](https://developers.openai.com/api/docs/deprecations)）。後継は `gpt-6-luna`。

## 使っている場所

| 関数 | 環境変数 | 既定 | 考える深さの環境変数 |
|---|---|---|---|
| `ai-teacher-explanation`（Web） | `AI_TEACHER_LLM_MODEL` | `gpt-6-luna` | `AI_TEACHER_REASONING_EFFORT` |
| `ai-teacher-explanation-preview` | 同上 | 同上 | 同上 |
| `line-message-webhook`（LINE） | `LLM_MODEL` | `gpt-6-luna` | `LLM_REASONING_EFFORT` |

ほかにAIのAPIを呼ぶ処理は無い。音声は収録済みのファイルと、端末の読み上げ機能だけ。

- 終了するモデルの名前が環境変数に残っていても使わず、`gpt-6-luna` にする。旧モデルへは戻らない。
- AIが答えられないときは、これまでどおり決まった案内文を返す。
- 決まりは `supabase/functions/_shared/llmRequest.ts`。各関数に同じ内容を埋め込んでいる（試験で一致を確かめる）。

## 次にモデルを変えるとき

1. 新しいモデルが `reasoning_effort: none` を受け付けるか、公式で確かめる。受け付けないなら環境変数で深さを変える。
2. `tests/ai-compare/run.ts` で比べる。
3. 環境変数を変える。コードの変更は要らない。

## 比較のしかた

`deno run --node-modules-dir=none --allow-env --allow-read --allow-import tests/ai-compare/run.ts estimate`

実際の比較は、GitHub の環境 `ai-compare` に比較専用の鍵 `OPENAI_API_KEY_COMPARE` を入れ、PRに `ai-compare` の札を付け、持ち主が承認すると動く。
本番の鍵・DB・LINEは使わない。1回送るごとに最大額を先に押さえ、合計0.45ドル（80円以内）で止まる。

## 公開と切り戻し

- 公開は Edge Function のデプロイ。DBの変更は無い。`line-message-webhook` は `verify_jwt=false` のまま出す。
- 切り戻しは、2027-01-14 より前なら前の版を出し直す。**1月14日より後は旧版に戻してもAIは答えない。**

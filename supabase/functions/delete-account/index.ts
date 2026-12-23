import { createClient } from "npm:@supabase/supabase-js@2.45.4"; // deploy

// 2026-12-20: 退会。
//
// 方針（オーナーの判断）
//   退会したら人は消す。再入会しても最初から。
//   データは誰のものか分からない形にして残す。検定だけは実名で残す。
//
// 順番が大事。auth.users を消すと診断・実践記録・検定まで連鎖で消えるので、
// 残すものを先に移し、最後に消す。途中で失敗したら、消さずに止める。

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

/** 本人が退会するときに、この言葉を送ってもらう。押し間違いで消えないように。 */
const SELF_CONFIRM = "退会します";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const accessToken = req.headers.get("Authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1] ?? "";
    if (!accessToken) return json({ error: "Unauthorized" }, 401);

    const asCaller = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } },
    );
    const { data: { user }, error: authError } = await asCaller.auth.getUser(accessToken);
    if (authError || !user) return json({ error: "Unauthorized" }, 401);

    let body: { userId?: string; confirm?: string; reason?: string };
    try {
      body = await req.json();
      if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("bad body");
    } catch {
      return json({ error: "Invalid request" }, 400);
    }

    const targetId = typeof body.userId === "string" && body.userId ? body.userId : user.id;
    const isSelf = targetId === user.id;

    // 管理者が他人を消すときは、管理者であることと追加認証（aal2）を要求する。
    if (!isSelf) {
      const { data: profile } = await asCaller
        .from("profiles").select("is_admin,is_super_admin").eq("id", user.id).maybeSingle();
      if (!profile || profile.is_admin !== true) return json({ error: "Forbidden" }, 403);

      let aal: unknown = null;
      try {
        const parts = accessToken.split(".");
        if (parts.length === 3) {
          const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
          const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
          const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
          aal = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes))?.aal;
        }
      } catch {
        // 壊れたclaimは拒否する
      }
      if (aal !== "aal2") return json({ error: "MFA_REQUIRED" }, 403);
    } else if (body.confirm !== SELF_CONFIRM) {
      // 本人の退会は、言葉を打ってもらう。
      return json({ error: "CONFIRM_REQUIRED" }, 400);
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
      { auth: { persistSession: false } },
    );

    // 消す相手を確かめる。
    const { data: target } = await admin
      .from("profiles").select("id,display_name,membership_tier,is_super_admin").eq("id", targetId).maybeSingle();
    if (!target) return json({ error: "NOT_FOUND" }, 404);

    // スーパー管理者は、この入口からは消せない。全員が管理画面に入れなくなるため。
    if (target.is_super_admin === true) return json({ error: "SUPER_ADMIN_PROTECTED" }, 403);

    const { data: targetAuth } = await admin.auth.admin.getUserById(targetId);
    const email = targetAuth?.user?.email ?? null;

    const anonKey = crypto.randomUUID();

    /*
      2026-12-21: 本人の設定を見る。プライバシーポリシーは「統計・サービス改善への
      利用」をONにした場合だけ使うと約束している。退会のときだけ例外にはしない。
      OFFの人のデータは、匿名にしても残さない。
    */
    const { data: privacy } = await admin
      .from("privacy_settings").select("allow_analytics").eq("user_id", targetId).maybeSingle();
    const keepForAnalytics = privacy?.allow_analytics === true;

    // 1) 診断を匿名で残す。体調の記録は持ってこない。健康情報を含む診断は回答ごと落とす。
    const { data: diagnoses, error: diagErr } = await admin
      .from("diagnoses")
      .select("diagnosis_type,schema_version,result_type,safety_state,answers_json,contains_health_data,created_at")
      .eq("user_id", targetId);
    if (diagErr) return json({ error: `診断を読めませんでした: ${diagErr.message}` }, 500);
    if (keepForAnalytics && diagnoses && diagnoses.length > 0) {
      const rows = diagnoses.map((d) => ({
        anon_key: anonKey,
        diagnosis_type: d.diagnosis_type,
        schema_version: d.schema_version,
        result_type: d.result_type,
        safety_state: d.safety_state,
        answers_json: d.contains_health_data === true ? null : d.answers_json,
        created_at: d.created_at,
      }));
      const { error } = await admin.from("diagnoses_anon").insert(rows);
      if (error) return json({ error: `診断を移せませんでした: ${error.message}` }, 500);
    }

    // 2) 実践記録を匿名で残す。自由記述（note）は持ってこない。
    const { data: logs, error: logErr } = await admin
      .from("practice_logs")
      .select("practice_type,practice_name,duration_min,mood_before,mood_after,fit,ai_teacher_used,created_at")
      .eq("user_id", targetId);
    if (logErr) return json({ error: `実践記録を読めませんでした: ${logErr.message}` }, 500);
    if (keepForAnalytics && logs && logs.length > 0) {
      const rows = logs.map((l) => ({ anon_key: anonKey, ...l }));
      const { error } = await admin.from("practice_logs_anon").insert(rows);
      if (error) return json({ error: `実践記録を移せませんでした: ${error.message}` }, 500);
    }

    // 3) 検定は実名で残す。誰に出した記録か分かるように写しを入れる。
    const { error: certErr } = await admin
      .from("pro_yoga_certifications")
      .update({ holder_name: target.display_name ?? null, holder_email: email, holder_withdrew_at: new Date().toISOString() })
      .eq("user_id", targetId);
    if (certErr) return json({ error: `検定の記録を残せませんでした: ${certErr.message}` }, 500);

    // 4) 掲載を消す。残すと持ち主のいない掲載が公開され続ける。
    //    連絡先（メール・電話・氏名）は、掲載の削除に合わせてDBのトリガーが消す。
    let listingsRemoved = 0;
    for (const table of ["teachers", "schools", "events", "clubs"]) {
      const { data, error } = await admin.from(table).delete().eq("profile_id", targetId).select("id");
      if (error) return json({ error: `掲載(${table})を消せませんでした: ${error.message}` }, 500);
      listingsRemoved += data?.length ?? 0;
    }
    // 念のため、掲載に紐づかない連絡先が残っていたら消す（外部キーが無いため）。
    await admin.from("listing_contacts").delete().eq("profile_id", targetId);

    // 4b) LINEでのAI先生とのやりとりを消す。
    //
    //   2026-12-24: ここが抜けていた。line_ai_messages.user_id の外部キーは
    //   「利用者が消えたら NULL にする」設定なので、利用者を消しても会話の中身は
    //   そのまま残り、持ち主だけが分からなくなる状態だった（本番で22件）。
    //   規約 第11条は「AI先生の記憶を削除します」と書いている。利用者から見れば
    //   LINEでのやりとりもその一部なので、消す。
    //   ai_teacher_memory は利用者の削除に連動して消えるので、ここでは触らない。
    const { error: lineMsgErr } = await admin
      .from("line_ai_messages")
      .delete()
      .eq("user_id", targetId);
    if (lineMsgErr) return json({ error: `LINEのやりとりを消せませんでした: ${lineMsgErr.message}` }, 500);

    // 5) 退会の記録。氏名もメールも入れない。
    const { error: logInsertErr } = await admin.from("account_deletions").insert({
      deleted_user_id: targetId,
      deleted_by: user.id,
      source: isSelf ? "self" : "admin",
      membership_tier: target.membership_tier ?? null,
      reason: typeof body.reason === "string" && body.reason.trim() ? body.reason.trim().slice(0, 500) : null,
      listings_removed: listingsRemoved,
    });
    if (logInsertErr) return json({ error: `退会の記録を残せませんでした: ${logInsertErr.message}` }, 500);

    // 6) 最後に本体を消す。ここまで来て初めて消す。
    const { error: deleteErr } = await admin.auth.admin.deleteUser(targetId);
    if (deleteErr) return json({ error: `退会できませんでした: ${deleteErr.message}` }, 500);

    return json({
      ok: true,
      listingsRemoved,
      keptForAnalytics: keepForAnalytics,
      diagnosesKept: keepForAnalytics ? (diagnoses?.length ?? 0) : 0,
      practiceLogsKept: keepForAnalytics ? (logs?.length ?? 0) : 0,
    });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Unknown error" }, 500);
  }
});

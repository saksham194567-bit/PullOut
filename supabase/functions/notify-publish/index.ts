// notify-publish
// Called by a workspace admin right after publishing a timetable batch.
// Creates in-app notifications for every approved student and sends a Web Push
// to every subscribed device. Dead subscriptions (404/410) are removed.
// Body: { batch_id: string }
import { createClient } from "npm:@supabase/supabase-js@2.47.10";
import webpush from "npm:web-push@3.6.7";
import { corsHeaders, jsonResponse } from "../_shared/cors.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "mailto:saksham194567@gmail.com";

function adminClient() {
  return createClient(SUPABASE_URL, SERVICE_ROLE_KEY, { auth: { persistSession: false } });
}

async function isWorkspaceAdmin(admin: ReturnType<typeof adminClient>, userId: string, workspaceId: string): Promise<boolean> {
  const { data: direct } = await admin
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .eq("status", "approved")
    .in("role", ["institute_admin", "department_admin"])
    .maybeSingle();
  if (direct) return true;
  const { data: ws } = await admin.from("workspaces").select("parent_id").eq("id", workspaceId).maybeSingle();
  if (!ws?.parent_id) return false;
  const { data: parentAdmin } = await admin
    .from("workspace_members")
    .select("role")
    .eq("workspace_id", ws.parent_id)
    .eq("user_id", userId)
    .eq("status", "approved")
    .eq("role", "institute_admin")
    .maybeSingle();
  return Boolean(parentAdmin);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    if (!authHeader.startsWith("Bearer ")) return jsonResponse({ error: "Not signed in" }, 401);

    const userClient = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) return jsonResponse({ error: "Not signed in" }, 401);

    const body = await req.json().catch(() => ({}));
    const batchId = String(body.batch_id ?? "");
    if (!batchId) return jsonResponse({ error: "batch_id is required" }, 400);

    const admin = adminClient();
    const { data: batch, error: batchError } = await admin
      .from("timetable_batches")
      .select("id, workspace_id, title, status, published_at")
      .eq("id", batchId)
      .maybeSingle();
    if (batchError || !batch) return jsonResponse({ error: "Timetable not found" }, 404);
    if (batch.status !== "published") return jsonResponse({ error: "Publish the timetable before notifying" }, 400);
    if (!(await isWorkspaceAdmin(admin, userData.user.id, batch.workspace_id))) {
      return jsonResponse({ error: "Only workspace admins can notify students" }, 403);
    }

    const { data: workspace } = await admin
      .from("workspaces")
      .select("name")
      .eq("id", batch.workspace_id)
      .maybeSingle();
    const workspaceName = workspace?.name ?? "your college workspace";

    const { data: students } = await admin
      .from("workspace_members")
      .select("user_id")
      .eq("workspace_id", batch.workspace_id)
      .eq("role", "student")
      .eq("status", "approved");
    const userIds = (students ?? []).map((s) => s.user_id);
    if (userIds.length === 0) return jsonResponse({ notified: 0, pushed: 0, removed: 0 });

    const title = `New timetable: ${batch.title}`;
    const bodyText = `${workspaceName} published exam dates. Tap to open your timetable.`;
    const link = "#/college";

    // In-app notifications (always delivered; they also drive the in-app bell).
    await admin.from("notifications").insert(
      userIds.map((userId) => ({
        user_id: userId,
        workspace_id: batch.workspace_id,
        title,
        body: bodyText,
        link,
      })),
    );

    // Web Push for phones (best-effort: some students may not have opted in).
    let pushed = 0;
    let removed = 0;
    if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
      webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
      const { data: subs } = await admin
        .from("push_subscriptions")
        .select("id, endpoint, p256dh, auth")
        .in("user_id", userIds);
      const payload = JSON.stringify({ title, body: bodyText, url: "#/college", tag: `timetable-${batch.id}` });
      for (const sub of subs ?? []) {
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
            payload,
            { TTL: 86400, urgency: "high" },
          );
          pushed += 1;
        } catch (err) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            await admin.from("push_subscriptions").delete().eq("id", sub.id);
            removed += 1;
          }
        }
      }
    }

    return jsonResponse({ notified: userIds.length, pushed, removed });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : "Unexpected error" }, 500);
  }
});

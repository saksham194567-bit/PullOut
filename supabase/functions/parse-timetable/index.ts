// parse-timetable
// Auth: user JWT (supabase.functions.invoke sends it automatically).
// Body: { workspace_id: string, file_path: string, file_name?: string }
// Downloads the uploaded PDF from the private "timetables" bucket, extracts
// text, and returns structured draft rows. Scanned PDFs fall back to OCR.space
// when OCR_API_KEY is configured; otherwise returns needs_ocr so the admin can
// enter rows manually.
import { createClient } from "npm:@supabase/supabase-js@2.47.10";
import { extractText, getDocumentProxy } from "npm:unpdf@0.12.1";
import { corsHeaders, jsonResponse } from "../_shared/cors.ts";
import { parseTimetable } from "../_shared/timetable-parser.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const OCR_API_KEY = Deno.env.get("OCR_API_KEY") ?? "";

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
  // An institute admin (Dean) may also manage a department under their institute.
  const { data: ws } = await admin
    .from("workspaces")
    .select("parent_id")
    .eq("id", workspaceId)
    .maybeSingle();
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

async function ocrPdf(bytes: Uint8Array): Promise<string> {
  if (!OCR_API_KEY) return "";
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  const base64 = btoa(binary);
  const form = new FormData();
  form.append("apikey", OCR_API_KEY);
  form.append("base64Image", `data:application/pdf;base64,${base64}`);
  form.append("filetype", "PDF");
  form.append("OCREngine", "2");
  form.append("isTable", "true");
  form.append("scale", "true");
  form.append("detectOrientation", "true");
  const res = await fetch("https://api.ocr.space/parse/image", { method: "POST", body: form });
  if (!res.ok) return "";
  const data = await res.json();
  if (data?.IsErroredOnProcessing) return "";
  const text = (data?.ParsedResults ?? []).map((r: { ParsedText?: string }) => r.ParsedText ?? "").join("\n");
  return text;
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
    const workspaceId = String(body.workspace_id ?? "");
    const filePath = String(body.file_path ?? "");
    const fileName = String(body.file_name ?? "timetable.pdf");
    if (!workspaceId || !filePath) return jsonResponse({ error: "workspace_id and file_path are required" }, 400);
    if (!filePath.startsWith(`${workspaceId}/`)) return jsonResponse({ error: "Invalid file path" }, 400);

    const admin = adminClient();
    if (!(await isWorkspaceAdmin(admin, userData.user.id, workspaceId))) {
      return jsonResponse({ error: "Only workspace admins can import timetables" }, 403);
    }

    const { data: file, error: downloadError } = await admin.storage.from("timetables").download(filePath);
    if (downloadError || !file) return jsonResponse({ error: "Could not read the uploaded PDF" }, 404);
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes.byteLength > 12 * 1024 * 1024) return jsonResponse({ error: "PDF is larger than 12 MB" }, 400);

    let text = "";
    try {
      const pdf = await getDocumentProxy(bytes);
      const extracted = await extractText(pdf, { mergePages: true });
      text = Array.isArray(extracted.text) ? extracted.text.join("\n") : String(extracted.text ?? "");
    } catch (_err) {
      return jsonResponse({ error: "Could not open this PDF. Is it a valid PDF file?" }, 422);
    }

    const hasTextLayer = text.replace(/\s/g, "").length > 40;
    let method: "text" | "ocr" = "text";

    if (!hasTextLayer) {
      let ocrText = "";
      try {
        ocrText = await ocrPdf(bytes);
      } catch (_err) {
        ocrText = "";
      }
      if (ocrText.replace(/\s/g, "").length > 20) {
        text = ocrText;
        method = "ocr";
      } else {
        return jsonResponse({
          needs_ocr: true,
          title: fileName.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim() || "Exam timetable",
          semester: "",
          entries: [],
          method: "none",
          warnings: [
            OCR_API_KEY
              ? "This looks like a scanned PDF and OCR could not read it. Add the rows manually below."
              : "This looks like a scanned PDF with no text layer. OCR is not configured (OCR_API_KEY secret) — add the rows manually below, or upload a digital PDF.",
          ],
        });
      }
    }

    const parsed = parseTimetable(text, method);
    return jsonResponse({ needs_ocr: false, ...parsed });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : "Unexpected error" }, 500);
  }
});

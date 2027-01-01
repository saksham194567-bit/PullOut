import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// ---------------------------------------------------------------------------
// Supabase client (null when env vars are missing â€” the app stays local-first)
// ---------------------------------------------------------------------------
const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? "";
const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? "";
export const VAPID_PUBLIC_KEY = (import.meta.env.VITE_VAPID_PUBLIC_KEY as string | undefined)?.trim() ?? "";

export const cloudConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase: SupabaseClient | null = cloudConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: "pkce",
      },
    })
  : null;

export function requireCloud(): SupabaseClient {
  if (!supabase) throw new Error("College workspaces are not configured on this build.");
  return supabase;
}

export async function getAuthProviders(): Promise<{ google: boolean; email: boolean }> {
  if (!cloudConfigured || !SUPABASE_URL || !SUPABASE_ANON_KEY) return { google: false, email: false };
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_ANON_KEY },
    });
    if (!res.ok) return { google: false, email: false };
    const data = (await res.json()) as { external?: { google?: boolean; email?: boolean } };
    return { google: Boolean(data.external?.google), email: Boolean(data.external?.email) };
  } catch {
    return { google: false, email: false };
  }
}

export function cloudErrorMessage(err: unknown): string {
  if (!err) return "Something went wrong";
  const anyErr = err as { message?: string; error_description?: string; details?: string };
  return anyErr.message || anyErr.error_description || anyErr.details || "Something went wrong";
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
export type AdminRole = "dean" | "hod";
export type MembershipRole = "institute_admin" | "department_admin" | "student";
export type MembershipStatus = "pending" | "approved" | "rejected";

export type Workspace = {
  id: string;
  name: string;
  kind: "institute" | "department";
  parent_id: string | null;
  join_code: string | null;
  created_by: string;
  created_at: string;
};

export type Membership = {
  id: string;
  workspace_id: string;
  user_id: string;
  role: MembershipRole;
  status: MembershipStatus;
  branch: string | null;
  semester: string | null;
  roll_no: string | null;
  requested_at: string;
  approved_at: string | null;
  workspace?: Workspace | null;
};

export type TimetableBatch = {
  id: string;
  workspace_id: string;
  title: string;
  exam_type: string;
  notes: string;
  source: "manual" | "pdf";
  source_file_path: string | null;
  status: "draft" | "published";
  created_by: string;
  created_at: string;
  published_at: string | null;
};

export type TimetableEntry = {
  id: string;
  batch_id: string;
  workspace_id: string;
  subject_code: string;
  subject_name: string;
  exam_date: string;
  start_time: string | null;
  end_time: string | null;
  branch: string;
  semester: string;
  venue: string;
  sort_order: number;
};

export type Announcement = {
  id: string;
  workspace_id: string;
  title: string;
  body: string;
  created_by: string;
  created_at: string;
};

export type Roadmap = {
  id: string;
  workspace_id: string;
  title: string;
  description: string;
  published: boolean;
  created_by: string;
  created_at: string;
};

export type RoadmapItem = {
  id: string;
  roadmap_id: string;
  title: string;
  description: string;
  resource_url: string;
  order_index: number;
};

export type ProgressStatus = "todo" | "in_progress" | "done";
export type Progress = {
  id: string;
  item_id: string;
  user_id: string;
  status: ProgressStatus;
  updated_at: string;
};

export type SgpaItem = { semester: string; sgpa: number };
export type SkillItem = { name: string; level: number };
export type ProjectItem = { title: string; description: string; link: string };
export type CertItem = { name: string; issuer: string; year: string };

export type StudentRecord = {
  user_id: string;
  branch: string;
  semester: string;
  roll_no: string;
  cgpa: number | null;
  bio: string;
  sgpa: SgpaItem[];
  skills: SkillItem[];
  projects: ProjectItem[];
  certifications: CertItem[];
  updated_at: string;
};

export type Profile = {
  id: string;
  email: string | null;
  full_name: string;
  created_at?: string;
};

export type AppNotification = {
  id: string;
  user_id: string;
  workspace_id: string | null;
  title: string;
  body: string;
  link: string;
  read: boolean;
  created_at: string;
};

export type ParsedEntry = {
  subject_code: string;
  subject_name: string;
  exam_date: string;
  start_time: string | null;
  end_time: string | null;
  branch: string;
  semester: string;
  venue: string;
};

export type ParsedTimetable = {
  needs_ocr: boolean;
  title: string;
  semester: string;
  entries: ParsedEntry[];
  method: "text" | "ocr" | "none";
  warnings: string[];
  error?: string;
};

export const PROGRESS_LABELS: Record<ProgressStatus, string> = {
  todo: "Not started",
  in_progress: "Learning",
  done: "Done",
};

export function emptyRecord(userId: string): StudentRecord {
  return {
    user_id: userId,
    branch: "",
    semester: "",
    roll_no: "",
    cgpa: null,
    bio: "",
    sgpa: [],
    skills: [],
    projects: [],
    certifications: [],
    updated_at: new Date().toISOString(),
  };
}

export function normalizeRecord(raw: Partial<StudentRecord> & { user_id: string }): StudentRecord {
  const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
  return {
    user_id: raw.user_id,
    branch: raw.branch ?? "",
    semester: raw.semester ?? "",
    roll_no: raw.roll_no ?? "",
    cgpa: raw.cgpa === null || raw.cgpa === undefined ? null : Number(raw.cgpa),
    bio: raw.bio ?? "",
    sgpa: arr<SgpaItem>(raw.sgpa),
    skills: arr<SkillItem>(raw.skills),
    projects: arr<ProjectItem>(raw.projects),
    certifications: arr<CertItem>(raw.certifications),
    updated_at: raw.updated_at ?? new Date().toISOString(),
  };
}

export function formatShortDate(iso: string): string {
  const d = new Date(iso + (iso.length === 10 ? "T00:00:00" : ""));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function formatTime12(hhmm: string | null | undefined): string {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm;
  const suffix = h >= 12 ? "PM" : "AM";
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, "0")} ${suffix}`;
}

export function daysUntil(iso: string, now = Date.now()): number {
  const target = new Date(iso + "T00:00:00").getTime();
  return Math.ceil((target - now) / 86400000);
}

export function countdownLabel(iso: string, now = Date.now()): string {
  const diff = new Date(iso + "T00:00:00").getTime() - now;
  if (diff < 0) return "Done";
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days < 7) return `In ${days} days`;
  return `In ${days} days`;
}


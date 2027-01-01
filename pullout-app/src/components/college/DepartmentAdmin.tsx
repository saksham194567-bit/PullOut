import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { cloudErrorMessage, requireCloud, type Membership, type Workspace } from "../../lib/cloud";
import { IconCopy, IconRefresh } from "../Icons";
import { TimetableAdmin } from "./TimetableAdmin";
import { StudentCards } from "./StudentCards";
import { RoadmapsAdmin } from "./RoadmapsAdmin";
import { AnnouncementsAdmin } from "./AnnouncementsAdmin";
import { MembersPanel } from "./MembersPanel";

type Props = {
  user: User;
  membership: Membership;
  workspace: Workspace | null | undefined;
  toast: (msg: string) => void;
};

type Tab = "timetable" | "students" | "roadmaps" | "notices" | "members";

export function DepartmentAdmin({ user, membership, workspace, toast }: Props) {
  const [ws, setWs] = useState<Workspace | null>(workspace ?? null);
  const [tab, setTab] = useState<Tab>("timetable");
  const [pendingCount, setPendingCount] = useState(0);
  const [rotating, setRotating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (workspace) setWs(workspace);
  }, [workspace]);

  useEffect(() => {
    if (!ws) return;
    let active = true;
    (async () => {
      try {
        const sb = requireCloud();
        const { count } = await sb
          .from("workspace_members")
          .select("id", { count: "exact", head: true })
          .eq("workspace_id", ws.id)
          .eq("role", "student")
          .eq("status", "pending");
        if (active) setPendingCount(count ?? 0);
      } catch {
        /* badge is optional */
      }
    })();
    return () => {
      active = false;
    };
  }, [ws, tab]);

  if (!ws) {
    return (
      <div className="screen">
        <section className="card ws-hero">
          <p className="muted">Workspace details are still loading or unavailable.</p>
          <button className="btn btn-ghost btn-sm" onClick={() => window.location.reload()}>
            <IconRefresh size={16} /> Reload
          </button>
        </section>
      </div>
    );
  }

  const copyCode = async () => {
    if (!ws.join_code) return;
    try {
      await navigator.clipboard.writeText(ws.join_code);
      toast(`Join code ${ws.join_code} copied`);
    } catch {
      toast(`Join code: ${ws.join_code}`);
    }
  };

  const rotateCode = async () => {
    if (!ws.join_code) return;
    if (!window.confirm(`Generate a new join code for ${ws.name}? The old code (${ws.join_code}) stops working immediately.`)) {
      return;
    }
    setRotating(true);
    setError("");
    try {
      const sb = requireCloud();
      const { data, error: err } = await sb.rpc("rotate_join_code", { p_workspace: ws.id });
      if (err) throw err;
      setWs({ ...ws, join_code: data as string });
      toast("Join code rotated — share the new code");
    } catch (err) {
      setError(cloudErrorMessage(err));
    } finally {
      setRotating(false);
    }
  };

  return (
    <div className="screen ws-screen">
      <section className="card card-focus ws-hero">
        <div className="ws-hero-top">
          <div>
            <p className="eyebrow">HOD · Department workspace</p>
            <h1 className="ws-title">{ws.name}</h1>
            <p className="muted small">
              Signed in as {user.email}. Push timetables, approve students and review their skill cards.
            </p>
          </div>
          <span className="pill pill-emerald">HOD</span>
        </div>
        {ws.join_code && (
          <div className="ws-join">
            <div>
              <span className="ws-join-label">Student join code</span>
              <code className="ws-join-code">{ws.join_code}</code>
            </div>
            <div className="ws-join-actions">
              <button className="btn btn-ghost btn-sm" onClick={copyCode}>
                <IconCopy size={15} /> Copy
              </button>
              <button className="btn btn-ghost btn-sm" onClick={rotateCode} disabled={rotating}>
                <IconRefresh size={15} /> {rotating ? "…" : "New code"}
              </button>
            </div>
          </div>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <p className="field-hint">
          Students sign in with email, enter this code, then wait for your approval in the Members tab.
        </p>
      </section>

      <nav className="ws-tabs" role="tablist" aria-label="Department admin sections">
        <button role="tab" aria-selected={tab === "timetable"} className={"ws-tab" + (tab === "timetable" ? " active" : "")} onClick={() => setTab("timetable")}>
          Timetable
        </button>
        <button role="tab" aria-selected={tab === "students"} className={"ws-tab" + (tab === "students" ? " active" : "")} onClick={() => setTab("students")}>
          Students
        </button>
        <button role="tab" aria-selected={tab === "roadmaps"} className={"ws-tab" + (tab === "roadmaps" ? " active" : "")} onClick={() => setTab("roadmaps")}>
          Roadmaps
        </button>
        <button role="tab" aria-selected={tab === "notices"} className={"ws-tab" + (tab === "notices" ? " active" : "")} onClick={() => setTab("notices")}>
          Notices
        </button>
        <button
          role="tab"
          aria-selected={tab === "members"}
          className={"ws-tab" + (tab === "members" ? " active" : "")}
          onClick={() => setTab("members")}
        >
          Members{pendingCount > 0 ? <span className="ws-badge">{pendingCount}</span> : null}
        </button>
      </nav>

      {tab === "timetable" && <TimetableAdmin key="tt" workspace={ws} user={user} toast={toast} />}
      {tab === "students" && (
        <StudentCards
          key="students"
          workspaceIds={[ws.id]}
          title={`${ws.name} student cards`}
          subtitle="Approved students only. Tap a smart card to see their profile, badges and recognition."
          toast={toast}
        />
      )}
      {tab === "roadmaps" && <RoadmapsAdmin key="rm" workspace={ws} user={user} toast={toast} />}
      {tab === "notices" && <AnnouncementsAdmin key="ann" workspace={ws} user={user} toast={toast} />}
      {tab === "members" && <MembersPanel key="mem" workspace={ws} user={user} toast={toast} />}
    </div>
  );
}

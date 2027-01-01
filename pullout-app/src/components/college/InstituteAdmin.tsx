import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { cloudErrorMessage, requireCloud, type Membership, type Workspace } from "../../lib/cloud";
import { IconRefresh } from "../Icons";
import { StudentCards } from "./StudentCards";

type Props = {
  user: User;
  membership: Membership;
  workspace: Workspace | null | undefined;
  departments: Workspace[];
  onRefresh?: () => void | Promise<void>;
  toast: (msg: string) => void;
};

type Tab = "overview" | "students";
type Counts = { approved: number; pending: number };

export function InstituteAdmin({ user, workspace, departments, onRefresh, toast }: Props) {
  const [tab, setTab] = useState<Tab>("overview");
  const [counts, setCounts] = useState<Record<string, Counts>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  const deptIds = useMemo(() => departments.map((d) => d.id), [departments]);

  const load = useCallback(async () => {
    if (!workspace) return;
    setLoading(true);
    setError("");
    try {
      const sb = requireCloud();
      if (deptIds.length > 0) {
        const { data, error: err } = await sb
          .from("workspace_members")
          .select("workspace_id,status")
          .in("workspace_id", deptIds)
          .eq("role", "student");
        if (err) throw err;
        const next: Record<string, Counts> = {};
        for (const id of deptIds) next[id] = { approved: 0, pending: 0 };
        for (const row of (data ?? []) as { workspace_id: string; status: string }[]) {
          const entry = next[row.workspace_id];
          if (!entry) continue;
          if (row.status === "approved") entry.approved += 1;
          if (row.status === "pending") entry.pending += 1;
        }
        setCounts(next);
      } else {
        setCounts({});
      }
    } catch (err) {
      setError(cloudErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [workspace, deptIds]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  if (!workspace) {
    return (
      <div className="screen">
        <section className="card ws-hero">
          <p className="muted">Institute workspace details are still loading or unavailable.</p>
          <button className="btn btn-ghost btn-sm" onClick={() => window.location.reload()}>
            <IconRefresh size={16} /> Reload
          </button>
        </section>
      </div>
    );
  }

  const refreshAll = async () => {
    await onRefresh?.();
    setReloadKey((k) => k + 1);
  };

  const totalApproved = Object.values(counts).reduce((a, c) => a + c.approved, 0);
  const totalPending = Object.values(counts).reduce((a, c) => a + c.pending, 0);

  return (
    <div className="screen ws-screen">
      <section className="card card-focus ws-hero">
        <div className="ws-hero-top">
          <div>
            <p className="eyebrow">Dean · Institute workspace</p>
            <h1 className="ws-title">{workspace.name}</h1>
            <p className="muted small">
              Signed in as {user.email}. You can see every department and every student card under this institute.
            </p>
          </div>
          <span className="pill pill-emerald">Dean</span>
        </div>
        <div className="ws-dean-stats">
          <div>
            <b>{departments.length}</b>
            <span>{departments.length === 1 ? "Department" : "Departments"}</span>
          </div>
          <div>
            <b>{totalApproved}</b>
            <span>Approved students</span>
          </div>
          <div>
            <b>{totalPending}</b>
            <span>Pending approvals</span>
          </div>
        </div>
        <p className="field-hint">
          Department spaces and join codes are created by whitelisted HODs. Ask your HOD for CSE to sign in and create
          the department.
        </p>
      </section>

      <nav className="ws-tabs" role="tablist" aria-label="Institute admin sections">
        <button
          role="tab"
          aria-selected={tab === "overview"}
          className={"ws-tab" + (tab === "overview" ? " active" : "")}
          onClick={() => setTab("overview")}
        >
          Overview
        </button>
        <button
          role="tab"
          aria-selected={tab === "students"}
          className={"ws-tab" + (tab === "students" ? " active" : "")}
          onClick={() => setTab("students")}
        >
          Student cards
        </button>
      </nav>

      {error && (
        <div className="card ws-error" role="alert">
          <span>{error}</span>
          <button className="btn btn-ghost btn-sm" onClick={() => setReloadKey((k) => k + 1)}>
            Retry
          </button>
        </div>
      )}

      {tab === "overview" && (
        <>
          <div className="ws-section-head">
            <div>
              <h3>Departments</h3>
              <p className="muted small">Every department workspace under {workspace.name}.</p>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={refreshAll} disabled={loading}>
              <IconRefresh size={16} /> Refresh
            </button>
          </div>
          {loading && departments.length === 0 ? (
            <div className="card">
              <p className="muted">Loading departments…</p>
            </div>
          ) : departments.length === 0 ? (
            <div className="card empty-card ws-empty">
              <h2>No department yet.</h2>
              <p className="muted">
                Your HOD (for example CSE) signs in with their whitelisted Google email and creates the department.
                It will appear here automatically.
              </p>
              <button className="btn btn-ghost btn-sm" onClick={refreshAll}>
                <IconRefresh size={16} /> Check again
              </button>
            </div>
          ) : (
            <div className="ws-dept-list">
              {departments.map((d) => {
                const c = counts[d.id] ?? { approved: 0, pending: 0 };
                return (
                  <article className="card ws-dept-card" key={d.id}>
                    <div className="ws-section-head">
                      <div>
                        <h4>{d.name}</h4>
                        <p className="muted small">Department workspace</p>
                      </div>
                      {d.join_code && <code className="ws-join-code ws-join-code-sm">{d.join_code}</code>}
                    </div>
                    <div className="ws-dept-stats">
                      <span className="pill pill-emerald">{c.approved} students</span>
                      <span className="pill">{c.pending} pending</span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {tab === "students" && (
        <StudentCards
          workspaceIds={deptIds}
          title="All student cards"
          subtitle={`Students across every department under ${workspace.name}. Tap a smart card to open the profile and award recognition.`}
          toast={toast}
        />
      )}
    </div>
  );
}

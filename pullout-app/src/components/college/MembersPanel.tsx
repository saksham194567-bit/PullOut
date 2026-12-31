import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { requireCloud, type Membership, type Profile, type Workspace } from "../../lib/cloud";
import { IconCheck, IconRefresh, IconTrash, IconX } from "../Icons";

type Props = {
  workspace: Workspace;
  user: User;
  toast: (msg: string) => void;
};

export function MembersPanel({ workspace, user, toast }: Props) {
  const [members, setMembers] = useState<Membership[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const sb = requireCloud();
      const { data, error: mErr } = await sb
        .from("workspace_members")
        .select("*")
        .eq("workspace_id", workspace.id)
        .order("requested_at", { ascending: false });
      if (mErr) throw mErr;
      const list = (data ?? []) as Membership[];
      setMembers(list);
      const ids = [...new Set(list.map((m) => m.user_id))];
      if (ids.length > 0) {
        const { data: profs, error: pErr } = await sb.from("profiles").select("*").in("id", ids);
        if (pErr) throw pErr;
        const map: Record<string, Profile> = {};
        for (const p of (profs ?? []) as Profile[]) map[p.id] = p;
        setProfiles(map);
      } else {
        setProfiles({});
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load members");
    } finally {
      setLoading(false);
    }
  }, [workspace.id]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const pending = useMemo(
    () => members.filter((m) => m.role === "student" && m.status === "pending"),
    [members],
  );
  const approved = useMemo(
    () => members.filter((m) => m.role === "student" && m.status === "approved"),
    [members],
  );
  const rejected = useMemo(
    () => members.filter((m) => m.role === "student" && m.status === "rejected"),
    [members],
  );
  const admins = useMemo(() => members.filter((m) => m.role !== "student" && m.status === "approved"), [members]);

  const setStatus = async (member: Membership, status: "approved" | "rejected") => {
    setWorkingId(member.id);
    setError("");
    try {
      const sb = requireCloud();
      const patch =
        status === "approved"
          ? { status, approved_at: new Date().toISOString(), approved_by: user.id }
          : { status, approved_at: null, approved_by: null };
      const { error: err } = await sb.from("workspace_members").update(patch).eq("id", member.id);
      if (err) throw err;
      toast(status === "approved" ? "Student approved" : "Request declined");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update member");
    } finally {
      setWorkingId(null);
    }
  };

  const removeMember = async (member: Membership) => {
    const prof = profiles[member.user_id];
    const label = prof?.full_name || prof?.email || "this student";
    if (!window.confirm(`Remove ${label} from ${workspace.name}? They will need a join code + approval to re-enter.`)) return;
    setWorkingId(member.id);
    try {
      const sb = requireCloud();
      const { error: err } = await sb.from("workspace_members").delete().eq("id", member.id);
      if (err) throw err;
      toast("Member removed");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove member");
    } finally {
      setWorkingId(null);
    }
  };

  return (
    <section className="ws-members">
      <div className="ws-section-head">
        <div>
          <h3>Members</h3>
          <p className="muted small">Approve students who join with your department code. Only approved students see the workspace.</p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => setReloadKey((k) => k + 1)}>
          <IconRefresh size={16} /> Refresh
        </button>
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {loading ? (
        <div className="card">
          <p className="muted">Loading members…</p>
        </div>
      ) : (
        <>
          <div className="card ws-subcard">
            <div className="ws-section-head">
              <h4>Pending approvals</h4>
              <span className={"pill" + (pending.length > 0 ? " pill-emerald" : "")}>{pending.length}</span>
            </div>
            {pending.length === 0 ? (
              <p className="muted small">No pending requests. Share the join code with your class.</p>
            ) : (
              <ul className="ws-member-list">
                {pending.map((m) => {
                  const p = profiles[m.user_id];
                  const working = workingId === m.id;
                  return (
                    <li key={m.id} className="ws-member-row">
                      <div className="ws-member-id">
                        <b>{p?.full_name || p?.email || "Student"}</b>
                        <span>{p?.email}</span>
                      </div>
                      <div className="ws-member-actions">
                        <button className="btn btn-primary btn-sm" disabled={working} onClick={() => setStatus(m, "approved")}>
                          <IconCheck size={15} /> Approve
                        </button>
                        <button className="btn btn-ghost btn-sm" disabled={working} onClick={() => setStatus(m, "rejected")}>
                          <IconX size={15} /> Decline
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="card ws-subcard">
            <div className="ws-section-head">
              <h4>Approved students</h4>
              <span className="pill">{approved.length}</span>
            </div>
            {approved.length === 0 ? (
              <p className="muted small">No approved students yet.</p>
            ) : (
              <ul className="ws-member-list">
                {approved.map((m) => {
                  const p = profiles[m.user_id];
                  return (
                    <li key={m.id} className="ws-member-row">
                      <div className="ws-member-id">
                        <b>{p?.full_name || p?.email || "Student"}</b>
                        <span>
                          {[p?.email, m.roll_no, m.branch, m.semester ? `Sem ${m.semester}` : ""].filter(Boolean).join(" · ")}
                        </span>
                      </div>
                      <button
                        className="icon-btn icon-btn-sm icon-btn-quiet"
                        aria-label={`Remove ${p?.full_name || p?.email || "student"}`}
                        disabled={workingId === m.id}
                        onClick={() => removeMember(m)}
                      >
                        <IconTrash size={16} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {rejected.length > 0 && (
              <p className="field-hint" style={{ marginTop: 10 }}>
                {rejected.length} declined request{rejected.length === 1 ? "" : "s"} — they can re-request with the code.
              </p>
            )}
          </div>

          <div className="card ws-subcard">
            <h4>Workspace admins</h4>
            <ul className="ws-member-list">
              {admins.map((m) => {
                const p = profiles[m.user_id];
                return (
                  <li key={m.id} className="ws-member-row">
                    <div className="ws-member-id">
                      <b>{p?.full_name || p?.email || "Admin"}</b>
                      <span>{p?.email}</span>
                    </div>
                    <span className="pill">{m.role === "institute_admin" ? "Dean" : "HOD"}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      )}
    </section>
  );
}

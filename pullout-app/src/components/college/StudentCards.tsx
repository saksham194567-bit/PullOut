import { useEffect, useMemo, useState } from "react";
import {
  normalizeRecord,
  requireCloud,
  type Membership,
  type Profile,
  type Progress,
  type RoadmapItem,
  type Roadmap,
  type StudentRecord,
} from "../../lib/cloud";
import { IconChevronRight, IconRefresh } from "../Icons";

type Props = {
  workspaceIds: string[];
  title?: string;
  subtitle?: string;
};

type StudentRow = {
  userId: string;
  profile: Profile;
  membership: Membership;
  record: StudentRecord | null;
  doneItems: number;
  totalItems: number;
};

function initials(name: string, email: string): string {
  const source = name.trim() || email;
  const parts = source.split(/[\s.@_]+/).filter(Boolean);
  return (parts[0]?.[0] ?? "S").toUpperCase() + (parts[1]?.[0] ?? "").toUpperCase();
}

export function StudentCards({ workspaceIds, title = "Student cards", subtitle }: Props) {
  const [rows, setRows] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [openIds, setOpenIds] = useState<Set<string>>(new Set());
  const [reloadKey, setReloadKey] = useState(0);

  const idsKey = workspaceIds.join(",");

  useEffect(() => {
    let active = true;
    (async () => {
      if (workspaceIds.length === 0) {
        setRows([]);
        setLoading(false);
        return;
      }
      setLoading(true);
      setError("");
      try {
        const sb = requireCloud();
        const { data: memberData, error: memErr } = await sb
          .from("workspace_members")
          .select("*, workspace:workspaces(*)")
          .in("workspace_id", workspaceIds)
          .eq("role", "student")
          .eq("status", "approved")
          .order("approved_at", { ascending: false });
        if (memErr) throw memErr;
        const members = (memberData ?? []) as Membership[];
        const userIds = [...new Set(members.map((m) => m.user_id))];
        if (userIds.length === 0) {
          if (active) {
            setRows([]);
            setLoading(false);
          }
          return;
        }

        const [profRes, recRes, progRes, roadmapRes] = await Promise.all([
          sb.from("profiles").select("*").in("id", userIds),
          sb.from("student_records").select("*").in("user_id", userIds),
          sb.from("roadmap_progress").select("user_id,item_id,status").in("user_id", userIds).eq("status", "done"),
          sb.from("roadmaps").select("id").in("workspace_id", workspaceIds).eq("published", true),
        ]);
        for (const res of [profRes, recRes, progRes, roadmapRes]) {
          if (res.error) throw res.error;
        }
        const roadmapIds = ((roadmapRes.data ?? []) as Pick<Roadmap, "id">[]).map((r) => r.id);
        let itemIds = new Set<string>();
        if (roadmapIds.length > 0) {
          const { data: itemData, error: itemErr } = await sb
            .from("roadmap_items")
            .select("id")
            .in("roadmap_id", roadmapIds);
          if (itemErr) throw itemErr;
          itemIds = new Set(((itemData ?? []) as Pick<RoadmapItem, "id">[]).map((i) => i.id));
        }

        const profileMap = new Map(((profRes.data ?? []) as Profile[]).map((p) => [p.id, p]));
        const recordMap = new Map(
          ((recRes.data ?? []) as StudentRecord[]).map((r) => [r.user_id, normalizeRecord(r)]),
        );
        const doneMap = new Map<string, number>();
        for (const p of (progRes.data ?? []) as Pick<Progress, "user_id" | "item_id" | "status">[]) {
          if (itemIds.has(p.item_id)) doneMap.set(p.user_id, (doneMap.get(p.user_id) ?? 0) + 1);
        }

        const list: StudentRow[] = members.map((m) => {
          const profile =
            profileMap.get(m.user_id) ??
            ({ id: m.user_id, email: "", full_name: "Student", created_at: new Date().toISOString() } as Profile);
          return {
            userId: m.user_id,
            profile,
            membership: m,
            record: recordMap.get(m.user_id) ?? null,
            doneItems: doneMap.get(m.user_id) ?? 0,
            totalItems: itemIds.size,
          };
        });
        list.sort((a, b) => {
          const an = (a.profile.full_name || a.profile.email || "").toLowerCase();
          const bn = (b.profile.full_name || b.profile.email || "").toLowerCase();
          return an.localeCompare(bn);
        });
        if (active) setRows(list);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load student cards");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey, reloadKey]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => {
      const rec = r.record;
      const haystack = [
        r.profile.full_name,
        r.profile.email ?? "",
        rec?.roll_no ?? "",
        rec?.branch ?? "",
        rec?.bio ?? "",
        ...(rec?.skills ?? []).map((s) => s.name),
        ...(rec?.projects ?? []).map((p) => `${p.title} ${p.description}`),
        ...(rec?.certifications ?? []).map((c) => `${c.name} ${c.issuer}`),
      ]
        .join(" ")
        .toLowerCase();
      return q.split(/\s+/).every((part) => haystack.includes(part));
    });
  }, [rows, search]);

  const toggle = (id: string) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <section className="ws-students">
      <div className="ws-section-head">
        <div>
          <h3>{title}</h3>
          <p className="muted small">{subtitle ?? "Approved students in this workspace. Only department admins can see cards."}</p>
        </div>
        <button className="btn btn-ghost btn-sm" onClick={() => setReloadKey((k) => k + 1)}>
          <IconRefresh size={16} /> Refresh
        </button>
      </div>

      {error && (
        <div className="card ws-error" role="alert">
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="card">
          <p className="muted">Loading student cards…</p>
        </div>
      ) : rows.length === 0 ? (
        <div className="card empty-card ws-empty">
          <h2>No approved students yet.</h2>
          <p className="muted">Once students join with the department code and are approved, their cards appear here.</p>
        </div>
      ) : (
        <>
          <div className="ws-search-row">
            <input
              className="input"
              type="search"
              placeholder="Search name, roll no, skill, project…"
              aria-label="Search student cards"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <span className="pill">
              {filtered.length} of {rows.length}
            </span>
          </div>
          {filtered.length === 0 ? (
            <div className="card">
              <p className="muted">No student matches “{search}”.</p>
            </div>
          ) : (
            <div className="ws-card-list">
              {filtered.map((row) => {
                const rec = row.record;
                const open = openIds.has(row.userId);
                const name = row.profile.full_name || row.profile.email || "Student";
                const pct = row.totalItems > 0 ? Math.round((row.doneItems / row.totalItems) * 100) : 0;
                return (
                  <article className={"card ws-student-card" + (open ? " open" : "")} key={row.userId}>
                    <button className="ws-student-head" onClick={() => toggle(row.userId)} aria-expanded={open}>
                      <span className="ws-avatar" aria-hidden="true">
                        {initials(name, row.profile.email ?? "")}
                      </span>
                      <span className="ws-student-id">
                        <span className="ws-student-name">{name}</span>
                        <span className="ws-student-email">{row.profile.email}</span>
                        <span className="ws-student-meta">
                          {[rec?.roll_no, rec?.branch || row.membership.branch, rec?.semester || row.membership.semester]
                            .filter(Boolean)
                            .join(" · ") || "Card not filled yet"}
                        </span>
                      </span>
                      <span className="ws-student-stats">
                        {rec?.cgpa !== null && rec?.cgpa !== undefined && <span className="pill pill-emerald">CGPA {rec.cgpa}</span>}
                        {row.totalItems > 0 && <span className="pill">Roadmap {pct}%</span>}
                        <span className="ws-chevron">
                          <IconChevronRight size={18} />
                        </span>
                      </span>
                    </button>

                    {((rec?.skills?.length ?? 0) > 0 || (rec?.projects?.length ?? 0) > 0) && (
                      <div className="ws-student-tags">
                        {(rec?.skills ?? []).slice(0, 8).map((s) => (
                          <span className="ws-tag" key={s.name}>
                            {s.name}
                            <i>{s.level}/5</i>
                          </span>
                        ))}
                        {(rec?.skills?.length ?? 0) > 8 && <span className="ws-tag">+{rec!.skills.length - 8} more</span>}
                        {rec?.projects?.[0] && (
                          <span className="ws-tag ws-tag-project">
                            {rec.projects[0].title}
                            {rec.projects.length > 1 ? ` +${rec.projects.length - 1}` : ""}
                          </span>
                        )}
                      </div>
                    )}

                    {open && (
                      <div className="ws-student-body">
                        {!rec ? (
                          <p className="muted small">
                            This student has not filled their card yet. Ask them to open <b>My card</b> inside the
                            workspace.
                          </p>
                        ) : (
                          <>
                            {rec.bio && <p className="ws-student-bio">{rec.bio}</p>}
                            <div className="ws-card-grid">
                              <div className="ws-card-block">
                                <h5>Academics</h5>
                                <p className="ws-kv">
                                  <span>CGPA</span>
                                  <b>{rec.cgpa ?? "—"}</b>
                                </p>
                                <p className="ws-kv">
                                  <span>Branch / Sem</span>
                                  <b>{[rec.branch, rec.semester].filter(Boolean).join(" · ") || "—"}</b>
                                </p>
                                <p className="ws-kv">
                                  <span>Roll no</span>
                                  <b>{rec.roll_no || "—"}</b>
                                </p>
                                {rec.sgpa.length > 0 ? (
                                  <div className="ws-sgpa-list">
                                    {rec.sgpa.map((s, i) => (
                                      <span className="ws-sgpa" key={`${s.semester}-${i}`}>
                                        Sem {s.semester}
                                        <b>{s.sgpa}</b>
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="muted small">No SGPA added.</p>
                                )}
                              </div>

                              <div className="ws-card-block">
                                <h5>Skills</h5>
                                {rec.skills.length === 0 ? (
                                  <p className="muted small">No skills added.</p>
                                ) : (
                                  <ul className="ws-skill-list">
                                    {rec.skills.map((s) => (
                                      <li key={s.name}>
                                        <span>{s.name}</span>
                                        <span className="ws-level-dots" aria-label={`Level ${s.level} of 5`}>
                                          {[1, 2, 3, 4, 5].map((n) => (
                                            <i key={n} className={n <= s.level ? "on" : ""} />
                                          ))}
                                        </span>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>

                              <div className="ws-card-block">
                                <h5>Projects</h5>
                                {rec.projects.length === 0 ? (
                                  <p className="muted small">No projects added.</p>
                                ) : (
                                  <ul className="ws-project-list">
                                    {rec.projects.map((p, i) => (
                                      <li key={`${p.title}-${i}`}>
                                        <b>{p.title}</b>
                                        {p.description && <span>{p.description}</span>}
                                        {p.link && (
                                          <a className="ws-link" href={p.link} target="_blank" rel="noreferrer">
                                            View project
                                          </a>
                                        )}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>

                              <div className="ws-card-block">
                                <h5>Certifications</h5>
                                {rec.certifications.length === 0 ? (
                                  <p className="muted small">No certifications added.</p>
                                ) : (
                                  <ul className="ws-project-list">
                                    {rec.certifications.map((c, i) => (
                                      <li key={`${c.name}-${i}`}>
                                        <b>{c.name}</b>
                                        <span>{[c.issuer, c.year].filter(Boolean).join(" · ")}</span>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                                {row.totalItems > 0 && (
                                  <p className="ws-kv" style={{ marginTop: 12 }}>
                                    <span>Roadmap</span>
                                    <b>
                                      {row.doneItems}/{row.totalItems} items done
                                    </b>
                                  </p>
                                )}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}

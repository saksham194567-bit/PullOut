import { useEffect, useMemo, useState } from "react";
import {
  normalizeRecord,
  requireCloud,
  type Membership,
  type Profile,
  type Progress,
  type Roadmap,
  type RoadmapItem,
  type StudentRecord,
} from "../../lib/cloud";
import { IconRefresh } from "../Icons";
import { StudentProfileSheet } from "./StudentProfileSheet";

type Props = {
  workspaceIds: string[];
  title?: string;
  subtitle?: string;
};

export type StudentCardRow = {
  userId: string;
  profile: Profile;
  membership: Membership;
  record: StudentRecord | null;
  doneItems: number;
  totalItems: number;
};

type SortMode = "name" | "cgpa" | "roadmap";

function initials(name: string, email: string): string {
  const source = name.trim() || email;
  const parts = source.split(/[\s.@_]+/).filter(Boolean);
  return (parts[0]?.[0] ?? "S").toUpperCase() + (parts[1]?.[0] ?? "").toUpperCase();
}

export function StudentCards({ workspaceIds, title = "Student cards", subtitle }: Props) {
  const [rows, setRows] = useState<StudentCardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortMode>("name");
  const [selectedId, setSelectedId] = useState<string | null>(null);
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
        const { data: memberData, error: memberErr } = await sb
          .from("workspace_members")
          .select("*, workspace:workspaces(*)")
          .in("workspace_id", workspaceIds)
          .eq("role", "student")
          .eq("status", "approved")
          .order("approved_at", { ascending: false });
        if (memberErr) throw memberErr;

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
          sb
            .from("roadmap_progress")
            .select("user_id,item_id,status")
            .in("user_id", userIds)
            .eq("status", "done"),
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

        const list: StudentCardRow[] = members.map((m) => {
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
    let list = rows;
    if (q) {
      list = rows.filter((r) => {
        const rec = r.record;
        const haystack = [
          r.profile.full_name,
          r.profile.email ?? "",
          rec?.roll_no ?? "",
          rec?.branch ?? "",
          rec?.bio ?? "",
          r.membership.workspace?.name ?? "",
          ...(rec?.skills ?? []).map((s) => s.name),
          ...(rec?.projects ?? []).map((p) => `${p.title} ${p.description}`),
          ...(rec?.certifications ?? []).map((c) => `${c.name} ${c.issuer}`),
        ]
          .join(" ")
          .toLowerCase();
        return q.split(/\s+/).every((part) => haystack.includes(part));
      });
    }
    const ordered = [...list];
    if (sort === "cgpa") {
      ordered.sort((a, b) => (b.record?.cgpa ?? -1) - (a.record?.cgpa ?? -1));
    } else if (sort === "roadmap") {
      const pct = (r: StudentCardRow) => (r.totalItems > 0 ? r.doneItems / r.totalItems : 0);
      ordered.sort((a, b) => pct(b) - pct(a));
    } else {
      ordered.sort((a, b) => {
        const an = (a.profile.full_name || a.profile.email || "").toLowerCase();
        const bn = (b.profile.full_name || b.profile.email || "").toLowerCase();
        return an.localeCompare(bn);
      });
    }
    return ordered;
  }, [rows, search, sort]);

  const selected = useMemo(
    () => (selectedId ? rows.find((r) => r.userId === selectedId) ?? null : null),
    [rows, selectedId],
  );

  return (
    <section className="ws-students">
      <div className="ws-section-head">
        <div>
          <h3>{title}</h3>
          <p className="muted small">
            {subtitle ?? "Approved students in this workspace. Tap a card to see their profile details."}
          </p>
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
          <div className="ws-search-row ws-smart-toolbar">
            <input
              className="input"
              type="search"
              placeholder="Search name, roll no, skill, project…"
              aria-label="Search student cards"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              className="input ws-smart-sort"
              aria-label="Sort student cards"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortMode)}
            >
              <option value="name">Sort: Name</option>
              <option value="cgpa">Sort: Highest CGPA</option>
              <option value="roadmap">Sort: Roadmap progress</option>
            </select>
            <span className="pill">
              {filtered.length} of {rows.length}
            </span>
          </div>
          {filtered.length === 0 ? (
            <div className="card">
              <p className="muted">No student matches “{search}”.</p>
            </div>
          ) : (
            <div className="ws-smart-grid">
              {filtered.map((row) => {
                const rec = row.record;
                const name = row.profile.full_name || row.profile.email || "Student";
                const pct = row.totalItems > 0 ? Math.round((row.doneItems / row.totalItems) * 100) : 0;
                const projectCount = rec?.projects.filter((p) => p.title.trim()).length ?? 0;
                const certCount = rec?.certifications.filter((c) => c.name.trim()).length ?? 0;
                return (
                  <article className="card ws-smart-card" key={row.userId}>
                    <button
                      type="button"
                      className="ws-smart-card-btn"
                      onClick={() => setSelectedId(row.userId)}
                      aria-label={`Open ${name}'s profile`}
                    >
                      <span className="ws-smart-top">
                        <span className="ws-avatar" aria-hidden="true">
                          {initials(name, row.profile.email ?? "")}
                        </span>
                        {rec?.cgpa !== null && rec?.cgpa !== undefined && (
                          <span className="pill pill-emerald">CGPA {rec.cgpa}</span>
                        )}
                      </span>
                      <span className="ws-smart-name">{name}</span>
                      <span className="ws-smart-email">{row.profile.email}</span>
                      <span className="ws-smart-meta">
                        {[
                          rec?.roll_no,
                          rec?.branch || row.membership.branch,
                          rec?.semester || row.membership.semester,
                        ]
                          .filter(Boolean)
                          .join(" · ") || "Card not filled yet"}
                      </span>

                      {rec && (
                        <span className="ws-smart-pills">
                          <span className="pill">
                            {projectCount} project{projectCount === 1 ? "" : "s"}
                          </span>
                          <span className="pill">
                            {certCount} cert{certCount === 1 ? "" : "s"}
                          </span>
                          {row.totalItems > 0 && <span className="pill">Roadmap {pct}%</span>}
                        </span>
                      )}

                      {rec && rec.skills.length > 0 && (
                        <span className="ws-smart-tags">
                          {rec.skills.slice(0, 3).map((s) => (
                            <span className="ws-tag" key={s.name}>
                              {s.name}
                            </span>
                          ))}
                          {rec.skills.length > 3 && <span className="ws-tag">+{rec.skills.length - 3}</span>}
                        </span>
                      )}

                      <span className="ws-smart-foot">
                        <span>{rec ? "Student card" : "No card yet"}</span>
                        <span>Tap for details</span>
                      </span>
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {selected && <StudentProfileSheet row={selected} onClose={() => setSelectedId(null)} />}
    </section>
  );
}

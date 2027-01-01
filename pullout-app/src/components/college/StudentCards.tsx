import { useEffect, useMemo, useState } from "react";
import {
  cloudErrorMessage,
  getStudentEngagement,
  normalizeRecord,
  requireCloud,
  type Badge,
  type Membership,
  type Profile,
  type Progress,
  type Roadmap,
  type RoadmapItem,
  type StudentBadge,
  type StudentEngagement,
  type StudentRecord,
  type StudentStreak,
} from "../../lib/cloud";
import { IconRefresh } from "../Icons";
import { CompletenessRing } from "./EngagementUI";
import { StudentProfileSheet } from "./StudentProfileSheet";

type Props = {
  workspaceIds: string[];
  title?: string;
  subtitle?: string;
  toast?: (msg: string) => void;
};

export type StudentCardRow = {
  userId: string;
  profile: Profile;
  membership: Membership;
  record: StudentRecord | null;
  doneItems: number;
  totalItems: number;
  badges: StudentBadge[];
  streak: StudentStreak | null;
  engagement: StudentEngagement;
};

type SortMode = "name" | "xp" | "completeness" | "roadmap";

function initials(name: string, email: string): string {
  const source = name.trim() || email;
  const parts = source.split(/[\s.@_]+/).filter(Boolean);
  return (parts[0]?.[0] ?? "S").toUpperCase() + (parts[1]?.[0] ?? "").toUpperCase();
}

export function StudentCards({ workspaceIds, title = "Student cards", subtitle, toast }: Props) {
  const [rows, setRows] = useState<StudentCardRow[]>([]);
  const [badgesCatalog, setBadgesCatalog] = useState<Badge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<SortMode>("name");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [badgeBusy, setBadgeBusy] = useState<string | null>(null);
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
        const [memberRes, catalogRes] = await Promise.all([
          sb
            .from("workspace_members")
            .select("*, workspace:workspaces(*)")
            .in("workspace_id", workspaceIds)
            .eq("role", "student")
            .eq("status", "approved")
            .order("approved_at", { ascending: false }),
          sb.from("badges").select("*").order("sort_order", { ascending: true }),
        ]);
        if (memberRes.error) throw memberRes.error;
        if (catalogRes.error) throw catalogRes.error;
        if (active) setBadgesCatalog((catalogRes.data ?? []) as Badge[]);

        const members = (memberRes.data ?? []) as Membership[];
        const userIds = [...new Set(members.map((m) => m.user_id))];
        if (userIds.length === 0) {
          if (active) {
            setRows([]);
            setLoading(false);
          }
          return;
        }

        const [profRes, recRes, progRes, roadmapRes, badgeRes, streakRes] = await Promise.all([
          sb.from("profiles").select("*").in("id", userIds),
          sb.from("student_records").select("*").in("user_id", userIds),
          sb
            .from("roadmap_progress")
            .select("user_id,item_id,status")
            .in("user_id", userIds)
            .eq("status", "done"),
          sb.from("roadmaps").select("id").in("workspace_id", workspaceIds).eq("published", true),
          sb.from("student_badges").select("*").in("user_id", userIds),
          sb.from("student_streaks").select("*").in("user_id", userIds),
        ]);
        for (const res of [profRes, recRes, progRes, roadmapRes, badgeRes, streakRes]) {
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
        const badgeMap = new Map<string, StudentBadge[]>();
        for (const b of (badgeRes.data ?? []) as StudentBadge[]) {
          const list = badgeMap.get(b.user_id) ?? [];
          list.push(b);
          badgeMap.set(b.user_id, list);
        }
        const streakMap = new Map(
          ((streakRes.data ?? []) as StudentStreak[]).map((s) => [s.user_id, s]),
        );

        const list: StudentCardRow[] = members.map((m) => {
          const profile =
            profileMap.get(m.user_id) ??
            ({ id: m.user_id, email: "", full_name: "Student", created_at: new Date().toISOString() } as Profile);
          const record = recordMap.get(m.user_id) ?? null;
          const doneItems = doneMap.get(m.user_id) ?? 0;
          return {
            userId: m.user_id,
            profile,
            membership: m,
            record,
            doneItems,
            totalItems: itemIds.size,
            badges: badgeMap.get(m.user_id) ?? [],
            streak: streakMap.get(m.user_id) ?? null,
            engagement: getStudentEngagement(record, doneItems),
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
    if (sort === "xp") ordered.sort((a, b) => b.engagement.xp - a.engagement.xp);
    else if (sort === "completeness") ordered.sort((a, b) => b.engagement.completeness - a.engagement.completeness);
    else if (sort === "roadmap") {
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

  const catalogByCode = useMemo(() => {
    const map = new Map<string, Badge>();
    for (const b of badgesCatalog) map.set(b.code, b);
    return map;
  }, [badgesCatalog]);

  const selected = useMemo(
    () => (selectedId ? rows.find((r) => r.userId === selectedId) ?? null : null),
    [rows, selectedId],
  );

  const awardBadge = async (userId: string, code: string) => {
    setBadgeBusy(code);
    try {
      const { error: err } = await requireCloud().rpc("award_student_badge", {
        p_user: userId,
        p_code: code,
      });
      if (err) throw err;
      toast?.("Recognition badge awarded");
      setReloadKey((k) => k + 1);
    } catch (err) {
      toast?.(cloudErrorMessage(err));
    } finally {
      setBadgeBusy(null);
    }
  };

  const revokeBadge = async (userId: string, code: string) => {
    setBadgeBusy(code);
    try {
      const { error: err } = await requireCloud().rpc("revoke_student_badge", {
        p_user: userId,
        p_code: code,
      });
      if (err) throw err;
      toast?.("Recognition badge removed");
      setReloadKey((k) => k + 1);
    } catch (err) {
      toast?.(cloudErrorMessage(err));
    } finally {
      setBadgeBusy(null);
    }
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
              <option value="xp">Sort: Highest XP</option>
              <option value="completeness">Sort: Profile complete</option>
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
                const eng = row.engagement;
                const name = row.profile.full_name || row.profile.email || "Student";
                const pct = row.totalItems > 0 ? Math.round((row.doneItems / row.totalItems) * 100) : 0;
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
                        <CompletenessRing pct={eng.completeness} size={48} />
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

                      <span className="ws-smart-pills">
                        <span className="pill pill-emerald">
                          Lv {eng.level} · {eng.levelName}
                        </span>
                        {rec?.cgpa !== null && rec?.cgpa !== undefined && (
                          <span className="pill">CGPA {rec.cgpa}</span>
                        )}
                        {row.streak && row.streak.current_streak > 0 && (
                          <span className="pill ws-streak-pill">🔥 {row.streak.current_streak}d</span>
                        )}
                      </span>

                      <span className="ws-smart-xp">
                        <span className="ws-smart-xp-label">
                          <span>XP {eng.xp}</span>
                          <span>{eng.nextXp ? `${eng.nextXp} next` : "Max level"}</span>
                        </span>
                        <span className="bar ws-progressbar ws-smart-xpbar" aria-hidden="true">
                          <span style={{ width: `${eng.levelProgress}%` }} />
                        </span>
                      </span>

                      {rec && (rec.skills.length > 0 || rec.projects.length > 0) && (
                        <span className="ws-smart-tags">
                          {rec.skills.slice(0, 3).map((s) => (
                            <span className="ws-tag" key={s.name}>
                              {s.name}
                            </span>
                          ))}
                          {rec.skills.length > 3 && <span className="ws-tag">+{rec.skills.length - 3}</span>}
                        </span>
                      )}

                      {row.badges.length > 0 && (
                        <span className="ws-smart-badge-row" aria-label={`${row.badges.length} badges earned`}>
                          {row.badges.slice(0, 6).map((b) => (
                            <span
                              className="ws-smart-badge-icon"
                              key={b.badge_code}
                              title={catalogByCode.get(b.badge_code)?.name ?? b.badge_code}
                            >
                              {catalogByCode.get(b.badge_code)?.icon ?? "🏅"}
                            </span>
                          ))}
                          {row.badges.length > 6 && (
                            <span className="ws-smart-badge-more">+{row.badges.length - 6}</span>
                          )}
                        </span>
                      )}

                      <span className="ws-smart-foot">
                        <span>{row.badges.length} badge{row.badges.length === 1 ? "" : "s"}</span>
                        {row.totalItems > 0 && <span>Roadmap {pct}%</span>}
                      </span>
                    </button>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}

      {selected && (
        <StudentProfileSheet
          row={selected}
          badges={badgesCatalog}
          busyBadge={badgeBusy}
          onAward={(code) => awardBadge(selected.userId, code)}
          onRevoke={(code) => revokeBadge(selected.userId, code)}
          onClose={() => setSelectedId(null)}
          toast={toast}
        />
      )}
    </section>
  );
}

import { useEffect } from "react";
import { formatShortDate, type Badge } from "../../lib/cloud";
import { BadgeShelf, CompletenessRing } from "./EngagementUI";
import type { StudentCardRow } from "./StudentCards";

type Props = {
  row: StudentCardRow;
  badges: Badge[];
  busyBadge: string | null;
  onAward: (code: string) => void;
  onRevoke: (code: string) => void;
  onClose: () => void;
  toast?: (msg: string) => void;
};

function initials(name: string, email: string): string {
  const source = name.trim() || email;
  const parts = source.split(/[\s.@_]+/).filter(Boolean);
  return (parts[0]?.[0] ?? "S").toUpperCase() + (parts[1]?.[0] ?? "").toUpperCase();
}

export function StudentProfileSheet({ row, badges, busyBadge, onAward, onRevoke, onClose, toast }: Props) {
  const rec = row.record;
  const profile = row.profile;
  const name = profile.full_name || profile.email || "Student";
  const eng = row.engagement;
  const streak = row.streak;
  const earnedMap: Record<string, (typeof row.badges)[number]> = {};
  for (const b of row.badges) earnedMap[b.badge_code] = b;
  const roadmapPct = row.totalItems > 0 ? Math.round((row.doneItems / row.totalItems) * 100) : 0;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const copyEmail = async () => {
    if (!profile.email) return;
    try {
      await navigator.clipboard.writeText(profile.email);
      toast?.(`Copied ${profile.email}`);
    } catch {
      toast?.(profile.email);
    }
  };

  return (
    <div className="ws-sheet-backdrop" onMouseDown={onClose}>
      <div
        className="ws-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="student-sheet-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="ws-sheet-head">
          <span className="ws-avatar ws-avatar-lg" aria-hidden="true">
            {initials(name, profile.email ?? "")}
          </span>
          <div className="ws-student-id">
            <h2 id="student-sheet-title">{name}</h2>
            <span className="ws-student-email">{profile.email}</span>
            <span className="ws-student-meta">
              {[
                rec?.roll_no,
                rec?.branch || row.membership.branch,
                rec?.semester || row.membership.semester,
                row.membership.workspace?.name,
              ]
                .filter(Boolean)
                .join(" · ") || "Card not filled yet"}
            </span>
          </div>
          <button type="button" className="icon-btn ws-sheet-close" aria-label="Close student profile" onClick={onClose}>
            ✕
          </button>
        </header>

        <div className="ws-sheet-body">
          <section className="ws-sheet-engagement" aria-label="Engagement summary">
            <CompletenessRing pct={eng.completeness} size={64} />
            <div className="ws-sheet-engagement-main">
              <div className="ws-smart-pills">
                <span className="pill pill-emerald">
                  Lv {eng.level} · {eng.levelName}
                </span>
                <span className="pill">XP {eng.xp}</span>
                {streak && streak.current_streak > 0 && (
                  <span className="pill ws-streak-pill">🔥 {streak.current_streak} day streak</span>
                )}
              </div>
              <div className="bar ws-progressbar ws-smart-xpbar" aria-hidden="true">
                <span style={{ width: `${eng.levelProgress}%` }} />
              </div>
              <p className="field-hint">
                {eng.missing.length === 0
                  ? "Profile complete — great work."
                  : `Still missing: ${eng.missing.slice(0, 4).join(", ")}${eng.missing.length > 4 ? "…" : ""}`}
              </p>
            </div>
          </section>

          <div className="ws-sheet-actions">
            {profile.email && (
              <button type="button" className="btn btn-ghost btn-sm" onClick={copyEmail}>
                Copy email
              </button>
            )}
            {profile.email && (
              <a className="btn btn-ghost btn-sm" href={`mailto:${profile.email}`}>
                Email student
              </a>
            )}
          </div>

          <section className="ws-sheet-section">
            <div className="ws-section-head">
              <div>
                <h3>Badge shelf</h3>
                <p className="muted small">
                  {row.badges.length} earned. Recognition badges can be awarded by the HOD or Dean.
                </p>
              </div>
            </div>
            <BadgeShelf
              badges={badges}
              earned={earnedMap}
              adminView
              busyCode={busyBadge}
              onAward={onAward}
              onRevoke={onRevoke}
            />
          </section>

          {!rec ? (
            <section className="ws-sheet-section">
              <p className="muted small">
                This student has not filled their card yet. Ask them to open <b>My card</b> inside the workspace.
              </p>
            </section>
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
                        {row.doneItems}/{row.totalItems} items · {roadmapPct}%
                      </b>
                    </p>
                  )}
                  {rec.updated_at && (
                    <p className="ws-kv" style={{ marginTop: 8 }}>
                      <span>Card updated</span>
                      <b>{formatShortDate(rec.updated_at.slice(0, 10))}</b>
                    </p>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

import { formatShortDate, type Badge, type StudentBadge } from "../../lib/cloud";

export function CompletenessRing({ pct, size = 56 }: { pct: number; size?: number }) {
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  const radius = 16;
  const circumference = 2 * Math.PI * radius;
  const dash = (clamped / 100) * circumference;
  return (
    <span
      className="ws-ring"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Profile ${clamped}% complete`}
    >
      <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
        <circle className="ws-ring-track" cx="20" cy="20" r={radius} fill="none" strokeWidth="4" />
        <circle
          className="ws-ring-fill"
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${circumference}`}
          transform="rotate(-90 20 20)"
        />
      </svg>
      <span className="ws-ring-text" style={{ fontSize: Math.max(10, Math.round(size * 0.24)) }}>
        {clamped}%
      </span>
    </span>
  );
}

type BadgeShelfProps = {
  badges: Badge[];
  earned: Record<string, StudentBadge>;
  adminView?: boolean;
  busyCode?: string | null;
  onAward?: (code: string) => void;
  onRevoke?: (code: string) => void;
};

export function BadgeShelf({
  badges,
  earned,
  adminView = false,
  busyCode = null,
  onAward,
  onRevoke,
}: BadgeShelfProps) {
  if (badges.length === 0) {
    return <p className="muted small">Badge catalog is loading…</p>;
  }
  const sorted = [...badges].sort((a, b) => a.sort_order - b.sort_order);
  return (
    <div className="ws-badge-shelf">
      {sorted.map((badge) => {
        const award = earned[badge.code];
        const isEarned = Boolean(award);
        const busy = busyCode === badge.code;
        return (
          <div
            key={badge.code}
            className={
              "ws-badge-tile" +
              (isEarned ? " is-earned" : " is-locked") +
              (badge.kind === "admin" ? " is-admin" : "")
            }
          >
            <span className="ws-badge-icon" aria-hidden="true">
              {badge.icon}
            </span>
            <div className="ws-badge-copy">
              <b>{badge.name}</b>
              <span>{badge.description}</span>
              <small className="ws-badge-criteria">Criteria: {badge.criteria}</small>
              {isEarned && award ? (
                <small>
                  {badge.kind === "admin" ? "Awarded by HOD/Dean" : "Auto-earned"} ·{" "}
                  {formatShortDate(award.awarded_at.slice(0, 10))}
                </small>
              ) : (
                <small>Not earned yet</small>
              )}
            </div>
            {adminView && badge.kind === "admin" && (
              <div className="ws-badge-action">
                {isEarned ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm ws-badge-btn"
                    disabled={busy}
                    onClick={() => onRevoke?.(badge.code)}
                  >
                    {busy ? "…" : "Remove"}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm ws-badge-btn"
                    disabled={busy}
                    onClick={() => onAward?.(badge.code)}
                  >
                    {busy ? "…" : "Award"}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

import { useEffect, useState } from "react";
import {
  getStudentEngagement,
  normalizeRecord,
  requireCloud,
  type Badge,
  type StudentBadge,
  type StudentRecord,
  type StudentStreak,
} from "../../lib/cloud";
import { BadgeShelf, CompletenessRing } from "./EngagementUI";

type Props = {
  userId: string;
  doneItems: number;
  refreshKey?: number;
};

export function StudentEngagementPanel({ userId, doneItems, refreshKey = 0 }: Props) {
  const [record, setRecord] = useState<StudentRecord | null>(null);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [earned, setEarned] = useState<Record<string, StudentBadge>>({});
  const [streak, setStreak] = useState<StudentStreak | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError("");
      try {
        const sb = requireCloud();
        const [recRes, catalogRes, badgeRes, streakRes] = await Promise.all([
          sb.from("student_records").select("*").eq("user_id", userId).maybeSingle(),
          sb.from("badges").select("*").order("sort_order", { ascending: true }),
          sb.from("student_badges").select("*").eq("user_id", userId),
          sb.from("student_streaks").select("*").eq("user_id", userId).maybeSingle(),
        ]);
        for (const res of [recRes, catalogRes, badgeRes, streakRes]) {
          if (res.error) throw res.error;
        }
        if (!active) return;
        setRecord(recRes.data ? normalizeRecord(recRes.data as StudentRecord) : null);
        setBadges((catalogRes.data ?? []) as Badge[]);
        const map: Record<string, StudentBadge> = {};
        for (const b of (badgeRes.data ?? []) as StudentBadge[]) map[b.badge_code] = b;
        setEarned(map);
        setStreak((streakRes.data as StudentStreak | null) ?? null);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Could not load your momentum");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [userId, doneItems, refreshKey]);

  if (loading) {
    return (
      <section className="card ws-profile-momentum">
        <p className="muted">Loading your momentum…</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="card ws-profile-momentum">
        <p className="form-error" role="alert">
          {error}
        </p>
      </section>
    );
  }

  const eng = getStudentEngagement(record, doneItems);
  const earnedBadges = Object.values(earned);

  return (
    <section className="card ws-profile-momentum">
      <div className="ws-section-head">
        <div>
          <h3>Your momentum</h3>
          <p className="muted small">
            Complete your card, update skills and finish roadmap items to earn XP, levels and badges. HOD/Dean can
            also award recognition badges.
          </p>
        </div>
        {streak && streak.current_streak > 0 && (
          <span className="pill ws-streak-pill">
            🔥 {streak.current_streak} day streak
          </span>
        )}
      </div>

      <div className="ws-momentum-grid">
        <div className="ws-momentum-block">
          <CompletenessRing pct={eng.completeness} size={72} />
          <div>
            <p className="eyebrow">Profile completeness</p>
            <b>{eng.completeness}%</b>
            <p className="muted small">
              {eng.missing.length === 0
                ? "Your card is complete."
                : `Add: ${eng.missing.slice(0, 3).join(", ")}${eng.missing.length > 3 ? "…" : ""}`}
            </p>
          </div>
        </div>

        <div className="ws-momentum-block">
          <div className="ws-momentum-level">
            <span className="pill pill-emerald">
              Lv {eng.level} · {eng.levelName}
            </span>
            <span className="pill">XP {eng.xp}</span>
          </div>
          <div className="bar ws-progressbar ws-smart-xpbar" aria-hidden="true">
            <span style={{ width: `${eng.levelProgress}%` }} />
          </div>
          <p className="muted small">
            {eng.nextXp ? `${eng.xp} XP — ${eng.nextXp} XP to next level` : "Max level reached. Keep going!"}
          </p>
        </div>
      </div>

      <div className="ws-momentum-badges">
        <h4>
          Badge shelf <span className="pill">{earnedBadges.length} / {badges.length}</span>
        </h4>
        <BadgeShelf badges={badges} earned={earned} />
      </div>
    </section>
  );
}

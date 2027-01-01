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
import { loadState } from "../../lib/store";
import { minutesToday, streakDays } from "../../lib/time";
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
  const localState = loadState();
  const focusSessions = localState.sessions;
  const focusToday = minutesToday(focusSessions);
  const focusDayStreak = streakDays(focusSessions);
  const totalFocusMinutes = focusSessions.reduce((sum, session) => sum + session.minutes, 0);
  const totalFocusHours = (totalFocusMinutes / 60).toFixed(1);
  const focusGoalPct = Math.min(100, Math.round((focusToday / 60) * 100));
  const activityStreak = streak?.current_streak ?? 0;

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
        {activityStreak > 0 && (
          <span className="pill ws-streak-pill">
            🔥 {activityStreak} day streak
          </span>
        )}
      </div>

      <div className="ws-orange-dashboard">
        <div className="ws-orange-head">
          <div>
            <p className="eyebrow ws-orange-eyebrow">Streak &amp; focus dashboard</p>
            <h4>Keep the fire alive</h4>
          </div>
          <span className="pill ws-streak-pill">🔥 {activityStreak} day streak</span>
        </div>

        <div className="ws-orange-stats">
          <div className="ws-orange-stat">
            <span>Activity streak</span>
            <b>{activityStreak}d</b>
            <small>Longest {streak?.longest_streak ?? 0}d</small>
          </div>
          <div className="ws-orange-stat">
            <span>Focus streak</span>
            <b>{focusDayStreak}d</b>
            <small>Local timer</small>
          </div>
          <div className="ws-orange-stat">
            <span>Focus today</span>
            <b>{focusToday} min</b>
            <small>Goal 60 min</small>
          </div>
          <div className="ws-orange-stat">
            <span>Focus hours</span>
            <b>{totalFocusHours} h</b>
            <small>{focusSessions.length} sessions</small>
          </div>
        </div>

        <div className="ws-orange-progress-row">
          <div className="ws-orange-progress-label">
            <span>Today&apos;s 1-hour focus goal</span>
            <span>{Math.min(focusToday, 60)} / 60 min</span>
          </div>
          <div className="bar ws-progressbar ws-orange-bar" aria-hidden="true">
            <span style={{ width: `${focusGoalPct}%` }} />
          </div>
          {focusToday >= 60 && <small className="ws-orange-met">Daily focus goal met — nice work.</small>}
        </div>

        <ul className="ws-orange-criteria">
          <li>
            <b>Streak criteria:</b> save your card, update skills/projects/certifications, or move a roadmap item to
            Learning/Done on consecutive days (IST). Same-day actions count once.
          </li>
          <li>
            <b>Focus criteria:</b> log 60 minutes on your personal PullOut timer today. Focus hours stay on this
            device and are not uploaded to the college workspace.
          </li>
        </ul>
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

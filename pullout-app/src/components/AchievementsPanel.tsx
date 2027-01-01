import { getLocalAchievements } from "../lib/achievements";
import type { AppState } from "../lib/types";

type Props = {
  state: AppState;
  now: number;
};

export function AchievementsPanel({ state, now }: Props) {
  const ach = getLocalAchievements(state, now);
  const nextLevel = ach.nextXp ? `${Math.max(0, ach.nextXp - ach.xp)} XP to next level` : "Max level reached";

  return (
    <section className="card achievements-card" aria-labelledby="achievements-title">
      <div className="row-head">
        <h3 id="achievements-title">Achievements &amp; streak</h3>
        <span className="pill">Personal · stays on this device</span>
      </div>

      <div className="ws-orange-dashboard">
        <div className="ws-orange-head">
          <div>
            <p className="eyebrow ws-orange-eyebrow">Streak &amp; focus dashboard</p>
            <h4>Keep the fire alive</h4>
          </div>
          <span className="pill ws-streak-pill">🔥 {ach.focusStreak} day focus streak</span>
        </div>

        <div className="ws-orange-stats">
          <div className="ws-orange-stat">
            <span>Focus streak</span>
            <b>{ach.focusStreak}d</b>
            <small>Consecutive days</small>
          </div>
          <div className="ws-orange-stat">
            <span>Focus today</span>
            <b>{ach.focusToday} min</b>
            <small>Goal 60 min</small>
          </div>
          <div className="ws-orange-stat">
            <span>Focus hours</span>
            <b>{ach.focusHours} h</b>
            <small>{ach.sessionCount} sessions</small>
          </div>
          <div className="ws-orange-stat">
            <span>Readiness</span>
            <b>{ach.maxReadiness}%</b>
            <small>Best exam</small>
          </div>
        </div>

        <div className="ws-orange-progress-row">
          <div className="ws-orange-progress-label">
            <span>Today&apos;s 1-hour focus goal</span>
            <span>{Math.min(ach.focusToday, 60)} / 60 min</span>
          </div>
          <div className="bar ws-progressbar ws-orange-bar" aria-hidden="true">
            <span style={{ width: `${ach.focusGoalPct}%` }} />
          </div>
          {ach.focusToday >= 60 && <small className="ws-orange-met">Daily focus goal met — nice work.</small>}
        </div>

        <ul className="ws-orange-criteria">
          <li>
            <b>Streak criteria:</b> complete at least one focus session on consecutive days. Same-day sessions count
            once; a missed day resets the streak.
          </li>
          <li>
            <b>Focus hour criteria:</b> log 60 minutes on the Focus timer today to fill the orange goal bar.
          </li>
          <li>
            <b>Badge criteria:</b> badges unlock automatically from focus minutes, focus-streak days, chapter mastery,
            readiness and exam planning.
          </li>
        </ul>
      </div>

      <div className="ach-level-row">
        <div className="ws-momentum-level">
          <span className="pill pill-emerald">
            Lv {ach.level} · {ach.levelName}
          </span>
          <span className="pill">XP {ach.xp}</span>
          <span className="muted small">{nextLevel}</span>
        </div>
        <div className="bar ws-progressbar ws-smart-xpbar" aria-hidden="true">
          <span style={{ width: `${ach.levelProgress}%` }} />
        </div>
        <p className="muted small ach-level-hint">
          XP comes from focus minutes, mastered chapters and planned exams. Everything here is calculated locally and
          is never uploaded to the college workspace.
        </p>
      </div>

      <div className="ws-momentum-badges">
        <h4>
          Badge shelf{" "}
          <span className="pill">
            {ach.earnedBadges} / {ach.badges.length}
          </span>
        </h4>
        <div className="ws-badge-shelf">
          {ach.badges.map((badge) => (
            <div
              key={badge.code}
              className={"ws-badge-tile" + (badge.earned ? " is-earned" : " is-locked")}
            >
              <span className="ws-badge-icon" aria-hidden="true">
                {badge.icon}
              </span>
              <div className="ws-badge-copy">
                <b>{badge.name}</b>
                <span>{badge.description}</span>
                <small className="ws-badge-criteria">Criteria: {badge.criteria}</small>
                <small>{badge.earned ? "Earned" : "Not earned yet"}</small>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

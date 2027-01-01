import type { AppState, TimerLink } from "../lib/types";
import type { Go } from "../App";
import {
  compactCountdown,
  countdownParts,
  examTarget,
  formatExamDate,
  formatSessionTime,
  minutesToday,
  streakDays,
} from "../lib/time";
import { GOAL_LABELS, STATUS_META, examReadiness, examStats, revisionDue, topTargets } from "../lib/syllabus";
import { Ring } from "../components/Ring";
import { Heatmap } from "../components/Heatmap";
import { AchievementsPanel } from "../components/AchievementsPanel";
import {
  IconArrowUpRight,
  IconBook,
  IconChevronRight,
  IconPlay,
  IconPlus,
  IconTimer,
} from "../components/Icons";

type Props = {
  state: AppState;
  now: number;
  go: Go;
  openAddExam: () => void;
  openFocusFor: (link: TimerLink) => void;
};

export function HomeScreen({ state, now, go, openAddExam, openFocusFor }: Props) {
  const upcoming = state.exams
    .filter((e) => examTarget(e.date) > now)
    .sort((a, b) => examTarget(a.date) - examTarget(b.date));
  const next = upcoming[0];
  const nextStats = next ? examStats(next) : null;
  const ready = next ? examReadiness(next) : null;

  const totalMinutes = state.sessions.reduce((a, s) => a + s.minutes, 0);
  const today = minutesToday(state.sessions, now);
  const streak = streakDays(state.sessions, now);
  const recent = [...state.sessions].sort((a, b) => b.endedAt - a.endedAt).slice(0, 4);
  const targets = topTargets(state.exams, now, 3);
  const revision = revisionDue(state.exams, now, 4);

  const rawName = state.profile.name.trim();
  const hour = new Date(now).getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const timer = state.timer;

  const hasAnyChapters = state.exams.some((e) => e.subjects.some((s) => s.chapters.length > 0));
  const targetsEmpty = !next
    ? "Add an exam to get your daily plan."
    : !hasAnyChapters
      ? "Add subjects and chapters to your syllabus — PullOut will pick three targets here every day."
      : "Every chapter is mock-tested. Add more chapters or keep revising from your exam page.";

  return (
    <div className="screen">
      <header className="screen-head">
        <div>
          <p className="eyebrow">{greeting}</p>
          <h1 className="page-title">{rawName ? `Ready, ${rawName}.` : "Ready when you are."}</h1>
        </div>
      </header>

      {/* Readiness + focus, side by side */}
      <section className="card card-focus dual-card" aria-label="Readiness and focus">
        <div className="dual-top">
          <div className="dual-left">
            <Ring
              value={ready}
              size={92}
              stroke={8}
              label={ready === null ? "Readiness: not tracked yet" : `Readiness ${ready} percent`}
            />
            <div className="dual-txt">
              <p className="dual-kicker">Readiness</p>
              <p className="dual-name">{next ? next.name : "No exam yet"}</p>
              <p className="dual-sub">
                {!next
                  ? "Add an exam to start"
                  : !hasAnyChapters
                    ? "Add subjects & chapters"
                    : `${nextStats!.mastered} of ${nextStats!.chapters} chapters mastered`}
              </p>
            </div>
          </div>
          <div className="dual-right">
            <p className="dual-kicker">Focused today</p>
            <p className="dual-big">
              {today}
              <small>m</small>
            </p>
            <p className="dual-sub dual-streak">{streak} day streak</p>
          </div>
        </div>
        <div className="dual-stats">
          <div>
            <b>{nextStats && nextStats.chapters > 0 ? `${nextStats.mastered}/${nextStats.chapters}` : "—"}</b>
            <span>Chapters mastered</span>
          </div>
          <div>
            <b>{revision.length}</b>
            <span>Revision due</span>
          </div>
          <div>
            <b>
              {totalMinutes}
              <small>m</small>
            </b>
            <span>All time</span>
          </div>
        </div>
      </section>

      {next ? (
        <section className="card card-focus hero-exam" aria-label={`Next exam: ${next.name}`}>
          <div className="hero-exam-top">
            <span className="pill pill-emerald">Next exam</span>
            <span className="hero-date">{formatExamDate(next.date)}</span>
          </div>
          <h2 className="hero-name">{next.name}</h2>
          {(() => {
            const p = countdownParts(examTarget(next.date) - now);
            const cells = [
              { v: p.days, l: "Days" },
              { v: p.hours, l: "Hours" },
              { v: p.minutes, l: "Min" },
              { v: p.seconds, l: "Sec" },
            ];
            return (
              <div
                className="hero-countdown"
                role="timer"
                aria-label={`${p.days} days, ${p.hours} hours, ${p.minutes} minutes, ${p.seconds} seconds left`}
              >
                {cells.map((c) => (
                  <div className="cd-cell" key={c.l}>
                    <span className="cd-num">{String(c.v).padStart(2, "0")}</span>
                    <span className="cd-label">{c.l}</span>
                  </div>
                ))}
              </div>
            );
          })()}
          <div className="hero-foot">
            <span className="hero-foot-txt">
              {hasAnyChapters
                ? nextStats!.chapters > 0
                  ? `${nextStats!.mastered} of ${nextStats!.chapters} chapters mastered`
                  : "No chapters on this exam yet"
                : "No chapters yet — add your syllabus"}
            </span>
            <button className="link-btn" onClick={() => go("exam", next.id)}>
              Syllabus <IconChevronRight size={15} />
            </button>
          </div>
        </section>
      ) : (
        <section className="card card-focus hero-exam">
          <span className="pill pill-emerald">No exam yet</span>
          <h2 className="hero-name" style={{ marginTop: 14 }}>
            Put a date on the calendar.
          </h2>
          <p className="muted" style={{ margin: "8px 0 18px" }}>
            Add your next exam and PullOut counts every second down to it.
          </p>
          <button className="btn btn-primary" onClick={openAddExam}>
            <IconPlus size={18} /> Add exam
          </button>
        </section>
      )}

      <AchievementsPanel state={state} now={now} />

      {/* Today's top 3 targets */}
      <section className="card" aria-labelledby="targets-title">
        <div className="row-head">
          <h3 id="targets-title">Today's top 3</h3>
          {targets.length > 0 && <span className="pill">Weakest first</span>}
        </div>
        {targets.length > 0 ? (
          <ol className="targets">
            {targets.map((t, i) => (
              <li key={t.chapterId} className="target-row">
                <span className="target-n" aria-hidden="true">
                  {i + 1}
                </span>
                <div className="row-main">
                  <span className="row-title">{t.chapterName}</span>
                  <span className="row-sub">
                    {t.subjectName} · {t.examName} · {STATUS_META[t.status].label}
                  </span>
                </div>
                <button
                  className="btn btn-ghost target-go"
                  aria-label={`Start a ${GOAL_LABELS[t.suggestedGoal].toLowerCase()} focus session for ${t.chapterName}`}
                  onClick={() =>
                    openFocusFor({
                      examId: t.examId,
                      subjectId: t.subjectId,
                      chapterId: t.chapterId,
                      goal: t.suggestedGoal,
                    })
                  }
                >
                  Focus
                </button>
              </li>
            ))}
          </ol>
        ) : (
          <>
            <p className="empty">{targetsEmpty}</p>
            {next && !hasAnyChapters && (
              <button className="btn btn-ghost btn-sm" style={{ marginTop: 10 }} onClick={() => go("exam", next.id)}>
                <IconBook size={16} /> Add your syllabus
              </button>
            )}
          </>
        )}
      </section>

      <section className="quick-row">
        {timer ? (
          <button className="btn btn-primary grow" onClick={() => go("timer")}>
            <IconTimer size={18} /> {timer.status === "paused" ? "Resume focus" : "Focus in progress"}
          </button>
        ) : (
          <button className="btn btn-primary grow" onClick={() => go("timer")}>
            <IconPlay size={18} /> Start focus
          </button>
        )}
        <button className="btn btn-ghost grow" onClick={openAddExam}>
          <IconPlus size={18} /> Add exam
        </button>
      </section>

      {/* Spaced revision */}
      {revision.length > 0 && (
        <section className="card" aria-labelledby="revision-title">
          <div className="row-head">
            <h3 id="revision-title">Revision due</h3>
            <span className="pill">{revision.length} to revisit</span>
          </div>
          <p className="muted small section-lede">Studied once — bring these back before they fade.</p>
          <ul className="list">
            {revision.map((r) => (
              <li key={r.chapterId} className="list-row">
                <span className="row-ico row-ico-soft">
                  <IconBook size={18} />
                </span>
                <div className="row-main">
                  <span className="row-title">{r.chapterName}</span>
                  <span className="row-sub">
                    {r.subjectName} · {r.examName} · {STATUS_META[r.status].label}
                  </span>
                </div>
                <button
                  className="btn btn-ghost btn-sm revision-go"
                  aria-label={`Start a ${GOAL_LABELS[r.suggestedGoal].toLowerCase()} session for ${r.chapterName}`}
                  onClick={() =>
                    openFocusFor({
                      examId: r.examId,
                      subjectId: r.subjectId,
                      chapterId: r.chapterId,
                      goal: r.suggestedGoal,
                    })
                  }
                >
                  {r.status === "done" ? "Revise" : "Mock"}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Study heatmap */}
      <section className="card" aria-labelledby="heat-title">
        <div className="row-head">
          <h3 id="heat-title">Study activity</h3>
          <span className="pill">Last 16 weeks</span>
        </div>
        <Heatmap sessions={state.sessions} now={now} />
      </section>

      {upcoming.length > 1 && (
        <section className="card">
          <div className="row-head">
            <h3>Coming up</h3>
            <button className="link-btn" onClick={() => go("exams")}>
              All exams <IconArrowUpRight size={14} />
            </button>
          </div>
          <ul className="list">
            {upcoming.slice(1, 4).map((e) => (
              <li key={e.id} className="list-row">
                <button className="row-ico row-ico-btn" aria-label={`Open ${e.name}`} onClick={() => go("exam", e.id)}>
                  <IconTimer size={18} />
                </button>
                <div className="row-main">
                  <span className="row-title">{e.name}</span>
                  <span className="row-sub">{formatExamDate(e.date)}</span>
                </div>
                <span className="row-side">{compactCountdown(examTarget(e.date) - now)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card">
        <div className="row-head">
          <h3>Recent sessions</h3>
          <button className="link-btn" onClick={() => go("timer")}>
            Focus <IconArrowUpRight size={14} />
          </button>
        </div>
        {recent.length === 0 ? (
          <p className="empty">No sessions yet. Your first focused block will show up here.</p>
        ) : (
          <ul className="list">
            {recent.map((s) => {
              const exam = s.examId ? state.exams.find((e) => e.id === s.examId) : undefined;
              const subject = exam && s.subjectId ? exam.subjects.find((x) => x.id === s.subjectId) : undefined;
              const chapter = subject && s.chapterId ? subject.chapters.find((x) => x.id === s.chapterId) : undefined;
              const sub = [
                s.goal ? GOAL_LABELS[s.goal] : null,
                exam?.name,
                subject?.name,
                chapter?.name,
                formatSessionTime(s.endedAt, now),
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <li key={s.id} className="list-row">
                  <span className="row-ico">
                    <IconTimer size={18} />
                  </span>
                  <div className="row-main">
                    <span className="row-title">{s.minutes} min focus</span>
                    <span className="row-sub">{sub}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

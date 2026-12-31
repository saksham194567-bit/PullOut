import { useEffect, useState } from "react";
import type { AppState, SessionGoal, TimerLink } from "../lib/types";
import { SESSION_GOALS } from "../lib/types";
import { clamp, formatClock } from "../lib/time";
import { GOAL_LABELS } from "../lib/syllabus";
import { IconPause, IconPlay, IconReset, IconCheck } from "../components/Icons";

type Props = {
  state: AppState;
  now: number;
  startTimer: (sec: number, link?: TimerLink) => void;
  pauseTimer: () => void;
  resumeTimer: () => void;
  resetTimer: () => void;
  initialLink: TimerLink | null;
  onLinkConsumed: () => void;
};

const PRESETS = [15, 25, 50];
const R = 132;
const C = 2 * Math.PI * R;

export function TimerScreen({
  state,
  now,
  startTimer,
  pauseTimer,
  resumeTimer,
  resetTimer,
  initialLink,
  onLinkConsumed,
}: Props) {
  const [minutes, setMinutes] = useState(25);
  const [custom, setCustom] = useState("");
  const [examId, setExamId] = useState(initialLink?.examId ?? "");
  const [subjectId, setSubjectId] = useState(initialLink?.subjectId ?? "");
  const [chapterId, setChapterId] = useState(initialLink?.chapterId ?? "");
  const [goal, setGoal] = useState<SessionGoal | "">(initialLink?.goal ?? "");
  const timer = state.timer;

  // A "Focus" button on Home hands over an exam / subject / chapter / goal to pre-select.
  useEffect(() => {
    if (!initialLink) return;
    if (initialLink.examId) setExamId(initialLink.examId);
    if (initialLink.subjectId) setSubjectId(initialLink.subjectId);
    if (initialLink.chapterId) setChapterId(initialLink.chapterId);
    if (initialLink.goal) setGoal(initialLink.goal);
    onLinkConsumed();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialLink]);

  const totalMs = timer ? timer.durationSec * 1000 : minutes * 60 * 1000;
  const remaining = timer
    ? timer.status === "running"
      ? Math.max(0, timer.endAt - now)
      : timer.remainingMs
    : totalMs;
  const progress = timer ? clamp(1 - remaining / totalMs, 0, 1) : 0;
  const status = !timer ? "Ready" : timer.status === "running" ? "Focusing" : "Paused";

  const selectedExam = state.exams.find((e) => e.id === examId) ?? null;
  const selectedSubject = selectedExam?.subjects.find((s) => s.id === subjectId) ?? null;

  // What the running timer is tagged with (stored on the timer, not the pickers).
  const activeExam = timer?.examId ? state.exams.find((e) => e.id === timer.examId) : null;
  const activeSubject = activeExam && timer?.subjectId ? activeExam.subjects.find((s) => s.id === timer.subjectId) : null;
  const activeChapter =
    activeSubject && timer?.chapterId ? activeSubject.chapters.find((c) => c.id === timer.chapterId) : null;
  const activeBits = timer
    ? [activeChapter?.name ?? activeSubject?.name ?? activeExam?.name, timer.goal ? GOAL_LABELS[timer.goal] : null]
        .filter(Boolean)
        .join(" · ")
    : "";

  const pickPreset = (m: number) => {
    if (timer) return;
    setMinutes(m);
    setCustom("");
  };

  const onCustom = (v: string) => {
    setCustom(v);
    const n = parseInt(v, 10);
    if (!Number.isNaN(n) && n >= 1) setMinutes(clamp(n, 1, 240));
    else if (v === "") setMinutes(25);
  };

  const pickExam = (id: string) => {
    setExamId(id);
    setSubjectId("");
    setChapterId("");
    if (!id) setGoal("");
  };

  const pickSubject = (id: string) => {
    setSubjectId(id);
    setChapterId("");
  };

  const start = () => {
    startTimer(minutes * 60, {
      examId: examId || null,
      subjectId: subjectId || null,
      chapterId: chapterId || null,
      goal: goal || undefined,
    });
  };

  const hasTags = state.exams.length > 0;

  return (
    <div className="screen">
      <header className="screen-head">
        <div>
          <p className="eyebrow">Study timer</p>
          <h1 className="page-title">Focus</h1>
        </div>
      </header>

      <section className="card timer-card">
        <div className="ring" role="timer" aria-live="off" aria-label={`${status}: ${formatClock(remaining)} remaining`}>
          <svg viewBox="0 0 300 300" aria-hidden="true">
            <circle className="track" cx="150" cy="150" r={R} strokeWidth="14" fill="none" />
            <circle
              className="prog"
              cx="150"
              cy="150"
              r={R}
              strokeWidth="14"
              fill="none"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - progress)}
            />
          </svg>
          <div className="ring-center">
            <span className={"ring-status" + (timer?.status === "paused" ? " is-paused" : "")}>{status}</span>
            <span className="ring-time">{formatClock(remaining)}</span>
            <span className="ring-sub">
              {timer ? `of ${Math.round(totalMs / 60000)} min${activeBits ? ` · ${activeBits}` : ""}` : "pick a length below"}
            </span>
          </div>
        </div>

        <div className="timer-controls">
          {!timer ? (
            <>
              <div className="chips" role="group" aria-label="Session length">
                {PRESETS.map((m) => (
                  <button key={m} className="chip" aria-pressed={minutes === m && custom === ""} onClick={() => pickPreset(m)}>
                    {m} min
                  </button>
                ))}
                <label className="chip-custom">
                  <span>Custom</span>
                  <input
                    className="input input-mini"
                    type="number"
                    min={1}
                    max={240}
                    inputMode="numeric"
                    placeholder="min"
                    value={custom}
                    aria-label="Custom minutes"
                    onChange={(e) => onCustom(e.target.value)}
                  />
                </label>
              </div>

              {hasTags && (
                <div className="timer-tags">
                  <div className="field">
                    <label htmlFor="timer-exam">Tag this session <span className="optional">(optional)</span></label>
                    <select id="timer-exam" className="input" value={examId} onChange={(e) => pickExam(e.target.value)}>
                      <option value="">General study</option>
                      {state.exams.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedExam && selectedExam.subjects.length > 0 && (
                    <div className="field">
                      <label htmlFor="timer-subject">Subject</label>
                      <select
                        id="timer-subject"
                        className="input"
                        value={subjectId}
                        onChange={(e) => pickSubject(e.target.value)}
                      >
                        <option value="">All subjects</option>
                        {selectedExam.subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {selectedSubject && selectedSubject.chapters.length > 0 && (
                    <div className="field">
                      <label htmlFor="timer-chapter">Chapter</label>
                      <select
                        id="timer-chapter"
                        className="input"
                        value={chapterId}
                        onChange={(e) => setChapterId(e.target.value)}
                      >
                        <option value="">All chapters</option>
                        {selectedSubject.chapters.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {examId && (
                    <div className="field">
                      <span className="field-label" id="timer-goal-label">
                        Goal <span className="optional">(optional)</span>
                      </span>
                      <div className="chips goal-chips" role="group" aria-labelledby="timer-goal-label">
                        {SESSION_GOALS.map((g) => (
                          <button
                            key={g}
                            type="button"
                            className="chip"
                            aria-pressed={goal === g}
                            onClick={() => setGoal(goal === g ? "" : g)}
                          >
                            {GOAL_LABELS[g]}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <button className="btn btn-primary btn-lg btn-block" onClick={start}>
                <IconPlay size={20} /> Start focus
              </button>
            </>
          ) : (
            <div className="timer-active-actions">
              {timer.status === "running" ? (
                <button className="btn btn-primary btn-lg grow" onClick={pauseTimer}>
                  <IconPause size={20} /> Pause
                </button>
              ) : (
                <button className="btn btn-primary btn-lg grow" onClick={resumeTimer}>
                  <IconPlay size={20} /> Resume
                </button>
              )}
              <button className="btn btn-ghost btn-lg" onClick={resetTimer}>
                <IconReset size={20} /> Reset
              </button>
            </div>
          )}
        </div>

        <p className="hint">
          <IconCheck size={16} /> Built on real deadlines — the timer keeps counting even if you close the app or lock your
          phone.
        </p>
      </section>
    </div>
  );
}

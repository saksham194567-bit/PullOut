import type { AppState } from "../lib/types";
import { compactCountdown, examTarget, formatExamDate } from "../lib/time";
import { examReadiness, examSpend, examStats, formatINR } from "../lib/syllabus";
import { IconChevronRight, IconPlus, IconTrash, IconWallet } from "../components/Icons";

type Props = {
  state: AppState;
  now: number;
  onDelete: (id: string) => void;
  openAddExam: () => void;
  openExam: (id: string) => void;
};

export function ExamsScreen({ state, now, onDelete, openAddExam, openExam }: Props) {
  const sorted = [...state.exams].sort((a, b) => examTarget(a.date) - examTarget(b.date));

  return (
    <div className="screen">
      <header className="screen-head">
        <div>
          <p className="eyebrow">Countdowns &amp; syllabus</p>
          <h1 className="page-title">Exams</h1>
        </div>
        <button className="btn btn-primary btn-sm" onClick={openAddExam}>
          <IconPlus size={18} /> Add exam
        </button>
      </header>

      {sorted.length === 0 ? (
        <div className="card empty-card">
          <h2>No exams yet.</h2>
          <p className="muted">Add your next exam and keep the countdown where you can see it.</p>
          <button className="btn btn-primary" onClick={openAddExam}>
            <IconPlus size={18} /> Add your first exam
          </button>
        </div>
      ) : (
        <ul className="exam-list">
          {sorted.map((e) => {
            const left = examTarget(e.date) - now;
            const past = left <= 0;
            const ready = examReadiness(e);
            const stats = examStats(e);
            const spent = e.expensesEnabled ? examSpend(e) : 0;
            const soon = !past && left < 7 * 86400000;
            return (
              <li key={e.id} className={"card exam-card" + (past ? " past" : "")}>
                <div className="exam-top">
                  <span className={"pill" + (soon ? " pill-emerald" : "")}>{past ? "Finished" : compactCountdown(left)}</span>
                  <button
                    className="icon-btn icon-btn-sm icon-btn-quiet"
                    aria-label={`Delete ${e.name}`}
                    onClick={() => {
                      if (window.confirm(`Delete “${e.name}” and its syllabus?`)) onDelete(e.id);
                    }}
                  >
                    <IconTrash size={17} />
                  </button>
                </div>
                <button className="exam-open" onClick={() => openExam(e.id)} aria-label={`Open ${e.name} — syllabus, chapters and expenses`}>
                  <span className="exam-name">{e.name}</span>
                  <span className="exam-meta">
                    {formatExamDate(e.date)} · {stats.subjects} {stats.subjects === 1 ? "subject" : "subjects"} ·{" "}
                    {stats.chapters} {stats.chapters === 1 ? "chapter" : "chapters"}
                  </span>
                  <span className="exam-ready">
                    <span className="bar" aria-hidden="true">
                      <span style={{ width: `${ready ?? 0}%` }} />
                    </span>
                    <span className="exam-ready-txt">
                      {ready === null ? "Add chapters to unlock readiness" : `${ready}% ready`}
                    </span>
                  </span>
                  <span className="exam-foot">
                    {spent > 0 ? (
                      <span className="exam-spend">
                        <IconWallet size={14} /> {formatINR(spent)} spent
                      </span>
                    ) : (
                      <span />
                    )}
                    <span className="exam-cta">
                      Open syllabus <IconChevronRight size={15} />
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

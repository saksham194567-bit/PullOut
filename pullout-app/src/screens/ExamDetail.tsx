import { useState } from "react";
import type { FormEvent } from "react";
import type { Exam, Subject } from "../lib/types";
import {
  STATUS_META,
  examReadiness,
  examStats,
  subjectReadiness,
  withChapter,
  withCycledChapter,
  withSubject,
  withoutChapter,
  withoutSubject,
} from "../lib/syllabus";
import { compactCountdown, examTarget, formatExamDate } from "../lib/time";
import type { Go } from "../App";
import { Ring } from "../components/Ring";
import { ExamExpenses } from "../components/ExamExpenses";
import {
  IconArrowLeft,
  IconBook,
  IconCheck,
  IconChevronRight,
  IconPlus,
  IconTrash,
  IconX,
} from "../components/Icons";

type Props = {
  exam: Exam | undefined;
  now: number;
  go: Go;
  onUpdate: (examId: string, fn: (exam: Exam) => Exam) => void;
};

export function ExamDetailScreen(props: Props) {
  if (!props.exam) {
    return (
      <div className="screen">
        <button className="back-btn" onClick={() => props.go("exams")}>
          <IconArrowLeft size={16} /> All exams
        </button>
        <div className="card empty-card">
          <h2>Exam not found.</h2>
          <p className="muted">It may have been deleted. Your other exams are waiting.</p>
          <button className="btn btn-primary" onClick={() => props.go("exams")}>
            Back to exams
          </button>
        </div>
      </div>
    );
  }
  // Keyed so hooks reset cleanly if the viewed exam changes or disappears.
  return <ExamDetail key={props.exam.id} {...props} exam={props.exam} />;
}

function ExamDetail({ exam, now, go, onUpdate }: Props & { exam: Exam }) {
  const left = examTarget(exam.date) - now;
  const past = left <= 0;
  const ready = examReadiness(exam);
  const stats = examStats(exam);

  const [subjectName, setSubjectName] = useState("");
  const [subjectErr, setSubjectErr] = useState("");

  const submitSubject = (e: FormEvent) => {
    e.preventDefault();
    if (!subjectName.trim()) {
      setSubjectErr("Give the subject a name.");
      return;
    }
    setSubjectErr("");
    onUpdate(exam.id, (ex) => withSubject(ex, subjectName));
    setSubjectName("");
  };

  return (
    <div className="screen">
      <button className="back-btn" onClick={() => go("exams")}>
        <IconArrowLeft size={16} /> All exams
      </button>

      <header className="screen-head detail-head">
        <div>
          <p className="eyebrow">{past ? "Past exam" : "Countdown & syllabus"}</p>
          <h1 className="page-title">{exam.name}</h1>
        </div>
        <span className={"pill" + (past ? "" : " pill-emerald")}>{past ? "Finished" : compactCountdown(left)}</span>
      </header>
      <p className="detail-date">
        <span>{formatExamDate(exam.date)}</span>
        <span className="detail-dot">·</span>
        <span>
          {stats.subjects} {stats.subjects === 1 ? "subject" : "subjects"}
        </span>
        <span className="detail-dot">·</span>
        <span>
          {stats.chapters} {stats.chapters === 1 ? "chapter" : "chapters"}
        </span>
      </p>

      <section className="card card-focus detail-ready" aria-label="Syllabus readiness">
        <Ring
          value={ready}
          size={96}
          stroke={9}
          label={ready === null ? "Readiness: no chapters yet" : `Readiness ${ready} percent`}
        />
        <div className="detail-ready-txt">
          <p className="dual-kicker">Readiness</p>
          {ready === null ? (
            <>
              <p className="detail-ready-main">Add chapters to see your readiness.</p>
              <p className="detail-ready-sub">Break each subject into chapters below, then tick them off as you study.</p>
            </>
          ) : (
            <>
              <p className="detail-ready-main">{ready}% ready</p>
              <p className="detail-ready-sub">
                {stats.mastered} of {stats.chapters} chapters revised or mock-tested · {stats.started} started
              </p>
            </>
          )}
        </div>
      </section>

      <section className="card" aria-labelledby="subjects-title">
        <div className="row-head">
          <h3 id="subjects-title">
            <IconBook size={18} /> Subjects &amp; syllabus
          </h3>
          <span className="pill">{stats.subjects}</span>
        </div>
        <p className="muted small subject-hint">
          Tap a chapter's status to cycle it: Not started → Learning → Done → Revised → Mock-tested.
        </p>

        {exam.subjects.length === 0 ? (
          <p className="empty">No subjects yet. Add one below — then break it into chapters.</p>
        ) : (
          <ul className="subject-list">
            {exam.subjects.map((s) => (
              <SubjectBlock
                key={s.id}
                subject={s}
                onCycle={(subjectId, chapterId) => onUpdate(exam.id, (ex) => withCycledChapter(ex, subjectId, chapterId))}
                onDeleteSubject={(subjectId) => onUpdate(exam.id, (ex) => withoutSubject(ex, subjectId))}
                onDeleteChapter={(subjectId, chapterId) =>
                  onUpdate(exam.id, (ex) => withoutChapter(ex, subjectId, chapterId))
                }
                onAddChapter={(subjectId, name, weight) => onUpdate(exam.id, (ex) => withChapter(ex, subjectId, name, weight))}
              />
            ))}
          </ul>
        )}

        <form className="add-subject" onSubmit={submitSubject} noValidate>
          <label className="sr-only" htmlFor="new-subject">
            New subject name
          </label>
          <input
            id="new-subject"
            className="input input-sm"
            type="text"
            maxLength={60}
            placeholder="Add a subject…"
            value={subjectName}
            onChange={(e) => {
              setSubjectName(e.target.value);
              setSubjectErr("");
            }}
          />
          <button className="btn btn-primary btn-sm" type="submit">
            <IconPlus size={16} /> Add subject
          </button>
        </form>
        {subjectErr && (
          <p className="form-error" role="alert">
            {subjectErr}
          </p>
        )}
      </section>

      <ExamExpenses exam={exam} onUpdate={(fn) => onUpdate(exam.id, fn)} />
    </div>
  );
}

/* ---------- Subject block: readiness bar + chapters + add-chapter form ---------- */

type SubjectProps = {
  subject: Subject;
  onCycle: (subjectId: string, chapterId: string) => void;
  onDeleteSubject: (subjectId: string) => void;
  onDeleteChapter: (subjectId: string, chapterId: string) => void;
  onAddChapter: (subjectId: string, name: string, weight: number) => void;
};

function SubjectBlock({ subject, onCycle, onDeleteSubject, onDeleteChapter, onAddChapter }: SubjectProps) {
  const [name, setName] = useState("");
  const [weight, setWeight] = useState("");
  const [error, setError] = useState("");
  const ready = subjectReadiness(subject);
  const mastered = subject.chapters.filter((c) => c.status === "revised" || c.status === "mock").length;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Give the chapter a name.");
      return;
    }
    const w = weight.trim() === "" ? 10 : Number(weight);
    if (!Number.isFinite(w) || w < 1 || w > 100) {
      setError("Weight must be between 1 and 100.");
      return;
    }
    setError("");
    onAddChapter(subject.id, name, w);
    setName("");
    setWeight("");
  };

  return (
    <li className="subject">
      <div className="subject-head">
        <div className="subject-info">
          <h4>{subject.name}</h4>
          <span className="subject-meta">
            {subject.chapters.length} {subject.chapters.length === 1 ? "chapter" : "chapters"} · {mastered} mastered
          </span>
        </div>
        <span className="subject-pct" aria-label={ready === null ? "No chapters yet" : `${ready}% ready`}>
          {ready === null ? "—" : `${ready}%`}
        </span>
        <button
          className="icon-btn icon-btn-sm icon-btn-quiet"
          aria-label={`Delete subject ${subject.name}`}
          onClick={() => {
            if (
              window.confirm(
                subject.chapters.length
                  ? `Delete subject “${subject.name}” and its ${subject.chapters.length} chapter${subject.chapters.length === 1 ? "" : "s"}?`
                  : `Delete subject “${subject.name}”?`,
              )
            ) {
              onDeleteSubject(subject.id);
            }
          }}
        >
          <IconTrash size={17} />
        </button>
      </div>
      <div className="bar" aria-hidden="true">
        <span style={{ width: `${ready ?? 0}%` }} />
      </div>

      {subject.chapters.length > 0 && (
        <ul className="chapter-list">
          {subject.chapters.map((c) => {
            const meta = STATUS_META[c.status];
            return (
              <li key={c.id} className="chapter-row">
                <button
                  type="button"
                  className={`chapter-cycle st-${c.status}`}
                  onClick={() => onCycle(subject.id, c.id)}
                  title="Click to change status"
                  aria-label={`${c.name}: ${meta.label}. Mark as ${STATUS_META[meta.next].label}.`}
                >
                  <span className="chapter-name">{c.name}</span>
                  <span className="chapter-status">{meta.label}</span>
                </button>
                <span className="chapter-weight" title={`Weight ${c.weight} (1–100)`}>
                  <span className="sr-only">Weight </span>
                  {c.weight}
                </span>
                <button
                  className="icon-btn icon-btn-sm icon-btn-quiet"
                  aria-label={`Delete chapter ${c.name}`}
                  onClick={() => {
                    if (window.confirm(`Delete chapter “${c.name}”?`)) onDeleteChapter(subject.id, c.id);
                  }}
                >
                  <IconX size={15} />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <form className="add-chapter" onSubmit={submit} noValidate>
        <label className="sr-only" htmlFor={`chapter-name-${subject.id}`}>
          New chapter in {subject.name}
        </label>
        <input
          id={`chapter-name-${subject.id}`}
          className="input input-sm"
          type="text"
          maxLength={90}
          placeholder="Add chapter…"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError("");
          }}
        />
        <label className="sr-only" htmlFor={`chapter-weight-${subject.id}`}>
          Weight of new chapter in {subject.name}, 1 to 100
        </label>
        <input
          id={`chapter-weight-${subject.id}`}
          className="input input-sm weight-input"
          type="number"
          min={1}
          max={100}
          inputMode="numeric"
          placeholder="Wt"
          title="Weight 1–100 (default 10). Heavier chapters count more toward readiness."
          value={weight}
          onChange={(e) => {
            setWeight(e.target.value);
            setError("");
          }}
        />
        <button className="btn btn-ghost btn-sm" type="submit">
          <IconPlus size={16} />
          <span>Add</span>
        </button>
      </form>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {subject.chapters.length > 0 && subject.chapters.every((c) => c.status === "mock") && (
        <p className="subject-done">
          <IconCheck size={15} /> Every chapter mock-tested — keep it warm with revision.
        </p>
      )}
    </li>
  );
}
